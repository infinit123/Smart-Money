/* Full-viewport adaptive winter snowfall canvas engine (60fps, battery-friendly) */
window.SmartSnow = (() => {
  const INTENSITY_CONFIG = {
    LIGHT: { count: 32, minSpeed: 0.45, maxSpeed: 1.1, minRadius: 1.2, maxRadius: 2.8, wind: 0.35, alpha: 0.55 },
    MEDIUM: { count: 68, minSpeed: 0.7, maxSpeed: 1.7, minRadius: 1.4, maxRadius: 3.6, wind: 0.55, alpha: 0.72 },
    HEAVY: { count: 120, minSpeed: 1.05, maxSpeed: 2.45, minRadius: 1.6, maxRadius: 4.4, wind: 0.85, alpha: 0.86 },
  };

  let canvas = null;
  let ctx = null;
  let flakes = [];
  let rafId = 0;
  let enabled = false;
  let intensity = 'MEDIUM';
  let width = 0;
  let height = 0;
  let dpr = 1;
  let lastTime = 0;
  let bound = false;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function ensureCanvas() {
    if (typeof document === 'undefined') return null;
    if (!canvas) canvas = document.getElementById('snowCanvas');
    if (!canvas) return null;
    if (!ctx) ctx = canvas.getContext('2d');
    return canvas;
  }

  function resize() {
    if (!ensureCanvas()) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(window.innerWidth || 360, 320);
    height = Math.max(window.innerHeight || 640, 480);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeFlake(randomY = true) {
    const cfg = INTENSITY_CONFIG[intensity] || INTENSITY_CONFIG.MEDIUM;
    const radius = rand(cfg.minRadius, cfg.maxRadius);
    const speedFactor = (radius - cfg.minRadius) / Math.max(0.1, cfg.maxRadius - cfg.minRadius);
    return {
      x: rand(0, width || 400),
      y: randomY ? rand(-20, height || 800) : rand(-30, -4),
      r: radius,
      vy: rand(cfg.minSpeed, cfg.maxSpeed) * (0.75 + speedFactor * 0.55),
      vx: rand(-cfg.wind, cfg.wind),
      phase: rand(0, Math.PI * 2),
      freq: rand(0.012, 0.028),
      alpha: rand(cfg.alpha * 0.45, cfg.alpha),
    };
  }

  function syncFlakePool() {
    const cfg = INTENSITY_CONFIG[intensity] || INTENSITY_CONFIG.MEDIUM;
    while (flakes.length < cfg.count) flakes.push(makeFlake(true));
    if (flakes.length > cfg.count) flakes.length = cfg.count;
  }

  function clear() {
    if (ctx && canvas) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  }

  function bindGlobalEvents() {
    if (bound || typeof window === 'undefined') return;
    bound = true;
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', () => {
        resize();
        if (enabled) syncFlakePool();
      }, { passive: true });
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        } else if (enabled && !rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(tick);
        }
      });
    }
  }

  function tick(ts) {
    if (!enabled || (typeof document !== 'undefined' && document.hidden)) {
      rafId = 0;
      return;
    }
    if (!ensureCanvas() || !ctx) {
      rafId = 0;
      return;
    }
    const dt = Math.min(2.2, Math.max(0.4, ((ts - (lastTime || ts)) / 16.667)));
    lastTime = ts;

    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement?.dataset?.theme === 'light';
    const baseRgb = isLight ? '105, 165, 215' : '242, 249, 255';

    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i];
      f.phase += f.freq * dt;
      f.x += (f.vx + Math.sin(f.phase) * 0.42) * dt;
      f.y += f.vy * dt;

      if (f.y > height + 8) {
        f.y = -8;
        f.x = rand(0, width);
      }
      if (f.x > width + 8) f.x = -8;
      else if (f.x < -8) f.x = width + 8;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${baseRgb}, ${f.alpha.toFixed(2)})`;
      ctx.fill();
    }

    rafId = requestAnimationFrame(tick);
  }

  function configure(nextEnabled, nextIntensity = 'MEDIUM') {
    bindGlobalEvents();
    const normInt = ['LIGHT', 'MEDIUM', 'HEAVY'].includes(String(nextIntensity || '').toUpperCase())
      ? String(nextIntensity).toUpperCase()
      : 'MEDIUM';
    intensity = normInt;
    enabled = Boolean(nextEnabled);

    const el = ensureCanvas();
    if (!el) return;

    if (!enabled) {
      el.classList.add('hidden');
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      clear();
      return;
    }

    el.classList.remove('hidden');
    resize();
    syncFlakePool();
    if (!rafId && !document.hidden) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  return {
    configure,
    isEnabled: () => enabled,
    getIntensity: () => intensity,
  };
})();
