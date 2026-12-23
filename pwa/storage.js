/* Local-only persistence, Web Crypto PBKDF2 hashing, WebAuthn Face ID / Touch ID,
   Recurring rules engine, CSV statement parser, and Unified Backup v2 (1:1 compatible with Android) */
window.SmartStorage = (() => {
  const KEYS = {
    tx: 'sm_transactions_v1',
    budgets: 'sm_budgets_v1',
    prefs: 'sm_preferences_v1',
    profile: 'sm_profile_v1',
    geminiKey: 'sm_gemini_key_v1',
    recurring: 'sm_recurring_v1',
    goals: 'sm_goals_v1',
    monthlyAiGoals: 'sm_monthly_ai_goals_v1',
  };

  const DEFAULT_PREFS = {
    monthlyBudget: 4000,
    currency: 'RON',
    themeMode: 'dark',
    accentPalette: 'emerald',
    customAccentHex: '#3ED6A0',
    heroCardStyle: 'emerald',
    liquidGlassEnabled: true,
    glassIntensity: 0.65,
  };

  function genId() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function normalizeTx(tx) {
    const now = Date.now();
    return {
      id: tx.id || now + Math.floor(Math.random() * 1000),
      syncId: tx.syncId || genId(),
      title: String(tx.title || 'Tranzacție').trim(),
      amount: Math.max(0.01, Number(tx.amount) || 0.01),
      type: String(tx.type || 'EXPENSE').toUpperCase() === 'INCOME' ? 'INCOME' : 'EXPENSE',
      category: String(tx.category || (tx.type === 'INCOME' ? 'SALARY' : 'OTHER_EXPENSE')).toUpperCase(),
      note: String(tx.note || '').trim(),
      timestamp: Number(tx.timestamp) || now,
      isRecurring: Boolean(tx.isRecurring || tx.source === 'RECURRING'),
      source: String(tx.source || 'MANUAL').toUpperCase(),
      recurringRuleId: tx.recurringRuleId || null,
      wallet: String(tx.wallet || 'MAIN').toUpperCase() === 'MEAL_VOUCHERS' ? 'MEAL_VOUCHERS' : 'MAIN',
      updatedAt: Number(tx.updatedAt) || Number(tx.timestamp) || now,
      deletedAt: tx.deletedAt ? Number(tx.deletedAt) : null,
    };
  }

  function bufToB64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async function hashPassword(password, saltB64) {
    const salt = saltB64 ? b64ToBuf(saltB64) : crypto.getRandomValues(new Uint8Array(16)).buffer;
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      256
    );
    return { salt: bufToB64(salt), hash: bufToB64(bits) };
  }

  function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function isBiometricSupported() {
    if (!window.PublicKeyCredential || !navigator.credentials) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  async function registerBiometricPasskey(displayName, email) {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Smart Money' },
        user: {
          id: userId,
          name: email || 'user@smartmoney.local',
          displayName: displayName || 'Smart Money',
        },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000,
      },
    });
    return bufToB64(credential.rawId);
  }

  async function verifyBiometricPasskey(credentialIdB64) {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ type: 'public-key', id: b64ToBuf(credentialIdB64), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return true;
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
    const rules = readJson(KEYS.recurring, []);
    const txs = readJson(KEYS.tx, []).map(normalizeTx);
    let txChanged = false;
    let rulesChanged = false;
    const reminders = [];

    for (const rule of rules) {
      if (rule.deletedAt || !rule.active) continue;
      let nextDue = Number(rule.nextDueAt) || now;
      while (nextDue <= now) {
        if (rule.autoCreate !== false) {
          const recSyncId = `rec-${rule.syncId}-${nextDue}`;
          if (!txs.some((t) => t.syncId === recSyncId)) {
            txs.unshift(normalizeTx({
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
            }));
            txChanged = true;
          }
        }
        nextDue = advanceDue(nextDue, rule.frequency || 'MONTHLY', rule.dayOfMonth || 1);
        rule.nextDueAt = nextDue;
        rule.updatedAt = now;
        rulesChanged = true;
      }
      const remindDays = Number(rule.remindDaysBefore ?? 2);
      const windowMs = Math.max(0, remindDays) * 86400000;
      if (remindDays > 0 && nextDue - now >= 0 && nextDue - now <= windowMs) {
        reminders.push({ ...rule });
      }
    }
    if (txChanged) writeJson(KEYS.tx, txs);
    if (rulesChanged) writeJson(KEYS.recurring, rules);
    return { transactions: txs.filter((t) => !t.deletedAt), rules: rules.filter((r) => !r.deletedAt), reminders };
  }

  return {
    DEFAULT_PREFS,
    genId,
    fingerprint,
    parseCsvBankStatement,
    processDueRecurringRules,
    getTransactions: () => readJson(KEYS.tx, []).map(normalizeTx).filter((t) => !t.deletedAt),
    saveTransactions: (list) => writeJson(KEYS.tx, list.map(normalizeTx)),
    getRecurringRules: () => readJson(KEYS.recurring, []).filter((r) => !r.deletedAt),
    saveRecurringRules: (list) => writeJson(KEYS.recurring, list),
    getSavingsGoals: () => readJson(KEYS.goals, []).filter((g) => !g.deletedAt),
    saveSavingsGoals: (list) => writeJson(KEYS.goals, list),
    getMonthlyAiGoals: () => readJson(KEYS.monthlyAiGoals, {}),
    saveMonthlyAiGoals: (map) => writeJson(KEYS.monthlyAiGoals, map || {}),
    getBudgets: () => readJson(KEYS.budgets, {}),
    saveBudgets: (map) => writeJson(KEYS.budgets, map),
    getPreferences: () => ({ ...DEFAULT_PREFS, ...readJson(KEYS.prefs, {}) }),
    savePreferences: (prefs) => writeJson(KEYS.prefs, prefs),
    getProfile: () => readJson(KEYS.profile, null),
    saveProfile: (profile) => writeJson(KEYS.profile, profile),
    getGeminiKey: () => localStorage.getItem(KEYS.geminiKey) || '',
    saveGeminiKey: (key) => {
      if (key && key.trim()) localStorage.setItem(KEYS.geminiKey, key.trim());
      else localStorage.removeItem(KEYS.geminiKey);
    },
    async createProfile({ displayName, email, password, biometricEnabled, biometricPreference }) {
      const { salt, hash } = await hashPassword(password);
      let credentialId = null;
      if (biometricEnabled) {
        try {
          credentialId = await registerBiometricPasskey(displayName, email);
        } catch {
          credentialId = null;
          biometricEnabled = false;
        }
      }
      const profile = {
        displayName: displayName.trim(),
        email: email.trim(),
        passwordSalt: salt,
        passwordHash: hash,
        biometricEnabled,
        biometricPreference: biometricPreference || 'any',
        credentialId,
        createdAt: Date.now(),
      };
      writeJson(KEYS.profile, profile);
      return profile;
    },
    async verifyPassword(password) {
      const profile = readJson(KEYS.profile, null);
      if (!profile) return false;
      const { hash } = await hashPassword(password, profile.passwordSalt);
      return constantTimeEqual(hash, profile.passwordHash);
    },
    isBiometricSupported,
    registerBiometricPasskey,
    verifyBiometricPasskey,
    exportBackup() {
      const prefs = { ...DEFAULT_PREFS, ...readJson(KEYS.prefs, {}) };
      const txs = readJson(KEYS.tx, []).map(normalizeTx).filter((t) => !t.deletedAt).map((t) => ({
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
        budgets: readJson(KEYS.budgets, {}),
        recurringRules: readJson(KEYS.recurring, []).filter((r) => !r.deletedAt),
        savingsGoals: readJson(KEYS.goals, []).filter((g) => !g.deletedAt),
        monthlyAiGoals: readJson(KEYS.monthlyAiGoals, {}),
        preferences: {
          ...prefs,
          themeMode: String(prefs.themeMode || 'dark').toUpperCase(),
          accentPalette: String(prefs.accentPalette || 'emerald').toUpperCase(),
          heroCardStyle: String(prefs.heroCardStyle || 'emerald').toUpperCase(),
        },
      }, null, 2);
    },
    importBackup(jsonText, replaceExisting = false) {
      const data = JSON.parse(jsonText);
      const existingTx = replaceExisting ? [] : readJson(KEYS.tx, []).map(normalizeTx);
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
        writeJson(KEYS.tx, merged);
      }

      if (data.budgets && typeof data.budgets === 'object') {
        const mergedBudgets = replaceExisting ? {} : readJson(KEYS.budgets, {});
        Object.entries(data.budgets).forEach(([k, v]) => {
          const lim = Number(v);
          if (lim > 0) mergedBudgets[k.toUpperCase()] = lim;
        });
        writeJson(KEYS.budgets, mergedBudgets);
      }

      if (Array.isArray(data.recurringRules)) {
        const existingRules = replaceExisting ? [] : readJson(KEYS.recurring, []);
        const map = new Map(existingRules.map((r) => [r.syncId, r]));
        data.recurringRules.filter((r) => !r.deletedAt).forEach((r) => {
          const id = r.syncId || genId();
          map.set(id, { ...r, syncId: id });
        });
        writeJson(KEYS.recurring, Array.from(map.values()));
      }

      if (Array.isArray(data.savingsGoals)) {
        const existingGoals = replaceExisting ? [] : readJson(KEYS.goals, []);
        const map = new Map(existingGoals.map((g) => [g.syncId, g]));
        data.savingsGoals.filter((g) => !g.deletedAt).forEach((g) => {
          const id = g.syncId || genId();
          map.set(id, { ...g, syncId: id });
        });
        writeJson(KEYS.goals, Array.from(map.values()));
      }

      if (data.monthlyAiGoals && typeof data.monthlyAiGoals === 'object') {
        const mergedMonthlyGoals = replaceExisting ? {} : readJson(KEYS.monthlyAiGoals, {});
        Object.entries(data.monthlyAiGoals).forEach(([k, v]) => {
          const text = String(v || '').trim().slice(0, 300);
          if (/^\d{4}-\d{2}$/.test(k) && text) mergedMonthlyGoals[k] = text;
        });
        writeJson(KEYS.monthlyAiGoals, mergedMonthlyGoals);
      }

      if (data.preferences && typeof data.preferences === 'object') {
        const p = data.preferences;
        writeJson(KEYS.prefs, {
          ...DEFAULT_PREFS,
          ...p,
          themeMode: String(p.themeMode || 'dark').toLowerCase(),
          accentPalette: String(p.accentPalette || 'emerald').toLowerCase(),
          heroCardStyle: String(p.heroCardStyle || 'emerald').toLowerCase(),
        });
      }

      return addedCount;
    },
    clearAllData() {
      localStorage.removeItem(KEYS.tx);
      localStorage.removeItem(KEYS.budgets);
      localStorage.removeItem(KEYS.recurring);
      localStorage.removeItem(KEYS.goals);
      localStorage.removeItem(KEYS.monthlyAiGoals);
    },
  };
})();
