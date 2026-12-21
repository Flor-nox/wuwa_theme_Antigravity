// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: wallpaperEnhance
// Guaranteed centered cover wallpaper backdrop (Home & Chat) with live opacity / blur controls.
// Automatically styles native Antigravity theme wallpaper elements when mounted, and provides
// an isolated #dp-wallpaper-backdrop fallback when the host omits them on conversation views.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STYLE_ID = 'dp-mod-wallpaper-enhance';
  const BACKDROP_ID = 'dp-wallpaper-backdrop';
  const IMG_ID = 'dp-wallpaper-img';
  const SCRIM_ID = 'dp-wallpaper-scrim';
  let navWatcher = null;
  let lastPath = '';
  let currentCtx = null;

  const PRESET_BG = {
    violet: '#141526',
    amber: '#1A1614',
  };

  function clamp(num, min, max, fallback) {
    const n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function isHomeView() {
    const p = location.pathname || '/';
    return p === '/' || p === '/home' || p === '/new' || Boolean(document.querySelector('.agy-home,[data-ag-cs-home-sheet="1"]'));
  }

  function hasNativeWallpaper() {
    return Boolean(document.querySelector('[data-testid="plugin-theme-home-wallpaper"] img, [data-testid="plugin-theme-chat-wallpaper"] img'));
  }

  function ensureBackdrop(ctx) {
    const preset = ctx.preset === 'amber' ? 'amber' : 'violet';
    const dataMap = global.__dreamPivotWallpapers || {};
    const src = dataMap[preset] || dataMap.violet || dataMap.amber || '';
    if (!src) return false;

    let root = document.getElementById(BACKDROP_ID);
    if (!root) {
      root = document.createElement('div');
      root.id = BACKDROP_ID;
      root.setAttribute('aria-hidden', 'true');
      root.setAttribute('data-dp-i18n-ignore', '1');
      root.innerHTML = `<img id="${IMG_ID}" alt="" decoding="async" /><div id="${SCRIM_ID}"></div>`;
      document.body.prepend(root);
    }

    const img = document.getElementById(IMG_ID);
    if (img && img.getAttribute('data-dp-preset') !== preset) {
      img.setAttribute('data-dp-preset', preset);
      img.src = src;
    }
    return true;
  }

  function removeBackdrop() {
    const el = document.getElementById(BACKDROP_ID);
    if (el) el.remove();
  }

  function buildCss(ctx, useBackdrop) {
    const preset = ctx.preset === 'amber' ? 'amber' : 'violet';
    const baseBg = PRESET_BG[preset];
    const wp = ctx.config?.wallpaper || {};
    const homeOp = clamp(wp.homeOpacity, 0.05, 1, 0.55);
    const chatOp = clamp(wp.chatOpacity, 0.05, 1, 0.22);
    const chatBlur = clamp(wp.chatBlurPx, 0, 20, 0);
    const home = isHomeView();
    const activeOp = home ? homeOp : chatOp;
    const activeBlur = home ? 0 : chatBlur;

    const lines = [
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] {',
      `  --dp-wp-home-opacity: ${homeOp.toFixed(2)};`,
      `  --dp-wp-chat-opacity: ${chatOp.toFixed(2)};`,
      `  --dp-wp-chat-blur: ${chatBlur}px;`,
      `  --dp-wp-active-opacity: ${activeOp.toFixed(2)};`,
      `  --dp-wp-base-bg: ${baseBg};`,
      '}',
      // Native host wallpaper styling (when mounted by Antigravity)
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-home-wallpaper"] {',
      '  opacity: var(--dp-wp-home-opacity) !important;',
      '  transition: opacity 240ms ease-out;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-home-wallpaper"] img,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-chat-wallpaper"] img {',
      '  width: 100% !important;',
      '  height: 100% !important;',
      '  object-fit: cover !important;',
      '  object-position: center center !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-chat-wallpaper"] {',
      '  opacity: var(--dp-wp-chat-opacity) !important;',
      '  transition: opacity 240ms ease-out;',
      '}',
    ];

    if (useBackdrop) {
      lines.push(
        `#${BACKDROP_ID} {`,
        '  position: fixed;',
        '  inset: 0;',
        '  z-index: 0;',
        '  overflow: hidden;',
        '  pointer-events: none;',
        `  background-color: ${baseBg};`,
        '}',
        `#${IMG_ID} {`,
        '  position: absolute;',
        '  inset: 0;',
        '  width: 100%;',
        '  height: 100%;',
        '  object-fit: cover;',
        '  object-position: center center;',
        `  opacity: ${activeOp.toFixed(2)};`,
        activeBlur > 0 ? `  filter: blur(${activeBlur}px);` : '  filter: none;',
        '  transform: translateZ(0);',
        '  transition: opacity 260ms ease-out, filter 220ms ease-out;',
        '}',
        // Soft subtle radial vignette keeping edges deep and readable
        `#${SCRIM_ID} {`,
        '  position: absolute;',
        '  inset: 0;',
        home
          ? `  background: linear-gradient(to bottom, transparent 0%, rgba(${preset === 'amber' ? '26,22,20' : '20,21,38'}, 0.18) 55%, rgba(${preset === 'amber' ? '26,22,20' : '20,21,38'}, 0.72) 100%);`
          : `  background: radial-gradient(75% 75% at 50% 45%, transparent 0%, rgba(${preset === 'amber' ? '26,22,20' : '20,21,38'}, 0.28) 100%);`,
        '  pointer-events: none;',
        '}',
        // Keep the React shell above the backdrop while clearing the 4 exact opaque layers
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] body {',
        `  background-color: ${baseBg} !important;`,
        '}',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] body > div:not(#' + BACKDROP_ID + '):not(#dp-quick-panel-host) {',
        '  position: relative;',
        '  z-index: 1;',
        '}',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .agy-shell,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .agy-inset-shell,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .browser-hole-opaque > .flex-1.min-h-0.flex.flex-col,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-main-content-body] {',
        '  background: transparent !important;',
        '  background-color: transparent !important;',
        '}'
      );
    }

    return lines.join('\n');
  }

  function ensureStyle(css) {
    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      el.setAttribute('data-dp-module', 'wallpaperEnhance');
      (document.head || document.documentElement).appendChild(el);
    }
    el.textContent = css;
  }

  function render(ctx) {
    currentCtx = ctx;
    const nativePresent = hasNativeWallpaper();
    const useBackdrop = !nativePresent && ensureBackdrop(ctx);
    if (nativePresent) removeBackdrop();
    document.documentElement.setAttribute('data-dream-pivot-wp', '1');
    document.documentElement.setAttribute('data-dream-pivot-wp-mode', useBackdrop ? 'backdrop' : 'native');
    ensureStyle(buildCss(ctx, useBackdrop));
    lastPath = location.pathname || '/';
  }

  function startNavWatcher() {
    if (navWatcher) return;
    navWatcher = setInterval(() => {
      if (!currentCtx) return;
      const p = location.pathname || '/';
      if (p !== lastPath) {
        render(currentCtx);
      }
    }, 600);
  }

  const mod = {
    name: 'wallpaperEnhance',
    mount(ctx) {
      render(ctx);
      startNavWatcher();
    },
    update(ctx) {
      render(ctx);
      startNavWatcher();
    },
    destroy() {
      if (navWatcher) {
        clearInterval(navWatcher);
        navWatcher = null;
      }
      currentCtx = null;
      removeBackdrop();
      document.documentElement.removeAttribute('data-dream-pivot-wp');
      document.documentElement.removeAttribute('data-dream-pivot-wp-mode');
      const el = document.getElementById(STYLE_ID);
      if (el) el.remove();
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.wallpaperEnhance = mod;
})(typeof window !== 'undefined' ? window : globalThis);
