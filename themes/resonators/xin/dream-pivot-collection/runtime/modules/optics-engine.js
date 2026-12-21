// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: optics
// Flowing dual-theme optical glass system redesigned for Mystic Violet & Golden Amber.
// Features:
//   1. Rotating conic-gradient liquid prism rim around composer (CSS @property --dp-angle)
//   2. Mouse-reactive specular refraction sheen across composer card (rAF throttled)
//   3. Dual-harmonic gently drifting ambient aurora orbs behind UI chrome
//   4. Ultra-clean translucent smoked glass composer & cards with zero hard seams
//   5. Full @media (prefers-reduced-motion: reduce) accessibility support
// Optical choreography inspired by Obsidian Prism (https://github.com/RMvdesi/obsidian-prism), GPL-3.0-only.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STYLE_ID = 'dp-mod-optics';
  const AURORA_ID = 'dp-aurora-layer';
  let ptrMoveHandler = null;
  let ptrLeaveHandler = null;
  let rafId = 0;
  let lastX = 0;
  let lastY = 0;

  const PALETTES = {
    violet: {
      // Translucent smoked indigo so artwork softly shines right through composer & cards
      glassBg: 'rgba(22, 24, 44, 0.56)',
      glassComposer: 'rgba(20, 22, 40, 0.52)',
      glassSidebar: 'rgba(14, 15, 28, 0.62)',
      // Flowing conic prism rim palette: Crimson -> Lavender -> Ice-Blue -> Rose -> Crimson
      c1: '#E86A78',
      c2: '#D39BF2',
      c3: '#9CC8FF',
      c4: '#F5B5C5',
      hairline: 'rgba(216, 164, 232, 0.24)',
      sheen: 'rgba(236, 238, 249, 0.11)',
      specRgb: '236, 228, 255',
      auraA: 'rgba(232, 106, 120, 0.22)',
      auraB: 'rgba(156, 200, 255, 0.18)',
      auraC: 'rgba(211, 155, 242, 0.14)',
      shadow: '0 12px 34px rgba(8, 9, 20, 0.42)',
    },
    amber: {
      // Translucent smoked espresso so warm lantern artwork softly shines through
      glassBg: 'rgba(32, 26, 22, 0.58)',
      glassComposer: 'rgba(28, 22, 19, 0.54)',
      glassSidebar: 'rgba(18, 15, 13, 0.64)',
      // Flowing conic prism rim palette: Amber Gold -> Champagne -> Sage Jade -> Vermilion -> Amber Gold
      c1: '#F0B659',
      c2: '#F7D28B',
      c3: '#9ECAA0',
      c4: '#F39A7E',
      hairline: 'rgba(240, 182, 89, 0.25)',
      sheen: 'rgba(244, 236, 226, 0.10)',
      specRgb: '255, 241, 210',
      auraA: 'rgba(240, 182, 89, 0.21)',
      auraB: 'rgba(158, 202, 160, 0.15)',
      auraC: 'rgba(243, 154, 126, 0.14)',
      shadow: '0 12px 34px rgba(10, 7, 5, 0.46)',
    },
  };

  function clamp(num, min, max, fallback) {
    const n = Number(num);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function ensureAuroraLayer() {
    let el = document.getElementById(AURORA_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = AURORA_ID;
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('data-dp-i18n-ignore', '1');
      el.innerHTML = '<span class="dp-orb dp-orb-a"></span><span class="dp-orb dp-orb-b"></span><span class="dp-orb dp-orb-c"></span>';
    }
    const wp = document.getElementById('dp-wallpaper-backdrop');
    if (wp && wp.parentNode) {
      wp.after(el);
    } else if (!el.isConnected) {
      document.body.prepend(el);
    }
    return el;
  }

  function removeAuroraLayer() {
    const el = document.getElementById(AURORA_ID);
    if (el) el.remove();
  }

  function buildCss(ctx) {
    const p = PALETTES[ctx.preset] || PALETTES.violet;
    const opt = ctx.config?.optics || {};
    const blurPx = clamp(opt.glassBlurPx, 0, 32, 18);
    const intensity = clamp(opt.intensity, 0, 1, 0.80);
    const rimGlow = opt.rimGlow !== false;
    const ambientAura = opt.ambientAura !== false;
    const smoothMotion = opt.smoothMotion !== false;

    const lines = [
      // CSS typed custom property allows GPU-accelerated smooth conic-gradient rotation
      '@property --dp-angle {',
      '  syntax: "<angle>";',
      '  initial-value: 0deg;',
      '  inherits: false;',
      '}',
      '@keyframes dp-prism-spin {',
      '  0%   { --dp-angle: 0deg; }',
      '  100% { --dp-angle: 360deg; }',
      '}',
      '@keyframes dp-orb-drift-a {',
      '  0%   { transform: translate3d(-6%, 8%, 0) scale(1); }',
      '  50%  { transform: translate3d(8%, -4%, 0) scale(1.12); }',
      '  100% { transform: translate3d(-2%, 4%, 0) scale(0.96); }',
      '}',
      '@keyframes dp-orb-drift-b {',
      '  0%   { transform: translate3d(6%, -6%, 0) scale(1.04); }',
      '  50%  { transform: translate3d(-8%, 6%, 0) scale(0.94); }',
      '  100% { transform: translate3d(4%, 2%, 0) scale(1.08); }',
      '}',
      '@keyframes dp-sheen-sweep {',
      '  0%   { background-position: 0% 50%; }',
      '  100% { background-position: 200% 50%; }',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] {',
      `  --dp-glass-blur: ${blurPx}px;`,
      `  --dp-glass-bg: ${p.glassBg};`,
      `  --dp-glass-composer: ${p.glassComposer};`,
      `  --dp-glass-sidebar: ${p.glassSidebar};`,
      `  --dp-hairline: ${p.hairline};`,
      `  --dp-sheen: ${p.sheen};`,
      `  --dp-spec-rgb: ${p.specRgb};`,
      `  --dp-aura-a: ${p.auraA};`,
      `  --dp-aura-b: ${p.auraB};`,
      `  --dp-aura-c: ${p.auraC};`,
      `  --dp-shadow: ${p.shadow};`,
      `  --dp-optics-intensity: ${intensity.toFixed(2)};`,
      `  --dp-c1: ${p.c1};`,
      `  --dp-c2: ${p.c2};`,
      `  --dp-c3: ${p.c3};`,
      `  --dp-c4: ${p.c4};`,
      '}',
      // Keep outer .surface-composer wrapper completely transparent (no opaque halo / hard box seam!)
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer {',
      '  position: relative;',
      '  background: transparent !important;',
      '  border: 0 !important;',
      '  box-shadow: none !important;',
      '  padding: 0 !important;',
      '}',
      // Smoked translucent crystal composer card
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card {',
      '  position: relative;',
      '  background: radial-gradient(320px circle at var(--dp-ptr-x, 50%) var(--dp-ptr-y, 0%), rgba(var(--dp-spec-rgb), var(--dp-ptr-alpha, 0)), transparent 65%), var(--dp-glass-composer) !important;',
      '  backdrop-filter: blur(var(--dp-glass-blur)) saturate(135%);',
      '  -webkit-backdrop-filter: blur(var(--dp-glass-blur)) saturate(135%);',
      '  border: 1px solid var(--dp-hairline) !important;',
      '  box-shadow: inset 0 1px 0 var(--dp-sheen), var(--dp-shadow) !important;',
      '}',
      // Translucent user bubbles & artifact/plan cards
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="user-message-bubble"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .agy-user-bubble,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
      '  background: var(--dp-glass-bg) !important;',
      '  backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.72)) saturate(126%);',
      '  -webkit-backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.72)) saturate(126%);',
      '  border: 1px solid var(--dp-hairline) !important;',
      '  box-shadow: inset 0 1px 0 var(--dp-sheen), 0 6px 18px rgba(0, 0, 0, 0.24) !important;',
      '}',
      // Frosted translucent left sidebar
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] aside.bg-sidebar,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-list-sidebar"] {',
      '  background: var(--dp-glass-sidebar) !important;',
      '  backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.65)) saturate(122%);',
      '  -webkit-backdrop-filter: blur(calc(var(--dp-glass-blur) * 0.65)) saturate(122%);',
      '}',
    ];

    if (rimGlow) {
      lines.push(
        // Flowing 1.5px conic-gradient prism rim encircling the composer card
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card::before {',
        '  content: "";',
        '  position: absolute;',
        '  inset: -1px;',
        '  padding: 1.5px;',
        '  border-radius: inherit;',
        '  pointer-events: none;',
        '  background: conic-gradient(from var(--dp-angle), var(--dp-c1), var(--dp-c2), var(--dp-c3), var(--dp-c4), var(--dp-c1));',
        '  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  -webkit-mask-composite: xor;',
        '  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  mask-composite: exclude;',
        '  opacity: calc(0.42 + var(--dp-optics-intensity) * 0.42);',
        '  animation: dp-prism-spin 7.5s linear infinite;',
        '}',
        // Brighter crystal flow + soft colored outer aura on focus
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card:focus-within::before {',
        '  opacity: 0.96;',
        '  animation-duration: 4.5s;',
        '}',
        // Subtle animated top-edge shimmer highlight on composer
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card::after {',
        '  content: "";',
        '  position: absolute;',
        '  left: 16px;',
        '  right: 16px;',
        '  top: 0;',
        '  height: 1px;',
        '  pointer-events: none;',
        '  background: linear-gradient(90deg, transparent, var(--dp-c2), rgba(255,255,255,0.8), var(--dp-c3), transparent);',
        '  background-size: 200% 100%;',
        '  opacity: 0.65;',
        '  animation: dp-sheen-sweep 5.5s linear infinite;',
        '}'
      );
    }

    if (ambientAura) {
      lines.push(
        `#${AURORA_ID} {`,
        '  position: fixed;',
        '  inset: 0;',
        '  z-index: 0;',
        '  overflow: hidden;',
        '  pointer-events: none;',
        '  mix-blend-mode: screen;',
        '}',
        `#${AURORA_ID} .dp-orb {`,
        '  position: absolute;',
        '  border-radius: 50%;',
        '  filter: blur(78px);',
        '  will-change: transform;',
        '  pointer-events: none;',
        `  opacity: ${(0.45 + intensity * 0.45).toFixed(2)};`,
        '}',
        `#${AURORA_ID} .dp-orb-a {`,
        '  width: 44vw; height: 34vh;',
        '  left: 20%; bottom: -12vh;',
        '  background: radial-gradient(circle, var(--dp-aura-a), transparent 70%);',
        '  animation: dp-orb-drift-a 16s ease-in-out infinite alternate;',
        '}',
        `#${AURORA_ID} .dp-orb-b {`,
        '  width: 38vw; height: 32vh;',
        '  right: 6%; bottom: -8vh;',
        '  background: radial-gradient(circle, var(--dp-aura-b), transparent 70%);',
        '  animation: dp-orb-drift-b 21s ease-in-out infinite alternate;',
        '}',
        `#${AURORA_ID} .dp-orb-c {`,
        '  width: 30vw; height: 26vh;',
        '  left: 8%; top: -8vh;',
        '  background: radial-gradient(circle, var(--dp-aura-c), transparent 70%);',
        '  animation: dp-orb-drift-a 25s ease-in-out infinite alternate-reverse;',
        '}',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card:focus-within {',
        '  box-shadow: inset 0 1px 0 var(--dp-sheen), 0 0 0 1px var(--dp-hairline), 0 16px 40px -10px var(--dp-aura-a), 0 0 48px -14px var(--dp-aura-b) !important;',
        '}'
      );
    }

    if (smoothMotion) {
      lines.push(
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
        '  transition: background-color 220ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms cubic-bezier(0.22, 1, 0.36, 1);',
        '}'
      );
    }

    lines.push(
      '@media (prefers-reduced-motion: reduce) {',
      '  html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card::before,',
      '  html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card::after,',
      `  #${AURORA_ID} .dp-orb {`,
      '    animation: none !important;',
      '  }',
      '}'
    );

    return lines.join('\n');
  }

  function bindPointerSheen() {
    if (ptrMoveHandler) return;
    ptrMoveHandler = (ev) => {
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const card = document.querySelector('.surface-composer-card');
        if (!card) return;
        const r = card.getBoundingClientRect();
        const inside = lastX >= r.left - 80 && lastX <= r.right + 80 && lastY >= r.top - 80 && lastY <= r.bottom + 80;
        if (!inside) {
          card.style.setProperty('--dp-ptr-alpha', '0');
          return;
        }
        card.style.setProperty('--dp-ptr-x', `${Math.round(lastX - r.left)}px`);
        card.style.setProperty('--dp-ptr-y', `${Math.round(lastY - r.top)}px`);
        card.style.setProperty('--dp-ptr-alpha', '0.16');
      });
    };
    ptrLeaveHandler = () => {
      const card = document.querySelector('.surface-composer-card');
      if (card) card.style.setProperty('--dp-ptr-alpha', '0');
    };
    window.addEventListener('pointermove', ptrMoveHandler, { passive: true });
    document.addEventListener('mouseleave', ptrLeaveHandler, { passive: true });
  }

  function unbindPointerSheen() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (ptrMoveHandler) {
      window.removeEventListener('pointermove', ptrMoveHandler);
      ptrMoveHandler = null;
    }
    if (ptrLeaveHandler) {
      document.removeEventListener('mouseleave', ptrLeaveHandler);
      ptrLeaveHandler = null;
    }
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
      if (ctx.config?.optics?.ambientAura !== false) ensureAuroraLayer();
      else removeAuroraLayer();
      ensureStyle(buildCss(ctx));
      bindPointerSheen();
    },
    update(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-optics', '1');
      if (ctx.config?.optics?.ambientAura !== false) ensureAuroraLayer();
      else removeAuroraLayer();
      ensureStyle(buildCss(ctx));
      bindPointerSheen();
    },
    destroy() {
      unbindPointerSheen();
      removeAuroraLayer();
      document.documentElement.removeAttribute('data-dream-pivot-optics');
      const el = document.getElementById(STYLE_ID);
      if (el) el.remove();
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.optics = mod;
})(typeof window !== 'undefined' ? window : globalThis);
