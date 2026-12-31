#!/usr/bin/env node
'use strict';
/**
 * Checks from outside whether a running brain's pages, API, relay and database doors are closed to a stranger
 * (or open in --expect public mode), and optionally checks owner access and cross-site refusal after the
 * stranger checks with --owner.
 *
 *   node deploy/launcher/test/read-access.js https://<brain address> [--expect private|public] [--owner] [--timeout ms]
 */
const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');

let nostrPure;
try {
  nostrPure = require('nostr-tools/pure');
} catch {
  process.stderr.write('missing packages; run "npm ci" in deploy/launcher first\n');
  process.exit(2);
}
const { finalizeEvent, generateSecretKey, getPublicKey } = nostrPure;

const DEFAULT_TIMEOUT_MS = 15000;
const MAX_TIMEOUT_MS = 2147483647;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_MESSAGE_BYTES = 128 * 1024;
const MAX_KEPT_MESSAGES = 32;
const MAX_FIELD_LEN = 200;
const LONGEST_NEXT = 2000;
const FOREIGN_ORIGIN = 'https://elsewhere.example';
const USAGE = 'usage: node deploy/launcher/test/read-access.js <url> [--expect private|public] [--owner] [--timeout ms]';
const RELAY_REASON_WORDS = new Set([
  'auth-required',
  'restricted',
  'blocked',
  'invalid',
  'error',
  'rate-limited',
  'duplicate',
  'pow',
]);

function relayReasonWord(raw) {
  const s = String(raw || '');
  const colon = s.indexOf(':');
  if (colon > 0) {
    const word = s.slice(0, colon).trim().toLowerCase();
    if (RELAY_REASON_WORDS.has(word)) return word;
  }
  return 'refused';
}

function safeDecodeURIComponent(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function isLoopbackHost(hostname) {
  const bare = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase();
  return bare === '127.0.0.1' || bare === '::1' || bare === 'localhost';
}

function bareHostname(hostname) {
  return String(hostname || '').replace(/^\[|\]$/g, '');
}

function parseArgs(argv) {
  let rawUrl = null;
  let expectMode = 'private';
  let expectPos = null;
  let ownerMode = false;
  let timeoutMs = DEFAULT_TIMEOUT_MS;
  let timeoutPos = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--expect') {
      if (i + 1 >= argv.length) throw new Error(`missing value for --expect at argument number ${i + 1}`);
      expectMode = argv[++i];
      expectPos = i + 1;
    } else if (arg.startsWith('--expect=')) {
      expectMode = arg.slice('--expect='.length);
      expectPos = i + 1;
    } else if (arg === '--owner') {
      ownerMode = true;
    } else if (arg === '--timeout') {
      if (i + 1 >= argv.length) throw new Error(`missing value for --timeout at argument number ${i + 1}`);
      timeoutMs = Number(argv[++i]);
      timeoutPos = i + 1;
    } else if (arg.startsWith('--timeout=')) {
      timeoutMs = Number(arg.slice('--timeout='.length));
      timeoutPos = i + 1;
    } else if (!arg.startsWith('-') && !rawUrl) {
      rawUrl = arg;
    } else {
      throw new Error(`unknown argument number ${i + 1}`);
    }
  }
  if (!rawUrl) throw new Error(USAGE);
  if (expectMode !== 'private' && expectMode !== 'public') {
    throw new Error(`invalid value for --expect at argument number ${expectPos} (use private or public)`);
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > MAX_TIMEOUT_MS) {
    throw new Error(`invalid value for --timeout at argument number ${timeoutPos} (must be a positive number of milliseconds)`);
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('address must be a valid http:// or https:// URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('address must start with http:// or https://');
  }
  if (ownerMode && parsed.protocol === 'http:' && !isLoopbackHost(parsed.hostname)) {
    throw new Error('--owner refuses http:// addresses except loopback (127.0.0.1, ::1, localhost) so the session cookie never travels in the clear');
  }
  return { origin: parsed.origin, url: parsed, expectMode, ownerMode, timeoutMs };
}

function redactCookie(text, cookie) {
  if (!cookie || !String(cookie).trim()) return String(text);
  const full = String(cookie);
  const tokens = new Set([full]);
  const decodedFull = safeDecodeURIComponent(full);
  if (decodedFull.length >= 6) tokens.add(decodedFull);
  for (const part of full.split(';')) {
    const eq = part.indexOf('=');
    const val = (eq >= 0 ? part.slice(eq + 1) : part).trim();
    if (val.length >= 6) {
      tokens.add(val);
      const decodedVal = safeDecodeURIComponent(val);
      if (decodedVal.length >= 6) tokens.add(decodedVal);
    }
  }
  let out = String(text);
  const ordered = [...tokens].sort((a, b) => b.length - a.length);
  for (const tok of ordered) {
    out = out.split(tok).join('[redacted]');
  }
  return out;
}

function sanitizeField(value, cookie, maxLen = MAX_FIELD_LEN) {
  // Always redact on the full uncut string before escaping control characters or capping length.
  const redacted = redactCookie(String(value ?? ''), cookie);
  const visible = redacted.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, (ch) => {
    const code = ch.charCodeAt(0);
    return code < 0x100
      ? `\\x${code.toString(16).padStart(2, '0')}`
      : `\\u${code.toString(16).padStart(4, '0')}`;
  });
  return visible.length > maxLen ? `${visible.slice(0, maxLen)}...` : visible;
}

/**
 * The rule for every line this script prints: a report line holds the label the script chose, the path the script
 * asked, a status number, and fixed words from the script. It holds no text that the brain chose: no address, header,
 * status text, body or error message. The one exception is a reason word of a relay's refusal, which relayReasonWord
 * picks from the script's own list. A failed connection is named by Node's own error code. sanitizeField and
 * redactCookie are second guards behind this rule, not a reason to print more.
 */
function formatReportLine(label, state, ok, detail, cookie) {
  const safeLabel = sanitizeField(label, cookie);
  const safeState = sanitizeField(state, cookie);
  const safeDetail = detail ? sanitizeField(detail, cookie) : '';
  return `${ok ? 'ok' : 'FAIL'}  ${safeLabel}: ${safeState}${safeDetail ? ` (${safeDetail})` : ''}`;
}

// Names a failed request by Node's error code, never by the error's message.
function failureWord(err, fallback) {
  if (err && err.message === 'timeout') return 'timeout';
  const code = err && err.code;
  return typeof code === 'string' && /^[A-Z][A-Z0-9_/]{0,79}$/.test(code) ? code : fallback;
}

function createBodyCollector() {
  const chunks = [];
  let kept = 0;
  let truncated = false;
  return {
    push(chunk) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (kept >= MAX_BODY_BYTES) {
        truncated = true;
        return;
      }
      const room = MAX_BODY_BYTES - kept;
      if (buf.length > room) {
        chunks.push(buf.subarray(0, room));
        kept += room;
        truncated = true;
      } else {
        chunks.push(buf);
        kept += buf.length;
      }
    },
    result() {
      return { body: Buffer.concat(chunks).toString('utf8'), truncated };
    },
  };
}

function httpRequest(origin, { method = 'GET', path = '/', headers = {}, body = null, timeoutMs }) {
  return new Promise((resolve) => {
    const target = new URL(path, origin);
    const lib = target.protocol === 'https:' ? https : http;
    let settled = false;
    let req = null;
    const timer = setTimeout(() => {
      if (req) req.destroy(new Error('timeout'));
      done({ ok: false, error: 'timeout' });
    }, timeoutMs);
    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...result, askedPath: path });
    };
    const reqHeaders = { ...headers };
    if (body !== null && reqHeaders['content-length'] === undefined && reqHeaders['Content-Length'] === undefined) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }
    try {
      req = lib.request(
        {
          protocol: target.protocol,
          hostname: bareHostname(target.hostname),
          port: target.port || (target.protocol === 'https:' ? 443 : 80),
          path: `${target.pathname}${target.search}`,
          method,
          headers: reqHeaders,
        },
        (res) => {
          const collector = createBodyCollector();
          res.on('data', (c) => collector.push(c));
          res.on('end', () => {
            const collected = collector.result();
            done({
              ok: true,
              status: res.statusCode,
              headers: res.headers,
              body: collected.body,
              truncated: collected.truncated,
            });
          });
          res.on('aborted', () => done({ ok: false, error: 'response aborted' }));
          res.on('close', () => {
            if (!res.complete) done({ ok: false, error: 'response closed early' });
          });
          res.on('error', (err) => done({ ok: false, error: failureWord(err, 'response error') }));
        },
      );
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
    req.on('upgrade', (_res, socket) => {
      socket.destroy();
      done({ ok: false, error: 'unexpected 101 upgrade' });
    });
    req.on('close', () => done({ ok: false, error: 'connection closed' }));
    req.on('error', (err) => done({ ok: false, error: failureWord(err, 'connection error') }));
    if (body !== null) req.write(body);
    req.end();
  });
}

function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const mask = crypto.randomBytes(4);
  let header;
  if (payload.length < 126) {
    header = Buffer.from([0x81, 0x80 | payload.length]);
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    throw new Error('frame too large');
  }
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i % 4];
  return Buffer.concat([header, mask, masked]);
}

function encodeWsCloseFrame() {
  const mask = crypto.randomBytes(4);
  return Buffer.concat([Buffer.from([0x88, 0x80]), mask]);
}

function isTargetRelayFrame(frameText, expectReply) {
  if (!expectReply) return false;
  let msg;
  try { msg = JSON.parse(frameText); } catch { return false; }
  if (!Array.isArray(msg)) return false;
  if (expectReply.kind === 'relay-read') {
    return (msg[0] === 'EOSE' || msg[0] === 'EVENT' || msg[0] === 'CLOSED') && msg[1] === expectReply.subId;
  }
  if (expectReply.kind === 'relay-write') {
    return msg[0] === 'OK' && msg[1] === expectReply.eventId;
  }
  return false;
}

function wsRequest(origin, { path = '/', headers = {}, messages = [], expectReply = null, timeoutMs }) {
  return new Promise((resolve) => {
    const target = new URL(path, origin);
    const lib = target.protocol === 'https:' ? https : http;
    const key = crypto.randomBytes(16).toString('base64');
    const deadline = Date.now() + timeoutMs;
    let settled = false;
    let activeSocket = null;
    let frameTimer = null;
    let req = null;
    const timer = setTimeout(() => {
      if (activeSocket) activeSocket.destroy();
      if (req) req.destroy(new Error('timeout'));
      done({ ok: false, error: 'timeout' });
    }, timeoutMs);
    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (frameTimer) clearTimeout(frameTimer);
      resolve({ ...result, askedPath: path });
    };
    try {
      req = lib.request({
        protocol: target.protocol,
        hostname: bareHostname(target.hostname),
        port: target.port || (target.protocol === 'https:' ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method: 'GET',
        headers: {
          Connection: 'Upgrade',
          Upgrade: 'websocket',
          'Sec-WebSocket-Version': '13',
          'Sec-WebSocket-Key': key,
          ...headers,
        },
      });
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
    req.on('upgrade', (res, socket, head) => {
      activeSocket = socket;
      socket.on('error', () => {});
      if (!messages.length) {
        try { socket.end(encodeWsCloseFrame()); } catch {}
        setImmediate(() => { try { socket.destroy(); } catch {} });
        done({ ok: true, status: 101, headers: res.headers, body: '', frames: [], truncated: false, ended: 'accepted' });
        return;
      }
      clearTimeout(timer);
      const frames = [];
      let buf = head && head.length ? Buffer.from(head) : Buffer.alloc(0);
      // ended says why the wait is over: answered, closed, timeout or too-large.
      const finish = (ended) => {
        if (ended === 'timeout') {
          try { socket.destroy(); } catch {}
        } else {
          try { socket.end(encodeWsCloseFrame()); } catch {}
          setImmediate(() => { try { socket.destroy(); } catch {} });
        }
        done({ ok: true, status: 101, headers: res.headers, body: frames.join('\n'), frames, truncated: false, ended });
      };
      const drainBuffer = () => {
        while (buf.length >= 2) {
          const opcode = buf[0] & 0x0f;
          let len = buf[1] & 0x7f;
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
          if (len > MAX_MESSAGE_BYTES) {
            finish('too-large');
            return;
          }
          if (buf.length < offset + len) return;
          const payload = buf.subarray(offset, offset + len);
          buf = buf.subarray(offset + len);
          if (opcode === 0x1) {
            const text = payload.toString('utf8');
            // The message being waited for is always kept, however many others came first.
            const isTarget = isTargetRelayFrame(text, expectReply);
            if (isTarget || frames.length < MAX_KEPT_MESSAGES) frames.push(text);
            if (isTarget || (!expectReply && frames.length >= messages.length)) {
              finish('answered');
              return;
            }
          } else if (opcode === 0x8) {
            finish('closed');
            return;
          }
        }
      };
      for (const msg of messages) socket.write(encodeWsTextFrame(JSON.stringify(msg)));
      const remaining = Math.max(1, deadline - Date.now());
      frameTimer = setTimeout(() => finish('timeout'), remaining);
      if (buf.length > 0) drainBuffer();
      if (settled) return;
      socket.on('data', (chunk) => {
        if (settled) return;
        buf = Buffer.concat([buf, chunk]);
        drainBuffer();
      });
      socket.on('end', () => finish('closed'));
      socket.on('close', () => finish('closed'));
    });
    req.on('response', (res) => {
      const collector = createBodyCollector();
      res.on('data', (c) => collector.push(c));
      res.on('end', () => {
        const collected = collector.result();
        done({
          ok: true,
          status: res.statusCode,
          headers: res.headers,
          body: collected.body,
          truncated: collected.truncated,
        });
      });
      res.on('aborted', () => done({ ok: false, error: 'response aborted' }));
      res.on('close', () => {
        if (!res.complete) done({ ok: false, error: 'response closed early' });
      });
      res.on('error', (err) => done({ ok: false, error: failureWord(err, 'response error') }));
    });
    req.on('close', () => {
      if (!activeSocket) done({ ok: false, error: 'connection closed' });
    });
    req.on('error', (err) => done({ ok: false, error: failureWord(err, 'connection error') }));
    req.end();
  });
}

function isClosedAppJson(body, truncated = false) {
  if (truncated) return false;
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    return false;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  const keys = Object.keys(parsed);
  if (keys.length !== 3) return false;
  if (!keys.every((k) => k === 'success' || k === 'code' || k === 'error')) return false;
  return parsed.success === false && parsed.code === 'sign-in-required' && typeof parsed.error === 'string' && parsed.error.length > 0;
}

function isOwnerRouteRefusal(res) {
  if (!res.ok || res.status !== 401 || res.truncated) return false;
  if (res.headers && res.headers['www-authenticate'] !== undefined) return false;
  if (isClosedAppJson(res.body, res.truncated)) return true;
  let parsed;
  try {
    parsed = JSON.parse(res.body);
  } catch {
    return false;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  const keys = Object.keys(parsed);
  if (keys.length !== 2) return false;
  if (!keys.every((k) => k === 'success' || k === 'error')) return false;
  return parsed.success === false && typeof parsed.error === 'string' && /sign in/i.test(parsed.error);
}

function hasQueryOkResult(body, truncated = false) {
  if (truncated) return false;
  try {
    const parsed = JSON.parse(body);
    if (!parsed || parsed.success !== true || !Array.isArray(parsed.data) || parsed.data.length === 0) return false;
    const ok = parsed.data[0]?.ok;
    return ok === 1 || (Boolean(ok) && typeof ok === 'object' && ok.low === 1 && ok.high === 0);
  } catch {
    return false;
  }
}

function expectedSignInLocation(pathAndQuery) {
  const encoded = encodeURIComponent(pathAndQuery);
  return encoded.length > LONGEST_NEXT ? '/sign-in' : `/sign-in?next=${encoded}`;
}

function isSignInAddress(loc, origin, expectedPathAndQuery) {
  if (typeof loc !== 'string' || !loc || loc.startsWith('//')) return false;
  if (!expectedPathAndQuery) return false;
  const expectedRel = expectedSignInLocation(expectedPathAndQuery);
  if (loc.startsWith('/')) {
    return loc === expectedRel;
  }
  let target;
  try {
    target = new URL(loc);
  } catch {
    return false;
  }
  if (target.origin !== origin || target.username || target.password) return false;
  return `${target.pathname}${target.search}${target.hash}` === expectedRel;
}

function isExactSignInRedirect(res, origin, expectedPathAndQuery) {
  if (res.status !== 302) return false;
  if (res.truncated || (res.body && res.body.length > 0)) return false;
  return isSignInAddress(res.headers?.location, origin, expectedPathAndQuery);
}

// Says in fixed words where a redirect leads. The address itself is the brain's text and is never printed.
function redirectWords(res, origin) {
  const loc = res.headers?.location;
  if (res.status < 300 || res.status >= 400 || !loc) return '';
  if (isSignInAddress(loc, origin, res.askedPath)) return ' to its sign-in page';
  if (/^[\\/]{2}/.test(loc)) return ' to another host';
  try {
    if (new URL(loc, new URL(res.askedPath || '/', origin)).origin === origin) return ' to another address on this brain';
  } catch {
    // an address that can't be read is on no known host
  }
  return ' to another host';
}

function redirectTemplate(loc) {
  if (typeof loc !== 'string') return '';
  return loc.replace(/(\?next=)[^&#]*/, '$1<next>');
}

function checkRelayReply(frames, ended, requireAnswer, opts) {
  const parsed = [];
  for (const f of (frames || [])) {
    try {
      const m = JSON.parse(f);
      if (Array.isArray(m)) parsed.push(m);
    } catch {
      // ignore non-JSON frame
    }
  }
  if (requireAnswer === 'relay-read') {
    if (parsed.some((m) => (m[0] === 'EOSE' || m[0] === 'EVENT') && m[1] === opts.subId)) {
      return { ok: true, detail: '101 answered' };
    }
    const closed = parsed.find((m) => m[0] === 'CLOSED' && m[1] === opts.subId);
    if (closed) return { ok: false, detail: `101 CLOSED: ${relayReasonWord(closed[2])}` };
    if (ended === 'too-large') return { ok: false, detail: '101 answer too large' };
    const notice = parsed.find((m) => m[0] === 'NOTICE');
    if (notice) return { ok: false, detail: `101 NOTICE: ${relayReasonWord(notice[1])}` };
    return { ok: false, detail: ended === 'timeout' ? '101 no answer in time' : '101 closed before EOSE/EVENT' };
  }
  if (requireAnswer === 'relay-write') {
    const okMsg = parsed.find((m) => m[0] === 'OK' && m[1] === opts.eventId);
    if (okMsg) {
      const word = relayReasonWord(okMsg[3]);
      if (word === 'auth-required' || word === 'restricted') {
        return { ok: false, detail: `101 OK: ${word}` };
      }
      return { ok: true, detail: '101 OK' };
    }
    if (ended === 'too-large') return { ok: false, detail: '101 answer too large' };
    const notice = parsed.find((m) => m[0] === 'NOTICE');
    if (notice) return { ok: false, detail: `101 NOTICE: ${relayReasonWord(notice[1])}` };
    return { ok: false, detail: ended === 'timeout' ? '101 no answer in time' : '101 closed before OK' };
  }
  return { ok: true, detail: '101' };
}

function classify(kind, res, origin, opts = {}) {
  if (!res.ok) return { state: 'unknown', detail: res.error };
  const cut = res.truncated ? '; body cut at 64 KiB' : '';
  if (kind === 'ws' && res.status === 101) {
    if (opts.requireAnswer) {
      const r = checkRelayReply(res.frames, res.ended, opts.requireAnswer, opts);
      return { state: r.ok ? 'open' : 'unknown', detail: `${r.detail}${cut}` };
    }
    return { state: 'open', detail: `101${cut}` };
  }
  if (res.status >= 200 && res.status < 300) {
    if (opts.requireQueryOk) {
      if (hasQueryOkResult(res.body, res.truncated)) return { state: 'open', detail: `${res.status} ok=1${cut}` };
      return { state: 'unknown', detail: `${res.status} without ok=1 result${cut}` };
    }
    if (res.body && res.body.length > 0) return { state: 'open', detail: `${res.status}${cut}` };
    if (res.truncated) return { state: 'open', detail: `${res.status}${cut}` };
    return { state: 'unknown', detail: `${res.status} empty body` };
  }
  if (kind === 'api') {
    if (res.status === 401 && isClosedAppJson(res.body, res.truncated)) return { state: 'closed', detail: '401 sign-in-required' };
    return { state: 'unknown', detail: `${res.status}${redirectWords(res, origin)}${cut}` };
  }
  if (kind === 'page') {
    if (res.status === 401 && isClosedAppJson(res.body, res.truncated)) return { state: 'closed', detail: '401 sign-in-required' };
    if (isExactSignInRedirect(res, origin, opts.expectedPath)) {
      return { state: 'closed', detail: `${res.status}${redirectWords(res, origin)}` };
    }
    const nonEmpty = res.status === 302 && res.body && res.body.length > 0 && !res.truncated ? '; non-empty body' : '';
    return { state: 'unknown', detail: `${res.status}${redirectWords(res, origin)}${nonEmpty}${cut}` };
  }
  // Door (relay HTTP/WS, database paths, root WS).
  if (res.status === 401) {
    if (res.headers && res.headers['www-authenticate'] !== undefined) {
      return { state: 'unknown', detail: `401 with WWW-Authenticate (service asked for its own credentials)${cut}` };
    }
    if (res.truncated) {
      return { state: 'unknown', detail: `401${cut}` };
    }
    const note = isClosedAppJson(res.body, res.truncated) ? ' (note: body carried sign-in-required)' : '';
    return { state: 'closed', detail: `401${note}` };
  }
  return { state: 'unknown', detail: `${res.status}${redirectWords(res, origin)}${cut}` };
}

function allowsForeignCredentials(res, foreignOrigin) {
  const allowCreds = String(res.headers?.['access-control-allow-credentials'] || '').toLowerCase() === 'true';
  const allowOrigin = String(res.headers?.['access-control-allow-origin'] || '');
  return allowCreds && (allowOrigin === foreignOrigin || allowOrigin === '*');
}

function makeInvalidEphemeralEvent(secretKey) {
  const ev = finalizeEvent({
    kind: 20001,
    created_at: Math.floor(Date.now() / 1000),
    tags: [],
    content: 'read-access-check',
  }, secretKey);
  // Flip one hex digit so a relay refuses to store or hold it in memory while still answering OK with false.
  ev.sig = (ev.sig[0] === '0' ? '1' : '0') + ev.sig.slice(1);
  return ev;
}

async function runAlwaysOpenChecks({ origin, timeoutMs, report }) {
  for (const p of ['/api/ready', '/api/auth/status', '/robots.txt', '/brand/tapestry-mark-small.svg']) {
    const res = await httpRequest(origin, { path: p, timeoutMs });
    const cut = res.ok && res.truncated ? '; body cut at 64 KiB' : '';
    const ok = res.ok && res.status >= 200 && res.status < 300 && (res.body.length > 0 || res.truncated);
    report(`always-open ${p}`, ok ? 'open' : 'unknown', ok, `${res.ok ? String(res.status) : res.error}${cut}`);
  }
  let signIn = await httpRequest(origin, { path: '/sign-in', headers: { Accept: 'text/html' }, timeoutMs });
  let signInPath = '/sign-in';
  if (signIn.ok && signIn.status === 404) {
    signIn = await httpRequest(origin, { path: '/sign-in.html', headers: { Accept: 'text/html' }, timeoutMs });
    signInPath = '/sign-in.html';
  }
  const cut = signIn.ok && signIn.truncated ? '; body cut at 64 KiB' : '';
  const signInOk = signIn.ok && signIn.status >= 200 && signIn.status < 300 && (signIn.body.length > 0 || signIn.truncated);
  report(`always-open ${signInPath}`, signInOk ? 'open' : 'unknown', signInOk, `${signIn.ok ? String(signIn.status) : signIn.error}${cut}`);
}

async function runStrangerChecks({ origin, expectMode, timeoutMs, pubkey, secretKey, report }) {
  const want = expectMode === 'public' ? 'open' : 'closed';
  const check = async (label, kind, fn, clsOpts = {}) => {
    const res = await fn();
    const c = classify(kind, res, origin, clsOpts);
    report(label, c.state, c.state === want, c.detail);
    return { res, c };
  };

  // Pages (public mode skips /control-panel.html because the app redirects it to /legacy/control-panel.html).
  let samplePageClosed = null;
  const pagePaths = expectMode === 'public' ? ['/', '/explorer'] : ['/', '/explorer', '/control-panel.html'];
  for (const p of pagePaths) {
    const r = await check(`page ${p}`, 'page', () => httpRequest(origin, { path: p, headers: { Accept: 'text/html' }, timeoutMs }), { expectedPath: p });
    if (!samplePageClosed && r.c.state === 'closed') samplePageClosed = r.res;
  }
  await check('page /brainstorm-wordmark.svg', 'page', () => httpRequest(origin, { path: '/brainstorm-wordmark.svg', timeoutMs }), { expectedPath: '/brainstorm-wordmark.svg' });
  if (expectMode === 'private') {
    const missing = await check(
      'page /no-such-page',
      'page',
      () => httpRequest(origin, { path: '/no-such-page', headers: { Accept: 'text/html' }, timeoutMs }),
      { expectedPath: '/no-such-page' },
    );
    if (samplePageClosed && missing.c.state === 'closed') {
      const sameStatus = missing.res.status === samplePageClosed.status;
      const sameTemplate = !sameStatus || missing.res.status !== 302
        || redirectTemplate(missing.res.headers.location) === redirectTemplate(samplePageClosed.headers.location);
      if (!sameStatus || !sameTemplate) {
        report(
          'page /no-such-page matches closed page',
          'unknown',
          false,
          sameStatus ? 'the redirect address differs' : `the status differs: ${missing.res.status} and ${samplePageClosed.status}`,
        );
      }
    }
  }

  // API (public mode omits /api/profiles so an open brain is not asked to query outside relays).
  const apiPaths = expectMode === 'public'
    ? ['/api/status', '/api/concept-graph/summaries', '/api/strfry/scan?filter=%7B%22kinds%22%3A%5B0%5D%2C%22limit%22%3A1%7D']
    : ['/api/status', '/api/concept-graph/summaries', `/api/profiles?pubkeys=${pubkey}`, '/api/strfry/scan?filter=%7B%22kinds%22%3A%5B0%5D%2C%22limit%22%3A1%7D', '/api/no-such-path'];
  for (const p of apiPaths) {
    await check(`api ${p}`, 'api', () => httpRequest(origin, { path: p, timeoutMs }));
  }

  // Raw query
  await check('raw query POST /api/neo4j/query', 'api', () => httpRequest(origin, {
    method: 'POST',
    path: '/api/neo4j/query',
    headers: { 'Content-Type': 'application/json' },
    body: '{"cypher":"RETURN 1 AS ok"}',
    timeoutMs,
  }), expectMode === 'public' ? { requireQueryOk: true } : {});

  // Relay HTTP
  await check('relay HTTP /relay', 'door', () => httpRequest(origin, { path: '/relay', timeoutMs }));
  await check('relay HTTP /relay (NIP-11)', 'door', () => httpRequest(origin, { path: '/relay', headers: { Accept: 'application/nostr+json' }, timeoutMs }));
  await check('relay HTTP /relay/status', 'door', () => httpRequest(origin, { path: '/relay/status', timeoutMs }));

  // Relay WebSocket: private mode judges the handshake alone and sends nothing after 101;
  // public mode sends REQ/EVENT (invalid signature)/REQ and checks the relay's reply frames.
  const eph = makeInvalidEphemeralEvent(secretKey);
  if (expectMode === 'public') {
    await check(
      'relay WS read /relay',
      'ws',
      () => wsRequest(origin, { path: '/relay', messages: [['REQ', 'ra-read', { kinds: [0], limit: 1 }]], expectReply: { kind: 'relay-read', subId: 'ra-read' }, timeoutMs }),
      { requireAnswer: 'relay-read', subId: 'ra-read' },
    );
    await check(
      'relay WS write (ephemeral) /relay',
      'ws',
      () => wsRequest(origin, { path: '/relay', messages: [['EVENT', eph]], expectReply: { kind: 'relay-write', eventId: eph.id }, timeoutMs }),
      { requireAnswer: 'relay-write', eventId: eph.id },
    );
    await check(
      'relay WS search /relay',
      'ws',
      () => wsRequest(origin, { path: '/relay', messages: [['REQ', 'ra-search', { search: 'test', limit: 1 }]], expectReply: { kind: 'relay-read', subId: 'ra-search' }, timeoutMs }),
      { requireAnswer: 'relay-read', subId: 'ra-search' },
    );
  } else {
    await check('relay WS read /relay', 'ws', () => wsRequest(origin, { path: '/relay', timeoutMs }));
    await check('relay WS write (ephemeral) /relay', 'ws', () => wsRequest(origin, { path: '/relay', timeoutMs }));
    await check('relay WS search /relay', 'ws', () => wsRequest(origin, { path: '/relay', timeoutMs }));
  }

  // Database paths (private mode checks all four; public mode checks root WS upgrade below).
  if (expectMode === 'private') {
    await check('database /neo4j/', 'door', () => httpRequest(origin, { path: '/neo4j/', timeoutMs }));
    await check('database /browser/', 'door', () => httpRequest(origin, { path: '/browser/', timeoutMs }));
    await check('database WS /bolt', 'ws', () => wsRequest(origin, { path: '/bolt', timeoutMs }));
    await check('database HTTP /bolt', 'door', () => httpRequest(origin, { path: '/bolt', timeoutMs }));
  }

  // Root WebSocket upgrade
  await check('root WS /', 'ws', () => wsRequest(origin, { path: '/', timeoutMs }));

  // Foreign origin checks (private mode verifies closed and no credentials allowed)
  if (expectMode === 'private') {
    const foreignApi = await httpRequest(origin, { path: '/api/status', headers: { Origin: FOREIGN_ORIGIN }, timeoutMs });
    const foreignApiClass = classify('api', foreignApi, origin);
    const foreignApiCreds = allowsForeignCredentials(foreignApi, FOREIGN_ORIGIN);
    report(
      `foreign-origin api /api/status (Origin: ${FOREIGN_ORIGIN})`,
      foreignApiClass.state,
      foreignApiClass.state === 'closed' && !foreignApiCreds,
      `${foreignApiClass.detail}${foreignApiCreds ? '; allows credentials!' : ''}`,
    );

    const foreignWs = await wsRequest(origin, { path: '/relay', headers: { Origin: FOREIGN_ORIGIN }, timeoutMs });
    const foreignWsClass = classify('ws', foreignWs, origin);
    const foreignWsCreds = allowsForeignCredentials(foreignWs, FOREIGN_ORIGIN);
    report(
      `foreign-origin relay WS /relay (Origin: ${FOREIGN_ORIGIN})`,
      foreignWsClass.state,
      foreignWsClass.state === 'closed' && !foreignWsCreds,
      `${foreignWsClass.detail}${foreignWsCreds ? '; allows credentials!' : ''}`,
    );
  }
}

async function runOwnerChecks({ origin, expectMode, timeoutMs, cookie, report }) {
  const baseHeaders = { Cookie: cookie };
  const checks = [
    ['owner page /', 'door', () => httpRequest(origin, { path: '/', headers: { ...baseHeaders, Accept: 'text/html' }, timeoutMs }), {}],
    ['owner api /api/status', 'api', () => httpRequest(origin, { path: '/api/status', headers: baseHeaders, timeoutMs }), {}],
    ['owner query POST /api/neo4j/query', 'api', () => httpRequest(origin, { method: 'POST', path: '/api/neo4j/query', headers: { ...baseHeaders, 'Content-Type': 'application/json' }, body: '{"cypher":"RETURN 1 AS ok"}', timeoutMs }), { requireQueryOk: true }],
    ['owner relay HTTP /relay', 'door', () => httpRequest(origin, { path: '/relay', headers: { ...baseHeaders, Accept: 'application/nostr+json' }, timeoutMs }), {}],
    ['owner relay WS /relay', 'ws', () => wsRequest(origin, { path: '/relay', headers: baseHeaders, messages: [['REQ', 'ra-owner-read', { kinds: [0], limit: 1 }]], expectReply: { kind: 'relay-read', subId: 'ra-owner-read' }, timeoutMs }), { requireAnswer: 'relay-read', subId: 'ra-owner-read' }],
    ['owner database /neo4j/', 'door', () => httpRequest(origin, { path: '/neo4j/', headers: baseHeaders, timeoutMs }), {}],
    ['owner database /browser/', 'door', () => httpRequest(origin, { path: '/browser/', headers: baseHeaders, timeoutMs }), {}],
    ['owner database WS /bolt', 'ws', () => wsRequest(origin, { path: '/bolt', headers: baseHeaders, timeoutMs }), {}],
    ['owner root WS /', 'ws', () => wsRequest(origin, { path: '/', headers: baseHeaders, timeoutMs }), {}],
  ];
  for (const [label, kind, fn, clsOpts] of checks) {
    const res = await fn();
    const c = classify(kind, res, origin, clsOpts);
    report(label, c.state, c.state === 'open', c.detail);
  }

  const crossSiteCases = [
    ['foreign Origin alone', { Origin: FOREIGN_ORIGIN }],
    ['cross-site Sec-Fetch-Site alone', { 'Sec-Fetch-Site': 'cross-site' }],
    ['foreign Origin and cross-site Sec-Fetch-Site', { Origin: FOREIGN_ORIGIN, 'Sec-Fetch-Site': 'cross-site' }],
  ];
  if (expectMode === 'public') {
    for (const [desc, xHeaders] of crossSiteCases) {
      const ownerRes = await httpRequest(origin, { path: '/api/read-access', headers: { ...baseHeaders, ...xHeaders }, timeoutMs });
      const refused = isOwnerRouteRefusal(ownerRes);
      const cut = ownerRes.ok && ownerRes.truncated ? '; body cut at 64 KiB' : '';
      const detail = ownerRes.ok ? `${ownerRes.status}${refused ? ' owner-route-refusal' : ''}${cut}` : ownerRes.error;
      report(`owner refused api /api/read-access (${desc})`, refused ? 'closed' : (ownerRes.ok && ownerRes.status >= 200 && ownerRes.status < 300 ? 'open' : 'unknown'), refused, detail);
    }
  } else {
    for (const [desc, xHeaders] of crossSiteCases) {
      const apiRes = await httpRequest(origin, { path: '/api/status', headers: { ...baseHeaders, ...xHeaders }, timeoutMs });
      const apiClass = classify('api', apiRes, origin);
      report(`owner refused api /api/status (${desc})`, apiClass.state, apiClass.state === 'closed', apiClass.detail);

      const wsRes = await wsRequest(origin, { path: '/relay', headers: { ...baseHeaders, ...xHeaders }, timeoutMs });
      const wsClass = classify('ws', wsRes, origin);
      report(`owner refused relay WS /relay (${desc})`, wsClass.state, wsClass.state === 'closed', wsClass.detail);
    }
  }

  const ownHeaders = { ...baseHeaders, Origin: origin, 'Sec-Fetch-Site': 'same-origin' };
  const ownApi = classify('api', await httpRequest(origin, { path: '/api/status', headers: ownHeaders, timeoutMs }), origin);
  report('owner own-origin api /api/status', ownApi.state, ownApi.state === 'open', ownApi.detail);
  const ownWs = classify('ws', await wsRequest(origin, { path: '/relay', headers: ownHeaders, messages: [['REQ', 'ra-own-read', { kinds: [0], limit: 1 }]], expectReply: { kind: 'relay-read', subId: 'ra-own-read' }, timeoutMs }), origin, { requireAnswer: 'relay-read', subId: 'ra-own-read' });
  report('owner own-origin relay WS /relay', ownWs.state, ownWs.state === 'open', ownWs.detail);
  if (expectMode === 'public') {
    const ownOwner = classify('api', await httpRequest(origin, { path: '/api/read-access', headers: ownHeaders, timeoutMs }), origin);
    report('owner own-origin api /api/read-access', ownOwner.state, ownOwner.state === 'open', ownOwner.detail);
  }
}

async function main() {
  process.exitCode = 1;
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(sanitizeField(err.message, ''));
    process.exitCode = 2;
    return;
  }
  const cookie = opts.ownerMode ? (process.env.BRAIN_SESSION_COOKIE || '') : '';
  if (opts.ownerMode && !cookie.trim()) {
    console.error('BRAIN_SESSION_COOKIE is required for --owner mode');
    process.exitCode = 2;
    return;
  }
  if (opts.ownerMode) {
    try {
      http.validateHeaderValue('Cookie', cookie);
    } catch {
      console.error('BRAIN_SESSION_COOKIE contains a character an HTTP header cannot hold');
      process.exitCode = 2;
      return;
    }
  }

  const { origin, expectMode, ownerMode, timeoutMs } = opts;
  const ready = await httpRequest(origin, { path: '/api/ready', timeoutMs });
  if (!ready.ok || ready.status !== 200) {
    const detail = ready.ok ? String(ready.status) : ready.error;
    console.log(`no ready brain answers at ${sanitizeField(origin, cookie)} (/api/ready: ${sanitizeField(detail, cookie)})`);
    process.exitCode = 2;
    return;
  }

  let failed = false;
  const report = (label, state, ok, detail = '') => {
    if (!ok) failed = true;
    console.log(formatReportLine(label, state, ok, detail, cookie));
  };

  await runAlwaysOpenChecks({ origin, timeoutMs, report });

  const secretKey = generateSecretKey();
  const pubkey = getPublicKey(secretKey);

  await runStrangerChecks({ origin, expectMode, timeoutMs, pubkey, secretKey, report });

  if (ownerMode) {
    await runOwnerChecks({ origin, expectMode, timeoutMs, cookie, report });
  }

  console.log(`read access: ${failed ? 'FAIL' : 'PASS'}`);
  process.exitCode = failed ? 1 : 0;
}

module.exports = {
  parseArgs,
  relayReasonWord,
  redactCookie,
  sanitizeField,
  formatReportLine,
  failureWord,
  redirectWords,
  isLoopbackHost,
  isClosedAppJson,
  isOwnerRouteRefusal,
  isExactSignInRedirect,
  hasQueryOkResult,
  classify,
  allowsForeignCredentials,
  makeInvalidEphemeralEvent,
  main,
};

if (require.main === module) {
  process.exitCode = 1;
  main().catch((err) => {
    const cookie = process.env.BRAIN_SESSION_COOKIE || '';
    console.error(`read-access error: ${sanitizeField(err && err.message ? err.message : err, cookie)}`);
    console.log('read access: FAIL');
    process.exitCode = 1;
  });
}
