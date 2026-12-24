/* Professional Financial Health, Multi-Horizon Investment Planner & Non-Trading Capital Engine */
window.SmartInvestments = (() => {
  const ESSENTIAL_CATS = new Set(['HOUSING', 'FOOD', 'TRANSPORT', 'HEALTH']);
  const DISCRETIONARY_CATS = new Set(['ENTERTAINMENT', 'SHOPPING', 'EDUCATION', 'OTHER_EXPENSE']);

  const RISK_PROFILES = {
    CONSERVATIVE: {
      id: 'CONSERVATIVE',
      label: 'Conservator',
      score: 1,
      desc: 'Protecția capitalului și lichiditate ridicată',
      shortShare: 0.65,
      longShare: 0.35,
      rates: { prudent: 4.0, moderate: 5.5, dynamic: 7.0 },
    },
    BALANCED: {
      id: 'BALANCED',
      label: 'Echilibrat',
      score: 2,
      desc: 'Mix optim între siguranță și creștere compusă',
      shortShare: 0.40,
      longShare: 0.60,
      rates: { prudent: 5.0, moderate: 7.2, dynamic: 9.2 },
    },
    GROWTH: {
      id: 'GROWTH',
      label: 'Creștere',
      score: 3,
      desc: 'Focus pe apreciere capital pe 5–15+ ani',
      shortShare: 0.25,
      longShare: 0.75,
      rates: { prudent: 5.8, moderate: 8.5, dynamic: 10.8 },
    },
    AGGRESSIVE: {
      id: 'AGGRESSIVE',
      label: 'Dinamic',
      score: 4,
      desc: 'Toleranță mare la volatilitate pentru orizont lung',
      shortShare: 0.15,
      longShare: 0.85,
      rates: { prudent: 6.2, moderate: 9.5, dynamic: 12.2 },
    },
  };

  const HORIZONS = {
    SHORT: { id: 'SHORT', label: 'Scurt (1–2 ani)', years: 2, shortBonus: 0.28 },
    MEDIUM: { id: 'MEDIUM', label: 'Mediu (3–7 ani)', years: 5, shortBonus: 0.08 },
    LONG: { id: 'LONG', label: 'Lung (10–20 ani)', years: 15, shortBonus: -0.05 },
  };

  const GOAL_TYPES = {
    EMERGENCY: { id: 'EMERGENCY', label: 'Fond de siguranță', icon: 'shield', shortBonus: 0.32 },
    HOUSE: { id: 'HOUSE', label: 'Avans locuință', icon: 'home', shortBonus: 0.18 },
    INCOME: { id: 'INCOME', label: 'Venit pasiv', icon: 'trendingUp', shortBonus: -0.04 },
    RETIREMENT: { id: 'RETIREMENT', label: 'Independență financiară', icon: 'target', shortBonus: -0.08 },
    GROWTH: { id: 'GROWTH', label: 'Multiplicare capital', icon: 'layers', shortBonus: 0 },
  };

  const SHORT_BUCKETS = {
    CONSERVATIVE: [
      { id: 'state_bonds_short', name: 'Titluri de stat (Tezaur / Fidelis 1–2 ani)', category: 'Titluri de stat', weight: 50, risk: 1, liquidity: 'Medie-Ridicată', returnRange: '5,5% – 7,0% RON / 3,5% – 4,8% EUR', color: '#28B888', taxNote: 'În România, veniturile din titluri de stat sunt în general neimpozabile (verifică regimul actual).', reason: 'Ancoră stabilă pentru păstrarea puterii de cumpărare fără fluctuații bruște.' },
      { id: 'deposits', name: 'Depozite bancare la termen / Conturi de economii', category: 'Lichiditate bancară', weight: 30, risk: 1, liquidity: 'Ridicată', returnRange: '4,0% – 6,0% RON', color: '#3B95BD', taxNote: 'Dobânzile bancare se impozitează standard; compară DAE și comisioanele de retragere.', reason: 'Acces rapid pentru cheltuieli planificate în următoarele 3–12 luni.' },
      { id: 'mmf', name: 'Fonduri monetare / ETF obligațiuni ultra-scurte', category: 'Piață monetară', weight: 20, risk: 1, liquidity: 'Foarte ridicată', returnRange: '3,2% – 5,0% EUR/RON', color: '#D9A63B', taxNote: 'Ține cont de comisionul anual de administrare (TER mic, ideal <0,25%).', reason: 'Parcare flexibilă a banilor între contribuții sau până la oportunități clare.' },
    ],
    BALANCED: [
      { id: 'state_bonds_short', name: 'Titluri de stat Fidelis / Tezaur (1–3 ani)', category: 'Titluri de stat', weight: 45, risk: 1, liquidity: 'Medie-Ridicată', returnRange: '5,5% – 7,0% RON / 3,5% – 5,0% EUR', color: '#28B888', taxNote: 'Risc suveran scăzut și randament previzibil până la scadență.', reason: 'Protejează rezerva de termen scurt cu un randament competitiv față de conturile curente.' },
      { id: 'mmf', name: 'Fonduri monetare / Obligațiuni scadență scurtă', category: 'Piață monetară', weight: 35, risk: 2, liquidity: 'Ridicată', returnRange: '3,5% – 5,5% anual', color: '#3B95BD', taxNote: 'Util pentru diversificarea valutară (EUR/RON).', reason: 'Lichiditate în câteva zile lucrătoare fără penalizarea dobânzii întregi.' },
      { id: 'deposits', name: 'Scară de depozite (3, 6 și 12 luni)', category: 'Lichiditate bancară', weight: 20, risk: 1, liquidity: 'Ridicată', returnRange: '4,0% – 5,8% anual', color: '#D9A63B', taxNote: 'Plafonate per bancă în limita schemei de garantare a depozitelor.', reason: 'Ai o tranșă care ajunge la scadență trimestrial pentru flexibilitate.' },
    ],
    GROWTH: [
      { id: 'state_bonds_short', name: 'Titluri de stat Fidelis (EUR/RON)', category: 'Titluri de stat', weight: 50, risk: 1, liquidity: 'Medie', returnRange: '4,0% – 6,8% anual', color: '#28B888', taxNote: 'Ideal de ținut până la maturitate sau tranzacționat transparent la bursă.', reason: 'Stabilizează portofoliul în perioadele cu scăderi pe piețele de acțiuni.' },
      { id: 'mmf', name: 'Fond de rezervă monetară / EUR lichid', category: 'Piață monetară', weight: 30, risk: 1, liquidity: 'Foarte ridicată', returnRange: '3,0% – 4,5% EUR', color: '#3B95BD', taxNote: 'Păstrează comisioanele de schimb valutar la minimum.', reason: 'Îți permite să profiți de scăderi temporare fără să te atingi de fondul de urgență.' },
      { id: 'short_corp', name: 'Fonduri de obligațiuni corporative calitate (scurte)', category: 'Obligațiuni scurte', weight: 20, risk: 2, liquidity: 'Medie-Ridicată', returnRange: '4,5% – 6,2% anual', color: '#9378D4', taxNote: 'Evită emitentul unic; preferă coșuri diversificate investment grade.', reason: 'Adaugă un plus de randament peste depozite cu volatilitate redusă.' },
    ],
    AGGRESSIVE: [
      { id: 'state_bonds_short', name: 'Titluri de stat lichide (Fidelis EUR/RON)', category: 'Titluri de stat', weight: 55, risk: 1, liquidity: 'Medie-Ridicată', returnRange: '4,0% – 6,8% anual', color: '#28B888', taxNote: 'Pilonul de siguranță care previne vânzările în pierdere.', reason: 'Asigură confort psihologic când componenta dinamică oscilează puternic.' },
      { id: 'mmf', name: 'Pudră de rezervă / Cont monetar EUR', category: 'Lichiditate tactică', weight: 45, risk: 1, liquidity: 'Foarte ridicată', returnRange: '3,0% – 4,5% EUR', color: '#3B95BD', taxNote: 'Evită speculațiile rapide pe bani necesari în mai puțin de 18 luni.', reason: 'Menține flexibilitate imediată pentru oportunități reale pe termen lung.' },
    ],
  };

  const LONG_BUCKETS = {
    CONSERVATIVE: [
      { id: 'global_bonds', name: 'Obligațiuni guvernamentale diversificate (3–10 ani)', category: 'Obligațiuni', weight: 45, risk: 2, liquidity: 'Medie', returnRange: '4,0% – 6,0% anual', color: '#3B95BD', taxNote: 'Preferă ETF-uri cu acumulare pentru reinvestirea automată a cupoanelor.', reason: 'Generează venit predictibil și amortizează volatilitatea bursieră.' },
      { id: 'world_etf', name: 'ETF global diversificat pe indici mari (acțiuni)', category: 'Indici globali', weight: 40, risk: 3, liquidity: 'Ridicată', returnRange: '6,5% – 9,5% mediu istoric*', color: '#26C28F', taxNote: 'Investiția periodică (DCA) reduce riscul de a intra la un maxim local.', reason: 'Depășește inflația pe orizonturi de peste 7–10 ani prin diversificare globală.' },
      { id: 'reit_gold', name: 'Acoperire reală: Aur fizic/ETC sau Imobiliare (REIT)', category: 'Active reale', weight: 15, risk: 3, liquidity: 'Medie', returnRange: '4,0% – 7,0% anual*', color: '#D9A63B', taxNote: 'Componentă defensivă limitată la un procent modest din portofoliu.', reason: 'Diversifică portofoliul în cicluri de inflație persistentă.' },
    ],
    BALANCED: [
      { id: 'world_etf', name: 'ETF global pe indici largi (ex. All-World / Developed)', category: 'Indici globali', weight: 55, risk: 3, liquidity: 'Ridicată', returnRange: '7,0% – 10,0% mediu istoric*', color: '#26C28F', taxNote: 'Costuri anuale mici (TER ≤ 0,25%) și reinvestire automată (Accumulating).', reason: 'Motorul principal de creștere compusă pe 10–20 de ani.' },
      { id: 'global_bonds', name: 'Titluri de stat & Obligațiuni investment-grade', category: 'Venit fix', weight: 25, risk: 2, liquidity: 'Medie-Ridicată', returnRange: '4,5% – 6,5% anual', color: '#3B95BD', taxNote: 'Rebalansează anual pentru a păstra proporția țintă.', reason: 'Reduce drawdown-ul total în anii slabi pentru acțiuni.' },
      { id: 'dividend_quality', name: 'ETF/Coș companii calitate & dividende sustenabile', category: 'Dividende & Calitate', weight: 12, risk: 3, liquidity: 'Ridicată', returnRange: '6,0% – 8,5% anual*', color: '#9378D4', taxNote: 'Atenție la impozitarea la sursă a dividendelor internaționale.', reason: 'Companii cu bilanț solid și flux de numerar stabil pentru venit pasiv viitor.' },
      { id: 'reit_gold', name: 'Active reale diversificate (REIT / Aur)', category: 'Active reale', weight: 8, risk: 3, liquidity: 'Medie', returnRange: '4,5% – 7,5% anual*', color: '#D9A63B', taxNote: 'Nu depăși ~10–15% din total fără experiență dedicată.', reason: 'Corelație redusă față de obligațiuni și protecție suplimentară la inflație.' },
    ],
    GROWTH: [
      { id: 'world_etf', name: 'ETF global acțiuni (nucleu diversificat)', category: 'Indici globali', weight: 65, risk: 4, liquidity: 'Ridicată', returnRange: '7,5% – 10,5% mediu istoric*', color: '#26C28F', taxNote: 'Disciplină lunară fără încercarea de a ghici vârful sau minimul pieței.', reason: 'Captura creșterii economiei globale pe termen lung cu efort minim.' },
      { id: 'dividend_quality', name: 'Piețe emergente / Small-cap / Calitate', category: 'Diversificare creștere', weight: 15, risk: 4, liquidity: 'Ridicată', returnRange: '8,0% – 11,5% estimat*', color: '#9378D4', taxNote: 'Acceptă oscilații mai mari pe termen scurt în schimbul potențialului sporit.', reason: 'Completează expunerea pe companiile foarte mari din indicii principali.' },
      { id: 'global_bonds', name: 'Titluri de stat / Obligațiuni calitate', category: 'Stabilizator', weight: 12, risk: 2, liquidity: 'Medie', returnRange: '4,5% – 6,5% anual', color: '#3B95BD', taxNote: 'Sursă de rebalansare în corecții majore de piață.', reason: 'Previne deciziile emoționale în perioadele cu scăderi de 20%+.' },
      { id: 'reit_gold', name: 'Expunere imobiliară (REIT) / Active reale', category: 'Active reale', weight: 8, risk: 3, liquidity: 'Medie', returnRange: '5,0% – 8,0% anual*', color: '#D9A63B', taxNote: 'Alternativă lichidă și diversificată față de achiziția unui singur imobil.', reason: 'Acces la piața chiriilor și imobiliarelor cu sume mici lunare.' },
    ],
    AGGRESSIVE: [
      { id: 'world_etf', name: 'ETF global acțiuni (nucleu central)', category: 'Indici globali', weight: 60, risk: 4, liquidity: 'Ridicată', returnRange: '7,5% – 10,5% mediu istoric*', color: '#26C28F', taxNote: 'Păstrează nucleul majoritar chiar și într-un profil dinamic.', reason: 'Asigură baza solidă fără pariuri concentrate pe o singură companie.' },
      { id: 'growth_tilt', name: 'Sectorial / Tehnologie & Small-Cap global', category: 'Creștere accelerată', weight: 22, risk: 5, liquidity: 'Ridicată', returnRange: '9,0% – 13,0% potențial*', color: '#9378D4', taxNote: 'Pot apărea scăderi temporare de 30–40%; necesită orizont >10 ani.', reason: 'Amplifică randamentul potențial pentru investitori răbdători.' },
      { id: 'reit_alt', name: 'Active reale / Imobiliare diversificate (REIT)', category: 'Active reale', weight: 10, risk: 4, liquidity: 'Medie', returnRange: '5,5% – 8,5% anual*', color: '#D9A63B', taxNote: 'Diversifică sursele de creștere în afara acțiunilor clasice.', reason: 'Mix sănătos între active productive și fluxuri indexate la inflație.' },
      { id: 'high_conviction', name: 'Buget tactic educațional / Proiecte proprii', category: 'Satellite / Antreprenoriat', weight: 8, risk: 5, liquidity: 'Variabilă', returnRange: 'Variabil / Risc ridicat', color: '#E6834B', taxNote: 'Strict bani pe care îți permiți să îi blochezi sau să îi testezi responsabil.', reason: 'Permite testarea unor idei de business sau investiții alternative fără a afecta nucleul.' },
    ],
  };

  function clamp(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  function computeFinancialHealth(transactions = [], savingsGoals = [], prefs = {}, profile = {}) {
    const mainTxs = (transactions || []).filter((t) => !t.deletedAt && (t.wallet || 'MAIN') !== 'MEAL_VOUCHERS');
    const voucherTxs = (transactions || []).filter((t) => !t.deletedAt && t.wallet === 'MEAL_VOUCHERS');

    // Group trailing up to 3 active calendar months (or latest available)
    const now = new Date();
    const recentMonthKeys = [];
    for (let i = 0; i < 3; i += 1) {
      recentMonthKeys.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
    }

    const byMonth = new Map();
    mainTxs.forEach((t) => {
      const k = monthKey(new Date(t.timestamp));
      if (!byMonth.has(k)) byMonth.set(k, { income: 0, expense: 0, essential: 0, discretionary: 0, byCat: {} });
      const b = byMonth.get(k);
      const amt = Number(t.amount) || 0;
      if (t.type === 'INCOME') {
        b.income += amt;
      } else {
        b.expense += amt;
        const cat = String(t.category || 'OTHER_EXPENSE').toUpperCase();
        if (ESSENTIAL_CATS.has(cat)) b.essential += amt;
        else b.discretionary += amt;
        b.byCat[cat] = (b.byCat[cat] || 0) + amt;
      }
    });

    const activeRecentKeys = recentMonthKeys.filter((k) => byMonth.has(k));
    const usedKeys = activeRecentKeys.length
      ? activeRecentKeys
      : Array.from(byMonth.keys()).sort().slice(-3);

    const monthsAnalyzed = usedKeys.length || 1;
    let sumInc = 0;
    let sumExp = 0;
    let sumEss = 0;
    let sumDisc = 0;
    const catTotals = {};

    usedKeys.forEach((k) => {
      const b = byMonth.get(k);
      if (!b) return;
      sumInc += b.income;
      sumExp += b.expense;
      sumEss += b.essential;
      sumDisc += b.discretionary;
      Object.entries(b.byCat).forEach(([c, v]) => { catTotals[c] = (catTotals[c] || 0) + v; });
    });

    const avgMonthlyIncome = sumInc / monthsAnalyzed;
    const avgMonthlyExpense = sumExp / monthsAnalyzed;
    const avgEssential = sumEss / monthsAnalyzed;
    const avgDiscretionary = sumDisc / monthsAnalyzed;
    const monthlySurplus = avgMonthlyIncome - avgMonthlyExpense;
    const savingsRatePct = avgMonthlyIncome > 0 ? Math.round((monthlySurplus / avgMonthlyIncome) * 100) : 0;

    // Voucher monthly support (frees up cash otherwise spent on food)
    let vInc = 0;
    let vExp = 0;
    voucherTxs.forEach((t) => {
      if (t.type === 'INCOME') vInc += Number(t.amount) || 0;
      else vExp += Number(t.amount) || 0;
    });
    const voucherBalance = Math.max(0, vInc - vExp);

    // Top discretionary category to optimize
    const topDiscEntry = Object.entries(catTotals)
      .filter(([cat]) => DISCRETIONARY_CATS.has(cat))
      .sort((a, b) => b[1] - a[1])[0] || null;

    const topDiscretionary = topDiscEntry ? {
      id: topDiscEntry[0],
      monthlyAvg: topDiscEntry[1] / monthsAnalyzed,
      potentialSaving15: (topDiscEntry[1] / monthsAnalyzed) * 0.15,
    } : null;

    // Savings goals total
    const goalsTotalSaved = (savingsGoals || []).filter((g) => !g.deletedAt).reduce((s, g) => s + (Number(g.currentAmount) || 0), 0);

    // Emergency fund status
    const targetMonths = clamp(profile.emergencyMonthsTarget, 1, 24, 6);
    const baselineExpense = avgEssential > 0 ? avgEssential : (avgMonthlyExpense > 0 ? avgMonthlyExpense * 0.72 : (Number(prefs.monthlyBudget) || 3500) * 0.7);
    const emergencyTargetAmount = baselineExpense * targetMonths;
    const currentEmergency = Number(profile.currentEmergencyFund) > 0
      ? Number(profile.currentEmergencyFund)
      : goalsTotalSaved;
    const emergencyMonthsCovered = baselineExpense > 0 ? currentEmergency / baselineExpense : 0;
    const emergencyGap = Math.max(0, emergencyTargetAmount - currentEmergency);
    const emergencyReady = emergencyMonthsCovered >= Math.min(3, targetMonths);
    const emergencyPct = emergencyTargetAmount > 0 ? Math.min(100, Math.round((currentEmergency / emergencyTargetAmount) * 100)) : 0;

    // Investable surplus calculation (prudent if emergency fund isn't built yet)
    const positiveSurplus = Math.max(0, monthlySurplus);
    const prudentMonthly = Math.round(positiveSurplus * (emergencyReady ? 0.55 : 0.30) / 10) * 10;
    const recommendedMonthly = Math.round(positiveSurplus * (emergencyReady ? 0.75 : 0.45) / 10) * 10;
    const ambitiousMonthly = Math.round((positiveSurplus * (emergencyReady ? 0.90 : 0.65) + (topDiscretionary ? topDiscretionary.potentialSaving15 : 0)) / 10) * 10;

    const useAuto = profile.useAutoContribution !== false;
    const effectiveMonthly = useAuto
      ? (recommendedMonthly > 0 ? recommendedMonthly : clamp(profile.monthlyContribution, 0, 10000000, 0))
      : clamp(profile.monthlyContribution, 0, 10000000, recommendedMonthly);

    // Readiness score (0-100)
    let score = 0;
    if (usedKeys.length >= 1 && (avgMonthlyIncome > 0 || avgMonthlyExpense > 0)) score += 15;
    if (monthlySurplus > 0) score += 20;
    if (savingsRatePct >= 20) score += 20;
    else if (savingsRatePct >= 10) score += 12;
    else if (savingsRatePct > 0) score += 6;
    score += Math.min(30, Math.round((emergencyMonthsCovered / Math.max(1, targetMonths)) * 30));
    if (avgEssential > 0 && avgMonthlyIncome > 0 && (avgEssential / avgMonthlyIncome) <= 0.6) score += 15;
    else if (avgMonthlyIncome > 0 && avgMonthlyExpense <= Number(prefs.monthlyBudget || avgMonthlyIncome)) score += 8;

    const readinessScore = Math.max(0, Math.min(100, score));
    const readinessLabel = readinessScore >= 78
      ? 'Pregătit pentru strategie completă'
      : readinessScore >= 52
        ? 'Bază bună — consolidează rezerva'
        : 'Prioritate: fond de urgență și cashflow';

    return {
      monthsAnalyzed: usedKeys.length,
      avgMonthlyIncome,
      avgMonthlyExpense,
      avgEssential,
      avgDiscretionary,
      monthlySurplus,
      savingsRatePct,
      voucherBalance,
      goalsTotalSaved,
      topDiscretionary,
      targetMonths,
      baselineExpense,
      currentEmergency,
      emergencyTargetAmount,
      emergencyMonthsCovered,
      emergencyGap,
      emergencyPct,
      emergencyReady,
      prudentMonthly,
      recommendedMonthly,
      ambitiousMonthly,
      effectiveMonthly,
      readinessScore,
      readinessLabel,
    };
  }

  function buildHorizonAllocation(profile = {}, health = {}) {
    const risk = RISK_PROFILES[profile.riskProfile] || RISK_PROFILES.BALANCED;
    const horizon = HORIZONS[profile.horizon] || HORIZONS.LONG;
    const goal = GOAL_TYPES[profile.goalType] || GOAL_TYPES.GROWTH;

    let shortRatio = profile.includeShortTerm === false ? 0 : (risk.shortShare + horizon.shortBonus + goal.shortBonus);
    if (health && !health.emergencyReady && profile.includeShortTerm !== false) {
      shortRatio = Math.max(shortRatio, 0.50);
    }
    if (profile.includeShortTerm === false) {
      shortRatio = 0;
    } else {
      shortRatio = clamp(shortRatio, 0.10, 0.85, risk.shortShare);
    }

    const shortPct = Math.round(shortRatio * 100);
    const longPct = 100 - shortPct;
    const monthlyTotal = Math.max(0, Number(health.effectiveMonthly ?? profile.monthlyContribution ?? 0));
    const monthlyShort = Math.round((monthlyTotal * shortPct) / 100);
    const monthlyLong = Math.max(0, monthlyTotal - monthlyShort);

    const shortBuckets = (SHORT_BUCKETS[risk.id] || SHORT_BUCKETS.BALANCED).map((b) => {
      const globalPct = Math.round((b.weight * shortPct) / 100);
      return {
        ...b,
        horizonType: 'SHORT',
        globalPct,
        monthlyAmount: Math.round((monthlyShort * b.weight) / 100),
      };
    });

    const longBuckets = (LONG_BUCKETS[risk.id] || LONG_BUCKETS.BALANCED).map((b) => {
      const globalPct = Math.round((b.weight * longPct) / 100);
      return {
        ...b,
        horizonType: 'LONG',
        globalPct,
        monthlyAmount: Math.round((monthlyLong * b.weight) / 100),
      };
    });

    const blendedExpected = {
      prudent: Number(((shortPct / 100) * 4.2 + (longPct / 100) * risk.rates.prudent).toFixed(1)),
      moderate: Number(((shortPct / 100) * 5.0 + (longPct / 100) * risk.rates.moderate).toFixed(1)),
      dynamic: Number(((shortPct / 100) * 5.8 + (longPct / 100) * risk.rates.dynamic).toFixed(1)),
    };

    const nonTradingMoves = buildNonTradingMoves(health, profile);

    return {
      risk,
      horizon,
      goal,
      shortPct,
      longPct,
      monthlyTotal,
      monthlyShort,
      monthlyLong,
      shortBuckets: shortPct > 0 ? shortBuckets : [],
      longBuckets: longPct > 0 ? longBuckets : [],
      allBuckets: [...(shortPct > 0 ? shortBuckets : []), ...(longPct > 0 ? longBuckets : [])],
      blendedExpected,
      nonTradingMoves,
    };
  }

  function buildNonTradingMoves(health = {}, profile = {}) {
    const monthly = Math.max(0, Number(health.effectiveMonthly ?? profile.monthlyContribution ?? 0));
    const discSaving = health.topDiscretionary ? Math.round(health.topDiscretionary.potentialSaving15) : 0;
    const moves = [];

    if (discSaving >= 40) {
      moves.push({
        id: 'opt_disc',
        title: 'Optimizare categorie discreționară de top',
        impactLabel: `+${discSaving} / lună`,
        detail: `O reducere realistă de 15% la categoria cu cele mai mari cheltuieli flexibile adaugă ${discSaving * 12} anual direct în investiții.`,
        roiType: 'Randament garantat (100%)',
      });
    }

    moves.push({
      id: 'human_capital',
      title: 'Capital uman & abilități cu ROI ridicat',
      impactLabel: `${Math.round(Math.max(150, monthly * 0.08))} – ${Math.round(Math.max(300, monthly * 0.15))} / lună`,
      detail: 'Alocă 5–10% din surplus în cursuri, certificări, unelte sau networking care pot crește venitul activ cu 10–30% pe 12–24 luni.',
      roiType: 'Non-trading · Venit activ',
    });

    moves.push({
      id: 'fee_audit',
      title: 'Audit abonamente, comisioane bancare & asigurări',
      impactLabel: 'Economie recurentă',
      detail: 'Eliminarea comisioanelor de administrare și schimb valutar (0,5–2%) economisește mii pe orizont de 10 ani prin dobândă compusă.',
      roiType: 'Protecție capital',
    });

    if (monthly >= 500) {
      moves.push({
        id: 'micro_assets',
        title: 'Proiect paralel / micro-active generatoare de flux',
        impactLabel: 'Scalabil pe 6–18 luni',
        detail: 'Construirea unui produs digital, serviciu de consultanță sau portofoliu micro-B2B diversifică venitul dincolo de salariu și bursă.',
        roiType: 'Non-trading · Flux secundar',
      });
    }

    return moves;
  }

  function simulateCompoundGrowth(initialCapital = 0, monthlyContribution = 0, rates = { prudent: 5, moderate: 7.5, dynamic: 10 }, years = 15, inflationPct = 4.5) {
    const P0 = Math.max(0, Number(initialCapital) || 0);
    const PMT = Math.max(0, Number(monthlyContribution) || 0);
    const Y = Math.round(clamp(years, 1, 40, 15));
    const inf = clamp(inflationPct, 0, 30, 4.5) / 100;

    function runScenario(annualPct) {
      const rMonthly = (Math.max(0, Number(annualPct) || 0) / 100) / 12;
      let val = P0;
      const arr = [P0];
      for (let y = 1; y <= Y; y += 1) {
        for (let m = 0; m < 12; m += 1) {
          val = val * (1 + rMonthly) + PMT;
        }
        arr.push(val);
      }
      return arr;
    }

    const pArr = runScenario(rates.prudent);
    const mArr = runScenario(rates.moderate);
    const dArr = runScenario(rates.dynamic);

    const points = [];
    let breakEvenYear = null;

    for (let y = 0; y <= Y; y += 1) {
      const contributed = P0 + PMT * 12 * y;
      const nominalMod = mArr[y];
      const deflator = Math.pow(1 + inf, y);
      const realMod = nominalMod / deflator;
      const profitMod = Math.max(0, nominalMod - contributed);
      if (breakEvenYear === null && y >= 1 && profitMod >= contributed && contributed > 0) {
        breakEvenYear = y;
      }
      points.push({
        year: y,
        contributed: Math.round(contributed),
        prudent: Math.round(pArr[y]),
        moderate: Math.round(nominalMod),
        dynamic: Math.round(dArr[y]),
        realModerate: Math.round(realMod),
        profitModerate: Math.round(profitMod),
        passiveMonthly4Pct: Math.round((realMod * 0.04) / 12),
      });
    }

    return {
      years: Y,
      inflationPct: Number((inf * 100).toFixed(1)),
      rates,
      breakEvenYear,
      final: points[points.length - 1],
      points,
    };
  }

  function buildActionPlanChecklist(profile = {}, health = {}, allocation = {}, currency = 'RON') {
    const fmt = (v) => `${Math.round(Number(v) || 0).toLocaleString('ro-RO')} ${currency}`;
    const completed = new Set(String(profile.completedStepsCsv || '').split(',').map((s) => s.trim()).filter(Boolean));
    const steps = [
      {
        id: 'step-emergency',
        phase: 'Luna 1',
        title: `Completează fondul de urgență (${health.targetMonths} luni)`,
        detail: health.emergencyGap > 0
          ? `Mai ai nevoie de ${fmt(health.emergencyGap)} în cont de economii sau titluri scurte lichide (acoperire actuală: ${health.emergencyMonthsCovered.toFixed(1)} luni).`
          : `Felicitări! Fondul tău acoperă deja ${health.emergencyMonthsCovered.toFixed(1)} luni de cheltuieli esențiale.`,
        autoDone: health.emergencyGap <= 0 && health.targetMonths > 0,
      },
      {
        id: 'step-audit',
        phase: 'Luna 1',
        title: 'Elimină scurgerile de cashflow & comisioanele inutile',
        detail: health.topDiscretionary
          ? `Reducând 15% din categoria flexibilă de top poți elibera ≈ ${fmt(health.topDiscretionary.potentialSaving15)}/lună pentru plan.`
          : 'Revizuiește plățile recurente și abonamentele neutilizate din secțiunea Registru.',
      },
      {
        id: 'step-short',
        phase: 'Luna 1–2',
        title: 'Deschide pilonul de termen scurt (lichiditate & siguranță)',
        detail: allocation.shortPct > 0
          ? `Direcționează ${fmt(allocation.monthlyShort)}/lună (${allocation.shortPct}%) către titluri de stat / depozite / fond monetar.`
          : 'Pilonul scurt este dezactivat — asigură-te că păstrezi lichiditate separată pentru nevoi imediate.',
      },
      {
        id: 'step-dca',
        phase: 'Luna 2',
        title: 'Automatizează contribuția lunară (DCA) pe ziua salariului',
        detail: `Setează transfer recurent de ${fmt(allocation.monthlyLong)}/lună (${allocation.longPct}%) către pilonul de creștere pe termen lung.`,
      },
      {
        id: 'step-nontrading',
        phase: 'Luna 2–3',
        title: 'Investește în creșterea venitului activ (non-trading)',
        detail: 'Alocă un buget fix pentru o abilitate, certificare sau micro-proiect care îți poate ridica plafonul de venit în 6–18 luni.',
      },
      {
        id: 'step-rebalance',
        phase: 'Trimestrial / Anual',
        title: 'Rebalansare disciplinată și verificare fiscală',
        detail: 'Compară alocarea reală cu ținta, reinvestește cupoanele/dividendele și actualizează inflația + cheltuielile anuale.',
      },
    ];

    return steps.map((s) => ({
      ...s,
      done: completed.has(s.id) || Boolean(s.autoDone),
    }));
  }

  function buildInvestmentCsv(allocation, simulation, currency = 'RON') {
    const escCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines = [];
    lines.push(['Sectiune', 'Instrument / An', 'Categorie', 'Pondere %', `Suma lunara (${currency})`, 'Randament estimat', 'Lichiditate', 'Risc'].map(escCsv).join(','));

    (allocation?.allBuckets || []).forEach((b) => {
      lines.push([
        b.horizonType === 'SHORT' ? 'Termen Scurt' : 'Termen Lung',
        b.name,
        b.category,
        `${b.globalPct}%`,
        Math.round(b.monthlyAmount || 0),
        b.returnRange,
        b.liquidity,
        `${b.risk}/5`,
      ].map(escCsv).join(','));
    });

    lines.push('');
    lines.push(['An', `Total Contribuit (${currency})`, `Prudent (${currency})`, `Moderat Nominal (${currency})`, `Moderat Real inflatie (${currency})`, `Dinamic (${currency})`, `Venit pasiv 4%/luna (${currency})`].map(escCsv).join(','));
    (simulation?.points || []).forEach((p) => {
      lines.push([p.year, p.contributed, p.prudent, p.moderate, p.realModerate, p.dynamic, p.passiveMonthly4Pct].map(escCsv).join(','));
    });

    return '\uFEFF' + lines.join('\r\n');
  }

  return {
    RISK_PROFILES,
    HORIZONS,
    GOAL_TYPES,
    computeFinancialHealth,
    buildHorizonAllocation,
    simulateCompoundGrowth,
    buildActionPlanChecklist,
    buildInvestmentCsv,
  };
})();
