#!/usr/bin/env node
'use strict';
/**
 * Checks from outside whether a running brain's pages, API, relay and database doors are closed to a stranger
 * (or open in --expect public mode), and optionally checks owner access and cross-site refusal with --owner.
 *
 *   node deploy/launcher/test/read-access.js https://<brain address> [--expect private|public] [--owner] [--timeout ms]
 */
const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');
const { finalizeEvent, generateSecretKey, getPublicKey } = require('nostr-tools/pure');

const DEFAULT_TIMEOUT_MS = 15000;
const FOREIGN_ORIGIN = 'https://elsewhere.example';

function parseArgs(argv) {
  let rawUrl = null;
  let expectMode = 'private';
  let ownerMode = false;
  let timeoutMs = DEFAULT_TIMEOUT_MS;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--expect') {
      expectMode = argv[++i];
    } else if (arg.startsWith('--expect=')) {
      expectMode = arg.slice('--expect='.length);
    } else if (arg === '--owner') {
      ownerMode = true;
    } else if (arg === '--timeout') {
      timeoutMs = Number(argv[++i]);
    } else if (arg.startsWith('--timeout=')) {
      timeoutMs = Number(arg.slice('--timeout='.length));
    } else if (!arg.startsWith('-') && !rawUrl) {
      rawUrl = arg;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!rawUrl) throw new Error('usage: node deploy/launcher/test/read-access.js <url> [--expect private|public] [--owner]');
  if (expectMode !== 'private' && expectMode !== 'public') {
    throw new Error(`--expect must be "private" or "public", not "${expectMode}"`);
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error(`--timeout must be a positive number of milliseconds`);
  }
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('address must start with http:// or https://');
  }
  return { origin: parsed.origin, url: parsed, expectMode, ownerMode, timeoutMs };
}

function redactCookie(text, cookie) {
  if (!cookie) return text;
  let out = String(text).split(cookie).join('[redacted]');
  for (const part of cookie.split(';')) {
    const eq = part.indexOf('=');
    const val = (eq >= 0 ? part.slice(eq + 1) : part).trim();
    if (val.length >= 6) out = out.split(val).join('[redacted]');
  }
  return out;
}

function httpRequest(origin, { method = 'GET', path = '/', headers = {}, body = null, timeoutMs }) {
  return new Promise((resolve) => {
    const target = new URL(path, origin);
    const lib = target.protocol === 'https:' ? https : http;
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const reqHeaders = { ...headers };
    if (body !== null && reqHeaders['content-length'] === undefined && reqHeaders['Content-Length'] === undefined) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }
    const req = lib.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || (target.protocol === 'https:' ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method,
        headers: reqHeaders,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          done({
            ok: true,
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
        res.on('error', (err) => done({ ok: false, error: err.code || err.message || 'response error' }));
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('timeout'));
    });
    req.on('error', (err) => done({ ok: false, error: err.message === 'timeout' ? 'timeout' : (err.code || err.message || 'connection error') }));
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

function wsRequest(origin, { path = '/', headers = {}, messages = [], timeoutMs }) {
  return new Promise((resolve) => {
    const target = new URL(path, origin);
    const lib = target.protocol === 'https:' ? https : http;
    const key = crypto.randomBytes(16).toString('base64');
    let settled = false;
    let activeSocket = null;
    const timer = setTimeout(() => {
      if (activeSocket) activeSocket.destroy();
      req.destroy();
      done({ ok: false, error: 'timeout' });
    }, timeoutMs);
    const done = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const req = lib.request({
      protocol: target.protocol,
      hostname: target.hostname,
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
    req.on('upgrade', (res, socket) => {
      activeSocket = socket;
      clearTimeout(timer);
      socket.on('error', () => {});
      if (!messages.length) {
        socket.end(encodeWsCloseFrame());
        done({ ok: true, status: 101, headers: res.headers, body: '', frames: [] });
        return;
      }
      const frames = [];
      let buf = Buffer.alloc(0);
      for (const msg of messages) socket.write(encodeWsTextFrame(JSON.stringify(msg)));
      const finish = () => {
        try { socket.end(encodeWsCloseFrame()); } catch {}
        setImmediate(() => { try { socket.destroy(); } catch {} });
        done({ ok: true, status: 101, headers: res.headers, body: frames.join('\n'), frames });
      };
      const frameTimer = setTimeout(finish, Math.min(timeoutMs, 1500));
      socket.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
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
          if (buf.length < offset + len) return;
          const payload = buf.subarray(offset, offset + len);
          buf = buf.subarray(offset + len);
          if (opcode === 0x1) {
            frames.push(payload.toString('utf8'));
            if (frames.length >= messages.length) {
              clearTimeout(frameTimer);
              finish();
              return;
            }
          } else if (opcode === 0x8) {
            clearTimeout(frameTimer);
            finish();
            return;
          }
        }
      });
      socket.on('end', () => { clearTimeout(frameTimer); finish(); });
      socket.on('close', () => { clearTimeout(frameTimer); finish(); });
    });
    req.on('response', (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => done({ ok: true, status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', (err) => done({ ok: false, error: err.code || err.message || 'response error' }));
    });
    req.on('error', (err) => done({ ok: false, error: err.code || err.message || 'connection error' }));
    req.end();
  });
}

function isJsonSignInRequired(body) {
  try {
    const parsed = JSON.parse(body);
    return parsed && parsed.code === 'sign-in-required';
  } catch {
    return false;
  }
}

function isSameOriginSignInRedirect(res, origin, expectedNext) {
  if (![301, 302, 303, 307, 308].includes(res.status)) return false;
  const loc = res.headers.location;
  if (!loc) return false;
  let target;
  try {
    target = new URL(loc, origin);
  } catch {
    return false;
  }
  if (target.origin !== origin) return false;
  if (target.pathname !== '/sign-in' && target.pathname !== '/sign-in.html') return false;
  if (expectedNext !== undefined && target.searchParams.get('next') !== expectedNext) return false;
  return true;
}

function classify(kind, res, origin, opts = {}) {
  if (!res.ok) return { state: 'unknown', detail: res.error };
  if (kind === 'ws' && res.status === 101) return { state: 'open', detail: '101' };
  if (res.status >= 200 && res.status < 300) {
    if (res.body && res.body.length > 0) return { state: 'open', detail: String(res.status) };
    return { state: 'unknown', detail: `${res.status} empty body` };
  }
  if (kind === 'api') {
    if (res.status === 401 && isJsonSignInRequired(res.body)) return { state: 'closed', detail: '401 sign-in-required' };
    return { state: 'unknown', detail: String(res.status) };
  }
  if (kind === 'page') {
    if (res.status === 401 && isJsonSignInRequired(res.body)) return { state: 'closed', detail: '401 sign-in-required' };
    if (isSameOriginSignInRedirect(res, origin, opts.expectedNext)) {
      return { state: 'closed', detail: `${res.status} -> ${res.headers.location}` };
    }
    return { state: 'unknown', detail: `${res.status}${res.headers.location ? ` -> ${res.headers.location}` : ''}` };
  }
  // Door (relay HTTP/WS, database paths, root WS).
  if (res.status === 401) {
    const note = isJsonSignInRequired(res.body) ? ' (note: body carried sign-in-required)' : '';
    return { state: 'closed', detail: `401${note}` };
  }
  return { state: 'unknown', detail: String(res.status) };
}

function allowsForeignCredentials(res, foreignOrigin) {
  const allowCreds = String(res.headers?.['access-control-allow-credentials'] || '').toLowerCase() === 'true';
  const allowOrigin = String(res.headers?.['access-control-allow-origin'] || '');
  return allowCreds && (allowOrigin === foreignOrigin || allowOrigin === '*');
}

function makeEphemeralEvent(secretKey) {
  return finalizeEvent({
    kind: 20001,
    created_at: Math.floor(Date.now() / 1000),
    tags: [],
    content: 'read-access-check',
  }, secretKey);
}

async function runAlwaysOpenChecks({ origin, timeoutMs, report }) {
  for (const p of ['/api/ready', '/api/auth/status', '/robots.txt']) {
    const res = await httpRequest(origin, { path: p, timeoutMs });
    const ok = res.ok && res.status >= 200 && res.status < 300 && res.body.length > 0;
    report(`always-open ${p}`, ok ? 'open' : 'unknown', ok, res.ok ? String(res.status) : res.error);
  }
  let signIn = await httpRequest(origin, { path: '/sign-in', headers: { Accept: 'text/html' }, timeoutMs });
  let signInPath = '/sign-in';
  if (signIn.ok && signIn.status === 404) {
    signIn = await httpRequest(origin, { path: '/sign-in.html', headers: { Accept: 'text/html' }, timeoutMs });
    signInPath = '/sign-in.html';
  }
  const signInOk = signIn.ok && signIn.status >= 200 && signIn.status < 300 && signIn.body.length > 0;
  report(`always-open ${signInPath}`, signInOk ? 'open' : 'unknown', signInOk, signIn.ok ? String(signIn.status) : signIn.error);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  const cookie = opts.ownerMode ? (process.env.BRAIN_SESSION_COOKIE || '') : '';
  if (opts.ownerMode && !cookie) {
    console.error('BRAIN_SESSION_COOKIE is required for --owner mode');
    process.exit(2);
  }

  const { origin, expectMode, ownerMode, timeoutMs } = opts;
  const ready = await httpRequest(origin, { path: '/api/ready', timeoutMs });
  if (!ready.ok || ready.status !== 200) {
    const detail = ready.ok ? String(ready.status) : ready.error;
    console.log(redactCookie(`no ready brain answers at ${origin} (/api/ready: ${detail})`, cookie));
    process.exit(2);
  }

  let failed = false;
  const report = (label, state, ok, detail = '') => {
    if (!ok) failed = true;
    const line = `${ok ? 'ok' : 'FAIL'}  ${label}: ${state}${detail ? ` (${detail})` : ''}`;
    console.log(redactCookie(line, cookie));
  };

  await runAlwaysOpenChecks({ origin, timeoutMs, report });

  const secretKey = generateSecretKey();
  const pubkey = getPublicKey(secretKey);

  if (ownerMode) {
    const baseHeaders = { Cookie: cookie };
    const checks = [
      ['owner page /', 'door', () => httpRequest(origin, { path: '/', headers: { ...baseHeaders, Accept: 'text/html' }, timeoutMs })],
      ['owner api /api/status', 'api', () => httpRequest(origin, { path: '/api/status', headers: baseHeaders, timeoutMs })],
      ['owner query POST /api/neo4j/query', 'api', () => httpRequest(origin, { method: 'POST', path: '/api/neo4j/query', headers: { ...baseHeaders, 'Content-Type': 'application/json' }, body: '{"cypher":"RETURN 1 AS ok"}', timeoutMs })],
      ['owner relay HTTP /relay', 'door', () => httpRequest(origin, { path: '/relay', headers: { ...baseHeaders, Accept: 'application/nostr+json' }, timeoutMs })],
      ['owner relay WS /relay', 'ws', () => wsRequest(origin, { path: '/relay', headers: baseHeaders, messages: [['REQ', 'ra-read', { kinds: [0], limit: 1 }]], timeoutMs })],
      ['owner database /neo4j/', 'door', () => httpRequest(origin, { path: '/neo4j/', headers: baseHeaders, timeoutMs })],
      ['owner database /browser/', 'door', () => httpRequest(origin, { path: '/browser/', headers: baseHeaders, timeoutMs })],
      ['owner database WS /bolt', 'ws', () => wsRequest(origin, { path: '/bolt', headers: baseHeaders, timeoutMs })],
      ['owner root WS /', 'ws', () => wsRequest(origin, { path: '/', headers: baseHeaders, timeoutMs })],
    ];
    for (const [label, kind, fn] of checks) {
      const res = await fn();
      const c = classify(kind, res, origin);
      report(label, c.state, c.state === 'open', c.detail);
    }

    const crossSiteCases = [
      ['foreign Origin alone', { Origin: FOREIGN_ORIGIN }],
      ['cross-site Sec-Fetch-Site alone', { 'Sec-Fetch-Site': 'cross-site' }],
      ['foreign Origin and cross-site Sec-Fetch-Site', { Origin: FOREIGN_ORIGIN, 'Sec-Fetch-Site': 'cross-site' }],
    ];
    for (const [desc, xHeaders] of crossSiteCases) {
      const apiRes = await httpRequest(origin, { path: '/api/status', headers: { ...baseHeaders, ...xHeaders }, timeoutMs });
      const apiClass = classify('api', apiRes, origin);
      report(`owner refused api /api/status (${desc})`, apiClass.state, apiClass.state === 'closed', apiClass.detail);

      const wsRes = await wsRequest(origin, { path: '/relay', headers: { ...baseHeaders, ...xHeaders }, timeoutMs });
      const wsClass = classify('ws', wsRes, origin);
      report(`owner refused relay WS /relay (${desc})`, wsClass.state, wsClass.state === 'closed', wsClass.detail);
    }

    const ownHeaders = { ...baseHeaders, Origin: origin, 'Sec-Fetch-Site': 'same-origin' };
    const ownApi = classify('api', await httpRequest(origin, { path: '/api/status', headers: ownHeaders, timeoutMs }), origin);
    report('owner own-origin api /api/status', ownApi.state, ownApi.state === 'open', ownApi.detail);
    const ownWs = classify('ws', await wsRequest(origin, { path: '/relay', headers: ownHeaders, timeoutMs }), origin);
    report('owner own-origin relay WS /relay', ownWs.state, ownWs.state === 'open', ownWs.detail);
  } else {
    const want = expectMode === 'public' ? 'open' : 'closed';
    const check = async (label, kind, fn, clsOpts = {}) => {
      const res = await fn();
      const c = classify(kind, res, origin, clsOpts);
      report(label, c.state, c.state === want, c.detail);
      return { res, c };
    };

    // Pages
    let samplePageClosed = null;
    for (const p of ['/', '/explorer', '/control-panel.html']) {
      const r = await check(`page ${p}`, 'page', () => httpRequest(origin, { path: p, headers: { Accept: 'text/html' }, timeoutMs }));
      if (!samplePageClosed && r.c.state === 'closed') samplePageClosed = r.res;
    }
    await check('page /brainstorm-wordmark.svg', 'page', () => httpRequest(origin, { path: '/brainstorm-wordmark.svg', timeoutMs }));
    if (expectMode === 'private') {
      const missing = await check(
        'page /no-such-page',
        'page',
        () => httpRequest(origin, { path: '/no-such-page', headers: { Accept: 'text/html' }, timeoutMs }),
        { expectedNext: '/no-such-page' },
      );
      if (samplePageClosed && missing.c.state === 'closed' && missing.res.status !== samplePageClosed.status) {
        report('page /no-such-page status matches closed page', 'unknown', false, `${missing.res.status} vs ${samplePageClosed.status}`);
      }
    }

    // API
    for (const p of [
      '/api/status',
      '/api/concept-graph/summaries',
      `/api/profiles?pubkeys=${pubkey}`,
      '/api/strfry/scan?filter=%7B%22kinds%22%3A%5B0%5D%2C%22limit%22%3A1%7D',
    ]) {
      await check(`api ${p}`, 'api', () => httpRequest(origin, { path: p, timeoutMs }));
    }
    if (expectMode === 'private') {
      await check('api /api/no-such-path', 'api', () => httpRequest(origin, { path: '/api/no-such-path', timeoutMs }));
    }

    // Raw query
    await check('raw query POST /api/neo4j/query', 'api', () => httpRequest(origin, {
      method: 'POST',
      path: '/api/neo4j/query',
      headers: { 'Content-Type': 'application/json' },
      body: '{"cypher":"RETURN 1 AS ok"}',
      timeoutMs,
    }));

    // Relay HTTP
    await check('relay HTTP /relay', 'door', () => httpRequest(origin, { path: '/relay', timeoutMs }));
    await check('relay HTTP /relay (NIP-11)', 'door', () => httpRequest(origin, { path: '/relay', headers: { Accept: 'application/nostr+json' }, timeoutMs }));
    await check('relay HTTP /relay/status', 'door', () => httpRequest(origin, { path: '/relay/status', timeoutMs }));

    // Relay WebSocket: read, ephemeral write, search
    const eph = makeEphemeralEvent(secretKey);
    const relayRead = await wsRequest(origin, { path: '/relay', messages: [['REQ', 'ra-read', { kinds: [0], limit: 1 }]], timeoutMs });
    const relayReadClass = classify('ws', relayRead, origin);
    report('relay WS read /relay', relayReadClass.state, relayReadClass.state === want, relayReadClass.detail);

    const relayWrite = await wsRequest(origin, { path: '/relay', messages: [['EVENT', eph]], timeoutMs });
    const relayWriteClass = classify('ws', relayWrite, origin);
    report('relay WS write (ephemeral) /relay', relayWriteClass.state, relayWriteClass.state === want, relayWriteClass.detail);

    const relaySearch = await wsRequest(origin, { path: '/relay', messages: [['REQ', 'ra-search', { search: 'test', limit: 1 }]], timeoutMs });
    const relaySearchClass = classify('ws', relaySearch, origin);
    report('relay WS search /relay', relaySearchClass.state, relaySearchClass.state === want, relaySearchClass.detail);

    // Database paths (private mode expects closed; public mode checks root upgrade, pages, API, relay)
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

  console.log(`read access: ${failed ? 'FAIL' : 'PASS'}`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  const cookie = process.env.BRAIN_SESSION_COOKIE || '';
  console.error(redactCookie(`read-access error: ${err && err.message ? err.message : err}`, cookie));
  console.log('read access: FAIL');
  process.exit(1);
});
