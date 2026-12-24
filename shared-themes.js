(function () {
  const DEFAULT_THEMES_URL = './themes.json';
  const STORAGE_CACHE_KEY = 'shared_seasonal_themes_cache_v2';

  let currentCatalog = null;
  let effectState = { canvas: null, ctx: null, raf: null, particles: [], mode: 'none' };

  function getLang() {
    const l = (document.documentElement.lang || 'ar').toLowerCase();
    return ['ar', 'en', 'fr'].includes(l) ? l : 'ar';
  }

  function clearAppliedVariables() {
    const root = document.documentElement;
    const vars = [
      '--primary', '--primary-light', '--accent-yellow', '--accent-yellow-soft',
      '--header-grad', '--bg', '--card', '--card-alt', '--border'
    ];
    vars.forEach(v => root.style.removeProperty(v));
  }

  function clearSiteIconsTheme() {
    const selector = '.site-card, .drawer-site-item, .site-card img, .drawer-site-item img, #ourSitesGrid .site-card, #ourSitesGrid .site-card img';
    document.querySelectorAll(selector).forEach((el) => {
      el.style.removeProperty('background');
      el.style.removeProperty('border-color');
      el.style.removeProperty('box-shadow');
      el.style.removeProperty('filter');
    });
    const oldPicker = document.getElementById('seasonalThemePickerWrap');
    if (oldPicker) oldPicker.remove();
  }

  function applySiteIconsTheme(themeObj) {
    clearSiteIconsTheme();
    if (!themeObj || !themeObj.iconTint) return;
    const tint = themeObj.iconTint;

    document.querySelectorAll('.site-card, .drawer-site-item').forEach((card) => {
      if (tint.bg && tint.bg !== 'transparent') card.style.setProperty('background', tint.bg);
      if (tint.border && tint.border !== 'transparent') card.style.setProperty('border-color', tint.border);
      if (tint.glow && tint.glow !== 'none') card.style.setProperty('box-shadow', tint.glow);
    });

    document.querySelectorAll('.site-card img, .drawer-site-item img').forEach((img) => {
      if (tint.filter && tint.filter !== 'none') img.style.setProperty('filter', tint.filter);
      if (tint.border && tint.border !== 'transparent') img.style.setProperty('border-color', tint.border);
    });
  }

  function stopEffect() {
    if (effectState.raf) {
      cancelAnimationFrame(effectState.raf);
      effectState.raf = null;
    }
    effectState.particles = [];
    effectState.mode = 'none';
    if (effectState.canvas && effectState.canvas.parentNode) {
      effectState.canvas.parentNode.removeChild(effectState.canvas);
    }
    effectState.canvas = null;
    effectState.ctx = null;
  }

  function startEffect(mode) {
    stopEffect();
    if (!mode || mode === 'none') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'seasonalThemeCanvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9995;';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = mode === 'snow' ? 42 : 28;
    const palette = mode === 'snow'
      ? ['#ffffff', '#e0f2fe']
      : mode === 'confetti'
        ? ['#facc15', '#38bdf8', '#f472b6', '#4ade80']
        : ['#fde047', '#fbbf24', '#fef9c3'];

    effectState.particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: mode === 'snow' ? (Math.random() * 2.5 + 1.5) : (Math.random() * 2.2 + 1.2),
      vy: mode === 'snow' ? (Math.random() * 0.9 + 0.5) : (Math.random() * 0.4 + 0.15),
      vx: (Math.random() - 0.5) * 0.6,
      alpha: Math.random() * 0.65 + 0.25,
      color: palette[Math.floor(Math.random() * palette.length)]
    }));
    effectState.canvas = canvas;
    effectState.ctx = ctx;
    effectState.mode = mode;

    function tick() {
      if (!effectState.ctx || !effectState.canvas) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of effectState.particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > canvas.height + 10) { p.y = -10; p.x = Math.random() * canvas.width; }
        if (p.x > canvas.width + 10) p.x = -10;
        if (p.x < -10) p.x = canvas.width + 10;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      effectState.raf = requestAnimationFrame(tick);
    }
    effectState.raf = requestAnimationFrame(tick);
  }

  function updateBanner(themeObj) {
    let banner = document.getElementById('seasonalThemeBanner');
    const lang = getLang();
    const text = themeObj && themeObj.badge ? (themeObj.badge[lang] || themeObj.badge.ar || '') : '';
    if (!text) {
      if (banner) banner.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'seasonalThemeBanner';
      banner.style.cssText = 'text-align:center;font-size:0.86rem;font-weight:700;padding:6px 12px;background:rgba(250,204,21,0.16);border-bottom:1px solid rgba(250,204,21,0.35);color:inherit;';
      const target = document.querySelector('.top-nav-bar');
      if (target && target.parentNode) target.insertAdjacentElement('afterend', banner);
    }
    banner.textContent = text;
  }

  function getForcedThemeId() {
    const active = currentCatalog && currentCatalog.activeTheme;
    return active || 'none';
  }

  function applyForcedTheme() {
    const cleanId = getForcedThemeId();
    document.documentElement.setAttribute('data-seasonal-theme', cleanId);

    clearAppliedVariables();
    clearSiteIconsTheme();
    stopEffect();

    const themes = (currentCatalog && currentCatalog.themes) || {};
    const themeObj = themes[cleanId];
    if (!cleanId || cleanId === 'none' || !themeObj || themeObj.enabled === false) {
      updateBanner(null);
      return;
    }

    const isDark = document.body.classList.contains('dark-mode');
    const vars = isDark ? (themeObj.dark || {}) : (themeObj.light || {});
    Object.entries(vars).forEach(([k, v]) => {
      document.documentElement.style.setProperty(k, v);
    });

    applySiteIconsTheme(themeObj);
    updateBanner(themeObj);
    startEffect(themeObj.effect || 'none');
  }

  async function initSharedThemes(customUrl) {
    const url = customUrl || window.SHARED_THEMES_URL || DEFAULT_THEMES_URL;
    try {
      const cached = localStorage.getItem(STORAGE_CACHE_KEY);
      if (cached) currentCatalog = JSON.parse(cached);
    } catch (_) {}

    try {
      const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        currentCatalog = await res.json();
        localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(currentCatalog));
      }
    } catch (_) {}

    applyForcedTheme();

    const bodyObserver = new MutationObserver(() => applyForcedTheme());
    bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    const sitesContainer = document.getElementById('ourSitesGrid') || document.body;
    const sitesObserver = new MutationObserver(() => {
      const active = getForcedThemeId();
      if (active && active !== 'none' && currentCatalog && currentCatalog.themes && currentCatalog.themes[active]) {
        applySiteIconsTheme(currentCatalog.themes[active]);
      }
    });
    sitesObserver.observe(sitesContainer, { childList: true, subtree: true });
  }

  window.SharedSeasonalThemes = { init: initSharedThemes, apply: applyForcedTheme };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initSharedThemes());
  } else {
    initSharedThemes();
  }
})();
