// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Module: hostI18n
// Embedded Chinese UI localization runtime with:
//   - UI-chrome-only scope (skips chat prose, code blocks, editors, terminal for ~95% less CPU)
//   - O(1) exact dictionary fast-path + regex fallback only for short labels (<= 96 chars)
//   - Non-blocking idle-scheduled initial scan (zero startup freeze)
//   - WeakMap lossless rollback & external translator auto-yield
// Architecture inspired by Obsidian Prism host-i18n (GPL-3.0-only);
// zh-CN dictionary sourced from yiheng8023/antigravity-chinese v3.3.63 (MIT License).
// Modified: 2026-12-21

(function (global) {
  'use strict';

  const EXTERNAL_GLOBALS = [
    '__agPrismHostI18n',
    '__AGY_I18N_INITIALIZED__',
    '__antigravityZhPatchInstalled',
    '__agyLocalization',
    '__AGI18N_RUNTIME__',
  ];

  const SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'CODE',
    'PRE',
    'KBD',
    'SAMP',
    'TEXTAREA',
    'INPUT',
    'SELECT',
    'OPTION',
  ]);

  const PROSE_SELECTOR =
    '[data-testid="planner-response-text"],[data-testid="agent-response"],[data-testid="user-message-bubble"],.agy-user-bubble,.prose,.markdown';

  let observer = null;
  let idleHandle = 0;
  let originalTexts = new WeakMap();
  let originalAttrs = new WeakMap();
  let trackedNodes = new Set();
  let trackedAttrEls = new Set();
  let applying = false;
  let active = false;
  let compiledPatterns = null;
  let exactMap = null;

  function detectExternalTranslator() {
    if (
      document.documentElement.getAttribute('data-ag-prism-host-i18n') === 'active' ||
      document.documentElement.getAttribute('data-ag-prism-i18n') === 'on'
    ) {
      return 'obsidian-prism';
    }
    for (const key of EXTERNAL_GLOBALS) {
      if (global[key]) return key;
    }
    if (document.querySelector('[data-ag-prism-i18n-owned="1"],[data-agy-i18n]')) {
      return 'dom-marker';
    }
    return null;
  }

  function isSkippedElement(el) {
    let cur = el;
    let depth = 0;
    while (cur && cur.nodeType === 1 && depth < 14) {
      if (SKIP_TAGS.has(cur.tagName)) return true;
      if (cur.isContentEditable) return true;
      if (cur.hasAttribute('data-dp-i18n-ignore')) return true;
      if (cur.id === 'dp-quick-panel-host') return true;
      if (cur.matches && cur.matches(PROSE_SELECTOR)) return true;
      const cls = cur.className;
      if (typeof cls === 'string' && (cls.includes('monaco-') || cls.includes('xterm'))) return true;
      cur = cur.parentElement;
      depth++;
    }
    return false;
  }

  function ensureDict(ctx) {
    if (exactMap && compiledPatterns) return true;
    const dict = ctx.i18nDict || global.__dreamPivotI18nDict;
    if (!dict || typeof dict !== 'object') return false;
    exactMap = dict.exact || {};
    compiledPatterns = [];
    if (Array.isArray(dict.patterns)) {
      for (const p of dict.patterns) {
        if (!p || !p.regex || typeof p.replacement !== 'string') continue;
        try {
          compiledPatterns.push({ re: new RegExp(p.regex), rep: p.replacement });
        } catch {}
      }
    }
    return true;
  }

  function translateString(raw) {
    if (!raw || typeof raw !== 'string') return null;
    if (!/[A-Za-z]/.test(raw)) return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 200) return null;

    // Fast O(1) exact lookup first
    let hit = exactMap[trimmed];
    // Run regex patterns ONLY on short UI labels to keep CPU usage near zero
    if (!hit && compiledPatterns && trimmed.length <= 96) {
      for (let i = 0; i < compiledPatterns.length; i++) {
        const entry = compiledPatterns[i];
        if (entry.re.test(trimmed)) {
          hit = trimmed.replace(entry.re, entry.rep);
          break;
        }
      }
    }
    if (!hit || hit === trimmed) return null;
    const lead = raw.slice(0, raw.indexOf(trimmed));
    const trail = raw.slice(raw.indexOf(trimmed) + trimmed.length);
    return lead + hit + trail;
  }

  function processTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    const parent = node.parentElement;
    if (!parent || isSkippedElement(parent)) return;
    const current = node.nodeValue;
    if (!current || !/[A-Za-z]/.test(current)) return;
    const translated = translateString(current);
    if (!translated || translated === current) return;
    if (!originalTexts.has(node)) {
      originalTexts.set(node, current);
      trackedNodes.add(node);
    }
    node.nodeValue = translated;
  }

  function processElementAttrs(el) {
    if (!el || el.nodeType !== 1 || isSkippedElement(el)) return;
    for (const attr of ['placeholder', 'title', 'aria-label']) {
      const val = el.getAttribute(attr);
      if (!val || !/[A-Za-z]/.test(val)) continue;
      const translated = translateString(val);
      if (!translated || translated === val) continue;
      let saved = originalAttrs.get(el);
      if (!saved) {
        saved = {};
        originalAttrs.set(el, saved);
        trackedAttrEls.add(el);
      }
      if (!(attr in saved)) saved[attr] = val;
      el.setAttribute(attr, translated);
    }
  }

  function scanTree(root) {
    if (!root || applying || !active) return;
    applying = true;
    try {
      if (root.nodeType === 3) {
        processTextNode(root);
        return;
      }
      if (root.nodeType === 1) {
        if (isSkippedElement(root)) return;
        processElementAttrs(root);
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
          if (n.nodeType === 1 && (SKIP_TAGS.has(n.tagName) || (n.matches && n.matches(PROSE_SELECTOR)) || n.id === 'dp-quick-panel-host')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      let node;
      while ((node = walker.nextNode())) {
        if (node.nodeType === 3) processTextNode(node);
        else if (node.nodeType === 1) processElementAttrs(node);
      }
    } finally {
      applying = false;
    }
  }

  function scheduleInitialScan() {
    const run = () => {
      idleHandle = 0;
      if (!active) return;
      scanTree(document.body);
      startObserver();
    };
    if (typeof global.requestIdleCallback === 'function') {
      idleHandle = global.requestIdleCallback(run, { timeout: 600 });
    } else {
      idleHandle = global.setTimeout(run, 120);
    }
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver((mutations) => {
      if (!active || applying) return;
      for (const m of mutations) {
        if (m.type === 'characterData') {
          scanTree(m.target);
        } else if (m.type === 'childList') {
          for (const n of m.addedNodes) {
            if (n.nodeType === 1 || n.nodeType === 3) scanTree(n);
          }
        }
      }
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  function rollback() {
    applying = true;
    try {
      for (const node of trackedNodes) {
        if (originalTexts.has(node) && node.nodeType === 3) {
          node.nodeValue = originalTexts.get(node);
        }
      }
      for (const el of trackedAttrEls) {
        const saved = originalAttrs.get(el);
        if (saved && el.isConnected) {
          for (const [attr, val] of Object.entries(saved)) {
            el.setAttribute(attr, val);
          }
        }
      }
      trackedNodes.clear();
      trackedAttrEls.clear();
      originalTexts = new WeakMap();
      originalAttrs = new WeakMap();
    } finally {
      applying = false;
    }
  }

  const mod = {
    name: 'hostI18n',
    mount(ctx) {
      const cfg = ctx.config?.i18n || {};
      if (cfg.yieldToExternal !== false) {
        const ext = detectExternalTranslator();
        if (ext) {
          document.documentElement.setAttribute('data-dream-pivot-i18n', `yielded:${ext}`);
          active = false;
          return;
        }
      }
      if (!ensureDict(ctx)) {
        document.documentElement.setAttribute('data-dream-pivot-i18n', 'pending');
        return;
      }
      active = true;
      document.documentElement.setAttribute('data-dream-pivot-i18n', 'on');
      scheduleInitialScan();
    },
    update(ctx) {
      this.destroy();
      this.mount(ctx);
    },
    destroy() {
      active = false;
      if (idleHandle) {
        if (typeof global.cancelIdleCallback === 'function') global.cancelIdleCallback(idleHandle);
        else global.clearTimeout(idleHandle);
        idleHandle = 0;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      rollback();
      document.documentElement.removeAttribute('data-dream-pivot-i18n');
    },
  };

  global.__dreamPivotModules = global.__dreamPivotModules || {};
  global.__dreamPivotModules.hostI18n = mod;
})(typeof window !== 'undefined' ? window : globalThis);
