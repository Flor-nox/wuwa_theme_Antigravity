// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Browser Runtime Orchestrator
// Coordinates isolated module lifecycles ({ mount, update, destroy }) and live preset detection.
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const STORAGE_KEY = 'dream-pivot:config:v1';
  const MODULE_ORDER = ['priorityShield', 'optics', 'wallpaperEnhance', 'hostI18n', 'quickPanel'];
  const mounted = new Set();
  let currentConfig = null;
  let themeWatcher = null;
  let lastPreset = null;
  let lastActive = null;

  function loadSavedConfig() {
    try {
      const raw = global.localStorage?.getItem?.(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  function saveConfig(cfg) {
    try {
      global.localStorage?.setItem?.(STORAGE_KEY, JSON.stringify(cfg));
    } catch {}
  }

  function mergeConfig(base, override) {
    if (!override) return JSON.parse(JSON.stringify(base));
    const out = JSON.parse(JSON.stringify(base));
    if (override.enabled !== undefined) out.enabled = override.enabled;
    if (override.activePreset !== undefined) out.activePreset = override.activePreset;
    if (override.modules && typeof override.modules === 'object') {
      out.modules = Object.assign({}, out.modules, override.modules);
    }
    if (override.wallpaper && typeof override.wallpaper === 'object') {
      out.wallpaper = Object.assign({}, out.wallpaper, override.wallpaper);
    }
    if (override.optics && typeof override.optics === 'object') {
      out.optics = Object.assign({}, out.optics, override.optics);
    }
    if (override.i18n && typeof override.i18n === 'object') {
      out.i18n = Object.assign({}, out.i18n, override.i18n);
    }
    return out;
  }

  function readHostVars() {
    // Read inline style directly so our own priorityShield stylesheet never shadows Antigravity's chosen preset
    const inline = document.documentElement.style;
    let bg = (inline.getPropertyValue('--background') || '').trim().toLowerCase();
    let pri = (inline.getPropertyValue('--primary') || '').trim().toLowerCase();
    if (!bg && !pri) {
      const cs = getComputedStyle(document.documentElement);
      bg = (cs.getPropertyValue('--background') || '').trim().toLowerCase();
      pri = (cs.getPropertyValue('--primary') || '').trim().toLowerCase();
    }
    return { bg, pri };
  }

  function detectPreset(config) {
    const forced = config?.activePreset;
    if (forced === 'violet' || forced === 'amber') return forced;
    try {
      const { bg, pri } = readHostVars();
      if (bg.includes('1a1614') || bg.includes('26, 22, 20') || pri.includes('f0b659') || pri.includes('240, 182, 89')) {
        return 'amber';
      }
      if (bg.includes('141526') || bg.includes('20, 21, 38') || pri.includes('e86a78') || pri.includes('232, 106, 120')) {
        return 'violet';
      }
    } catch {}
    return 'violet';
  }

  function isDreamPivotThemeActive(config) {
    if (config?.activePreset === 'violet' || config?.activePreset === 'amber') return true;
    try {
      const { bg, pri } = readHostVars();
      return (
        bg.includes('141526') ||
        bg.includes('20, 21, 38') ||
        bg.includes('1a1614') ||
        bg.includes('26, 22, 20') ||
        pri.includes('e86a78') ||
        pri.includes('f0b659')
      );
    } catch {
      return false;
    }
  }

  function applyConfig(nextConfig, opts = {}) {
    let resolved = nextConfig || currentConfig || { enabled: true, modules: {} };
    if (opts.preferSaved) {
      const saved = loadSavedConfig();
      if (saved) resolved = mergeConfig(resolved, saved);
    } else if (opts.persist !== false && nextConfig) {
      saveConfig(resolved);
    }
    currentConfig = resolved;
    const mods = global.__dreamPivotModules || {};
    const enabledGlobal = currentConfig.enabled !== false;
    const themeMatch = isDreamPivotThemeActive(currentConfig);
    // Activate priority & optics whenever global toggle is on (and theme matches, or user forced preset)
    const active = enabledGlobal && (themeMatch || currentConfig.forceWhenOtherTheme === true);
    const preset = detectPreset(currentConfig);
    lastPreset = preset;
    lastActive = active;

    if (active) {
      document.documentElement.setAttribute('data-dream-pivot-active', '1');
      document.documentElement.setAttribute('data-dream-pivot-preset', preset);
    } else {
      document.documentElement.removeAttribute('data-dream-pivot-active');
      document.documentElement.removeAttribute('data-dream-pivot-preset');
    }

    const ctx = {
      preset,
      config: currentConfig,
      i18nDict: global.__dreamPivotI18nDict || null,
    };

    for (const key of MODULE_ORDER) {
      const mod = mods[key];
      if (!mod) continue;
      // quickPanel stays accessible whenever global runtime is enabled so users can toggle things anytime
      const shouldRun =
        enabledGlobal &&
        currentConfig.modules?.[key] !== false &&
        (key === 'quickPanel' || key === 'hostI18n' || active);
      try {
        if (shouldRun) {
          if (mounted.has(key)) {
            mod.update?.(ctx);
          } else {
            mod.mount?.(ctx);
            mounted.add(key);
          }
        } else if (mounted.has(key)) {
          mod.destroy?.();
          mounted.delete(key);
        }
      } catch (err) {
        console.warn(`[DreamPivot] Module "${key}" error:`, err);
      }
    }
    return { active, preset, mounted: Array.from(mounted) };
  }

  function startThemeWatcher() {
    if (themeWatcher) return;
    themeWatcher = new MutationObserver(() => {
      if (!currentConfig) return;
      const next = detectPreset(currentConfig);
      const nextActive = currentConfig.enabled !== false && (isDreamPivotThemeActive(currentConfig) || currentConfig.forceWhenOtherTheme === true);
      if (next !== lastPreset || nextActive !== lastActive) {
        applyConfig(currentConfig);
      }
    });
    themeWatcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class', 'data-theme'],
    });
  }

  function destroyAll() {
    if (themeWatcher) {
      themeWatcher.disconnect();
      themeWatcher = null;
    }
    const mods = global.__dreamPivotModules || {};
    for (const key of [...MODULE_ORDER].reverse()) {
      try {
        mods[key]?.destroy?.();
      } catch {}
      mounted.delete(key);
    }
    document.documentElement.removeAttribute('data-dream-pivot-active');
    document.documentElement.removeAttribute('data-dream-pivot-preset');
    return { destroyed: true };
  }

  global.__dreamPivotRuntime = {
    version: '1.1.0',
    applyConfig,
    saveConfig,
    loadSavedConfig,
    destroyAll,
    getState: () => ({
      active: document.documentElement.getAttribute('data-dream-pivot-active') === '1',
      preset: lastPreset,
      mounted: Array.from(mounted),
      i18n: document.documentElement.getAttribute('data-dream-pivot-i18n') || 'off',
    }),
    startThemeWatcher,
  };
})(typeof window !== 'undefined' ? window : globalThis);
