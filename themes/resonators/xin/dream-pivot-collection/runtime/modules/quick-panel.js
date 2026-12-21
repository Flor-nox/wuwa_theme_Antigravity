// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: quickPanel
// Shadow DOM isolated floating toggle panel (Alt+Shift+D) with zero layout shift,
// smooth native range dragging (no innerHTML tear-down on input), and clean compact UI.
// Upstream open-source notices (Obsidian Prism, antigravity-chinese) are preserved in LICENSE, NOTICE, and README.md.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const HOST_ID = 'dp-quick-panel-host';
  let keyHandler = null;
  let hostEl = null;
  let shadow = null;
  let isOpen = false;
  let isDragging = false;
  let currentCtx = null;
  let mountedPreset = null;

  const MODULE_META = [
    { key: 'priorityShield', label: '主题优先级锁定', desc: '防止其他插件覆盖本主题配色与壁纸' },
    { key: 'optics', label: '梦枢光学效果', desc: '双色毛玻璃、边缘流光与光晕' },
    { key: 'wallpaperEnhance', label: '壁纸增强', desc: '居中铺满与独立透明度调节' },
    { key: 'hostI18n', label: '内嵌汉化', desc: '无损可回退中文界面翻译' },
  ];

  function accentFor(preset) {
    return preset === 'amber'
      ? { primary: '#F0B659', bg: 'rgba(26, 22, 20, 0.92)', border: 'rgba(240, 182, 89, 0.30)', fg: '#F4ECE2', muted: '#C7BAB0' }
      : { primary: '#E86A78', bg: 'rgba(20, 21, 38, 0.92)', border: 'rgba(216, 164, 232, 0.30)', fg: '#ECEEF9', muted: '#B5B8D4' };
  }

  function applyThemeVars(pal) {
    const wrap = shadow?.querySelector('.wrap');
    if (!wrap) return;
    wrap.style.setProperty('--dp-qp-primary', pal.primary);
    wrap.style.setProperty('--dp-qp-bg', pal.bg);
    wrap.style.setProperty('--dp-qp-border', pal.border);
    wrap.style.setProperty('--dp-qp-fg', pal.fg);
    wrap.style.setProperty('--dp-qp-muted', pal.muted);
  }

  function syncDomState() {
    if (!shadow || !currentCtx) return;
    const preset = currentCtx.preset || 'violet';
    const pal = accentFor(preset);
    const cfg = currentCtx.config || {};
    const mods = cfg.modules || {};
    const wp = cfg.wallpaper || {};
    const i18nState = document.documentElement.getAttribute('data-dream-pivot-i18n') || 'off';
    const presetTitle = preset === 'amber' ? 'Golden Amber · 琥珀暖金' : 'Mystic Violet · 幽夜靛紫';

    applyThemeVars(pal);
    const card = shadow.querySelector('.card');
    if (card) card.classList.toggle('is-open', isOpen);
    const sub = shadow.querySelector('.sub');
    if (sub) sub.textContent = `${presetTitle} · Alt+Shift+D`;

    for (const m of MODULE_META) {
      const cb = shadow.querySelector(`input[data-mod="${m.key}"]`);
      if (cb) cb.checked = mods[m.key] !== false;
      if (m.key === 'hostI18n') {
        const desc = shadow.querySelector(`[data-desc="${m.key}"]`);
        if (desc) {
          desc.textContent = i18nState.startsWith('yielded:')
            ? `${m.desc}（已礼让外部汉化）`
            : m.desc;
        }
      }
    }

    if (!isDragging) {
      const homeOp = Number(wp.homeOpacity ?? 0.55);
      const chatOp = Number(wp.chatOpacity ?? 0.22);
      const homeInput = shadow.querySelector('input[data-wp="homeOpacity"]');
      const chatInput = shadow.querySelector('input[data-wp="chatOpacity"]');
      const homeVal = shadow.querySelector('[data-wp-val="homeOpacity"]');
      const chatVal = shadow.querySelector('[data-wp-val="chatOpacity"]');
      if (homeInput) homeInput.value = String(homeOp);
      if (chatInput) chatInput.value = String(chatOp);
      if (homeVal) homeVal.textContent = `${Math.round(homeOp * 100)}%`;
      if (chatVal) chatVal.textContent = `${Math.round(chatOp * 100)}%`;
    }
  }

  function buildShellOnce() {
    if (!shadow || !currentCtx) return;
    const preset = currentCtx.preset || 'violet';
    const pal = accentFor(preset);
    mountedPreset = preset;

    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .wrap {
          --dp-qp-primary: ${pal.primary};
          --dp-qp-bg: ${pal.bg};
          --dp-qp-border: ${pal.border};
          --dp-qp-fg: ${pal.fg};
          --dp-qp-muted: ${pal.muted};
          position: fixed;
          right: 18px;
          bottom: 18px;
          z-index: 2147483000;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 8px;
          font-family: "Segoe UI Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
          color: var(--dp-qp-fg);
          pointer-events: none;
        }
        .pill, .card { pointer-events: auto; }
        .pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 30px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid var(--dp-qp-border);
          background: var(--dp-qp-bg);
          color: var(--dp-qp-fg);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
          backdrop-filter: blur(14px);
          transition: border-color 140ms ease, filter 140ms ease;
          user-select: none;
        }
        .pill:hover { border-color: var(--dp-qp-primary); filter: brightness(1.08); }
        .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--dp-qp-primary);
          box-shadow: 0 0 8px var(--dp-qp-primary);
          flex: none;
        }
        .card {
          display: none;
          flex-direction: column;
          gap: 11px;
          width: 280px;
          padding: 14px;
          border-radius: 14px;
          border: 1px solid var(--dp-qp-border);
          background: var(--dp-qp-bg);
          backdrop-filter: blur(18px) saturate(130%);
          box-shadow: 0 18px 46px rgba(0, 0, 0, 0.58);
          box-sizing: border-box;
        }
        .card.is-open { display: flex; }
        .head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid rgba(255, 255, 255, 0.10);
          padding-bottom: 8px;
        }
        .title { font-size: 13px; font-weight: 700; }
        .sub { font-size: 11px; color: var(--dp-qp-muted); margin-top: 2px; }
        .close {
          background: transparent;
          border: 0;
          color: var(--dp-qp-muted);
          cursor: pointer;
          font-size: 17px;
          line-height: 1;
          padding: 2px 6px;
          border-radius: 6px;
        }
        .close:hover { color: var(--dp-qp-fg); background: rgba(255, 255, 255, 0.08); }
        .row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          font-size: 12px;
        }
        .row-desc { font-size: 10.5px; color: var(--dp-qp-muted); margin-top: 1px; }
        .switch {
          position: relative;
          width: 34px;
          height: 19px;
          flex: none;
          cursor: pointer;
        }
        .switch input { opacity: 0; width: 0; height: 0; position: absolute; }
        .track {
          position: absolute;
          inset: 0;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.18);
          transition: background 150ms ease;
        }
        .track::after {
          content: "";
          position: absolute;
          left: 2px;
          top: 2px;
          width: 15px;
          height: 15px;
          border-radius: 50%;
          background: #fff;
          transition: transform 150ms ease;
        }
        .switch input:checked + .track { background: var(--dp-qp-primary); }
        .switch input:checked + .track::after { transform: translateX(15px); }
        .divider { height: 1px; background: rgba(255, 255, 255, 0.08); margin: 1px 0; }
        .slider-box {
          display: flex;
          flex-direction: column;
          gap: 4px;
          font-size: 11.5px;
          user-select: none;
        }
        .slider-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          color: var(--dp-qp-muted);
        }
        .slider-val {
          font-variant-numeric: tabular-nums;
          color: var(--dp-qp-fg);
          font-weight: 600;
          font-size: 11px;
        }
        input[type="range"] {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 18px;
          margin: 0;
          background: transparent;
          cursor: pointer;
          touch-action: none;
        }
        input[type="range"]::-webkit-slider-runnable-track {
          height: 4px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.18);
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          margin-top: -5px;
          border-radius: 50%;
          background: var(--dp-qp-primary);
          border: 2px solid #fff;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
          cursor: grab;
          transition: transform 100ms ease;
        }
        input[type="range"]::-webkit-slider-thumb:active {
          cursor: grabbing;
          transform: scale(1.12);
        }
      </style>
      <div class="wrap" data-dp-i18n-ignore="1">
        <div class="card">
          <div class="head">
            <div>
              <div class="title">梦枢心相 · 快捷开关</div>
              <div class="sub"></div>
            </div>
            <button type="button" class="close" data-act="close" title="关闭">×</button>
          </div>
          ${MODULE_META.map(
            (m) => `
            <div class="row">
              <div>
                <div>${m.label}</div>
                <div class="row-desc" data-desc="${m.key}">${m.desc}</div>
              </div>
              <label class="switch">
                <input type="checkbox" data-mod="${m.key}" />
                <span class="track"></span>
              </label>
            </div>`
          ).join('')}
          <div class="divider"></div>
          <div class="slider-box">
            <div class="slider-head"><span>Home 壁纸透明度</span><span class="slider-val" data-wp-val="homeOpacity">55%</span></div>
            <input type="range" min="0.1" max="1" step="0.01" data-wp="homeOpacity" />
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>对话区壁纸透明度</span><span class="slider-val" data-wp-val="chatOpacity">22%</span></div>
            <input type="range" min="0.06" max="0.85" step="0.01" data-wp="chatOpacity" />
          </div>
        </div>
        <button type="button" class="pill" data-act="toggle" title="梦枢心相快捷开关 (Alt+Shift+D)">
          <span class="dot"></span>
          <span>梦枢</span>
        </button>
      </div>
    `;

    // Prevent host window click/drag handlers from interfering with panel controls
    const wrap = shadow.querySelector('.wrap');
    for (const evt of ['mousedown', 'pointerdown', 'click']) {
      wrap?.addEventListener(evt, (e) => e.stopPropagation());
    }

    shadow.querySelector('[data-act="toggle"]')?.addEventListener('click', () => {
      isOpen = !isOpen;
      syncDomState();
    });
    shadow.querySelector('[data-act="close"]')?.addEventListener('click', () => {
      isOpen = false;
      syncDomState();
    });
    shadow.querySelectorAll('input[data-mod]').forEach((input) => {
      input.addEventListener('change', (ev) => {
        const key = ev.target.getAttribute('data-mod');
        currentCtx.config.modules = currentCtx.config.modules || {};
        currentCtx.config.modules[key] = Boolean(ev.target.checked);
        global.__dreamPivotRuntime?.applyConfig?.(currentCtx.config);
        syncDomState();
      });
    });

    // Smooth real-time drag: update wallpaperEnhance directly without re-rendering panel DOM
    shadow.querySelectorAll('input[data-wp]').forEach((input) => {
      const startDrag = () => { isDragging = true; };
      const endDrag = () => { isDragging = false; };
      input.addEventListener('pointerdown', startDrag);
      input.addEventListener('mousedown', startDrag);
      input.addEventListener('pointerup', endDrag);
      input.addEventListener('pointercancel', endDrag);
      input.addEventListener('mouseup', endDrag);
      input.addEventListener('change', endDrag);
      input.addEventListener('input', (ev) => {
        const key = ev.target.getAttribute('data-wp');
        const val = Number(ev.target.value);
        if (!Number.isFinite(val)) return;
        currentCtx.config.wallpaper = currentCtx.config.wallpaper || {};
        currentCtx.config.wallpaper[key] = val;
        const valEl = shadow.querySelector(`[data-wp-val="${key}"]`);
        if (valEl) valEl.textContent = `${Math.round(val * 100)}%`;
        // Direct lightweight update keeps dragging silky smooth at 60/120fps
        const wpMod = global.__dreamPivotModules?.wallpaperEnhance;
        if (wpMod && currentCtx.config.modules?.wallpaperEnhance !== false) {
          wpMod.update?.(currentCtx);
        }
      });
    });

    syncDomState();
  }

  const mod = {
    name: 'quickPanel',
    mount(ctx) {
      currentCtx = ctx;
      if (!hostEl) {
        hostEl = document.getElementById(HOST_ID);
        if (!hostEl) {
          hostEl = document.createElement('div');
          hostEl.id = HOST_ID;
          hostEl.setAttribute('data-dp-i18n-ignore', '1');
          document.body.appendChild(hostEl);
        }
        shadow = hostEl.shadowRoot || hostEl.attachShadow({ mode: 'open' });
      }
      if (!shadow.querySelector('.wrap')) {
        buildShellOnce();
      } else {
        syncDomState();
      }
      if (!keyHandler) {
        keyHandler = (ev) => {
          if (ev.altKey && ev.shiftKey && (ev.key === 'D' || ev.key === 'd')) {
            ev.preventDefault();
            isOpen = !isOpen;
            syncDomState();
          }
        };
        window.addEventListener('keydown', keyHandler);
      }
    },
    update(ctx) {
      currentCtx = ctx;
      if (!shadow || !shadow.querySelector('.wrap')) {
        buildShellOnce();
        return;
      }
      // Never rebuild innerHTML on update — preserves active slider drag pointer capture
      syncDomState();
      if (mountedPreset !== ctx.preset) {
        mountedPreset = ctx.preset;
      }
    },
    destroy() {
      if (keyHandler) {
        window.removeEventListener('keydown', keyHandler);
        keyHandler = null;
      }
      if (hostEl) {
        hostEl.remove();
        hostEl = null;
        shadow = null;
      }
      isOpen = false;
      isDragging = false;
      mountedPreset = null;
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.quickPanel = mod;
})(typeof window !== 'undefined' ? window : globalThis);
