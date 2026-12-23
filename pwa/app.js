/* Smart Money PWA Controller — native-feeling offline-first personal finance app
   Includes: Unified Backup v2, Meal Vouchers wallet, Smart Capture (Receipt/CSV/Voice), Recurring & Goals */
(() => {
  const { MONTHS_RO, SHORT_MONTHS, CATEGORIES, PALETTES, HERO_STYLES, ICONS, esc, applyPreferences, formatAmount, formatShortDate, initials, firstName, getCategory } = window.SmartTheme;
  const Store = window.SmartStorage;
  const Charts = window.SmartCharts;
  const AI = window.SmartAI;

  const now = new Date();
  const state = {
    transactions: Store.getTransactions(),
    recurringRules: Store.getRecurringRules(),
    savingsGoals: Store.getSavingsGoals(),
    monthlyAiGoals: Store.getMonthlyAiGoals(),
    reminders: [],
    budgets: Store.getBudgets(),
    prefs: Store.getPreferences(),
    profile: Store.getProfile(),
    geminiKey: Store.getGeminiKey(),
    unlocked: false,
    bioSupported: false,
    authError: '',
    tab: 'dashboard',
    showPersonalization: false,
    showVouchers: false,
    month: { year: now.getFullYear(), index: now.getMonth() },
    balanceHidden: false,
    search: '',
    filterType: 'ALL',
    filterWallet: 'ALL', // ALL | MAIN | MEAL_VOUCHERS
    filterCategory: null,
    aiStatus: 'idle',
    aiResult: null,
    aiError: '',
    chat: [],
    chatSending: false,
  };

  const $ = (id) => document.getElementById(id);
  const haptic = (ms = 10) => { try { navigator.vibrate?.(ms); } catch {} };

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function shiftMonth(delta) {
    const d = new Date(state.month.year, state.month.index + delta, 1);
    state.month = { year: d.getFullYear(), index: d.getMonth() };
    haptic(8);
    renderMain();
  }

  function inMonth(ts, y, m) {
    const d = new Date(ts);
    return d.getFullYear() === y && d.getMonth() === m;
  }

  function remainingDaysInMonth() {
    const cur = new Date();
    const daysInMonth = new Date(state.month.year, state.month.index + 1, 0).getDate();
    if (cur.getFullYear() === state.month.year && cur.getMonth() === state.month.index) {
      return Math.max(1, daysInMonth - cur.getDate() + 1);
    }
    return daysInMonth;
  }

  function runRecurringEngine() {
    const res = Store.processDueRecurringRules();
    state.transactions = res.transactions;
    state.recurringRules = res.rules;
    state.reminders = res.reminders;
  }

  // Strictly isolate Main (salary) wallet from Meal Vouchers (Bonuri de masă)
  function computeSnapshot() {
    const mainTx = state.transactions.filter((t) => (t.wallet || 'MAIN') === 'MAIN');
    const voucherTx = state.transactions.filter((t) => t.wallet === 'MEAL_VOUCHERS');

    const monthTx = mainTx
      .filter((t) => inMonth(t.timestamp, state.month.year, state.month.index))
      .sort((a, b) => b.timestamp - a.timestamp);
    const income = monthTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const expenses = monthTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
    const balance = income - expenses;
    const savingsRate = income > 0 ? Math.max(-100, Math.min(100, Math.round((balance / income) * 100))) : 0;
    const dailyAllowance = Math.max(0, state.prefs.monthlyBudget - expenses) / remainingDaysInMonth();

    const byCat = {};
    monthTx.filter((t) => t.type === 'EXPENSE').forEach((t) => {
      byCat[t.category] = (byCat[t.category] || 0) + Number(t.amount);
    });
    const topCategories = Object.entries(byCat)
      .sort((a, b) => b[1] - a[1])
      .map(([id, amount]) => {
        const cat = getCategory(id, 'EXPENSE');
        return { id, label: cat.label, emoji: cat.emoji, color: cat.color, amount, pct: expenses > 0 ? amount / expenses : 0 };
      });

    const monthlyComparisons = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(state.month.year, state.month.index - offset, 1);
      const txs = mainTx.filter((t) => inMonth(t.timestamp, d.getFullYear(), d.getMonth()));
      monthlyComparisons.push({
        label: SHORT_MONTHS[d.getMonth()],
        income: txs.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0),
        expense: txs.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0),
      });
    }

    const voucherBalance = voucherTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0)
      - voucherTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);
    const voucherMonthTx = voucherTx
      .filter((t) => inMonth(t.timestamp, state.month.year, state.month.index))
      .sort((a, b) => b.timestamp - a.timestamp);
    const voucherMonthIncome = voucherMonthTx.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const voucherMonthExpenses = voucherMonthTx.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);

    const monthKey = `${state.month.year}-${String(state.month.index + 1).padStart(2, '0')}`;
    return {
      monthKey,
      monthLabel: `${MONTHS_RO[state.month.index]} ${state.month.year}`,
      currency: state.prefs.currency,
      monthlyBudget: state.prefs.monthlyBudget,
      monthlyGoal: state.monthlyAiGoals[monthKey] || '',
      monthTx, income, expenses, balance, savingsRate, dailyAllowance, topCategories, byCat, monthlyComparisons,
      voucherBalance, voucherMonthTx, voucherMonthIncome, voucherMonthExpenses,
    };
  }

  function recentContextText(snap) {
    return snap.monthTx.slice(0, 12).map((t) => {
      const cat = getCategory(t.category, t.type);
      const sign = t.type === 'INCOME' ? '+' : '-';
      return `• ${formatShortDate(t.timestamp)} | ${t.title} (${cat.label}): ${sign}${formatAmount(t.amount, snap.currency)}`;
    }).join('\n');
  }

  async function runAiAnalysis() {
    if (!state.geminiKey) {
      state.aiStatus = 'missing_key';
      state.aiResult = null;
      renderMain();
      return;
    }
    state.aiStatus = 'loading';
    state.aiError = '';
    renderMain();
    try {
      const snap = computeSnapshot();
      state.aiResult = await AI.analyze(state.geminiKey, snap, recentContextText(snap));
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

  /* ---------- AUTH ---------- */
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

    if (!state.profile) {
      view.innerHTML = `
        <div class="auth-brand">
          <div class="auth-emblem"><img src="./icons/apple-touch-icon.png" alt="Smart Money" /></div>
          <h1 style="font-size:26px;">Creează profilul tău</h1>
          <p class="muted" style="max-width:300px;">Toate datele financiare rămân privat pe telefonul tău.</p>
        </div>
        <form id="createProfileForm" class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
          <div class="field"><label>Nume complet</label><input class="input" name="name" placeholder="ex. Marius Popescu" required /></div>
          <div class="field"><label>Email</label><input class="input" type="email" name="email" placeholder="ex. nume@email.com" required /></div>
          <div class="field"><label>Parolă sau PIN (min. 4 caractere)</label><input class="input" type="password" name="password" minlength="4" required /></div>
          <div class="field"><label>Confirmă parola / PIN</label><input class="input" type="password" name="confirm" minlength="4" required /></div>
          <div class="card card-tight glass-surface" style="display:flex;flex-direction:column;gap:8px;border-radius:16px;">
            <div class="toggle-row">
              <div style="display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:600;">${ICONS.fingerprint}<span>Face ID / Amprentă</span></div>
              <label class="switch"><input type="checkbox" name="bio" ${state.bioSupported ? 'checked' : 'disabled'} /><span class="slider"></span></label>
            </div>
            ${state.bioSupported ? `
              <div class="chip-wrap" id="bioPrefWrap">
                <button type="button" class="chip active" data-bio="any">Ambele</button>
                <button type="button" class="chip" data-bio="fingerprint">Amprentă</button>
                <button type="button" class="chip" data-bio="face">Face ID</button>
              </div>` : '<span class="muted">Biometria nu este disponibilă pe acest browser/dispozitiv. Poți folosi parola/PIN.</span>'}
          </div>
          <div id="authErr" class="error-text">${esc(state.authError)}</div>
          <button type="submit" class="btn-primary">Creează profilul</button>
        </form>`;

      let selectedBioPref = 'any';
      view.querySelectorAll('[data-bio]').forEach((btn) => {
        btn.onclick = () => {
          selectedBioPref = btn.dataset.bio;
          view.querySelectorAll('[data-bio]').forEach((b) => b.classList.toggle('active', b === btn));
        };
      });

      $('createProfileForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const name = String(fd.get('name') || '').trim();
        const email = String(fd.get('email') || '').trim();
        const password = String(fd.get('password') || '');
        const confirm = String(fd.get('confirm') || '');
        if (!name || !email) { $('authErr').textContent = 'Completează numele și email-ul.'; return; }
        if (password.length < 4) { $('authErr').textContent = 'Parola / PIN trebuie să aibă minim 4 caractere.'; return; }
        if (password !== confirm) { $('authErr').textContent = 'Parolele nu coincid.'; return; }
        state.profile = await Store.createProfile({
          displayName: name, email, password,
          biometricEnabled: Boolean(fd.get('bio')) && state.bioSupported,
          biometricPreference: selectedBioPref,
        });
        state.unlocked = true;
        state.authError = '';
        runRecurringEngine();
        haptic(15);
        renderAll();
      };
      return;
    }

    const p = state.profile;
    const canBio = p.biometricEnabled && p.credentialId && state.bioSupported;
    const bioLabel = p.biometricPreference === 'face' ? 'Deblochează cu Face ID'
      : p.biometricPreference === 'fingerprint' ? 'Deblochează cu amprenta' : 'Deblochează biometric';

    view.innerHTML = `
      <div class="auth-brand">
        <div class="auth-monogram">${esc(initials(p.displayName))}</div>
        <h1 style="font-size:26px;">Bine ai revenit, ${esc(firstName(p.displayName))}</h1>
        <span class="chip" style="min-height:30px;padding:4px 12px;">${esc(p.email)}</span>
        <p class="muted">Deblochează Smart Money pentru a accesa finanțele tale.</p>
      </div>
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        ${canBio ? `<button type="button" id="bioUnlockBtn" class="btn-primary">${ICONS.fingerprint}<span>${bioLabel}</span></button>` : ''}
        <form id="loginForm" style="display:flex;flex-direction:column;gap:10px;">
          <div class="field"><label>Parolă sau PIN</label><input class="input" type="password" name="password" placeholder="Introdu parola" required /></div>
          <div id="authErr" class="error-text">${esc(state.authError)}</div>
          <button type="submit" class="${canBio ? 'btn-outline' : 'btn-primary'}">Intră în cont</button>
        </form>
      </div>`;

    if (canBio) {
      $('bioUnlockBtn').onclick = async () => {
        try {
          await Store.verifyBiometricPasskey(p.credentialId);
          state.unlocked = true;
          state.authError = '';
          runRecurringEngine();
          haptic(12);
          renderAll();
        } catch {
          $('authErr').textContent = 'Autentificarea biometrică a fost anulată sau a eșuat.';
        }
      };
    }

    $('loginForm').onsubmit = async (e) => {
      e.preventDefault();
      const pw = String(new FormData(e.target).get('password') || '');
      if (await Store.verifyPassword(pw)) {
        state.unlocked = true;
        state.authError = '';
        runRecurringEngine();
        haptic(12);
        renderAll();
      } else {
        $('authErr').textContent = 'Parolă incorectă. Încearcă din nou.';
        haptic(30);
      }
    };
  }

  /* ---------- SHARED ROW ---------- */
  function txRowHtml(t) {
    const cat = getCategory(t.category, t.type);
    const inc = t.type === 'INCOME';
    const voucherBadge = t.wallet === 'MEAL_VOUCHERS' ? '<span class="badge-voucher">Bonuri</span>' : '';
    return `
      <button type="button" class="tx-row" data-edit-tx="${t.id}">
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

    const catStrip = snap.topCategories.length ? `
      <div class="section-header"><h2 class="section-title">Top cheltuieli</h2></div>
      <div class="h-scroll">
        ${snap.topCategories.slice(0, 5).map((c) => `
          <button type="button" class="cat-stat-card glass-surface" data-go-stats="1" style="text-align:left;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:18px;">${c.emoji}</span>
              <strong style="font-size:11px;color:${c.color};">${Math.round(c.pct * 100)}%</strong>
            </div>
            <div>
              <div class="muted" style="font-size:11px;">${esc(c.label)}</div>
              <strong style="font-size:13.5px;">${formatAmount(c.amount, snap.currency)}</strong>
            </div>
            <div class="progress-track" style="height:4px;"><div class="progress-fill" style="width:${Math.round(c.pct * 100)}%;background:${c.color};"></div></div>
          </button>`).join('')}
      </div>` : '';

    $('tab-dashboard').innerHTML = `
      <header class="exec-header">
        <div class="exec-user">
          <div class="avatar-circle">${esc(initials(state.profile?.displayName || 'Smart Money'))}</div>
          <div style="min-width:0;">
            <h1 class="exec-title">${state.profile ? `Bună, ${esc(firstName(state.profile.displayName))}` : 'Bună ziua'}</h1>
            <div class="exec-sub">Control financiar privat • Date locale</div>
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

      <section class="hero-card">
        <div class="hero-top">
          <div class="hero-label-row">
            <span>Sold disponibil (Salariu)</span>
            <button type="button" class="hero-eye-btn" id="toggleBalanceBtn" aria-label="Ascunde soldul">${state.balanceHidden ? ICONS.eyeOff : ICONS.eye}</button>
          </div>
          <span class="hero-badge">${snap.savingsRate}% economisit</span>
        </div>
        <div class="hero-balance">${state.balanceHidden ? `•••••• ${snap.currency}` : formatAmount(snap.balance, snap.currency)}</div>
        <div class="hero-metrics">
          <div class="hero-tile">
            <span class="hero-tile-icon inc">${ICONS.arrowDown}</span>
            <div style="min-width:0;"><div class="hero-tile-label">Venituri</div><div class="hero-tile-value">${state.balanceHidden ? '••••' : formatAmount(snap.income, snap.currency)}</div></div>
          </div>
          <div class="hero-tile">
            <span class="hero-tile-icon exp">${ICONS.arrowUp}</span>
            <div style="min-width:0;"><div class="hero-tile-label">Cheltuieli</div><div class="hero-tile-value">${state.balanceHidden ? '••••' : formatAmount(snap.expenses, snap.currency)}</div></div>
          </div>
        </div>
      </section>

      <button type="button" class="voucher-entry-card glass-surface" id="openVouchersCardBtn">
        <span class="voucher-icon-box">🍽️</span>
        <div style="flex:1;min-width:0;">
          <strong style="font-size:14.5px;display:block;">Bonuri de masă</strong>
          <span class="muted">Portofel separat de salariu</span>
        </div>
        <div style="text-align:right;">
          <strong style="color:#E8A63C;font-size:14.5px;">${state.balanceHidden ? '••••' : formatAmount(snap.voucherBalance, snap.currency)}</strong>
          <div style="font-size:11px;color:#E8A63C;">Deschide ›</div>
        </div>
      </button>

      ${reminderHtml}

      <div class="quick-actions">
        <button type="button" class="quick-orb-btn" data-add-type="EXPENSE"><span class="orb-circle exp">${ICONS.arrowUp}</span><span class="quick-orb-label">Cheltuială</span></button>
        <button type="button" class="quick-orb-btn" data-add-type="INCOME"><span class="orb-circle inc">${ICONS.arrowDown}</span><span class="quick-orb-label">Venit</span></button>
        <button type="button" class="quick-orb-btn" data-go-stats="1"><span class="orb-circle pri">${ICONS.chart}</span><span class="quick-orb-label">Bugete</span></button>
        <button type="button" class="quick-orb-btn" data-go-advisor="1"><span class="orb-circle gold">${ICONS.sparkle}</span><span class="quick-orb-label">Întreabă AI</span></button>
      </div>

      <button type="button" class="card glass-surface" data-go-advisor="1" style="text-align:left;display:flex;flex-direction:column;gap:10px;border-color:rgba(234,194,110,0.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:14px;display:inline-flex;align-items:center;gap:6px;color:var(--gold);">${ICONS.sparkle}<span style="color:var(--text);">Gemini AI • Puls financiar</span></strong>
          <span class="live-badge"><i class="live-dot"></i>Live</span>
        </div>
        ${aiSummaryHtml}
      </button>

      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <strong style="font-size:14px;">Buget lunar</strong>
            <div class="muted" style="${exceeded ? 'color:var(--expense);' : ''}">${exceeded ? `Depășit cu ${formatAmount(snap.expenses - snap.monthlyBudget, snap.currency)}` : `${formatAmount(Math.max(0, snap.monthlyBudget - snap.expenses), snap.currency)} disponibili`}</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            ${!exceeded ? `<span class="chip" style="min-height:28px;padding:3px 9px;font-size:11px;background:var(--primary-soft);color:var(--primary);border:none;">≈ ${formatAmount(snap.dailyAllowance, snap.currency)}/zi</span>` : ''}
            <button type="button" class="icon-btn-sm" id="editBudgetBtn" aria-label="Editează bugetul">${ICONS.edit}</button>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill ${barClass}" style="width:${pct}%;"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;">
          <strong style="color:${exceeded ? 'var(--expense)' : 'var(--primary)'};">${formatAmount(snap.expenses, snap.currency)} (${pct}%)</strong>
          <span class="muted">din ${formatAmount(snap.monthlyBudget, snap.currency)}</span>
        </div>
      </div>

      ${catStrip}

      <div class="section-header">
        <h2 class="section-title">Activitate recentă</h2>
        ${state.transactions.length ? '<button type="button" class="link-btn" id="seeAllTxBtn">Tot istoricul</button>' : ''}
      </div>

      ${snap.monthTx.length ? `<div class="card glass-surface ledger-card">${snap.monthTx.slice(0, 5).map(txRowHtml).join('')}</div>` : `
        <div class="card glass-surface empty-state">
          <img src="./assets/empty-wallet.jpg" alt="Portofel Smart Money" />
          <h3 style="font-size:16px;">Portofoliul tău e pregătit</h3>
          <p class="muted" style="max-width:290px;">Înregistrează primul venit sau cheltuială. Datele rămân privat pe telefon.</p>
          <button type="button" class="btn-primary" data-add-type="EXPENSE" style="width:auto;padding:0 22px;min-height:46px;margin-top:4px;">+ Adaugă prima tranzacție</button>
        </div>`}`;

    $('openPersonalizationBtn').onclick = () => { state.showPersonalization = true; renderMain(); };
    $('openSettingsBtn').onclick = openSettingsModal;
    $('openVouchersCardBtn').onclick = () => { state.showVouchers = true; renderMain(); };
    $('toggleBalanceBtn').onclick = () => { state.balanceHidden = !state.balanceHidden; haptic(6); renderMain(); };
    $('editBudgetBtn').onclick = openBudgetModal;
    if ($('seeAllTxBtn')) $('seeAllTxBtn').onclick = () => switchTab('transactions');
  }

  /* ---------- MEAL VOUCHERS SCREEN ---------- */
  function renderVouchers(snap) {
    $('screen-vouchers').innerHTML = `
      <header class="exec-header">
        <button type="button" class="icon-circle-btn glass-surface" id="vouchersBackBtn" aria-label="Înapoi">${ICONS.left}</button>
        <div style="flex:1;">
          <h1 style="font-size:21px;">Bonuri de masă</h1>
          <div class="exec-sub">Sold și istoric separat de salariu</div>
        </div>
      </header>

      <div class="month-pill glass-surface">
        <button type="button" class="icon-btn-sm" data-shift-month="-1">${ICONS.left}</button>
        <span class="month-label">${snap.monthLabel}</span>
        <button type="button" class="icon-btn-sm" data-shift-month="1">${ICONS.right}</button>
      </div>

      <section class="voucher-hero">
        <div class="hero-top">
          <span style="font-size:13px;opacity:0.9;">🍽️ Sold bonuri disponibil</span>
          <span class="hero-badge" style="color:#FFD885;border-color:rgba(255,216,133,0.45);">Separat de salariu</span>
        </div>
        <div class="hero-balance">${formatAmount(snap.voucherBalance, snap.currency)}</div>
        <div class="hero-metrics">
          <div class="hero-tile">
            <span class="hero-tile-icon inc">${ICONS.arrowDown}</span>
            <div><div class="hero-tile-label">Încărcat luna asta</div><div class="hero-tile-value">${formatAmount(snap.voucherMonthIncome, snap.currency)}</div></div>
          </div>
          <div class="hero-tile">
            <span class="hero-tile-icon exp">${ICONS.arrowUp}</span>
            <div><div class="hero-tile-label">Cheltuit luna asta</div><div class="hero-tile-value">${formatAmount(snap.voucherMonthExpenses, snap.currency)}</div></div>
          </div>
        </div>
      </section>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <button type="button" class="btn-primary" id="loadVouchersBtn" style="background:#B57618;color:#fff;">+ Încarcă bonuri</button>
        <button type="button" class="btn-outline" id="spendVouchersBtn">Cheltuie bonuri</button>
      </div>

      <div class="section-header"><h2 class="section-title">Istoric bonuri (${snap.voucherMonthTx.length})</h2></div>
      ${snap.voucherMonthTx.length
        ? `<div class="card glass-surface ledger-card">${snap.voucherMonthTx.map(txRowHtml).join('')}</div>`
        : `<div class="card glass-surface empty-state"><span style="font-size:34px;">🍽️</span><p class="muted">Nu ai încă tranzacții pe cardul de bonuri luna aceasta. Folosește „Încarcă bonuri” pentru calculatorul tichete × zile lucrătoare.</p></div>`}`;

    $('vouchersBackBtn').onclick = () => { state.showVouchers = false; renderMain(); };
    $('loadVouchersBtn').onclick = () => openLoadVouchersModal(snap.monthLabel);
    $('spendVouchersBtn').onclick = () => openTxModal(null, 'EXPENSE', 'MEAL_VOUCHERS');
  }

  function openLoadVouchersModal(monthLabel) {
    let mode = 'calc';
    const draw = () => {
      openModal(`
        <h2 class="section-title">Încărcare lunară bonuri</h2>
        <div class="segmented">
          <button type="button" class="seg-btn ${mode === 'calc' ? 'active' : ''}" data-vmode="calc">Calculator</button>
          <button type="button" class="seg-btn ${mode === 'direct' ? 'active' : ''}" data-vmode="direct">Sumă directă</button>
        </div>
        <form id="voucherLoadForm" style="display:flex;flex-direction:column;gap:12px;">
          ${mode === 'calc' ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="field"><label>Valoare tichet (${state.prefs.currency})</label><input class="input" type="number" step="0.01" id="vTicketVal" value="40" required /></div>
              <div class="field"><label>Zile lucrătoare</label><input class="input" type="number" id="vDays" value="21" required /></div>
            </div>
            <div class="card card-tight glass-surface" id="vCalcPreview" style="font-weight:700;color:#E8A63C;">Total încărcare: ${formatAmount(840, state.prefs.currency)}</div>
          ` : `
            <div class="field"><label>Sumă totală (${state.prefs.currency})</label><input class="input input-lg" type="number" step="0.01" id="vDirectAmt" placeholder="0" required /></div>
          `}
          <div class="field"><label>Descriere</label><input class="input" name="title" value="Bonuri de masă • ${esc(monthLabel)}" required /></div>
          <button type="submit" class="btn-primary" style="background:#B57618;color:#fff;">Salvează încărcarea</button>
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
          } else {
            amount = Number($('vDirectAmt').value) || 0;
          }
          if (amount <= 0) return;
          state.transactions.unshift({
            id: Date.now(), syncId: Store.genId(), title, amount,
            type: 'INCOME', category: 'OTHER_INCOME', note,
            timestamp: Date.now(), isRecurring: false, source: 'MANUAL',
            wallet: 'MEAL_VOUCHERS', updatedAt: Date.now(),
          });
          Store.saveTransactions(state.transactions);
          closeModal();
          toast('Bonuri de masă încărcate!');
          renderMain();
        };
      });
    };
    draw();
  }

  /* ---------- TRANSACTIONS ---------- */
  function renderTransactions() {
    const q = state.search.trim().toLowerCase();
    const list = state.transactions
      .filter((t) => {
        if (state.filterWallet !== 'ALL' && (t.wallet || 'MAIN') !== state.filterWallet) return false;
        if (state.filterType !== 'ALL' && t.type !== state.filterType) return false;
        if (state.filterCategory && t.category !== state.filterCategory) return false;
        if (q) {
          const cat = getCategory(t.category, t.type);
          return (t.title || '').toLowerCase().includes(q) || (t.note || '').toLowerCase().includes(q) || cat.label.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => b.timestamp - a.timestamp);

    const fInc = list.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0);
    const fExp = list.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0);

    $('tab-transactions').innerHTML = `
      <h1 style="font-size:24px;">Registru tranzacții</h1>
      <input class="input glass-surface" id="txSearchInput" placeholder="Caută comerciant, categorie, notiță…" value="${esc(state.search)}" />
      <div class="chip-wrap">
        ${[['ALL', 'Toate'], ['MAIN', 'Principal'], ['MEAL_VOUCHERS', '🍽️ Bonuri']].map(([w, lbl]) => `<button type="button" class="chip ${state.filterWallet === w ? 'active' : ''}" data-filter-wallet="${w}">${lbl}</button>`).join('')}
      </div>
      <div class="segmented glass-surface">
        ${['ALL', 'EXPENSE', 'INCOME'].map((f) => `<button type="button" class="seg-btn ${state.filterType === f ? 'active' : ''}" data-filter-type="${f}">${f === 'ALL' ? 'Toate' : f === 'EXPENSE' ? 'Cheltuieli' : 'Venituri'}</button>`).join('')}
      </div>
      <div class="card card-tight glass-surface" style="display:flex;justify-content:space-between;align-items:center;">
        <div><span class="muted">Net filtrat (${list.length})</span><div style="font-weight:800;font-size:16px;color:${fInc - fExp >= 0 ? 'var(--income)' : 'var(--expense)'};">${formatAmount(fInc - fExp, state.prefs.currency)}</div></div>
        <div style="text-align:right;font-size:12px;"><div style="color:var(--income);font-weight:700;">+${formatAmount(fInc, state.prefs.currency)}</div><div style="color:var(--expense);font-weight:700;">-${formatAmount(fExp, state.prefs.currency)}</div></div>
      </div>
      ${list.length ? `<div class="card glass-surface ledger-card">${list.map(txRowHtml).join('')}</div>` : `<div class="card glass-surface empty-state"><h3 style="font-size:15px;">Nicio tranzacție găsită</h3><p class="muted">Ajustează filtrele sau apasă butonul +.</p></div>`}`;

    $('txSearchInput').oninput = (e) => {
      state.search = e.target.value;
      const pos = e.target.selectionStart;
      renderTransactions();
      const inp = $('txSearchInput');
      inp.focus();
      inp.setSelectionRange(pos, pos);
    };
    document.querySelectorAll('[data-filter-type]').forEach((b) => { b.onclick = () => { state.filterType = b.dataset.filterType; renderTransactions(); }; });
    document.querySelectorAll('[data-filter-wallet]').forEach((b) => { b.onclick = () => { state.filterWallet = b.dataset.filterWallet; renderTransactions(); }; });
  }

  /* ---------- STATS, RECURRING & GOALS ---------- */
  function renderStats(snap) {
    const expCats = CATEGORIES.filter((c) => c.type === 'EXPENSE');
    $('tab-stats').innerHTML = `
      <h1 style="font-size:24px;">Analize &amp; Bugete</h1>
      <div class="month-pill glass-surface">
        <button type="button" class="icon-btn-sm" data-shift-month="-1">${ICONS.left}</button>
        <span class="month-label">${snap.monthLabel}</span>
        <button type="button" class="icon-btn-sm" data-shift-month="1">${ICONS.right}</button>
      </div>
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:14px;">
        <h2 class="section-title" style="font-size:16px;">Distribuția cheltuielilor (Principal)</h2>
        ${snap.topCategories.length ? Charts.donut(snap.topCategories, 'Total cheltuieli', formatAmount(snap.expenses, snap.currency)) : '<p class="muted" style="text-align:center;padding:24px 0;">Adaugă cheltuieli pentru a genera graficul.</p>'}
      </div>
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
        <h2 class="section-title" style="font-size:16px;">Cashflow • Ultimele 6 luni</h2>
        ${Charts.cashflowBars(snap.monthlyComparisons)}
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
                <div style="flex:1;"><div class="tx-title">${cat.label}</div><div class="tx-meta">${formatAmount(spent, snap.currency)} ${limit > 0 ? `din ${formatAmount(limit, snap.currency)}` : '• Fără limită'}</div></div>
                <span class="muted" style="font-weight:700;color:${limit > 0 && spent > limit ? 'var(--expense)' : 'var(--primary)'};">${limit > 0 ? `${ratio}%` : 'Setează'}</span>
              </div>
              ${limit > 0 ? `<div class="progress-track" style="height:6px;"><div class="progress-fill ${cls}" style="width:${ratio}%;"></div></div>` : ''}
            </button>`;
        }).join('')}
      </div>

      <div class="section-header" style="margin-top:6px;">
        <h2 class="section-title">Plăți recurente</h2>
        <button type="button" class="link-btn" id="addRuleBtn">+ Adaugă</button>
      </div>
      ${state.recurringRules.length ? state.recurringRules.map((r) => `
        <div class="card card-tight glass-surface" style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:20px;">↻</span>
          <div style="flex:1;min-width:0;">
            <strong style="font-size:14px;">${esc(r.title)}</strong>
            <div class="muted">${r.frequency === 'WEEKLY' ? 'Săptămânal' : r.frequency === 'YEARLY' ? 'Anual' : 'Lunar'} • Scadent: ${formatShortDate(r.nextDueAt)}</div>
          </div>
          <strong style="color:${r.type === 'INCOME' ? 'var(--income)' : 'var(--text)'};">${r.type === 'INCOME' ? '+' : '-'}${formatAmount(r.amount, snap.currency)}</strong>
          <button type="button" class="icon-btn-sm" data-del-rule="${r.syncId}" aria-label="Șterge">${ICONS.trash}</button>
        </div>`).join('') : '<div class="card card-tight glass-surface muted">Adaugă chiria, abonamentele sau salariul pentru înregistrare automată și alerte.</div>'}

      <div class="section-header" style="margin-top:6px;">
        <h2 class="section-title">Obiective economisire</h2>
        <button type="button" class="link-btn" id="addGoalBtn">+ Obiectiv</button>
      </div>
      ${state.savingsGoals.length ? state.savingsGoals.map((g) => {
        const pct = Math.min(100, Math.round(((Number(g.currentAmount) || 0) / Math.max(1, Number(g.targetAmount) || 1)) * 100));
        return `
          <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;align-items:center;gap:8px;">
              <div style="flex:1;"><strong>${esc(g.title)}</strong><div class="muted">${formatAmount(g.currentAmount, snap.currency)} / ${formatAmount(g.targetAmount, snap.currency)}</div></div>
              <strong style="color:var(--primary);">${pct}%</strong>
              <button type="button" class="icon-btn-sm" data-del-goal="${g.syncId}" aria-label="Șterge">${ICONS.trash}</button>
            </div>
            <div class="progress-track" style="height:8px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
            <div class="chip-wrap">
              <button type="button" class="chip" data-contrib-goal="${g.syncId}" data-contrib-amt="100">+100 ${snap.currency}</button>
              <button type="button" class="chip" data-contrib-goal="${g.syncId}" data-contrib-amt="500">+500 ${snap.currency}</button>
            </div>
          </div>`;
      }).join('') : '<div class="card card-tight glass-surface muted">Setează obiective (ex. Fond de urgență, Vacanță) și urmărește progresul.</div>'}`;

    document.querySelectorAll('[data-cat-budget]').forEach((b) => { b.onclick = () => openCategoryBudgetModal(b.dataset.catBudget); });
    $('addRuleBtn').onclick = openAddRuleModal;
    $('addGoalBtn').onclick = openAddGoalModal;
    document.querySelectorAll('[data-del-rule]').forEach((b) => {
      b.onclick = () => {
        state.recurringRules = state.recurringRules.filter((r) => r.syncId !== b.dataset.delRule);
        Store.saveRecurringRules(state.recurringRules);
        runRecurringEngine();
        renderMain();
      };
    });
    document.querySelectorAll('[data-del-goal]').forEach((b) => {
      b.onclick = () => {
        state.savingsGoals = state.savingsGoals.filter((g) => g.syncId !== b.dataset.delGoal);
        Store.saveSavingsGoals(state.savingsGoals);
        renderMain();
      };
    });
    document.querySelectorAll('[data-contrib-goal]').forEach((b) => {
      b.onclick = () => {
        const amt = Number(b.dataset.contribAmt) || 0;
        state.savingsGoals = state.savingsGoals.map((g) => g.syncId === b.dataset.contribGoal
          ? { ...g, currentAmount: (Number(g.currentAmount) || 0) + amt, updatedAt: Date.now() } : g);
        Store.saveSavingsGoals(state.savingsGoals);
        toast(`+${formatAmount(amt, state.prefs.currency)} adăugat`);
        renderMain();
      };
    });
  }

  /* ---------- ADVISOR ---------- */
  function renderAdvisor(snap) {
    let analysisCard = '';
    if (state.aiStatus === 'missing_key') {
      analysisCard = `
        <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
          <strong style="font-size:15px;">Conectează Gemini AI</strong>
          <p class="muted">Adaugă cheia ta Gemini API (salvată strict local) pentru analiză live, scanare bon și dictare.</p>
          <button type="button" class="btn-primary" id="connectGeminiBtn" style="min-height:46px;">Configurează cheia Gemini</button>
        </div>`;
    } else if (state.aiStatus === 'loading') {
      analysisCard = `<div class="card glass-surface" style="display:flex;align-items:center;gap:12px;"><div class="spinner"></div><div><strong>Gemini analizează finanțele…</strong><div class="muted">Calculăm indicele și recomandările.</div></div></div>`;
    } else if (state.aiStatus === 'error') {
      analysisCard = `<div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;border-color:var(--danger);"><strong style="color:var(--danger);">Analiza nu a putut fi finalizată</strong><p class="muted">${esc(state.aiError)}</p><div style="display:flex;gap:8px;"><button type="button" class="btn-primary" id="retryAiBtn" style="min-height:44px;">Încearcă din nou</button><button type="button" class="btn-outline" id="connectGeminiBtn" style="min-height:44px;">Cheie API</button></div></div>`;
    } else if (state.aiStatus === 'success' && state.aiResult) {
      analysisCard = `
        <div class="card glass-surface" style="display:flex;align-items:center;gap:14px;border-color:rgba(234,194,110,0.4);">
          ${Charts.healthGauge(state.aiResult.healthScore, 80)}
          <div style="flex:1;min-width:0;">
            <div style="font-size:11px;font-weight:700;color:var(--gold);">INDICE SĂNĂTATE FINANCIARĂ</div>
            <strong style="font-size:16px;">${esc(state.aiResult.headline)}</strong>
            <p class="muted" style="margin-top:3px;">${esc(state.aiResult.summary)}</p>
          </div>
        </div>
        <div class="section-header"><h2 class="section-title">Recomandări AI</h2><button type="button" class="link-btn" id="retryAiBtn">${ICONS.refresh} Reanalizează</button></div>
        ${state.aiResult.insights.map((ins) => `
          <div class="card glass-surface" style="display:flex;flex-direction:column;gap:6px;">
            <strong style="font-size:14.5px;">${esc(ins.title)}</strong>
            <p class="muted">${esc(ins.description)}</p>
            <span class="chip" style="align-self:flex-start;min-height:28px;padding:3px 10px;background:var(--primary-soft);color:var(--primary);border:none;">${esc(ins.impactLabel || '')}</span>
          </div>`).join('')}`;
    } else {
      analysisCard = `<button type="button" class="btn-primary" id="retryAiBtn">${ICONS.sparkle}<span>Generează analiza live Gemini</span></button>`;
    }

    const presets = [
      `Economisesc 1.000 ${snap.currency}`,
      'Rămân sub bugetul lunar',
      'Reduc mâncarea în oraș',
    ];
    const goalCard = snap.monthlyGoal ? `
      <div class="card glass-surface ai-goal-card">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="ai-goal-icon">🎯</span>
          <div style="flex:1;min-width:0;">
            <strong style="font-size:14px;display:block;">Obiectivul pentru ${snap.monthLabel}</strong>
            <span style="font-size:11px;font-weight:700;color:var(--gold);">Activ în chat</span>
          </div>
          <button type="button" class="icon-btn-sm" id="editMonthlyGoalBtn" aria-label="Editează obiectiv">${ICONS.edit}</button>
          <button type="button" class="icon-btn-sm" id="clearMonthlyGoalBtn" aria-label="Șterge obiectiv">✕</button>
        </div>
        <p style="font-size:14px;font-weight:500;">„${esc(snap.monthlyGoal)}”</p>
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

    const prompts = ['Unde cheltui cel mai mult?', 'Cum economisesc 15%?', 'Evaluează bugetul meu'];
    $('tab-advisor').innerHTML = `
      <div class="ai-banner">
        <img src="./assets/ai-banner.jpg" alt="Consilier Gemini AI" />
        <div class="ai-banner-overlay">
          <span class="live-badge" style="align-self:flex-start;"><i class="live-dot"></i>Gemini Live</span>
          <div><h1 style="font-size:23px;">Consilier Gemini AI</h1><p style="font-size:12px;opacity:0.86;">Analiză live • ${snap.monthLabel}</p></div>
        </div>
      </div>
      ${analysisCard}
      ${goalCard}
      <h2 class="section-title">Conversație live</h2>
      <div class="chip-wrap">${prompts.map((p) => `<button type="button" class="chip" data-quick-prompt="${esc(p)}">✨ ${p}</button>`).join('')}</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${state.chat.length ? state.chat.map((m) => `<div class="chat-bubble ${m.isUser ? 'user' : 'bot'}">${esc(m.text)}</div>`).join('') : `<div class="card glass-surface muted">Pune o întrebare despre buget, economii sau scrie „Obiectivul meu luna asta este…”.</div>`}
      </div>
      <form id="chatForm" class="chat-input-row">
        <input class="input glass-surface" id="chatInput" placeholder="Întreabă orice sau spune obiectivul lunii…" style="border-radius:999px;" ${state.chatSending ? 'disabled' : ''} />
        <button type="submit" class="send-orb" aria-label="Trimite" ${state.chatSending ? 'disabled' : ''}>${ICONS.send}</button>
      </form>`;

    if ($('connectGeminiBtn')) $('connectGeminiBtn').onclick = openGeminiKeyModal;
    if ($('retryAiBtn')) $('retryAiBtn').onclick = runAiAnalysis;
    if ($('editMonthlyGoalBtn')) $('editMonthlyGoalBtn').onclick = () => openMonthlyGoalModal(snap);
    if ($('clearMonthlyGoalBtn')) $('clearMonthlyGoalBtn').onclick = () => saveMonthlyAiGoal(snap.monthKey, '', false, snap.monthLabel);
    if ($('askGoalPlanBtn')) $('askGoalPlanBtn').onclick = () => saveMonthlyAiGoal(snap.monthKey, snap.monthlyGoal, true, snap.monthLabel);
    document.querySelectorAll('[data-goal-preset]').forEach((b) => {
      b.onclick = () => saveMonthlyAiGoal(snap.monthKey, b.dataset.goalPreset, true, snap.monthLabel);
    });
    document.querySelectorAll('[data-quick-prompt]').forEach((b) => { b.onclick = () => sendChat(b.dataset.quickPrompt); });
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
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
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
    const detectedGoal = detectMonthlyGoalFromChat(question);
    if (detectedGoal) {
      const snapPre = computeSnapshot();
      state.monthlyAiGoals[snapPre.monthKey] = detectedGoal;
      Store.saveMonthlyAiGoals(state.monthlyAiGoals);
      toast(`Am salvat obiectivul pentru ${snapPre.monthLabel}!`);
    }
    state.chat.push({ isUser: true, text: question });
    state.chat.push({ isUser: false, text: 'Gemini scrie…' });
    state.chatSending = true;
    renderMain();
    try {
      const snap = computeSnapshot();
      const reply = await AI.ask(state.geminiKey, question, state.chat.slice(0, -2), snap, recentContextText(snap));
      state.chat[state.chat.length - 1] = { isUser: false, text: reply };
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
    $('screen-personalization').innerHTML = `
      <header class="exec-header">
        <button type="button" class="icon-circle-btn glass-surface" id="persBackBtn" aria-label="Înapoi">${ICONS.left}</button>
        <div style="flex:1;"><h1 style="font-size:21px;">Personalizare</h1><div class="exec-sub">Culori, card principal și Liquid Glass</div></div>
        <button type="button" class="icon-circle-btn glass-surface" id="persResetBtn" aria-label="Resetează">${ICONS.refresh}</button>
      </header>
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
          <div><strong style="font-size:13.5px;">Accent liber</strong><div class="muted">${esc(p.customAccentHex)}</div></div>
          <input type="color" id="customColorInput" value="${esc(p.customAccentHex)}" style="width:46px;height:38px;border:none;border-radius:10px;background:none;" />
        </label>
      </div>
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:10px;">
        <strong>Stil card principal</strong>
        <div class="swatch-grid">
          ${Object.entries(HERO_STYLES).map(([id, h]) => `<button type="button" class="swatch-card ${p.heroCardStyle === id ? 'active' : ''}" data-hero="${id}"><span class="swatch-dot" style="background:linear-gradient(135deg,${h.start},${h.mid},${h.end});"></span><span>${h.label}</span></button>`).join('')}
        </div>
      </div>
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div class="toggle-row">
          <div><strong>Efect Liquid Glass</strong><div class="muted">Reflexii translucide și fundal ambiental</div></div>
          <label class="switch"><input type="checkbox" id="glassToggle" ${p.liquidGlassEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        ${p.liquidGlassEnabled ? `<div style="display:flex;flex-direction:column;gap:6px;"><div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>Intensitate sticlă</span><strong>${label} (${pct}%)</strong></div><input type="range" class="range" id="glassSlider" min="20" max="100" value="${pct}" /></div>` : ''}
      </div>`;

    const savePrefs = (patch) => {
      state.prefs = { ...state.prefs, ...patch };
      Store.savePreferences(state.prefs);
      applyPreferences(state.prefs);
      renderPersonalization();
    };
    $('persBackBtn').onclick = () => { state.showPersonalization = false; renderMain(); };
    $('persResetBtn').onclick = () => { savePrefs({ themeMode: 'dark', accentPalette: 'emerald', heroCardStyle: 'emerald', liquidGlassEnabled: true, glassIntensity: 0.65 }); toast('Stil implicit restaurat'); };
    document.querySelectorAll('[data-theme-mode]').forEach((b) => { b.onclick = () => savePrefs({ themeMode: b.dataset.themeMode }); });
    document.querySelectorAll('[data-palette]').forEach((b) => { b.onclick = () => savePrefs({ accentPalette: b.dataset.palette }); });
    document.querySelectorAll('[data-hero]').forEach((b) => { b.onclick = () => savePrefs({ heroCardStyle: b.dataset.hero }); });
    $('customColorInput').oninput = (e) => savePrefs({ accentPalette: 'custom', customAccentHex: e.target.value });
    $('glassToggle').onchange = (e) => savePrefs({ liquidGlassEnabled: e.target.checked });
    if ($('glassSlider')) $('glassSlider').oninput = (e) => savePrefs({ glassIntensity: Number(e.target.value) / 100 });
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
          picked.forEach((d, idx) => {
            state.transactions.unshift({
              id: nowTs + idx, syncId: Store.genId(),
              title: d.title, amount: d.amount, type: d.type, category: d.category,
              note: d.note || '', timestamp: d.timestamp, isRecurring: false,
              source: d.source, wallet: d.wallet, updatedAt: nowTs,
            });
          });
          Store.saveTransactions(state.transactions);
          closeModal();
          toast(`${picked.length} tranzacții salvate`);
          renderMain();
        };
      });
    };
    draw();
  }

  function openTxModal(existing = null, defaultType = 'EXPENSE', defaultWallet = 'MAIN') {
    let type = existing ? existing.type : defaultType;
    let wallet = existing ? (existing.wallet || 'MAIN') : defaultWallet;
    let catId = existing ? existing.category : (type === 'INCOME' ? 'SALARY' : 'FOOD');
    const dateIso = new Date(existing ? existing.timestamp : Date.now()).toISOString().slice(0, 10);

    const draw = () => {
      const cats = CATEGORIES.filter((c) => c.type === type);
      if (!cats.some((c) => c.id === catId)) catId = cats[0].id;
      openModal(`
        <div class="section-header">
          <h2 class="section-title">${existing ? 'Editează tranzacția' : 'Mișcare nouă'}</h2>
          ${existing ? `<button type="button" class="icon-btn-sm" id="deleteTxBtn" style="color:var(--danger);" aria-label="Șterge">${ICONS.trash}</button>` : ''}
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
          <div class="field"><label>Sumă (${state.prefs.currency})</label><input class="input input-lg" type="number" step="0.01" inputmode="decimal" name="amount" value="${existing ? existing.amount : ''}" placeholder="0" required /></div>
          <div class="field"><label>Descriere</label><input class="input" name="title" value="${existing ? esc(existing.title) : ''}" placeholder="ex. Mega Image, Chirie, Salariu…" required /></div>
          <div class="field"><label>Categorie</label><div class="chip-wrap">${cats.map((c) => `<button type="button" class="chip ${catId === c.id ? 'active' : ''}" data-pick-cat="${c.id}">${c.emoji} ${c.label}</button>`).join('')}</div></div>
          <div class="field"><label>Data</label><input class="input" type="date" name="date" value="${dateIso}" /></div>
          <div class="field"><label>Notiță (opțional)</label><input class="input" name="note" value="${existing ? esc(existing.note || '') : ''}" /></div>
          <div class="toggle-row"><span>Tranzacție recurentă lunar</span><label class="switch"><input type="checkbox" name="recurring" ${existing?.isRecurring ? 'checked' : ''} /><span class="slider"></span></label></div>
          <button type="submit" class="btn-primary">Salvează</button>
        </form>`, (sheet) => {
        sheet.querySelectorAll('[data-tx-type]').forEach((b) => { b.onclick = () => { type = b.dataset.txType; draw(); }; });
        sheet.querySelectorAll('[data-tx-wallet]').forEach((b) => { b.onclick = () => { wallet = b.dataset.txWallet; draw(); }; });
        sheet.querySelectorAll('[data-pick-cat]').forEach((b) => {
          b.onclick = () => {
            catId = b.dataset.pickCat;
            sheet.querySelectorAll('[data-pick-cat]').forEach((x) => x.classList.toggle('active', x === b));
          };
        });
        if ($('deleteTxBtn')) {
          $('deleteTxBtn').onclick = () => {
            state.transactions = state.transactions.filter((t) => t.id !== existing.id);
            Store.saveTransactions(state.transactions);
            closeModal();
            toast('Tranzacție ștearsă');
            renderMain();
          };
        }
        $('txForm').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const amount = Number(fd.get('amount'));
          const title = String(fd.get('title') || '').trim();
          if (!(amount > 0) || !title) return;
          const dateVal = String(fd.get('date') || dateIso);
          const ts = new Date(`${dateVal}T12:00:00`).getTime() || Date.now();
          const item = {
            id: existing ? existing.id : Date.now(),
            syncId: existing?.syncId || Store.genId(),
            title, amount, type, category: catId,
            note: String(fd.get('note') || '').trim(),
            timestamp: ts,
            isRecurring: Boolean(fd.get('recurring')),
            source: existing?.source || 'MANUAL',
            wallet,
            updatedAt: Date.now(),
          };
          if (existing) state.transactions = state.transactions.map((t) => (t.id === existing.id ? item : t));
          else state.transactions.unshift(item);
          Store.saveTransactions(state.transactions);
          closeModal();
          haptic(12);
          toast(existing ? 'Tranzacție actualizată' : 'Tranzacție adăugată');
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
      <h2 class="section-title">Cheie Gemini API (local)</h2>
      <p class="muted">Cheia se salvează exclusiv în memoria acestui telefon și nu este trimisă altui server.</p>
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
      <button type="button" class="btn-outline" id="lockAppBtn">${ICONS.lock}<span>Blochează aplicația</span></button>
      <button type="button" class="btn-danger" id="clearDataBtn">Șterge toate datele locale</button>`, (sheet) => {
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
      $('lockAppBtn').onclick = () => { closeModal(); state.unlocked = false; renderAll(); };
      $('clearDataBtn').onclick = () => {
        if (confirm('Sigur ștergi toate tranzacțiile, bonurile, recurențele și obiectivele locale?')) {
          Store.clearAllData();
          state.transactions = [];
          state.budgets = {};
          state.recurringRules = [];
          state.savingsGoals = [];
          state.monthlyAiGoals = {};
          state.reminders = [];
          state.chat = [];
          closeModal();
          renderMain();
          toast('Datele locale au fost șterse');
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
          <p class="muted">Vrei să îmbini datele noi cu cele existente (fără duplicate) sau să înlocuiești complet datele locale?</p>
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
    haptic(6);
    renderMain();
  }

  function renderMain() {
    const dock = $('bottomDock');
    const inOverlay = state.showPersonalization || state.showVouchers;
    dock.classList.toggle('hidden', inOverlay);
    ['dashboard', 'transactions', 'stats', 'advisor'].forEach((t) => {
      $(`tab-${t}`).classList.toggle('active', !inOverlay && state.tab === t);
    });
    $('screen-personalization').classList.toggle('active', state.showPersonalization);
    $('screen-vouchers').classList.toggle('active', state.showVouchers);
    dock.querySelectorAll('.dock-item').forEach((b) => { b.classList.toggle('active', b.dataset.tab === state.tab); });

    const snap = computeSnapshot();
    if (state.showPersonalization) renderPersonalization();
    else if (state.showVouchers) renderVouchers(snap);
    else if (state.tab === 'dashboard') renderDashboard(snap);
    else if (state.tab === 'transactions') renderTransactions();
    else if (state.tab === 'stats') renderStats(snap);
    else if (state.tab === 'advisor') renderAdvisor(snap);

    document.querySelectorAll('[data-shift-month]').forEach((b) => { b.onclick = () => shiftMonth(Number(b.dataset.shiftMonth)); });
    document.querySelectorAll('[data-add-type]').forEach((b) => { b.onclick = () => openTxModal(null, b.dataset.addType, 'MAIN'); });
    document.querySelectorAll('[data-go-stats]').forEach((b) => { b.onclick = () => switchTab('stats'); });
    document.querySelectorAll('[data-go-advisor]').forEach((b) => { b.onclick = () => switchTab('advisor'); });
    document.querySelectorAll('[data-edit-tx]').forEach((b) => {
      b.onclick = () => {
        const tx = state.transactions.find((t) => String(t.id) === b.dataset.editTx);
        if (tx) openTxModal(tx);
      };
    });
  }

  function renderAll() {
    applyPreferences(state.prefs);
    renderAuth();
    if (state.unlocked) renderMain();
  }

  function setupInstallBanner() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone || localStorage.getItem('sm_hide_install') === '1') return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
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
    $('installCloseBtn').onclick = () => { localStorage.setItem('sm_hide_install', '1'); $('installBanner').classList.add('hidden'); };
  }

  async function init() {
    hydrateDockIcons();
    applyPreferences(state.prefs);
    setupFilePickers();
    state.bioSupported = await Store.isBiometricSupported();
    state.aiStatus = state.geminiKey ? 'idle' : 'missing_key';

    $('bottomDock').querySelectorAll('.dock-item').forEach((b) => { b.onclick = () => switchTab(b.dataset.tab); });
    $('dockAddBtn').onclick = () => { haptic(10); openQuickAddSheet(); };
    $('modalBackdrop').onclick = (e) => { if (e.target === $('modalBackdrop')) closeModal(); };

    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'advisor') state.tab = 'advisor';

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    setupInstallBanner();
    renderAll();

    if (state.unlocked) {
      const action = params.get('action');
      if (action === 'quick-add') openQuickAddSheet();
      else if (action === 'vouchers') { state.showVouchers = true; renderMain(); }
      else if (action === 'add-expense') openTxModal(null, 'EXPENSE', 'MAIN');
      else if (action === 'add-income') openTxModal(null, 'INCOME', 'MAIN');
    }
  }

  init();
})();
