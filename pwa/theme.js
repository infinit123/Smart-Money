/* Shared constants, SVG icons, Romanian formatters, palettes & dynamic Liquid Glass theme engine */
window.SmartTheme = (() => {
  const MONTHS_RO = ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie', 'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'];
  const SHORT_MONTHS = ['Ian', 'Feb', 'Mar', 'Apr', 'Mai', 'Iun', 'Iul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const CATEGORIES = [
    { id: 'FOOD', label: 'Mâncare', type: 'EXPENSE', emoji: '🍽️', color: '#E6834B' },
    { id: 'TRANSPORT', label: 'Transport', type: 'EXPENSE', emoji: '🚗', color: '#3B95BD' },
    { id: 'HOUSING', label: 'Casă & Utilități', type: 'EXPENSE', emoji: '🏠', color: '#22A07B' },
    { id: 'HEALTH', label: 'Sănătate', type: 'EXPENSE', emoji: '💊', color: '#D9647A' },
    { id: 'ENTERTAINMENT', label: 'Divertisment', type: 'EXPENSE', emoji: '🎬', color: '#9378D4' },
    { id: 'SHOPPING', label: 'Cumpărături', type: 'EXPENSE', emoji: '🛍️', color: '#D9A63B' },
    { id: 'EDUCATION', label: 'Educație', type: 'EXPENSE', emoji: '🎓', color: '#4CB1A0' },
    { id: 'OTHER_EXPENSE', label: 'Altele', type: 'EXPENSE', emoji: '•••', color: '#7D8E88' },
    { id: 'SALARY', label: 'Salariu', type: 'INCOME', emoji: '💼', color: '#26C28F' },
    { id: 'FREELANCE', label: 'Freelance', type: 'INCOME', emoji: '💻', color: '#3AB8AA' },
    { id: 'INVESTMENT', label: 'Investiții', type: 'INCOME', emoji: '📈', color: '#D9A63B' },
    { id: 'GIFT', label: 'Cadou / Bonus', type: 'INCOME', emoji: '🎁', color: '#A282D0' },
    { id: 'OTHER_INCOME', label: 'Alte venituri', type: 'INCOME', emoji: '🏦', color: '#5DA4C2' },
  ];

  const PALETTES = [
    { id: 'emerald', label: 'Emerald', light: '#075940', dark: '#3ED6A0', secondary: '#EAC26E' },
    { id: 'sapphire', label: 'Safir', light: '#1D4E89', dark: '#69A8F5', secondary: '#91D5FF' },
    { id: 'obsidian', label: 'Obsidian', light: '#2B3236', dark: '#C5D0D8', secondary: '#8FA3B0' },
    { id: 'gold', label: 'Auriu', light: '#8F6510', dark: '#EBC065', secondary: '#F3D89A' },
    { id: 'ruby', label: 'Rubin', light: '#8C1D3E', dark: '#F27D9B', secondary: '#FFC1CE' },
    { id: 'copper', label: 'Cupru', light: '#8C4A2B', dark: '#F09B72', secondary: '#F5C9A8' },
  ];

  const HERO_STYLES = {
    emerald: { label: 'Emerald', start: '#042D20', mid: '#084C36', end: '#0F7354', accent: '#EAC26E', shimmer: '#6EF2BE' },
    sapphire: { label: 'Safir', start: '#081A38', mid: '#123A78', end: '#1E5EB8', accent: '#91D5FF', shimmer: '#74B9FF' },
    obsidian: { label: 'Obsidian', start: '#0C1012', mid: '#1D2428', end: '#333E45', accent: '#C8D6DE', shimmer: '#EAF2F6' },
    gold: { label: 'Auriu', start: '#3B2806', mid: '#6E4B0D', end: '#AC7E22', accent: '#FFE5A6', shimmer: '#FFF0C7' },
    ruby: { label: 'Rubin', start: '#3B0918', mid: '#701432', end: '#A8234D', accent: '#FFC1CE', shimmer: '#FF8AA8' },
    violet: { label: 'Ametist', start: '#1B1038', mid: '#38206E', end: '#5C37AD', accent: '#DFC7FF', shimmer: '#B794FF' },
    copper: { label: 'Cupru', start: '#3A1C0E', mid: '#6F361C', end: '#AA542E', accent: '#F5C9A8', shimmer: '#F8A97C' },
    match: { label: 'Sync Accent', start: '#042D20', mid: '#084C36', end: '#0F7354', accent: '#EAC26E', shimmer: '#6EF2BE' },
  };

  const VOUCHER_STYLES = {
    amber: { label: 'Chihlimbar', start: '#633B07', mid: '#B57618', end: '#3E2707', accent: '#FFD885' },
    emerald: { label: 'Emerald', start: '#053224', mid: '#0B6B4D', end: '#052218', accent: '#6EF2BE' },
    sapphire: { label: 'Safir', start: '#0B214A', mid: '#1E5EB8', end: '#081833', accent: '#91D5FF' },
    ruby: { label: 'Rubin', start: '#450A1B', mid: '#A8234D', end: '#2A0611', accent: '#FFC1CE' },
    copper: { label: 'Cupru', start: '#422010', mid: '#AA542E', end: '#28130A', accent: '#F5C9A8' },
    obsidian: { label: 'Obsidian', start: '#12171A', mid: '#2B353B', end: '#0C1012', accent: '#C8D6DE' },
  };

  const THEME_PRESETS = [
    {
      id: 'emerald_private',
      label: 'Emerald Private',
      subtitle: 'Clasicul de lux • Aur & Smarald',
      badge: 'Implicit',
      bgDark: '#090D0C',
      surfaceDark: '#111715',
      bgLight: '#F3F4F0',
      surfaceLight: '#FFFFFF',
      swatch: ['#090D0C', '#3ED6A0', '#EAC26E'],
      patch: {
        themeMode: 'dark',
        accentPalette: 'emerald',
        customAccentHex: '#3ED6A0',
        customGoldHex: '#EAC26E',
        customBgHex: '',
        customSurfaceHex: '',
        heroCardStyle: 'emerald',
        customHeroHex: '#0A5E42',
        ambientStyle: 'ORBS',
        liquidGlassEnabled: true,
        glassIntensity: 0.65,
      },
    },
    {
      id: 'midnight_obsidian',
      label: 'Midnight Obsidian',
      subtitle: 'OLED pur • Platină & Gheață',
      badge: 'OLED',
      bgDark: '#050708',
      surfaceDark: '#0F1317',
      bgLight: '#EEF1F4',
      surfaceLight: '#FFFFFF',
      swatch: ['#050708', '#C5D0D8', '#74B9FF'],
      patch: {
        themeMode: 'dark',
        accentPalette: 'obsidian',
        customAccentHex: '#C5D0D8',
        customGoldHex: '#74B9FF',
        customBgHex: '',
        customSurfaceHex: '',
        heroCardStyle: 'obsidian',
        customHeroHex: '#1D2428',
        ambientStyle: 'MESH',
        liquidGlassEnabled: true,
        glassIntensity: 0.58,
      },
    },
    {
      id: 'royal_sapphire',
      label: 'Royal Sapphire',
      subtitle: 'Bleumarin adânc • Safir electric',
      badge: 'Pro',
      bgDark: '#060C18',
      surfaceDark: '#0E192E',
      bgLight: '#EEF3FA',
      surfaceLight: '#FFFFFF',
      swatch: ['#060C18', '#69A8F5', '#91D5FF'],
      patch: {
        themeMode: 'dark',
        accentPalette: 'sapphire',
        customAccentHex: '#69A8F5',
        customGoldHex: '#91D5FF',
        customBgHex: '',
        customSurfaceHex: '',
        heroCardStyle: 'sapphire',
        customHeroHex: '#123A78',
        ambientStyle: 'ORBS',
        liquidGlassEnabled: true,
        glassIntensity: 0.72,
      },
    },
    {
      id: 'winter_aurora',
      label: 'Winter Aurora',
      subtitle: 'Polar înghețat • Auroră & Ninsoare',
      badge: 'Iarnă',
      bgDark: '#07111A',
      surfaceDark: '#0F202D',
      bgLight: '#EBF4FA',
      surfaceLight: '#FFFFFF',
      swatch: ['#07111A', '#6DF2D4', '#A7D8FF'],
      patch: {
        themeMode: 'dark',
        accentPalette: 'custom',
        customAccentHex: '#6DF2D4',
        customGoldHex: '#A7D8FF',
        customBgHex: '',
        customSurfaceHex: '',
        heroCardStyle: 'custom',
        customHeroHex: '#0C4F5C',
        ambientStyle: 'AURORA',
        liquidGlassEnabled: true,
        glassIntensity: 0.78,
        snowEnabled: true,
      },
    },
    {
      id: 'ivory_minimal',
      label: 'Ivory Minimal',
      subtitle: 'Luminos editorial • Fildeș & Smarald',
      badge: 'Light',
      bgDark: '#0B100E',
      surfaceDark: '#141B19',
      bgLight: '#F4F3EE',
      surfaceLight: '#FFFFFF',
      swatch: ['#F4F3EE', '#075940', '#B8862D'],
      patch: {
        themeMode: 'light',
        accentPalette: 'emerald',
        customAccentHex: '#075940',
        customGoldHex: '#B8862D',
        customBgHex: '',
        customSurfaceHex: '',
        heroCardStyle: 'emerald',
        customHeroHex: '#084C36',
        ambientStyle: 'CLEAN',
        liquidGlassEnabled: true,
        glassIntensity: 0.52,
      },
    },
  ];

  const AMBIENT_STYLES = [
    { id: 'ORBS', label: 'Orbs', desc: 'Sfere fluide Liquid Glass' },
    { id: 'AURORA', label: 'Auroră', desc: 'Valuri boreale de iarnă' },
    { id: 'MESH', label: 'Mesh', desc: 'Gradient ambiental difuz' },
    { id: 'CLEAN', label: 'Curat', desc: 'Fără reflexii pe fundal' },
  ];

  const FONT_STYLES = [
    { id: 'MODERN', label: 'Modern', sample: 'Outfit', display: "'Outfit', -apple-system, BlinkMacSystemFont, sans-serif", body: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
    { id: 'IOS', label: 'iOS Nativ', sample: 'SF Pro', display: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif", body: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif" },
    { id: 'EDITORIAL', label: 'Editorial', sample: 'Playfair', display: "'Playfair Display', Georgia, serif", body: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
    { id: 'TECH', label: 'Tech', sample: 'Grotesk', display: "'Space Grotesk', -apple-system, sans-serif", body: "'Space Grotesk', -apple-system, sans-serif" },
  ];

  const CORNER_STYLES = [
    { id: 'SHARP', label: 'Ascuțit', card: '14px', hero: '20px', btn: '12px' },
    { id: 'BALANCED', label: 'Echilibrat', card: '24px', hero: '30px', btn: '16px' },
    { id: 'PILL', label: 'Capsulă', card: '30px', hero: '36px', btn: '22px' },
  ];

  const DENSITY_STYLES = [
    { id: 'COMPACT', label: 'Compact', cardPad: '14px', panelGap: '12px' },
    { id: 'NORMAL', label: 'Normal', cardPad: '18px', panelGap: '16px' },
    { id: 'RELAXED', label: 'Aerisit', cardPad: '22px', panelGap: '20px' },
  ];

  const DOCK_STYLES = [
    { id: 'CAPSULE', label: 'Capsulă iOS', desc: 'Bară plutitoare rotunjită' },
    { id: 'CLASSIC', label: 'Clasic iOS', desc: 'Bară completă jos cu blur' },
  ];

  const SNOW_INTENSITIES = [
    { id: 'LIGHT', label: 'Subtil' },
    { id: 'MEDIUM', label: 'Festiv' },
    { id: 'HEAVY', label: 'Viscol' },
  ];

  const HOME_CARD_DEFS = [
    { id: 'vouchers', label: 'Bonuri de masă', icon: '🍽️' },
    { id: 'investments', label: 'Strategist Investiții AI', icon: '📈' },
    { id: 'quick_actions', label: 'Acțiuni rapide', icon: '⚡' },
    { id: 'ai_pulse', label: 'Gemini AI • Puls financiar', icon: '✨' },
    { id: 'budget', label: 'Buget lunar', icon: '🎯' },
    { id: 'top_cats', label: 'Top cheltuieli', icon: '📊' },
    { id: 'recent', label: 'Activitate recentă', icon: '🧾' },
  ];

  const DEFAULT_HOME_ORDER = HOME_CARD_DEFS.map((c) => c.id);

  function parseHomeCardLayout(orderCsv, hiddenCsv) {
    const validSet = new Set(DEFAULT_HOME_ORDER);
    const requested = String(orderCsv || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s, idx, arr) => validSet.has(s) && arr.indexOf(s) === idx);
    const order = [...requested, ...DEFAULT_HOME_ORDER.filter((id) => !requested.includes(id))];
    const hidden = new Set(
      String(hiddenCsv || '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => validSet.has(s))
    );
    return { order, hidden };
  }

  function applyThemePreset(prefs, presetId) {
    const preset = THEME_PRESETS.find((t) => t.id === presetId);
    if (!preset) return prefs;
    return {
      ...prefs,
      ...preset.patch,
      themePreset: preset.id,
    };
  }

  const ICONS = {
    home: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10"/></svg>',
    receipt: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3h16v18l-3-2-2.5 2L12 19l-2.5 2L7 19l-3 2V3z"/><path d="M8 8h8M8 12h6"/></svg>',
    chart: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>',
    sparkle: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z"/></svg>',
    plus: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    left: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    arrowDown: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14m0 0 6-6m-6 6-6-6"/></svg>',
    arrowUp: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m0 0-6 6m6-6 6 6"/></svg>',
    eye: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18"/><path d="M10.6 10.6a2 2 0 1 0 2.8 2.8"/><path d="M9.9 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3.1 3.9M6.6 6.6A16 16 0 0 0 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4.9-1.2"/></svg>',
    palette: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2a10 10 0 1 0 0 20 2 2 0 0 0 1.5-3.3 2 2 0 0 1 1.5-3.3H17a5 5 0 0 0 5-5C22 5.6 17.5 2 12 2z"/></svg>',
    sliders: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
    send: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4 20-7z"/></svg>',
    lock: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="3"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    fingerprint: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 10a2 2 0 0 0-2 2c0 2.5-.5 5-1.5 7"/><path d="M14 13c0 2.5-.5 5-1.5 7.5"/><path d="M17.5 10.5a5.5 5.5 0 0 0-11 0c0 2.5-.4 5-1.5 7"/><path d="M20 11a8 8 0 0 0-16 0"/><path d="M15.5 17.5a11 11 0 0 1-.8 2.5"/></svg>',
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
    trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
    refresh: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    calendar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    filter: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    download: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 5-5m-5 5-5-5M5 20h14"/></svg>',
    copy: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    undo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h10a5 5 0 0 1 0 10H9"/><path d="m7 6-4 4 4 4"/></svg>',
    cloud: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
    cloudOff: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 2 20 20M5.78 5.78A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.54-.27M17.5 10c-.21 0-.42.02-.62.05A7 7 0 0 0 10 5"/></svg>',
    check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5L20 7"/></svg>',
    zap: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    trendingUp: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/></svg>',
    shield: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    layers: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 10 5-10 5L2 7l10-5z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>',
    target: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    snowflake: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07M10 4l2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2"/></svg>',
    chevronUp: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>',
    chevronDown: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    layout: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/></svg>',
  };

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function hexToRgb(hex) {
    const clean = (hex || '').replace('#', '');
    if (clean.length !== 6) return { r: 62, g: 214, b: 160 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function rgbToHex(r, g, b) {
    const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return `#${c(r)}${c(g)}${c(b)}`;
  }

  function mixHex(hex, targetHex, ratio) {
    const a = hexToRgb(hex);
    const b = hexToRgb(targetHex);
    return rgbToHex(lerp(a.r, b.r, ratio), lerp(a.g, b.g, ratio), lerp(a.b, b.b, ratio));
  }

  function buildMetallicHeroFromHex(baseHex, label = 'Personalizat') {
    const clean = /^#[0-9A-Fa-f]{6}$/.test(baseHex || '') ? baseHex : '#0A5E42';
    const luma = (() => {
      const { r, g, b } = hexToRgb(clean);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    })();
    const mid = luma > 0.45 ? mixHex(clean, '#09110E', 0.48) : mixHex(clean, '#09110E', 0.16);
    const start = mixHex(mid, '#040807', 0.58);
    const end = luma > 0.52 ? mixHex(clean, '#0D1713', 0.25) : mixHex(clean, '#FFFFFF', 0.14);
    const accent = mixHex(clean, '#FFF3D1', 0.65);
    const shimmer = mixHex(clean, '#FFFFFF', 0.55);
    return { label, start, mid, end, accent, shimmer };
  }

  function resolveHeroStyle(prefs, primaryHex, goldHex) {
    if (prefs.heroCardStyle === 'custom') {
      return buildMetallicHeroFromHex(prefs.customHeroHex, 'Personalizat');
    }
    if (prefs.heroCardStyle === 'match') {
      const presetMap = { emerald: 'emerald', sapphire: 'sapphire', obsidian: 'obsidian', gold: 'gold', ruby: 'ruby', copper: 'copper' };
      if (prefs.accentPalette !== 'custom' && presetMap[prefs.accentPalette]) {
        return HERO_STYLES[presetMap[prefs.accentPalette]];
      }
      const dynamic = buildMetallicHeroFromHex(primaryHex, 'Sync Accent');
      return { ...dynamic, accent: goldHex || dynamic.accent };
    }
    return HERO_STYLES[prefs.heroCardStyle] || HERO_STYLES.emerald;
  }

  function resolveVoucherStyle(prefs) {
    if (prefs.voucherCardStyle === 'custom') {
      const m = buildMetallicHeroFromHex(prefs.voucherCustomHex || '#B57618', 'Personalizat');
      return { label: m.label, start: m.start, mid: m.mid, end: m.end, accent: m.accent };
    }
    return VOUCHER_STYLES[prefs.voucherCardStyle] || VOUCHER_STYLES.amber;
  }

  function isLightColor(hex) {
    const { r, g, b } = hexToRgb(hex);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luma > 0.56;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }

  function applyPreferences(prefs) {
    const root = document.documentElement;
    const prefersDark = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const baseDark = prefs.themeMode === 'system' ? prefersDark : prefs.themeMode !== 'light';

    const validHex = (v) => /^#[0-9A-Fa-f]{6}$/.test(String(v || '').trim());
    const presetObj = THEME_PRESETS.find((p) => p.id === prefs.themePreset) || THEME_PRESETS[0];

    const effectiveBg = validHex(prefs.customBgHex)
      ? prefs.customBgHex
      : (baseDark ? presetObj.bgDark : presetObj.bgLight);
    const isDark = validHex(prefs.customBgHex) ? !isLightColor(effectiveBg) : baseDark;

    const effectiveSurface = validHex(prefs.customSurfaceHex)
      ? prefs.customSurfaceHex
      : (validHex(prefs.customBgHex)
        ? (isDark ? mixHex(effectiveBg, '#FFFFFF', 0.06) : '#FFFFFF')
        : (isDark ? presetObj.surfaceDark : presetObj.surfaceLight));

    root.dataset.theme = isDark ? 'dark' : 'light';
    root.dataset.glass = prefs.liquidGlassEnabled ? 'on' : 'off';
    root.dataset.effects = prefs.effectsEnabled !== false ? 'on' : 'off';
    root.dataset.ambient = String(prefs.ambientStyle || 'ORBS').toLowerCase();
    root.dataset.font = String(prefs.fontStyle || 'MODERN').toLowerCase();
    root.dataset.corner = String(prefs.cornerStyle || 'BALANCED').toLowerCase();
    root.dataset.density = String(prefs.cardDensity || 'NORMAL').toLowerCase();
    root.dataset.dock = String(prefs.dockStyle || 'CAPSULE').toLowerCase();
    root.dataset.snow = prefs.snowEnabled !== false ? 'on' : 'off';

    const metaTheme = typeof document !== 'undefined' ? document.getElementById('metaThemeColor') : null;
    if (metaTheme) metaTheme.content = effectiveBg;

    const paletteObj = PALETTES.find((p) => p.id === prefs.accentPalette) || PALETTES[0];
    const primary = prefs.accentPalette === 'custom' && validHex(prefs.customAccentHex)
      ? prefs.customAccentHex
      : (isDark ? paletteObj.dark : paletteObj.light);
    const { r, g, b } = hexToRgb(primary);
    const onPrimary = isLightColor(primary) ? '#0E1412' : '#FFFFFF';
    const gold = validHex(prefs.customGoldHex)
      ? prefs.customGoldHex
      : (prefs.accentPalette === 'custom' ? '#EAC26E' : paletteObj.secondary);
    const hero = resolveHeroStyle(prefs, primary, gold);
    const voucher = resolveVoucherStyle(prefs);

    const surfRgb = hexToRgb(effectiveSurface);
    const bgLightness = isLightColor(effectiveBg);
    const textMain = bgLightness ? '#111815' : '#ECF1EE';
    const textMuted = bgLightness ? '#56645E' : '#95A69F';
    const borderCol = bgLightness ? 'rgba(14, 28, 23, 0.11)' : 'rgba(255, 255, 255, 0.13)';
    const rimTop = bgLightness ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.34)';
    const rimBottom = bgLightness ? 'rgba(14, 28, 23, 0.10)' : 'rgba(255, 255, 255, 0.08)';

    const fontObj = FONT_STYLES.find((f) => f.id === String(prefs.fontStyle || 'MODERN').toUpperCase()) || FONT_STYLES[0];
    const cornerObj = CORNER_STYLES.find((c) => c.id === String(prefs.cornerStyle || 'BALANCED').toUpperCase()) || CORNER_STYLES[1];
    const densityObj = DENSITY_STYLES.find((d) => d.id === String(prefs.cardDensity || 'NORMAL').toUpperCase()) || DENSITY_STYLES[1];
    const textScale = Math.max(0.85, Math.min(1.25, Number(prefs.textScale) || 1.0));

    const t = Math.max(0.2, Math.min(1, Number(prefs.glassIntensity) || 0.65));
    root.style.setProperty('--bg', effectiveBg);
    root.style.setProperty('--surface', effectiveSurface);
    root.style.setProperty('--surface-low', isDark ? mixHex(effectiveSurface, '#FFFFFF', 0.03) : mixHex(effectiveSurface, '#000000', 0.04));
    root.style.setProperty('--surface-high', isDark ? mixHex(effectiveSurface, '#FFFFFF', 0.08) : mixHex(effectiveSurface, '#000000', 0.08));
    root.style.setProperty('--surface-rgb', `${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}`);
    root.style.setProperty('--dock-rgb', `${surfRgb.r}, ${surfRgb.g}, ${surfRgb.b}`);
    root.style.setProperty('--text', textMain);
    root.style.setProperty('--text-muted', textMuted);
    root.style.setProperty('--border', borderCol);
    root.style.setProperty('--rim-top', rimTop);
    root.style.setProperty('--rim-bottom', rimBottom);
    root.style.setProperty('--primary', primary);
    root.style.setProperty('--on-primary', onPrimary);
    root.style.setProperty('--primary-soft', `rgba(${r}, ${g}, ${b}, ${isDark ? 0.18 : 0.13})`);
    root.style.setProperty('--gold', gold);
    root.style.setProperty('--hero-start', hero.start);
    root.style.setProperty('--hero-mid', hero.mid);
    root.style.setProperty('--hero-end', hero.end);
    root.style.setProperty('--hero-accent', hero.accent);
    root.style.setProperty('--hero-shimmer', hero.shimmer);
    root.style.setProperty('--voucher-start', voucher.start);
    root.style.setProperty('--voucher-mid', voucher.mid);
    root.style.setProperty('--voucher-end', voucher.end);
    root.style.setProperty('--voucher-accent', voucher.accent);
    root.style.setProperty('--font-display', fontObj.display);
    root.style.setProperty('--font-body', fontObj.body);
    root.style.setProperty('--text-scale', String(textScale));
    root.style.setProperty('--radius-card', cornerObj.card);
    root.style.setProperty('--radius-hero', cornerObj.hero);
    root.style.setProperty('--radius-btn', cornerObj.btn);
    root.style.setProperty('--card-pad', densityObj.cardPad);
    root.style.setProperty('--panel-gap', densityObj.panelGap);

    if (prefs.liquidGlassEnabled) {
      root.style.setProperty('--card-alpha', (isDark ? lerp(0.86, 0.46, t) : lerp(0.92, 0.58, t)).toFixed(2));
      root.style.setProperty('--dock-alpha', (isDark ? lerp(0.94, 0.72, t) : lerp(0.96, 0.76, t)).toFixed(2));
      root.style.setProperty('--glass-blur', `${Math.round(lerp(10, 30, t))}px`);
      root.style.setProperty('--sheen-alpha', (isDark ? lerp(0.06, 0.22, t) : lerp(0.18, 0.42, t)).toFixed(2));
      root.style.setProperty('--orb-alpha', (isDark ? lerp(0.20, 0.58, t) : lerp(0.16, 0.42, t)).toFixed(2));
    }

    if (typeof window !== 'undefined' && window.SmartSnow) {
      window.SmartSnow.configure(prefs.snowEnabled !== false, prefs.snowIntensity || 'MEDIUM');
    }
  }

  function formatAmount(amount, currency) {
    const val = Number(amount) || 0;
    const formatted = new Intl.NumberFormat('ro-RO', {
      minimumFractionDigits: Math.abs(val % 1) < 0.005 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(val);
    return `${formatted} ${currency || 'RON'}`;
  }

  function formatShortDate(ts) {
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Astăzi';
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'Ieri';
    return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
  }

  function initials(name) {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('') || 'SM';
  }

  function firstName(name) {
    return (name || '').trim().split(/\s+/)[0] || '';
  }

  function getCategory(id, type = 'EXPENSE') {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES.find((c) => c.type === type) || CATEGORIES[0];
  }

  return {
    MONTHS_RO, SHORT_MONTHS, CATEGORIES, PALETTES, HERO_STYLES, VOUCHER_STYLES,
    THEME_PRESETS, AMBIENT_STYLES, FONT_STYLES, CORNER_STYLES, DENSITY_STYLES, DOCK_STYLES, SNOW_INTENSITIES,
    HOME_CARD_DEFS, DEFAULT_HOME_ORDER, parseHomeCardLayout, applyThemePreset,
    ICONS, esc, applyPreferences, buildMetallicHeroFromHex, resolveHeroStyle, resolveVoucherStyle,
    isLightColor, formatAmount, formatShortDate, initials, firstName, getCategory,
  };
})();
