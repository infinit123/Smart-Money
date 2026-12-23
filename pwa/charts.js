/* Native SVG Charts for Smart Money PWA */
window.SmartCharts = (() => {
  function donut(stats, totalLabel, totalText) {
    if (!stats || stats.length === 0) return '';
    const size = 186;
    const r = 68;
    const stroke = 20;
    const c = 2 * Math.PI * r;
    let offset = 0;

    const segments = stats.map((s) => {
      const len = Math.max(0, s.pct) * c;
      const seg = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" stroke-linecap="butt" />`;
      offset += len;
      return seg;
    }).join('');

    return `
      <div style="position:relative;width:${size}px;height:${size}px;margin:0 auto;">
        <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="transform:rotate(-90deg);">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(128,140,134,0.2)" stroke-width="${stroke}" />
          ${segments}
        </svg>
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 24px;">
          <span class="muted" style="font-size:11px;">${totalLabel}</span>
          <strong class="font-display" style="font-size:15px;margin-top:2px;">${totalText}</strong>
        </div>
      </div>`;
  }

  function cashflowBars(months) {
    if (!months || months.length === 0) return '';
    const maxVal = Math.max(100, ...months.flatMap((m) => [m.income, m.expense]));
    const cols = months.map((m) => {
      const incH = Math.max(3, Math.round((m.income / maxVal) * 100));
      const expH = Math.max(3, Math.round((m.expense / maxVal) * 100));
      return `
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;">
          <div style="height:108px;display:flex;align-items:flex-end;gap:4px;">
            <div title="Venituri" style="width:10px;height:${incH}%;border-radius:6px 6px 2px 2px;background:var(--income);transition:height 0.35s ease;"></div>
            <div title="Cheltuieli" style="width:10px;height:${expH}%;border-radius:6px 6px 2px 2px;background:var(--expense);transition:height 0.35s ease;"></div>
          </div>
          <span class="muted" style="font-size:11px;font-weight:600;">${m.label}</span>
        </div>`;
    }).join('');

    return `
      <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:6px;padding-top:6px;">${cols}</div>
      <div style="display:flex;justify-content:center;gap:16px;margin-top:12px;font-size:12px;color:var(--text-muted);">
        <span style="display:inline-flex;align-items:center;gap:6px;"><i style="width:9px;height:9px;border-radius:99px;background:var(--income);display:inline-block;"></i>Venituri</span>
        <span style="display:inline-flex;align-items:center;gap:6px;"><i style="width:9px;height:9px;border-radius:99px;background:var(--expense);display:inline-block;"></i>Cheltuieli</span>
      </div>`;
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
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:800;font-size:${size < 60 ? 14 : 20}px;color:${color};">${safe}</div>
      </div>`;
  }

  return { donut, cashflowBars, healthGauge };
})();
