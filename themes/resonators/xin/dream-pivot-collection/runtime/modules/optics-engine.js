// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: optics
// Dual-preset optical glass system redesigned for Mystic Violet & Golden Amber palettes.
// Visual concept inspired by Obsidian Prism (https://github.com/RMvdesi/obsidian-prism), GPL-3.0-only.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STYLE_ID = 'dp-mod-optics';
  const PALETTES = {
    violet: {
      glassBg: 'rgba(29, 31, 54, 0.72)',
      glassComposer: 'rgba(25, 27, 48, 0.78)',
      glassSidebar: 'rgba(16, 17, 32, 0.76)',
      rimGradient: 'linear-gradient(90deg, rgba(232, 106, 120, 0.85), rgba(211, 155, 242, 0.80), rgba(156, 200, 255, 0.82))',
      hairline: 'rgba(216, 164, 232, 0.22)',
      sheen: 'rgba(236, 238, 249, 0.08)',
      glowColorA: 'rgba(232, 106, 120, 0.20)',
      glowColorB: 'rgba(156, 200, 255, 0.14)',
      shadow: '0 10px 28px rgba(8, 9, 20, 0.45)',
    },
    amber: {
      glassBg: 'rgba(38, 32, 28, 0.74)',
      glassComposer: 'rgba(33, 27, 24, 0.80)',
      glassSidebar: 'rgba(20, 17, 15, 0.78)',
      rimGradient: 'linear-gradient(90deg, rgba(240, 182, 89, 0.88), rgba(247, 210, 139, 0.80), rgba(158, 202, 160, 0.78))',
      hairline: 'rgba(240, 182, 89, 0.22)',
      sheen: 'rgba(244, 236, 226, 0.07)',
      glowColorA: 'rgba(240, 182, 89, 0.19)',
      glowColorB: 'rgba(158, 202, 160, 0.12)',
      shadow: '0 10px 28px rgba(10, 7, 5, 0.48)',
    },
  };

  function clamp(num, min, max, fallback) {
    const n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function buildCss(ctx) {
    const p = PALETTES[ctx.preset] || PALETTES.violet;
    const opt = ctx.config?.optics || {};
    const blurPx = clamp(opt.glassBlurPx, 0, 32, 16);
    const intensity = clamp(opt.intensity, 0, 1, 0.72);
    const rimGlow = opt.rimGlow !== false;
    const ambientAura = opt.ambientAura !== false;
    const smoothMotion = opt.smoothMotion !== false;

    const lines = [
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] {',
      `  --dp-glass-blur: ${blurPx}px;`,
      `  --dp-glass-bg: ${p.glassBg};`,
      `  --dp-glass-composer: ${p.glassComposer};`,
      `  --dp-glass-sidebar: ${p.glassSidebar};`,
      `  --dp-rim-gradient: ${p.rimGradient};`,
      `  --dp-hairline: ${p.hairline};`,
      `  --dp-sheen: ${p.sheen};`,
      `  --dp-aura-a: ${p.glowColorA};`,
      `  --dp-aura-b: ${p.glowColorB};`,
      `  --dp-shadow: ${p.shadow};`,
      `  --dp-optics-intensity: ${intensity.toFixed(2)};`,
      '}',
      // Smoked faceted glass composer card
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card {',
      '  position: relative;',
      '  background: var(--dp-glass-composer) !important;',
      '  backdrop-filter: blur(var(--dp-glass-blur)) saturate(126%);',
      '  -webkit-backdrop-filter: blur(var(--dp-glass-blur)) saturate(126%);',
      '  border: 1px solid var(--dp-hairline) !important;',
      '  box-shadow: inset 0 1px 0 var(--dp-sheen), var(--dp-shadow) !important;',
      '}',
      // Frosted user bubbles & artifact/plan cards
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="user-message-bubble"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .agy-user-bubble,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
      '  background: var(--dp-glass-bg) !important;',
      '  backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.75)) saturate(122%);',
      '  -webkit-backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.75)) saturate(122%);',
      '  border: 1px solid var(--dp-hairline) !important;',
      '  box-shadow: inset 0 1px 0 var(--dp-sheen), 0 6px 18px rgba(0, 0, 0, 0.28) !important;',
      '}',
      // Subtle translucent sidebar glass
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] aside.bg-sidebar,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-list-sidebar"] {',
      '  background: var(--dp-glass-sidebar) !important;',
      '  backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.65)) saturate(118%);',
      '  -webkit-backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.65)) saturate(118%);',
      '}',
    ];

    if (rimGlow) {
      lines.push(
        // Dual-tone prism top rim accent on composer card
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card::before {',
        '  content: "";',
        '  position: absolute;',
        '  left: 14px;',
        '  right: 14px;',
        '  top: -1px;',
        '  height: 1.5px;',
        '  border-radius: 999px;',
        '  pointer-events: none;',
        '  background: var(--dp-rim-gradient);',
        '  opacity: calc(0.55 + var(--dp-optics-intensity) * 0.40);',
        '}'
      );
    }

    if (ambientAura) {
      lines.push(
        // Subtle dual-harmonic ambient glow behind composer focus area
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card:focus-within {',
        '  box-shadow: inset 0 1px 0 var(--dp-sheen), 0 0 0 1px var(--dp-hairline), 0 14px 36px -8px var(--dp-aura-a), 0 0 42px -12px var(--dp-aura-b) !important;',
        '}'
      );
    }

    if (smoothMotion) {
      lines.push(
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
        '  transition: background-color 220ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1);',
        '}',
        '@media (prefers-reduced-motion: reduce) {',
        '  html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card,',
        '  html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
        '  html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
        '    transition: none !important;',
        '  }',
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
      el.setAttribute('data-dp-module', 'optics');
      (document.head || document.documentElement).appendChild(el);
    }
    el.textContent = css;
  }

  const mod = {
    name: 'optics',
    mount(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-optics', '1');
      ensureStyle(buildCss(ctx));
    },
    update(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-optics', '1');
      ensureStyle(buildCss(ctx));
    },
    destroy() {
      document.documentElement.removeAttribute('data-dream-pivot-optics');
      const el = document.getElementById(STYLE_ID);
      if (el) el.remove();
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.optics = mod;
})(typeof window !== 'undefined' ? window : globalThis);
