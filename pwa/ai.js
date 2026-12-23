/* Real Gemini AI advisor client (uses strictly the user's locally stored API key — never hardcoded, never mocked) */
window.SmartAI = (() => {
  const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
  const SYSTEM_INSTRUCTION = 'Ești Smart Money AI, un consilier financiar personal de elită în limba română. Răspunde clar, practic, concis și empatic, bazându-te exclusiv pe cifrele primite.';

  function buildPrompt(snapshot, recentContext) {
    const cats = snapshot.topCategories.length
      ? snapshot.topCategories.map((c) => `- ${c.label}: ${c.amount.toFixed(2)} ${snapshot.currency} (${Math.round(c.pct * 100)}%)`).join('\n')
      : '- Fără cheltuieli înregistrate încă.';
    return `Analizează situația financiară din ${snapshot.monthLabel} (${snapshot.currency}):
Venituri: ${snapshot.income.toFixed(2)}
Cheltuieli: ${snapshot.expenses.toFixed(2)}
Sold net: ${snapshot.balance.toFixed(2)}
Buget lunar: ${snapshot.monthlyBudget.toFixed(2)}
Rată economisire: ${snapshot.savingsRate}%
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

  async function callGemini(apiKey, contents, jsonMode = false) {
    const body = {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents,
      generationConfig: jsonMode ? { responseMimeType: 'application/json', temperature: 0.4 } : { temperature: 0.6 },
    };
    const res = await fetch(`${ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Eroare Gemini (${res.status}): ${errText.slice(0, 140)}`);
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Răspuns gol primit de la Gemini.');
    return text;
  }

  async function analyze(apiKey, snapshot, recentContext) {
    if (!apiKey) {
      const err = new Error('MISSING_KEY');
      err.code = 'MISSING_KEY';
      throw err;
    }
    const raw = await callGemini(apiKey, [{ role: 'user', parts: [{ text: buildPrompt(snapshot, recentContext) }] }], true);
    const parsed = JSON.parse(raw);
    return {
      healthScore: Number(parsed.healthScore) || 70,
      headline: String(parsed.headline || 'Analiză Smart Money'),
      summary: String(parsed.summary || ''),
      insights: Array.isArray(parsed.insights) ? parsed.insights : [],
    };
  }

  async function ask(apiKey, question, history, snapshot, recentContext) {
    if (!apiKey) {
      const err = new Error('MISSING_KEY');
      err.code = 'MISSING_KEY';
      throw err;
    }
    const context = `Context financiar (${snapshot.monthLabel}): venituri ${snapshot.income.toFixed(2)} ${snapshot.currency}, cheltuieli ${snapshot.expenses.toFixed(2)} ${snapshot.currency}, sold ${snapshot.balance.toFixed(2)} ${snapshot.currency}, buget ${snapshot.monthlyBudget.toFixed(2)} ${snapshot.currency}.\n${recentContext}`;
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

  return { analyze, ask };
})();
