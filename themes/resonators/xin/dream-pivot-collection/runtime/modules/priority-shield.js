// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: priorityShield
// Ensures Dream Pivot wallpapers and theme tokens take precedence over Obsidian Prism
// (specifically overriding optics-css.js line 183 which hides plugin-theme-home-wallpaper).
// Reference: Obsidian Prism (https://github.com/RMvdesi/obsidian-prism), GPL-3.0-only.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STYLE_ID = 'dp-mod-priority-shield';
  const PRESETS = {
    violet: {
      bg: '#141526',
      fg: '#ECEEF9',
      primary: '#E86A78',
      primaryFg: '#141526',
      card: '#232544',
      sidebar: '#1B1D36',
      border: 'rgba(181, 184, 232, 0.16)',
      cardBorder: 'rgba(216, 164, 232, 0.22)',
      link: '#9CC8FF',
      codeFg: '#F2A8B4',
    },
    amber: {
      bg: '#1A1614',
      fg: '#F4ECE2',
      primary: '#F0B659',
      primaryFg: '#1A1614',
      card: '#332B25',
      sidebar: '#2A2420',
      border: 'rgba(232, 212, 184, 0.16)',
      cardBorder: 'rgba(240, 182, 89, 0.22)',
      link: '#F5C675',
      codeFg: '#F5CB82',
    },
  };

  function buildCss(presetKey) {
    const p = PRESETS[presetKey] || PRESETS.violet;
    // Higher specificity (3 IDs via :not(#_dp*)) than Obsidian Prism's WP_2 / accentTone rules
    // so native Dream Pivot wallpapers stay visible and Dream Pivot tokens always win while active.
    const ROOT = 'html[data-dream-pivot-active="1"][data-dream-pivot-priority="1"]:not(#_dp1):not(#_dp2):not(#_dp3)';
    return [
      `${ROOT} {`,
      `  --background: ${p.bg} !important;`,
      `  --foreground: ${p.fg} !important;`,
      `  --primary: ${p.primary} !important;`,
      `  --primary-foreground: ${p.primaryFg} !important;`,
      `  --ring: ${p.primary} !important;`,
      `  --card: ${p.card} !important;`,
      `  --card-border: ${p.cardBorder} !important;`,
      `  --sidebar: ${p.sidebar} !important;`,
      `  --border: ${p.border} !important;`,
      `  --dp-bg: ${p.bg};`,
      `  --dp-fg: ${p.fg};`,
      `  --dp-primary: ${p.primary};`,
      `  --dp-primary-fg: ${p.primaryFg};`,
      `  --dp-card: ${p.card};`,
      `  --dp-sidebar: ${p.sidebar};`,
      `  --dp-border: ${p.border};`,
      `  --dp-card-border: ${p.cardBorder};`,
      `  --dp-link: ${p.link};`,
      `  --dp-code-fg: ${p.codeFg};`,
      `  --ag-prism-bg-canvas: ${p.bg} !important;`,
      `  --ag-prism-bg-card: ${p.card} !important;`,
      `  --ag-prism-text-primary: ${p.fg} !important;`,
      `  --ag-prism-accent: ${p.primary} !important;`,
      `  --ag-prism-accent-border: ${p.cardBorder} !important;`,
      '}',
      `${ROOT} [data-testid="plugin-theme-home-wallpaper"],`,
      `${ROOT}[data-ag-prism-wallpaper="on"] [data-testid="plugin-theme-home-wallpaper"],`,
      `${ROOT} [data-testid="plugin-theme-chat-wallpaper"] {`,
      '  display: block !important;',
      '  visibility: visible !important;',
      '  pointer-events: none !important;',
      '}',
      `${ROOT} [data-testid="plugin-theme-home-wallpaper"] img,`,
      `${ROOT} [data-testid="plugin-theme-chat-wallpaper"] img {`,
      '  display: block !important;',
      '  visibility: visible !important;',
      '  object-fit: cover !important;',
      '  object-position: center !important;',
      '}',
      // When Dream Pivot priority shield is on, hide Obsidian Prism's competing wallpaper canvas if active
      `${ROOT} #ag-prism-wallpaper-root {`,
      '  display: none !important;',
      '  opacity: 0 !important;',
      '  visibility: hidden !important;',
      '}',
    ].join('\n');
  }

  function ensureStyle(css) {
    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      el.setAttribute('data-dp-module', 'priorityShield');
      (document.head || document.documentElement).appendChild(el);
    }
    el.textContent = css;
  }

  const mod = {
    name: 'priorityShield',
    mount(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-priority', '1');
      ensureStyle(buildCss(ctx.preset));
    },
    update(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-priority', '1');
      ensureStyle(buildCss(ctx.preset));
    },
    destroy() {
      document.documentElement.removeAttribute('data-dream-pivot-priority');
      const el = document.getElementById(STYLE_ID);
      if (el) el.remove();
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.priorityShield = mod;
})(typeof window !== 'undefined' ? window : globalThis);
