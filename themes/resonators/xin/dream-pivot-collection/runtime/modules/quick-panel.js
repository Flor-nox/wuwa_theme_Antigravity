// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: quickPanel
// Shadow DOM isolated floating toggle panel (Alt+Shift+D) with:
//   - Instant preset switcher (Mystic Violet / Golden Amber / Auto)
//   - Zero layout shift right-anchored toggle pill
//   - Smooth live sliders (Home opacity / Chat opacity / Background image size / Composer opacity)
//   - Clean compact UI (open-source notices preserved in LICENSE, NOTICE, and README.md)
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

  const MODULE_META = [
    { key: 'priorityShield', label: '主题优先级锁定', desc: '防止其他插件覆盖本主题配色与壁纸' },
    { key: 'optics', label: '梦枢边缘流光', desc: '随鼠标位置局部点亮晶体边框' },
    { key: 'wallpaperEnhance', label: '壁纸增强', desc: '无缝柔边背景与独立透明度调节' },
    { key: 'hostI18n', label: '内嵌汉化', desc: '无损可回退中文界面翻译' },
  ];

  function accentFor(preset) {
    return preset === 'amber'
      ? { primary: '#F0B659', bg: 'rgba(26, 22, 20, 0.92)', border: 'rgba(240, 182, 89, 0.34)', fg: '#F4ECE2', muted: '#C7BAB0' }
      : { primary: '#E86A78', bg: 'rgba(20, 21, 38, 0.92)', border: 'rgba(216, 164, 232, 0.34)', fg: '#ECEEF9', muted: '#B5B8D4' };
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
    const opt = cfg.optics || {};
    const activePref = cfg.activePreset || 'auto';
    const i18nState = document.documentElement.getAttribute('data-dream-pivot-i18n') || 'off';
    const presetTitle = preset === 'amber' ? 'Golden Amber · 琥珀暖金' : 'Mystic Violet · 幽夜靛紫';

    applyThemeVars(pal);
    const card = shadow.querySelector('.card');
    if (card) card.classList.toggle('is-open', isOpen);
    const sub = shadow.querySelector('.sub');
    if (sub) sub.textContent = `${presetTitle} · Alt+Shift+D`;

    shadow.querySelectorAll('.preset-btn').forEach((btn) => {
      const k = btn.getAttribute('data-preset-btn');
      btn.classList.toggle('is-active', k === activePref);
    });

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
      const homeOp = Number(wp.homeOpacity ?? 0.70);
      const chatOp = Number(wp.chatOpacity ?? 0.35);
      const chatScale = Number(wp.chatScale ?? 1.00);
      const compOp = Number(opt.composerOpacity ?? 0.30);
      for (const [scope, key, val] of [
        ['wp', 'homeOpacity', homeOp],
        ['wp', 'chatOpacity', chatOp],
        ['wp', 'chatScale', chatScale],
        ['opt', 'composerOpacity', compOp],
      ]) {
        const inp = shadow.querySelector(`input[data-${scope}="${key}"]`);
        const lbl = shadow.querySelector(`[data-val="${scope}.${key}"]`);
        if (inp) inp.value = String(val);
        if (lbl) lbl.textContent = `${Math.round(val * 100)}%`;
      }
    }
  }

  function buildShellOnce() {
    if (!shadow || !currentCtx) return;
    const preset = currentCtx.preset || 'violet';
    const pal = accentFor(preset);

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
          gap: 10px;
          width: 282px;
          padding: 14px;
          border-radius: 14px;
          border: 1px solid var(--dp-qp-border);
          background: var(--dp-qp-bg);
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
        .preset-bar {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 4px;
          padding: 3px;
          border-radius: 9px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .preset-btn {
          border: 0;
          border-radius: 6px;
          padding: 5px 4px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          background: transparent;
          color: var(--dp-qp-muted);
          transition: background 140ms ease, color 140ms ease;
        }
        .preset-btn:hover { color: var(--dp-qp-fg); }
        .preset-btn.is-active {
          background: var(--dp-qp-primary);
          color: #141526;
        }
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
          gap: 3px;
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
          <div class="preset-bar">
            <button type="button" class="preset-btn" data-preset-btn="violet">幽夜靛紫</button>
            <button type="button" class="preset-btn" data-preset-btn="amber">琥珀暖金</button>
            <button type="button" class="preset-btn" data-preset-btn="auto">跟随设置</button>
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
            <div class="slider-head"><span>Home 壁纸透明度</span><span class="slider-val" data-val="wp.homeOpacity">70%</span></div>
            <input type="range" min="0.1" max="1" step="0.01" data-wp="homeOpacity" />
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>对话区壁纸透明度</span><span class="slider-val" data-val="wp.chatOpacity">35%</span></div>
            <input type="range" min="0.06" max="0.85" step="0.01" data-wp="chatOpacity" />
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>背景图片大小</span><span class="slider-val" data-val="wp.chatScale">100%</span></div>
            <input type="range" min="0.6" max="1.05" step="0.01" data-wp="chatScale" />
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>输入框透明度</span><span class="slider-val" data-val="opt.composerOpacity">30%</span></div>
            <input type="range" min="0" max="0.9" step="0.01" data-opt="composerOpacity" />
          </div>
        </div>
        <button type="button" class="pill" data-act="toggle" title="梦枢心相快捷开关 (Alt+Shift+D)">
          <span class="dot"></span>
          <span>梦枢</span>
        </button>
      </div>
    `;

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

    shadow.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPreset = btn.getAttribute('data-preset-btn') || 'auto';
        currentCtx.config.activePreset = nextPreset;
        global.__dreamPivotRuntime?.applyConfig?.(currentCtx.config);
        syncDomState();
      });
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

    const bindSmoothSlider = (sel, scope, sectionKey, modName) => {
      shadow.querySelectorAll(sel).forEach((input) => {
        const startDrag = () => { isDragging = true; };
        const endDrag = () => { isDragging = false; };
        input.addEventListener('pointerdown', startDrag);
        input.addEventListener('mousedown', startDrag);
        input.addEventListener('pointerup', endDrag);
        input.addEventListener('pointercancel', endDrag);
        input.addEventListener('mouseup', endDrag);
        input.addEventListener('change', endDrag);
        input.addEventListener('input', (ev) => {
          const key = ev.target.getAttribute(`data-${scope}`);
          const val = Number(ev.target.value);
          if (!Number.isFinite(val)) return;
          currentCtx.config[sectionKey] = currentCtx.config[sectionKey] || {};
          currentCtx.config[sectionKey][key] = val;
          const lbl = shadow.querySelector(`[data-val="${scope}.${key}"]`);
          if (lbl) lbl.textContent = `${Math.round(val * 100)}%`;
          const targetMod = global.__dreamPivotModules?.[modName];
          if (targetMod && currentCtx.config.modules?.[modName] !== false) {
            targetMod.update?.(currentCtx);
          }
          global.__dreamPivotRuntime?.saveConfig?.(currentCtx.config);
        });
      });
    };

    bindSmoothSlider('input[data-wp]', 'wp', 'wallpaper', 'wallpaperEnhance');
    bindSmoothSlider('input[data-opt]', 'opt', 'optics', 'optics');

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
      syncDomState();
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
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.quickPanel = mod;
})(typeof window !== 'undefined' ? window : globalThis);
