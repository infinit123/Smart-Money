/* Firebase Cloud Firestore & Auth persistence (cloud-only, IndexedDB offline cache),
   SHA-256 Access PIN gate, Recurring rules engine, CSV parser, and Unified Backup v2 */
window.SmartStorage = (() => {
  // SHA-256 digest of access PIN (never stored in plaintext)
  const ACCESS_PIN_HASH = '8c03d4b463ca630bde26234c3c5d785891e7e2270b91c8cbcd20a62fff31d27e';

  const DEFAULT_PREFS = {
    monthlyBudget: 4000,
    currency: 'RON',
    themeMode: 'dark',
    accentPalette: 'emerald',
    customAccentHex: '#3ED6A0',
    heroCardStyle: 'emerald',
    customHeroHex: '#0A5E42',
    liquidGlassEnabled: true,
    glassIntensity: 0.65,
    effectsEnabled: true,
    soundsEnabled: true,
    voucherCardStyle: 'amber',
    voucherCustomHex: '#B57618',
    voucherDefaultValue: 40,
    voucherDefaultDays: 21,
    voucherLoadDay: 10,
    voucherMonthlyTarget: 0,
    themePreset: 'emerald_private',
    customBgHex: '',
    customSurfaceHex: '',
    customGoldHex: '#EAC26E',
    ambientStyle: 'ORBS',
    fontStyle: 'MODERN',
    textScale: 1.0,
    cornerStyle: 'BALANCED',
    cardDensity: 'NORMAL',
    dockStyle: 'CAPSULE',
    homeCardOrder: 'vouchers,investments,quick_actions,ai_pulse,budget,top_cats,recent',
    hiddenHomeCards: '',
    snowEnabled: true,
    snowIntensity: 'MEDIUM',
  };

  const DEFAULT_INVESTMENT_PROFILE = {
    riskProfile: 'BALANCED',
    horizon: 'LONG',
    goalType: 'GROWTH',
    monthlyContribution: 0,
    useAutoContribution: true,
    initialCapital: 0,
    emergencyMonthsTarget: 6,
    currentEmergencyFund: 0,
    annualInflationPct: 4.5,
    includeShortTerm: true,
    projectionYears: 15,
    completedStepsCsv: '',
    customObjective: '',
  };

  let fb = null;
  let currentUser = null;
  let onChangeCb = null;
  let unsubscribers = [];

  const cache = {
    transactions: [], // active only (not soft-deleted)
    allTransactions: [], // includes soft-deleted for recurring idempotency
    budgets: {},
    recurringRules: [],
    allRecurringRules: [],
    savingsGoals: [],
    allSavingsGoals: [],
    monthlyAiGoals: {},
    prefs: { ...DEFAULT_PREFS },
    investmentProfile: { ...DEFAULT_INVESTMENT_PROFILE },
    profile: null,
    geminiKey: '',
    remoteTxIds: new Set(),
    remoteRuleIds: new Set(),
    remoteGoalIds: new Set(),
    remoteBudgetIds: new Set(),
    remoteMonthlyGoalIds: new Set(),
    remoteSettingIds: new Set(),
    syncing: false,
    online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
    inFlightWrites: 0,
    pendingMetaCount: 0,
    lastSyncedAt: null,
    lastSyncError: '',
  };

  let netListenersBound = false;
  function getSyncStatus() {
    if (!cache.online) {
      return {
        mode: 'offline',
        pendingWrites: cache.inFlightWrites + cache.pendingMetaCount,
        lastSyncedAt: cache.lastSyncedAt,
        online: false,
        error: cache.lastSyncError,
      };
    }
    if (cache.lastSyncError) {
      return {
        mode: 'error',
        pendingWrites: cache.inFlightWrites + cache.pendingMetaCount,
        lastSyncedAt: cache.lastSyncedAt,
        online: true,
        error: cache.lastSyncError,
      };
    }
    if (cache.inFlightWrites > 0 || cache.pendingMetaCount > 0) {
      return {
        mode: 'syncing',
        pendingWrites: cache.inFlightWrites + cache.pendingMetaCount,
        lastSyncedAt: cache.lastSyncedAt,
        online: true,
        error: '',
      };
    }
    return {
      mode: 'synced',
      pendingWrites: 0,
      lastSyncedAt: cache.lastSyncedAt,
      online: true,
      error: '',
    };
  }

  function trackWrite(promise) {
    cache.inFlightWrites += 1;
    cache.lastSyncError = '';
    notify('sync');
    return Promise.resolve(promise)
      .then((res) => {
        cache.lastSyncedAt = Date.now();
        return res;
      })
      .catch((err) => {
        if (cache.online) cache.lastSyncError = err?.message || 'Eroare de sincronizare';
        throw err;
      })
      .finally(() => {
        cache.inFlightWrites = Math.max(0, cache.inFlightWrites - 1);
        notify('sync');
      });
  }

  function markSnapSync(snap) {
    const hasPending = Boolean(snap?.metadata?.hasPendingWrites);
    const fromCache = Boolean(snap?.metadata?.fromCache);
    if (hasPending) {
      cache.pendingMetaCount = Math.max(1, cache.pendingMetaCount);
    } else if (!fromCache) {
      cache.pendingMetaCount = 0;
      cache.lastSyncedAt = Date.now();
      cache.lastSyncError = '';
    }
    notify('sync');
  }

  function resetCache() {
    cache.transactions = [];
    cache.allTransactions = [];
    cache.budgets = {};
    cache.recurringRules = [];
    cache.allRecurringRules = [];
    cache.savingsGoals = [];
    cache.allSavingsGoals = [];
    cache.monthlyAiGoals = {};
    cache.prefs = { ...DEFAULT_PREFS };
    cache.investmentProfile = { ...DEFAULT_INVESTMENT_PROFILE };
    cache.profile = null;
    cache.geminiKey = '';
    cache.remoteTxIds.clear();
    cache.remoteRuleIds.clear();
    cache.remoteGoalIds.clear();
    cache.remoteBudgetIds.clear();
    cache.remoteMonthlyGoalIds.clear();
    cache.remoteSettingIds.clear();
  }

  function sanitizeId(raw) {
    const clean = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
    return clean || `id-${Date.now()}`;
  }

  function genId() {
    if (crypto && crypto.randomUUID) return sanitizeId(crypto.randomUUID());
    return sanitizeId(`id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function normalizeTx(tx) {
    const now = Date.now();
    const type = String(tx.type || 'EXPENSE').toUpperCase() === 'INCOME' ? 'INCOME' : 'EXPENSE';
    const syncId = sanitizeId(tx.syncId || genId());
    return {
      id: tx.id || syncId,
      syncId,
      title: String(tx.title || 'Tranzacție').trim().slice(0, 120) || 'Tranzacție',
      amount: clampNum(tx.amount, 0.01, 100000000, 0.01),
      type,
      category: String(tx.category || (type === 'INCOME' ? 'SALARY' : 'OTHER_EXPENSE')).toUpperCase().slice(0, 40),
      note: String(tx.note || '').trim().slice(0, 500),
      timestamp: Math.max(1, Math.round(Number(tx.timestamp) || now)),
      isRecurring: Boolean(tx.isRecurring || tx.source === 'RECURRING'),
      source: ['MANUAL', 'RECEIPT', 'CSV', 'VOICE', 'RECURRING'].includes(String(tx.source || '').toUpperCase())
        ? String(tx.source).toUpperCase()
        : 'MANUAL',
      recurringRuleId: tx.recurringRuleId ? String(tx.recurringRuleId).slice(0, 128) : null,
      wallet: String(tx.wallet || 'MAIN').toUpperCase() === 'MEAL_VOUCHERS' ? 'MEAL_VOUCHERS' : 'MAIN',
      updatedAt: Math.round(Number(tx.updatedAt) || Number(tx.timestamp) || now),
      deletedAt: tx.deletedAt !== null && tx.deletedAt !== undefined ? Math.max(0, Math.round(Number(tx.deletedAt))) : null,
    };
  }

  function normalizeRule(r) {
    const now = Date.now();
    const syncId = sanitizeId(r.syncId || genId());
    const type = String(r.type || 'EXPENSE').toUpperCase() === 'INCOME' ? 'INCOME' : 'EXPENSE';
    const freq = ['WEEKLY', 'MONTHLY', 'YEARLY'].includes(String(r.frequency || '').toUpperCase())
      ? String(r.frequency).toUpperCase()
      : 'MONTHLY';
    return {
      syncId,
      title: String(r.title || 'Abonament').trim().slice(0, 120) || 'Abonament',
      amount: clampNum(r.amount, 0.01, 100000000, 0.01),
      type,
      category: String(r.category || (type === 'INCOME' ? 'SALARY' : 'HOUSING')).toUpperCase().slice(0, 40),
      frequency: freq,
      dayOfMonth: clampNum(Math.round(Number(r.dayOfMonth) || 1), 1, 31, 1),
      nextDueAt: Math.max(1, Math.round(Number(r.nextDueAt) || now)),
      autoCreate: r.autoCreate !== false,
      remindDaysBefore: clampNum(Math.round(Number(r.remindDaysBefore ?? 2)), 0, 30, 2),
      active: r.active !== false,
      updatedAt: Math.round(Number(r.updatedAt) || now),
      deletedAt: r.deletedAt !== null && r.deletedAt !== undefined ? Math.max(0, Math.round(Number(r.deletedAt))) : null,
    };
  }

  function normalizeGoal(g) {
    const now = Date.now();
    const syncId = sanitizeId(g.syncId || genId());
    return {
      syncId,
      title: String(g.title || 'Obiectiv').trim().slice(0, 120) || 'Obiectiv',
      targetAmount: clampNum(g.targetAmount, 0.01, 100000000, 100),
      currentAmount: clampNum(g.currentAmount, 0, 100000000, 0),
      targetDate: g.targetDate !== null && g.targetDate !== undefined ? Math.max(0, Math.round(Number(g.targetDate))) : null,
      accentKey: String(g.accentKey || 'EMERALD').trim().slice(0, 30) || 'EMERALD',
      updatedAt: Math.round(Number(g.updatedAt) || now),
      deletedAt: g.deletedAt !== null && g.deletedAt !== undefined ? Math.max(0, Math.round(Number(g.deletedAt))) : null,
    };
  }

  function normalizePrefs(raw = {}) {
    const p = { ...DEFAULT_PREFS, ...raw };
    const mode = String(p.themeMode || 'dark').toLowerCase();
    const ambient = String(p.ambientStyle || 'ORBS').toUpperCase();
    const font = String(p.fontStyle || 'MODERN').toUpperCase();
    const corner = String(p.cornerStyle || 'BALANCED').toUpperCase();
    const density = String(p.cardDensity || 'NORMAL').toUpperCase();
    const dock = String(p.dockStyle || 'CAPSULE').toUpperCase();
    const snowInt = String(p.snowIntensity || 'MEDIUM').toUpperCase();
    const cleanHex = (val, fallback = '') => {
      const s = String(val || '').trim();
      return /^#[0-9A-Fa-f]{6}$/.test(s) ? s.toUpperCase() : fallback;
    };
    return {
      monthlyBudget: clampNum(p.monthlyBudget, 0, 100000000, 4000),
      currency: String(p.currency || 'RON').trim().slice(0, 10) || 'RON',
      themeMode: ['system', 'light', 'dark'].includes(mode) ? mode : 'dark',
      accentPalette: String(p.accentPalette || 'emerald').toLowerCase().slice(0, 30) || 'emerald',
      customAccentHex: cleanHex(p.customAccentHex, DEFAULT_PREFS.customAccentHex),
      heroCardStyle: String(p.heroCardStyle || 'emerald').toLowerCase().slice(0, 30) || 'emerald',
      customHeroHex: cleanHex(p.customHeroHex, DEFAULT_PREFS.customHeroHex),
      liquidGlassEnabled: Boolean(p.liquidGlassEnabled),
      glassIntensity: clampNum(p.glassIntensity, 0.2, 1.0, 0.65),
      effectsEnabled: p.effectsEnabled !== false,
      soundsEnabled: p.soundsEnabled !== false,
      voucherCardStyle: String(p.voucherCardStyle || 'amber').toLowerCase().slice(0, 30) || 'amber',
      voucherCustomHex: cleanHex(p.voucherCustomHex, DEFAULT_PREFS.voucherCustomHex),
      voucherDefaultValue: clampNum(p.voucherDefaultValue, 1, 10000, 40),
      voucherDefaultDays: Math.round(clampNum(p.voucherDefaultDays, 1, 31, 21)),
      voucherLoadDay: Math.round(clampNum(p.voucherLoadDay, 1, 31, 10)),
      voucherMonthlyTarget: clampNum(p.voucherMonthlyTarget, 0, 1000000, 0),
      themePreset: String(p.themePreset || 'emerald_private').trim().slice(0, 32) || 'emerald_private',
      customBgHex: cleanHex(p.customBgHex, ''),
      customSurfaceHex: cleanHex(p.customSurfaceHex, ''),
      customGoldHex: cleanHex(p.customGoldHex, DEFAULT_PREFS.customGoldHex),
      ambientStyle: ['ORBS', 'AURORA', 'MESH', 'CLEAN'].includes(ambient) ? ambient : 'ORBS',
      fontStyle: ['MODERN', 'IOS', 'EDITORIAL', 'TECH'].includes(font) ? font : 'MODERN',
      textScale: Number(clampNum(p.textScale, 0.85, 1.25, 1.0).toFixed(2)),
      cornerStyle: ['SHARP', 'BALANCED', 'PILL'].includes(corner) ? corner : 'BALANCED',
      cardDensity: ['COMPACT', 'NORMAL', 'RELAXED'].includes(density) ? density : 'NORMAL',
      dockStyle: ['CAPSULE', 'CLASSIC'].includes(dock) ? dock : 'CAPSULE',
      homeCardOrder: String(p.homeCardOrder ?? DEFAULT_PREFS.homeCardOrder).trim().slice(0, 200),
      hiddenHomeCards: String(p.hiddenHomeCards ?? '').trim().slice(0, 200),
      snowEnabled: p.snowEnabled !== false,
      snowIntensity: ['LIGHT', 'MEDIUM', 'HEAVY'].includes(snowInt) ? snowInt : 'MEDIUM',
    };
  }

  function normalizeInvestmentProfile(raw = {}) {
    const p = { ...DEFAULT_INVESTMENT_PROFILE, ...raw };
    const risk = String(p.riskProfile || 'BALANCED').toUpperCase();
    const horizon = String(p.horizon || 'LONG').toUpperCase();
    const goal = String(p.goalType || 'GROWTH').toUpperCase();
    return {
      riskProfile: ['CONSERVATIVE', 'BALANCED', 'GROWTH', 'AGGRESSIVE'].includes(risk) ? risk : 'BALANCED',
      horizon: ['SHORT', 'MEDIUM', 'LONG'].includes(horizon) ? horizon : 'LONG',
      goalType: ['EMERGENCY', 'HOUSE', 'INCOME', 'RETIREMENT', 'GROWTH'].includes(goal) ? goal : 'GROWTH',
      monthlyContribution: clampNum(p.monthlyContribution, 0, 10000000, 0),
      useAutoContribution: p.useAutoContribution !== false,
      initialCapital: clampNum(p.initialCapital, 0, 100000000, 0),
      emergencyMonthsTarget: Math.round(clampNum(p.emergencyMonthsTarget, 1, 24, 6)),
      currentEmergencyFund: clampNum(p.currentEmergencyFund, 0, 100000000, 0),
      annualInflationPct: Number(clampNum(p.annualInflationPct, 0, 30, 4.5).toFixed(1)),
      includeShortTerm: p.includeShortTerm !== false,
      projectionYears: Math.round(clampNum(p.projectionYears, 1, 40, 15)),
      completedStepsCsv: String(p.completedStepsCsv || '').slice(0, 500),
      customObjective: String(p.customObjective || '').trim().slice(0, 300),
    };
  }

  function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function verifyAccessPin(pin) {
    const clean = String(pin || '').trim();
    if (!clean) return false;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean));
    const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    return constantTimeEqual(hex, ACCESS_PIN_HASH);
  }

  function nameToSyntheticEmail(fullName) {
    const normalized = String(fullName || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 48);
    const localPart = normalized || 'utilizator';
    return `${localPart}@users.smartmoney.ro`;
  }

  function notify(eventType, payload = {}) {
    onChangeCb?.({ eventType, user: currentUser, ...payload });
  }

  function detachListeners() {
    unsubscribers.forEach((unsub) => { try { unsub(); } catch {} });
    unsubscribers = [];
  }

  async function writeTxDoc(uid, tx) {
    if (!fb || !uid) return;
    const norm = normalizeTx(tx);
    const ref = fb.doc(fb.db, 'users', uid, 'transactions', norm.syncId);
    const fields = {
      title: norm.title,
      amount: norm.amount,
      type: norm.type,
      category: norm.category,
      note: norm.note,
      timestamp: norm.timestamp,
      source: norm.source,
      wallet: norm.wallet,
      updatedAt: fb.serverTimestamp(),
    };
    if (norm.recurringRuleId) fields.recurringRuleId = norm.recurringRuleId;
    if (norm.deletedAt !== null) fields.deletedAt = norm.deletedAt;

    if (cache.remoteTxIds.has(norm.syncId)) {
      try {
        await fb.updateDoc(ref, fields);
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteTxIds.add(norm.syncId);
    await fb.setDoc(ref, {
      ...fields,
      syncId: norm.syncId,
      userId: uid,
      createdAt: fb.serverTimestamp(),
    });
  }

  async function writeRuleDoc(uid, rule) {
    if (!fb || !uid) return;
    const norm = normalizeRule(rule);
    const ref = fb.doc(fb.db, 'users', uid, 'recurringRules', norm.syncId);
    const fields = {
      title: norm.title,
      amount: norm.amount,
      type: norm.type,
      category: norm.category,
      frequency: norm.frequency,
      dayOfMonth: norm.dayOfMonth,
      nextDueAt: norm.nextDueAt,
      autoCreate: norm.autoCreate,
      remindDaysBefore: norm.remindDaysBefore,
      active: norm.active,
      updatedAt: fb.serverTimestamp(),
    };
    if (norm.deletedAt !== null) fields.deletedAt = norm.deletedAt;

    if (cache.remoteRuleIds.has(norm.syncId)) {
      try {
        await fb.updateDoc(ref, fields);
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteRuleIds.add(norm.syncId);
    await fb.setDoc(ref, {
      ...fields,
      syncId: norm.syncId,
      userId: uid,
      createdAt: fb.serverTimestamp(),
    });
  }

  async function writeGoalDoc(uid, goal) {
    if (!fb || !uid) return;
    const norm = normalizeGoal(goal);
    const ref = fb.doc(fb.db, 'users', uid, 'savingsGoals', norm.syncId);
    const fields = {
      title: norm.title,
      targetAmount: norm.targetAmount,
      currentAmount: norm.currentAmount,
      accentKey: norm.accentKey,
      updatedAt: fb.serverTimestamp(),
    };
    if (norm.targetDate !== null) fields.targetDate = norm.targetDate;
    if (norm.deletedAt !== null) fields.deletedAt = norm.deletedAt;

    if (cache.remoteGoalIds.has(norm.syncId)) {
      try {
        await fb.updateDoc(ref, fields);
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteGoalIds.add(norm.syncId);
    await fb.setDoc(ref, {
      ...fields,
      syncId: norm.syncId,
      userId: uid,
      createdAt: fb.serverTimestamp(),
    });
  }

  async function writeBudgetDoc(uid, category, limit) {
    if (!fb || !uid) return;
    const cat = sanitizeId(String(category || '').toUpperCase()).slice(0, 40);
    const ref = fb.doc(fb.db, 'users', uid, 'categoryBudgets', cat);
    const cleanLimit = Number(limit) || 0;
    if (cleanLimit <= 0) {
      cache.remoteBudgetIds.delete(cat);
      await fb.deleteDoc(ref).catch(() => {});
      return;
    }
    const val = clampNum(cleanLimit, 0, 100000000, 0);
    if (cache.remoteBudgetIds.has(cat)) {
      try {
        await fb.updateDoc(ref, { monthlyLimit: val, updatedAt: fb.serverTimestamp() });
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteBudgetIds.add(cat);
    await fb.setDoc(ref, {
      userId: uid,
      category: cat,
      monthlyLimit: val,
      createdAt: fb.serverTimestamp(),
      updatedAt: fb.serverTimestamp(),
    });
  }

  async function writeMonthlyGoalDoc(uid, monthKey, goalText) {
    if (!fb || !uid || !/^\d{4}-\d{2}$/.test(monthKey)) return;
    const ref = fb.doc(fb.db, 'users', uid, 'monthlyGoals', monthKey);
    const clean = String(goalText || '').trim().slice(0, 300);
    if (!clean) {
      cache.remoteMonthlyGoalIds.delete(monthKey);
      await fb.deleteDoc(ref).catch(() => {});
      return;
    }
    if (cache.remoteMonthlyGoalIds.has(monthKey)) {
      try {
        await fb.updateDoc(ref, { goalText: clean, updatedAt: fb.serverTimestamp() });
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteMonthlyGoalIds.add(monthKey);
    await fb.setDoc(ref, {
      userId: uid,
      monthKey,
      goalText: clean,
      createdAt: fb.serverTimestamp(),
      updatedAt: fb.serverTimestamp(),
    });
  }

  async function writePreferencesDoc(uid, prefs) {
    if (!fb || !uid) return;
    const norm = normalizePrefs(prefs);
    const ref = fb.doc(fb.db, 'users', uid, 'settings', 'preferences');
    const mode = norm.themeMode.toUpperCase();
    const fields = {
      monthlyBudget: norm.monthlyBudget,
      currency: norm.currency,
      themeMode: ['SYSTEM', 'LIGHT', 'DARK'].includes(mode) ? mode : 'DARK',
      accentPalette: norm.accentPalette.toUpperCase().slice(0, 30) || 'EMERALD',
      customAccentHex: String(norm.customAccentHex || DEFAULT_PREFS.customAccentHex).slice(0, 16),
      heroCardStyle: norm.heroCardStyle.toUpperCase().slice(0, 30) || 'EMERALD',
      customHeroHex: String(norm.customHeroHex || DEFAULT_PREFS.customHeroHex).slice(0, 16),
      liquidGlassEnabled: norm.liquidGlassEnabled,
      glassIntensity: norm.glassIntensity,
      effectsEnabled: norm.effectsEnabled,
      soundsEnabled: norm.soundsEnabled,
      voucherCardStyle: norm.voucherCardStyle.toUpperCase().slice(0, 30) || 'AMBER',
      voucherCustomHex: String(norm.voucherCustomHex || DEFAULT_PREFS.voucherCustomHex).slice(0, 16),
      voucherDefaultValue: norm.voucherDefaultValue,
      voucherDefaultDays: norm.voucherDefaultDays,
      voucherLoadDay: norm.voucherLoadDay,
      voucherMonthlyTarget: norm.voucherMonthlyTarget,
      themePreset: String(norm.themePreset || 'emerald_private').slice(0, 32) || 'emerald_private',
      customBgHex: String(norm.customBgHex || '').slice(0, 16),
      customSurfaceHex: String(norm.customSurfaceHex || '').slice(0, 16),
      customGoldHex: String(norm.customGoldHex || DEFAULT_PREFS.customGoldHex).slice(0, 16),
      ambientStyle: norm.ambientStyle,
      fontStyle: norm.fontStyle,
      textScale: norm.textScale,
      cornerStyle: norm.cornerStyle,
      cardDensity: norm.cardDensity,
      dockStyle: norm.dockStyle,
      homeCardOrder: String(norm.homeCardOrder || '').slice(0, 200),
      hiddenHomeCards: String(norm.hiddenHomeCards || '').slice(0, 200),
      snowEnabled: norm.snowEnabled,
      snowIntensity: norm.snowIntensity,
      updatedAt: fb.serverTimestamp(),
    };
    if (cache.remoteSettingIds.has('preferences')) {
      try {
        await fb.updateDoc(ref, fields);
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteSettingIds.add('preferences');
    await fb.setDoc(ref, {
      ...fields,
      userId: uid,
      createdAt: fb.serverTimestamp(),
    });
  }

  async function writeProfileDoc(uid, displayName) {
    if (!fb || !uid) return;
    const cleanName = String(displayName || 'Smart Money').trim().slice(0, 120) || 'Smart Money';
    const ref = fb.doc(fb.db, 'users', uid, 'settings', 'profile');
    if (cache.remoteSettingIds.has('profile')) {
      try {
        await fb.updateDoc(ref, { displayName: cleanName, updatedAt: fb.serverTimestamp() });
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteSettingIds.add('profile');
    await fb.setDoc(ref, {
      userId: uid,
      displayName: cleanName,
      createdAt: fb.serverTimestamp(),
      updatedAt: fb.serverTimestamp(),
    });
  }

  async function writeAiConfigDoc(uid, apiKey) {
    if (!fb || !uid) return;
    const ref = fb.doc(fb.db, 'users', uid, 'settings', 'aiConfig');
    const clean = String(apiKey || '').trim().slice(0, 256);
    if (!clean) {
      cache.remoteSettingIds.delete('aiConfig');
      await fb.deleteDoc(ref).catch(() => {});
      return;
    }
    if (cache.remoteSettingIds.has('aiConfig')) {
      try {
        await fb.updateDoc(ref, { apiKey: clean, updatedAt: fb.serverTimestamp() });
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteSettingIds.add('aiConfig');
    await fb.setDoc(ref, {
      userId: uid,
      apiKey: clean,
      createdAt: fb.serverTimestamp(),
      updatedAt: fb.serverTimestamp(),
    });
  }

  async function writeInvestmentProfileDoc(uid, profile) {
    if (!fb || !uid) return;
    const norm = normalizeInvestmentProfile(profile);
    const ref = fb.doc(fb.db, 'users', uid, 'settings', 'investmentProfile');
    const fields = {
      ...norm,
      updatedAt: fb.serverTimestamp(),
    };
    if (cache.remoteSettingIds.has('investmentProfile')) {
      try {
        await fb.updateDoc(ref, fields);
        return;
      } catch (e) {
        if (e?.code !== 'not-found') throw e;
      }
    }
    cache.remoteSettingIds.add('investmentProfile');
    await fb.setDoc(ref, {
      ...fields,
      userId: uid,
      createdAt: fb.serverTimestamp(),
    });
  }

  function attachListeners(user) {
    detachListeners();
    const uid = user.uid;
    cache.profile = {
      uid,
      displayName: user.displayName || 'Smart Money',
    };

    const txRef = fb.collection(fb.db, 'users', uid, 'transactions');
    unsubscribers.push(fb.onSnapshot(txRef, (snap) => {
      const nextAll = [];
      const ids = new Set();
      snap.forEach((d) => {
        ids.add(d.id);
        const data = d.data({ serverTimestamps: 'estimate' });
        nextAll.push(normalizeTx({ ...data, syncId: data.syncId || d.id, id: data.syncId || d.id }));
      });
      cache.remoteTxIds = ids;
      cache.allTransactions = nextAll;
      cache.transactions = nextAll.filter((t) => !t.deletedAt).sort((a, b) => b.timestamp - a.timestamp);
      markSnapSync(snap);
      notify('data', { collection: 'transactions' });
    }, (err) => { cache.lastSyncError = err?.message || 'Eroare sincronizare'; notify('sync'); console.warn('Firestore tx listener:', err); }));

    const budgetRef = fb.collection(fb.db, 'users', uid, 'categoryBudgets');
    unsubscribers.push(fb.onSnapshot(budgetRef, (snap) => {
      const map = {};
      const ids = new Set();
      snap.forEach((d) => {
        ids.add(d.id);
        const data = d.data();
        const lim = Number(data.monthlyLimit) || 0;
        if (lim > 0) map[String(data.category || d.id).toUpperCase()] = lim;
      });
      cache.remoteBudgetIds = ids;
      cache.budgets = map;
      markSnapSync(snap);
      notify('data', { collection: 'budgets' });
    }, (err) => console.warn('Firestore budgets listener:', err)));

    const rulesRef = fb.collection(fb.db, 'users', uid, 'recurringRules');
    unsubscribers.push(fb.onSnapshot(rulesRef, (snap) => {
      const all = [];
      const ids = new Set();
      snap.forEach((d) => {
        ids.add(d.id);
        const data = d.data({ serverTimestamps: 'estimate' });
        all.push(normalizeRule({ ...data, syncId: data.syncId || d.id }));
      });
      cache.remoteRuleIds = ids;
      cache.allRecurringRules = all;
      cache.recurringRules = all.filter((r) => !r.deletedAt);
      markSnapSync(snap);
      notify('data', { collection: 'recurringRules' });
    }, (err) => console.warn('Firestore rules listener:', err)));

    const goalsRef = fb.collection(fb.db, 'users', uid, 'savingsGoals');
    unsubscribers.push(fb.onSnapshot(goalsRef, (snap) => {
      const all = [];
      const ids = new Set();
      snap.forEach((d) => {
        ids.add(d.id);
        const data = d.data({ serverTimestamps: 'estimate' });
        all.push(normalizeGoal({ ...data, syncId: data.syncId || d.id }));
      });
      cache.remoteGoalIds = ids;
      cache.allSavingsGoals = all;
      cache.savingsGoals = all.filter((g) => !g.deletedAt);
      markSnapSync(snap);
      notify('data', { collection: 'savingsGoals' });
    }, (err) => console.warn('Firestore goals listener:', err)));

    const monthlyRef = fb.collection(fb.db, 'users', uid, 'monthlyGoals');
    unsubscribers.push(fb.onSnapshot(monthlyRef, (snap) => {
      const map = {};
      const ids = new Set();
      snap.forEach((d) => {
        ids.add(d.id);
        const data = d.data();
        const text = String(data.goalText || '').trim();
        if (text) map[d.id] = text;
      });
      cache.remoteMonthlyGoalIds = ids;
      cache.monthlyAiGoals = map;
      markSnapSync(snap);
      notify('data', { collection: 'monthlyGoals' });
    }, (err) => console.warn('Firestore monthlyGoals listener:', err)));

    const settingsRef = fb.collection(fb.db, 'users', uid, 'settings');
    unsubscribers.push(fb.onSnapshot(settingsRef, (snap) => {
      const ids = new Set();
      let foundPrefs = false;
      let foundProfile = false;
      let foundAi = false;
      snap.forEach((d) => {
        ids.add(d.id);
        const data = d.data({ serverTimestamps: 'estimate' });
        if (d.id === 'preferences') {
          foundPrefs = true;
          cache.prefs = normalizePrefs(data);
        } else if (d.id === 'profile') {
          foundProfile = true;
          cache.profile = { uid, displayName: String(data.displayName || user.displayName || 'Smart Money') };
        } else if (d.id === 'aiConfig') {
          foundAi = true;
          cache.geminiKey = String(data.apiKey || '');
        } else if (d.id === 'investmentProfile') {
          cache.investmentProfile = normalizeInvestmentProfile(data);
        }
      });
      cache.remoteSettingIds = ids;
      if (!foundAi) cache.geminiKey = '';
      if (!foundProfile && user.displayName) {
        trackWrite(writeProfileDoc(uid, user.displayName)).catch(() => {});
      }
      if (!foundPrefs && !snap.metadata.fromCache) {
        trackWrite(writePreferencesDoc(uid, cache.prefs)).catch(() => {});
      }
      markSnapSync(snap);
      notify('data', { collection: 'settings' });
    }, (err) => console.warn('Firestore settings listener:', err)));
  }

  async function init(onChange) {
    onChangeCb = onChange;
    if (!netListenersBound && typeof window !== 'undefined') {
      netListenersBound = true;
      window.addEventListener('online', () => { cache.online = true; cache.lastSyncError = ''; notify('sync'); });
      window.addEventListener('offline', () => { cache.online = false; notify('sync'); });
    }
    if (!fb) {
      fb = await import('./firebase-client.js');
    }
    return new Promise((resolve) => {
      let resolvedFirst = false;
      fb.onAuthStateChanged(fb.auth, (user) => {
        currentUser = user || null;
        if (currentUser) {
          attachListeners(currentUser);
        } else {
          detachListeners();
          resetCache();
        }
        notify('auth');
        if (!resolvedFirst) {
          resolvedFirst = true;
          resolve(currentUser);
        }
      });
    });
  }

  async function ensureFirebase() {
    if (!fb) fb = await import('./firebase-client.js');
    return fb;
  }

  async function registerWithNamePassword({ fullName, password, rememberMe }) {
    const client = await ensureFirebase();
    const cleanName = String(fullName || '').trim();
    const persistence = rememberMe ? client.browserLocalPersistence : client.inMemoryPersistence;
    await client.setPersistence(client.auth, persistence);
    const email = nameToSyntheticEmail(cleanName);
    const cred = await client.createUserWithEmailAndPassword(client.auth, email, password);
    await client.updateProfile(cred.user, { displayName: cleanName });
    currentUser = cred.user;
    cache.profile = { uid: cred.user.uid, displayName: cleanName };
    cache.prefs = { ...DEFAULT_PREFS };
    await Promise.all([
      writeProfileDoc(cred.user.uid, cleanName),
      writePreferencesDoc(cred.user.uid, cache.prefs),
    ]);
    return cache.profile;
  }

  async function loginWithNamePassword({ fullName, password, rememberMe }) {
    const client = await ensureFirebase();
    const cleanName = String(fullName || '').trim();
    const persistence = rememberMe ? client.browserLocalPersistence : client.inMemoryPersistence;
    await client.setPersistence(client.auth, persistence);
    const email = nameToSyntheticEmail(cleanName);
    const cred = await client.signInWithEmailAndPassword(client.auth, email, password);
    currentUser = cred.user;
    if (!cred.user.displayName && cleanName) {
      await client.updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    }
    return { uid: cred.user.uid, displayName: cred.user.displayName || cleanName };
  }

  async function loginWithGoogle({ rememberMe }) {
    const client = await ensureFirebase();
    const persistence = rememberMe ? client.browserLocalPersistence : client.inMemoryPersistence;
    await client.setPersistence(client.auth, persistence);
    const provider = new client.GoogleAuthProvider();
    const cred = await client.signInWithPopup(client.auth, provider);
    currentUser = cred.user;
    const name = cred.user.displayName || 'Utilizator Smart Money';
    await writeProfileDoc(cred.user.uid, name).catch(() => {});
    return { uid: cred.user.uid, displayName: name };
  }

  async function signOutUser() {
    detachListeners();
    resetCache();
    currentUser = null;
    if (fb) await fb.signOut(fb.auth);
    notify('auth');
  }

  function fingerprint(title, amount, timestamp) {
    const d = new Date(Number(timestamp) || Date.now());
    const dayKey = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const normTitle = String(title || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
    const cents = Math.round(Math.abs(Number(amount) || 0) * 100);
    return `${dayKey}|${cents}|${normTitle}`;
  }

  function splitCsvLine(line, delimiter) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === delimiter && !inQuotes) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }

  function parseFlexibleAmount(raw) {
    const cleaned = String(raw || '').replace(/[^0-9,.-]/g, '');
    if (!cleaned) return null;
    let normalized = cleaned;
    if (cleaned.includes(',') && cleaned.includes('.')) {
      normalized = cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.replace(/,/g, '');
    } else if (cleaned.includes(',')) {
      normalized = cleaned.replace(',', '.');
    }
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }

  function parseFlexibleDate(raw) {
    const s = String(raw || '').trim();
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12, 0).getTime();
    const eu = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})/);
    if (eu) return new Date(Number(eu[3]), Number(eu[2]) - 1, Number(eu[1]), 12, 0).getTime();
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
  }

  function guessCategory(title, type) {
    const l = String(title || '').toLowerCase();
    if (type === 'INCOME') {
      if (l.includes('salariu') || l.includes('salary')) return 'SALARY';
      if (l.includes('freelance') || l.includes('upwork')) return 'FREELANCE';
      if (l.includes('dividend') || l.includes('invest') || l.includes('doband')) return 'INVESTMENT';
      if (l.includes('cadou') || l.includes('bonus')) return 'GIFT';
      return 'OTHER_INCOME';
    }
    if (/mega|lidl|kaufland|carrefour|auchan|cafe|starbucks|glovo|tazz|restaurant|pizza/.test(l)) return 'FOOD';
    if (/uber|bolt|omv|petrom|rompetrol|mol|metro|stb|cfr|parcare|benzin/.test(l)) return 'TRANSPORT';
    if (/chirie|enel|engie|digi|orange|vodafone|apa nova|utilitati|intretinere/.test(l)) return 'HOUSING';
    if (/farmac|catena|sensiblu|drmax|regina maria|medlife|clinic|dent/.test(l)) return 'HEALTH';
    if (/netflix|spotify|youtube|cinema|steam|hbo|disney/.test(l)) return 'ENTERTAINMENT';
    if (/emag|zara|ikea|dedeman|altex|fashion|amazon/.test(l)) return 'SHOPPING';
    if (/udemy|coursera|carturesti|carte|curs|scoala/.test(l)) return 'EDUCATION';
    return 'OTHER_EXPENSE';
  }

  function parseCsvBankStatement(csvText, existingTransactions = []) {
    const lines = String(csvText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];
    const delimiter = (lines[0].split(';').length > lines[0].split(',').length) ? ';' : ',';
    const headers = splitCsvLine(lines[0], delimiter).map((h) => h.toLowerCase().trim());
    const findIdx = (re, fallback) => {
      const i = headers.findIndex((h) => re.test(h));
      return i >= 0 ? i : fallback;
    };
    const dateIdx = findIdx(/date|data/, 0);
    const descIdx = findIdx(/description|descriere|merchant|detalii|beneficiar|title/, 1);
    const amountIdx = findIdx(/amount|suma|valoare|debit/, 2);

    const existingFps = new Set(
      existingTransactions.filter((t) => !t.deletedAt).map((t) => fingerprint(t.title, t.amount, t.timestamp))
    );

    const out = [];
    for (let i = 1; i < Math.min(lines.length, 251); i += 1) {
      const cols = splitCsvLine(lines[i], delimiter);
      if (cols.length <= Math.max(dateIdx, descIdx, amountIdx)) continue;
      const rawAmt = parseFlexibleAmount(cols[amountIdx]);
      if (rawAmt === null || Math.abs(rawAmt) < 0.01) continue;
      const type = rawAmt < 0 ? 'EXPENSE' : 'INCOME';
      const amount = Math.abs(rawAmt);
      const title = String(cols[descIdx] || 'Import bancar').trim().slice(0, 120);
      const timestamp = parseFlexibleDate(cols[dateIdx]);
      const fp = fingerprint(title, amount, timestamp);
      const isDuplicate = existingFps.has(fp);
      out.push({
        tempId: genId(),
        title,
        amount,
        type,
        category: guessCategory(title, type),
        note: 'Importat din extras CSV',
        timestamp,
        source: 'CSV',
        wallet: 'MAIN',
        selected: !isDuplicate,
        isDuplicate,
      });
    }
    return out;
  }

  function advanceDue(currentMs, frequency, dayOfMonth) {
    const d = new Date(currentMs);
    if (frequency === 'WEEKLY') d.setDate(d.getDate() + 7);
    else if (frequency === 'YEARLY') d.setFullYear(d.getFullYear() + 1);
    else {
      d.setMonth(d.getMonth() + 1);
      const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(Math.max(1, dayOfMonth || 1), maxDay));
    }
    return d.getTime();
  }

  function processDueRecurringRules() {
    const now = Date.now();
    const uid = currentUser?.uid;
    const rules = cache.allRecurringRules.map(normalizeRule);
    const txs = cache.allTransactions.map(normalizeTx);
    const newTxs = [];
    const dirtyRules = [];
    const reminders = [];

    for (const rule of rules) {
      if (rule.deletedAt || !rule.active) continue;
      let nextDue = Number(rule.nextDueAt) || now;
      let changed = false;
      while (nextDue <= now) {
        if (rule.autoCreate !== false) {
          const recSyncId = sanitizeId(`rec-${rule.syncId}-${nextDue}`);
          if (!txs.some((t) => t.syncId === recSyncId)) {
            const generated = normalizeTx({
              syncId: recSyncId,
              title: rule.title,
              amount: rule.amount,
              type: rule.type,
              category: rule.category,
              note: 'Generat automat (plată recurentă)',
              timestamp: nextDue,
              isRecurring: true,
              source: 'RECURRING',
              recurringRuleId: rule.syncId,
              wallet: 'MAIN',
              updatedAt: now,
            });
            txs.unshift(generated);
            newTxs.push(generated);
          }
        }
        nextDue = advanceDue(nextDue, rule.frequency || 'MONTHLY', rule.dayOfMonth || 1);
        rule.nextDueAt = nextDue;
        rule.updatedAt = now;
        changed = true;
      }
      if (changed) dirtyRules.push(rule);
      const remindDays = Number(rule.remindDaysBefore ?? 2);
      const windowMs = Math.max(0, remindDays) * 86400000;
      if (remindDays > 0 && nextDue - now >= 0 && nextDue - now <= windowMs) {
        reminders.push({ ...rule });
      }
    }

    if (uid) {
      newTxs.forEach((t) => trackWrite(writeTxDoc(uid, t)).catch((e) => console.warn('Recurring tx write:', e)));
      dirtyRules.forEach((r) => trackWrite(writeRuleDoc(uid, r)).catch((e) => console.warn('Recurring rule write:', e)));
    }
    cache.allTransactions = txs;
    cache.transactions = txs.filter((t) => !t.deletedAt);
    cache.allRecurringRules = rules;
    cache.recurringRules = rules.filter((r) => !r.deletedAt);
    return { transactions: cache.transactions, rules: cache.recurringRules, reminders };
  }

  function saveTransactions(nextList) {
    const uid = currentUser?.uid;
    const prevBySync = new Map(cache.transactions.map((t) => [t.syncId, t]));
    const normalized = nextList.map(normalizeTx);
    const nextBySync = new Map(normalized.map((t) => [t.syncId, t]));

    if (uid) {
      // Soft-delete removed items
      for (const [syncId, prev] of prevBySync.entries()) {
        if (!nextBySync.has(syncId)) {
          const deleted = { ...prev, deletedAt: Date.now(), updatedAt: Date.now() };
          trackWrite(writeTxDoc(uid, deleted)).catch((e) => console.warn('Delete tx:', e));
        }
      }
      // Upsert created or updated items
      for (const item of normalized) {
        const prev = prevBySync.get(item.syncId);
        if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
          trackWrite(writeTxDoc(uid, item)).catch((e) => console.warn('Save tx:', e));
        }
      }
    }
    cache.transactions = normalized.filter((t) => !t.deletedAt);
  }

  function saveRecurringRules(nextList) {
    const uid = currentUser?.uid;
    const prevBySync = new Map(cache.recurringRules.map((r) => [r.syncId, r]));
    const normalized = nextList.map(normalizeRule);
    const nextBySync = new Map(normalized.map((r) => [r.syncId, r]));

    if (uid) {
      for (const [syncId, prev] of prevBySync.entries()) {
        if (!nextBySync.has(syncId)) {
          trackWrite(writeRuleDoc(uid, { ...prev, deletedAt: Date.now(), updatedAt: Date.now() })).catch((e) => console.warn('Delete rule:', e));
        }
      }
      for (const rule of normalized) {
        const prev = prevBySync.get(rule.syncId);
        if (!prev || JSON.stringify(prev) !== JSON.stringify(rule)) {
          trackWrite(writeRuleDoc(uid, rule)).catch((e) => console.warn('Save rule:', e));
        }
      }
    }
    cache.recurringRules = normalized.filter((r) => !r.deletedAt);
  }

  function saveSavingsGoals(nextList) {
    const uid = currentUser?.uid;
    const prevBySync = new Map(cache.savingsGoals.map((g) => [g.syncId, g]));
    const normalized = nextList.map(normalizeGoal);
    const nextBySync = new Map(normalized.map((g) => [g.syncId, g]));

    if (uid) {
      for (const [syncId, prev] of prevBySync.entries()) {
        if (!nextBySync.has(syncId)) {
          trackWrite(writeGoalDoc(uid, { ...prev, deletedAt: Date.now(), updatedAt: Date.now() })).catch((e) => console.warn('Delete goal:', e));
        }
      }
      for (const goal of normalized) {
        const prev = prevBySync.get(goal.syncId);
        if (!prev || JSON.stringify(prev) !== JSON.stringify(goal)) {
          trackWrite(writeGoalDoc(uid, goal)).catch((e) => console.warn('Save goal:', e));
        }
      }
    }
    cache.savingsGoals = normalized.filter((g) => !g.deletedAt);
  }

  function saveBudgets(nextMap) {
    const uid = currentUser?.uid;
    const prev = { ...cache.budgets };
    const clean = {};
    Object.entries(nextMap || {}).forEach(([k, v]) => {
      const lim = Number(v);
      if (lim > 0) clean[String(k).toUpperCase()] = lim;
    });
    if (uid) {
      const allKeys = new Set([...Object.keys(prev), ...Object.keys(clean)]);
      allKeys.forEach((cat) => {
        if (prev[cat] !== clean[cat]) {
          trackWrite(writeBudgetDoc(uid, cat, clean[cat] || 0)).catch((e) => console.warn('Save budget:', e));
        }
      });
    }
    cache.budgets = clean;
  }

  function saveMonthlyAiGoals(nextMap) {
    const uid = currentUser?.uid;
    const prev = { ...cache.monthlyAiGoals };
    const clean = {};
    Object.entries(nextMap || {}).forEach(([k, v]) => {
      const text = String(v || '').trim().slice(0, 300);
      if (/^\d{4}-\d{2}$/.test(k) && text) clean[k] = text;
    });
    if (uid) {
      const allKeys = new Set([...Object.keys(prev), ...Object.keys(clean)]);
      allKeys.forEach((mk) => {
        if (prev[mk] !== clean[mk]) {
          trackWrite(writeMonthlyGoalDoc(uid, mk, clean[mk] || '')).catch((e) => console.warn('Save monthlyGoal:', e));
        }
      });
    }
    cache.monthlyAiGoals = clean;
  }

  function upsertTransaction(tx) {
    const uid = currentUser?.uid;
    const norm = normalizeTx(tx);
    const idx = cache.transactions.findIndex((t) => t.syncId === norm.syncId);
    if (idx >= 0) cache.transactions[idx] = norm;
    else cache.transactions.unshift(norm);
    if (uid) trackWrite(writeTxDoc(uid, norm)).catch((e) => console.warn('Upsert tx:', e));
    return norm;
  }

  function softDeleteTransaction(tx) {
    const uid = currentUser?.uid;
    const deleted = normalizeTx({ ...tx, deletedAt: Date.now(), updatedAt: Date.now() });
    cache.transactions = cache.transactions.filter((t) => t.syncId !== deleted.syncId);
    if (uid) trackWrite(writeTxDoc(uid, deleted)).catch((e) => console.warn('Soft delete tx:', e));
  }

  function softDeleteRule(rule) {
    const uid = currentUser?.uid;
    const deleted = normalizeRule({ ...rule, deletedAt: Date.now(), updatedAt: Date.now() });
    cache.recurringRules = cache.recurringRules.filter((r) => r.syncId !== deleted.syncId);
    if (uid) trackWrite(writeRuleDoc(uid, deleted)).catch((e) => console.warn('Soft delete rule:', e));
  }

  function softDeleteGoal(goal) {
    const uid = currentUser?.uid;
    const deleted = normalizeGoal({ ...goal, deletedAt: Date.now(), updatedAt: Date.now() });
    cache.savingsGoals = cache.savingsGoals.filter((g) => g.syncId !== deleted.syncId);
    if (uid) trackWrite(writeGoalDoc(uid, deleted)).catch((e) => console.warn('Soft delete goal:', e));
  }

  function savePreferences(prefs) {
    cache.prefs = normalizePrefs(prefs);
    if (currentUser?.uid) {
      trackWrite(writePreferencesDoc(currentUser.uid, cache.prefs)).catch((e) => console.warn('Save prefs:', e));
    }
  }

  function saveGeminiKey(key) {
    cache.geminiKey = String(key || '').trim();
    if (currentUser?.uid) {
      trackWrite(writeAiConfigDoc(currentUser.uid, cache.geminiKey)).catch((e) => console.warn('Save AI config:', e));
    }
  }

  function saveInvestmentProfile(profile) {
    cache.investmentProfile = normalizeInvestmentProfile(profile);
    if (currentUser?.uid) {
      trackWrite(writeInvestmentProfileDoc(currentUser.uid, cache.investmentProfile)).catch((e) => console.warn('Save investmentProfile:', e));
    }
    notify('data', { collection: 'investmentProfile' });
  }

  async function clearAllData() {
    const uid = currentUser?.uid;
    cache.transactions = [];
    cache.allTransactions = [];
    cache.budgets = {};
    cache.recurringRules = [];
    cache.allRecurringRules = [];
    cache.savingsGoals = [];
    cache.allSavingsGoals = [];
    cache.monthlyAiGoals = {};
    if (!uid || !fb) return;

    const cols = ['transactions', 'categoryBudgets', 'recurringRules', 'savingsGoals', 'monthlyGoals'];
    for (const colName of cols) {
      const snap = await fb.getDocs(fb.collection(fb.db, 'users', uid, colName));
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = fb.writeBatch(fb.db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await trackWrite(batch.commit());
      }
    }
    cache.remoteTxIds.clear();
    cache.remoteBudgetIds.clear();
    cache.remoteRuleIds.clear();
    cache.remoteGoalIds.clear();
    cache.remoteMonthlyGoalIds.clear();
  }

  return {
    DEFAULT_PREFS,
    init,
    getSyncStatus,
    verifyAccessPin,
    registerWithNamePassword,
    loginWithNamePassword,
    loginWithGoogle,
    signOut: signOutUser,
    isSignedIn: () => Boolean(currentUser),
    genId,
    fingerprint,
    parseCsvBankStatement,
    processDueRecurringRules,
    getTransactions: () => [...cache.transactions],
    saveTransactions,
    upsertTransaction,
    softDeleteTransaction,
    getRecurringRules: () => [...cache.recurringRules],
    saveRecurringRules,
    softDeleteRule,
    getSavingsGoals: () => [...cache.savingsGoals],
    saveSavingsGoals,
    softDeleteGoal,
    getMonthlyAiGoals: () => ({ ...cache.monthlyAiGoals }),
    saveMonthlyAiGoals,
    getBudgets: () => ({ ...cache.budgets }),
    saveBudgets,
    getPreferences: () => ({ ...cache.prefs }),
    savePreferences,
    getInvestmentProfile: () => ({ ...cache.investmentProfile }),
    saveInvestmentProfile,
    getProfile: () => (cache.profile ? { ...cache.profile } : null),
    getGeminiKey: () => cache.geminiKey || '',
    saveGeminiKey,
    exportBackup() {
      const prefs = { ...cache.prefs };
      const txs = cache.transactions.map((t) => ({
        syncId: t.syncId,
        title: t.title,
        amount: t.amount,
        type: t.type,
        category: t.category,
        note: t.note,
        timestamp: t.timestamp,
        isRecurring: t.isRecurring,
        source: t.source,
        ...(t.recurringRuleId ? { recurringRuleId: t.recurringRuleId } : {}),
        wallet: t.wallet,
        updatedAt: t.updatedAt,
      }));
      return JSON.stringify({
        app: 'Smart Money',
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        transactions: txs,
        budgets: { ...cache.budgets },
        recurringRules: [...cache.recurringRules],
        savingsGoals: [...cache.savingsGoals],
        monthlyAiGoals: { ...cache.monthlyAiGoals },
        investmentProfile: { ...cache.investmentProfile },
        preferences: {
          ...prefs,
          themeMode: String(prefs.themeMode || 'dark').toUpperCase(),
          accentPalette: String(prefs.accentPalette || 'emerald').toUpperCase(),
          heroCardStyle: String(prefs.heroCardStyle || 'emerald').toUpperCase(),
          voucherCardStyle: String(prefs.voucherCardStyle || 'amber').toUpperCase(),
        },
      }, null, 2);
    },
    importBackup(jsonText, replaceExisting = false) {
      const data = JSON.parse(jsonText);
      const existingTx = replaceExisting ? [] : [...cache.transactions];
      const syncIds = new Set(existingTx.map((t) => t.syncId));
      const fps = new Set(existingTx.filter((t) => !t.deletedAt).map((t) => fingerprint(t.title, t.amount, t.timestamp)));
      let addedCount = 0;

      if (Array.isArray(data.transactions)) {
        const merged = [...existingTx];
        for (const raw of data.transactions) {
          if (raw.deletedAt) continue;
          const norm = normalizeTx(raw);
          const fp = fingerprint(norm.title, norm.amount, norm.timestamp);
          if (replaceExisting || (!syncIds.has(norm.syncId) && !fps.has(fp))) {
            merged.push(norm);
            syncIds.add(norm.syncId);
            fps.add(fp);
            addedCount += 1;
          }
        }
        saveTransactions(merged);
      }

      if (data.budgets && typeof data.budgets === 'object') {
        const mergedBudgets = replaceExisting ? {} : { ...cache.budgets };
        Object.entries(data.budgets).forEach(([k, v]) => {
          const lim = Number(v);
          if (lim > 0) mergedBudgets[k.toUpperCase()] = lim;
        });
        saveBudgets(mergedBudgets);
      }

      if (Array.isArray(data.recurringRules)) {
        const existingRules = replaceExisting ? [] : [...cache.recurringRules];
        const map = new Map(existingRules.map((r) => [r.syncId, r]));
        data.recurringRules.filter((r) => !r.deletedAt).forEach((r) => {
          const norm = normalizeRule(r);
          map.set(norm.syncId, norm);
        });
        saveRecurringRules(Array.from(map.values()));
      }

      if (Array.isArray(data.savingsGoals)) {
        const existingGoals = replaceExisting ? [] : [...cache.savingsGoals];
        const map = new Map(existingGoals.map((g) => [g.syncId, g]));
        data.savingsGoals.filter((g) => !g.deletedAt).forEach((g) => {
          const norm = normalizeGoal(g);
          map.set(norm.syncId, norm);
        });
        saveSavingsGoals(Array.from(map.values()));
      }

      if (data.monthlyAiGoals && typeof data.monthlyAiGoals === 'object') {
        const mergedMonthlyGoals = replaceExisting ? {} : { ...cache.monthlyAiGoals };
        Object.entries(data.monthlyAiGoals).forEach(([k, v]) => {
          const text = String(v || '').trim().slice(0, 300);
          if (/^\d{4}-\d{2}$/.test(k) && text) mergedMonthlyGoals[k] = text;
        });
        saveMonthlyAiGoals(mergedMonthlyGoals);
      }

      if (data.investmentProfile && typeof data.investmentProfile === 'object') {
        saveInvestmentProfile(data.investmentProfile);
      }

      if (data.preferences && typeof data.preferences === 'object') {
        savePreferences(data.preferences);
      }

      return addedCount;
    },
    clearAllData,
  };
})();
