#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Native Antigravity Sidecar Daemon
// Managed by Antigravity itself via sidecar.json ("restart_policy": "always").
// Boot-safe design:
//   1. Waits until .agy-shell is mounted & document.readyState === 'complete' (never touches loading spinner).
//   2. Phase 1 (lightweight): injects core modules + active wallpaper ONLY (zero main-thread freeze).
//   3. Phase 2 (deferred idle): loads host-i18n dictionary & preloads alternate preset wallpaper quietly.
//   4. Hot-syncs runtime/config.json changes without overwriting live UI slider drags.
// Architecture inspired by Obsidian Prism (https://github.com/RMvdesi/obsidian-prism), GPL-3.0-only.
// Modified: 2026-12-21

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  evaluateInTarget,
  isMainAntigravityPage,
  listTargets,
  readActivePort,
} from '../../runtime/cdp-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const DAEMON_DIR = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(DAEMON_DIR, '..', '..');
const RUNTIME_DIR = path.join(PLUGIN_ROOT, 'runtime');
const MODULES_DIR = path.join(RUNTIME_DIR, 'modules');
const ASSETS_DIR = path.join(PLUGIN_ROOT, 'assets');
const CONFIG_PATH = path.join(RUNTIME_DIR, 'config.json');
const EXAMPLE_CONFIG_PATH = path.join(RUNTIME_DIR, 'config.example.json');
const PID_PATH = path.join(RUNTIME_DIR, '.daemon.pid');
const LOG_PATH = path.join(DAEMON_DIR, 'daemon.log');

const MODULE_FILES = [
  'priority-shield.js',
  'optics-engine.js',
  'wallpaper-enhance.js',
  'host-i18n.js',
  'quick-panel.js',
];

const BOOT_DELAY_MS = 600;
const POLL_MS = 2500;
const MAX_LOG_BYTES = 128 * 1024;

function log(msg) {
  try {
    if (fs.existsSync(LOG_PATH) && fs.statSync(LOG_PATH).size > MAX_LOG_BYTES) {
      fs.writeFileSync(LOG_PATH, '', 'utf8');
    }
    fs.appendFileSync(LOG_PATH, `[${new Date().toISOString()}] ${msg}\n`, 'utf8');
  } catch {}
}

function loadConfig() {
  const src = fs.existsSync(CONFIG_PATH) ? CONFIG_PATH : EXAMPLE_CONFIG_PATH;
  const text = fs.readFileSync(src, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(text);
}

const wpCache = {};
function loadWallpaperDataUri(key) {
  if (wpCache[key]) return wpCache[key];
  const file = key === 'amber' ? 'golden-amber.jpg' : 'mystic-violet.jpg';
  const p = path.join(ASSETS_DIR, file);
  if (fs.existsSync(p)) {
    wpCache[key] = 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');
  }
  return wpCache[key] || '';
}

let cachedDictText = null;
function loadDictText() {
  if (cachedDictText !== null) return cachedDictText;
  const dictPath = path.join(MODULES_DIR, 'i18n-dict-zh-CN.json');
  cachedDictText = fs.existsSync(dictPath) ? fs.readFileSync(dictPath, 'utf8') : '';
  return cachedDictText;
}

function readModulesJs() {
  return MODULE_FILES.map((f) => fs.readFileSync(path.join(MODULES_DIR, f), 'utf8')).join('\n');
}

function buildPhase1Payload(cfg, activePreset) {
  const parts = [];
  if (cfg.modules?.wallpaperEnhance !== false) {
    const uri = loadWallpaperDataUri(activePreset);
    if (uri) {
      parts.push(`window.__dreamPivotWallpapers = window.__dreamPivotWallpapers || {};`);
      parts.push(`window.__dreamPivotWallpapers[${JSON.stringify(activePreset)}] = window.__dreamPivotWallpapers[${JSON.stringify(activePreset)}] || ${JSON.stringify(uri)};`);
    }
  }
  parts.push(readModulesJs());
  parts.push(fs.readFileSync(path.join(RUNTIME_DIR, 'orchestrator.js'), 'utf8'));
  parts.push(`
    window.__dreamPivotRuntime.startThemeWatcher();
    return window.__dreamPivotRuntime.applyConfig(${JSON.stringify(cfg)});
  `);
  return `(() => {\n${parts.join('\n')}\n})()`;
}

function buildDictPayload(cfg) {
  const dictText = loadDictText();
  if (!dictText) return null;
  return `(() => {
    window.__dreamPivotI18nDict = window.__dreamPivotI18nDict || ${dictText};
    if (window.__dreamPivotRuntime && window.__dreamPivotModules?.hostI18n) {
      const cfg = ${JSON.stringify(cfg)};
      const st = window.__dreamPivotRuntime.getState();
      const ctx = { preset: st.preset || 'violet', config: cfg, i18nDict: window.__dreamPivotI18nDict };
      window.__dreamPivotModules.hostI18n.update(ctx);
      window.__dreamPivotModules.quickPanel?.update(ctx);
    }
    return true;
  })()`;
}

function buildAltWallpaperPayload(altKey) {
  const uri = loadWallpaperDataUri(altKey);
  if (!uri) return null;
  return `(() => {
    window.__dreamPivotWallpapers = window.__dreamPivotWallpapers || {};
    window.__dreamPivotWallpapers[${JSON.stringify(altKey)}] = ${JSON.stringify(uri)};
    return true;
  })()`;
}

let lastConfigRaw = '';
let busy = false;
let stopping = false;

async function syncOnce() {
  if (busy || stopping) return;
  busy = true;
  try {
    const cfg = loadConfig();
    if (cfg.enabled === false) return;
    const cfgRaw = JSON.stringify(cfg);
    const configChanged = cfgRaw !== lastConfigRaw;

    const port = readActivePort();
    if (!port) return;

    let targets = [];
    try {
      const all = await listTargets(port, 2000);
      targets = all.filter(isMainAntigravityPage);
    } catch {
      return;
    }
    if (targets.length === 0) return;

    let allReadyAndSynced = true;
    for (const t of targets) {
      try {
        const probe = await evaluateInTarget(
          t.webSocketDebuggerUrl,
          `(() => {
            const shellReady = document.readyState === 'complete' && Boolean(document.querySelector('.agy-shell, [data-testid="conversation-view"], .agy-home'));
            const inline = document.documentElement.style;
            const bg = (inline.getPropertyValue('--background') || '').toLowerCase();
            const pri = (inline.getPropertyValue('--primary') || '').toLowerCase();
            const hostPreset = (bg.includes('1a1614') || pri.includes('f0b659')) ? 'amber' : 'violet';
            return {
              shellReady,
              hostPreset,
              hasRt: Boolean(window.__dreamPivotRuntime && window.__dreamPivotModules?.wallpaperEnhance),
              hasVioletWp: Boolean(window.__dreamPivotWallpapers?.violet),
              hasAmberWp: Boolean(window.__dreamPivotWallpapers?.amber),
              hasDict: Boolean(window.__dreamPivotI18nDict),
              hasPanel: Boolean(document.getElementById('dp-quick-panel-host'))
            };
          })()`,
          4000
        );

        // NEVER inject into Antigravity's loading spinner — wait for real UI shell!
        if (!probe?.shellReady) {
          allReadyAndSynced = false;
          continue;
        }

        const activePreset = (cfg.activePreset === 'violet' || cfg.activePreset === 'amber')
          ? cfg.activePreset
          : (probe.hostPreset || 'violet');
        const altPreset = activePreset === 'amber' ? 'violet' : 'amber';

        const needPhase1 = !probe.hasRt || (cfg.modules?.quickPanel !== false && !probe.hasPanel) || configChanged;
        if (needPhase1) {
          await evaluateInTarget(t.webSocketDebuggerUrl, buildPhase1Payload(cfg, activePreset), 15000);
          log(`Phase1 injected into "${t.title || t.url}" (preset=${activePreset}, reason=${!probe.hasRt ? 'boot' : configChanged ? 'config' : 'heal'})`);
        }

        // Phase 2 (deferred, non-blocking): load i18n dictionary only if enabled and not yet loaded
        if (cfg.modules?.hostI18n !== false && !probe.hasDict) {
          await new Promise((r) => setTimeout(r, 150));
          const dp = buildDictPayload(cfg);
          if (dp) {
            await evaluateInTarget(t.webSocketDebuggerUrl, dp, 15000);
            log(`Phase2 i18n dict loaded (deferred)`);
          }
        }

        // Phase 3 (quiet idle preload): cache alternate preset wallpaper for instant switcher flips
        const hasAlt = altPreset === 'amber' ? probe.hasAmberWp : probe.hasVioletWp;
        if (cfg.modules?.wallpaperEnhance !== false && !hasAlt) {
          await new Promise((r) => setTimeout(r, 400));
          const ap = buildAltWallpaperPayload(altPreset);
          if (ap) {
            await evaluateInTarget(t.webSocketDebuggerUrl, ap, 15000);
            log(`Phase3 preloaded alt wallpaper (${altPreset})`);
          }
        }
      } catch (err) {
        allReadyAndSynced = false;
        log(`Target sync error: ${err.message}`);
      }
    }
    if (allReadyAndSynced) lastConfigRaw = cfgRaw;
  } catch (err) {
    log(`Sync error: ${err.message}`);
  } finally {
    busy = false;
  }
}

function writePid() {
  try {
    fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    fs.writeFileSync(PID_PATH, String(process.pid), 'utf8');
  } catch {}
}

function removePid() {
  try {
    const cur = fs.readFileSync(PID_PATH, 'utf8').trim();
    if (cur === String(process.pid)) fs.unlinkSync(PID_PATH);
  } catch {}
}

function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log(`Shutting down on ${signal}`);
  removePid();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('exit', removePid);

writePid();
log(`Dream Pivot Sidecar Daemon started (pid=${process.pid}, node=${process.version})`);

// Yield slightly on boot so Antigravity finishes its own first paint unobstructed
setTimeout(() => {
  void syncOnce();
  setInterval(() => {
    void syncOnce();
  }, POLL_MS);
}, BOOT_DELAY_MS);
