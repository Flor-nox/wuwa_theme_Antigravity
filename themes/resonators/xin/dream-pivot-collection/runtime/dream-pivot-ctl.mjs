#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Isolated Runtime CLI & Lightweight Watcher
// Manages per-module switches, live CDP injection, and lossless removal (Node 18/20/22+, zero npm deps).
// Modified: 2026-12-21

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateInTarget, isMainAntigravityPage, listTargets, readActivePort } from './cdp-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const RUNTIME_DIR = path.dirname(__filename);
const MODULES_DIR = path.join(RUNTIME_DIR, 'modules');
const CONFIG_PATH = path.join(RUNTIME_DIR, 'config.json');
const EXAMPLE_CONFIG_PATH = path.join(RUNTIME_DIR, 'config.example.json');
const PID_PATH = path.join(RUNTIME_DIR, '.daemon.pid');

const VALID_MODULES = ['priorityShield', 'optics', 'wallpaperEnhance', 'hostI18n', 'quickPanel'];
const MODULE_FILES = [
  'priority-shield.js',
  'optics-engine.js',
  'wallpaper-enhance.js',
  'host-i18n.js',
  'quick-panel.js',
];

function loadConfig() {
  const src = fs.existsSync(CONFIG_PATH) ? CONFIG_PATH : EXAMPLE_CONFIG_PATH;
  const text = fs.readFileSync(src, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(text);
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
}

const PLUGIN_ROOT = path.dirname(RUNTIME_DIR);
const ASSETS_DIR = path.join(PLUGIN_ROOT, 'assets');

function loadWallpaperDataUris() {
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
  return map;
}

function buildInjectPayload(cfg, { includeAssets = true, includeDict = true } = {}) {
  const parts = [];
  if (includeAssets && cfg.modules?.wallpaperEnhance !== false) {
    const wpMap = loadWallpaperDataUris();
    if (Object.keys(wpMap).length > 0) {
      parts.push(`window.__dreamPivotWallpapers = window.__dreamPivotWallpapers || ${JSON.stringify(wpMap)};`);
    }
  }
  if (includeDict && cfg.modules?.hostI18n !== false) {
    const dictPath = path.join(MODULES_DIR, 'i18n-dict-zh-CN.json');
    if (fs.existsSync(dictPath)) {
      const dictJson = fs.readFileSync(dictPath, 'utf8');
      parts.push(`window.__dreamPivotI18nDict = window.__dreamPivotI18nDict || ${dictJson};`);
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

function buildDestroyPayload() {
  return `window.__dreamPivotRuntime ? window.__dreamPivotRuntime.destroyAll() : { destroyed: false }`;
}

async function getMainTargets() {
  const port = readActivePort();
  if (!port) return { port: null, targets: [] };
  try {
    const all = await listTargets(port);
    return { port, targets: all.filter(isMainAntigravityPage) };
  } catch {
    return { port, targets: [] };
  }
}

async function injectOnce(cfg) {
  const { port, targets } = await getMainTargets();
  if (!port || targets.length === 0) {
    return { ok: false, port, count: 0, results: [] };
  }
  const payload = buildInjectPayload(cfg);
  const results = [];
  for (const t of targets) {
    try {
      const res = await evaluateInTarget(t.webSocketDebuggerUrl, payload, 20000);
      results.push({ title: t.title || t.url, ok: true, state: res });
    } catch (err) {
      results.push({ title: t.title || t.url, ok: false, error: err.message });
    }
  }
  return { ok: results.some((r) => r.ok), port, count: targets.length, results };
}

async function removeOnce() {
  const { port, targets } = await getMainTargets();
  const results = [];
  for (const t of targets) {
    try {
      const res = await evaluateInTarget(t.webSocketDebuggerUrl, buildDestroyPayload(), 10000);
      results.push({ title: t.title || t.url, ok: true, state: res });
    } catch (err) {
      results.push({ title: t.title || t.url, ok: false, error: err.message });
    }
  }
  return { port, results };
}

function readDaemonPid() {
  try {
    const n = Number(fs.readFileSync(PID_PATH, 'utf8').trim());
    if (!Number.isInteger(n) || n <= 0) return null;
    process.kill(n, 0);
    return n;
  } catch {
    return null;
  }
}

function stopDaemon() {
  const pid = readDaemonPid();
  if (!pid) return false;
  try {
    process.kill(pid, 'SIGTERM');
  } catch {}
  try {
    fs.unlinkSync(PID_PATH);
  } catch {}
  return true;
}

function setNestedValue(obj, dotted, rawVal) {
  const parts = dotted.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  let val = rawVal;
  if (rawVal === 'true') val = true;
  else if (rawVal === 'false') val = false;
  else if (rawVal !== '' && !Number.isNaN(Number(rawVal))) val = Number(rawVal);
  cur[parts[parts.length - 1]] = val;
}

async function runWatcher() {
  fs.writeFileSync(PID_PATH, String(process.pid), 'utf8');
  const cleanup = () => {
    try {
      fs.unlinkSync(PID_PATH);
    } catch {}
    process.exit(0);
  };
  process.on('SIGTERM', cleanup);
  process.on('SIGINT', cleanup);

  let lastCfgRaw = '';
  const tick = async () => {
    const cfg = loadConfig();
    const cfgRaw = JSON.stringify(cfg);
    if (cfg.enabled === false) return;
    const { targets } = await getMainTargets();
    for (const t of targets) {
      try {
        const hasRuntime = await evaluateInTarget(
          t.webSocketDebuggerUrl,
          'Boolean(window.__dreamPivotRuntime)',
          5000
        );
        if (!hasRuntime || cfgRaw !== lastCfgRaw) {
          await evaluateInTarget(t.webSocketDebuggerUrl, buildInjectPayload(cfg), 20000);
        }
      } catch {}
    }
    lastCfgRaw = cfgRaw;
  };

  await tick();
  setInterval(tick, 4000);
}

async function main() {
  const [cmd = 'status', arg1, arg2] = process.argv.slice(2);

  if (cmd === '_watch') {
    await runWatcher();
    return;
  }

  if (cmd === 'status') {
    const cfg = loadConfig();
    const pid = readDaemonPid();
    const { port, targets } = await getMainTargets();
    console.log(JSON.stringify({ daemonPid: pid, cdpPort: port, targets: targets.length, config: cfg }, null, 2));
    return;
  }

  if (cmd === 'inject') {
    const cfg = loadConfig();
    const res = await injectOnce(cfg);
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 1);
  }

  if (cmd === 'start') {
    const existing = readDaemonPid();
    if (existing) {
      console.log(`Dream Pivot watcher already running (pid=${existing})`);
      return;
    }
    const child = spawn(process.execPath, [__filename, '_watch'], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    console.log(`Started Dream Pivot watcher (pid=${child.pid})`);
    return;
  }

  if (cmd === 'stop') {
    console.log(stopDaemon() ? 'Stopped Dream Pivot watcher.' : 'No running Dream Pivot watcher found.');
    return;
  }

  if (cmd === 'remove') {
    stopDaemon();
    const res = await removeOnce();
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (cmd === 'enable' || cmd === 'disable') {
    if (!VALID_MODULES.includes(arg1)) {
      console.error(`Unknown module: "${arg1}". Valid: ${VALID_MODULES.join(', ')}`);
      process.exit(1);
    }
    const cfg = loadConfig();
    cfg.modules = cfg.modules || {};
    cfg.modules[arg1] = cmd === 'enable';
    saveConfig(cfg);
    const res = await injectOnce(cfg);
    console.log(JSON.stringify({ updated: `${arg1}=${cfg.modules[arg1]}`, synced: res.ok }, null, 2));
    return;
  }

  if (cmd === 'set') {
    if (!arg1 || arg2 === undefined) {
      console.error('Usage: dream-pivot-ctl.mjs set <section.key> <value>');
      process.exit(1);
    }
    const cfg = loadConfig();
    setNestedValue(cfg, arg1, arg2);
    saveConfig(cfg);
    const res = await injectOnce(cfg);
    console.log(JSON.stringify({ updated: `${arg1}=${arg2}`, synced: res.ok }, null, 2));
    return;
  }

  console.log(`Usage: node dream-pivot-ctl.mjs <status|inject|start|stop|remove|enable <mod>|disable <mod>|set <key> <val>>
Modules: ${VALID_MODULES.join(', ')}`);
}

main().catch((err) => {
  console.error('[DreamPivot CLI Error]', err.message);
  process.exit(1);
});
