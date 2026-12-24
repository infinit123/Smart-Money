/* Real Gemini AI advisor & smart capture client (uses strictly the user's cloud-synced API key — never hardcoded, never mocked) */
window.SmartAI = (() => {
  const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
  const MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  const FALLBACK_STATUSES = new Set([404, 429, 503, 504]);
  const SYSTEM_INSTRUCTION = 'Ești Smart Money AI, un consilier financiar personal de elită în limba română. Răspunde clar, practic, concis și empatic, bazându-te exclusiv pe cifrele primite.';

  const VALID_EXPENSE_CATS = ['FOOD', 'TRANSPORT', 'HOUSING', 'HEALTH', 'ENTERTAINMENT', 'SHOPPING', 'EDUCATION', 'OTHER_EXPENSE'];
  const VALID_INCOME_CATS = ['SALARY', 'FREELANCE', 'INVESTMENT', 'GIFT', 'OTHER_INCOME'];

  function buildVoucherBlock(snapshot, includeVouchers) {
    if (!includeVouchers) return '';
    return `
BONURI DE MASĂ (portofel separat inclus la cerere):
- Sold disponibil bonuri: ${Number(snapshot.voucherBalance || 0).toFixed(2)} ${snapshot.currency}
- Încărcat luna aceasta: ${Number(snapshot.voucherMonthIncome || 0).toFixed(2)} ${snapshot.currency}
- Cheltuit luna aceasta: ${Number(snapshot.voucherMonthExpenses || 0).toFixed(2)} ${snapshot.currency}
- Ritm sigur zilnic din bonuri până la reîncărcare: ${Number(snapshot.voucherDailySafe || 0).toFixed(2)} ${snapshot.currency}/zi`;
  }

  function buildPrompt(snapshot, recentContext, includeVouchers = false) {
    const cats = snapshot.topCategories.length
      ? snapshot.topCategories.map((c) => `- ${c.label}: ${c.amount.toFixed(2)} ${snapshot.currency} (${Math.round(c.pct * 100)}%)`).join('\n')
      : '- Fără cheltuieli înregistrate încă.';
    return `Analizează situația financiară din ${snapshot.monthLabel} (${snapshot.currency}):
Portofel Principal (Salariu):
Venituri: ${snapshot.income.toFixed(2)}
Cheltuieli: ${snapshot.expenses.toFixed(2)}
Sold net: ${snapshot.balance.toFixed(2)}
Buget lunar: ${snapshot.monthlyBudget.toFixed(2)}
Rată economisire: ${snapshot.savingsRate}%
${snapshot.monthlyGoal ? `OBIECTIVUL UTILIZATORULUI PENTRU ACEASTĂ LUNĂ: "${snapshot.monthlyGoal}" (evaluează progresul real față de acest obiectiv și oferă cel puțin o recomandare concretă pentru a-l atinge)` : ''}
${buildVoucherBlock(snapshot, includeVouchers)}
Top categorii:\n${cats}
${recentContext ? `Tranzacții recente:\n${recentContext}` : ''}

Returnează strict un obiect JSON valid cu câmpurile:
{
  "healthScore": număr întreg între 0 și 100,
  "headline": "titlu scurt max 6 cuvinte",
  "summary": "rezumat concis în 1-2 propoziții",
  "insights": [
    {
      "title": "titlu scurt",
      "description": "recomandare concretă",
      "impactLabel": "ex: +300 RON/lună",
      "severity": "POSITIVE" | "INFO" | "WARNING" | "TIP"
    }
  ]
}`;
  }

  function formatApiError(status, rawBody) {
    let message = '';
    try {
      const parsed = JSON.parse(rawBody);
      message = String(parsed?.error?.message || '').trim();
    } catch {
      message = String(rawBody || '').trim();
    }
    const lower = message.toLowerCase();
    if (status === 401 || lower.includes('api key not valid') || lower.includes('api_key_invalid')) {
      return 'Cheia API Gemini este invalidă. Verifică și salvează o cheie validă din Google AI Studio.';
    }
    if (status === 403) {
      return message
        ? `Acces refuzat de Gemini (403): ${message.slice(0, 180)}`
        : 'Cheia API nu are acces la serviciul Gemini. Verifică permisiunile în Google AI Studio.';
    }
    if (status === 429) {
      return 'Limita de cereri Gemini a fost atinsă temporar. Încearcă din nou peste câteva momente.';
    }
    return message
      ? `Eroare Gemini (${status}): ${message.slice(0, 180)}`
      : `Eroare Gemini (${status}). Încearcă din nou.`;
  }

  function parseJsonResponse(raw) {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    return JSON.parse(cleaned);
  }

  async function callGemini(apiKey, contents, jsonMode = false) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('Ești offline momentan. Reconectează-te la internet pentru a folosi Gemini AI.');
    }
    const body = {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents,
      generationConfig: jsonMode
        ? { responseMimeType: 'application/json', temperature: 0.3 }
        : { temperature: 0.6 },
    };

    let lastError = null;
    for (let i = 0; i < MODELS.length; i += 1) {
      const model = MODELS[i];
      const url = `${API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        lastError = new Error(formatApiError(res.status, errText));
        if (FALLBACK_STATUSES.has(res.status) && i < MODELS.length - 1) continue;
        throw lastError;
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        lastError = new Error('Răspuns gol primit de la Gemini.');
        if (i < MODELS.length - 1) continue;
        throw lastError;
      }
      return text;
    }

    throw lastError || new Error('Nu am putut contacta niciun model Gemini disponibil.');
  }

  function requireKey(apiKey) {
    if (!apiKey) {
      const err = new Error('MISSING_KEY');
      err.code = 'MISSING_KEY';
      throw err;
    }
  }

  function normalizeDraft(obj, source) {
    const type = String(obj.type || 'EXPENSE').toUpperCase() === 'INCOME' ? 'INCOME' : 'EXPENSE';
    const validCats = type === 'INCOME' ? VALID_INCOME_CATS : VALID_EXPENSE_CATS;
    const catRaw = String(obj.category || '').toUpperCase();
    const category = validCats.includes(catRaw) ? catRaw : (type === 'INCOME' ? 'OTHER_INCOME' : 'OTHER_EXPENSE');
    const wallet = String(obj.wallet || 'MAIN').toUpperCase() === 'MEAL_VOUCHERS' ? 'MEAL_VOUCHERS' : 'MAIN';
    const offsetDays = Math.max(-365, Math.min(30, Number(obj.dateOffsetDays) || 0));
    return {
      tempId: window.SmartStorage.genId(),
      title: String(obj.title || 'Tranzacție').trim().slice(0, 120),
      amount: Math.max(0.01, Number(obj.amount) || 0.01),
      type,
      category,
      note: String(obj.note || '').trim().slice(0, 300),
      timestamp: Date.now() + offsetDays * 86400000,
      source,
      wallet,
      selected: true,
      isDuplicate: false,
    };
  }

  function looksLikeTransactionMessage(text) {
    const s = String(text || '').toLowerCase();
    const hasNumber = /\d+(?:[.,]\d{1,2})?/.test(s);
    const hasCue = /(am\s+dat|am\s+platit|am\s+plătit|am\s+cheltuit|am\s+luat|am\s+cumparat|am\s+cumpărat|am\s+incasat|am\s+încasat|am\s+primit|salariu|bonuri|tichete|lei|ron|eur|usd|\bpaid\b|\bspent\b)/i.test(s);
    const isQuestion = /\?$/.test(s.trim()) || /^(cum|cat|cât|unde|care|de\s+ce|evalueaz|analizeaz|fa-mi|fă-mi|obiectiv)/i.test(s.trim());
    return hasNumber && hasCue && !isQuestion;
  }

  async function analyze(apiKey, snapshot, recentContext, includeVouchers = false) {
    requireKey(apiKey);
    const raw = await callGemini(apiKey, [{ role: 'user', parts: [{ text: buildPrompt(snapshot, recentContext, includeVouchers) }] }], true);
    const parsed = parseJsonResponse(raw);
    return {
      healthScore: Number(parsed.healthScore) || 70,
      headline: String(parsed.headline || 'Analiză Smart Money'),
      summary: String(parsed.summary || ''),
      insights: Array.isArray(parsed.insights) ? parsed.insights : [],
      generatedAt: Date.now(),
      includeVouchers: Boolean(includeVouchers),
    };
  }

  async function ask(apiKey, question, history, snapshot, recentContext, includeVouchers = false) {
    requireKey(apiKey);
    const goalLine = snapshot.monthlyGoal ? `\nObiectivul utilizatorului pentru ${snapshot.monthLabel}: "${snapshot.monthlyGoal}". Adaptează răspunsul pentru a-l ajuta să îl atingă.` : '';
    const voucherBlock = buildVoucherBlock(snapshot, includeVouchers);
    const context = `Context financiar (${snapshot.monthLabel}): venituri ${snapshot.income.toFixed(2)} ${snapshot.currency}, cheltuieli ${snapshot.expenses.toFixed(2)} ${snapshot.currency}, sold ${snapshot.balance.toFixed(2)} ${snapshot.currency}, buget ${snapshot.monthlyBudget.toFixed(2)} ${snapshot.currency}.${goalLine}${voucherBlock}\n${recentContext}`;
    const contents = [
      { role: 'user', parts: [{ text: context }] },
      { role: 'model', parts: [{ text: 'Am înțeles datele tale financiare. Cu ce te pot ajuta?' }] },
      ...history.slice(-8).map((m) => ({
        role: m.isUser ? 'user' : 'model',
        parts: [{ text: m.text }],
      })),
      { role: 'user', parts: [{ text: question }] },
    ];
    return callGemini(apiKey, contents, false);
  }

  async function extractReceipt(apiKey, base64Data, mimeType, currency) {
    requireKey(apiKey);
    const prompt = `Extrage datele din acest bon fiscal/factură (monedă implicită: ${currency}).
Dacă bonul menționează explicit plata cu bonuri/tichete/card de masă, setează "wallet": "MEAL_VOUCHERS", altfel "MAIN".
Returnează strict JSON:
{ "title": "nume comerciant", "amount": număr pozitiv, "type": "EXPENSE", "category": "${VALID_EXPENSE_CATS.join('"|"')}", "wallet": "MAIN"|"MEAL_VOUCHERS", "dateOffsetDays": 0, "note": "scurtă notiță" }`;
    const raw = await callGemini(apiKey, [{
      role: 'user',
      parts: [
        { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64Data } },
        { text: prompt },
      ],
    }], true);
    return normalizeDraft(parseJsonResponse(raw), 'RECEIPT');
  }

  async function parseNaturalLanguage(apiKey, text, currency) {
    requireKey(apiKey);
    const prompt = `Interpretează următoarea notă financiară în română (monedă: ${currency}): "${text}".
Dacă menționează bonuri de masă, tichete de masă sau card de masă, setează "wallet": "MEAL_VOUCHERS", altfel "MAIN".
Returnează strict JSON:
{ "title": "descriere scurtă", "amount": număr pozitiv, "type": "EXPENSE"|"INCOME", "category": "FOOD|TRANSPORT|HOUSING|HEALTH|ENTERTAINMENT|SHOPPING|EDUCATION|OTHER_EXPENSE|SALARY|FREELANCE|INVESTMENT|GIFT|OTHER_INCOME", "wallet": "MAIN"|"MEAL_VOUCHERS", "dateOffsetDays": 0, "note": "" }`;
    const raw = await callGemini(apiKey, [{ role: 'user', parts: [{ text: prompt }] }], true);
    return normalizeDraft(parseJsonResponse(raw), 'VOICE');
  }

  async function categorizeBatch(apiKey, items) {
    if (!apiKey || !items.length) return items;
    const sample = items.slice(0, 60).map((it, i) => `${i}|${it.type}|${it.amount}|${it.title}`).join('\n');
    const prompt = `Clasifică fiecare tranzacție bancară de mai jos în categoria potrivită. Returnează JSON: {"items":[{"index":0,"category":"FOOD"}]}
${sample}`;
    const raw = await callGemini(apiKey, [{ role: 'user', parts: [{ text: prompt }] }], true);
    const parsed = parseJsonResponse(raw);
    const overrides = new Map();
    if (Array.isArray(parsed.items)) {
      parsed.items.forEach((row) => {
        if (typeof row.index === 'number' && row.category) overrides.set(row.index, String(row.category).toUpperCase());
      });
    }
    return items.map((item, idx) => {
      const cat = overrides.get(idx);
      const allowed = item.type === 'INCOME' ? VALID_INCOME_CATS : VALID_EXPENSE_CATS;
      return cat && allowed.includes(cat) ? { ...item, category: cat } : item;
    });
  }

  function buildSmartPrompts(report, voucherPacing, includeVouchers, monthlyGoal) {
    const prompts = [];
    if (report?.biggestIncrease) {
      prompts.push(`De ce a crescut „${report.biggestIncrease.label}” cu +${report.biggestIncrease.deltaPct}%?`);
    }
    if (monthlyGoal) {
      prompts.push('Cum stau cu obiectivul lunii?');
    }
    if (includeVouchers && voucherPacing) {
      prompts.push('Cum să împart bonurile de masă eficient?');
    }
    prompts.push('Unde cheltui cel mai mult?', 'Cum economisesc 15%?', 'Evaluează bugetul meu');
    return Array.from(new Set(prompts)).slice(0, 4);
  }

  function buildInvestmentContext(health, profile, allocation, currency, customQuestion) {
    const bucketSummary = (allocation?.allBuckets || [])
      .map((b) => `- [${b.horizonType === 'SHORT' ? 'Termen scurt' : 'Termen lung'}] ${b.name}: ${b.globalPct}% (~${b.monthlyAmount} ${currency}/lună, risc ${b.risk}/5)`)
      .join('\n');
    return `Ești un strateg financiar și analist de alocare a capitalului în limba română. NU recomanda trading speculativ, cripto riscant, levier sau promisiuni de profit garantat. Oferă analiză disciplinată, diversificată și educațională, incluzând opțiuni dincolo de bursă (titluri de stat, lichiditate, capital uman, optimizare costuri, micro-active).
Monedă: ${currency}
Profil risc: ${allocation?.risk?.label || profile.riskProfile} | Orizont: ${allocation?.horizon?.label || profile.horizon} | Obiectiv principal: ${allocation?.goal?.label || profile.goalType}
${profile.customObjective ? `Obiectiv personal exprimat de utilizator: "${profile.customObjective}"` : ''}
${customQuestion ? `Cerință specifică: "${customQuestion}"` : ''}

DATE REALE DIN CASHFLOW (${health.monthsAnalyzed || 0} luni analizate):
- Venit mediu lunar: ${Number(health.avgMonthlyIncome || 0).toFixed(0)} ${currency}
- Cheltuieli medii lunare: ${Number(health.avgMonthlyExpense || 0).toFixed(0)} ${currency} (esențiale: ${Number(health.avgEssential || 0).toFixed(0)}, discreționare: ${Number(health.avgDiscretionary || 0).toFixed(0)})
- Surplus mediu lunar: ${Number(health.monthlySurplus || 0).toFixed(0)} ${currency} (rată economisire: ${health.savingsRatePct || 0}%)
- Sold bonuri de masă separat: ${Number(health.voucherBalance || 0).toFixed(0)} ${currency}
- Fond de urgență actual: ${Number(health.currentEmergency || 0).toFixed(0)} ${currency} / țintă ${Number(health.emergencyTargetAmount || 0).toFixed(0)} ${currency} (${Number(health.emergencyMonthsCovered || 0).toFixed(1)} luni acoperite)
- Capital inițial disponibil declarat: ${Number(profile.initialCapital || 0).toFixed(0)} ${currency}
- Buget lunar ales pentru plan: ${Number(allocation?.monthlyTotal || 0).toFixed(0)} ${currency} (${allocation?.shortPct || 0}% scurt / ${allocation?.longPct || 0}% lung)
- Inflație anuală asumată: ${profile.annualInflationPct || 4.5}%

ALOCARE DETERMINISTĂ DE BAZĂ:
${bucketSummary || '- Necesară construirea fondului de urgență.'}`;
  }

  async function generateInvestmentPlan(apiKey, health, profile, allocation, currency, customObjective = '') {
    requireKey(apiKey);
    const context = buildInvestmentContext(health, profile, allocation, currency, customObjective);
    const prompt = `${context}

Construiește un plan de investiții și creștere de capital extrem de atent selecționat, realist și explicit.
Include explicit opțiuni pe termen scurt (0–2 ani), opțiuni pe termen lung (3–20+ ani) ȘI cel puțin 3 mișcări concrete dincolo de trading (optimizare cheltuieli, capital uman/cariera, reducere comisioane/fiscalitate, active reale sau venit secundar).

Returnează strict un obiect JSON valid cu structura:
{
  "executiveSummary": "analiză executivă în 2-3 propoziții bazată pe cifrele reale",
  "readinessScore": număr întreg 0-100,
  "recommendedMonthlyInvestment": număr,
  "splitShortLong": {
    "shortPct": număr,
    "longPct": număr,
    "rationale": "de ce are sens această împărțire acum"
  },
  "shortTermOpportunities": [
    {
      "instrument": "nume clar",
      "category": "Titluri de stat / Depozite / Monetar",
      "allocationPct": număr,
      "suggestedMonthly": număr,
      "expectedReturnRange": "ex: 5,5% - 6,8% anual",
      "liquidity": "Ridicată / Medie",
      "riskLevel": "Scăzut / Mediu-scăzut",
      "whyItFits": "legat direct de situația utilizatorului",
      "firstStep": "primul pas concret"
    }
  ],
  "longTermOpportunities": [
    {
      "instrument": "nume clar",
      "category": "ETF Indici / Obligațiuni / Dividende / REIT",
      "allocationPct": număr,
      "suggestedMonthly": număr,
      "expectedReturnRange": "ex: 7% - 9% mediu istoric*",
      "horizon": "ex: 10+ ani",
      "riskLevel": "Mediu / Mediu-ridicat",
      "whyItFits": "explicație clară",
      "firstStep": "primul pas concret"
    }
  ],
  "beyondTradingIdeas": [
    {
      "title": "titlu acțiune non-trading",
      "impact": "impact estimat",
      "detail": "explicație practică în 1-2 propoziții"
    }
  ],
  "riskWarnings": ["avertisment specific bazat pe cifre"],
  "monthlyExecutionChecklist": [
    { "phase": "Săptămâna 1", "action": "pași clari și măsurabili" }
  ]
}`;
    const raw = await callGemini(apiKey, [{ role: 'user', parts: [{ text: prompt }] }], true);
    const parsed = parseJsonResponse(raw);
    return {
      executiveSummary: String(parsed.executiveSummary || ''),
      readinessScore: Math.max(0, Math.min(100, Number(parsed.readinessScore) || health.readinessScore || 50)),
      recommendedMonthlyInvestment: Math.max(0, Number(parsed.recommendedMonthlyInvestment) || allocation?.monthlyTotal || 0),
      splitShortLong: parsed.splitShortLong || { shortPct: allocation?.shortPct || 40, longPct: allocation?.longPct || 60, rationale: '' },
      shortTermOpportunities: Array.isArray(parsed.shortTermOpportunities) ? parsed.shortTermOpportunities : [],
      longTermOpportunities: Array.isArray(parsed.longTermOpportunities) ? parsed.longTermOpportunities : [],
      beyondTradingIdeas: Array.isArray(parsed.beyondTradingIdeas) ? parsed.beyondTradingIdeas : [],
      riskWarnings: Array.isArray(parsed.riskWarnings) ? parsed.riskWarnings : [],
      monthlyExecutionChecklist: Array.isArray(parsed.monthlyExecutionChecklist) ? parsed.monthlyExecutionChecklist : [],
      generatedAt: Date.now(),
    };
  }

  async function askInvestmentAdvisor(apiKey, question, history, health, profile, allocation, currency) {
    requireKey(apiKey);
    const context = buildInvestmentContext(health, profile, allocation, currency, '');
    const contents = [
      { role: 'user', parts: [{ text: context }] },
      { role: 'model', parts: [{ text: 'Am analizat situația ta financiară, fondul de urgență și profilul de risc. Îți pot răspunde clar cu opțiuni diversificate pe termen scurt, lung și non-trading (în scop educațional).' }] },
      ...history.slice(-8).map((m) => ({
        role: m.isUser ? 'user' : 'model',
        parts: [{ text: m.text }],
      })),
      { role: 'user', parts: [{ text: question }] },
    ];
    return callGemini(apiKey, contents, false);
  }

  return {
    analyze,
    ask,
    extractReceipt,
    parseNaturalLanguage,
    categorizeBatch,
    looksLikeTransactionMessage,
    buildSmartPrompts,
    generateInvestmentPlan,
    askInvestmentAdvisor,
  };
})();
