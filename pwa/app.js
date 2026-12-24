/* Smart Money PWA Controller — native-feeling offline-first personal finance app
   Includes: Unified Backup v2, Meal Vouchers wallet, Smart Capture (Receipt/CSV/Voice), Recurring & Goals */
(() => {
  const { MONTHS_RO, SHORT_MONTHS, CATEGORIES, PALETTES, HERO_STYLES, VOUCHER_STYLES, ICONS, esc, applyPreferences, resolveHeroStyle, resolveVoucherStyle, formatAmount, formatShortDate, initials, firstName, getCategory } = window.SmartTheme;
  const Store = window.SmartStorage;
  const Charts = window.SmartCharts;
  const AI = window.SmartAI;
  const Analytics = window.SmartAnalytics;
  const Inv = window.SmartInvestments;
  const InvUI = window.SmartInvestmentsUI;

  const now = new Date();
  const state = {
    transactions: Store.getTransactions(),
    recurringRules: Store.getRecurringRules(),
    savingsGoals: Store.getSavingsGoals(),
    monthlyAiGoals: Store.getMonthlyAiGoals(),
    reminders: [],
    budgets: Store.getBudgets(),
    prefs: Store.getPreferences(),
    investmentProfile: Store.getInvestmentProfile ? Store.getInvestmentProfile() : {},
    profile: Store.getProfile(),
    geminiKey: Store.getGeminiKey(),
    syncStatus: Store.getSyncStatus ? Store.getSyncStatus() : { mode: 'synced', pendingWrites: 0, online: true, lastSyncedAt: null, error: '' },
    undoQueue: [],
    authLoading: true,
    unlocked: false,
    pinVerified: false,
    pinInput: '',
    pinError: '',
    pinShaking: false,
    authMode: 'create',
    rememberMe: true,
    pwVisible: false,
    authBusy: false,
    authError: '',
    installBannerDismissed: false,
    deepLinkHandled: false,
    tab: 'dashboard',
    showPersonalization: false,
    showVouchers: false,
    showInvestments: false,
    investSubTab: 'summary',
    investProjYear: null,
    investPlan: null,
    investAiStatus: 'idle',
    investAiError: '',
    investChat: [],
    investChatSending: false,
    month: { year: now.getFullYear(), index: now.getMonth() },
    balanceHidden: false,
    txFilters: {
      search: '',
      wallet: 'ALL', // ALL | MAIN | MEAL_VOUCHERS
      type: 'ALL', // ALL | EXPENSE | INCOME
      category: null,
      dateRange: 'ALL', // ALL | MONTH | 30D | CUSTOM
      dateFrom: '',
      dateTo: '',
      minAmount: '',
      maxAmount: '',
      sort: 'NEWEST', // NEWEST | OLDEST | AMOUNT_DESC | AMOUNT_ASC
    },
    txPageLimit: 30,
    statsScope: 'MAIN', // MAIN | MEAL_VOUCHERS | COMBINED
    selectedDonutCat: null,
    selectedCashflowIdx: null,
    aiStatus: 'idle',
    aiResult: null,
    aiError: '',
    aiIncludeVouchers: false,
    aiCache: {},
    chat: [],
    chatSending: false,
    lastNewSyncId: null,
    monthAnim: '',
    balanceAnim: false,
  };

  const $ = (id) => document.getElementById(id);
  const haptic = (ms = 10) => { try { navigator.vibrate?.(ms); } catch {} };

  function formatLocalIso(ts) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  let fxAudioCtx = null;
  function playFxSound(kind = 'tap') {
    if (state.prefs.effectsEnabled === false || state.prefs.soundsEnabled === false) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!fxAudioCtx) fxAudioCtx = new AC();
      if (fxAudioCtx.state === 'suspended') fxAudioCtx.resume().catch(() => {});

      const playTone = (freq, startOffset, dur, gainPeak = 0.04, type = 'sine', endFreq = null) => {
        const t0 = fxAudioCtx.currentTime + startOffset;
        const osc = fxAudioCtx.createOscillator();
        const gain = fxAudioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(fxAudioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      };

      if (kind === 'income' || kind === 'goal') {
        playTone(523.25, 0, 0.12, 0.045, 'triangle');
        playTone(659.25, 0.06, 0.14, 0.045, 'triangle');
        playTone(783.99, 0.12, 0.18, 0.05, 'triangle');
      } else if (kind === 'expense') {
        playTone(440, 0, 0.09, 0.035, 'sine', 330);
        playTone(349.23, 0.05, 0.12, 0.035, 'sine', 293.66);
      } else if (kind === 'delete') {
        playTone(260, 0, 0.13, 0.04, 'triangle', 140);
      } else if (kind === 'switch') {
        playTone(480, 0, 0.06, 0.022, 'sine', 580);
      } else {
        playTone(620, 0, 0.045, 0.018, 'sine', 520);
      }
    } catch {}
  }

  function spawnBurst(kindOrHex = 'primary', originEl = null) {
    if (state.prefs.effectsEnabled === false) return;
    let layer = $('fxParticleLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'fxParticleLayer';
      layer.className = 'fx-particle-layer';
      layer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(layer);
    }

    const palette = kindOrHex === 'income'
      ? ['#26C28F', '#6EF2BE', '#EAC26E', '#FFFFFF']
      : kindOrHex === 'expense'
        ? ['#EB6B7A', '#FFA8B2', '#EAC26E', '#FFFFFF']
        : kindOrHex === 'gold'
          ? ['#E8A63C', '#FFD885', '#FFFFFF', '#F59E0B']
          : [getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#3ED6A0', '#EAC26E', '#FFFFFF'];

    let cx = window.innerWidth * 0.5;
    let cy = window.innerHeight * 0.42;
    if (originEl && typeof originEl.getBoundingClientRect === 'function') {
      const r = originEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        cx = r.left + r.width / 2;
        cy = r.top + r.height / 2;
      }
    }

    const count = 14;
    for (let i = 0; i < count; i += 1) {
      const p = document.createElement('span');
      p.className = 'fx-particle';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 42 + Math.random() * 68;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 18;
      const size = 5 + Math.random() * 5;
      p.style.left = `${cx - size / 2}px`;
      p.style.top = `${cy - size / 2}px`;
      p.style.width = `${size}px`;
      p.style.height = `${i % 3 === 0 ? size * 0.65 : size}px`;
      p.style.background = palette[i % palette.length];
      p.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      p.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      p.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 320)}deg`);
      layer.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }

  function markNewTx(syncId) {
    if (!syncId) return;
    state.lastNewSyncId = syncId;
    clearTimeout(markNewTx._t);
    markNewTx._t = setTimeout(() => { state.lastNewSyncId = null; }, 1400);
  }

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function activeTransactions() {
    const hidden = new Set(state.undoQueue.filter((u) => u.kind === 'tx').map((u) => u.item.syncId));
    return hidden.size ? state.transactions.filter((t) => !hidden.has(t.syncId)) : state.transactions;
  }

  function activeRules() {
    const hidden = new Set(state.undoQueue.filter((u) => u.kind === 'rule').map((u) => u.item.syncId));
    return hidden.size ? state.recurringRules.filter((r) => !hidden.has(r.syncId)) : state.recurringRules;
  }

  function activeGoals() {
    const hidden = new Set(state.undoQueue.filter((u) => u.kind === 'goal').map((u) => u.item.syncId));
    return hidden.size ? state.savingsGoals.filter((g) => !hidden.has(g.syncId)) : state.savingsGoals;
  }

  function commitUndoEntry(entry) {
    if (!entry || entry.committed) return;
    entry.committed = true;
    clearTimeout(entry.timerId);
    state.undoQueue = state.undoQueue.filter((u) => u.id !== entry.id);
    if (entry.kind === 'tx') {
      state.transactions = state.transactions.filter((t) => t.syncId !== entry.item.syncId);
      if (Store.softDeleteTransaction) Store.softDeleteTransaction(entry.item);
      else Store.saveTransactions(state.transactions);
    } else if (entry.kind === 'rule') {
      state.recurringRules = state.recurringRules.filter((r) => r.syncId !== entry.item.syncId);
      if (Store.softDeleteRule) Store.softDeleteRule(entry.item);
      else Store.saveRecurringRules(state.recurringRules);
      runRecurringEngine();
    } else if (entry.kind === 'goal') {
      state.savingsGoals = state.savingsGoals.filter((g) => g.syncId !== entry.item.syncId);
      if (Store.softDeleteGoal) Store.softDeleteGoal(entry.item);
      else Store.saveSavingsGoals(state.savingsGoals);
    }
    renderUndoSnackbar();
  }

  function flushUndoQueue() {
    const pending = [...state.undoQueue];
    pending.forEach(commitUndoEntry);
  }

  function renderUndoSnackbar() {
    const el = $('undoSnackbar');
    if (!el) return;
    if (!state.undoQueue.length) {
      el.classList.add('hidden');
      el.innerHTML = '';
      return;
    }
    const latest = state.undoQueue[state.undoQueue.length - 1];
    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="undo-snackbar-body">
        <span class="undo-snackbar-text">${esc(latest.label)}</span>
        <button type="button" class="undo-snackbar-btn" id="undoActionBtn">${ICONS.undo}<span>Anulează</span></button>
      </div>
      <div class="undo-bar-track"><div class="undo-bar-fill" style="animation-duration:6s;"></div></div>`;
    // Force restart animation for chained deletes
    const fill = el.querySelector('.undo-bar-fill');
    if (fill) {
      fill.style.animation = 'none';
      void fill.offsetWidth;
      fill.style.animation = 'undoShrink 6s linear forwards';
    }
    $('undoActionBtn').onclick = () => {
      const idx = state.undoQueue.findIndex((u) => u.id === latest.id);
      if (idx < 0) return;
      const [restored] = state.undoQueue.splice(idx, 1);
      clearTimeout(restored.timerId);
      haptic(10);
      playFxSound('income');
      toast('Element restaurat');
      renderUndoSnackbar();
      renderMain();
    };
  }

  function scheduleUndoDelete(kind, item, label) {
    const id = Store.genId();
    const entry = {
      id,
      kind,
      item,
      label,
      committed: false,
      expiresAt: Date.now() + 6000,
      timerId: null,
    };
    entry.timerId = setTimeout(() => commitUndoEntry(entry), 6000);
    state.undoQueue.push(entry);
    haptic(16);
    playFxSound('delete');
    renderUndoSnackbar();
    renderMain();
  }

  function syncMetaPresentation(status = state.syncStatus) {
    const mode = status?.mode || status?.state || 'synced';
    if (!status || status.online === false || mode === 'offline') {
      return { cls: 'offline', label: 'Offline • Cache local', icon: ICONS.cloudOff };
    }
    if (mode === 'syncing') {
      const count = status.pendingWrites > 1 ? ` (${status.pendingWrites})` : '';
      return { cls: 'syncing', label: `Se sincronizează${count}…`, icon: '' };
    }
    if (mode === 'error') {
      return { cls: 'error', label: 'Eroare sync', icon: '' };
    }
    return { cls: 'synced', label: 'Sincronizat cloud', icon: '' };
  }

  function renderSyncPillHtml() {
    const meta = syncMetaPresentation();
    return `<button type="button" class="sync-pill ${meta.cls}" id="syncStatusPill" aria-label="Stare sincronizare Firebase">
      ${meta.icon ? meta.icon : '<span class="sync-dot"></span>'}
      <span class="sync-pill-label">${esc(meta.label)}</span>
    </button>`;
  }

  function updateSyncPillDom() {
    const pill = $('syncStatusPill');
    if (!pill) return;
    const meta = syncMetaPresentation();
    pill.className = `sync-pill ${meta.cls}`;
    pill.innerHTML = `${meta.icon ? meta.icon : '<span class="sync-dot"></span>'}<span class="sync-pill-label">${esc(meta.label)}</span>`;
  }

  function openSyncStatusModal() {
    const s = state.syncStatus || {};
    const meta = syncMetaPresentation(s);
    const lastSyncText = s.lastSyncedAt
      ? new Date(s.lastSyncedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      : 'La deschidere';
    openModal(`
      <h2 class="section-title">Sincronizare Firebase Cloud</h2>
      <div class="card card-tight glass-surface" style="display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="muted">Stare curentă</span>
          <strong style="font-size:13px;">${esc(meta.label)}</strong>
        </div>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="muted">Conexiune internet</span>
          <strong>${s.online !== false ? 'Online' : 'Offline'}</strong>
        </div>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="muted">Scrieri în așteptare</span>
          <strong class="tabular-nums">${s.pendingWrites || 0}</strong>
        </div>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="muted">Ultima sincronizare</span>
          <strong class="tabular-nums">${esc(lastSyncText)}</strong>
        </div>
        ${(s.error || s.lastError) ? `<div class="divider"></div><p class="error-text">${esc(s.error || s.lastError)}</p>` : ''}
      </div>
      <p class="muted">Datele tale au și cache local criptat de browser (IndexedDB), astfel încât aplicația funcționează fluid chiar și fără semnal.</p>
      <button type="button" class="btn-primary" id="closeSyncModalBtn">Am înțeles</button>`, () => {
      $('closeSyncModalBtn').onclick = closeModal;
    });
  }

  function formatDeltaPill(pct, positiveWhenUp = true, suffix = '%') {
    if (pct === null || pct === undefined || !Number.isFinite(pct)) {
      return '<span class="delta-pill neutral">Nou</span>';
    }
    if (pct === 0) return '<span class="delta-pill neutral">0' + suffix + '</span>';
    const isUp = pct > 0;
    const good = positiveWhenUp ? isUp : !isUp;
    const arrow = isUp ? '↑' : '↓';
    return `<span class="delta-pill ${good ? 'good' : 'bad'} tabular-nums">${arrow} ${Math.abs(pct)}${suffix}</span>`;
  }

  function formatDayGroupNet(net, currency) {
    if (Math.abs(net) < 0.005) return formatAmount(0, currency);
    return `${net > 0 ? '+' : '-'}${formatAmount(Math.abs(net), currency)}`;
  }

  function renderDayGroupedLedger(list, currency) {
    const groups = Analytics.groupTransactionsByDay(list);
    return `
      <div class="card glass-surface ledger-card day-group-card">
        ${groups.map((g) => `
          <div class="day-group-header">
            <span>${esc(g.label)}</span>
            <span class="day-group-total tabular-nums ${g.net >= 0 ? 'inc' : 'exp'}">${formatDayGroupNet(g.net, currency)}</span>
          </div>
          ${g.items.map(txRowHtml).join('')}
        `).join('')}
      </div>`;
  }

  function shiftMonth(delta) {
    const d = new Date(state.month.year, state.month.index + delta, 1);
    state.month = { year: d.getFullYear(), index: d.getMonth() };
    state.monthAnim = delta > 0 ? 'fx-month-next' : 'fx-month-prev';
    state.selectedDonutCat = null;
    state.selectedCashflowIdx = null;
    syncAiCacheForCurrentMonth();
    haptic(8);
    playFxSound('switch');
    renderMain();
  }

  function runRecurringEngine() {
    const res = Store.processDueRecurringRules();
    state.transactions = res.transactions;
    state.recurringRules = res.rules;
    state.reminders = res.reminders;
  }

  // Strictly isolate Main (salary) wallet from Meal Vouchers (Bonuri de masă)
  function computeSnapshot() {
    const allTx = activeTransactions();
    const voucherTx = allTx.filter((t) => t.wallet === 'MEAL_VOUCHERS');
    const report = Analytics.computePeriodReport(allTx, state.month.year, state.month.index, 'MAIN', state.prefs.monthlyBudget);
    const voucherPacing = Analytics.computeVoucherPacing(voucherTx, state.month.year, state.month.index, state.prefs);

    const monthKey = `${state.month.year}-${String(state.month.index + 1).padStart(2, '0')}`;
    return {
      monthKey,
      monthLabel: report.monthLabel,
      prevMonthLabel: report.prevMonthLabel,
      currency: state.prefs.currency,
      monthlyBudget: state.prefs.monthlyBudget,
      monthlyGoal: state.monthlyAiGoals[monthKey] || '',
      monthTx: report.monthTx,
      income: report.income,
      expenses: report.expenses,
      balance: report.balance,
      savingsRate: report.savingsRate,
      dailyAllowance: report.dailyAllowance,
      topCategories: report.topCategories,
      byCat: report.byCat,
      monthlyComparisons: report.monthlyComparisons,
      report,
      voucherBalance: voucherPacing.balance,
      voucherMonthTx: voucherPacing.monthTx,
      voucherMonthIncome: voucherPacing.monthIncome,
      voucherMonthExpenses: voucherPacing.monthExpenses,
      voucherDailySafe: voucherPacing.safeDailyVoucher,
      voucherPacing,
    };
  }

  function aiCacheKey(monthKey = `${state.month.year}-${String(state.month.index + 1).padStart(2, '0')}`, incV = state.aiIncludeVouchers) {
    return `${monthKey}|${incV ? '1' : '0'}`;
  }

  function syncAiCacheForCurrentMonth() {
    const cached = state.aiCache[aiCacheKey()];
    if (cached) {
      state.aiResult = cached;
      state.aiStatus = 'success';
      state.aiError = '';
    } else if (!state.geminiKey) {
      state.aiResult = null;
      state.aiStatus = 'missing_key';
    } else if (state.aiStatus !== 'loading') {
      state.aiResult = null;
      state.aiStatus = 'idle';
    }
  }

  function recentContextText(snap) {
    const mainPart = snap.monthTx.slice(0, 12).map((t) => {
      const cat = getCategory(t.category, t.type);
      const sign = t.type === 'INCOME' ? '+' : '-';
      return `• ${formatShortDate(t.timestamp)} | ${t.title} (${cat.label}): ${sign}${formatAmount(t.amount, snap.currency)}`;
    }).join('\n');
    if (!state.aiIncludeVouchers || !snap.voucherMonthTx.length) return mainPart;
    const vPart = snap.voucherMonthTx.slice(0, 6).map((t) => {
      const sign = t.type === 'INCOME' ? '+' : '-';
      return `• [Bonuri] ${formatShortDate(t.timestamp)} | ${t.title}: ${sign}${formatAmount(t.amount, snap.currency)}`;
    }).join('\n');
    return `${mainPart}\n${vPart}`;
  }

  async function runAiAnalysis(force = false) {
    if (!state.geminiKey) {
      state.aiStatus = 'missing_key';
      state.aiResult = null;
      renderMain();
      return;
    }
    const key = aiCacheKey();
    if (!force && state.aiCache[key]) {
      state.aiResult = state.aiCache[key];
      state.aiStatus = 'success';
      renderMain();
      return;
    }
    state.aiStatus = 'loading';
    state.aiError = '';
    renderMain();
    try {
      const snap = computeSnapshot();
      const result = await AI.analyze(state.geminiKey, snap, recentContextText(snap), state.aiIncludeVouchers);
      state.aiCache[key] = result;
      state.aiResult = result;
      state.aiStatus = 'success';
    } catch (err) {
      state.aiStatus = err.code === 'MISSING_KEY' ? 'missing_key' : 'error';
      state.aiError = err.message || 'Nu am putut conecta Gemini AI.';
    }
    renderMain();
  }

  function hydrateDockIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = ICONS[el.dataset.icon] || '';
    });
  }

  /* ---------- AUTH & PIN GATE ---------- */
  function mapFirebaseAuthError(err) {
    const code = String(err?.code || '');
    if (code === 'auth/email-already-in-use') {
      return 'Există deja un profil cu acest nume. Selectează „Intră în cont”.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Nume sau parolă incorectă.';
    }
    if (code === 'auth/weak-password') {
      return 'Parola trebuie să aibă minim 6 caractere.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Activează metoda Email/Password în Firebase Console (Authentication → Sign-in method) sau continuă cu Google.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Autentificarea cu Google a fost anulată.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Adaugă acest domeniu în Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Prea multe încercări. Așteaptă câteva momente și încearcă din nou.';
    }
    return err?.message || 'Eroare la autentificare. Verifică conexiunea.';
  }

  async function submitAccessPin() {
    if (state.authBusy) return;
    if (state.pinInput.length < 8) {
      state.pinError = 'Introdu toate cele 8 cifre ale codului PIN.';
      state.pinShaking = true;
      renderAuth();
      return;
    }
    state.authBusy = true;
    const ok = await Store.verifyAccessPin(state.pinInput);
    state.authBusy = false;
    if (ok) {
      state.pinVerified = true;
      state.pinInput = '';
      state.pinError = '';
      state.pinShaking = false;
      haptic(14);
      playFxSound('income');
      renderAuth();
    } else {
      state.pinInput = '';
      state.pinError = 'PIN incorect. Acces restricționat.';
      state.pinShaking = true;
      haptic(35);
      playFxSound('delete');
      renderAuth();
    }
  }

  function renderAuth() {
    const view = $('authView');
    const shell = $('appShell');
    if (state.unlocked) {
      view.classList.add('hidden');
      shell.classList.remove('hidden');
      return;
    }
    view.classList.remove('hidden');
    shell.classList.add('hidden');

    if (state.authLoading) {
      view.innerHTML = `
        <div class="auth-brand">
          <div class="auth-emblem"><img src="./icons/apple-touch-icon.png" alt="Smart Money" /></div>
          <h1 style="font-size:24px;">Smart Money</h1>
          <div style="display:flex;align-items:center;gap:10px;margin-top:6px;">
            <div class="spinner"></div>
            <span class="muted">Se sincronizează cu Firebase Cloud…</span>
          </div>
        </div>`;
      return;
    }

    if (!state.pinVerified) {
      const dots = Array.from({ length: 8 }, (_, idx) => `<span class="pin-dot ${idx < state.pinInput.length ? 'filled' : ''}"></span>`).join('');
      const shakeClass = state.pinShaking ? 'pin-shake' : '';
      state.pinShaking = false;

      view.innerHTML = `
        <div class="auth-brand">
          <div class="auth-emblem"><img src="./icons/apple-touch-icon.png" alt="Smart Money" /></div>
          <h1 style="font-size:25px;">Acces securizat</h1>
          <p class="muted" style="max-width:310px;">Introdu codul PIN de protecție înainte de autentificare sau crearea profilului.</p>
        </div>
        <div class="card glass-surface" style="display:flex;flex-direction:column;gap:14px;align-items:center;">
          <div class="pin-dots-row ${shakeClass}" aria-label="Cod PIN">${dots}</div>
          <div id="pinErr" class="error-text" style="min-height:18px;text-align:center;">${esc(state.pinError)}</div>
          <div class="pin-keypad">
            ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => `<button type="button" class="pin-key" data-pin-digit="${d}">${d}</button>`).join('')}
            <button type="button" class="pin-key muted-key" id="pinBackspaceBtn" aria-label="Șterge o cifră">⌫</button>
            <button type="button" class="pin-key" data-pin-digit="0">0</button>
            <button type="button" class="pin-key confirm-key" id="pinConfirmBtn" aria-label="Confirmă PIN">OK</button>
          </div>
        </div>`;

      view.querySelectorAll('[data-pin-digit]').forEach((btn) => {
        btn.onclick = () => {
          if (state.authBusy || state.pinInput.length >= 8) return;
          state.pinError = '';
          state.pinInput += btn.dataset.pinDigit;
          haptic(8);
          playFxSound('tap');
          renderAuth();
          if (state.pinInput.length === 8) submitAccessPin();
        };
      });
      $('pinBackspaceBtn').onclick = () => {
        if (!state.pinInput.length || state.authBusy) return;
        state.pinInput = state.pinInput.slice(0, -1);
        state.pinError = '';
        haptic(6);
        playFxSound('tap');
        renderAuth();
      };
      $('pinConfirmBtn').onclick = submitAccessPin;
      return;
    }

    const isCreate = state.authMode === 'create';
    view.innerHTML = `
      <div class="auth-brand">
        <div class="auth-emblem"><img src="./icons/apple-touch-icon.png" alt="Smart Money" /></div>
        <h1 style="font-size:25px;">${isCreate ? 'Creează profilul tău' : 'Bine ai revenit'}</h1>
        <p class="muted" style="max-width:310px;">Toate datele financiare se salvează securizat în baza de date Firebase.</p>
      </div>
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:14px;">
        <div class="segmented">
          <button type="button" class="seg-btn ${isCreate ? 'active' : ''}" data-auth-mode="create">Creează profil</button>
          <button type="button" class="seg-btn ${!isCreate ? 'active' : ''}" data-auth-mode="login">Intră în cont</button>
        </div>
        <form id="simpleAuthForm" style="display:flex;flex-direction:column;gap:12px;">
          <div class="field">
            <label>Nume și prenume</label>
            <input class="input" name="fullName" autocomplete="username" placeholder="ex. Vinti Marius" required />
          </div>
          <div class="field">
            <label>Parolă (min. 6 caractere)</label>
            <div class="pw-wrap">
              <input class="input" type="${state.pwVisible ? 'text' : 'password'}" name="password" minlength="6" autocomplete="${isCreate ? 'new-password' : 'current-password'}" placeholder="Introdu parola" required />
              <button type="button" class="pw-toggle-btn" id="togglePwBtn" aria-label="Arată sau ascunde parola">${state.pwVisible ? ICONS.eyeOff : ICONS.eye}</button>
            </div>
          </div>
          <div class="card card-tight glass-surface" style="border-radius:16px;">
            <label class="toggle-row" style="cursor:pointer;">
              <div style="min-width:0;">
                <strong style="font-size:13.5px;display:block;">Salvează informațiile de conectare</strong>
                <span class="muted" style="font-size:11.5px;">A doua oară intri automat, fără nume, parolă sau PIN</span>
              </div>
              <span class="switch">
                <input type="checkbox" name="rememberMe" id="rememberMeChk" ${state.rememberMe ? 'checked' : ''} />
                <span class="slider"></span>
              </span>
            </label>
          </div>
          <div id="authErr" class="error-text">${esc(state.authError)}</div>
          <button type="submit" class="btn-primary" ${state.authBusy ? 'disabled' : ''}>
            ${state.authBusy ? 'Se conectează…' : (isCreate ? 'Creează profilul' : 'Intră în cont')}
          </button>
        </form>
        <div class="auth-divider">sau</div>
        <button type="button" class="btn-outline" id="googleSignInBtn" ${state.authBusy ? 'disabled' : ''}>Continuă cu Google</button>
      </div>`;

    view.querySelectorAll('[data-auth-mode]').forEach((btn) => {
      btn.onclick = () => {
        if (state.authBusy) return;
        state.authMode = btn.dataset.authMode;
        state.authError = '';
        playFxSound('switch');
        renderAuth();
      };
    });

    $('togglePwBtn').onclick = () => {
      const form = $('simpleAuthForm');
      const curName = form.querySelector('[name="fullName"]')?.value || '';
      const curPw = form.querySelector('[name="password"]')?.value || '';
      state.pwVisible = !state.pwVisible;
      renderAuth();
      const nf = $('simpleAuthForm');
      if (nf) {
        nf.querySelector('[name="fullName"]').value = curName;
        nf.querySelector('[name="password"]').value = curPw;
      }
    };

    $('rememberMeChk').onchange = (e) => {
      state.rememberMe = e.target.checked;
      playFxSound('tap');
    };

    $('simpleAuthForm').onsubmit = async (e) => {
      e.preventDefault();
      if (state.authBusy) return;
      const fd = new FormData(e.target);
      const fullName = String(fd.get('fullName') || '').trim();
      const password = String(fd.get('password') || '');
      const rememberMe = Boolean(fd.get('rememberMe'));
      if (fullName.length < 2) {
        $('authErr').textContent = 'Introdu numele și prenumele.';
        return;
      }
      if (password.length < 6) {
        $('authErr').textContent = 'Parola trebuie să aibă minim 6 caractere.';
        return;
      }
      state.rememberMe = rememberMe;
      state.authBusy = true;
      state.authError = '';
      renderAuth();
      try {
        if (state.authMode === 'create') {
          state.profile = await Store.registerWithNamePassword({ fullName, password, rememberMe });
          toast('Profil creat și sincronizat în Firebase!');
        } else {
          state.profile = await Store.loginWithNamePassword({ fullName, password, rememberMe });
          toast('Conectat cu succes!');
        }
        state.unlocked = true;
        state.authBusy = false;
        haptic(15);
        playFxSound('income');
        renderAll();
      } catch (err) {
        state.authBusy = false;
        state.authError = mapFirebaseAuthError(err);
        haptic(25);
        renderAuth();
      }
    };

    $('googleSignInBtn').onclick = async () => {
      if (state.authBusy) return;
      state.authBusy = true;
      state.authError = '';
      renderAuth();
      try {
        state.profile = await Store.loginWithGoogle({ rememberMe: state.rememberMe });
        state.unlocked = true;
        state.authBusy = false;
        haptic(14);
        playFxSound('income');
        toast('Conectat cu Google & Firebase!');
        renderAll();
      } catch (err) {
        state.authBusy = false;
        state.authError = mapFirebaseAuthError(err);
        renderAuth();
      }
    };
  }

  /* ---------- SHARED ROW ---------- */
  function txRowHtml(t) {
    const cat = getCategory(t.category, t.type);
    const inc = t.type === 'INCOME';
    const voucherBadge = t.wallet === 'MEAL_VOUCHERS' ? '<span class="badge-voucher">Bonuri</span>' : '';
    const isNew = t.syncId && t.syncId === state.lastNewSyncId ? 'tx-row-new' : '';
    return `
      <button type="button" class="tx-row ${isNew}" data-edit-tx="${t.id}">
        <span class="tx-icon" style="background:${cat.color}24;border:1px solid ${cat.color}40;">${cat.emoji}</span>
        <span class="tx-info">
          <div class="tx-title">${esc(t.title)}</div>
          <div class="tx-meta">${esc(cat.label)} • ${formatShortDate(t.timestamp)}${t.isRecurring ? ' • ↻' : ''} ${voucherBadge}</div>
        </span>
        <span class="tx-amount ${inc ? 'inc' : 'exp'}">${inc ? '+' : '-'}${formatAmount(t.amount, state.prefs.currency)}</span>
      </button>`;
  }

  /* ---------- DASHBOARD ---------- */
  function renderDashboard(snap) {
    const pct = snap.monthlyBudget > 0 ? Math.min(100, Math.round((snap.expenses / snap.monthlyBudget) * 100)) : 0;
    const exceeded = snap.monthlyBudget > 0 && snap.expenses > snap.monthlyBudget;
    const barClass = exceeded ? 'danger' : pct >= 80 ? 'warn' : '';

    let aiSummaryHtml = '';
    if (state.aiStatus === 'loading') {
      aiSummaryHtml = `<div style="display:flex;align-items:center;gap:12px;"><div class="spinner"></div><span class="muted">Gemini analizează bugetul tău…</span></div>`;
    } else if (state.aiStatus === 'success' && state.aiResult) {
      aiSummaryHtml = `
        <div style="display:flex;align-items:center;gap:14px;">
          ${Charts.healthGauge(state.aiResult.healthScore, 52)}
          <div style="min-width:0;">
            <strong style="font-size:14px;">${esc(state.aiResult.headline)}</strong>
            <p class="muted" style="margin-top:2px;">${esc(state.aiResult.insights[0]?.description || state.aiResult.summary)}</p>
          </div>
        </div>`;
    } else if (state.aiStatus === 'missing_key') {
      aiSummaryHtml = `<p class="muted">Conectează cheia ta Gemini în tab-ul Gemini AI pentru analiză, scanare bon și dictare.</p>`;
    } else {
      aiSummaryHtml = `<p class="error-text">${esc(state.aiError || 'Apasă pentru a deschide consilierul Gemini AI.')}</p>`;
    }

    const reminderHtml = state.reminders.length ? `
      <button type="button" class="reminder-banner" data-go-stats="1">
        <span>🔔</span>
        <span style="flex:1;">${state.reminders.length === 1
          ? `Plată apropiată: ${esc(state.reminders[0].title)} (${formatAmount(state.reminders[0].amount, snap.currency)})`
          : `${state.reminders.length} plăți recurente scadente în curând`}</span>
        <span class="muted">›</span>
      </button>` : '';

    const vp = snap.voucherPacing;
    const voucherAlertHtml = (vp.lowBalanceAlert || vp.loadSoonAlert) ? `
      <button type="button" class="reminder-banner" id="dashVoucherAlertBtn">
        <span>🍽️</span>
        <span style="flex:1;">${vp.lowBalanceAlert
          ? `Sold bonuri scăzut: ${formatAmount(vp.balance, snap.currency)} rămași`
          : `Încărcare bonuri estimată în ${vp.daysUntilLoad} ${vp.daysUntilLoad === 1 ? 'zi' : 'zile'}`}</span>
        <span class="muted">›</span>
      </button>` : '';

    const catStrip = snap.topCategories.length ? `
      <div class="section-header"><h2 class="section-title">Top cheltuieli</h2></div>
      <div class="h-scroll">
        ${snap.topCategories.slice(0, 5).map((c) => `
          <button type="button" class="cat-stat-card glass-surface" data-drill-cat="${c.id}" style="text-align:left;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:18px;">${c.emoji}</span>
              <strong class="tabular-nums" style="font-size:11px;color:${c.color};">${Math.round(c.pct * 100)}%</strong>
            </div>
            <div>
              <div class="muted" style="font-size:11px;">${esc(c.label)}</div>
              <strong class="tabular-nums" style="font-size:13.5px;">${formatAmount(c.amount, snap.currency)}</strong>
            </div>
            <div class="progress-track" style="height:4px;"><div class="progress-fill" style="width:${Math.round(c.pct * 100)}%;background:${c.color};"></div></div>
          </button>`).join('')}
      </div>` : '';

    const heroDelta = snap.report.prevExpenses > 0 && snap.report.deltas.expensePct !== null
      ? `<div class="hero-delta-pill">${snap.report.deltas.expensePct <= 0 ? '↓' : '↑'} ${Math.abs(snap.report.deltas.expensePct)}% cheltuieli față de ${esc(snap.prevMonthLabel)}</div>`
      : '';

    const heroAnimClass = state.monthAnim || 'fx-card-in';
    const balAnimClass = state.balanceAnim ? 'fx-balance-reveal' : '';
    state.monthAnim = '';
    state.balanceAnim = false;

    $('tab-dashboard').innerHTML = `
      <header class="exec-header">
        <div class="exec-user">
          <div class="avatar-circle">${esc(initials(state.profile?.displayName || 'Smart Money'))}</div>
          <div style="min-width:0;">
            <h1 class="exec-title">${state.profile ? `Bună, ${esc(firstName(state.profile.displayName))}` : 'Bună ziua'}</h1>
            ${renderSyncPillHtml()}
          </div>
        </div>
        <div class="header-actions">
          <button type="button" class="icon-circle-btn glass-surface accent" id="openPersonalizationBtn" aria-label="Personalizare">${ICONS.palette}</button>
          <button type="button" class="icon-circle-btn glass-surface" id="openSettingsBtn" aria-label="Setări">${ICONS.sliders}</button>
        </div>
      </header>

      <div class="month-pill glass-surface">
        <button type="button" class="icon-btn-sm" data-shift-month="-1" aria-label="Luna anterioară">${ICONS.left}</button>
        <span class="month-label">${snap.monthLabel}</span>
        <button type="button" class="icon-btn-sm" data-shift-month="1" aria-label="Luna următoare">${ICONS.right}</button>
      </div>

      <section class="hero-card ${heroAnimClass}" style="--stagger:0;">
        <div class="hero-sheen-sweep" aria-hidden="true"></div>
        <div class="hero-top">
          <div class="hero-label-row">
            <span>Sold disponibil (Salariu)</span>
            <button type="button" class="hero-eye-btn" id="toggleBalanceBtn" aria-label="Ascunde soldul">${state.balanceHidden ? ICONS.eyeOff : ICONS.eye}</button>
          </div>
          <span class="hero-badge tabular-nums">${snap.savingsRate}% economisit</span>
        </div>
        <div class="hero-balance tabular-nums ${balAnimClass}">${state.balanceHidden ? `•••••• ${snap.currency}` : formatAmount(snap.balance, snap.currency)}</div>
        ${!state.balanceHidden ? heroDelta : ''}
        <div class="hero-metrics">
          <div class="hero-tile">
            <span class="hero-tile-icon inc">${ICONS.arrowDown}</span>
            <div style="min-width:0;"><div class="hero-tile-label">Venituri</div><div class="hero-tile-value tabular-nums">${state.balanceHidden ? '••••' : formatAmount(snap.income, snap.currency)}</div></div>
          </div>
          <div class="hero-tile">
            <span class="hero-tile-icon exp">${ICONS.arrowUp}</span>
            <div style="min-width:0;"><div class="hero-tile-label">Cheltuieli</div><div class="hero-tile-value tabular-nums">${state.balanceHidden ? '••••' : formatAmount(snap.expenses, snap.currency)}</div></div>
          </div>
        </div>
      </section>

      <button type="button" class="voucher-entry-card glass-surface fx-card-in" id="openVouchersCardBtn" style="--stagger:1;">
        <span class="voucher-icon-box">🍽️</span>
        <div style="flex:1;min-width:0;">
          <strong style="font-size:14.5px;display:block;">Bonuri de masă</strong>
          <span class="muted">${vp.balance > 0 ? `≈ ${formatAmount(vp.safeDailyVoucher, snap.currency)}/zi • ${vp.daysUntilLoad} zile` : 'Portofel separat de salariu'}</span>
        </div>
        <div style="text-align:right;">
          <strong class="tabular-nums" style="color:var(--voucher-accent);font-size:14.5px;">${state.balanceHidden ? '••••' : formatAmount(snap.voucherBalance, snap.currency)}</strong>
          <div style="font-size:11px;color:var(--voucher-accent);">Deschide ›</div>
        </div>
      </button>

      ${(() => {
        const invHealth = Inv ? Inv.computeFinancialHealth(activeTransactions(), state.savingsGoals, state.prefs, state.investmentProfile) : null;
        if (!invHealth) return '';
        const invMonthly = invHealth.effectiveMonthly;
        return `
      <button type="button" class="invest-entry-card fx-card-in" id="openInvestmentsCardBtn" style="--stagger:1.5;">
        <span class="invest-entry-icon">${ICONS.trendingUp}</span>
        <div style="flex:1;min-width:0;">
          <strong style="font-size:14.5px;display:block;">Strategist Investiții AI</strong>
          <span style="font-size:11.5px;opacity:0.8;">Plan termen scurt, lung &amp; non-trading • Scor ${invHealth.readinessScore}</span>
        </div>
        <div style="text-align:right;">
          <strong class="tabular-nums" style="color:#EAC26E;font-size:14px;">${state.balanceHidden ? '••••' : `${formatAmount(invMonthly, snap.currency)}/l`}</strong>
          <div style="font-size:11px;color:#EAC26E;">Plan ›</div>
        </div>
      </button>`;
      })()}

      ${reminderHtml}
      ${voucherAlertHtml}

      <div class="quick-actions fx-card-in" style="--stagger:2;">
        <button type="button" class="quick-orb-btn" data-add-type="EXPENSE"><span class="orb-circle exp">${ICONS.arrowUp}</span><span class="quick-orb-label">Cheltuială</span></button>
        <button type="button" class="quick-orb-btn" data-add-type="INCOME"><span class="orb-circle inc">${ICONS.arrowDown}</span><span class="quick-orb-label">Venit</span></button>
        <button type="button" class="quick-orb-btn" data-go-stats="1"><span class="orb-circle pri">${ICONS.chart}</span><span class="quick-orb-label">Analize</span></button>
        <button type="button" class="quick-orb-btn" data-go-advisor="1"><span class="orb-circle gold">${ICONS.sparkle}</span><span class="quick-orb-label">Întreabă AI</span></button>
      </div>

      <button type="button" class="card glass-surface fx-card-in" data-go-advisor="1" style="--stagger:3;text-align:left;display:flex;flex-direction:column;gap:10px;border-color:rgba(234,194,110,0.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:14px;display:inline-flex;align-items:center;gap:6px;color:var(--gold);">${ICONS.sparkle}<span style="color:var(--text);">Gemini AI • Puls financiar</span></strong>
          <span class="live-badge"><i class="live-dot"></i>Live</span>
        </div>
        ${aiSummaryHtml}
      </button>

      <div class="card glass-surface fx-card-in" style="--stagger:4;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <strong style="font-size:14px;">Buget lunar</strong>
            <div class="muted" style="${exceeded ? 'color:var(--expense);' : ''}">${exceeded ? `Depășit cu ${formatAmount(snap.expenses - snap.monthlyBudget, snap.currency)}` : `${formatAmount(Math.max(0, snap.monthlyBudget - snap.expenses), snap.currency)} disponibili`}</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            ${!exceeded ? `<span class="chip tabular-nums" style="min-height:28px;padding:3px 9px;font-size:11px;background:var(--primary-soft);color:var(--primary);border:none;">≈ ${formatAmount(snap.dailyAllowance, snap.currency)}/zi</span>` : ''}
            <button type="button" class="icon-btn-sm" id="editBudgetBtn" aria-label="Editează bugetul">${ICONS.edit}</button>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill ${barClass}" style="width:${pct}%;"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;">
          <strong class="tabular-nums" style="color:${exceeded ? 'var(--expense)' : 'var(--primary)'};">${formatAmount(snap.expenses, snap.currency)} (${pct}%)</strong>
          <span class="muted tabular-nums">din ${formatAmount(snap.monthlyBudget, snap.currency)}</span>
        </div>
      </div>

      ${catStrip}

      <div class="section-header">
        <h2 class="section-title">Activitate recentă</h2>
        ${activeTransactions().length ? '<button type="button" class="link-btn" id="seeAllTxBtn">Tot istoricul</button>' : ''}
      </div>

      ${snap.monthTx.length ? `<div class="card glass-surface ledger-card fx-card-in" style="--stagger:5;">${snap.monthTx.slice(0, 5).map(txRowHtml).join('')}</div>` : `
        <div class="card glass-surface empty-state fx-card-in" style="--stagger:5;">
          <img src="./assets/empty-wallet.jpg" alt="Portofel Smart Money" />
          <h3 style="font-size:16px;">Portofoliul tău e pregătit</h3>
          <p class="muted" style="max-width:290px;">Înregistrează primul venit sau cheltuială. Datele se salvează în Firebase.</p>
          <button type="button" class="btn-primary" data-add-type="EXPENSE" style="width:auto;padding:0 22px;min-height:46px;margin-top:4px;">+ Adaugă prima tranzacție</button>
        </div>`}`;

    if ($('syncStatusPill')) $('syncStatusPill').onclick = () => { playFxSound('tap'); openSyncStatusModal(); };
    if ($('dashVoucherAlertBtn')) $('dashVoucherAlertBtn').onclick = () => { playFxSound('switch'); state.showVouchers = true; renderMain(); };
    $('openPersonalizationBtn').onclick = () => { playFxSound('tap'); state.showPersonalization = true; renderMain(); };
    $('openSettingsBtn').onclick = () => { playFxSound('tap'); openSettingsModal(); };
    $('openVouchersCardBtn').onclick = () => { playFxSound('switch'); state.showVouchers = true; renderMain(); };
    if ($('openInvestmentsCardBtn')) $('openInvestmentsCardBtn').onclick = () => { playFxSound('switch'); state.showInvestments = true; renderMain(); };
    $('toggleBalanceBtn').onclick = () => { state.balanceHidden = !state.balanceHidden; state.balanceAnim = true; haptic(6); playFxSound('tap'); renderMain(); };
    $('editBudgetBtn').onclick = openBudgetModal;
    if ($('seeAllTxBtn')) $('seeAllTxBtn').onclick = () => switchTab('transactions');
    document.querySelectorAll('[data-drill-cat]').forEach((b) => {
      b.onclick = () => drillDownToCategory(b.dataset.drillCat, 'MAIN');
    });
  }

  function drillDownToCategory(catId, wallet = 'ALL') {
    state.txFilters = {
      ...state.txFilters,
      wallet: wallet === 'COMBINED' ? 'ALL' : wallet,
      type: 'EXPENSE',
      category: catId,
      dateRange: 'MONTH',
      search: '',
    };
    state.txPageLimit = 30;
    switchTab('transactions');
  }

  /* ---------- MEAL VOUCHERS SCREEN ---------- */
  function openVoucherPersonalizeModal() {
    const p = state.prefs;
    const draw = () => {
      const style = resolveVoucherStyle(state.prefs);
      openModal(`
        <h2 class="section-title">Personalizare Bonuri de masă</h2>
        <div class="voucher-hero" style="padding:14px 16px;background:linear-gradient(135deg,${style.start},${style.mid},${style.end});">
          <div style="font-size:12px;opacity:0.88;">Previzualizare card bonuri</div>
          <div class="tabular-nums" style="font-family:var(--font-display);font-size:22px;font-weight:800;margin-top:4px;">${formatAmount(state.prefs.voucherDefaultValue * state.prefs.voucherDefaultDays, state.prefs.currency)}</div>
        </div>
        <div class="swatch-grid">
          ${Object.entries(VOUCHER_STYLES).map(([id, v]) => `
            <button type="button" class="swatch-card ${state.prefs.voucherCardStyle === id ? 'active' : ''}" data-vstyle="${id}">
              <span class="swatch-dot" style="background:linear-gradient(135deg,${v.start},${v.mid},${v.end});"></span>
              <span>${v.label}</span>
            </button>`).join('')}
        </div>
        <label class="toggle-row">
          <div><strong style="font-size:13.5px;">Culoare liberă card</strong><div class="muted">${esc(state.prefs.voucherCustomHex || '#B57618')}${state.prefs.voucherCardStyle === 'custom' ? ' • Activ' : ''}</div></div>
          <input type="color" id="voucherCustomHexInput" value="${esc(state.prefs.voucherCustomHex || '#B57618')}" style="width:46px;height:38px;border:none;border-radius:10px;background:none;cursor:pointer;" />
        </label>
        <div class="divider"></div>
        <strong style="font-size:13.5px;">Setări implicite lunare (salvate în cloud)</strong>
        <form id="voucherPrefsForm" style="display:flex;flex-direction:column;gap:10px;">
          <div class="grid-2-tight">
            <div class="field"><label>Valoare tichet (${p.currency})</label><input class="input" type="number" step="0.01" min="1" max="10000" name="vVal" value="${state.prefs.voucherDefaultValue || 40}" required /></div>
            <div class="field"><label>Zile lucrătoare</label><input class="input" type="number" min="1" max="31" name="vDays" value="${state.prefs.voucherDefaultDays || 21}" required /></div>
          </div>
          <div class="grid-2-tight">
            <div class="field"><label>Zi reîncărcare (1–31)</label><input class="input" type="number" min="1" max="31" name="vLoadDay" value="${state.prefs.voucherLoadDay || 10}" required /></div>
            <div class="field"><label>Țintă lunară (${p.currency})</label><input class="input" type="number" step="1" min="0" max="1000000" name="vTarget" value="${state.prefs.voucherMonthlyTarget || 0}" placeholder="0 = auto" /></div>
          </div>
          <button type="submit" class="btn-primary">Salvează setările</button>
        </form>`, (sheet) => {
        sheet.querySelectorAll('[data-vstyle]').forEach((b) => {
          b.onclick = () => {
            state.prefs = { ...state.prefs, voucherCardStyle: b.dataset.vstyle };
            Store.savePreferences(state.prefs);
            applyPreferences(state.prefs);
            playFxSound('tap');
            draw();
          };
        });
        $('voucherCustomHexInput').oninput = (e) => {
          state.prefs = { ...state.prefs, voucherCardStyle: 'custom', voucherCustomHex: e.target.value };
          applyPreferences(state.prefs);
        };
        $('voucherCustomHexInput').onchange = (e) => {
          state.prefs = { ...state.prefs, voucherCardStyle: 'custom', voucherCustomHex: e.target.value };
          Store.savePreferences(state.prefs);
          draw();
        };
        $('voucherPrefsForm').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          state.prefs = {
            ...state.prefs,
            voucherDefaultValue: Math.max(1, Math.min(10000, Number(fd.get('vVal')) || 40)),
            voucherDefaultDays: Math.max(1, Math.min(31, Math.round(Number(fd.get('vDays')) || 21))),
            voucherLoadDay: Math.max(1, Math.min(31, Math.round(Number(fd.get('vLoadDay')) || 10))),
            voucherMonthlyTarget: Math.max(0, Math.min(1000000, Number(fd.get('vTarget')) || 0)),
          };
          Store.savePreferences(state.prefs);
          applyPreferences(state.prefs);
          closeModal();
          haptic(12);
          playFxSound('goal');
          toast('Preferințe bonuri salvate în cloud');
          renderMain();
        };
      });
    };
    draw();
  }

  function renderVouchers(snap) {
    const voucherAnim = state.monthAnim || 'fx-card-in';
    state.monthAnim = '';
    const vp = snap.voucherPacing;
    const barCls = vp.spentPct >= 95 ? 'danger' : vp.spentPct >= 75 ? 'warn' : '';

    $('screen-vouchers').innerHTML = `
      <header class="exec-header">
        <button type="button" class="icon-circle-btn glass-surface" id="vouchersBackBtn" aria-label="Înapoi">${ICONS.left}</button>
        <div style="flex:1;min-width:0;">
          <h1 style="font-size:21px;">Bonuri de masă</h1>
          <div class="exec-sub">Portofel separat • Ritm &amp; alerte</div>
        </div>
        <button type="button" class="icon-circle-btn glass-surface accent" id="voucherPersBtn" aria-label="Personalizează cardul de bonuri">${ICONS.palette}</button>
      </header>

      <div class="month-pill glass-surface">
        <button type="button" class="icon-btn-sm" data-shift-month="-1">${ICONS.left}</button>
        <span class="month-label">${snap.monthLabel}</span>
        <button type="button" class="icon-btn-sm" data-shift-month="1">${ICONS.right}</button>
      </div>

      <section class="voucher-hero ${voucherAnim}">
        <div class="hero-sheen-sweep" aria-hidden="true"></div>
        <div class="hero-top">
          <span style="font-size:13px;opacity:0.9;">🍽️ Sold bonuri disponibil</span>
          <span class="hero-badge" style="color:var(--voucher-accent);border-color:color-mix(in srgb, var(--voucher-accent) 45%, transparent);">Încărcare ziua ${vp.loadDay}</span>
        </div>
        <div class="hero-balance tabular-nums">${formatAmount(vp.balance, snap.currency)}</div>
        <div class="hero-metrics">
          <div class="hero-tile">
            <span class="hero-tile-icon inc">${ICONS.arrowDown}</span>
            <div style="min-width:0;"><div class="hero-tile-label">Încărcat luna asta</div><div class="hero-tile-value tabular-nums">${formatAmount(vp.monthIncome, snap.currency)}</div></div>
          </div>
          <div class="hero-tile">
            <span class="hero-tile-icon exp">${ICONS.arrowUp}</span>
            <div style="min-width:0;"><div class="hero-tile-label">Cheltuit luna asta</div><div class="hero-tile-value tabular-nums">${formatAmount(vp.monthExpenses, snap.currency)}</div></div>
          </div>
        </div>
      </section>

      ${(vp.lowBalanceAlert || vp.loadSoonAlert) ? `
        <div class="chip-wrap">
          ${vp.lowBalanceAlert ? `<span class="voucher-alert-pill danger">⚠️ Sold scăzut (&lt; 3 tichete)</span>` : ''}
          ${vp.loadSoonAlert ? `<span class="voucher-alert-pill">📅 Reîncărcare în ${vp.daysUntilLoad} ${vp.daysUntilLoad === 1 ? 'zi' : 'zile'}</span>` : ''}
        </div>` : ''}

      <div class="card glass-surface voucher-pacing-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <strong style="font-size:14px;">Ritm zilnic sigur</strong>
            <div class="muted">Până la reîncărcare (${vp.daysUntilLoad} ${vp.daysUntilLoad === 1 ? 'zi' : 'zile'})</div>
          </div>
          <span class="chip active tabular-nums" style="min-height:32px;padding:4px 11px;">${formatAmount(vp.safeDailyVoucher, snap.currency)}/zi</span>
        </div>
        <div class="progress-track"><div class="progress-fill ${barCls}" style="width:${vp.spentPct}%;"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;">
          <strong class="tabular-nums">${vp.spentPct}% consumat</strong>
          <span class="muted tabular-nums">din ${formatAmount(vp.basePool, snap.currency)}</span>
        </div>
      </div>

      <div class="grid-2-tight">
        <button type="button" class="btn-primary" id="loadVouchersBtn" style="background:var(--voucher-mid);color:#fff;">+ Încarcă bonuri</button>
        <button type="button" class="btn-outline" id="spendVouchersBtn">Cheltuie bonuri</button>
      </div>

      <div class="chip-wrap">
        <button type="button" class="chip" id="vPresetLoad">⚡ Încarcă ${vp.defaultDays}×${vp.defaultValue}</button>
        <button type="button" class="chip" id="vPresetMarket">🛒 Supermarket</button>
        <button type="button" class="chip" id="vPresetLunch">☕ Prânz / Cafea</button>
      </div>

      <div class="section-header">
        <h2 class="section-title">Istoric bonuri (${vp.monthTx.length})</h2>
        ${vp.monthTx.length ? `<button type="button" class="btn-pill-outline" id="exportVouchersCsvBtn">${ICONS.download}<span>CSV</span></button>` : ''}
      </div>
      ${vp.monthTx.length
        ? renderDayGroupedLedger(vp.monthTx, snap.currency)
        : `<div class="card glass-surface empty-state"><span style="font-size:34px;">🍽️</span><p class="muted">Nu ai încă tranzacții pe cardul de bonuri luna aceasta. Folosește „Încarcă bonuri” pentru calculatorul tichete × zile lucrătoare.</p></div>`}`;

    $('vouchersBackBtn').onclick = () => { state.showVouchers = false; renderMain(); };
    $('voucherPersBtn').onclick = () => { playFxSound('tap'); openVoucherPersonalizeModal(); };
    $('loadVouchersBtn').onclick = () => openLoadVouchersModal(snap.monthLabel);
    $('spendVouchersBtn').onclick = () => openTxModal(null, 'EXPENSE', 'MEAL_VOUCHERS');
    $('vPresetLoad').onclick = () => openLoadVouchersModal(snap.monthLabel);
    $('vPresetMarket').onclick = () => openTxModal({ id: 0, title: 'Supermarket', amount: '', type: 'EXPENSE', category: 'FOOD', wallet: 'MEAL_VOUCHERS', timestamp: Date.now(), isDraftPreset: true }, 'EXPENSE', 'MEAL_VOUCHERS');
    $('vPresetLunch').onclick = () => openTxModal({ id: 0, title: 'Prânz / Cafea', amount: '', type: 'EXPENSE', category: 'FOOD', wallet: 'MEAL_VOUCHERS', timestamp: Date.now(), isDraftPreset: true }, 'EXPENSE', 'MEAL_VOUCHERS');
    if ($('exportVouchersCsvBtn')) {
      $('exportVouchersCsvBtn').onclick = async () => {
        const csv = Analytics.buildCsvReport(vp.monthTx, snap.currency);
        const res = await Analytics.downloadOrShareCsv(csv, `smart-money-bonuri-${snap.monthKey}.csv`);
        if (res !== 'cancelled') toast('Export CSV bonuri gata!');
      };
    }
  }

  function openLoadVouchersModal(monthLabel) {
    let mode = 'calc';
    const defVal = Number(state.prefs.voucherDefaultValue) || 40;
    const defDays = Number(state.prefs.voucherDefaultDays) || 21;
    const draw = () => {
      openModal(`
        <h2 class="section-title">Încărcare lunară bonuri</h2>
        <div class="segmented">
          <button type="button" class="seg-btn ${mode === 'calc' ? 'active' : ''}" data-vmode="calc">Calculator</button>
          <button type="button" class="seg-btn ${mode === 'direct' ? 'active' : ''}" data-vmode="direct">Sumă directă</button>
        </div>
        <form id="voucherLoadForm" style="display:flex;flex-direction:column;gap:12px;">
          ${mode === 'calc' ? `
            <div class="grid-2-tight">
              <div class="field"><label>Valoare tichet (${state.prefs.currency})</label><input class="input" type="number" step="0.01" id="vTicketVal" value="${defVal}" required /></div>
              <div class="field"><label>Zile lucrătoare</label><input class="input" type="number" id="vDays" value="${defDays}" required /></div>
            </div>
            <div class="card card-tight glass-surface tabular-nums" id="vCalcPreview" style="font-weight:700;color:var(--voucher-accent);">Total încărcare: ${formatAmount(defVal * defDays, state.prefs.currency)}</div>
          ` : `
            <div class="field"><label>Sumă totală (${state.prefs.currency})</label><input class="input input-lg" type="number" step="0.01" id="vDirectAmt" placeholder="0" required /></div>
          `}
          <div class="field"><label>Descriere</label><input class="input" name="title" value="Bonuri de masă • ${esc(monthLabel)}" required /></div>
          <button type="submit" class="btn-primary" style="background:var(--voucher-mid);color:#fff;">Salvează încărcarea</button>
        </form>`, (sheet) => {
        sheet.querySelectorAll('[data-vmode]').forEach((b) => { b.onclick = () => { mode = b.dataset.vmode; draw(); }; });
        if (mode === 'calc') {
          const updatePrev = () => {
            const total = (Number($('vTicketVal').value) || 0) * (Number($('vDays').value) || 0);
            $('vCalcPreview').textContent = `Total încărcare: ${formatAmount(Math.max(0, total), state.prefs.currency)}`;
          };
          $('vTicketVal').oninput = updatePrev;
          $('vDays').oninput = updatePrev;
        }
        $('voucherLoadForm').onsubmit = (e) => {
          e.preventDefault();
          const title = String(new FormData(e.target).get('title') || 'Bonuri de masă').trim();
          let amount = 0;
          let note = 'Încărcare directă card bonuri';
          if (mode === 'calc') {
            const v = Number($('vTicketVal').value) || 0;
            const d = Number($('vDays').value) || 0;
            amount = v * d;
            note = `${d} zile × ${v} ${state.prefs.currency}`;
            // Save updated defaults in cloud
            state.prefs = { ...state.prefs, voucherDefaultValue: Math.max(1, Math.min(10000, v)), voucherDefaultDays: Math.max(1, Math.min(31, Math.round(d))) };
            Store.savePreferences(state.prefs);
          } else {
            amount = Number($('vDirectAmt').value) || 0;
          }
          if (amount <= 0) return;
          const tx = {
            id: Date.now(), syncId: Store.genId(), title, amount,
            type: 'INCOME', category: 'OTHER_INCOME', note,
            timestamp: Date.now(), isRecurring: false, source: 'MANUAL',
            wallet: 'MEAL_VOUCHERS', updatedAt: Date.now(),
          };
          state.transactions.unshift(tx);
          if (Store.upsertTransaction) Store.upsertTransaction(tx);
          else Store.saveTransactions(state.transactions);
          markNewTx(tx.syncId);
          closeModal();
          haptic(14);
          playFxSound('income');
          spawnBurst('gold');
          toast('Bonuri de masă încărcate!');
          renderMain();
        };
      });
    };
    draw();
  }

  /* ---------- TRANSACTIONS (Day Groups, Advanced Filters, Pagination & CSV) ---------- */
  function countActiveTxFilters() {
    const f = state.txFilters;
    let n = 0;
    if (f.category) n += 1;
    if (f.dateRange && f.dateRange !== 'ALL') n += 1;
    if (f.minAmount !== '' && f.minAmount !== null) n += 1;
    if (f.maxAmount !== '' && f.maxAmount !== null) n += 1;
    if (f.sort && f.sort !== 'NEWEST') n += 1;
    return n;
  }

  function openTxFilterModal() {
    const draft = { ...state.txFilters };
    const draw = () => {
      openModal(`
        <div class="section-header">
          <h2 class="section-title">Filtre &amp; Sortare</h2>
          <button type="button" class="link-btn" id="resetFiltersBtn">Resetează</button>
        </div>
        <div class="field">
          <label>Perioadă</label>
          <div class="chip-wrap">
            ${[['ALL', 'Toate'], ['MONTH', 'Luna selectată'], ['30D', 'Ultimele 30 zile'], ['CUSTOM', 'Personalizat']].map(([v, l]) => `<button type="button" class="chip ${draft.dateRange === v ? 'active' : ''}" data-f-range="${v}">${l}</button>`).join('')}
          </div>
          ${draft.dateRange === 'CUSTOM' ? `
            <div class="grid-2-tight" style="margin-top:6px;">
              <div class="field"><label>De la</label><input class="input" type="date" id="fDateFrom" value="${esc(draft.dateFrom)}" /></div>
              <div class="field"><label>Până la</label><input class="input" type="date" id="fDateTo" value="${esc(draft.dateTo)}" /></div>
            </div>` : ''}
        </div>
        <div class="field">
          <label>Interval sumă (${state.prefs.currency})</label>
          <div class="grid-2-tight">
            <input class="input" type="number" step="0.01" id="fMinAmt" placeholder="Minim" value="${esc(draft.minAmount)}" />
            <input class="input" type="number" step="0.01" id="fMaxAmt" placeholder="Maxim" value="${esc(draft.maxAmount)}" />
          </div>
        </div>
        <div class="field">
          <label>Categorie</label>
          <div class="chip-wrap">
            <button type="button" class="chip ${!draft.category ? 'active' : ''}" data-f-cat="">Toate</button>
            ${CATEGORIES.map((c) => `<button type="button" class="chip ${draft.category === c.id ? 'active' : ''}" data-f-cat="${c.id}">${c.emoji} ${c.label}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label>Sortare</label>
          <select class="input" id="fSort">
            <option value="NEWEST" ${draft.sort === 'NEWEST' ? 'selected' : ''}>Cele mai noi</option>
            <option value="OLDEST" ${draft.sort === 'OLDEST' ? 'selected' : ''}>Cele mai vechi</option>
            <option value="AMOUNT_DESC" ${draft.sort === 'AMOUNT_DESC' ? 'selected' : ''}>Sumă descrescător</option>
            <option value="AMOUNT_ASC" ${draft.sort === 'AMOUNT_ASC' ? 'selected' : ''}>Sumă crescător</option>
          </select>
        </div>
        <button type="button" class="btn-primary" id="applyFiltersBtn">Aplică filtrele</button>`, (sheet) => {
        sheet.querySelectorAll('[data-f-range]').forEach((b) => { b.onclick = () => { draft.dateRange = b.dataset.fRange; draw(); }; });
        sheet.querySelectorAll('[data-f-cat]').forEach((b) => {
          b.onclick = () => {
            draft.category = b.dataset.fCat || null;
            sheet.querySelectorAll('[data-f-cat]').forEach((x) => x.classList.toggle('active', x === b));
          };
        });
        $('resetFiltersBtn').onclick = () => {
          state.txFilters = { search: '', wallet: 'ALL', type: 'ALL', category: null, dateRange: 'ALL', dateFrom: '', dateTo: '', minAmount: '', maxAmount: '', sort: 'NEWEST' };
          state.txPageLimit = 30;
          closeModal();
          renderTransactions();
        };
        $('applyFiltersBtn').onclick = () => {
          if ($('fDateFrom')) draft.dateFrom = $('fDateFrom').value;
          if ($('fDateTo')) draft.dateTo = $('fDateTo').value;
          draft.minAmount = $('fMinAmt').value;
          draft.maxAmount = $('fMaxAmt').value;
          draft.sort = $('fSort').value;
          state.txFilters = draft;
          state.txPageLimit = 30;
          closeModal();
          playFxSound('tap');
          renderTransactions();
        };
      });
    };
    draw();
  }

  let txSearchDebounce = null;
  function renderTransactions() {
    const f = state.txFilters;
    const list = Analytics.filterAndSortTransactions(activeTransactions(), f, state.month);
    const fInc = list.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const fExp = list.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
    const advCount = countActiveTxFilters();
    const visibleList = list.slice(0, state.txPageLimit);
    const remaining = Math.max(0, list.length - visibleList.length);

    const activeChips = [];
    if (f.category) {
      const cat = getCategory(f.category);
      activeChips.push(`<button type="button" class="filter-pill-chip" data-clear-filter="category">${cat.emoji} ${esc(cat.label)} ✕</button>`);
    }
    if (f.dateRange === 'MONTH') activeChips.push(`<button type="button" class="filter-pill-chip" data-clear-filter="dateRange">${esc(MONTHS_RO[state.month.index])} ${state.month.year} ✕</button>`);
    if (f.dateRange === '30D') activeChips.push(`<button type="button" class="filter-pill-chip" data-clear-filter="dateRange">30 zile ✕</button>`);
    if (f.dateRange === 'CUSTOM') activeChips.push(`<button type="button" class="filter-pill-chip" data-clear-filter="dateRange">Interval personalizat ✕</button>`);
    if (f.minAmount !== '' || f.maxAmount !== '') activeChips.push(`<button type="button" class="filter-pill-chip" data-clear-filter="amount">Sumă filtrată ✕</button>`);
    if (f.sort !== 'NEWEST') {
      const sortLbl = { OLDEST: 'Cele mai vechi', AMOUNT_DESC: 'Sumă ↓', AMOUNT_ASC: 'Sumă ↑' }[f.sort] || f.sort;
      activeChips.push(`<button type="button" class="filter-pill-chip" data-clear-filter="sort">${sortLbl} ✕</button>`);
    }

    $('tab-transactions').innerHTML = `
      <div class="section-header">
        <h1 style="font-size:24px;">Registru tranzacții</h1>
        <button type="button" class="btn-pill-outline primary" id="exportTxCsvBtn" ${list.length ? '' : 'disabled'}>${ICONS.download}<span>CSV</span></button>
      </div>
      <div class="ledger-toolbar">
        <input class="input glass-surface" id="txSearchInput" placeholder="Caută comerciant, categorie, notiță…" value="${esc(f.search)}" />
        <button type="button" class="toolbar-icon-btn glass-surface ${advCount ? 'active' : ''}" id="openTxFiltersBtn" aria-label="Filtre avansate">
          ${ICONS.filter}
          ${advCount ? `<span class="filter-badge-dot">${advCount}</span>` : ''}
        </button>
      </div>
      <div class="chip-wrap">
        ${[['ALL', 'Toate'], ['MAIN', 'Principal'], ['MEAL_VOUCHERS', '🍽️ Bonuri']].map(([w, lbl]) => `<button type="button" class="chip ${f.wallet === w ? 'active' : ''}" data-filter-wallet="${w}">${lbl}</button>`).join('')}
      </div>
      <div class="segmented glass-surface">
        ${['ALL', 'EXPENSE', 'INCOME'].map((t) => `<button type="button" class="seg-btn ${f.type === t ? 'active' : ''}" data-filter-type="${t}">${t === 'ALL' ? 'Toate' : t === 'EXPENSE' ? 'Cheltuieli' : 'Venituri'}</button>`).join('')}
      </div>
      ${activeChips.length ? `<div class="filter-active-row">${activeChips.join('')}</div>` : ''}
      <div class="card card-tight glass-surface" style="display:flex;justify-content:space-between;align-items:center;">
        <div><span class="muted">Net filtrat (${list.length})</span><div class="tabular-nums" style="font-weight:800;font-size:16px;color:${fInc - fExp >= 0 ? 'var(--income)' : 'var(--expense)'};">${formatAmount(fInc - fExp, state.prefs.currency)}</div></div>
        <div style="text-align:right;font-size:12px;" class="tabular-nums"><div style="color:var(--income);font-weight:700;">+${formatAmount(fInc, state.prefs.currency)}</div><div style="color:var(--expense);font-weight:700;">-${formatAmount(fExp, state.prefs.currency)}</div></div>
      </div>
      ${visibleList.length
        ? `${renderDayGroupedLedger(visibleList, state.prefs.currency)}
           ${remaining > 0 ? `<button type="button" class="load-more-btn" id="loadMoreTxBtn">Afișează încă ${Math.min(30, remaining)} (${remaining} rămase)</button>` : ''}`
        : `<div class="card glass-surface empty-state"><h3 style="font-size:15px;">Nicio tranzacție găsită</h3><p class="muted">Ajustează filtrele sau apasă butonul +.</p></div>`}`;

    $('txSearchInput').oninput = (e) => {
      const val = e.target.value;
      const pos = e.target.selectionStart;
      state.txFilters.search = val;
      clearTimeout(txSearchDebounce);
      txSearchDebounce = setTimeout(() => {
        state.txPageLimit = 30;
        renderTransactions();
        const inp = $('txSearchInput');
        if (inp) {
          inp.focus();
          try { inp.setSelectionRange(pos, pos); } catch {}
        }
      }, 140);
    };
    $('openTxFiltersBtn').onclick = () => { playFxSound('tap'); openTxFilterModal(); };
    $('exportTxCsvBtn').onclick = async () => {
      const csv = Analytics.buildCsvReport(list, state.prefs.currency);
      const res = await Analytics.downloadOrShareCsv(csv, `smart-money-registru-${new Date().toISOString().slice(0, 10)}.csv`);
      if (res === 'shared') toast('Raport CSV partajat');
      else if (res === 'downloaded') toast('Raport CSV descărcat');
    };
    document.querySelectorAll('[data-filter-type]').forEach((b) => { b.onclick = () => { state.txFilters.type = b.dataset.filterType; state.txPageLimit = 30; renderTransactions(); }; });
    document.querySelectorAll('[data-filter-wallet]').forEach((b) => { b.onclick = () => { state.txFilters.wallet = b.dataset.filterWallet; state.txPageLimit = 30; renderTransactions(); }; });
    document.querySelectorAll('[data-clear-filter]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.clearFilter;
        if (k === 'category') state.txFilters.category = null;
        if (k === 'dateRange') { state.txFilters.dateRange = 'ALL'; state.txFilters.dateFrom = ''; state.txFilters.dateTo = ''; }
        if (k === 'amount') { state.txFilters.minAmount = ''; state.txFilters.maxAmount = ''; }
        if (k === 'sort') state.txFilters.sort = 'NEWEST';
        renderTransactions();
      };
    });
    if ($('loadMoreTxBtn')) {
      $('loadMoreTxBtn').onclick = () => {
        state.txPageLimit += 30;
        playFxSound('tap');
        renderTransactions();
      };
    }
    bindTxRowClicks();
  }

  /* ---------- STATS, INTERACTIVE CHARTS, MoM DELTAS, RECURRING & GOALS ---------- */
  function renderStats(snap) {
    const scope = state.statsScope || 'MAIN';
    const rep = Analytics.computePeriodReport(activeTransactions(), state.month.year, state.month.index, scope, state.prefs.monthlyBudget);
    const expCats = CATEGORIES.filter((c) => c.type === 'EXPENSE');
    const cfIdx = state.selectedCashflowIdx !== null && state.selectedCashflowIdx < rep.monthlyComparisons.length
      ? state.selectedCashflowIdx
      : rep.monthlyComparisons.length - 1;
    const cfItem = rep.monthlyComparisons[cfIdx] || rep.monthlyComparisons[rep.monthlyComparisons.length - 1];
    const activeCatObj = rep.topCategories.find((c) => c.id === state.selectedDonutCat) || null;
    const rulesList = activeRules();
    const goalsList = activeGoals();

    $('tab-stats').innerHTML = `
      <div class="section-header">
        <h1 style="font-size:24px;">Analize &amp; Rapoarte</h1>
        <button type="button" class="btn-pill-outline primary" id="exportStatsCsvBtn" ${rep.monthTx.length ? '' : 'disabled'}>${ICONS.download}<span>CSV</span></button>
      </div>
      <div class="month-pill glass-surface">
        <button type="button" class="icon-btn-sm" data-shift-month="-1">${ICONS.left}</button>
        <span class="month-label">${rep.monthLabel}</span>
        <button type="button" class="icon-btn-sm" data-shift-month="1">${ICONS.right}</button>
      </div>
      <div class="segmented glass-surface">
        ${[['MAIN', 'Principal'], ['MEAL_VOUCHERS', 'Bonuri'], ['COMBINED', 'Combinat']].map(([v, l]) => `<button type="button" class="seg-btn ${scope === v ? 'active' : ''}" data-stats-scope="${v}">${l}</button>`).join('')}
      </div>
      <button type="button" class="invest-entry-card" id="statsOpenInvestBtn">
        <span class="invest-entry-icon">${ICONS.trendingUp}</span>
        <div style="flex:1;min-width:0;">
          <strong style="font-size:14px;display:block;">Plan Investiții &amp; Simulator 20 ani</strong>
          <span style="font-size:11.5px;opacity:0.8;">Alocare termen scurt/lung, dobândă compusă și strategie AI</span>
        </div>
        <span style="color:#EAC26E;font-size:18px;">›</span>
      </button>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="section-title" style="font-size:16px;">Comparație vs ${esc(rep.prevMonthLabel)}</h2>
          <span class="muted" style="font-size:11.5px;">${scope === 'COMBINED' ? 'Total' : scope === 'MEAL_VOUCHERS' ? 'Bonuri' : 'Salariu'}</span>
        </div>
        <div class="kpi-grid-2">
          <div class="kpi-tile">
            <span class="kpi-label">Venituri</span>
            <span class="kpi-val tabular-nums" style="color:var(--income);">${formatAmount(rep.income, snap.currency)}</span>
            ${formatDeltaPill(rep.deltas.incomePct, true)}
          </div>
          <div class="kpi-tile">
            <span class="kpi-label">Cheltuieli</span>
            <span class="kpi-val tabular-nums">${formatAmount(rep.expenses, snap.currency)}</span>
            ${formatDeltaPill(rep.deltas.expensePct, false)}
          </div>
          <div class="kpi-tile">
            <span class="kpi-label">Sold net</span>
            <span class="kpi-val tabular-nums" style="color:${rep.balance >= 0 ? 'var(--income)' : 'var(--expense)'};">${formatAmount(rep.balance, snap.currency)}</span>
            ${formatDeltaPill(rep.deltas.savingsRatePts, true, ' pp')}
          </div>
          <div class="kpi-tile">
            <span class="kpi-label">Ritm zilnic</span>
            <span class="kpi-val tabular-nums">${formatAmount(rep.avgDailyExpense, snap.currency)}</span>
            ${formatDeltaPill(rep.deltas.dailyPct, false)}
          </div>
        </div>
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="section-title" style="font-size:16px;">${rep.isCurrentMonth ? 'Proiecție sfârșit de lună' : 'Rezumat & Top 3'}</h2>
          <span class="muted tabular-nums" style="font-size:11.5px;">${rep.isCurrentMonth ? `${rep.elapsedDays}/${rep.totalDays} zile` : 'Lună încheiată'}</span>
        </div>
        ${rep.isCurrentMonth ? `
          <div class="grid-2-tight">
            <div class="kpi-tile">
              <span class="kpi-label">Cheltuieli estimate</span>
              <span class="kpi-val tabular-nums">${formatAmount(rep.projectedExpenses, snap.currency)}</span>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label">Sold estimat</span>
              <span class="kpi-val tabular-nums" style="color:${rep.projectedBalance >= 0 ? 'var(--income)' : 'var(--expense)'};">${formatAmount(rep.projectedBalance, snap.currency)}</span>
            </div>
          </div>` : ''}
        ${rep.topExpenses.length ? `
          <div class="divider"></div>
          <span class="muted" style="font-size:11.5px;font-weight:700;">Top 3 cele mai mari cheltuieli</span>
          <div>
            ${rep.topExpenses.map((t, i) => `
              <div class="top-expense-row">
                <span class="rank-badge">${i + 1}</span>
                <div style="flex:1;min-width:0;">
                  <div class="tx-title">${esc(t.title)}</div>
                  <div class="muted" style="font-size:11.5px;">${getCategory(t.category, 'EXPENSE').emoji} ${formatShortDate(t.timestamp)}</div>
                </div>
                <strong class="tabular-nums" style="color:var(--expense);">-${formatAmount(t.amount, snap.currency)}</strong>
              </div>`).join('')}
          </div>` : ''}
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="section-title" style="font-size:16px;">Distribuția cheltuielilor</h2>
          ${activeCatObj ? `<button type="button" class="link-btn" id="clearDonutSelBtn">Toate</button>` : '<span class="muted" style="font-size:11px;">Apasă pe felie</span>'}
        </div>
        ${rep.topCategories.length
          ? `${Charts.donut(rep.topCategories, 'Total cheltuieli', formatAmount(rep.expenses, snap.currency), state.selectedDonutCat)}
             ${activeCatObj ? `
               <div class="chart-tooltip-card">
                 <div style="display:flex;justify-content:space-between;align-items:center;">
                   <strong>${activeCatObj.emoji} ${esc(activeCatObj.label)}</strong>
                   ${formatDeltaPill(activeCatObj.deltaPct, false)}
                 </div>
                 <div style="display:flex;justify-content:space-between;align-items:center;">
                   <span class="tabular-nums" style="font-weight:800;">${formatAmount(activeCatObj.amount, snap.currency)}</span>
                   <button type="button" class="btn-pill-sm" id="drillDonutBtn">Vezi tranzacțiile</button>
                 </div>
               </div>` : ''}
             <div style="display:flex;flex-direction:column;gap:4px;">
               ${rep.topCategories.map((c) => `
                 <button type="button" class="donut-legend-btn ${state.selectedDonutCat === c.id ? 'active' : ''}" data-donut-cat="${c.id}">
                   <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;">
                     <span>${c.emoji} ${esc(c.label)}</span>
                     <strong class="tabular-nums">${formatAmount(c.amount, snap.currency)} <span class="muted">(${Math.round(c.pct * 100)}%)</span></strong>
                   </div>
                   <div class="progress-track" style="height:5px;"><div class="progress-fill" style="width:${Math.round(c.pct * 100)}%;background:${c.color};"></div></div>
                 </button>`).join('')}
             </div>`
          : '<p class="muted" style="text-align:center;padding:24px 0;">Adaugă cheltuieli pentru a genera graficul.</p>'}
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
        <h2 class="section-title" style="font-size:16px;">Cashflow • Ultimele 6 luni</h2>
        ${Charts.cashflowBars(rep.monthlyComparisons, cfIdx)}
        ${cfItem ? `
          <div class="chart-tooltip-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${esc(cfItem.fullLabel)}</strong>
              <button type="button" class="btn-pill-outline primary" id="jumpCashflowMonthBtn" style="min-height:30px;padding:0 10px;font-size:11.5px;">Deschide luna</button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px;">
              <div><div class="muted">Venit</div><strong class="tabular-nums" style="color:var(--income);">${formatAmount(cfItem.income, snap.currency)}</strong></div>
              <div><div class="muted">Chelt.</div><strong class="tabular-nums" style="color:var(--expense);">${formatAmount(cfItem.expense, snap.currency)}</strong></div>
              <div><div class="muted">Net</div><strong class="tabular-nums" style="color:${cfItem.net >= 0 ? 'var(--income)' : 'var(--expense)'};">${formatAmount(cfItem.net, snap.currency)}</strong></div>
            </div>
          </div>` : ''}
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <h2 class="section-title" style="font-size:16px;">Rată economisire (6 luni)</h2>
        ${Charts.savingsSparkBars(rep.monthlyComparisons)}
      </div>

      <div class="section-header"><h2 class="section-title">Limite pe categorii</h2></div>
      <div class="card glass-surface ledger-card">
        ${expCats.map((cat) => {
          const spent = snap.byCat[cat.id] || 0;
          const limit = Number(state.budgets[cat.id] || 0);
          const ratio = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
          const cls = limit > 0 && spent > limit ? 'danger' : ratio >= 80 ? 'warn' : '';
          return `
            <button type="button" class="tx-row" data-cat-budget="${cat.id}" style="flex-direction:column;align-items:stretch;gap:8px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="tx-icon" style="width:36px;height:36px;background:${cat.color}24;">${cat.emoji}</span>
                <div style="flex:1;"><div class="tx-title">${cat.label}</div><div class="tx-meta tabular-nums">${formatAmount(spent, snap.currency)} ${limit > 0 ? `din ${formatAmount(limit, snap.currency)}` : '• Fără limită'}</div></div>
                <span class="muted tabular-nums" style="font-weight:700;color:${limit > 0 && spent > limit ? 'var(--expense)' : 'var(--primary)'};">${limit > 0 ? `${ratio}%` : 'Setează'}</span>
              </div>
              ${limit > 0 ? `<div class="progress-track" style="height:6px;"><div class="progress-fill ${cls}" style="width:${ratio}%;"></div></div>` : ''}
            </button>`;
        }).join('')}
      </div>

      <div class="section-header" style="margin-top:6px;">
        <h2 class="section-title">Plăți recurente</h2>
        <button type="button" class="link-btn" id="addRuleBtn">+ Adaugă</button>
      </div>
      ${rulesList.length ? rulesList.map((r) => `
        <div class="card card-tight glass-surface" style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:20px;">↻</span>
          <div style="flex:1;min-width:0;">
            <strong style="font-size:14px;">${esc(r.title)}</strong>
            <div class="muted">${r.frequency === 'WEEKLY' ? 'Săptămânal' : r.frequency === 'YEARLY' ? 'Anual' : 'Lunar'} • Scadent: ${formatShortDate(r.nextDueAt)}</div>
          </div>
          <strong class="tabular-nums" style="color:${r.type === 'INCOME' ? 'var(--income)' : 'var(--text)'};">${r.type === 'INCOME' ? '+' : '-'}${formatAmount(r.amount, snap.currency)}</strong>
          <button type="button" class="icon-btn-sm" data-del-rule="${r.syncId}" aria-label="Șterge">${ICONS.trash}</button>
        </div>`).join('') : '<div class="card card-tight glass-surface muted">Adaugă chiria, abonamentele sau salariul pentru înregistrare automată și alerte.</div>'}

      <div class="section-header" style="margin-top:6px;">
        <h2 class="section-title">Obiective economisire</h2>
        <button type="button" class="link-btn" id="addGoalBtn">+ Obiectiv</button>
      </div>
      ${goalsList.length ? goalsList.map((g) => {
        const pct = Math.min(100, Math.round(((Number(g.currentAmount) || 0) / Math.max(1, Number(g.targetAmount) || 1)) * 100));
        return `
          <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <div style="flex:1;"><strong>${esc(g.title)}</strong><div class="muted tabular-nums">${formatAmount(g.currentAmount, snap.currency)} / ${formatAmount(g.targetAmount, snap.currency)}</div></div>
              <strong class="tabular-nums" style="color:var(--primary);">${pct}%</strong>
              <button type="button" class="icon-btn-sm" data-del-goal="${g.syncId}" aria-label="Șterge">${ICONS.trash}</button>
            </div>
            <div class="progress-track" style="height:8px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
            <div class="chip-wrap">
              <button type="button" class="chip" data-contrib-goal="${g.syncId}" data-contrib-amt="100">+100 ${snap.currency}</button>
              <button type="button" class="chip" data-contrib-goal="${g.syncId}" data-contrib-amt="500">+500 ${snap.currency}</button>
            </div>
          </div>`;
      }).join('') : '<div class="card card-tight glass-surface muted">Setează obiective (ex. Fond de urgență, Vacanță) și urmărește progresul.</div>'}`;

    if ($('statsOpenInvestBtn')) $('statsOpenInvestBtn').onclick = () => { playFxSound('switch'); state.showInvestments = true; state.investSubTab = 'simulator'; renderMain(); };
    $('exportStatsCsvBtn').onclick = async () => {
      const csv = Analytics.buildCsvReport(rep.monthTx, snap.currency);
      const res = await Analytics.downloadOrShareCsv(csv, `smart-money-raport-${snap.monthKey}-${scope.toLowerCase()}.csv`);
      if (res !== 'cancelled') toast('Raport lunar CSV exportat');
    };
    document.querySelectorAll('[data-stats-scope]').forEach((b) => {
      b.onclick = () => {
        state.statsScope = b.dataset.statsScope;
        state.selectedDonutCat = null;
        state.selectedCashflowIdx = null;
        playFxSound('switch');
        renderStats(computeSnapshot());
      };
    });
    document.querySelectorAll('[data-donut-cat]').forEach((el) => {
      el.onclick = () => {
        const cid = el.getAttribute('data-donut-cat');
        state.selectedDonutCat = state.selectedDonutCat === cid ? null : cid;
        playFxSound('tap');
        renderStats(computeSnapshot());
      };
    });
    if ($('clearDonutSelBtn')) $('clearDonutSelBtn').onclick = () => { state.selectedDonutCat = null; renderStats(computeSnapshot()); };
    if ($('drillDonutBtn')) $('drillDonutBtn').onclick = () => drillDownToCategory(state.selectedDonutCat, scope);
    document.querySelectorAll('[data-cashflow-idx]').forEach((b) => {
      b.onclick = () => {
        state.selectedCashflowIdx = Number(b.dataset.cashflowIdx);
        playFxSound('tap');
        renderStats(computeSnapshot());
      };
    });
    if ($('jumpCashflowMonthBtn') && cfItem) {
      $('jumpCashflowMonthBtn').onclick = () => {
        state.month = { year: cfItem.year, index: cfItem.monthIndex };
        state.selectedCashflowIdx = null;
        state.selectedDonutCat = null;
        syncAiCacheForCurrentMonth();
        playFxSound('switch');
        renderMain();
      };
    }
    document.querySelectorAll('[data-cat-budget]').forEach((b) => { b.onclick = () => openCategoryBudgetModal(b.dataset.catBudget); });
    $('addRuleBtn').onclick = openAddRuleModal;
    $('addGoalBtn').onclick = openAddGoalModal;
    document.querySelectorAll('[data-del-rule]').forEach((b) => {
      b.onclick = () => {
        const rule = state.recurringRules.find((r) => r.syncId === b.dataset.delRule);
        if (rule) scheduleUndoDelete('rule', rule, `Șters: ${rule.title}`);
      };
    });
    document.querySelectorAll('[data-del-goal]').forEach((b) => {
      b.onclick = () => {
        const goal = state.savingsGoals.find((g) => g.syncId === b.dataset.delGoal);
        if (goal) scheduleUndoDelete('goal', goal, `Șters: ${goal.title}`);
      };
    });
    document.querySelectorAll('[data-contrib-goal]').forEach((b) => {
      b.onclick = () => {
        const amt = Number(b.dataset.contribAmt) || 0;
        state.savingsGoals = state.savingsGoals.map((g) => g.syncId === b.dataset.contribGoal
          ? { ...g, currentAmount: (Number(g.currentAmount) || 0) + amt, updatedAt: Date.now() } : g);
        Store.saveSavingsGoals(state.savingsGoals);
        haptic(14);
        playFxSound('goal');
        spawnBurst('income', b);
        toast(`+${formatAmount(amt, state.prefs.currency)} adăugat`);
        renderMain();
      };
    });
  }

  /* ---------- ADVISOR (Enhanced with Vouchers Toggle, Inline Quick-Add & Smart Prompts) ---------- */
  function renderAdvisor(snap) {
    let analysisCard = '';
    if (state.aiStatus === 'missing_key') {
      analysisCard = `
        <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
          <strong style="font-size:15px;">Conectează Gemini AI</strong>
          <p class="muted">Adaugă cheia ta Gemini API (salvată privat în contul Firebase) pentru analiză live, scanare bon și dictare.</p>
          <button type="button" class="btn-primary" id="connectGeminiBtn" style="min-height:46px;">Configurează cheia Gemini</button>
        </div>`;
    } else if (state.aiStatus === 'loading') {
      analysisCard = `<div class="card glass-surface" style="display:flex;align-items:center;gap:12px;"><div class="spinner"></div><div><strong>Gemini analizează finanțele…</strong><div class="muted">Calculăm indicele și recomandările.</div></div></div>`;
    } else if (state.aiStatus === 'error') {
      analysisCard = `<div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;border-color:var(--danger);"><strong style="color:var(--danger);">Analiza nu a putut fi finalizată</strong><p class="muted">${esc(state.aiError)}</p><div style="display:flex;gap:8px;"><button type="button" class="btn-primary" id="retryAiBtn" style="min-height:44px;">Încearcă din nou</button><button type="button" class="btn-outline" id="connectGeminiBtn" style="min-height:44px;">Cheie API</button></div></div>`;
    } else if (state.aiStatus === 'success' && state.aiResult) {
      const stamp = state.aiResult.generatedAt
        ? new Date(state.aiResult.generatedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })
        : '';
      analysisCard = `
        <div class="card glass-surface" style="display:flex;align-items:center;gap:14px;border-color:rgba(234,194,110,0.4);">
          ${Charts.healthGauge(state.aiResult.healthScore, 80)}
          <div style="flex:1;min-width:0;">
            <div style="font-size:11px;font-weight:700;color:var(--gold);">INDICE SĂNĂTATE ${state.aiResult.includeVouchers ? '• +BONURI' : ''} ${stamp ? `• ${stamp}` : ''}</div>
            <strong style="font-size:16px;">${esc(state.aiResult.headline)}</strong>
            <p class="muted" style="margin-top:3px;">${esc(state.aiResult.summary)}</p>
          </div>
        </div>
        <div class="section-header"><h2 class="section-title">Recomandări AI</h2><button type="button" class="link-btn" id="retryAiBtn">${ICONS.refresh} Reanalizează</button></div>
        ${state.aiResult.insights.map((ins) => `
          <div class="card glass-surface" style="display:flex;flex-direction:column;gap:6px;">
            <strong style="font-size:14.5px;">${esc(ins.title)}</strong>
            <p class="muted">${esc(ins.description)}</p>
            ${ins.impactLabel ? `<span class="chip" style="align-self:flex-start;min-height:28px;padding:3px 10px;background:var(--primary-soft);color:var(--primary);border:none;">${esc(ins.impactLabel)}</span>` : ''}
          </div>`).join('')}`;
    } else {
      analysisCard = `<button type="button" class="btn-primary" id="retryAiBtn">${ICONS.sparkle}<span>Generează analiza live Gemini</span></button>`;
    }

    const presets = [
      `Economisesc 1.000 ${snap.currency}`,
      'Rămân sub bugetul lunar',
      'Reduc mâncarea în oraș',
    ];
    const budgetRatio = snap.monthlyBudget > 0 ? Math.min(100, Math.round((snap.expenses / snap.monthlyBudget) * 100)) : 0;
    const goalCard = snap.monthlyGoal ? `
      <div class="card glass-surface ai-goal-card">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="ai-goal-icon">🎯</span>
          <div style="flex:1;min-width:0;">
            <strong style="font-size:14px;display:block;">Obiectivul pentru ${snap.monthLabel}</strong>
            <span style="font-size:11px;font-weight:700;color:var(--gold);">Activ în chat • ${budgetRatio}% din buget consumat</span>
          </div>
          <button type="button" class="icon-btn-sm" id="editMonthlyGoalBtn" aria-label="Editează obiectiv">${ICONS.edit}</button>
          <button type="button" class="icon-btn-sm" id="clearMonthlyGoalBtn" aria-label="Șterge obiectiv">✕</button>
        </div>
        <p style="font-size:14px;font-weight:500;">„${esc(snap.monthlyGoal)}”</p>
        <div class="goal-progress-card">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span class="muted">Economisit luna asta</span>
            <strong class="tabular-nums" style="color:${snap.balance >= 0 ? 'var(--income)' : 'var(--expense)'};">${formatAmount(snap.balance, snap.currency)} (${snap.savingsRate}%)</strong>
          </div>
          <div class="progress-track" style="height:6px;"><div class="progress-fill ${budgetRatio > 95 ? 'danger' : budgetRatio > 80 ? 'warn' : ''}" style="width:${budgetRatio}%;"></div></div>
        </div>
        <button type="button" class="btn-outline" id="askGoalPlanBtn" style="min-height:42px;border-color:rgba(234,194,110,0.45);">${ICONS.sparkle}<span>Fă-mi plan săptămânal în chat</span></button>
      </div>` : `
      <div class="card glass-surface ai-goal-card">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="ai-goal-icon">🎯</span>
          <div style="flex:1;min-width:0;">
            <strong style="font-size:14px;display:block;">Obiectivul pentru ${snap.monthLabel}</strong>
            <span class="muted">Spune-i lui Gemini ce vrei să realizezi luna aceasta.</span>
          </div>
        </div>
        <div class="chip-wrap">${presets.map((p) => `<button type="button" class="chip" data-goal-preset="${esc(p)}">${esc(p)}</button>`).join('')}</div>
        <button type="button" class="btn-outline" id="editMonthlyGoalBtn" style="min-height:44px;">Setează obiectiv personalizat</button>
      </div>`;

    const prompts = AI.buildSmartPrompts(snap.report, snap.voucherPacing, state.aiIncludeVouchers, snap.monthlyGoal);
    const offlineBanner = state.syncStatus && state.syncStatus.online === false
      ? `<div class="reminder-banner" style="border-color:rgba(147,163,156,0.45);background:rgba(147,163,156,0.12);">${ICONS.cloudOff}<span style="flex:1;">Ești offline. Revenirea conexiunii activează din nou Gemini AI.</span></div>`
      : '';

    $('tab-advisor').innerHTML = `
      <div class="ai-banner">
        <img src="./assets/ai-banner.jpg" alt="Consilier Gemini AI" />
        <div class="ai-banner-overlay">
          <span class="live-badge" style="align-self:flex-start;"><i class="live-dot"></i>Gemini Live</span>
          <div><h1 style="font-size:23px;">Consilier Gemini AI</h1><p style="font-size:12px;opacity:0.86;">Analiză live • ${snap.monthLabel}</p></div>
        </div>
      </div>
      ${offlineBanner}
      <div class="card card-tight glass-surface">
        <label class="toggle-row" style="cursor:pointer;">
          <div>
            <strong style="font-size:13.5px;display:block;">Include Bonuri de masă în context</strong>
            <span class="muted" style="font-size:11.5px;">Permite lui Gemini să analizeze și soldul de ${formatAmount(snap.voucherBalance, snap.currency)}</span>
          </div>
          <span class="switch">
            <input type="checkbox" id="aiIncludeVouchersToggle" ${state.aiIncludeVouchers ? 'checked' : ''} />
            <span class="slider"></span>
          </span>
        </label>
      </div>
      ${analysisCard}
      <button type="button" class="invest-entry-card" id="advisorOpenInvestBtn">
        <span class="invest-entry-icon">${ICONS.trendingUp}</span>
        <div style="flex:1;min-width:0;">
          <strong style="font-size:14px;display:block;">Strategie Investiții &amp; Profit Compus</strong>
          <span style="font-size:11.5px;opacity:0.8;">Recomandări termen scurt, lung &amp; dincolo de trading</span>
        </div>
        <span style="color:#EAC26E;font-size:18px;">›</span>
      </button>
      ${goalCard}
      <h2 class="section-title">Conversație live</h2>
      <div class="chip-wrap">${prompts.map((p) => `<button type="button" class="chip" data-quick-prompt="${esc(p)}">✨ ${esc(p)}</button>`).join('')}</div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${state.chat.length ? state.chat.map((m, idx) => {
          if (m.actionDraft) {
            const d = m.actionDraft;
            const cat = getCategory(d.category, d.type);
            return `
              <div class="ai-action-card ${d.saved ? 'saved' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:13px;">${d.saved ? '✅ Tranzacție adăugată' : '⚡ Vrei să adaug tranzacția?'}</strong>
                  <span class="badge-voucher">${d.wallet === 'MEAL_VOUCHERS' ? 'Bonuri' : 'Principal'}</span>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:13.5px;">
                  <span>${cat.emoji} <strong>${esc(d.title)}</strong></span>
                  <strong class="tabular-nums">${d.type === 'INCOME' ? '+' : '-'}${formatAmount(d.amount, snap.currency)}</strong>
                </div>
                ${!d.saved ? `<button type="button" class="btn-primary" data-commit-ai-draft="${idx}" style="min-height:40px;">${ICONS.check}<span>Adaugă tranzacția</span></button>` : ''}
              </div>`;
          }
          if (m.isUser) {
            return `<div class="chat-msg-wrap user"><div class="chat-bubble user">${esc(m.text)}</div></div>`;
          }
          const isPlaceholder = m.text === 'Gemini scrie…';
          return `
            <div class="chat-msg-wrap">
              <div class="chat-bubble bot">${esc(m.text)}</div>
              ${!isPlaceholder ? `<button type="button" class="chat-copy-btn" data-copy-chat="${idx}">${ICONS.copy}<span>Copiază</span></button>` : ''}
            </div>`;
        }).join('') : `<div class="card glass-surface muted">Pune o întrebare despre buget, economii sau scrie „Am dat 45 lei la cafea ieri” / „Obiectivul meu luna asta este…”.</div>`}
      </div>
      <form id="chatForm" class="chat-input-row">
        <input class="input glass-surface" id="chatInput" placeholder="Întreabă orice sau notează o cheltuială…" style="border-radius:999px;" ${state.chatSending ? 'disabled' : ''} />
        <button type="submit" class="send-orb" aria-label="Trimite" ${state.chatSending ? 'disabled' : ''}>${ICONS.send}</button>
      </form>`;

    if ($('connectGeminiBtn')) $('connectGeminiBtn').onclick = openGeminiKeyModal;
    if ($('advisorOpenInvestBtn')) $('advisorOpenInvestBtn').onclick = () => { playFxSound('switch'); state.showInvestments = true; state.investSubTab = 'ai'; renderMain(); };
    if ($('retryAiBtn')) $('retryAiBtn').onclick = () => runAiAnalysis(true);
    $('aiIncludeVouchersToggle').onchange = (e) => {
      state.aiIncludeVouchers = e.target.checked;
      syncAiCacheForCurrentMonth();
      playFxSound('switch');
      renderAdvisor(computeSnapshot());
    };
    if ($('editMonthlyGoalBtn')) $('editMonthlyGoalBtn').onclick = () => openMonthlyGoalModal(snap);
    if ($('clearMonthlyGoalBtn')) $('clearMonthlyGoalBtn').onclick = () => saveMonthlyAiGoal(snap.monthKey, '', false, snap.monthLabel);
    if ($('askGoalPlanBtn')) $('askGoalPlanBtn').onclick = () => saveMonthlyAiGoal(snap.monthKey, snap.monthlyGoal, true, snap.monthLabel);
    document.querySelectorAll('[data-goal-preset]').forEach((b) => {
      b.onclick = () => saveMonthlyAiGoal(snap.monthKey, b.dataset.goalPreset, true, snap.monthLabel);
    });
    document.querySelectorAll('[data-quick-prompt]').forEach((b) => { b.onclick = () => sendChat(b.dataset.quickPrompt); });
    document.querySelectorAll('[data-copy-chat]').forEach((b) => {
      b.onclick = async () => {
        const msg = state.chat[Number(b.dataset.copyChat)];
        if (!msg) return;
        try {
          await navigator.clipboard.writeText(msg.text);
          toast('Răspuns copiat');
        } catch {
          toast('Nu am putut copia textul');
        }
      };
    });
    document.querySelectorAll('[data-commit-ai-draft]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.commitAiDraft);
        const entry = state.chat[idx];
        const d = entry?.actionDraft;
        if (!d || d.saved) return;
        const tx = {
          id: Date.now(), syncId: Store.genId(),
          title: d.title, amount: d.amount, type: d.type, category: d.category,
          note: d.note || 'Adăugat din chat Gemini AI',
          timestamp: d.timestamp || Date.now(), isRecurring: false,
          source: 'VOICE', wallet: d.wallet || 'MAIN', updatedAt: Date.now(),
        };
        state.transactions.unshift(tx);
        if (Store.upsertTransaction) Store.upsertTransaction(tx);
        else Store.saveTransactions(state.transactions);
        markNewTx(tx.syncId);
        d.saved = true;
        haptic(14);
        playFxSound(d.type === 'INCOME' ? 'income' : 'expense');
        spawnBurst(d.type === 'INCOME' ? 'income' : 'expense', b);
        toast('Tranzacție salvată în Firebase!');
        renderMain();
      };
    });
    $('chatForm').onsubmit = (e) => {
      e.preventDefault();
      const val = $('chatInput').value.trim();
      if (val) { $('chatInput').value = ''; sendChat(val); }
    };
  }

  function detectMonthlyGoalFromChat(text) {
    const patterns = [
      /(?:obiectivul\s+meu(?:\s+pentru|\s+pe)?\s+(?:luna\s+asta|aceast[ăa]\s+lun[ăa]|luna\s+aceasta)\s*(?:este|:|-)\s*)(.+)/i,
      /(?:obiectiv\s+(?:luna\s+asta|lunar)\s*(?:este|:|-)\s*)(.+)/i,
      /(?:ținta\s+mea|tinta\s+mea)(?:\s+pentru|\s+pe)?\s+(?:luna\s+asta|luna\s+aceasta)\s*(?:este|:|-)\s*(.+)/i,
      /(?:luna\s+asta|luna\s+aceasta)\s+(?:vreau\s+s[ăa]|mi-am\s+propus\s+s[ăa])\s+(.+)/i,
    ];
    for (const re of patterns) {
      const m = String(text || '').trim().match(re);
      if (m && m[1]) {
        const cleaned = m[1].trim().replace(/[.!?]+$/, '').slice(0, 300);
        if (cleaned.length >= 4) return cleaned;
      }
    }
    return null;
  }

  function saveMonthlyAiGoal(monthKey, goalText, askPlan, monthLabel) {
    const clean = String(goalText || '').trim().slice(0, 300);
    if (clean) state.monthlyAiGoals[monthKey] = clean;
    else delete state.monthlyAiGoals[monthKey];
    Store.saveMonthlyAiGoals(state.monthlyAiGoals);
    if (!clean) {
      toast(`Obiectivul pentru ${monthLabel} a fost șters`);
      renderMain();
      return;
    }
    toast(`Obiectiv salvat pentru ${monthLabel}`);
    if (askPlan) {
      sendChat(`Mi-am setat obiectivul pentru ${monthLabel}: „${clean}”. Fă-mi un plan concret săptămână cu săptămână bazat pe cifrele mele reale.`);
    } else {
      renderMain();
    }
  }

  function openMonthlyGoalModal(snap) {
    openModal(`
      <h2 class="section-title">🎯 Obiectivul pentru ${snap.monthLabel}</h2>
      <p class="muted">Gemini va ține cont de acest obiectiv în toate recomandările și răspunsurile din chat.</p>
      <form id="monthlyGoalForm" style="display:flex;flex-direction:column;gap:12px;">
        <textarea class="input" id="monthlyGoalInput" rows="3" maxlength="300" placeholder="Ex: Economisesc 1.000 ${snap.currency} și reduc livrările de mâncare">${esc(snap.monthlyGoal)}</textarea>
        <div class="grid-2-tight">
          <button type="button" class="btn-outline" id="saveGoalOnlyBtn">Salvează</button>
          <button type="submit" class="btn-primary">Plan AI</button>
        </div>
      </form>`, () => {
      $('saveGoalOnlyBtn').onclick = () => {
        const v = $('monthlyGoalInput').value.trim();
        closeModal();
        saveMonthlyAiGoal(snap.monthKey, v, false, snap.monthLabel);
      };
      $('monthlyGoalForm').onsubmit = (e) => {
        e.preventDefault();
        const v = $('monthlyGoalInput').value.trim();
        if (!v) return;
        closeModal();
        saveMonthlyAiGoal(snap.monthKey, v, true, snap.monthLabel);
      };
    });
  }

  async function sendChat(question) {
    if (!state.geminiKey) { openGeminiKeyModal(); return; }
    if (state.chatSending) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast('Ești offline momentan. Reconectează-te pentru Gemini AI.');
      return;
    }
    const detectedGoal = detectMonthlyGoalFromChat(question);
    if (detectedGoal) {
      const snapPre = computeSnapshot();
      state.monthlyAiGoals[snapPre.monthKey] = detectedGoal;
      Store.saveMonthlyAiGoals(state.monthlyAiGoals);
      toast(`Am salvat obiectivul pentru ${snapPre.monthLabel}!`);
    }
    const wantsDraft = AI.looksLikeTransactionMessage && AI.looksLikeTransactionMessage(question);
    state.chat.push({ isUser: true, text: question });
    state.chat.push({ isUser: false, text: 'Gemini scrie…' });
    state.chatSending = true;
    renderMain();
    try {
      const snap = computeSnapshot();
      const historyClean = state.chat.slice(0, -2).filter((m) => !m.actionDraft);
      const replyPromise = AI.ask(state.geminiKey, question, historyClean, snap, recentContextText(snap), state.aiIncludeVouchers);
      const draftPromise = wantsDraft ? AI.parseNaturalLanguage(state.geminiKey, question, snap.currency).catch(() => null) : Promise.resolve(null);
      const [reply, draft] = await Promise.all([replyPromise, draftPromise]);
      state.chat[state.chat.length - 1] = { isUser: false, text: reply };
      if (draft && draft.amount > 0) {
        state.chat.push({ isUser: false, actionDraft: { ...draft, saved: false } });
      }
    } catch (err) {
      state.chat[state.chat.length - 1] = { isUser: false, text: err.message || 'Eroare la comunicarea cu Gemini.' };
    }
    state.chatSending = false;
    renderMain();
  }

  /* ---------- PERSONALIZATION ---------- */
  function renderPersonalization() {
    const p = state.prefs;
    const pct = Math.round(p.glassIntensity * 100);
    const label = p.glassIntensity < 0.45 ? 'Subtil' : p.glassIntensity < 0.78 ? 'Echilibrat' : 'Intens';
    const rootStyles = getComputedStyle(document.documentElement);
    const livePrimary = rootStyles.getPropertyValue('--primary').trim() || '#3ED6A0';
    const liveGold = rootStyles.getPropertyValue('--gold').trim() || '#EAC26E';
    const activeHero = resolveHeroStyle(p, livePrimary, liveGold);

    $('screen-personalization').innerHTML = `
      <header class="exec-header">
        <button type="button" class="icon-circle-btn glass-surface" id="persBackBtn" aria-label="Înapoi">${ICONS.left}</button>
        <div style="flex:1;"><h1 style="font-size:21px;">Personalizare</h1><div class="exec-sub">Culori, card principal și efecte</div></div>
        <button type="button" class="icon-circle-btn glass-surface" id="persResetBtn" aria-label="Resetează">${ICONS.refresh}</button>
      </header>

      <section class="preview-hero fx-card-in" style="position:relative;overflow:hidden;box-shadow:0 16px 34px rgba(0,0,0,0.28);">
        <div class="hero-sheen-sweep" aria-hidden="true"></div>
        <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:12px;opacity:0.85;">Previzualizare card principal</span>
          <span class="hero-badge" id="previewHeroBadge">${esc(activeHero.label)}</span>
        </div>
        <div style="position:relative;z-index:1;font-size:26px;font-weight:800;letter-spacing:-0.6px;">${formatAmount(2450, p.currency)}</div>
        <div style="position:relative;z-index:1;display:flex;gap:14px;margin-top:8px;font-size:11.5px;opacity:0.86;">
          <span>↗ Venit: ${formatAmount(5200, p.currency)}</span>
          <span>↙ Cheltuieli: ${formatAmount(2750, p.currency)}</span>
        </div>
      </section>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
        <strong>Mod vizual</strong>
        <div class="segmented">
          ${[['system', 'Sistem'], ['light', 'Luminos'], ['dark', 'Întunecat']].map(([v, l]) => `<button type="button" class="seg-btn ${p.themeMode === v ? 'active' : ''}" data-theme-mode="${v}">${l}</button>`).join('')}
        </div>
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <strong>Paletă &amp; Culoare de accent</strong>
        <div class="swatch-grid">
          ${PALETTES.map((pl) => `<button type="button" class="swatch-card ${p.accentPalette === pl.id ? 'active' : ''}" data-palette="${pl.id}"><span class="swatch-dot" style="background:linear-gradient(135deg,${pl.dark},${pl.secondary});"></span><span>${pl.label}</span></button>`).join('')}
        </div>
        <label class="toggle-row" style="margin-top:4px;">
          <div><strong style="font-size:13.5px;">Accent liber</strong><div class="muted" id="customAccentHexText">${esc(p.customAccentHex)}</div></div>
          <input type="color" id="customColorInput" value="${esc(p.customAccentHex)}" style="width:46px;height:38px;border:none;border-radius:10px;background:none;cursor:pointer;" />
        </label>
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>Stil card principal</strong>
          <span class="muted" style="font-size:11.5px;">Metalic • Dinamic</span>
        </div>
        <div class="swatch-grid swatch-grid-4">
          ${Object.entries(HERO_STYLES).map(([id, h]) => {
            const swatch = id === 'match' ? resolveHeroStyle({ ...p, heroCardStyle: 'match' }, livePrimary, liveGold) : h;
            return `<button type="button" class="swatch-card ${p.heroCardStyle === id ? 'active' : ''}" data-hero="${id}"><span class="swatch-dot" style="background:linear-gradient(135deg,${swatch.start},${swatch.mid},${swatch.end});"></span><span>${h.label}</span></button>`;
          }).join('')}
        </div>
        <label class="toggle-row" style="margin-top:2px;">
          <div><strong style="font-size:13.5px;">Culoare card liberă</strong><div class="muted" id="customHeroHexText">${esc(p.customHeroHex || '#0A5E42')}${p.heroCardStyle === 'custom' ? ' • Activ' : ''}</div></div>
          <input type="color" id="customHeroColorInput" value="${esc(p.customHeroHex || '#0A5E42')}" style="width:46px;height:38px;border:none;border-radius:10px;background:none;cursor:pointer;" />
        </label>
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div class="toggle-row">
          <div><strong>Efect Liquid Glass</strong><div class="muted">Reflexii translucide și fundal ambiental</div></div>
          <label class="switch"><input type="checkbox" id="glassToggle" ${p.liquidGlassEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        ${p.liquidGlassEnabled ? `<div style="display:flex;flex-direction:column;gap:6px;"><div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>Intensitate sticlă</span><strong>${label} (${pct}%)</strong></div><input type="range" class="range" id="glassSlider" min="20" max="100" value="${pct}" /></div>` : ''}
      </div>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div class="toggle-row">
          <div><strong>Efecte tactile &amp; animații</strong><div class="muted">Ondulare la atingere, tranziții și particule la mișcări</div></div>
          <label class="switch"><input type="checkbox" id="effectsToggle" ${p.effectsEnabled !== false ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="divider"></div>
        <div class="toggle-row">
          <div><strong>Sunete discrete la acțiuni</strong><div class="muted">Feedback audio subtil la venituri, cheltuieli și tap</div></div>
          <label class="switch"><input type="checkbox" id="soundsToggle" ${p.soundsEnabled !== false ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>`;

    const applyAndSave = (patch, rerender = true) => {
      state.prefs = { ...state.prefs, ...patch };
      Store.savePreferences(state.prefs);
      applyPreferences(state.prefs);
      if (rerender) renderPersonalization();
    };

    $('persBackBtn').onclick = () => { playFxSound('tap'); state.showPersonalization = false; renderMain(); };
    $('persResetBtn').onclick = () => {
      applyAndSave({
        themeMode: 'dark',
        accentPalette: 'emerald',
        heroCardStyle: 'emerald',
        customHeroHex: '#0A5E42',
        liquidGlassEnabled: true,
        glassIntensity: 0.65,
        effectsEnabled: true,
        soundsEnabled: true,
      });
      playFxSound('goal');
      spawnBurst('primary', $('persResetBtn'));
      toast('Stil implicit restaurat');
    };
    document.querySelectorAll('[data-theme-mode]').forEach((b) => { b.onclick = () => { playFxSound('switch'); applyAndSave({ themeMode: b.dataset.themeMode }); }; });
    document.querySelectorAll('[data-palette]').forEach((b) => { b.onclick = () => { playFxSound('tap'); applyAndSave({ accentPalette: b.dataset.palette }); }; });
    document.querySelectorAll('[data-hero]').forEach((b) => { b.onclick = () => { playFxSound('tap'); applyAndSave({ heroCardStyle: b.dataset.hero }); }; });

    $('customColorInput').oninput = (e) => {
      applyAndSave({ accentPalette: 'custom', customAccentHex: e.target.value }, false);
      if ($('customAccentHexText')) $('customAccentHexText').textContent = e.target.value;
      document.querySelectorAll('[data-palette]').forEach((el) => el.classList.remove('active'));
    };
    $('customColorInput').onchange = () => renderPersonalization();

    $('customHeroColorInput').oninput = (e) => {
      applyAndSave({ heroCardStyle: 'custom', customHeroHex: e.target.value }, false);
      if ($('customHeroHexText')) $('customHeroHexText').textContent = `${e.target.value} • Activ`;
      if ($('previewHeroBadge')) $('previewHeroBadge').textContent = 'Personalizat';
      document.querySelectorAll('[data-hero]').forEach((el) => el.classList.remove('active'));
    };
    $('customHeroColorInput').onchange = () => { playFxSound('tap'); renderPersonalization(); };

    $('glassToggle').onchange = (e) => { playFxSound('switch'); applyAndSave({ liquidGlassEnabled: e.target.checked }); };
    if ($('glassSlider')) {
      $('glassSlider').oninput = (e) => {
        const val = Number(e.target.value) / 100;
        state.prefs = { ...state.prefs, glassIntensity: val };
        applyPreferences(state.prefs);
      };
      $('glassSlider').onchange = (e) => {
        applyAndSave({ glassIntensity: Number(e.target.value) / 100 }, true);
      };
    }
    $('effectsToggle').onchange = (e) => { applyAndSave({ effectsEnabled: e.target.checked }); if (e.target.checked) playFxSound('goal'); };
    $('soundsToggle').onchange = (e) => { applyAndSave({ soundsEnabled: e.target.checked }); if (e.target.checked) playFxSound('goal'); };
  }

  /* ---------- MODALS & SMART CAPTURE ---------- */
  function openModal(html, onBind) {
    $('modalSheet').innerHTML = `<div class="sheet-handle"></div>${html}`;
    $('modalBackdrop').classList.remove('hidden');
    onBind?.($('modalSheet'));
  }

  function closeModal() { $('modalBackdrop').classList.add('hidden'); }

  function openQuickAddSheet() {
    openModal(`
      <h2 class="section-title">Adăugare rapidă</h2>
      <p class="muted">Alege cel mai rapid mod de a înregistra o tranzacție.</p>
      <button type="button" class="capture-row" id="qaManual"><span style="font-size:22px;">✏️</span><div><strong>Adăugare manuală</strong><div class="muted">Introdu suma, categoria și portofelul</div></div></button>
      <button type="button" class="capture-row" id="qaReceipt"><span style="font-size:22px;">📷</span><div><strong>Scanează bon (foto)</strong><div class="muted">Gemini citește suma și comerciantul</div></div></button>
      <button type="button" class="capture-row" id="qaVoice"><span style="font-size:22px;">🎙️</span><div><strong>Dictare sau text liber</strong><div class="muted">Ex: „Am dat 45 lei la cafea ieri”</div></div></button>
      <button type="button" class="capture-row" id="qaCsv"><span style="font-size:22px;">📄</span><div><strong>Importă extras CSV</strong><div class="muted">Detectare automată duplicate</div></div></button>
      <button type="button" class="capture-row" id="qaVouchers"><span style="font-size:22px;">🍽️</span><div><strong>Bonuri de masă</strong><div class="muted">Deschide portofelul separat</div></div></button>
    `, () => {
      $('qaManual').onclick = () => { closeModal(); openTxModal(null, 'EXPENSE', 'MAIN'); };
      $('qaReceipt').onclick = () => { closeModal(); $('receiptFileInput').click(); };
      $('qaVoice').onclick = () => { closeModal(); openVoiceModal(); };
      $('qaCsv').onclick = () => { closeModal(); $('csvFileInput').click(); };
      $('qaVouchers').onclick = () => { closeModal(); state.showVouchers = true; renderMain(); };
    });
  }

  function openVoiceModal() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    openModal(`
      <h2 class="section-title">🎙️ Dictare sau text liber</h2>
      <p class="muted">Scrie sau dictează natural (menționează „bonuri de masă” dacă e cazul).</p>
      <form id="voiceForm" style="display:flex;flex-direction:column;gap:12px;">
        <textarea class="input" id="voiceInput" rows="3" placeholder="Ex: Am dat 45 lei la cafea ieri"></textarea>
        ${SpeechRec ? `<button type="button" class="btn-outline" id="startMicBtn">🎙️ Pornește microfonul</button>` : ''}
        <div id="voiceErr" class="error-text"></div>
        <button type="submit" class="btn-primary" id="voiceSubmitBtn">Analizează cu Gemini</button>
      </form>`, () => {
      if ($('startMicBtn')) {
        $('startMicBtn').onclick = () => {
          const rec = new SpeechRec();
          rec.lang = 'ro-RO';
          rec.onresult = (e) => { $('voiceInput').value = e.results?.[0]?.[0]?.transcript || ''; };
          rec.onerror = () => { $('voiceErr').textContent = 'Microfon indisponibil. Scrie textul manual.'; };
          rec.start();
        };
      }
      $('voiceForm').onsubmit = async (e) => {
        e.preventDefault();
        const text = $('voiceInput').value.trim();
        if (!text) return;
        if (!state.geminiKey) { openGeminiKeyModal(); return; }
        $('voiceSubmitBtn').disabled = true;
        $('voiceSubmitBtn').textContent = 'Se analizează…';
        try {
          const draft = await AI.parseNaturalLanguage(state.geminiKey, text, state.prefs.currency);
          openDraftPreviewModal([draft]);
        } catch (err) {
          $('voiceErr').textContent = err.message || 'Eroare la interpretare.';
          $('voiceSubmitBtn').disabled = false;
          $('voiceSubmitBtn').textContent = 'Analizează cu Gemini';
        }
      };
    });
  }

  function openDraftPreviewModal(drafts) {
    let items = drafts.map((d) => ({ ...d }));
    const draw = () => {
      const selCount = items.filter((d) => d.selected).length;
      openModal(`
        <h2 class="section-title">Previzualizare import (${items.length})</h2>
        <p class="muted">Verifică sumele și portofelul. Duplicatele probabile sunt debifate.</p>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:52vh;overflow-y:auto;">
          ${items.map((d) => {
            const cat = getCategory(d.category, d.type);
            return `
              <div class="draft-item ${d.isDuplicate ? 'dup' : ''}">
                <div style="display:flex;align-items:center;gap:8px;">
                  <input type="checkbox" data-draft-chk="${d.tempId}" ${d.selected ? 'checked' : ''} style="width:20px;height:20px;" />
                  <div style="flex:1;min-width:0;">
                    <strong style="font-size:13.5px;display:block;">${esc(d.title)}</strong>
                    <span class="muted">${cat.emoji} ${cat.label} • ${formatShortDate(d.timestamp)}</span>
                  </div>
                  <strong style="color:${d.type === 'INCOME' ? 'var(--income)' : 'var(--text)'};">${d.type === 'INCOME' ? '+' : '-'}${formatAmount(d.amount, state.prefs.currency)}</strong>
                </div>
                <div class="chip-wrap">
                  ${d.isDuplicate ? '<span class="badge-dup">Posibil duplicat</span>' : ''}
                  <button type="button" class="chip ${d.wallet === 'MAIN' ? 'active' : ''}" style="min-height:30px;padding:2px 10px;font-size:11px;" data-draft-wallet="${d.tempId}" data-wval="MAIN">Principal</button>
                  <button type="button" class="chip ${d.wallet === 'MEAL_VOUCHERS' ? 'active' : ''}" style="min-height:30px;padding:2px 10px;font-size:11px;" data-draft-wallet="${d.tempId}" data-wval="MEAL_VOUCHERS">Bonuri</button>
                </div>
              </div>`;
          }).join('')}
        </div>
        <button type="button" class="btn-primary" id="commitDraftsBtn" ${selCount ? '' : 'disabled'}>Salvează (${selCount})</button>`, (sheet) => {
        sheet.querySelectorAll('[data-draft-chk]').forEach((chk) => {
          chk.onchange = () => {
            items = items.map((d) => d.tempId === chk.dataset.draftChk ? { ...d, selected: chk.checked } : d);
            draw();
          };
        });
        sheet.querySelectorAll('[data-draft-wallet]').forEach((btn) => {
          btn.onclick = () => {
            items = items.map((d) => d.tempId === btn.dataset.draftWallet ? { ...d, wallet: btn.dataset.wval } : d);
            draw();
          };
        });
        $('commitDraftsBtn').onclick = () => {
          const picked = items.filter((d) => d.selected);
          const nowTs = Date.now();
          let firstSyncId = null;
          picked.forEach((d, idx) => {
            const syncId = Store.genId();
            if (idx === 0) firstSyncId = syncId;
            state.transactions.unshift({
              id: nowTs + idx, syncId,
              title: d.title, amount: d.amount, type: d.type, category: d.category,
              note: d.note || '', timestamp: d.timestamp, isRecurring: false,
              source: d.source, wallet: d.wallet, updatedAt: nowTs,
            });
          });
          Store.saveTransactions(state.transactions);
          markNewTx(firstSyncId);
          closeModal();
          haptic(14);
          playFxSound('income');
          spawnBurst('primary');
          toast(`${picked.length} tranzacții salvate`);
          renderMain();
        };
      });
    };
    draw();
  }

  function openTxModal(existing = null, defaultType = 'EXPENSE', defaultWallet = 'MAIN') {
    const isPresetDraft = Boolean(existing && existing.isDraftPreset);
    const isRealExisting = Boolean(existing && !isPresetDraft);
    let type = existing ? existing.type : defaultType;
    let wallet = existing ? (existing.wallet || 'MAIN') : defaultWallet;
    let catId = existing ? existing.category : (type === 'INCOME' ? 'SALARY' : 'FOOD');
    const todayIso = formatLocalIso(Date.now());
    const yesterdayIso = formatLocalIso(Date.now() - 86400000);
    const twoDaysAgoIso = formatLocalIso(Date.now() - 2 * 86400000);
    let dateVal = formatLocalIso(existing ? existing.timestamp : Date.now());

    const draw = () => {
      const cats = CATEGORIES.filter((c) => c.type === type);
      if (!cats.some((c) => c.id === catId)) catId = cats[0].id;
      openModal(`
        <div class="section-header">
          <h2 class="section-title">${isRealExisting ? 'Editează tranzacția' : 'Mișcare nouă'}</h2>
          ${isRealExisting ? `<button type="button" class="icon-btn-sm" id="deleteTxBtn" style="color:var(--danger);" aria-label="Șterge">${ICONS.trash}</button>` : ''}
        </div>
        <div class="segmented">
          <button type="button" class="seg-btn ${type === 'EXPENSE' ? 'active' : ''}" data-tx-type="EXPENSE">Cheltuială</button>
          <button type="button" class="seg-btn ${type === 'INCOME' ? 'active' : ''}" data-tx-type="INCOME">Venit</button>
        </div>
        <div class="chip-wrap">
          <button type="button" class="chip ${wallet === 'MAIN' ? 'active' : ''}" data-tx-wallet="MAIN">Cont principal</button>
          <button type="button" class="chip ${wallet === 'MEAL_VOUCHERS' ? 'active' : ''}" data-tx-wallet="MEAL_VOUCHERS">🍽️ Bonuri de masă</button>
        </div>
        <form id="txForm" style="display:flex;flex-direction:column;gap:12px;">
          <div class="field"><label>Sumă (${state.prefs.currency})</label><input class="input input-lg" type="number" step="0.01" inputmode="decimal" name="amount" value="${existing && existing.amount ? existing.amount : ''}" placeholder="0" required /></div>
          <div class="field"><label>Descriere</label><input class="input" name="title" value="${existing ? esc(existing.title) : ''}" placeholder="ex. Mega Image, Chirie, Salariu…" required /></div>
          <div class="field"><label>Categorie</label><div class="chip-wrap">${cats.map((c) => `<button type="button" class="chip ${catId === c.id ? 'active' : ''}" data-pick-cat="${c.id}">${c.emoji} ${c.label}</button>`).join('')}</div></div>
          <div class="field">
            <label>Data</label>
            <div class="chip-wrap" style="margin-bottom:4px;">
              <button type="button" class="chip ${dateVal === todayIso ? 'active' : ''}" data-quick-date="${todayIso}">Astăzi</button>
              <button type="button" class="chip ${dateVal === yesterdayIso ? 'active' : ''}" data-quick-date="${yesterdayIso}">Ieri</button>
              <button type="button" class="chip ${dateVal === twoDaysAgoIso ? 'active' : ''}" data-quick-date="${twoDaysAgoIso}">Alaltăieri</button>
            </div>
            <div class="date-input-shell">
              <span class="date-input-icon" aria-hidden="true">${ICONS.calendar}</span>
              <input class="date-native-input" type="date" name="date" id="txDateInput" value="${dateVal}" required />
            </div>
          </div>
          <div class="field"><label>Notiță (opțional)</label><input class="input" name="note" value="${isRealExisting ? esc(existing.note || '') : ''}" /></div>
          <div class="toggle-row"><span>Tranzacție recurentă lunar</span><label class="switch"><input type="checkbox" name="recurring" ${existing?.isRecurring ? 'checked' : ''} /><span class="slider"></span></label></div>
          <button type="submit" class="btn-primary">Salvează</button>
        </form>`, (sheet) => {
        sheet.querySelectorAll('[data-tx-type]').forEach((b) => { b.onclick = () => { playFxSound('switch'); type = b.dataset.txType; draw(); }; });
        sheet.querySelectorAll('[data-tx-wallet]').forEach((b) => { b.onclick = () => { playFxSound('switch'); wallet = b.dataset.txWallet; draw(); }; });
        sheet.querySelectorAll('[data-pick-cat]').forEach((b) => {
          b.onclick = () => {
            playFxSound('tap');
            catId = b.dataset.pickCat;
            sheet.querySelectorAll('[data-pick-cat]').forEach((x) => x.classList.toggle('active', x === b));
          };
        });
        const syncDateChips = () => {
          sheet.querySelectorAll('[data-quick-date]').forEach((c) => {
            c.classList.toggle('active', c.dataset.quickDate === dateVal);
          });
        };
        sheet.querySelectorAll('[data-quick-date]').forEach((b) => {
          b.onclick = () => {
            playFxSound('tap');
            dateVal = b.dataset.quickDate;
            if ($('txDateInput')) $('txDateInput').value = dateVal;
            syncDateChips();
          };
        });
        if ($('txDateInput')) {
          $('txDateInput').onchange = (ev) => {
            dateVal = ev.target.value || todayIso;
            syncDateChips();
          };
        }
        if ($('deleteTxBtn')) {
          $('deleteTxBtn').onclick = () => {
            closeModal();
            scheduleUndoDelete('tx', existing, `Șters: ${existing.title}`);
          };
        }
        $('txForm').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const amount = Number(fd.get('amount'));
          const title = String(fd.get('title') || '').trim();
          if (!(amount > 0) || !title) return;
          const submittedDate = String(fd.get('date') || dateVal || todayIso);
          const ts = new Date(`${submittedDate}T12:00:00`).getTime() || Date.now();
          const item = {
            id: isRealExisting ? existing.id : Date.now(),
            syncId: isRealExisting ? (existing.syncId || Store.genId()) : Store.genId(),
            title, amount, type, category: catId,
            note: String(fd.get('note') || '').trim(),
            timestamp: ts,
            isRecurring: Boolean(fd.get('recurring')),
            source: isRealExisting ? (existing.source || 'MANUAL') : 'MANUAL',
            wallet,
            updatedAt: Date.now(),
          };
          if (isRealExisting) state.transactions = state.transactions.map((t) => (t.id === existing.id ? item : t));
          else state.transactions.unshift(item);
          if (Store.upsertTransaction) Store.upsertTransaction(item);
          else Store.saveTransactions(state.transactions);
          markNewTx(item.syncId);
          closeModal();
          haptic(14);
          playFxSound(type === 'INCOME' ? 'income' : 'expense');
          spawnBurst(type === 'INCOME' ? 'income' : 'expense');
          toast(isRealExisting ? 'Tranzacție actualizată' : 'Tranzacție adăugată');
          renderMain();
        };
      });
    };
    draw();
  }

  function openAddRuleModal() {
    openModal(`
      <h2 class="section-title">Plată recurentă nouă</h2>
      <form id="ruleForm" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field"><label>Descriere</label><input class="input" name="title" placeholder="ex. Chirie, Netflix" required /></div>
        <div class="field"><label>Sumă (${state.prefs.currency})</label><input class="input" type="number" step="0.01" name="amount" required /></div>
        <div class="field"><label>Tip</label><select class="input" name="type"><option value="EXPENSE">Cheltuială</option><option value="INCOME">Venit</option></select></div>
        <div class="field"><label>Frecvență</label><select class="input" name="freq"><option value="MONTHLY">Lunar</option><option value="WEEKLY">Săptămânal</option><option value="YEARLY">Anual</option></select></div>
        <div class="field"><label>Zi din lună (1-31)</label><input class="input" type="number" min="1" max="31" name="day" value="1" /></div>
        <button type="submit" class="btn-primary">Salvează</button>
      </form>`, () => {
      $('ruleForm').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const amt = Number(fd.get('amount')) || 0;
        const title = String(fd.get('title') || '').trim();
        if (!title || amt <= 0) return;
        const day = Math.max(1, Math.min(31, Number(fd.get('day')) || 1));
        const d = new Date();
        const maxD = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        if (d.getDate() > Math.min(day, maxD)) d.setMonth(d.getMonth() + 1);
        d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
        d.setHours(9, 0, 0, 0);
        const type = String(fd.get('type') || 'EXPENSE');
        state.recurringRules.push({
          syncId: Store.genId(), title, amount: amt, type,
          category: type === 'INCOME' ? 'SALARY' : 'HOUSING',
          frequency: String(fd.get('freq') || 'MONTHLY'),
          dayOfMonth: day, nextDueAt: d.getTime(), autoCreate: true, remindDaysBefore: 2, active: true, updatedAt: Date.now(),
        });
        Store.saveRecurringRules(state.recurringRules);
        runRecurringEngine();
        closeModal();
        toast('Plată recurentă adăugată');
        renderMain();
      };
    });
  }

  function openAddGoalModal() {
    openModal(`
      <h2 class="section-title">Obiectiv nou de economisire</h2>
      <form id="goalForm" style="display:flex;flex-direction:column;gap:12px;">
        <div class="field"><label>Nume</label><input class="input" name="title" placeholder="ex. Vacanță, Fond urgență" required /></div>
        <div class="field"><label>Țintă (${state.prefs.currency})</label><input class="input" type="number" step="0.01" name="target" required /></div>
        <div class="field"><label>Strâns deja (${state.prefs.currency})</label><input class="input" type="number" step="0.01" name="current" value="0" /></div>
        <button type="submit" class="btn-primary">Salvează</button>
      </form>`, () => {
      $('goalForm').onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const title = String(fd.get('title') || '').trim();
        const target = Number(fd.get('target')) || 0;
        const current = Math.max(0, Number(fd.get('current')) || 0);
        if (!title || target <= 0) return;
        state.savingsGoals.push({ syncId: Store.genId(), title, targetAmount: target, currentAmount: current, accentKey: 'EMERALD', updatedAt: Date.now() });
        Store.saveSavingsGoals(state.savingsGoals);
        closeModal();
        toast('Obiectiv adăugat');
        renderMain();
      };
    });
  }

  function openBudgetModal() {
    openModal(`
      <h2 class="section-title">Buget lunar (${state.prefs.currency})</h2>
      <form id="budgetForm" style="display:flex;flex-direction:column;gap:12px;">
        <input class="input input-lg" type="number" step="1" inputmode="decimal" name="budget" value="${state.prefs.monthlyBudget}" required />
        <button type="submit" class="btn-primary">Salvează</button>
      </form>`, () => {
      $('budgetForm').onsubmit = (e) => {
        e.preventDefault();
        const val = Number(new FormData(e.target).get('budget'));
        if (val > 0) { state.prefs.monthlyBudget = val; Store.savePreferences(state.prefs); closeModal(); renderMain(); }
      };
    });
  }

  function openCategoryBudgetModal(catId) {
    const cat = getCategory(catId, 'EXPENSE');
    openModal(`
      <h2 class="section-title">Limită lunară: ${cat.emoji} ${cat.label}</h2>
      <form id="catBudgetForm" style="display:flex;flex-direction:column;gap:12px;">
        <input class="input input-lg" type="number" step="1" inputmode="decimal" name="limit" value="${state.budgets[catId] || ''}" placeholder="0 pentru eliminare" />
        <button type="submit" class="btn-primary">Salvează</button>
      </form>`, () => {
      $('catBudgetForm').onsubmit = (e) => {
        e.preventDefault();
        const val = Number(new FormData(e.target).get('limit')) || 0;
        if (val > 0) state.budgets[catId] = val; else delete state.budgets[catId];
        Store.saveBudgets(state.budgets);
        closeModal();
        renderMain();
      };
    });
  }

  function openGeminiKeyModal() {
    openModal(`
      <h2 class="section-title">Cheie Gemini API (cont cloud)</h2>
      <p class="muted">Cheia se salvează exclusiv în profilul tău privat Firebase și sincronizează analiza pe dispozitivele tale.</p>
      <form id="keyForm" style="display:flex;flex-direction:column;gap:12px;">
        <input class="input" type="password" name="key" value="${esc(state.geminiKey)}" placeholder="AIza..." />
        <button type="submit" class="btn-primary">Salvează &amp; Analizează</button>
      </form>`, () => {
      $('keyForm').onsubmit = (e) => {
        e.preventDefault();
        state.geminiKey = String(new FormData(e.target).get('key') || '').trim();
        Store.saveGeminiKey(state.geminiKey);
        closeModal();
        runAiAnalysis();
      };
    });
  }

  function openSettingsModal() {
    const p = state.prefs;
    openModal(`
      <h2 class="section-title">Preferințe Smart Money</h2>
      <button type="button" class="btn-primary" id="settingsPersBtn" style="justify-content:space-between;"><span>${ICONS.palette} Personalizare aspect &amp; Liquid Glass</span><span>›</span></button>
      <div class="field"><label>Monedă implicită</label><div class="chip-wrap">${['RON', 'EUR', 'USD'].map((c) => `<button type="button" class="chip ${p.currency === c ? 'active' : ''}" data-currency="${c}">${c}</button>`).join('')}</div></div>
      <div class="field"><label>Cheie Gemini AI</label><button type="button" class="btn-outline" id="settingsKeyBtn">${state.geminiKey ? 'Cheie configurată (modifică)' : 'Adaugă cheia Gemini'}</button></div>
      <div class="divider"></div>
      <strong style="font-size:13px;">Backup unificat v2 (compatibil 1:1 cu Android)</strong>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn-outline" id="exportBackupBtn">Export JSON</button>
        <button type="button" class="btn-outline" id="importBackupBtn">Import JSON</button>
      </div>
      <button type="button" class="btn-outline" id="signOutBtn">${ICONS.lock}<span>Deconectează-te</span></button>
      <button type="button" class="btn-danger" id="clearDataBtn">Șterge toate datele din cloud</button>`, (sheet) => {
      $('settingsPersBtn').onclick = () => { closeModal(); state.showPersonalization = true; renderMain(); };
      $('settingsKeyBtn').onclick = () => { closeModal(); openGeminiKeyModal(); };
      sheet.querySelectorAll('[data-currency]').forEach((b) => {
        b.onclick = () => { state.prefs.currency = b.dataset.currency; Store.savePreferences(state.prefs); closeModal(); renderMain(); };
      });
      $('exportBackupBtn').onclick = () => {
        const blob = new Blob([Store.exportBackup()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `smart-money-backup-v2-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        toast('Backup JSON v2 exportat');
      };
      $('importBackupBtn').onclick = () => { closeModal(); $('backupFileInput').click(); };
      $('signOutBtn').onclick = async () => {
        closeModal();
        state.undoQueue.forEach((u) => clearTimeout(u.timerId));
        state.undoQueue = [];
        renderUndoSnackbar();
        await Store.signOut();
        state.unlocked = false;
        state.pinVerified = false;
        state.pinInput = '';
        state.pinError = '';
        state.authError = '';
        state.chat = [];
        state.aiCache = {};
        state.aiResult = null;
        state.investPlan = null;
        state.investChat = [];
        state.investAiStatus = 'idle';
        state.showInvestments = false;
        renderAll();
        toast('Te-ai deconectat');
      };
      $('clearDataBtn').onclick = async () => {
        if (confirm('Sigur ștergi toate tranzacțiile, bonurile, recurențele și obiectivele din Firebase?')) {
          state.undoQueue.forEach((u) => clearTimeout(u.timerId));
          state.undoQueue = [];
          renderUndoSnackbar();
          await Store.clearAllData();
          state.transactions = [];
          state.budgets = {};
          state.recurringRules = [];
          state.savingsGoals = [];
          state.monthlyAiGoals = {};
          state.reminders = [];
          state.chat = [];
          state.aiCache = {};
          state.aiResult = null;
          state.investPlan = null;
          state.investChat = [];
          closeModal();
          renderMain();
          toast('Datele din Firebase au fost șterse');
        }
      };
    });
  }

  function setupFilePickers() {
    $('receiptFileInput').onchange = async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!state.geminiKey) { openGeminiKeyModal(); return; }
      toast('Gemini analizează bonul…');
      try {
        const b64 = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || '').split(',')[1] || '');
          r.onerror = reject;
          r.readAsDataURL(file);
        });
        const draft = await AI.extractReceipt(state.geminiKey, b64, file.type, state.prefs.currency);
        const fps = new Set(state.transactions.map((t) => Store.fingerprint(t.title, t.amount, t.timestamp)));
        const isDup = fps.has(Store.fingerprint(draft.title, draft.amount, draft.timestamp));
        openDraftPreviewModal([{ ...draft, isDuplicate: isDup, selected: !isDup }]);
      } catch (err) {
        toast(err.message || 'Nu am putut citi bonul.');
      }
    };

    $('csvFileInput').onchange = async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        let parsed = Store.parseCsvBankStatement(text, state.transactions);
        if (!parsed.length) { toast('Nu am găsit tranzacții valide în CSV.'); return; }
        if (state.geminiKey) {
          toast('Gemini clasifică categoriile…');
          try { parsed = await AI.categorizeBatch(state.geminiKey, parsed); } catch {}
        }
        openDraftPreviewModal(parsed);
      } catch {
        toast('Eroare la citirea fișierului CSV.');
      }
    };

    $('backupFileInput').onchange = async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        openModal(`
          <h2 class="section-title">Importă backup Smart Money</h2>
          <p class="muted">Vrei să îmbini datele noi cu cele existente (fără duplicate) sau să înlocuiești complet datele din Firebase?</p>
          <button type="button" class="btn-primary" id="mergeBackupBtn">Îmbină fără duplicate</button>
          <button type="button" class="btn-danger" id="replaceBackupBtn">Înlocuiește tot</button>`, () => {
          const finish = (replace) => {
            try {
              const count = Store.importBackup(text, replace);
              state.transactions = Store.getTransactions();
              state.budgets = Store.getBudgets();
              state.prefs = Store.getPreferences();
              state.recurringRules = Store.getRecurringRules();
              state.savingsGoals = Store.getSavingsGoals();
              state.monthlyAiGoals = Store.getMonthlyAiGoals();
              if (Store.getInvestmentProfile) state.investmentProfile = Store.getInvestmentProfile();
              runRecurringEngine();
              applyPreferences(state.prefs);
              closeModal();
              toast(replace ? `Backup restaurat (${count} tranzacții)` : `Îmbinat: ${count} tranzacții noi`);
              renderMain();
            } catch {
              toast('Fișier backup invalid.');
            }
          };
          $('mergeBackupBtn').onclick = () => finish(false);
          $('replaceBackupBtn').onclick = () => finish(true);
        });
      } catch {
        toast('Nu am putut citi fișierul de backup.');
      }
    };
  }

  function switchTab(tab) {
    state.tab = tab;
    state.showPersonalization = false;
    state.showVouchers = false;
    state.showInvestments = false;
    haptic(6);
    playFxSound('switch');
    renderMain();
    const activeDock = $('bottomDock')?.querySelector(`.dock-item[data-tab="${tab}"]`);
    if (activeDock) {
      activeDock.classList.remove('fx-orb-pop');
      void activeDock.offsetWidth;
      activeDock.classList.add('fx-orb-pop');
    }
  }

  function bindTxRowClicks() {
    document.querySelectorAll('[data-edit-tx]').forEach((b) => {
      b.onclick = () => {
        const tx = state.transactions.find((t) => String(t.id) === b.dataset.editTx);
        if (tx) openTxModal(tx);
      };
    });
  }

  function renderMain() {
    const dock = $('bottomDock');
    const inOverlay = state.showPersonalization || state.showVouchers || state.showInvestments;
    dock.classList.toggle('hidden', inOverlay);
    ['dashboard', 'transactions', 'stats', 'advisor'].forEach((t) => {
      $(`tab-${t}`).classList.toggle('active', !inOverlay && state.tab === t);
    });
    $('screen-personalization').classList.toggle('active', state.showPersonalization);
    $('screen-vouchers').classList.toggle('active', state.showVouchers);
    if ($('screen-investments')) $('screen-investments').classList.toggle('active', state.showInvestments);
    dock.querySelectorAll('.dock-item').forEach((b) => { b.classList.toggle('active', b.dataset.tab === state.tab); });

    const snap = computeSnapshot();
    if (state.showPersonalization) renderPersonalization();
    else if (state.showVouchers) renderVouchers(snap);
    else if (state.showInvestments && InvUI) {
      InvUI.render({
        state,
        activeTransactions,
        openModal,
        closeModal,
        renderMain,
        rerender: () => renderMain(),
        toast,
        playFxSound,
        haptic,
        openGeminiKeyModal,
      });
    }
    else if (state.tab === 'dashboard') renderDashboard(snap);
    else if (state.tab === 'transactions') renderTransactions();
    else if (state.tab === 'stats') renderStats(snap);
    else if (state.tab === 'advisor') renderAdvisor(snap);

    document.querySelectorAll('[data-shift-month]').forEach((b) => { b.onclick = () => shiftMonth(Number(b.dataset.shiftMonth)); });
    document.querySelectorAll('[data-add-type]').forEach((b) => { b.onclick = () => openTxModal(null, b.dataset.addType, 'MAIN'); });
    document.querySelectorAll('[data-go-stats]').forEach((b) => { b.onclick = () => switchTab('stats'); });
    document.querySelectorAll('[data-go-advisor]').forEach((b) => { b.onclick = () => switchTab('advisor'); });
    bindTxRowClicks();
  }

  function renderAll() {
    applyPreferences(state.prefs);
    renderAuth();
    if (state.unlocked) renderMain();
  }

  function setupInstallBanner() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone || state.installBannerDismissed) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (state.installBannerDismissed) return;
      $('installHint').textContent = 'Adaugă pe ecranul principal pentru experiență nativă.';
      $('installActionBtn').classList.remove('hidden');
      $('installBanner').classList.remove('hidden');
    });
    if (isIos) $('installBanner').classList.remove('hidden');
    $('installActionBtn').onclick = async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      $('installBanner').classList.add('hidden');
    };
    $('installCloseBtn').onclick = () => {
      state.installBannerDismissed = true;
      $('installBanner').classList.add('hidden');
    };
  }

  function bindGlobalRippleFx() {
    if (bindGlobalRippleFx._bound) return;
    bindGlobalRippleFx._bound = true;
    const selector = '.btn-primary, .btn-outline, .btn-danger, .btn-pill-sm, .btn-pill-outline, .chip, .seg-btn, .swatch-card, .capture-row, .voucher-entry-card, .invest-entry-card, .invest-tab-btn, .tier-card, .roadmap-step, .year-pill-btn, .tx-row, .dock-item, .dock-add-orb, .icon-circle-btn, .icon-btn-sm, .quick-orb-btn, .cat-stat-card';
    document.addEventListener('pointerdown', (e) => {
      if (state.prefs.effectsEnabled === false) return;
      const target = e.target?.closest?.(selector);
      if (!target || target.disabled) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      if (!target.classList.contains('dock-add-orb') && !target.classList.contains('icon-circle-btn')) {
        target.classList.add('fx-tap-target');
      }
      const size = Math.max(rect.width, rect.height) * 0.95;
      const ripple = document.createElement('span');
      ripple.className = 'fx-ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${(e.clientX || rect.left + rect.width / 2) - rect.left - size / 2}px`;
      ripple.style.top = `${(e.clientY || rect.top + rect.height / 2) - rect.top - size / 2}px`;
      target.appendChild(ripple);
      setTimeout(() => ripple.remove(), 580);
    }, { passive: true });
  }

  function bindPinKeyboardSupport() {
    document.addEventListener('keydown', (e) => {
      if (state.unlocked || state.authLoading || state.pinVerified || state.authBusy) return;
      if (/^[0-9]$/.test(e.key) && state.pinInput.length < 8) {
        state.pinError = '';
        state.pinInput += e.key;
        playFxSound('tap');
        renderAuth();
        if (state.pinInput.length === 8) submitAccessPin();
      } else if (e.key === 'Backspace' && state.pinInput.length > 0) {
        state.pinInput = state.pinInput.slice(0, -1);
        state.pinError = '';
        renderAuth();
      } else if (e.key === 'Enter') {
        submitAccessPin();
      }
    });
  }

  function syncStateFromStore() {
    state.transactions = Store.getTransactions();
    state.recurringRules = Store.getRecurringRules();
    state.savingsGoals = Store.getSavingsGoals();
    state.monthlyAiGoals = Store.getMonthlyAiGoals();
    state.budgets = Store.getBudgets();
    state.prefs = Store.getPreferences();
    if (Store.getInvestmentProfile) state.investmentProfile = Store.getInvestmentProfile();
    state.profile = Store.getProfile();
    state.geminiKey = Store.getGeminiKey();
    if (Store.getSyncStatus) state.syncStatus = Store.getSyncStatus();
    if (state.geminiKey && state.aiStatus === 'missing_key') state.aiStatus = 'idle';
    else if (!state.geminiKey && state.aiStatus === 'idle') state.aiStatus = 'missing_key';
  }

  async function init() {
    hydrateDockIcons();
    applyPreferences(state.prefs);
    setupFilePickers();
    bindGlobalRippleFx();
    bindPinKeyboardSupport();
    window.addEventListener('pagehide', flushUndoQueue);

    $('bottomDock').querySelectorAll('.dock-item').forEach((b) => { b.onclick = () => switchTab(b.dataset.tab); });
    $('dockAddBtn').onclick = () => {
      haptic(10);
      playFxSound('tap');
      const btn = $('dockAddBtn');
      btn.classList.remove('fx-orb-pop');
      void btn.offsetWidth;
      btn.classList.add('fx-orb-pop');
      openQuickAddSheet();
    };
    $('modalBackdrop').onclick = (e) => { if (e.target === $('modalBackdrop')) closeModal(); };

    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'advisor') state.tab = 'advisor';

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    setupInstallBanner();
    renderAll();

    try {
      await Store.init(({ eventType, user, syncStatus }) => {
        if (syncStatus) state.syncStatus = syncStatus;
        else if (Store.getSyncStatus) state.syncStatus = Store.getSyncStatus();

        // Fast path: live cloud sync status change updates ONLY the pill DOM without rerendering tabs
        if (eventType === 'sync') {
          updateSyncPillDom();
          return;
        }

        state.authLoading = false;
        state.unlocked = Boolean(user);
        syncStateFromStore();
        if (eventType === 'auth' && user) {
          runRecurringEngine();
          if (!state.deepLinkHandled) {
            state.deepLinkHandled = true;
            const action = params.get('action');
            if (action === 'quick-add') setTimeout(openQuickAddSheet, 120);
            else if (action === 'vouchers') { state.showVouchers = true; }
            else if (action === 'add-expense') setTimeout(() => openTxModal(null, 'EXPENSE', 'MAIN'), 120);
            else if (action === 'add-income') setTimeout(() => openTxModal(null, 'INCOME', 'MAIN'), 120);
          }
        }
        const activeId = document.activeElement?.id || '';
        const busyIds = ['chatInput', 'investChatInput', 'txSearchInput', 'glassSlider', 'customColorInput', 'customHeroColorInput', 'voucherCustomHexInput'];
        if (eventType === 'data') {
          applyPreferences(state.prefs);
          updateSyncPillDom();
          if (!state.unlocked || busyIds.includes(activeId)) return;
        }
        renderAll();
      });
    } catch (err) {
      state.authLoading = false;
      state.authError = err?.message || 'Nu s-a putut inițializa conexiunea Firebase. Verifică internetul.';
      renderAll();
    }
  }

  init();
})();
