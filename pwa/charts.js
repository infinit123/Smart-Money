/* Interactive Native SVG Charts for Smart Money PWA */
window.SmartCharts = (() => {
  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function donut(stats, totalLabel, totalText, activeCategoryId = null) {
    if (!stats || stats.length === 0) return '';
    const size = 200;
    const r = 74;
    const stroke = 22;
    const c = 2 * Math.PI * r;
    let offset = 0;

    const active = stats.find((s) => s.id === activeCategoryId) || null;
    const centerLabel = active ? `${active.emoji} ${active.label}` : totalLabel;
    const centerValue = active ? `${Math.round(active.pct * 100)}%` : totalText;

    const segments = stats.map((s) => {
      const len = Math.max(0, s.pct) * c;
      const isSelected = active && active.id === s.id;
      const dimmed = active && !isSelected;
      const segWidth = isSelected ? stroke + 6 : stroke;
      const opacity = dimmed ? 0.32 : 1;
      const seg = `<circle class="chart-slice" data-donut-cat="${esc(s.id)}" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${segWidth}" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" stroke-linecap="butt" style="opacity:${opacity};cursor:pointer;transition:opacity 0.2s ease,stroke-width 0.2s ease;" />`;
      offset += len;
      return seg;
    }).join('');

    return `
      <div class="donut-interactive-wrap" style="position:relative;width:${size}px;height:${size}px;margin:0 auto;">
        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="transform:rotate(-90deg);overflow:visible;">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(128,140,134,0.18)" stroke-width="${stroke}" />
          ${segments}
        </svg>
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 28px;pointer-events:none;">
          <span class="muted" style="font-size:11px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(centerLabel)}</span>
          <strong class="font-display tabular-nums" style="font-size:17px;margin-top:2px;">${esc(centerValue)}</strong>
        </div>
      </div>`;
  }

  function cashflowBars(months, selectedIndex = null) {
    if (!months || months.length === 0) return '';
    const maxVal = Math.max(100, ...months.flatMap((m) => [m.income, m.expense]));
    const activeIdx = selectedIndex !== null && selectedIndex >= 0 && selectedIndex < months.length
      ? selectedIndex
      : months.length - 1;

    const cols = months.map((m, idx) => {
      const incH = m.income > 0 ? Math.max(5, Math.round((m.income / maxVal) * 100)) : 2;
      const expH = m.expense > 0 ? Math.max(5, Math.round((m.expense / maxVal) * 100)) : 2;
      const isSelected = idx === activeIdx;
      return `
        <button type="button" class="cashflow-col ${isSelected ? 'active' : ''}" data-cashflow-idx="${idx}" aria-label="${esc(m.fullLabel || m.label)}">
          <div class="cashflow-pair">
            <div class="cashflow-bar inc" style="height:${incH}%;"></div>
            <div class="cashflow-bar exp" style="height:${expH}%;"></div>
          </div>
          <span class="cashflow-label">${esc(m.label)}</span>
        </button>`;
    }).join('');

    return `
      <div class="cashflow-grid">${cols}</div>
      <div class="cashflow-legend">
        <span><i style="background:var(--income);"></i>Venituri</span>
        <span><i style="background:var(--expense);"></i>Cheltuieli</span>
      </div>`;
  }

  function savingsSparkBars(months) {
    if (!months || months.length === 0) return '';
    const cols = months.map((m) => {
      const rate = Math.max(-100, Math.min(100, Number(m.savingsRate) || 0));
      const h = Math.max(8, Math.round((Math.abs(rate) / 100) * 100));
      const positive = rate >= 0;
      return `
        <div class="spark-col">
          <span class="spark-val tabular-nums" style="color:${positive ? 'var(--income)' : 'var(--expense)'};">${rate}%</span>
          <div class="spark-track">
            <div class="spark-bar" style="height:${h}%;background:${positive ? 'var(--income)' : 'var(--expense)'};"></div>
          </div>
          <span class="muted" style="font-size:10.5px;">${esc(m.label)}</span>
        </div>`;
    }).join('');
    return `<div class="spark-grid">${cols}</div>`;
  }

  function healthGauge(score, size = 84) {
    const safe = Math.max(0, Math.min(100, Math.round(score)));
    const r = size * 0.39;
    const stroke = size < 60 ? 6 : 8;
    const c = 2 * Math.PI * r;
    const dash = (safe / 100) * c;
    const color = safe >= 75 ? 'var(--income)' : safe >= 50 ? 'var(--gold)' : 'var(--expense)';
    return `
      <div style="position:relative;width:${size}px;height:${size}px;flex-shrink:0;">
        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="transform:rotate(-90deg);">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(128,140,134,0.22)" stroke-width="${stroke}" />
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${dash.toFixed(1)} ${(c - dash).toFixed(1)}" stroke-linecap="round" />
        </svg>
        <div class="tabular-nums" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:800;font-size:${size < 60 ? 14 : 20}px;color:${color};">${safe}</div>
      </div>`;
  }

  function projectionLines(points, activeYearIdx = null) {
    if (!points || points.length < 2) return '';
    const w = 320;
    const h = 186;
    const padL = 8;
    const padR = 8;
    const padT = 16;
    const padB = 26;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;
    const maxVal = Math.max(100, ...points.map((p) => Math.max(p.dynamic, p.moderate, p.contributed)));
    const lastIdx = points.length - 1;
    const sel = activeYearIdx !== null && activeYearIdx >= 0 && activeYearIdx <= lastIdx ? activeYearIdx : lastIdx;

    const xOf = (idx) => padL + (idx / lastIdx) * innerW;
    const yOf = (val) => padT + innerH - (Math.max(0, val) / maxVal) * innerH;
    const pathOf = (key) => points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p[key]).toFixed(1)}`).join(' ');

    const modArea = `${pathOf('moderate')} L${xOf(lastIdx).toFixed(1)},${(padT + innerH).toFixed(1)} L${padL},${(padT + innerH).toFixed(1)} Z`;

    const selX = xOf(sel);
    const selPt = points[sel];

    const gridLines = [0.25, 0.5, 0.75, 1].map((f) => {
      const y = (padT + innerH * (1 - f)).toFixed(1);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(128,140,134,0.16)" stroke-dasharray="3 4" stroke-width="1" />`;
    }).join('');

    const hitStep = lastIdx <= 10 ? 1 : lastIdx <= 20 ? 2 : 5;
    const ticks = points
      .filter((p, i) => i === 0 || i === lastIdx || i % hitStep === 0 || i === sel)
      .map((p) => `<text x="${xOf(p.year).toFixed(1)}" y="${h - 6}" text-anchor="${p.year === 0 ? 'start' : p.year === lastIdx ? 'end' : 'middle'}" font-size="10" fill="${p.year === sel ? 'var(--primary)' : 'var(--text-muted)'}" font-weight="${p.year === sel ? '700' : '500'}">${p.year === 0 ? 'Azi' : `${p.year}a`}</text>`)
      .join('');

    const tapCols = points.map((p, idx) => {
      const colW = innerW / points.length;
      const cx = Math.max(padL, xOf(idx) - colW / 2);
      return `<rect data-proj-year="${idx}" x="${cx.toFixed(1)}" y="${padT}" width="${Math.max(colW, 12).toFixed(1)}" height="${innerH + 22}" fill="transparent" style="cursor:pointer;" />`;
    }).join('');

    return `
      <div class="proj-chart-wrap">
        <svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block;overflow:visible;">
          <defs>
            <linearGradient id="projModGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.34" />
              <stop offset="100%" stop-color="var(--primary)" stop-opacity="0.02" />
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${modArea}" fill="url(#projModGrad)" />
          <path d="${pathOf('contributed')}" fill="none" stroke="rgba(147,163,156,0.65)" stroke-width="1.8" stroke-dasharray="4 4" />
          <path d="${pathOf('prudent')}" fill="none" stroke="#3B95BD" stroke-width="1.8" stroke-linecap="round" />
          <path d="${pathOf('dynamic')}" fill="none" stroke="var(--gold)" stroke-width="1.8" stroke-dasharray="2 3" stroke-linecap="round" />
          <path d="${pathOf('moderate')}" fill="none" stroke="var(--primary)" stroke-width="2.8" stroke-linecap="round" />
          <line x1="${selX.toFixed(1)}" y1="${padT}" x2="${selX.toFixed(1)}" y2="${padT + innerH}" stroke="var(--primary)" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.7" />
          <circle cx="${selX.toFixed(1)}" cy="${yOf(selPt.dynamic).toFixed(1)}" r="3.5" fill="var(--gold)" />
          <circle cx="${selX.toFixed(1)}" cy="${yOf(selPt.moderate).toFixed(1)}" r="5" fill="var(--primary)" stroke="#090D0C" stroke-width="1.6" />
          <circle cx="${selX.toFixed(1)}" cy="${yOf(selPt.contributed).toFixed(1)}" r="3.2" fill="#93A39C" />
          ${ticks}
          ${tapCols}
        </svg>
        <div class="proj-legend">
          <span><i style="background:var(--primary);"></i>Moderat</span>
          <span><i style="background:var(--gold);"></i>Dinamic</span>
          <span><i style="background:#3B95BD;"></i>Prudent</span>
          <span><i style="background:#93A39C;"></i>Contribuit</span>
        </div>
      </div>`;
  }

  function allocationBar(items) {
    if (!items || !items.length) return '';
    const total = Math.max(1, items.reduce((s, it) => s + Math.max(0, Number(it.globalPct) || 0), 0));
    const segs = items
      .filter((it) => (Number(it.globalPct) || 0) > 0)
      .map((it) => `<span class="alloc-stack-seg" style="width:${((it.globalPct / total) * 100).toFixed(2)}%;background:${it.color};" title="${esc(it.name)}: ${it.globalPct}%"></span>`)
      .join('');
    return `<div class="alloc-stack-bar">${segs}</div>`;
  }

  return { donut, cashflowBars, savingsSparkBars, healthGauge, projectionLines, allocationBar };
})();
