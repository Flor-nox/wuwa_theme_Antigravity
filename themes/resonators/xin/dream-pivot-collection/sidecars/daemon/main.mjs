#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Native Antigravity Sidecar Daemon
// Managed by Antigravity itself via sidecar.json ("restart_policy": "always").
// Automatically injects & keeps alive wallpaper framing, localized prism optics,
// Chinese UI localization, and the Shadow DOM quick panel across restarts and reloads.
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

const POLL_MS = 3000;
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

let cachedWpMap = null;
function loadWallpaperDataUris() {
  if (cachedWpMap) return cachedWpMap;
  const map = {};
  for (const [key, file] of [
    ['violet', 'mystic-violet.jpg'],
    ['amber', 'golden-amber.jpg'],
  ]) {
    const p = path.join(ASSETS_DIR, file);
    if (fs.existsSync(p)) {
      map[key] = 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64');
    }
  }
  cachedWpMap = map;
  return map;
}

let cachedDictText = null;
function loadDictText() {
  if (cachedDictText !== null) return cachedDictText;
  const dictPath = path.join(MODULES_DIR, 'i18n-dict-zh-CN.json');
  cachedDictText = fs.existsSync(dictPath) ? fs.readFileSync(dictPath, 'utf8') : '';
  return cachedDictText;
}

function buildPayload(cfg, { needAssets, needDict }) {
  const parts = [];
  if (needAssets && cfg.modules?.wallpaperEnhance !== false) {
    const wpMap = loadWallpaperDataUris();
    if (Object.keys(wpMap).length > 0) {
      parts.push(`window.__dreamPivotWallpapers = window.__dreamPivotWallpapers || ${JSON.stringify(wpMap)};`);
    }
  }
  if (needDict && cfg.modules?.hostI18n !== false) {
    const dictText = loadDictText();
    if (dictText) {
      parts.push(`window.__dreamPivotI18nDict = window.__dreamPivotI18nDict || ${dictText};`);
    }
  }
  for (const file of MODULE_FILES) {
    parts.push(fs.readFileSync(path.join(MODULES_DIR, file), 'utf8'));
  }
  parts.push(fs.readFileSync(path.join(RUNTIME_DIR, 'orchestrator.js'), 'utf8'));
  parts.push(`
    window.__dreamPivotRuntime.startThemeWatcher();
    return window.__dreamPivotRuntime.applyConfig(${JSON.stringify(cfg)});
  `);
  return `(() => {\n${parts.join('\n')}\n})()`;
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

    let allOk = true;
    for (const t of targets) {
      try {
        const probe = await evaluateInTarget(
          t.webSocketDebuggerUrl,
          `(() => ({
            hasRt: Boolean(window.__dreamPivotRuntime && window.__dreamPivotModules?.wallpaperEnhance),
            hasWp: Boolean(window.__dreamPivotWallpapers),
            hasDict: Boolean(window.__dreamPivotI18nDict),
            hasPanel: Boolean(document.getElementById('dp-quick-panel-host'))
          }))()`,
          4000
        );

        const needInject = !probe?.hasRt || (cfg.modules?.quickPanel !== false && !probe?.hasPanel) || configChanged;
        if (!needInject) continue;

        const payload = buildPayload(cfg, {
          needAssets: !probe?.hasWp,
          needDict: !probe?.hasDict,
        });
        await evaluateInTarget(t.webSocketDebuggerUrl, payload, 20000);
        log(`Injected into "${t.title || t.url}" (reason=${!probe?.hasRt ? 'boot' : configChanged ? 'config' : 'heal'})`);
      } catch (err) {
        allOk = false;
        log(`Target inject failed: ${err.message}`);
      }
    }
    if (allOk) lastConfigRaw = cfgRaw;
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

await syncOnce();
setInterval(() => {
  void syncOnce();
}, POLL_MS);
