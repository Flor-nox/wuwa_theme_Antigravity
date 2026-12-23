// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: wallpaperEnhance
// Dual-layer seamless character framing (blurred cover ambient fill + crisp feather-masked foreground
// character kept cleanly above the composer so hands/core focal details remain visible).
// Zero stretching, live Home/Chat opacity, live framing height, and automatic yield to native wallpaper.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STYLE_ID = 'dp-mod-wallpaper-enhance';
  const BACKDROP_ID = 'dp-wallpaper-backdrop';
  const FILL_ID = 'dp-wallpaper-fill';
  const IMG_ID = 'dp-wallpaper-img';
  const SCRIM_ID = 'dp-wallpaper-scrim';
  let navWatcher = null;
  let lastPath = '';
  let lastHome = null;
  let currentCtx = null;

  const PRESET_BG = {
    violet: { hex: '#141526', rgb: '20, 21, 38' },
    amber: { hex: '#1A1614', rgb: '26, 22, 20' },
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
      root.innerHTML = `<img id="${FILL_ID}" alt="" decoding="async" /><img id="${IMG_ID}" alt="" decoding="async" /><div id="${SCRIM_ID}"></div>`;
      document.body.prepend(root);
    }

    const fill = document.getElementById(FILL_ID);
    const img = document.getElementById(IMG_ID);
    if (fill && fill.getAttribute('data-dp-preset') !== preset) {
      fill.setAttribute('data-dp-preset', preset);
      fill.src = src;
    }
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
    const bg = PRESET_BG[preset];
    const wp = ctx.config?.wallpaper || {};
    const homeOp = clamp(wp.homeOpacity, 0.05, 1, 0.70);
    const chatOp = clamp(wp.chatOpacity, 0.05, 1, 0.35);
    const chatScale = clamp(wp.chatScale, 0.60, 1.05, 1.00);
    const chatBlur = clamp(wp.chatBlurPx, 0, 20, 0);
    const home = isHomeView();
    const activeOp = home ? homeOp : chatOp;
    const activeBlur = chatBlur;
    const fgHeightPct = Math.round(chatScale * 100);
    const fgTopPx = 12;

    const lines = [
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] {',
      `  --dp-wp-home-opacity: ${homeOp.toFixed(2)};`,
      `  --dp-wp-chat-opacity: ${chatOp.toFixed(2)};`,
      `  --dp-wp-chat-scale: ${chatScale.toFixed(2)};`,
      `  --dp-wp-chat-blur: ${chatBlur}px;`,
      `  --dp-wp-active-opacity: ${activeOp.toFixed(2)};`,
      `  --dp-wp-base-bg: ${bg.hex};`,
      '}',
      // Native host wallpaper styling (when mounted by Antigravity)
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-home-wallpaper"] {',
      '  opacity: var(--dp-wp-home-opacity) !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-chat-wallpaper"] {',
      '  opacity: var(--dp-wp-chat-opacity) !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-home-wallpaper"] img,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-chat-wallpaper"] img {',
      '  width: 100% !important;',
      '  height: 100% !important;',
      '  object-fit: cover !important;',
      '  object-position: center 22% !important;',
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
        `  background-color: ${bg.hex};`,
        '}',
        // Layer 1: full-bleed heavily blurred ambient fill so edges never show hard bars
        `#${FILL_ID} {`,
        '  position: absolute;',
        '  inset: -28px;',
        '  width: calc(100% + 56px);',
        '  height: calc(100% + 56px);',
        '  object-fit: cover;',
        '  object-position: center 35%;',
        '  filter: blur(28px) saturate(1.18) brightness(0.70);',
        `  opacity: ${(activeOp * 0.62).toFixed(3)};`,
        '  transform: translateZ(0);',
        '}',
        // Layer 2: crisp aspect-preserved foreground framed ABOVE the composer so hands stay visible
        `#${IMG_ID} {`,
        '  position: absolute;',
        '  left: 50%;',
        `  top: ${fgTopPx}px;`,
        '  transform: translateX(-50%) translateZ(0);',
        '  width: auto;',
        '  max-width: 100%;',
        `  height: ${fgHeightPct}%;`,
        '  object-fit: contain;',
        '  object-position: center top;',
        `  opacity: ${activeOp.toFixed(2)};`,
        activeBlur > 0 ? `  filter: blur(${activeBlur}px);` : '  filter: none;',
        // Seamless radial/vertical feathering melts foreground into blurred fill with zero hard seams
        '  -webkit-mask-image: linear-gradient(to right, transparent 0%, #000 10%, #000 90%, transparent 100%), linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%);',
        '  -webkit-mask-composite: source-in;',
        '  mask-image: linear-gradient(to right, transparent 0%, #000 10%, #000 90%, transparent 100%), linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%);',
        '  mask-composite: intersect;',
        '}',
        // Soft edge vignette (no hard horizontal cut anywhere near the composer!)
        `#${SCRIM_ID} {`,
        '  position: absolute;',
        '  inset: 0;',
        `  background: radial-gradient(88% 82% at 50% 42%, transparent 25%, rgba(${bg.rgb}, 0.32) 100%);`,
        '  pointer-events: none;',
        '}',
        // Clear opaque shell wrappers AND remove the dark seam behind the composer wrapper
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] body {',
        `  background-color: ${bg.hex} !important;`,
        '}',
        // Keep ONLY #root above the backdrop — never touch custom-window-controls, portals, dialogs, or tooltips!
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] body > #root {',
        '  position: relative;',
        '  z-index: 1;',
        '}',
        // Keep the top-right window controls area seamless with the background wallpaper
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="window-controls-reserve"],',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="pane-titlebar-toolbar"] > div.relative.flex {',
        '  background: transparent !important;',
        '  background-color: transparent !important;',
        '}',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .agy-shell,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .agy-inset-shell,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .agy-sheet,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .agy-home,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .browser-hole-opaque > .flex-1.min-h-0.flex.flex-col,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-main-content-body],',
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] .surface-composer {',
        '  background: transparent !important;',
        '  background-color: transparent !important;',
        '  background-image: none !important;',
        '}',
        // Eliminate abrupt bottom gradient band on conversation scroll wrapper
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="conversation-view"] > div {',
        '  background-color: transparent !important;',
        '  background-image: none !important;',
        '}',
        // Remove the 48px pointer-events-none bottom fade bar (linear-gradient to solid bg) directly above composer
        'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="conversation-view"] div.absolute.bottom-0.z-10.pointer-events-none {',
        '  background: none !important;',
        '  background-image: none !important;',
        '  display: none !important;',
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
    lastHome = isHomeView();
  }

  function startNavWatcher() {
    if (navWatcher) return;
    navWatcher = setInterval(() => {
      if (!currentCtx) return;
      const p = location.pathname || '/';
      const h = isHomeView();
      if (p !== lastPath || h !== lastHome) render(currentCtx);
    }, 250);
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
