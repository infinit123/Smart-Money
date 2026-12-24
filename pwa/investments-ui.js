/* Modular UI Controller for Smart Money Investments Planner & Multi-Horizon AI Strategist */
window.SmartInvestmentsUI = (() => {
  const { ICONS, esc, formatAmount } = window.SmartTheme;
  const Inv = window.SmartInvestments;
  const Charts = window.SmartCharts;
  const Analytics = window.SmartAnalytics;
  const AI = window.SmartAI;
  const Store = window.SmartStorage;
  const $ = (id) => document.getElementById(id);

  function riskDots(level = 1) {
    const safe = Math.max(1, Math.min(5, Math.round(Number(level) || 1)));
    return `<span class="risk-dots" aria-label="Risc ${safe} din 5">${Array.from({ length: 5 }, (_, i) => `<i class="${i < safe ? 'on' : ''}"></i>`).join('')}</span>`;
  }

  function renderBucketCard(b, currency) {
    const isShort = b.horizonType === 'SHORT';
    return `
      <div class="invest-bucket-card">
        <div class="invest-bucket-head">
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
              <span class="horizon-badge ${isShort ? 'short' : 'long'}">${isShort ? 'Termen scurt' : 'Termen lung'}</span>
              <span class="muted" style="font-size:11px;">${esc(b.category)}</span>
            </div>
            <strong style="font-size:14px;display:block;line-height:1.3;">${esc(b.name)}</strong>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <strong class="tabular-nums" style="font-family:var(--font-display);font-size:16px;color:${b.color};">${b.globalPct}%</strong>
            <div class="muted tabular-nums" style="font-size:11px;">${formatAmount(b.monthlyAmount, currency)}/lună</div>
          </div>
        </div>
        <div class="progress-track" style="height:5px;"><div class="progress-fill" style="width:${Math.min(100, b.globalPct)}%;background:${b.color};"></div></div>
        <p class="muted" style="font-size:12px;line-height:1.4;">${esc(b.reason)}</p>
        <div class="invest-bucket-meta">
          <span>Randament: <strong style="color:var(--text);">${esc(b.returnRange)}</strong></span>
          <span>•</span>
          <span>Lichiditate: <strong style="color:var(--text);">${esc(b.liquidity)}</strong></span>
          <span>•</span>
          <span>Risc ${riskDots(b.risk)}</span>
        </div>
        <div class="muted" style="font-size:11px;padding-top:4px;border-top:1px solid var(--border);">ℹ️ ${esc(b.taxNote)}</div>
      </div>`;
  }

  function renderProfileModal(ctx) {
    const { state, openModal, closeModal, rerender, toast, playFxSound } = ctx;
    const p = { ...state.investmentProfile };
    const health = Inv.computeFinancialHealth(ctx.activeTransactions(), state.savingsGoals, state.prefs, p);
    const cur = state.prefs.currency;

    const draw = () => {
      openModal(`
        <h2 class="section-title">Profil &amp; Strategie Investiții</h2>
        <p class="muted">Personalizează toleranța la risc, rezerva de siguranță și contribuția lunară. Se salvează în Firebase.</p>
        <form id="investProfileForm" style="display:flex;flex-direction:column;gap:12px;">
          <div class="field">
            <label>Profil de risc</label>
            <div class="chip-wrap">
              ${Object.values(Inv.RISK_PROFILES).map((r) => `<button type="button" class="chip ${p.riskProfile === r.id ? 'active' : ''}" data-ip-risk="${r.id}">${esc(r.label)}</button>`).join('')}
            </div>
            <span class="muted" style="font-size:11.5px;">${esc((Inv.RISK_PROFILES[p.riskProfile] || Inv.RISK_PROFILES.BALANCED).desc)}</span>
          </div>
          <div class="field">
            <label>Orizont principal</label>
            <div class="chip-wrap">
              ${Object.values(Inv.HORIZONS).map((h) => `<button type="button" class="chip ${p.horizon === h.id ? 'active' : ''}" data-ip-horizon="${h.id}">${esc(h.label)}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>Obiectiv financiar principal</label>
            <div class="chip-wrap">
              ${Object.values(Inv.GOAL_TYPES).map((g) => `<button type="button" class="chip ${p.goalType === g.id ? 'active' : ''}" data-ip-goal="${g.id}">${esc(g.label)}</button>`).join('')}
            </div>
          </div>
          <div class="grid-2-tight">
            <div class="field"><label>Capital inițial (${cur})</label><input class="input" type="number" min="0" step="50" name="initialCapital" value="${p.initialCapital || 0}" /></div>
            <div class="field"><label>Inflație estimată (%)</label><input class="input" type="number" min="0" max="30" step="0.1" name="annualInflationPct" value="${p.annualInflationPct ?? 4.5}" /></div>
          </div>
          <div class="grid-2-tight">
            <div class="field"><label>Fond urgență actual (${cur})</label><input class="input" type="number" min="0" step="50" name="currentEmergencyFund" value="${p.currentEmergencyFund || 0}" placeholder="${Math.round(health.goalsTotalSaved)}" /></div>
            <div class="field"><label>Țintă siguranță (luni)</label><input class="input" type="number" min="1" max="24" name="emergencyMonthsTarget" value="${p.emergencyMonthsTarget || 6}" /></div>
          </div>
          <label class="toggle-row" style="cursor:pointer;">
            <div>
              <strong style="font-size:13px;">Calculează automat contribuția lunară</strong>
              <div class="muted" style="font-size:11px;">Bazat pe surplusul real (${formatAmount(health.recommendedMonthly, cur)}/lună)</div>
            </div>
            <span class="switch"><input type="checkbox" id="ipAutoContrib" ${p.useAutoContribution !== false ? 'checked' : ''} /><span class="slider"></span></span>
          </label>
          <div class="field ${p.useAutoContribution !== false ? 'hidden' : ''}" id="ipManualContribWrap">
            <label>Contribuție lunară manuală (${cur})</label>
            <input class="input" type="number" min="0" step="50" name="monthlyContribution" value="${p.monthlyContribution || health.recommendedMonthly || 0}" />
          </div>
          <label class="toggle-row" style="cursor:pointer;">
            <div>
              <strong style="font-size:13px;">Include pilon termen scurt (0–2 ani)</strong>
              <div class="muted" style="font-size:11px;">Titluri de stat, depozite și lichiditate</div>
            </div>
            <span class="switch"><input type="checkbox" id="ipIncludeShort" ${p.includeShortTerm !== false ? 'checked' : ''} /><span class="slider"></span></span>
          </label>
          <div class="field">
            <label>Obiectiv personal pentru AI (opțional)</label>
            <textarea class="input" name="customObjective" rows="2" maxlength="300" placeholder="Ex: Vreau un avans pentru apartament în 4 ani și un portofoliu stabil pe 15 ani">${esc(p.customObjective || '')}</textarea>
          </div>
          <button type="submit" class="btn-primary">Salvează strategia</button>
        </form>`, (sheet) => {
        sheet.querySelectorAll('[data-ip-risk]').forEach((b) => { b.onclick = () => { p.riskProfile = b.dataset.ipRisk; playFxSound('tap'); draw(); }; });
        sheet.querySelectorAll('[data-ip-horizon]').forEach((b) => { b.onclick = () => { p.horizon = b.dataset.ipHorizon; playFxSound('tap'); draw(); }; });
        sheet.querySelectorAll('[data-ip-goal]').forEach((b) => { b.onclick = () => { p.goalType = b.dataset.ipGoal; playFxSound('tap'); draw(); }; });
        $('ipAutoContrib').onchange = (e) => {
          p.useAutoContribution = e.target.checked;
          $('ipManualContribWrap').classList.toggle('hidden', p.useAutoContribution);
        };
        $('ipIncludeShort').onchange = (e) => { p.includeShortTerm = e.target.checked; };
        $('investProfileForm').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          state.investmentProfile = {
            ...p,
            initialCapital: Math.max(0, Number(fd.get('initialCapital')) || 0),
            annualInflationPct: Math.max(0, Math.min(30, Number(fd.get('annualInflationPct')) || 4.5)),
            currentEmergencyFund: Math.max(0, Number(fd.get('currentEmergencyFund')) || 0),
            emergencyMonthsTarget: Math.max(1, Math.min(24, Math.round(Number(fd.get('emergencyMonthsTarget')) || 6))),
            monthlyContribution: Math.max(0, Number(fd.get('monthlyContribution')) || 0),
            customObjective: String(fd.get('customObjective') || '').trim().slice(0, 300),
          };
          Store.saveInvestmentProfile(state.investmentProfile);
          closeModal();
          playFxSound('goal');
          toast('Strategia de investiții a fost salvată!');
          rerender();
        };
      });
    };
    draw();
  }

  function render(ctx) {
    const container = document.getElementById('screen-investments');
    if (!container) return;
    const { state, activeTransactions, toast, playFxSound, haptic, openGeminiKeyModal } = ctx;
    const cur = state.prefs.currency;
    const profile = state.investmentProfile || {};
    const health = Inv.computeFinancialHealth(activeTransactions(), state.savingsGoals, state.prefs, profile);
    const allocation = Inv.buildHorizonAllocation(profile, health);
    const years = Number(profile.projectionYears) || 15;
    const sim = Inv.simulateCompoundGrowth(profile.initialCapital || 0, allocation.monthlyTotal, allocation.blendedExpected, years, profile.annualInflationPct ?? 4.5);
    const checklist = Inv.buildActionPlanChecklist(profile, health, allocation, cur);
    const doneCount = checklist.filter((s) => s.done).length;
    const subTab = state.investSubTab || 'summary';
    const selYear = state.investProjYear !== null && state.investProjYear <= years ? state.investProjYear : years;
    const selPoint = sim.points[selYear] || sim.final;

    const saveProfile = (patch) => {
      state.investmentProfile = { ...state.investmentProfile, ...patch };
      Store.saveInvestmentProfile(state.investmentProfile);
    };

    let tabBody = '';
    if (subTab === 'summary') {
      tabBody = `
        <div class="card glass-surface invest-plan-section">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:15px;">Capacitate lunară de investiție</strong>
            <span class="horizon-badge ${profile.useAutoContribution === false ? 'non-trading' : 'long'}">${profile.useAutoContribution !== false ? 'Calculat automat' : 'Manual'}</span>
          </div>
          <p class="muted" style="font-size:12px;">Bazat pe media ultimelor ${health.monthsAnalyzed} ${health.monthsAnalyzed === 1 ? 'lună' : 'luni'} din contul principal (venit ${formatAmount(health.avgMonthlyIncome, cur)}, cheltuieli ${formatAmount(health.avgMonthlyExpense, cur)}).</p>
          <div class="tier-selector">
            <button type="button" class="tier-card ${profile.useAutoContribution === false && Number(profile.monthlyContribution) === health.prudentMonthly ? 'active' : ''}" data-pick-tier="${health.prudentMonthly}">
              <span class="muted">Prudent</span>
              <strong class="tabular-nums">${formatAmount(health.prudentMonthly, cur)}</strong>
            </button>
            <button type="button" class="tier-card ${profile.useAutoContribution !== false || Number(profile.monthlyContribution) === health.recommendedMonthly ? 'active' : ''}" data-pick-tier="${health.recommendedMonthly}">
              <span style="color:var(--primary);font-weight:700;">Recomandat</span>
              <strong class="tabular-nums">${formatAmount(health.recommendedMonthly, cur)}</strong>
            </button>
            <button type="button" class="tier-card ${profile.useAutoContribution === false && Number(profile.monthlyContribution) === health.ambitiousMonthly ? 'active' : ''}" data-pick-tier="${health.ambitiousMonthly}">
              <span class="muted">Ambițios</span>
              <strong class="tabular-nums">${formatAmount(health.ambitiousMonthly, cur)}</strong>
            </button>
          </div>
          <div class="kpi-grid-2">
            <div class="kpi-tile">
              <span class="kpi-label">Fond urgență</span>
              <strong class="kpi-val tabular-nums">${health.emergencyMonthsCovered.toFixed(1)} / ${health.targetMonths} luni</strong>
              <div class="progress-track" style="height:5px;"><div class="progress-fill ${health.emergencyPct >= 100 ? '' : 'warn'}" style="width:${health.emergencyPct}%;"></div></div>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label">Rată economisire</span>
              <strong class="kpi-val tabular-nums" style="color:${health.savingsRatePct >= 15 ? 'var(--income)' : 'var(--gold)'};">${health.savingsRatePct}%</strong>
              <span class="muted" style="font-size:10.5px;">Surplus: ${formatAmount(Math.max(0, health.monthlySurplus), cur)}</span>
            </div>
          </div>
        </div>

        <div class="card glass-surface invest-plan-section">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:15px;">Structura recomandată</strong>
            <span class="muted tabular-nums" style="font-size:12px;">${allocation.shortPct}% scurt · ${allocation.longPct}% lung</span>
          </div>
          ${Charts.allocationBar(allocation.allBuckets)}
          <div class="grid-2-tight">
            <div class="kpi-tile">
              <span class="kpi-label" style="color:#5BB8E0;">● Termen scurt (0–2 ani)</span>
              <strong class="kpi-val tabular-nums">${formatAmount(allocation.monthlyShort, cur)}/l</strong>
              <span class="muted" style="font-size:10.5px;">Titluri de stat, lichiditate</span>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label" style="color:#4AD9A8;">● Termen lung (3–20 ani)</span>
              <strong class="kpi-val tabular-nums">${formatAmount(allocation.monthlyLong, cur)}/l</strong>
              <span class="muted" style="font-size:10.5px;">ETF indici, obligațiuni, REIT</span>
            </div>
          </div>
        </div>

        <div class="section-header">
          <h2 class="section-title">Plan de execuție (${doneCount}/${checklist.length})</h2>
          <button type="button" class="btn-pill-outline" id="exportInvestCsvBtn">${ICONS.download}<span>CSV</span></button>
        </div>
        <div class="invest-plan-section">
          ${checklist.map((step) => `
            <button type="button" class="roadmap-step ${step.done ? 'done' : ''}" data-toggle-step="${step.id}">
              <span class="roadmap-check">${step.done ? ICONS.check : ''}</span>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
                  <span class="horizon-badge non-trading" style="font-size:10px;padding:2px 7px;">${esc(step.phase)}</span>
                </div>
                <strong style="font-size:13.5px;display:block;">${esc(step.title)}</strong>
                <p class="muted" style="font-size:12px;margin-top:3px;line-height:1.4;">${esc(step.detail)}</p>
              </div>
            </button>`).join('')}
        </div>`;
    } else if (subTab === 'horizons') {
      tabBody = `
        <div class="card card-tight glass-surface">
          ${Charts.allocationBar(allocation.allBuckets)}
          <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:12px;">
            <span>Profil: <strong>${esc(allocation.risk.label)}</strong></span>
            <span>Randament moderat estimat: <strong class="tabular-nums" style="color:var(--primary);">~${allocation.blendedExpected.moderate}%/an*</strong></span>
          </div>
        </div>

        ${allocation.shortBuckets.length ? `
          <div class="section-header">
            <h2 class="section-title">🛡️ Termen scurt (0–2 ani)</h2>
            <strong class="tabular-nums" style="color:#5BB8E0;font-size:13px;">${formatAmount(allocation.monthlyShort, cur)}/l</strong>
          </div>
          <div class="invest-plan-section">${allocation.shortBuckets.map((b) => renderBucketCard(b, cur)).join('')}</div>` : ''}

        ${allocation.longBuckets.length ? `
          <div class="section-header">
            <h2 class="section-title">📈 Termen lung (3–20+ ani)</h2>
            <strong class="tabular-nums" style="color:#4AD9A8;font-size:13px;">${formatAmount(allocation.monthlyLong, cur)}/l</strong>
          </div>
          <div class="invest-plan-section">${allocation.longBuckets.map((b) => renderBucketCard(b, cur)).join('')}</div>` : ''}

        <div class="section-header">
          <h2 class="section-title">💡 Dincolo de trading (Active reale)</h2>
        </div>
        <div class="invest-plan-section">
          ${allocation.nonTradingMoves.map((m) => `
            <div class="invest-bucket-card" style="border-color:rgba(234,194,110,0.32);">
              <div class="invest-bucket-head">
                <div style="flex:1;min-width:0;">
                  <span class="horizon-badge non-trading" style="margin-bottom:4px;">${esc(m.roiType)}</span>
                  <strong style="font-size:14px;display:block;">${esc(m.title)}</strong>
                </div>
                <strong class="tabular-nums" style="color:var(--gold);font-size:12.5px;text-align:right;">${esc(m.impactLabel)}</strong>
              </div>
              <p class="muted" style="font-size:12px;line-height:1.4;">${esc(m.detail)}</p>
            </div>`).join('')}
        </div>
        <p class="muted" style="font-size:11px;text-align:center;">*Intervalele istorice sunt orientative și nu garantează performanța viitoare.</p>`;
    } else if (subTab === 'simulator') {
      tabBody = `
        <div class="card glass-surface invest-plan-section">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:15px;">Simulator dobândă compusă</strong>
            <span class="muted tabular-nums" style="font-size:11.5px;">Inflație: ${sim.inflationPct}%/an</span>
          </div>
          <div class="year-pills-row">
            ${[5, 10, 15, 20].map((y) => `<button type="button" class="year-pill-btn ${years === y ? 'active' : ''}" data-proj-years="${y}">${y} ani</button>`).join('')}
          </div>
          ${Charts.projectionLines(sim.points, selYear)}
          <div class="chart-tooltip-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>Anul ${selPoint.year} (${new Date().getFullYear() + selPoint.year})</strong>
              <span class="horizon-badge long tabular-nums">Profit compus: +${formatAmount(selPoint.profitModerate, cur)}</span>
            </div>
            <div class="grid-2-tight" style="font-size:12px;">
              <div><div class="muted">Moderat (nominal)</div><strong class="tabular-nums" style="color:var(--primary);font-size:15px;">${formatAmount(selPoint.moderate, cur)}</strong></div>
              <div><div class="muted">Putere reală (după inflație)</div><strong class="tabular-nums" style="font-size:15px;">${formatAmount(selPoint.realModerate, cur)}</strong></div>
              <div><div class="muted">Total depus din buzunar</div><strong class="tabular-nums">${formatAmount(selPoint.contributed, cur)}</strong></div>
              <div><div class="muted">Venit pasiv estimat (4%/an)</div><strong class="tabular-nums" style="color:var(--gold);">${formatAmount(selPoint.passiveMonthly4Pct, cur)}/l</strong></div>
            </div>
          </div>
          <div class="kpi-grid-2">
            <div class="kpi-tile">
              <span class="kpi-label">Prudent (${sim.rates.prudent}%)</span>
              <strong class="kpi-val tabular-nums" style="color:#5BB8E0;">${formatAmount(sim.final.prudent, cur)}</strong>
            </div>
            <div class="kpi-tile">
              <span class="kpi-label">Dinamic (${sim.rates.dynamic}%)</span>
              <strong class="kpi-val tabular-nums" style="color:var(--gold);">${formatAmount(sim.final.dynamic, cur)}</strong>
            </div>
          </div>
          ${sim.breakEvenYear ? `<div class="muted" style="font-size:12px;text-align:center;">⚡ Punctul de inflexiune (dobânda depășește depunerile): <strong>Anul ${sim.breakEvenYear}</strong></div>` : ''}
          <button type="button" class="btn-outline" id="exportSimCsvBtn">${ICONS.download}<span>Exportă tabelul an-cu-an (CSV)</span></button>
        </div>
        <div class="card card-tight glass-surface">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;">
            <span class="muted">Modifică capital inițial / inflație / contribuție</span>
            <button type="button" class="btn-pill-outline primary" id="editSimParamsBtn">Configurează</button>
          </div>
        </div>`;
    } else {
      // Strategist AI Sub-Tab
      const aiPlan = state.investPlan;
      let planHtml = '';
      if (!state.geminiKey) {
        planHtml = `
          <div class="card glass-surface invest-plan-section">
            <strong>Conectează cheia Gemini API</strong>
            <p class="muted">Pentru analize personalizate pe venit, cheltuieli și planuri explicite generate de AI, adaugă cheia Gemini în contul tău Firebase.</p>
            <button type="button" class="btn-primary" id="investConnectKeyBtn">Configurează cheia Gemini</button>
          </div>`;
      } else if (state.investAiStatus === 'loading') {
        planHtml = `<div class="card glass-surface" style="display:flex;align-items:center;gap:12px;"><div class="spinner"></div><div><strong>Strategistul AI analizează portofoliul…</strong><div class="muted">Evaluăm cashflow-ul, riscul, termen scurt, lung și opțiunile non-trading.</div></div></div>`;
      } else if (state.investAiStatus === 'error') {
        planHtml = `<div class="card glass-surface invest-plan-section" style="border-color:var(--danger);"><strong style="color:var(--danger);">Nu am putut genera planul</strong><p class="muted">${esc(state.investAiError)}</p><button type="button" class="btn-primary" id="genInvestPlanBtn">Reîncearcă</button></div>`;
      } else if (aiPlan) {
        const ts = aiPlan.generatedAt ? new Date(aiPlan.generatedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' }) : '';
        planHtml = `
          <div class="card glass-surface invest-plan-section" style="border-color:rgba(234,194,110,0.4);">
            <div style="display:flex;align-items:center;gap:12px;">
              ${Charts.healthGauge(aiPlan.readinessScore, 64)}
              <div style="flex:1;min-width:0;">
                <div style="font-size:11px;font-weight:700;color:var(--gold);">PLAN AI PERSONALIZAT ${ts ? `• ${ts}` : ''}</div>
                <strong style="font-size:15px;">Recomandat: ${formatAmount(aiPlan.recommendedMonthlyInvestment, cur)}/lună</strong>
                <div class="muted" style="font-size:11.5px;">${aiPlan.splitShortLong?.shortPct ?? allocation.shortPct}% scurt / ${aiPlan.splitShortLong?.longPct ?? allocation.longPct}% lung</div>
              </div>
            </div>
            <p style="font-size:13px;line-height:1.48;">${esc(aiPlan.executiveSummary)}</p>
            ${aiPlan.splitShortLong?.rationale ? `<p class="muted" style="font-size:12px;line-height:1.4;">${esc(aiPlan.splitShortLong.rationale)}</p>` : ''}
            <button type="button" class="btn-outline" id="genInvestPlanBtn" style="min-height:40px;">${ICONS.refresh}<span>Regenerează planul</span></button>
          </div>
          ${aiPlan.shortTermOpportunities.length ? `
            <h3 class="section-title" style="font-size:15px;">🛡️ Recomandări termen scurt</h3>
            ${aiPlan.shortTermOpportunities.map((o) => `
              <div class="invest-bucket-card">
                <div class="invest-bucket-head">
                  <div style="flex:1;min-width:0;"><span class="horizon-badge short" style="margin-bottom:3px;">${esc(o.category || 'Termen scurt')}</span><strong style="font-size:14px;display:block;">${esc(o.instrument)}</strong></div>
                  <strong class="tabular-nums" style="color:#5BB8E0;">${o.allocationPct}%</strong>
                </div>
                <div class="invest-bucket-meta"><span>${formatAmount(o.suggestedMonthly, cur)}/lună</span><span>•</span><span>${esc(o.expectedReturnRange)}</span><span>•</span><span>Risc: ${esc(o.riskLevel)}</span></div>
                <p class="muted" style="font-size:12px;line-height:1.4;">${esc(o.whyItFits)}</p>
                ${o.firstStep ? `<div style="font-size:11.5px;color:var(--primary);font-weight:600;">Pas 1: ${esc(o.firstStep)}</div>` : ''}
              </div>`).join('')}` : ''}
          ${aiPlan.longTermOpportunities.length ? `
            <h3 class="section-title" style="font-size:15px;">📈 Recomandări termen lung</h3>
            ${aiPlan.longTermOpportunities.map((o) => `
              <div class="invest-bucket-card">
                <div class="invest-bucket-head">
                  <div style="flex:1;min-width:0;"><span class="horizon-badge long" style="margin-bottom:3px;">${esc(o.horizon || 'Termen lung')}</span><strong style="font-size:14px;display:block;">${esc(o.instrument)}</strong></div>
                  <strong class="tabular-nums" style="color:#4AD9A8;">${o.allocationPct}%</strong>
                </div>
                <div class="invest-bucket-meta"><span>${formatAmount(o.suggestedMonthly, cur)}/lună</span><span>•</span><span>${esc(o.expectedReturnRange)}</span><span>•</span><span>Risc: ${esc(o.riskLevel)}</span></div>
                <p class="muted" style="font-size:12px;line-height:1.4;">${esc(o.whyItFits)}</p>
                ${o.firstStep ? `<div style="font-size:11.5px;color:var(--primary);font-weight:600;">Pas 1: ${esc(o.firstStep)}</div>` : ''}
              </div>`).join('')}` : ''}
          ${aiPlan.beyondTradingIdeas.length ? `
            <h3 class="section-title" style="font-size:15px;">💡 Strategii dincolo de trading</h3>
            ${aiPlan.beyondTradingIdeas.map((b) => `
              <div class="invest-bucket-card" style="border-color:rgba(234,194,110,0.32);">
                <div class="invest-bucket-head"><strong style="font-size:14px;">${esc(b.title)}</strong><span class="horizon-badge non-trading">${esc(b.impact)}</span></div>
                <p class="muted" style="font-size:12px;line-height:1.4;">${esc(b.detail)}</p>
              </div>`).join('')}` : ''}
          ${aiPlan.riskWarnings.length ? `
            <h3 class="section-title" style="font-size:15px;">⚠️ Riscuri &amp; Atenționări</h3>
            <div class="invest-plan-section">${aiPlan.riskWarnings.map((w) => `<div class="invest-warning-item">${esc(w)}</div>`).join('')}</div>` : ''}
          ${aiPlan.monthlyExecutionChecklist.length ? `
            <h3 class="section-title" style="font-size:15px;">🗓️ Calendar de execuție AI</h3>
            <div class="card card-tight glass-surface" style="display:flex;flex-direction:column;gap:8px;">
              ${aiPlan.monthlyExecutionChecklist.map((c) => `<div style="font-size:12.5px;"><strong style="color:var(--primary);">${esc(c.phase)}:</strong> ${esc(c.action)}</div>`).join('')}
            </div>` : ''}`;
      } else {
        planHtml = `
          <div class="card glass-surface invest-plan-section" style="border-color:rgba(234,194,110,0.35);">
            <strong style="font-size:15px;">Generează planul tău complet cu Gemini AI</strong>
            <p class="muted" style="font-size:12.5px;">AI-ul analizează veniturile, cheltuielile, rezerva de urgență și obiectivul tău pentru a crea recomandări explicite pe termen scurt, lung și non-trading.</p>
            <button type="button" class="btn-primary" id="genInvestPlanBtn">${ICONS.sparkle}<span>Generează strategia AI</span></button>
          </div>`;
      }

      const quickQs = [
        'Cum împart 1.000 RON între scurt și lung?',
        'Titluri de stat sau ETF-uri pentru mine?',
        'Cum îmi cresc venitul în afara bursei?',
      ];
      tabBody = `
        ${planHtml}
        <div class="section-header"><h2 class="section-title">Întreabă Strategistul</h2></div>
        <div class="chip-wrap">${quickQs.map((q) => `<button type="button" class="chip" data-invest-q="${esc(q)}">✨ ${esc(q)}</button>`).join('')}</div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${(state.investChat || []).map((m) => `
            <div class="chat-msg-wrap ${m.isUser ? 'user' : ''}">
              <div class="chat-bubble ${m.isUser ? 'user' : 'bot'}">${esc(m.text)}</div>
            </div>`).join('')}
        </div>
        <form id="investChatForm" class="chat-input-row">
          <input class="input glass-surface" id="investChatInput" placeholder="Întreabă despre alocare, risc, taxe…" style="border-radius:999px;" ${state.investChatSending ? 'disabled' : ''} />
          <button type="submit" class="send-orb" aria-label="Trimite" ${state.investChatSending ? 'disabled' : ''}>${ICONS.send}</button>
        </form>`;
    }

    container.innerHTML = `
      <header class="exec-header">
        <button type="button" class="icon-circle-btn glass-surface" id="investBackBtn" aria-label="Înapoi">${ICONS.left}</button>
        <div style="flex:1;min-width:0;">
          <h1 style="font-size:21px;">Strategist Investiții</h1>
          <div class="exec-sub">${esc(allocation.risk.label)} • ${esc(allocation.goal.label)}</div>
        </div>
        <button type="button" class="icon-circle-btn glass-surface accent" id="investConfigBtn" aria-label="Configurează profilul">${ICONS.sliders}</button>
      </header>

      <section class="invest-hero fx-card-in">
        <div class="invest-hero-top">
          <div style="min-width:0;">
            <span style="font-size:12px;opacity:0.84;">Buget lunar analizat pentru plan</span>
            <div class="invest-hero-amount tabular-nums">${formatAmount(allocation.monthlyTotal, cur)}</div>
            <div style="font-size:11.5px;opacity:0.82;margin-top:6px;">${esc(health.readinessLabel)}</div>
          </div>
          ${Charts.healthGauge(health.readinessScore, 68)}
        </div>
      </section>

      <div class="invest-disclaimer">
        <span>ℹ️</span>
        <span><strong>Scop strict educațional:</strong> Recomandările nu reprezintă consultanță financiară autorizată, iar randamentele estimate nu sunt garantate.</span>
      </div>

      <div class="invest-tabs" role="tablist">
        <button type="button" class="invest-tab-btn ${subTab === 'summary' ? 'active' : ''}" data-inv-tab="summary">Plan</button>
        <button type="button" class="invest-tab-btn ${subTab === 'horizons' ? 'active' : ''}" data-inv-tab="horizons">Scurt/Lung</button>
        <button type="button" class="invest-tab-btn ${subTab === 'simulator' ? 'active' : ''}" data-inv-tab="simulator">Simulator</button>
        <button type="button" class="invest-tab-btn ${subTab === 'ai' ? 'active' : ''}" data-inv-tab="ai">AI Strateg</button>
      </div>

      ${tabBody}`;

    document.getElementById('investBackBtn').onclick = () => { playFxSound('tap'); state.showInvestments = false; ctx.renderMain(); };
    document.getElementById('investConfigBtn').onclick = () => { playFxSound('tap'); renderProfileModal(ctx); };
    container.querySelectorAll('[data-inv-tab]').forEach((b) => {
      b.onclick = () => {
        state.investSubTab = b.dataset.invTab;
        playFxSound('switch');
        render(ctx);
      };
    });

    container.querySelectorAll('[data-pick-tier]').forEach((b) => {
      b.onclick = () => {
        const amt = Number(b.dataset.pickTier) || 0;
        const isRec = amt === health.recommendedMonthly;
        saveProfile({ useAutoContribution: isRec, monthlyContribution: amt });
        haptic(8);
        playFxSound('tap');
        render(ctx);
      };
    });

    container.querySelectorAll('[data-toggle-step]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.toggleStep;
        const curSet = new Set(String(state.investmentProfile.completedStepsCsv || '').split(',').map((s) => s.trim()).filter(Boolean));
        if (curSet.has(id)) curSet.delete(id);
        else curSet.add(id);
        saveProfile({ completedStepsCsv: Array.from(curSet).join(',') });
        haptic(10);
        playFxSound('goal');
        render(ctx);
      };
    });

    const handleExportCsv = async () => {
      const csv = Inv.buildInvestmentCsv(allocation, sim, cur);
      const res = await Analytics.downloadOrShareCsv(csv, `smart-money-plan-investitii-${new Date().toISOString().slice(0, 10)}.csv`);
      if (res !== 'cancelled') toast('Planul CSV a fost exportat');
    };
    if (document.getElementById('exportInvestCsvBtn')) document.getElementById('exportInvestCsvBtn').onclick = handleExportCsv;
    if (document.getElementById('exportSimCsvBtn')) document.getElementById('exportSimCsvBtn').onclick = handleExportCsv;

    container.querySelectorAll('[data-proj-years]').forEach((b) => {
      b.onclick = () => {
        const y = Number(b.dataset.projYears) || 15;
        state.investProjYear = y;
        saveProfile({ projectionYears: y });
        playFxSound('switch');
        render(ctx);
      };
    });

    container.querySelectorAll('[data-proj-year]').forEach((el) => {
      el.onclick = () => {
        state.investProjYear = Number(el.getAttribute('data-proj-year'));
        playFxSound('tap');
        render(ctx);
      };
    });

    if (document.getElementById('editSimParamsBtn')) {
      document.getElementById('editSimParamsBtn').onclick = () => renderProfileModal(ctx);
    }

    if (document.getElementById('investConnectKeyBtn')) {
      document.getElementById('investConnectKeyBtn').onclick = openGeminiKeyModal;
    }

    if (document.getElementById('genInvestPlanBtn')) {
      document.getElementById('genInvestPlanBtn').onclick = async () => {
        if (!state.geminiKey) { openGeminiKeyModal(); return; }
        state.investAiStatus = 'loading';
        state.investAiError = '';
        render(ctx);
        try {
          const plan = await AI.generateInvestmentPlan(state.geminiKey, health, profile, allocation, cur, profile.customObjective || '');
          state.investPlan = plan;
          state.investAiStatus = 'success';
          haptic(14);
          playFxSound('goal');
        } catch (err) {
          state.investAiStatus = 'error';
          state.investAiError = err.message || 'Eroare la generarea strategiei AI.';
        }
        render(ctx);
      };
    }

    const sendInvestQuestion = async (question) => {
      if (!state.geminiKey) { openGeminiKeyModal(); return; }
      if (state.investChatSending) return;
      state.investChat = state.investChat || [];
      state.investChat.push({ isUser: true, text: question });
      state.investChat.push({ isUser: false, text: 'Strategistul analizează…' });
      state.investChatSending = true;
      render(ctx);
      try {
        const reply = await AI.askInvestmentAdvisor(state.geminiKey, question, state.investChat.slice(0, -2), health, profile, allocation, cur);
        state.investChat[state.investChat.length - 1] = { isUser: false, text: reply };
      } catch (err) {
        state.investChat[state.investChat.length - 1] = { isUser: false, text: err.message || 'Eroare la comunicarea cu Gemini.' };
      }
      state.investChatSending = false;
      render(ctx);
    };

    container.querySelectorAll('[data-invest-q]').forEach((b) => {
      b.onclick = () => sendInvestQuestion(b.dataset.investQ);
    });
    const chatForm = document.getElementById('investChatForm');
    if (chatForm) {
      chatForm.onsubmit = (e) => {
        e.preventDefault();
        const val = document.getElementById('investChatInput').value.trim();
        if (val) { document.getElementById('investChatInput').value = ''; sendInvestQuestion(val); }
      };
    }
  }

  return { render, renderProfileModal };
})();
