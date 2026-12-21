// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: quickPanel
// Shadow DOM isolated floating toggle panel (Alt+Shift+D) with per-module switches,
// live wallpaper sliders, preset indicator, and GPL-3.0 attribution footer.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const HOST_ID = 'dp-quick-panel-host';
  let keyHandler = null;
  let hostEl = null;
  let shadow = null;
  let isOpen = false;
  let currentCtx = null;

  const MODULE_META = [
    { key: 'priorityShield', label: '优先级护盾', desc: '覆盖光学棱镜壁纸隐藏规则' },
    { key: 'optics', label: '梦枢光学效果', desc: '双色毛玻璃、边缘流光与光晕' },
    { key: 'wallpaperEnhance', label: '壁纸增强', desc: '独立控制 Home / 对话透明度' },
    { key: 'hostI18n', label: '内嵌汉化', desc: '无损可回退中文界面翻译' },
  ];

  function accentFor(preset) {
    return preset === 'amber'
      ? { primary: '#F0B659', bg: 'rgba(26, 22, 20, 0.92)', border: 'rgba(240, 182, 89, 0.30)', fg: '#F4ECE2', muted: '#C7BAB0' }
      : { primary: '#E86A78', bg: 'rgba(20, 21, 38, 0.92)', border: 'rgba(216, 164, 232, 0.30)', fg: '#ECEEF9', muted: '#B5B8D4' };
  }

  function render() {
    if (!shadow || !currentCtx) return;
    const preset = currentCtx.preset || 'violet';
    const pal = accentFor(preset);
    const cfg = currentCtx.config || {};
    const mods = cfg.modules || {};
    const wp = cfg.wallpaper || {};
    const i18nState = document.documentElement.getAttribute('data-dream-pivot-i18n') || 'off';
    const presetTitle = preset === 'amber' ? 'Golden Amber · 琥珀暖金' : 'Mystic Violet · 幽夜靛紫';

    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        .wrap {
          position: fixed;
          right: 18px;
          bottom: 18px;
          z-index: 2147483000;
          font-family: "Segoe UI Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
          color: ${pal.fg};
        }
        .pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 30px;
          padding: 0 11px;
          border-radius: 999px;
          border: 1px solid ${pal.border};
          background: ${pal.bg};
          color: ${pal.fg};
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          box-shadow: 0 8px 24px rgba(0,0,0,0.42);
          backdrop-filter: blur(14px);
          transition: transform 140ms ease, border-color 140ms ease;
        }
        .pill:hover { transform: translateY(-1px); border-color: ${pal.primary}; }
        .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: ${pal.primary};
          box-shadow: 0 0 8px ${pal.primary};
        }
        .card {
          display: ${isOpen ? 'flex' : 'none'};
          flex-direction: column;
          gap: 10px;
          width: 286px;
          margin-bottom: 8px;
          padding: 14px;
          border-radius: 14px;
          border: 1px solid ${pal.border};
          background: ${pal.bg};
          backdrop-filter: blur(18px) saturate(130%);
          box-shadow: 0 18px 46px rgba(0,0,0,0.58);
        }
        .head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid rgba(255,255,255,0.10);
          padding-bottom: 8px;
        }
        .title { font-size: 13px; font-weight: 700; }
        .sub { font-size: 11px; color: ${pal.muted}; margin-top: 2px; }
        .close {
          background: transparent;
          border: 0;
          color: ${pal.muted};
          cursor: pointer;
          font-size: 16px;
          padding: 2px 6px;
        }
        .row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          font-size: 12px;
        }
        .row-desc { font-size: 10.5px; color: ${pal.muted}; }
        .switch {
          position: relative;
          width: 34px;
          height: 19px;
          flex: none;
          cursor: pointer;
        }
        .switch input { opacity: 0; width: 0; height: 0; }
        .track {
          position: absolute;
          inset: 0;
          border-radius: 999px;
          background: rgba(255,255,255,0.18);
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
        .switch input:checked + .track { background: ${pal.primary}; }
        .switch input:checked + .track::after { transform: translateX(15px); }
        .slider-box { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; }
        .slider-head { display: flex; justify-content: space-between; color: ${pal.muted}; }
        input[type="range"] { width: 100%; accent-color: ${pal.primary}; cursor: pointer; }
        .foot {
          border-top: 1px solid rgba(255,255,255,0.08);
          padding-top: 7px;
          font-size: 10px;
          color: ${pal.muted};
          line-height: 1.45;
        }
        .foot strong { color: ${pal.fg}; font-weight: 600; }
      </style>
      <div class="wrap" data-dp-i18n-ignore="1">
        <div class="card">
          <div class="head">
            <div>
              <div class="title">梦枢心相 · 快捷开关</div>
              <div class="sub">${presetTitle} · Alt+Shift+D</div>
            </div>
            <button class="close" data-act="close" title="关闭">×</button>
          </div>
          ${MODULE_META.map(
            (m) => `
            <div class="row">
              <div>
                <div>${m.label}</div>
                <div class="row-desc">${m.desc}${m.key === 'hostI18n' && i18nState.startsWith('yielded:') ? '（已礼让外部汉化）' : ''}</div>
              </div>
              <label class="switch">
                <input type="checkbox" data-mod="${m.key}" ${mods[m.key] !== false ? 'checked' : ''} />
                <span class="track"></span>
              </label>
            </div>`
          ).join('')}
          <div class="slider-box">
            <div class="slider-head"><span>Home 壁纸透明度</span><span>${Math.round((wp.homeOpacity ?? 0.55) * 100)}%</span></div>
            <input type="range" min="0.1" max="1" step="0.02" data-wp="homeOpacity" value="${wp.homeOpacity ?? 0.55}" />
          </div>
          <div class="slider-box">
            <div class="slider-head"><span>对话区壁纸透明度</span><span>${Math.round((wp.chatOpacity ?? 0.22) * 100)}%</span></div>
            <input type="range" min="0.08" max="0.8" step="0.02" data-wp="chatOpacity" value="${wp.chatOpacity ?? 0.22}" />
          </div>
          <div class="foot">
            光学效果参考 <strong>Obsidian Prism</strong> (@RMvdesi, GPL-3.0) · 词典来源 <strong>antigravity-chinese</strong> (MIT) · 仅本会话实时生效，持久化请改 <code>runtime/config.json</code>。
          </div>
        </div>
        <button class="pill" data-act="toggle" title="梦枢心相快捷开关 (Alt+Shift+D)">
          <span class="dot"></span>
          <span>梦枢</span>
        </button>
      </div>
    `;

    shadow.querySelector('[data-act="toggle"]')?.addEventListener('click', () => {
      isOpen = !isOpen;
      render();
    });
    shadow.querySelector('[data-act="close"]')?.addEventListener('click', () => {
      isOpen = false;
      render();
    });
    shadow.querySelectorAll('input[data-mod]').forEach((input) => {
      input.addEventListener('change', (ev) => {
        const key = ev.target.getAttribute('data-mod');
        const checked = Boolean(ev.target.checked);
        currentCtx.config.modules = currentCtx.config.modules || {};
        currentCtx.config.modules[key] = checked;
        global.__dreamPivotRuntime?.applyConfig?.(currentCtx.config);
        render();
      });
    });
    shadow.querySelectorAll('input[data-wp]').forEach((input) => {
      input.addEventListener('input', (ev) => {
        const key = ev.target.getAttribute('data-wp');
        const val = Number(ev.target.value);
        currentCtx.config.wallpaper = currentCtx.config.wallpaper || {};
        currentCtx.config.wallpaper[key] = val;
        global.__dreamPivotRuntime?.applyConfig?.(currentCtx.config);
        const span = ev.target.previousElementSibling?.lastElementChild;
        if (span) span.textContent = `${Math.round(val * 100)}%`;
      });
    });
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
      if (!keyHandler) {
        keyHandler = (ev) => {
          if (ev.altKey && ev.shiftKey && (ev.key === 'D' || ev.key === 'd')) {
            ev.preventDefault();
            isOpen = !isOpen;
            render();
          }
        };
        window.addEventListener('keydown', keyHandler);
      }
      render();
    },
    update(ctx) {
      currentCtx = ctx;
      render();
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
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.quickPanel = mod;
})(typeof window !== 'undefined' ? window : globalThis);
