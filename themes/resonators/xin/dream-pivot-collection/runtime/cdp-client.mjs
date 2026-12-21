// SPDX-License-Identifier: GPL-3.0-only
// Dream Pivot Collection — Minimal Zero-Dependency Loopback CDP Client (Node 18/20/22+)
// Port discovery pattern (`DevToolsActivePort`) inspired by Obsidian Prism (https://github.com/RMvdesi/obsidian-prism).
// Modified: 2026-12-21

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export function getPortFilePath() {
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort');
  }
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'Antigravity', 'DevToolsActivePort');
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(xdg, 'Antigravity', 'DevToolsActivePort');
}

export function readActivePort(portFile = getPortFilePath()) {
  try {
    const raw = fs.readFileSync(portFile, 'utf8').trim();
    const first = raw.split(/\r?\n/)[0]?.trim();
    const port = Number(first);
    if (Number.isInteger(port) && port > 0 && port < 65536) return port;
  } catch {}
  return null;
}

export function listTargets(port, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: '/json/list', timeout: timeoutMs },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve(Array.isArray(parsed) ? parsed : []);
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('CDP /json/list timeout'));
    });
    req.on('error', reject);
  });
}

function encodeClientTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(6);
    header[0] = 0x81; // FIN + text
    header[1] = 0x80 | len; // MASK + length
  } else if (len < 65536) {
    header = Buffer.alloc(8);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(14);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  const maskOffset = header.length - 4;
  const mask = crypto.randomBytes(4);
  mask.copy(header, maskOffset);
  const masked = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) {
    masked[i] = payload[i] ^ mask[i & 3];
  }
  return Buffer.concat([header, masked]);
}

function createFrameDecoder(onText, onClose) {
  let buf = Buffer.alloc(0);
  let fragments = [];
  return (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }
      const maskLen = masked ? 4 : 0;
      if (buf.length < offset + maskLen + len) return;
      let payload = buf.subarray(offset + maskLen, offset + maskLen + len);
      if (masked) {
        const mask = buf.subarray(offset, offset + 4);
        const out = Buffer.allocUnsafe(len);
        for (let i = 0; i < len; i++) out[i] = payload[i] ^ mask[i & 3];
        payload = out;
      }
      buf = buf.subarray(offset + maskLen + len);

      if (opcode === 0x8) {
        onClose?.();
        return;
      }
      if (opcode === 0x9 || opcode === 0xa) continue; // ping/pong
      if (opcode === 0x1 || opcode === 0x0) {
        fragments.push(payload);
        if (fin) {
          const full = Buffer.concat(fragments).toString('utf8');
          fragments = [];
          onText(full);
        }
      }
    }
  };
}

export function evaluateInTarget(wsUrl, expression, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') {
      reject(new Error(`Refusing non-loopback CDP host: ${u.hostname}`));
      return;
    }
    const key = crypto.randomBytes(16).toString('base64');
    const req = http.request({
      host: u.hostname,
      port: Number(u.port),
      path: `${u.pathname}${u.search}`,
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Key': key,
        'Sec-WebSocket-Version': '13',
      },
      timeout: timeoutMs,
    });

    let settled = false;
    let socket = null;
    const done = (fn, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket?.destroy();
      } catch {}
      fn(val);
    };

    const timer = setTimeout(() => done(reject, new Error('CDP evaluate timeout')), timeoutMs);

    req.on('upgrade', (_res, sock, head) => {
      socket = sock;
      const decode = createFrameDecoder(
        (text) => {
          try {
            const msg = JSON.parse(text);
            if (msg.id !== 1) return;
            if (msg.error) {
              done(reject, new Error(msg.error.message || 'CDP error'));
            } else if (msg.result?.exceptionDetails) {
              done(reject, new Error(msg.result.exceptionDetails.text || 'Runtime exception'));
            } else {
              done(resolve, msg.result?.result?.value);
            }
          } catch (err) {
            done(reject, err);
          }
        },
        () => done(reject, new Error('CDP socket closed before response'))
      );

      sock.on('data', decode);
      sock.on('error', (err) => done(reject, err));
      if (head && head.length) decode(head);

      const cmd = JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression,
          returnByValue: true,
          awaitPromise: true,
        },
      });
      sock.write(encodeClientTextFrame(cmd));
    });

    req.on('error', (err) => done(reject, err));
    req.on('timeout', () => done(reject, new Error('CDP connect timeout')));
    req.end();
  });
}

export function isMainAntigravityPage(target) {
  if (!target || target.type !== 'page' || !target.webSocketDebuggerUrl) return false;
  const url = String(target.url || '');
  if (
    url.startsWith('devtools://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('data:') ||
    url === 'about:blank'
  ) {
    return false;
  }
  return true;
}
