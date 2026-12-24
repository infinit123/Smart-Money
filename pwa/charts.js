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

  return { donut, cashflowBars, savingsSparkBars, healthGauge };
})();
