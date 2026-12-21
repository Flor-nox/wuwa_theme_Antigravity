// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: wallpaperEnhance
// Live centered cover wallpaper controls (independent Home / Chat opacity & chat blur).
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STYLE_ID = 'dp-mod-wallpaper-enhance';

  function clamp(num, min, max, fallback) {
    const n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function buildCss(ctx) {
    const wp = ctx.config?.wallpaper || {};
    const homeOp = clamp(wp.homeOpacity, 0.05, 1, 0.55);
    const chatOp = clamp(wp.chatOpacity, 0.05, 1, 0.22);
    const chatBlur = clamp(wp.chatBlurPx, 0, 20, 0);

    return [
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] {',
      `  --dp-wp-home-opacity: ${homeOp.toFixed(2)};`,
      `  --dp-wp-chat-opacity: ${chatOp.toFixed(2)};`,
      `  --dp-wp-chat-blur: ${chatBlur}px;`,
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-home-wallpaper"] {',
      '  opacity: var(--dp-wp-home-opacity) !important;',
      '  transition: opacity 240ms ease-out;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-home-wallpaper"] img {',
      '  width: 100% !important;',
      '  height: 100% !important;',
      '  object-fit: cover !important;',
      '  object-position: center center !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-chat-wallpaper"] {',
      '  opacity: var(--dp-wp-chat-opacity) !important;',
      '  transition: opacity 240ms ease-out;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-wp="1"] [data-testid="plugin-theme-chat-wallpaper"] img {',
      '  width: 100% !important;',
      '  height: 100% !important;',
      '  object-fit: cover !important;',
      '  object-position: center center !important;',
      chatBlur > 0 ? '  filter: blur(var(--dp-wp-chat-blur));' : '  filter: none;',
      '}',
    ].join('\n');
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

  const mod = {
    name: 'wallpaperEnhance',
    mount(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-wp', '1');
      ensureStyle(buildCss(ctx));
    },
    update(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-wp', '1');
      ensureStyle(buildCss(ctx));
    },
    destroy() {
      document.documentElement.removeAttribute('data-dream-pivot-wp');
      const el = document.getElementById(STYLE_ID);
      if (el) el.remove();
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.wallpaperEnhance = mod;
})(typeof window !== 'undefined' ? window : globalThis);
