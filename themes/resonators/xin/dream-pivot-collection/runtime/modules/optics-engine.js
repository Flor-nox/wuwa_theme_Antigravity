// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: optics
// Clean crystal optics with pointer-proximity localized prism rim glow (inspired by Obsidian Prism
// prism-rim-canvas.js, GPL-3.0-only) and zero matte haze.
//   - At rest: crisp translucent hairline border, seamless against the conversation pane.
//   - On pointer proximity: ONLY the edge segment near the cursor refracts a soft prism light arc.
//   - Live composerOpacity slider (0%..90%) for seamless blending with background art.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STYLE_ID = 'dp-mod-optics';
  const AURORA_ID = 'dp-aurora-layer';
  let ptrMoveHandler = null;
  let ptrLeaveHandler = null;
  let rafId = 0;
  let lastX = -9999;
  let lastY = -9999;

  const PALETTES = {
    violet: {
      rgb: '20, 21, 38',
      cardRgb: '35, 37, 68',
      sidebarRgb: '27, 29, 54',
      // Artwork-matched tonal gradients sampled from 心-暗光.jpg outer edges:
      // Top twilight indigo -> Mid velvet slate -> Bottom misty wisteria-lavender
      sbLeftGrad: 'linear-gradient(175deg, rgba(22, 26, 52, 0.90) 0%, rgba(32, 34, 66, 0.86) 54%, rgba(62, 54, 96, 0.80) 100%)',
      sbRightGrad: 'linear-gradient(185deg, rgba(18, 22, 48, 0.90) 0%, rgba(32, 34, 66, 0.86) 54%, rgba(72, 59, 108, 0.80) 100%)',
      sbEdge: 'rgba(216, 164, 232, 0.22)',
      sbRowHover: 'rgba(181, 184, 232, 0.11)',
      sbRowSelected: 'linear-gradient(90deg, rgba(232, 106, 120, 0.22), rgba(156, 200, 255, 0.08))',
      sbRowSelectedBorder: 'rgba(232, 106, 120, 0.38)',
      sbInputBg: 'rgba(16, 19, 39, 0.56)',
      sbSectionFg: 'rgba(210, 213, 240, 0.72)',
      // Localized prism refraction stops (Crimson -> Lavender -> Ice-Blue)
      c1: '#E86A78',
      c2: '#D39BF2',
      c3: '#9CC8FF',
      hairline: 'rgba(216, 164, 232, 0.22)',
      specRgb: '245, 240, 255',
      auraA: 'rgba(232, 106, 120, 0.14)',
      auraB: 'rgba(156, 200, 255, 0.11)',
    },
    amber: {
      rgb: '26, 22, 20',
      cardRgb: '51, 43, 37',
      sidebarRgb: '42, 36, 32',
      // Artwork-matched tonal gradients sampled from 心-暖光.jpg outer edges:
      // Top warm ink-slate -> Mid smoked walnut-taupe -> Bottom antique sandstone-bronze
      sbLeftGrad: 'linear-gradient(175deg, rgba(36, 33, 33, 0.91) 0%, rgba(52, 45, 39, 0.87) 54%, rgba(88, 72, 58, 0.82) 100%)',
      sbRightGrad: 'linear-gradient(185deg, rgba(32, 29, 30, 0.91) 0%, rgba(52, 45, 39, 0.87) 54%, rgba(98, 80, 62, 0.82) 100%)',
      sbEdge: 'rgba(240, 182, 89, 0.24)',
      sbRowHover: 'rgba(240, 182, 89, 0.11)',
      sbRowSelected: 'linear-gradient(90deg, rgba(240, 182, 89, 0.24), rgba(158, 202, 160, 0.08))',
      sbRowSelectedBorder: 'rgba(240, 182, 89, 0.42)',
      sbInputBg: 'rgba(26, 22, 19, 0.56)',
      sbSectionFg: 'rgba(236, 224, 208, 0.74)',
      // Localized prism refraction stops (Amber Gold -> Champagne -> Sage Jade)
      c1: '#F0B659',
      c2: '#F7D28B',
      c3: '#9ECAA0',
      hairline: 'rgba(240, 182, 89, 0.24)',
      specRgb: '255, 246, 226',
      auraA: 'rgba(240, 182, 89, 0.13)',
      auraB: 'rgba(158, 202, 160, 0.10)',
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
      el.innerHTML = '<span class="dp-orb dp-orb-a"></span><span class="dp-orb dp-orb-b"></span>';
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
    const compOp = clamp(opt.composerOpacity, 0, 0.95, 0.30);
    const rimGlow = opt.rimGlow !== false;
    const ambientAura = opt.ambientAura !== false;
    const smoothMotion = opt.smoothMotion !== false;
    const cardOp = clamp(compOp + 0.18, 0.12, 0.85, 0.34);

    const lines = [
      '@keyframes dp-orb-drift-a {',
      '  0%   { transform: translate3d(-4%, 6%, 0) scale(1); }',
      '  50%  { transform: translate3d(6%, -4%, 0) scale(1.08); }',
      '  100% { transform: translate3d(-2%, 3%, 0) scale(0.97); }',
      '}',
      '@keyframes dp-orb-drift-b {',
      '  0%   { transform: translate3d(4%, -4%, 0) scale(1.02); }',
      '  50%  { transform: translate3d(-6%, 4%, 0) scale(0.96); }',
      '  100% { transform: translate3d(3%, 2%, 0) scale(1.05); }',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] {',
      `  --dp-comp-bg: rgba(${p.rgb}, ${compOp.toFixed(2)});`,
      `  --dp-card-bg: rgba(${p.cardRgb}, ${cardOp.toFixed(2)});`,
      `  --dp-sidebar-bg: rgba(${p.sidebarRgb}, 0.56);`,
      `  --dp-hairline: ${p.hairline};`,
      `  --dp-spec-rgb: ${p.specRgb};`,
      `  --dp-aura-a: ${p.auraA};`,
      `  --dp-aura-b: ${p.auraB};`,
      `  --dp-c1: ${p.c1};`,
      `  --dp-c2: ${p.c2};`,
      `  --dp-c3: ${p.c3};`,
      // Harmonized artwork-matched gradients for BOTH left & right sidebars (replaces flat black slabs)
      `  --dp-sb-left: ${p.sbLeftGrad};`,
      `  --dp-sb-right: ${p.sbRightGrad};`,
      `  --dp-sb-edge: ${p.sbEdge};`,
      `  --dp-sb-hover: ${p.sbRowHover};`,
      `  --dp-sb-sel: ${p.sbRowSelected};`,
      `  --dp-sb-sel-bd: ${p.sbRowSelectedBorder};`,
      `  --dp-sb-input: ${p.sbInputBg};`,
      `  --dp-sb-sec-fg: ${p.sbSectionFg};`,
      '}',
      // Outer wrapper stays 100% transparent — no double frame, no color jump
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer {',
      '  position: relative;',
      '  background: transparent !important;',
      '  border: 0 !important;',
      '  box-shadow: none !important;',
      '  padding: 0 !important;',
      '}',
      // Clean crystal composer card — NO matte blur wash, transparent tint matches conversation pane
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card {',
      '  position: relative;',
      '  background: var(--dp-comp-bg) !important;',
      '  backdrop-filter: none !important;',
      '  -webkit-backdrop-filter: none !important;',
      '  border: 1px solid var(--dp-hairline) !important;',
      '  box-shadow: none !important;',
      '}',
      // Light clean translucent user bubbles & artifact cards (no heavy matte frost)
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="user-message-bubble"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .agy-user-bubble,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
      '  background: var(--dp-card-bg) !important;',
      '  backdrop-filter: none !important;',
      '  -webkit-backdrop-filter: none !important;',
      '  border: 1px solid var(--dp-hairline) !important;',
      '  box-shadow: none !important;',
      '}',
      // Left Sidebar outer surface: seamless twilight/sandstone gradient echoing the artwork's outer edge
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="sidebar-split"] > div:first-child {',
      '  background: var(--dp-sb-left) !important;',
      '  box-shadow: inset -1px 0 0 var(--dp-sb-edge) !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="sidebar-split"] > div:first-child .bg-sidebar {',
      '  background: transparent !important;',
      '  background-color: transparent !important;',
      '}',
      // Right Aux Sidebar outer surface: mirror gradient echoing right edge of the artwork (inset hairline disappears when collapsed)
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child {',
      '  background: var(--dp-sb-right) !important;',
      '  box-shadow: inset 1px 0 0 var(--dp-sb-edge) !important;',
      '}',
      // Clear inner opaque slab wrappers inside right aux sidebar (incl. .flex-grow.basis-0.overflow-hidden!) so gradient shines cleanly
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child .bg-sidebar,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child .bg-background,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child .flex-grow.basis-0.overflow-hidden {',
      '  background: transparent !important;',
      '  background-color: transparent !important;',
      '}',
      // Top tab bar divider inside right aux sidebar
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child [data-testid="side-panel-tab-strip-scroller"] {',
      '  background: transparent !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child .border-b {',
      '  border-bottom-color: var(--dp-sb-edge) !important;',
      '}',
      // Clear inner opaque slab headers inside BOTH sidebars so the gradient flows continuously
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-list-sidebar"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-list-sidebar"] .bg-sidebar,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-list-sidebar"] [data-testid="project-header"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-list-sidebar"] [class*="section-header"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child [class*="section-header"] {',
      '  background: transparent !important;',
      '  background-color: transparent !important;',
      '}',
      // Harmonized sidebar row hover & selected pill matching active theme accent
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-row-sidebar"]:hover:not([data-selected="true"]),',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="sidebar-navigation-items"] button:hover,',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="sidebar-navigation-items"] a:hover {',
      '  background: var(--dp-sb-hover) !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-row-sidebar"][data-selected="true"],',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="new-conversation-button"] {',
      '  background: var(--dp-sb-sel) !important;',
      '  border: 1px solid var(--dp-sb-sel-bd) !important;',
      '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;',
      '}',
      // Harmonized right-panel search/URL input & section label tones
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="aux-pane-split"] > div:last-child input {',
      '  background: var(--dp-sb-input) !important;',
      '  border-color: var(--dp-sb-edge) !important;',
      '}',
      'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="conversation-list-sidebar"] [class*="section-header"] {',
      '  color: var(--dp-sb-sec-fg) !important;',
      '}',
    ];

    if (rimGlow) {
      // Localized pointer-proximity prism rim glow (strictly on the 1.5px border, invisible when cursor is away!)
      lines.push(
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card::before {',
        '  content: "";',
        '  position: absolute;',
        '  inset: -1px;',
        '  padding: 1.5px;',
        '  border-radius: inherit;',
        '  pointer-events: none;',
        '  background: radial-gradient(230px circle at var(--dp-ptr-x, -999px) var(--dp-ptr-y, -999px), rgba(var(--dp-spec-rgb), 0.96) 0%, var(--dp-c1) 26%, var(--dp-c2) 52%, var(--dp-c3) 76%, transparent 100%);',
        '  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  -webkit-mask-composite: xor;',
        '  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  mask-composite: exclude;',
        '  opacity: var(--dp-ptr-alpha, 0);',
        '  transition: opacity 220ms ease-out;',
        '}',
        // Soft localized outer halo right next to the cursor on the border
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card::after {',
        '  content: "";',
        '  position: absolute;',
        '  inset: -3px;',
        '  padding: 3px;',
        '  border-radius: inherit;',
        '  pointer-events: none;',
        '  background: radial-gradient(200px circle at var(--dp-ptr-x, -999px) var(--dp-ptr-y, -999px), var(--dp-c1) 0%, var(--dp-c2) 45%, transparent 80%);',
        '  filter: blur(6px);',
        '  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  -webkit-mask-composite: xor;',
        '  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  mask-composite: exclude;',
        '  opacity: calc(var(--dp-ptr-alpha, 0) * 0.55);',
        '  transition: opacity 220ms ease-out;',
        '}',
        // Also give user message bubbles & artifact cards localized hover edge refraction
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
        '  position: relative;',
        '}',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"]::before,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"]::before {',
        '  content: "";',
        '  position: absolute;',
        '  inset: -1px;',
        '  padding: 1.25px;',
        '  border-radius: inherit;',
        '  pointer-events: none;',
        '  background: radial-gradient(170px circle at var(--dp-bx, -999px) var(--dp-by, -999px), rgba(var(--dp-spec-rgb), 0.90) 0%, var(--dp-c2) 42%, var(--dp-c3) 72%, transparent 100%);',
        '  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  -webkit-mask-composite: xor;',
        '  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);',
        '  mask-composite: exclude;',
        '  opacity: var(--dp-ba, 0);',
        '  transition: opacity 180ms ease-out;',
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
        '  filter: blur(88px);',
        '  will-change: transform;',
        '  pointer-events: none;',
        '  opacity: 0.55;',
        '}',
        `#${AURORA_ID} .dp-orb-a {`,
        '  width: 40vw; height: 30vh;',
        '  left: 18%; bottom: -14vh;',
        '  background: radial-gradient(circle, var(--dp-aura-a), transparent 72%);',
        '  animation: dp-orb-drift-a 18s ease-in-out infinite alternate;',
        '}',
        `#${AURORA_ID} .dp-orb-b {`,
        '  width: 34vw; height: 28vh;',
        '  right: 8%; bottom: -10vh;',
        '  background: radial-gradient(circle, var(--dp-aura-b), transparent 72%);',
        '  animation: dp-orb-drift-b 24s ease-in-out infinite alternate;',
        '}'
      );
    }

    if (smoothMotion) {
      lines.push(
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] .surface-composer-card,',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="artifact-card"],',
        'html[data-dream-pivot-active="1"][data-dream-pivot-optics="1"] [data-testid="bubble-artifact-card"] {',
        '  transition: border-color 180ms ease-out;',
        '}'
      );
    }

    lines.push(
      '@media (prefers-reduced-motion: reduce) {',
      `  #${AURORA_ID} .dp-orb { animation: none !important; }`,
      '}'
    );

    return lines.join('\n');
  }

  function distanceToRect(x, y, r) {
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    return Math.hypot(dx, dy);
  }

  function updateRimForElement(el, x, y, xVar, yVar, aVar, reach = 140) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const dist = distanceToRect(x, y, r);
    if (dist > reach) {
      el.style.setProperty(aVar, '0');
      return;
    }
    const strength = Math.max(0, Math.min(1, 1 - dist / reach));
    el.style.setProperty(xVar, `${Math.round(x - r.left)}px`);
    el.style.setProperty(yVar, `${Math.round(y - r.top)}px`);
    el.style.setProperty(aVar, (strength * 0.95).toFixed(3));
  }

  function bindPointerRim() {
    if (ptrMoveHandler) return;
    ptrMoveHandler = (ev) => {
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const comp = document.querySelector('.surface-composer-card');
        if (comp) {
          updateRimForElement(comp, lastX, lastY, '--dp-ptr-x', '--dp-ptr-y', '--dp-ptr-alpha', 180);
        }
        document
          .querySelectorAll('[data-testid="artifact-card"], [data-testid="bubble-artifact-card"]')
          .forEach((el) => updateRimForElement(el, lastX, lastY, '--dp-bx', '--dp-by', '--dp-ba', 120));
      });
    };
    ptrLeaveHandler = () => {
      const comp = document.querySelector('.surface-composer-card');
      if (comp) comp.style.setProperty('--dp-ptr-alpha', '0');
      document
        .querySelectorAll('[data-testid="artifact-card"], [data-testid="bubble-artifact-card"]')
        .forEach((el) => el.style.setProperty('--dp-ba', '0'));
    };
    window.addEventListener('pointermove', ptrMoveHandler, { passive: true });
    document.addEventListener('mouseleave', ptrLeaveHandler, { passive: true });
  }

  function unbindPointerRim() {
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
      bindPointerRim();
    },
    update(ctx) {
      document.documentElement.setAttribute('data-dream-pivot-optics', '1');
      if (ctx.config?.optics?.ambientAura !== false) ensureAuroraLayer();
      else removeAuroraLayer();
      ensureStyle(buildCss(ctx));
      bindPointerRim();
    },
    destroy() {
      unbindPointerRim();
      removeAuroraLayer();
      const comp = document.querySelector('.surface-composer-card');
      if (comp) {
        comp.style.removeProperty('--dp-ptr-x');
        comp.style.removeProperty('--dp-ptr-y');
        comp.style.removeProperty('--dp-ptr-alpha');
      }
      document.documentElement.removeAttribute('data-dream-pivot-optics');
      const el = document.getElementById(STYLE_ID);
      if (el) el.remove();
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.optics = mod;
})(typeof window !== 'undefined' ? window : globalThis);
