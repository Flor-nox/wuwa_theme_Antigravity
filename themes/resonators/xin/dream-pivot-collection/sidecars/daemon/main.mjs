#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Native Antigravity Sidecar Daemon
// Zero-delay adaptive boot:
//   - All local assets (JPEG wallpapers + zh-CN dict + JS modules) pre-warmed in RAM at startup.
//   - Zero artificial boot delay; fast 120ms poll until .agy-shell mounts, then calm 3000ms idle watch.
//   - Single fast loopback inject (active wallpaper + modules + dict < 5ms over 127.0.0.1);
//     alternate wallpaper preloaded silently in background.
//   - 100% local disk — zero internet requests.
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

const FAST_POLL_MS = 120;
const IDLE_POLL_MS = 3000;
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

// Pre-warm all local assets in RAM once at daemon boot (zero disk I/O during injection)
const wpCache = {};
function preloadLocalAssets() {
  for (const [key, file] of [
    ['violet', 'mystic-violet.jpg'],
    ['amber', 'golden-amber.jpg'],
  ]) {
    const p = path.join(ASSETS_DIR, file);
    if (fs.existsSync(p)) {
      wpCache[key] = 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');
    }
  }
}

const modulesJsCache =
  MODULE_FILES.map((f) => fs.readFileSync(path.join(MODULES_DIR, f), 'utf8')).join('\n') +
  '\n' +
  fs.readFileSync(path.join(RUNTIME_DIR, 'orchestrator.js'), 'utf8');

const dictPath = path.join(MODULES_DIR, 'i18n-dict-zh-CN.json');
const dictTextCache = fs.existsSync(dictPath) ? fs.readFileSync(dictPath, 'utf8') : '';

preloadLocalAssets();

function buildFastInjectPayload(cfg, activePreset, { needAssets, needDict, preferSaved = false }) {
  const parts = [];
  if (needAssets && cfg.modules?.wallpaperEnhance !== false && wpCache[activePreset]) {
    parts.push(`window.__dreamPivotWallpapers = window.__dreamPivotWallpapers || {};`);
    parts.push(`window.__dreamPivotWallpapers[${JSON.stringify(activePreset)}] = window.__dreamPivotWallpapers[${JSON.stringify(activePreset)}] || ${JSON.stringify(wpCache[activePreset])};`);
  }
  if (needDict && cfg.modules?.hostI18n !== false && dictTextCache) {
    parts.push(`window.__dreamPivotI18nDict = window.__dreamPivotI18nDict || ${dictTextCache};`);
  }
  parts.push(modulesJsCache);
  parts.push(`
    window.__dreamPivotRuntime.startThemeWatcher();
    return window.__dreamPivotRuntime.applyConfig(${JSON.stringify(cfg)}, { preferSaved: ${preferSaved ? 'true' : 'false'} });
  `);
  return `(() => {\n${parts.join('\n')}\n})()`;
}

function buildAltWallpaperPayload(altKey) {
  const uri = wpCache[altKey];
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
let timerId = null;

function scheduleNext(ms) {
  if (stopping) return;
  if (timerId) clearTimeout(timerId);
  timerId = setTimeout(() => {
    void syncOnce();
  }, ms);
}

async function syncOnce() {
  if (busy || stopping) return;
  busy = true;
  let allSynced = false;
  try {
    const cfg = loadConfig();
    if (cfg.enabled === false) {
      allSynced = true;
      return;
    }
    const cfgRaw = JSON.stringify(cfg);
    const configChanged = cfgRaw !== lastConfigRaw;

    const port = readActivePort();
    if (!port) return;

    let targets = [];
    try {
      const all = await listTargets(port, 1200);
      targets = all.filter(isMainAntigravityPage);
    } catch {
      return;
    }
    if (targets.length === 0) return;

    allSynced = true;
    for (const t of targets) {
      try {
        const probe = await evaluateInTarget(
          t.webSocketDebuggerUrl,
          `(() => {
            const shellReady = Boolean(document.querySelector('.agy-shell, [data-testid="conversation-view"], .agy-home'));
            const inline = document.documentElement.style;
            const bg = (inline.getPropertyValue('--background') || '').toLowerCase();
            const pri = (inline.getPropertyValue('--primary') || '').toLowerCase();
            const hostPreset = (bg.includes('1a1614') || pri.includes('f0b659')) ? 'amber' : 'violet';
            const isDpHost = bg.includes('141526') || bg.includes('1a1614') || pri.includes('e86a78') || pri.includes('f0b659');
            return {
              shellReady,
              hostPreset,
              isDpHost,
              hasHostTheme: Boolean(bg || pri),
              hasRt: Boolean(window.__dreamPivotRuntime && window.__dreamPivotModules?.wallpaperEnhance),
              isActive: document.documentElement.getAttribute('data-dream-pivot-active') === '1',
              hasVioletWp: Boolean(window.__dreamPivotWallpapers?.violet),
              hasAmberWp: Boolean(window.__dreamPivotWallpapers?.amber),
              hasDict: Boolean(window.__dreamPivotI18nDict),
              hasPanel: Boolean(document.getElementById('dp-quick-panel-host'))
            };
          })()`,
          2500
        );

        // Wait cleanly until the real shell element AND host theme vars exist
        if (!probe?.shellReady || (!probe?.hasHostTheme && cfg.activePreset === 'auto')) {
          allSynced = false;
          continue;
        }

        const shouldBeActive = cfg.activePreset === 'violet' || cfg.activePreset === 'amber' || probe.isDpHost;
        const activePreset = (cfg.activePreset === 'violet' || cfg.activePreset === 'amber')
          ? cfg.activePreset
          : (probe.hostPreset || 'violet');
        const altPreset = activePreset === 'amber' ? 'violet' : 'amber';
        const hasActiveWp = activePreset === 'amber' ? probe.hasAmberWp : probe.hasVioletWp;
        const needInject = !probe.hasRt || (shouldBeActive && !probe.isActive) || (shouldBeActive && !hasActiveWp) || (cfg.modules?.quickPanel !== false && !probe.hasPanel) || configChanged;

        if (needInject) {
          const t0 = Date.now();
          await evaluateInTarget(
            t.webSocketDebuggerUrl,
            buildFastInjectPayload(cfg, activePreset, {
              needAssets: !hasActiveWp,
              needDict: !probe.hasDict,
              preferSaved: !configChanged || lastConfigRaw === '',
            }),
            10000
          );
          log(`Injected "${t.title || t.url}" (preset=${activePreset}, ${Date.now() - t0}ms, reason=${!probe.hasRt ? 'boot' : configChanged ? 'config' : 'heal'})`);
        }

        // Silently cache alternate wallpaper for instant preset flips (non-blocking)
        const hasAltWp = altPreset === 'amber' ? probe.hasAmberWp : probe.hasVioletWp;
        if (cfg.modules?.wallpaperEnhance !== false && !hasAltWp) {
          const ap = buildAltWallpaperPayload(altPreset);
          if (ap) {
            void evaluateInTarget(t.webSocketDebuggerUrl, ap, 10000).catch(() => {});
          }
        }
      } catch (err) {
        allSynced = false;
        log(`Target sync error: ${err.message}`);
      }
    }
    if (allSynced) lastConfigRaw = cfgRaw;
  } catch (err) {
    log(`Sync error: ${err.message}`);
  } finally {
    busy = false;
    // Fast 120ms poll during boot/reload so theme lands immediately; calm 3000ms poll once synced
    scheduleNext(allSynced ? IDLE_POLL_MS : FAST_POLL_MS);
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
  if (timerId) clearTimeout(timerId);
  log(`Shutting down on ${signal}`);
  removePid();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('exit', removePid);

writePid();
log(`Dream Pivot Sidecar Daemon started (pid=${process.pid}, node=${process.version}, prewarmed=ok)`);
void syncOnce();
