/* Full Personalization & Theme Studio UI + Quick Theme Switcher */
window.SmartPersonalizeUI = (() => {
  const {
    PALETTES, HERO_STYLES, VOUCHER_STYLES,
    THEME_PRESETS, AMBIENT_STYLES, FONT_STYLES, CORNER_STYLES, DENSITY_STYLES, DOCK_STYLES, SNOW_INTENSITIES,
    HOME_CARD_DEFS, DEFAULT_HOME_ORDER, parseHomeCardLayout, applyThemePreset,
    ICONS, esc, applyPreferences, resolveHeroStyle, resolveVoucherStyle, formatAmount,
  } = window.SmartTheme;

  function render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst }) {
    if (!container) return;
    const p = state.prefs;
    const pct = Math.round((Number(p.glassIntensity) || 0.65) * 100);
    const glassLabel = p.glassIntensity < 0.45 ? 'Subtil' : p.glassIntensity < 0.78 ? 'Echilibrat' : 'Intens';
    const rootStyles = getComputedStyle(document.documentElement);
    const livePrimary = rootStyles.getPropertyValue('--primary').trim() || '#3ED6A0';
    const liveGold = rootStyles.getPropertyValue('--gold').trim() || '#EAC26E';
    const activeHero = resolveHeroStyle(p, livePrimary, liveGold);
    const activeVoucher = resolveVoucherStyle(p);
    const layout = parseHomeCardLayout(p.homeCardOrder, p.hiddenHomeCards);
    const scaleNum = Number(p.textScale) || 1.0;
    const scaleKey = scaleNum < 0.96 ? '0.92' : scaleNum > 1.04 ? '1.10' : '1.00';

    container.innerHTML = `
      <header class="exec-header">
        <button type="button" class="icon-circle-btn glass-surface" id="persBackBtn" aria-label="Înapoi">${ICONS.left}</button>
        <div style="flex:1;min-width:0;">
          <h1 style="font-size:21px;">Studio Personalizare</h1>
          <div class="exec-sub">5 teme, culori custom, fonturi, iOS shell &amp; ninsoare</div>
        </div>
        <button type="button" class="icon-circle-btn glass-surface" id="persResetBtn" aria-label="Resetează">${ICONS.refresh}</button>
      </header>

      <!-- Live Preview Card -->
      <section class="preview-hero fx-card-in" style="position:relative;overflow:hidden;box-shadow:0 16px 34px rgba(0,0,0,0.28);">
        <div class="hero-sheen-sweep" aria-hidden="true"></div>
        <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:12px;opacity:0.85;">Previzualizare card &amp; temă</span>
          <span class="hero-badge" id="previewHeroBadge">${esc(activeHero.label)}</span>
        </div>
        <div class="tabular-nums" style="position:relative;z-index:1;font-family:var(--font-display);font-size:26px;font-weight:800;letter-spacing:-0.6px;">${formatAmount(2450, p.currency)}</div>
        <div style="position:relative;z-index:1;display:flex;gap:14px;margin-top:8px;font-size:11.5px;opacity:0.86;">
          <span>↗ Venit: ${formatAmount(5200, p.currency)}</span>
          <span>↙ Cheltuieli: ${formatAmount(2750, p.currency)}</span>
        </div>
      </section>

      <!-- 1. 5 Preset Themes -->
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>5 Teme presetate</strong>
          <span class="muted" style="font-size:11.5px;">Aplicare instant</span>
        </div>
        <div class="theme-preset-grid">
          ${THEME_PRESETS.map((t) => {
            const isActive = p.themePreset === t.id && !p.customBgHex && !p.customSurfaceHex;
            return `
              <button type="button" class="theme-preset-card ${isActive ? 'active' : ''}" data-preset-theme="${t.id}">
                <div class="theme-preset-top">
                  <div class="theme-preset-dots">
                    ${t.swatch.map((col) => `<span style="background:${col};"></span>`).join('')}
                  </div>
                  <span class="theme-preset-badge">${esc(t.badge)}</span>
                </div>
                <strong style="font-size:13px;">${esc(t.label)}</strong>
                <span class="muted" style="font-size:11px;line-height:1.25;">${esc(t.subtitle)}</span>
              </button>`;
          }).join('')}
        </div>
      </div>

      <!-- 2. Winter Snow Control -->
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div class="toggle-row">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="snow-badge-icon">${ICONS.snowflake}</span>
            <div>
              <strong>Ninsoare de Iarnă (Snow)</strong>
              <div class="muted">Efect festiv pe toată aplicația</div>
            </div>
          </div>
          <label class="switch"><input type="checkbox" id="snowToggle" ${p.snowEnabled !== false ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        ${p.snowEnabled !== false ? `
          <div class="segmented">
            ${SNOW_INTENSITIES.map((s) => `<button type="button" class="seg-btn ${p.snowIntensity === s.id ? 'active' : ''}" data-snow-int="${s.id}">${s.label}</button>`).join('')}
          </div>` : ''}
      </div>

      <!-- 3. Custom Colors, Background & Atmosphere -->
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <strong>Culori custom &amp; Fundal</strong>
        <div class="segmented">
          ${[['system', 'Sistem'], ['light', 'Luminos'], ['dark', 'Întunecat']].map(([v, l]) => `<button type="button" class="seg-btn ${p.themeMode === v ? 'active' : ''}" data-theme-mode="${v}">${l}</button>`).join('')}
        </div>
        <div class="swatch-grid">
          ${PALETTES.map((pl) => `<button type="button" class="swatch-card ${p.accentPalette === pl.id ? 'active' : ''}" data-palette="${pl.id}"><span class="swatch-dot" style="background:linear-gradient(135deg,${pl.dark},${pl.secondary});"></span><span>${pl.label}</span></button>`).join('')}
        </div>
        <label class="toggle-row">
          <div><strong style="font-size:13.5px;">Accent primar custom</strong><div class="muted" id="customAccentHexText">${esc(p.customAccentHex)}</div></div>
          <input type="color" id="customColorInput" value="${esc(p.customAccentHex)}" class="color-picker-input" />
        </label>
        <div class="divider"></div>
        <label class="toggle-row">
          <div><strong style="font-size:13.5px;">Accent secundar / Aur</strong><div class="muted" id="customGoldHexText">${esc(p.customGoldHex || '#EAC26E')}</div></div>
          <input type="color" id="customGoldInput" value="${esc(p.customGoldHex || '#EAC26E')}" class="color-picker-input" />
        </label>
        <div class="divider"></div>
        <div class="toggle-row">
          <div>
            <strong style="font-size:13.5px;">Fundal aplicație custom</strong>
            <div class="muted" id="customBgHexText">${p.customBgHex ? esc(p.customBgHex) : 'Automat după temă'}</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            ${p.customBgHex ? '<button type="button" class="btn-pill-outline" id="resetBgHexBtn" style="min-height:34px;padding:0 10px;">Auto</button>' : ''}
            <input type="color" id="customBgInput" value="${esc(p.customBgHex || rootStyles.getPropertyValue('--bg').trim() || '#090D0C')}" class="color-picker-input" />
          </div>
        </div>
        <div class="toggle-row">
          <div>
            <strong style="font-size:13.5px;">Suprafață carduri custom</strong>
            <div class="muted" id="customSurfaceHexText">${p.customSurfaceHex ? esc(p.customSurfaceHex) : 'Automat după temă'}</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            ${p.customSurfaceHex ? '<button type="button" class="btn-pill-outline" id="resetSurfaceHexBtn" style="min-height:34px;padding:0 10px;">Auto</button>' : ''}
            <input type="color" id="customSurfaceInput" value="${esc(p.customSurfaceHex || rootStyles.getPropertyValue('--surface').trim() || '#111715')}" class="color-picker-input" />
          </div>
        </div>
        <div class="divider"></div>
        <strong style="font-size:13px;">Atmosferă ambientală fundal</strong>
        <div class="ambient-grid">
          ${AMBIENT_STYLES.map((a) => `
            <button type="button" class="ambient-card ${p.ambientStyle === a.id ? 'active' : ''}" data-ambient="${a.id}">
              <strong>${a.label}</strong>
              <span>${a.desc}</span>
            </button>`).join('')}
        </div>
      </div>

      <!-- 4. Hero Card & Voucher Card Styling -->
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
        <label class="toggle-row">
          <div><strong style="font-size:13.5px;">Culoare card principal liberă</strong><div class="muted" id="customHeroHexText">${esc(p.customHeroHex || '#0A5E42')}${p.heroCardStyle === 'custom' ? ' • Activ' : ''}</div></div>
          <input type="color" id="customHeroColorInput" value="${esc(p.customHeroHex || '#0A5E42')}" class="color-picker-input" />
        </label>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>Stil card Bonuri de masă</strong>
          <span class="muted" style="font-size:11.5px;">${esc(activeVoucher.label)}</span>
        </div>
        <div class="swatch-grid">
          ${Object.entries(VOUCHER_STYLES).map(([id, v]) => `
            <button type="button" class="swatch-card ${p.voucherCardStyle === id ? 'active' : ''}" data-vstyle="${id}">
              <span class="swatch-dot" style="background:linear-gradient(135deg,${v.start},${v.mid},${v.end});"></span>
              <span>${v.label}</span>
            </button>`).join('')}
        </div>
        <label class="toggle-row">
          <div><strong style="font-size:13.5px;">Culoare bonuri liberă</strong><div class="muted" id="customVoucherHexText">${esc(p.voucherCustomHex || '#B57618')}${p.voucherCardStyle === 'custom' ? ' • Activ' : ''}</div></div>
          <input type="color" id="voucherCustomHexPers" value="${esc(p.voucherCustomHex || '#B57618')}" class="color-picker-input" />
        </label>
      </div>

      <!-- 5. Typography, Corners & Density -->
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <strong>Tipografie, Colțuri &amp; Densitate</strong>
        <div>
          <div class="muted" style="margin-bottom:6px;">Stil fonturi</div>
          <div class="ambient-grid">
            ${FONT_STYLES.map((f) => `
              <button type="button" class="ambient-card ${p.fontStyle === f.id ? 'active' : ''}" data-font="${f.id}">
                <strong style="font-family:${f.display};font-size:15px;">${f.sample}</strong>
                <span>${f.label}</span>
              </button>`).join('')}
          </div>
        </div>
        <div>
          <div class="muted" style="margin-bottom:6px;">Mărime text</div>
          <div class="segmented">
            ${[['0.92', 'Compact'], ['1.00', 'Normal'], ['1.10', 'Mare']].map(([val, lbl]) => `<button type="button" class="seg-btn ${scaleKey === val ? 'active' : ''}" data-text-scale="${val}">${lbl}</button>`).join('')}
          </div>
        </div>
        <div>
          <div class="muted" style="margin-bottom:6px;">Rotunjime colțuri</div>
          <div class="segmented">
            ${CORNER_STYLES.map((c) => `<button type="button" class="seg-btn ${p.cornerStyle === c.id ? 'active' : ''}" data-corner="${c.id}">${c.label}</button>`).join('')}
          </div>
        </div>
        <div>
          <div class="muted" style="margin-bottom:6px;">Densitate carduri</div>
          <div class="segmented">
            ${DENSITY_STYLES.map((d) => `<button type="button" class="seg-btn ${p.cardDensity === d.id ? 'active' : ''}" data-density="${d.id}">${d.label}</button>`).join('')}
          </div>
        </div>
      </div>

      <!-- 6. Bottom Dock & Glass / Motion -->
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <strong>Bară navigare jos &amp; Liquid Glass</strong>
        <div class="ambient-grid">
          ${DOCK_STYLES.map((dk) => `
            <button type="button" class="ambient-card ${p.dockStyle === dk.id ? 'active' : ''}" data-dock-style="${dk.id}">
              <strong>${dk.label}</strong>
              <span>${dk.desc}</span>
            </button>`).join('')}
        </div>
        <div class="divider"></div>
        <div class="toggle-row">
          <div><strong>Efect Liquid Glass</strong><div class="muted">Reflexii translucide și sticlă mată iOS</div></div>
          <label class="switch"><input type="checkbox" id="glassToggle" ${p.liquidGlassEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        ${p.liquidGlassEnabled ? `<div style="display:flex;flex-direction:column;gap:6px;"><div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>Intensitate sticlă</span><strong>${glassLabel} (${pct}%)</strong></div><input type="range" class="range" id="glassSlider" min="20" max="100" value="${pct}" /></div>` : ''}
        <div class="divider"></div>
        <div class="toggle-row">
          <div><strong>Efecte tactile, haptics &amp; gesturi iOS</strong><div class="muted">Swipe back din margine, unde la atingere și particule</div></div>
          <label class="switch"><input type="checkbox" id="effectsToggle" ${p.effectsEnabled !== false ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="divider"></div>
        <div class="toggle-row">
          <div><strong>Sunete &amp; micro-haptic audio</strong><div class="muted">Feedback tactil discret la acțiuni iOS/Android</div></div>
          <label class="switch"><input type="checkbox" id="soundsToggle" ${p.soundsEnabled !== false ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>

      <!-- 7. Home Screen Card Reordering & Visibility -->
      <div class="card glass-surface" style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <strong>Layout ecran Acasă</strong>
            <div class="muted">Reordonează sau ascunde secțiunile</div>
          </div>
          <button type="button" class="btn-pill-outline" id="resetHomeLayoutBtn">Ordine implicită</button>
        </div>
        <div class="home-order-list">
          ${layout.order.map((id, idx) => {
            const def = HOME_CARD_DEFS.find((c) => c.id === id);
            if (!def) return '';
            const visible = !layout.hidden.has(id);
            return `
              <div class="home-order-row ${visible ? '' : 'is-hidden'}">
                <span class="home-order-icon">${def.icon}</span>
                <div style="flex:1;min-width:0;">
                  <strong style="font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(def.label)}</strong>
                  <span class="muted" style="font-size:11px;">${visible ? 'Vizibil pe Acasă' : 'Ascuns'}</span>
                </div>
                <div class="home-order-controls">
                  <button type="button" class="icon-btn-sm" data-move-card="${id}" data-dir="-1" ${idx === 0 ? 'disabled style="opacity:0.3;"' : ''} aria-label="Mută sus">${ICONS.chevronUp}</button>
                  <button type="button" class="icon-btn-sm" data-move-card="${id}" data-dir="1" ${idx === layout.order.length - 1 ? 'disabled style="opacity:0.3;"' : ''} aria-label="Mută jos">${ICONS.chevronDown}</button>
                  <button type="button" class="icon-btn-sm ${visible ? 'accent' : ''}" data-toggle-card="${id}" aria-label="${visible ? 'Ascunde secțiunea' : 'Afișează secțiunea'}">${visible ? ICONS.eye : ICONS.eyeOff}</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;

    const applyAndSave = (patch, rerender = true) => {
      state.prefs = { ...state.prefs, ...patch };
      Store.savePreferences(state.prefs);
      applyPreferences(state.prefs);
      if (rerender) render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst });
    };

    const q = (id) => document.getElementById(id);

    q('persBackBtn').onclick = () => { haptic(6); playFxSound('tap'); state.showPersonalization = false; renderMain(); };
    q('persResetBtn').onclick = () => {
      applyAndSave({
        ...applyThemePreset(state.prefs, 'emerald_private'),
        fontStyle: 'MODERN',
        textScale: 1.0,
        cornerStyle: 'BALANCED',
        cardDensity: 'NORMAL',
        dockStyle: 'CAPSULE',
        homeCardOrder: DEFAULT_HOME_ORDER.join(','),
        hiddenHomeCards: '',
        snowEnabled: true,
        snowIntensity: 'MEDIUM',
        effectsEnabled: true,
        soundsEnabled: true,
      });
      haptic(14);
      playFxSound('goal');
      spawnBurst('primary', q('persResetBtn'));
      toast('Toate setările de design au fost resetate');
    };

    container.querySelectorAll('[data-preset-theme]').forEach((b) => {
      b.onclick = () => {
        haptic(10);
        playFxSound('goal');
        applyAndSave(applyThemePreset(state.prefs, b.dataset.presetTheme));
        const picked = THEME_PRESETS.find((t) => t.id === b.dataset.presetTheme);
        if (picked) toast(`Temă aplicată: ${picked.label}`);
      };
    });

    q('snowToggle').onchange = (e) => {
      haptic(8);
      playFxSound('switch');
      applyAndSave({ snowEnabled: e.target.checked });
      toast(e.target.checked ? 'Ninsoare pornită ❄️' : 'Ninsoare oprită');
    };
    container.querySelectorAll('[data-snow-int]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('switch'); applyAndSave({ snowIntensity: b.dataset.snowInt }); };
    });

    container.querySelectorAll('[data-theme-mode]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('switch'); applyAndSave({ themeMode: b.dataset.themeMode }); };
    });
    container.querySelectorAll('[data-palette]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('tap'); applyAndSave({ accentPalette: b.dataset.palette }); };
    });
    container.querySelectorAll('[data-hero]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('tap'); applyAndSave({ heroCardStyle: b.dataset.hero }); };
    });
    container.querySelectorAll('[data-vstyle]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('tap'); applyAndSave({ voucherCardStyle: b.dataset.vstyle }); };
    });
    container.querySelectorAll('[data-ambient]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('switch'); applyAndSave({ ambientStyle: b.dataset.ambient }); };
    });
    container.querySelectorAll('[data-font]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('switch'); applyAndSave({ fontStyle: b.dataset.font }); };
    });
    container.querySelectorAll('[data-text-scale]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('switch'); applyAndSave({ textScale: Number(b.dataset.textScale) }); };
    });
    container.querySelectorAll('[data-corner]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('switch'); applyAndSave({ cornerStyle: b.dataset.corner }); };
    });
    container.querySelectorAll('[data-density]').forEach((b) => {
      b.onclick = () => { haptic(6); playFxSound('switch'); applyAndSave({ cardDensity: b.dataset.density }); };
    });
    container.querySelectorAll('[data-dock-style]').forEach((b) => {
      b.onclick = () => { haptic(8); playFxSound('switch'); applyAndSave({ dockStyle: b.dataset.dockStyle }); };
    });

    q('customColorInput').oninput = (e) => {
      applyAndSave({ accentPalette: 'custom', customAccentHex: e.target.value }, false);
      if (q('customAccentHexText')) q('customAccentHexText').textContent = e.target.value.toUpperCase();
      container.querySelectorAll('[data-palette]').forEach((el) => el.classList.remove('active'));
    };
    q('customColorInput').onchange = () => render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst });

    q('customGoldInput').oninput = (e) => {
      applyAndSave({ customGoldHex: e.target.value }, false);
      if (q('customGoldHexText')) q('customGoldHexText').textContent = e.target.value.toUpperCase();
    };
    q('customGoldInput').onchange = () => render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst });

    q('customBgInput').oninput = (e) => {
      applyAndSave({ customBgHex: e.target.value }, false);
      if (q('customBgHexText')) q('customBgHexText').textContent = e.target.value.toUpperCase();
    };
    q('customBgInput').onchange = () => render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst });
    if (q('resetBgHexBtn')) q('resetBgHexBtn').onclick = () => { playFxSound('tap'); applyAndSave({ customBgHex: '' }); };

    q('customSurfaceInput').oninput = (e) => {
      applyAndSave({ customSurfaceHex: e.target.value }, false);
      if (q('customSurfaceHexText')) q('customSurfaceHexText').textContent = e.target.value.toUpperCase();
    };
    q('customSurfaceInput').onchange = () => render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst });
    if (q('resetSurfaceHexBtn')) q('resetSurfaceHexBtn').onclick = () => { playFxSound('tap'); applyAndSave({ customSurfaceHex: '' }); };

    q('customHeroColorInput').oninput = (e) => {
      applyAndSave({ heroCardStyle: 'custom', customHeroHex: e.target.value }, false);
      if (q('customHeroHexText')) q('customHeroHexText').textContent = `${e.target.value.toUpperCase()} • Activ`;
      if (q('previewHeroBadge')) q('previewHeroBadge').textContent = 'Personalizat';
      container.querySelectorAll('[data-hero]').forEach((el) => el.classList.remove('active'));
    };
    q('customHeroColorInput').onchange = () => { playFxSound('tap'); render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst }); };

    q('voucherCustomHexPers').oninput = (e) => {
      applyAndSave({ voucherCardStyle: 'custom', voucherCustomHex: e.target.value }, false);
      if (q('customVoucherHexText')) q('customVoucherHexText').textContent = `${e.target.value.toUpperCase()} • Activ`;
      container.querySelectorAll('[data-vstyle]').forEach((el) => el.classList.remove('active'));
    };
    q('voucherCustomHexPers').onchange = () => { playFxSound('tap'); render({ container, state, Store, renderMain, toast, playFxSound, haptic, spawnBurst }); };

    q('glassToggle').onchange = (e) => { haptic(6); playFxSound('switch'); applyAndSave({ liquidGlassEnabled: e.target.checked }); };
    if (q('glassSlider')) {
      q('glassSlider').oninput = (e) => {
        state.prefs = { ...state.prefs, glassIntensity: Number(e.target.value) / 100 };
        applyPreferences(state.prefs);
      };
      q('glassSlider').onchange = (e) => {
        applyAndSave({ glassIntensity: Number(e.target.value) / 100 }, true);
      };
    }
    q('effectsToggle').onchange = (e) => { applyAndSave({ effectsEnabled: e.target.checked }); if (e.target.checked) playFxSound('goal'); };
    q('soundsToggle').onchange = (e) => { applyAndSave({ soundsEnabled: e.target.checked }); if (e.target.checked) playFxSound('goal'); };

    container.querySelectorAll('[data-move-card]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.moveCard;
        const dir = Number(b.dataset.dir);
        const next = [...layout.order];
        const i = next.indexOf(id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= next.length) return;
        [next[i], next[j]] = [next[j], next[i]];
        haptic(6);
        playFxSound('switch');
        applyAndSave({ homeCardOrder: next.join(',') });
      };
    });

    container.querySelectorAll('[data-toggle-card]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.toggleCard;
        const nextHidden = new Set(layout.hidden);
        if (nextHidden.has(id)) nextHidden.delete(id);
        else nextHidden.add(id);
        haptic(6);
        playFxSound('tap');
        applyAndSave({ hiddenHomeCards: Array.from(nextHidden).join(',') });
      };
    });

    q('resetHomeLayoutBtn').onclick = () => {
      haptic(8);
      playFxSound('goal');
      applyAndSave({ homeCardOrder: DEFAULT_HOME_ORDER.join(','), hiddenHomeCards: '' });
      toast('Ordinea cardurilor Acasă a fost resetată');
    };
  }

  function openQuickThemeSheet({ state, Store, openModal, closeModal, renderMain, toast, playFxSound, haptic }) {
    const p = state.prefs;
    const draw = () => {
      const cur = state.prefs;
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 class="section-title">Teme rapide &amp; Iarnă</h2>
          <button type="button" class="btn-pill-outline primary" id="openFullStudioBtn">Studio complet ›</button>
        </div>
        <div class="theme-preset-grid">
          ${THEME_PRESETS.map((t) => {
            const active = cur.themePreset === t.id && !cur.customBgHex && !cur.customSurfaceHex;
            return `
              <button type="button" class="theme-preset-card ${active ? 'active' : ''}" data-quick-preset="${t.id}">
                <div class="theme-preset-top">
                  <div class="theme-preset-dots">
                    ${t.swatch.map((col) => `<span style="background:${col};"></span>`).join('')}
                  </div>
                  <span class="theme-preset-badge">${esc(t.badge)}</span>
                </div>
                <strong style="font-size:13px;">${esc(t.label)}</strong>
                <span class="muted" style="font-size:11px;line-height:1.25;">${esc(t.subtitle)}</span>
              </button>`;
          }).join('')}
        </div>
        <div class="divider"></div>
        <div class="toggle-row">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="snow-badge-icon">${ICONS.snowflake}</span>
            <div><strong>Efect Ninsoare (Snow)</strong><div class="muted">Pornește / oprește instant</div></div>
          </div>
          <label class="switch"><input type="checkbox" id="quickModalSnowToggle" ${cur.snowEnabled !== false ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        ${cur.snowEnabled !== false ? `
          <div class="segmented">
            ${SNOW_INTENSITIES.map((s) => `<button type="button" class="seg-btn ${cur.snowIntensity === s.id ? 'active' : ''}" data-quick-snow="${s.id}">${s.label}</button>`).join('')}
          </div>` : ''}`, (sheet) => {
        sheet.querySelectorAll('[data-quick-preset]').forEach((b) => {
          b.onclick = () => {
            haptic(10);
            playFxSound('goal');
            state.prefs = applyThemePreset(state.prefs, b.dataset.quickPreset);
            Store.savePreferences(state.prefs);
            applyPreferences(state.prefs);
            const picked = THEME_PRESETS.find((t) => t.id === b.dataset.quickPreset);
            if (picked) toast(`Temă: ${picked.label}`);
            renderMain();
            draw();
          };
        });
        const snowChk = sheet.querySelector('#quickModalSnowToggle');
        if (snowChk) {
          snowChk.onchange = (e) => {
            haptic(8);
            playFxSound('switch');
            state.prefs = { ...state.prefs, snowEnabled: e.target.checked };
            Store.savePreferences(state.prefs);
            applyPreferences(state.prefs);
            renderMain();
            draw();
          };
        }
        sheet.querySelectorAll('[data-quick-snow]').forEach((b) => {
          b.onclick = () => {
            haptic(6);
            playFxSound('switch');
            state.prefs = { ...state.prefs, snowIntensity: b.dataset.quickSnow };
            Store.savePreferences(state.prefs);
            applyPreferences(state.prefs);
            renderMain();
            draw();
          };
        });
        const studioBtn = sheet.querySelector('#openFullStudioBtn');
        if (studioBtn) {
          studioBtn.onclick = () => {
            closeModal();
            haptic(8);
            playFxSound('tap');
            state.showPersonalization = true;
            renderMain();
          };
        }
      });
    };
    draw();
  }

  return { render, openQuickThemeSheet };
})();
