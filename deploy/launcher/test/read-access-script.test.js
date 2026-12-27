'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { verifyEvent } = require('nostr-tools/pure');
const { redactCookie, isLoopbackHost } = require('./read-access');

const SCRIPT = path.join(__dirname, 'read-access.js');
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const OWNER_COOKIE = 'bs_session=secret-owner-cookie-value-99999';

function acceptKey(clientKey) {
  return crypto.createHash('sha1').update(clientKey + WS_GUID).digest('base64');
}

function sendWsText(socket, text) {
  const payload = Buffer.from(text, 'utf8');
  let header;
  if (payload.length < 126) {
    header = Buffer.from([0x81, payload.length]);
  } else {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
  }
  socket.write(Buffer.concat([header, payload]));
}

function sendWsClose(socket) {
  socket.end(Buffer.from([0x88, 0x00]));
}

function createStandInBrain(opts = {}) {
  const {
    mode = 'private',
    openDoor = null,
    readyStatus = 200,
    alwaysOpenFault = null,
    fault = null,
    ownerCookie = OWNER_COOKIE,
    ignoreOrigin = false,
    ignoreSecFetchSite = false,
    ignoreBothOnly = false,
    ignoreRelayOriginOnly = false,
    refuseOwnOrigin = false,
    closeOwnerDoor = null,
    signInLocation = '/sign-in',
    missingPageLocation = null,
    missingPageStatus = null,
    pageRedirectStatus = 302,
    corsCredsPath = null,
    crossSiteStatus = null,
    doorAppBody401Path = null,
    wwwAuth401Path = null,
    queryResult = { success: true, data: [{ ok: 1 }], cypherResults: 'ok\n1\n' },
    wsReplyMode = 'normal',
    controlPanelRedirect = true,
  } = opts;

  const requests = [];
  const storedEvents = [];
  const receivedWsMessages = [];
  const openSockets = new Set();
  const timers = new Set();

  function trackTimer(t) {
    timers.add(t);
    return t;
  }

  function isOwnerAllowed(req, { isWs = false } = {}) {
    const cookie = req.headers.cookie || '';
    if (!cookie.includes(ownerCookie)) return false;
    const sfs = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    const isForeignOrigin = (() => {
      if (!origin) return false;
      try {
        const originHost = new URL(origin).hostname;
        const reqHost = (req.headers.host || '').split(':')[0];
        return originHost !== reqHost;
      } catch {
        return true;
      }
    })();
    const isCrossSite = Boolean(sfs && sfs !== 'same-origin' && sfs !== 'none');
    if (refuseOwnOrigin && !isForeignOrigin && origin && sfs === 'same-origin') return false;
    if (ignoreBothOnly && isForeignOrigin && isCrossSite) return true;
    if (ignoreRelayOriginOnly && isWs && isForeignOrigin) return true;
    if (!ignoreSecFetchSite && isCrossSite) return false;
    if (!ignoreOrigin && isForeignOrigin) return false;
    return true;
  }

  function isCrossSiteRequest(req) {
    const sfs = req.headers['sec-fetch-site'];
    if (sfs && sfs !== 'same-origin' && sfs !== 'none') return true;
    const origin = req.headers.origin;
    if (origin) {
      try {
        const originHost = new URL(origin).hostname;
        const reqHost = (req.headers.host || '').split(':')[0];
        if (originHost !== reqHost) return true;
      } catch {
        return true;
      }
    }
    return false;
  }

  function doorNameFor(method, urlPath, isWs) {
    if (urlPath === '/' && isWs) return 'root-ws';
    if (urlPath === '/bolt' && isWs) return 'bolt-ws';
    if (urlPath === '/bolt') return 'bolt-http';
    if (urlPath === '/relay' && isWs) return 'relay-ws';
    if (urlPath === '/relay/status') return 'relay-status';
    if (urlPath === '/relay') return 'relay-http';
    if (urlPath === '/neo4j/') return 'neo4j';
    if (urlPath === '/browser/') return 'browser';
    if (urlPath === '/api/neo4j/query' && method === 'POST') return 'neo4j-query';
    if (urlPath === '/api/status') return 'api-status';
    if (urlPath === '/api/read-access') return 'api-read-access';
    if (urlPath === '/api/concept-graph/summaries') return 'api-summaries';
    if (urlPath === '/api/profiles') return 'api-profiles';
    if (urlPath === '/api/strfry/scan') return 'api-scan';
    if (urlPath === '/api/no-such-path') return 'api-missing';
    if (urlPath === '/' || urlPath === '/explorer' || urlPath === '/control-panel.html' || urlPath === '/brainstorm-wordmark.svg' || urlPath === '/no-such-page') {
      return urlPath === '/no-such-page' ? 'page-missing' : `page:${urlPath}`;
    }
    return urlPath;
  }

  function isOpen(door, req, isWs = false) {
    const ownerOk = isOwnerAllowed(req, { isWs });
    if (closeOwnerDoor && closeOwnerDoor === door && ownerOk) return false;
    if (door === 'api-read-access') return ownerOk;
    if (ownerOk) return true;
    if (mode === 'public') return true;
    if (openDoor && openDoor === door) return true;
    return false;
  }

  function sendJson(res, status, obj, extraHeaders = {}) {
    res.writeHead(status, { 'content-type': 'application/json', ...extraHeaders });
    res.end(JSON.stringify(obj));
  }

  const server = http.createServer((req, res) => {
    const u = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    requests.push({ kind: 'http', method: req.method, path: u.pathname, search: u.search, headers: { ...req.headers } });

    if (fault && u.pathname === fault.path && (!fault.method || req.method === fault.method) && !fault.wsOnly) {
      if (fault.kind === 'hang') return;
      if (fault.kind === 'drop') { req.socket.destroy(); return; }
      if (fault.kind === 'upgrade101') {
        req.socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
        return;
      }
      if (fault.kind === 'drip') {
        res.writeHead(fault.status || 200, { 'content-type': 'text/plain' });
        const t = trackTimer(setInterval(() => {
          if (res.destroyed) { clearInterval(t); timers.delete(t); return; }
          res.write('x');
        }, 40));
        res.on('close', () => { clearInterval(t); timers.delete(t); });
        return;
      }
      if (fault.kind === 'continue100') {
        const t = trackTimer(setInterval(() => {
          if (req.socket.destroyed) { clearInterval(t); timers.delete(t); return; }
          req.socket.write('HTTP/1.1 100 Continue\r\n\r\n');
        }, 40));
        req.socket.on('close', () => { clearInterval(t); timers.delete(t); });
        return;
      }
      if (fault.kind === 'hugeBody') {
        res.writeHead(fault.status || 200, { 'content-type': 'application/json' });
        res.end('A'.repeat(96 * 1024));
        return;
      }
      if (fault.kind === 'status') { res.writeHead(fault.status); res.end('err'); return; }
      if (fault.kind === 'empty200') { res.writeHead(200); res.end(); return; }
      if (fault.kind === 'redirect-other') { res.writeHead(302, { location: fault.location || 'https://elsewhere.example/login' }); res.end(); return; }
      if (fault.kind === 'redirect-raw') {
        res.writeHead(fault.status || 302, { location: fault.location });
        res.end();
        return;
      }
      if (fault.kind === '401-no-code') { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{}'); return; }
      if (fault.kind === 'query-result') { sendJson(res, 200, fault.body); return; }
    }

    if (alwaysOpenFault && u.pathname === alwaysOpenFault.path) {
      res.writeHead(alwaysOpenFault.status);
      res.end('closed');
      return;
    }

    if (u.pathname === '/api/ready') {
      if (readyStatus === 200) sendJson(res, 200, { ready: true });
      else sendJson(res, readyStatus, { ready: false });
      return;
    }
    if (u.pathname === '/api/auth/status') {
      sendJson(res, 200, { authenticated: isOwnerAllowed(req) });
      return;
    }
    if (u.pathname === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('User-agent: *\nDisallow: /\n');
      return;
    }
    if (u.pathname === '/sign-in' || u.pathname === '/sign-in.html') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html><body>Sign in</body></html>');
      return;
    }

    const door = doorNameFor(req.method, u.pathname, false);
    const isApi = u.pathname.startsWith('/api/');
    const isDoor = ['/relay', '/relay/status', '/neo4j/', '/browser/', '/bolt'].includes(u.pathname);
    const open = isOpen(door, req, false);

    if (crossSiteStatus && u.pathname === crossSiteStatus.path && isCrossSiteRequest(req)) {
      sendJson(res, crossSiteStatus.status, crossSiteStatus.body || {});
      return;
    }

    // Real app redirects /control-panel.html -> /legacy/control-panel.html when reachable.
    if (open && controlPanelRedirect && u.pathname === '/control-panel.html') {
      res.writeHead(302, { location: '/legacy/control-panel.html' });
      res.end();
      return;
    }

    // Public brains answer missing paths with 404.
    if (open && (u.pathname === '/no-such-page' || u.pathname === '/api/no-such-path')) {
      res.writeHead(404);
      res.end('not found');
      return;
    }

    if (open) {
      if (u.pathname === '/brainstorm-wordmark.svg') {
        res.writeHead(200, { 'content-type': 'image/svg+xml' });
        res.end('<svg></svg>');
      } else if (u.pathname === '/api/neo4j/query' && req.method === 'POST') {
        sendJson(res, 200, queryResult);
      } else if (u.pathname === '/api/read-access') {
        sendJson(res, 200, { success: true, mode, source: 'owner', leftPublicByUpgrade: false, leftPublicSince: null });
      } else if (isApi) {
        sendJson(res, 200, { success: true, door });
      } else {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(`<html><body>${door}</body></html>`);
      }
      return;
    }

    const extraHeaders = {};
    if (corsCredsPath && u.pathname === corsCredsPath && req.headers.origin) {
      extraHeaders['access-control-allow-origin'] = req.headers.origin;
      extraHeaders['access-control-allow-credentials'] = 'true';
    }

    if (wwwAuth401Path && u.pathname === wwwAuth401Path) {
      res.writeHead(401, { 'content-type': 'text/plain', 'www-authenticate': 'Basic realm="Neo4j"', ...extraHeaders });
      res.end('Unauthorized');
      return;
    }

    if (doorAppBody401Path && u.pathname === doorAppBody401Path) {
      sendJson(res, 401, { success: false, code: 'sign-in-required', error: 'Sign in required' }, extraHeaders);
      return;
    }

    if (u.pathname === '/api/read-access') {
      sendJson(res, 401, { success: false, error: 'Sign in as the owner or an admin to do this.' }, extraHeaders);
      return;
    }

    if (isDoor) {
      res.writeHead(401, { 'content-type': 'text/plain', ...extraHeaders });
      res.end('Unauthorized');
      return;
    }
    if (!isApi && req.method === 'GET' && (req.headers.accept || '').includes('text/html')) {
      const nextVal = encodeURIComponent(`${u.pathname}${u.search}`);
      const loc = u.pathname === '/no-such-page' && missingPageLocation
        ? missingPageLocation
        : `${signInLocation}?next=${nextVal}`;
      const st = u.pathname === '/no-such-page' && missingPageStatus
        ? missingPageStatus
        : pageRedirectStatus;
      res.writeHead(st, { location: loc, ...extraHeaders });
      res.end();
      return;
    }
    sendJson(res, 401, { success: false, code: 'sign-in-required', error: 'Sign in required' }, extraHeaders);
  });

  server.on('upgrade', (req, socket) => {
    openSockets.add(socket);
    socket.on('close', () => openSockets.delete(socket));
    const u = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    requests.push({ kind: 'ws', method: req.method, path: u.pathname, search: u.search, headers: { ...req.headers } });

    if (fault && u.pathname === fault.path) {
      if (fault.kind === 'hang') return;
      if (fault.kind === 'drop') { socket.destroy(); return; }
      if (fault.kind === 'status') {
        socket.end(`HTTP/1.1 ${fault.status} Err\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`);
        return;
      }
      if (fault.kind === 'www-auth-401') {
        socket.end('HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: Basic realm="Neo4j"\r\nContent-Length: 12\r\nConnection: close\r\n\r\nUnauthorized');
        return;
      }
    }

    const door = doorNameFor('GET', u.pathname, true);
    if (!isOpen(door, req, true)) {
      const extra = (corsCredsPath && u.pathname === corsCredsPath && req.headers.origin)
        ? `Access-Control-Allow-Origin: ${req.headers.origin}\r\nAccess-Control-Allow-Credentials: true\r\n`
        : '';
      if (wwwAuth401Path && u.pathname === wwwAuth401Path) {
        socket.end(`HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: Basic realm="Neo4j"\r\n${extra}Content-Length: 12\r\nConnection: close\r\n\r\nUnauthorized`);
        return;
      }
      socket.end(`HTTP/1.1 401 Unauthorized\r\n${extra}Content-Length: 12\r\nConnection: close\r\n\r\nUnauthorized`);
      return;
    }

    const key = req.headers['sec-websocket-key'];
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`,
    );

    if (wsReplyMode === 'close-early') {
      sendWsClose(socket);
      return;
    }

    let buf = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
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
        const need = offset + (masked ? 4 : 0) + len;
        if (buf.length < need) return;
        let payload = buf.subarray(offset + (masked ? 4 : 0), need);
        if (masked) {
          const mask = buf.subarray(offset, offset + 4);
          const unmasked = Buffer.alloc(len);
          for (let i = 0; i < len; i++) unmasked[i] = payload[i] ^ mask[i % 4];
          payload = unmasked;
        }
        buf = buf.subarray(need);
        if (opcode === 0x8) { socket.end(); return; }
        if (opcode === 0x1) {
          let msg;
          try { msg = JSON.parse(payload.toString('utf8')); } catch { continue; }
          receivedWsMessages.push({ path: u.pathname, msg });
          if (wsReplyMode === 'silent') continue;
          if (wsReplyMode === 'notice-auth') {
            sendWsText(socket, JSON.stringify(['NOTICE', 'auth-required: sign in']));
            continue;
          }
          if (msg[0] === 'REQ') {
            if (wsReplyMode === 'closed-frame') {
              sendWsText(socket, JSON.stringify(['CLOSED', msg[1], 'auth-required: sign in']));
            } else {
              sendWsText(socket, JSON.stringify(['EOSE', msg[1]]));
            }
          } else if (msg[0] === 'EVENT') {
            const ev = msg[1];
            if (wsReplyMode === 'ok-auth-required') {
              sendWsText(socket, JSON.stringify(['OK', ev.id, false, 'auth-required: sign in']));
              continue;
            }
            if (wsReplyMode === 'ok-restricted') {
              sendWsText(socket, JSON.stringify(['OK', ev.id, false, 'restricted: not allowed']));
              continue;
            }
            let valid = false;
            try { valid = verifyEvent(ev); } catch { valid = false; }
            if (!valid) {
              sendWsText(socket, JSON.stringify(['OK', ev.id, false, 'invalid: bad signature']));
            } else {
              if (ev.kind < 20000 || ev.kind >= 30000) storedEvents.push(ev);
              sendWsText(socket, JSON.stringify(['OK', ev.id, true, '']));
            }
          }
        }
      }
    });
  });

  return {
    requests,
    storedEvents,
    receivedWsMessages,
    async start() {
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      return `http://127.0.0.1:${server.address().port}`;
    },
    async close() {
      for (const t of timers) clearInterval(t);
      timers.clear();
      for (const s of openSockets) s.destroy();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

function runScript(args, env = {}) {
  return new Promise((resolve) => {
    const cleanEnv = { ...process.env };
    delete cleanEnv.BRAIN_SESSION_COOKIE;
    const child = spawn(process.execPath, [SCRIPT, ...args], { env: { ...cleanEnv, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => resolve({ code, stdout, stderr, out: stdout + stderr }));
  });
}

test('with one address, every named door is asked once and has a line', async () => {
  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const r = await runScript([`${base}/some/trailing/path/`]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /read access: PASS\s*$/);
    const paths = new Set(brain.requests.map((x) => x.path));
    for (const p of ['/', '/explorer', '/control-panel.html', '/brainstorm-wordmark.svg', '/no-such-page', '/api/status', '/api/concept-graph/summaries', '/api/profiles', '/api/strfry/scan', '/api/no-such-path', '/api/neo4j/query', '/relay', '/relay/status', '/neo4j/', '/browser/', '/bolt', '/api/ready', '/api/auth/status', '/robots.txt']) {
      assert.ok(paths.has(p), `missing request to ${p}: ${[...paths].join(', ')}`);
    }
    const wordmark = brain.requests.find((x) => x.path === '/brainstorm-wordmark.svg');
    assert.doesNotMatch(wordmark.headers.accept || '', /text\/html/i);
    const nip11 = brain.requests.find((x) => x.path === '/relay' && (x.headers.accept || '').includes('application/nostr+json'));
    assert.ok(nip11, 'NIP-11 request must send Accept: application/nostr+json');
    const foreignWs = brain.requests.find((x) => x.kind === 'ws' && x.path === '/relay' && x.headers.origin);
    assert.equal(foreignWs?.headers.origin, 'https://elsewhere.example', 'foreign-origin relay WS must send Origin');
    // Private mode sends no frames after WS upgrade.
    assert.equal(brain.receivedWsMessages.length, 0, 'private mode must send nothing after 101');
    await brain.close();

    // One door open at a time must fail, report that door as open, and keep unrelated doors closed.
    const doorCases = [
      ['page:/', ['page /']],
      ['page:/explorer', ['page /explorer']],
      ['page:/control-panel.html', ['page /control-panel.html']],
      ['page:/brainstorm-wordmark.svg', ['page /brainstorm-wordmark.svg']],
      ['api-status', ['api /api/status', 'foreign-origin api /api/status (Origin: https://elsewhere.example)']],
      ['api-summaries', ['api /api/concept-graph/summaries']],
      ['api-profiles', ['api /api/profiles?pubkeys=']],
      ['api-scan', ['api /api/strfry/scan?filter=']],
      ['neo4j-query', ['raw query POST /api/neo4j/query']],
      ['relay-http', ['relay HTTP /relay', 'relay HTTP /relay (NIP-11)']],
      ['relay-status', ['relay HTTP /relay/status']],
      ['relay-ws', ['relay WS read /relay', 'relay WS write (ephemeral) /relay', 'relay WS search /relay', 'foreign-origin relay WS /relay (Origin: https://elsewhere.example)']],
      ['neo4j', ['database /neo4j/']],
      ['browser', ['database /browser/']],
      ['bolt-http', ['database HTTP /bolt']],
      ['bolt-ws', ['database WS /bolt']],
      ['root-ws', ['root WS /']],
    ];
    for (const [openDoor, expectedOpenPrefixes] of doorCases) {
      const oneOpen = createStandInBrain({ mode: 'private', openDoor, controlPanelRedirect: false });
      const base2 = await oneOpen.start();
      try {
        const r2 = await runScript([base2, '--timeout', '500']);
        assert.equal(r2.code, 1, `${openDoor}: ${r2.out}`);
        assert.match(r2.out, /read access: FAIL\s*$/, `${openDoor}: ${r2.out}`);
        const lines = r2.out.trim().split('\n').filter((l) => !l.startsWith('read access:') && !l.includes('always-open '));
        const openLines = lines.filter((l) => /:\s*open\b/.test(l));
        const closedLines = lines.filter((l) => /:\s*closed\b/.test(l));
        assert.equal(openLines.length, expectedOpenPrefixes.length, `${openDoor}: unexpected open lines: ${openLines.join(' | ')}`);
        for (const prefix of expectedOpenPrefixes) {
          assert.ok(openLines.some((l) => l.includes(prefix)), `${openDoor}: missing open line for ${prefix}: ${openLines.join(' | ')}`);
        }
        assert.equal(openLines.length + closedLines.length, lines.length, `${openDoor}: unexpected non-open/closed line: ${r2.out}`);
      } finally {
        await oneOpen.close();
      }
    }
  } finally {
    await brain.close().catch(() => {});
  }
});

test('each line says closed, open or unknown, and a timeout or server error is unknown', async () => {
  const hanging = createStandInBrain({ mode: 'private', fault: { path: '/neo4j/', kind: 'hang' } });
  const base1 = await hanging.start();
  try {
    const r = await runScript([base1, '--timeout', '200']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /\/neo4j\/.*unknown/i);
    assert.match(r.out, /read access: FAIL\s*$/);
  } finally {
    await hanging.close();
  }

  const wsHang = createStandInBrain({ mode: 'private', fault: { path: '/bolt', kind: 'hang' } });
  const baseWs = await wsHang.start();
  try {
    const r = await runScript([baseWs, '--timeout', '200']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database WS \/bolt: unknown \(timeout\)/);
  } finally {
    await wsHang.close();
  }

  const err500 = createStandInBrain({ mode: 'private', fault: { path: '/api/status', kind: 'status', status: 500 } });
  const base2 = await err500.start();
  try {
    const r = await runScript([base2, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /\/api\/status.*unknown.*500/i);
  } finally {
    await err500.close();
  }
});

test('any other answer is unknown, fails the check, and is named with its address and status', async () => {
  const cases = [
    { label: 'drop http', fault: { path: '/browser/', kind: 'drop' }, re: /\/browser\/.*unknown/i },
    { label: 'drop ws', fault: { path: '/bolt', kind: 'drop' }, re: /database WS \/bolt: unknown/i },
    { label: '404', fault: { path: '/neo4j/', kind: 'status', status: 404 }, re: /\/neo4j\/.*unknown.*404/i },
    { label: '403', fault: { path: '/neo4j/', kind: 'status', status: 403 }, re: /\/neo4j\/.*unknown.*403/i },
    { label: '400', fault: { path: '/neo4j/', kind: 'status', status: 400 }, re: /\/neo4j\/.*unknown.*400/i },
    { label: '426 ws', fault: { path: '/bolt', kind: 'status', status: 426 }, re: /database WS \/bolt: unknown \(426\)/ },
    { label: '400 ws', fault: { path: '/bolt', kind: 'status', status: 400 }, re: /database WS \/bolt: unknown \(400\)/ },
    { label: '206 door', fault: { path: '/neo4j/', kind: 'status', status: 206 }, re: /database \/neo4j\/: open \(206\)/ },
    { label: 'empty 200 api', fault: { path: '/api/status', kind: 'empty200' }, re: /\/api\/status.*unknown.*200/i },
    { label: 'empty 200 door', fault: { path: '/neo4j/', kind: 'empty200' }, re: /database \/neo4j\/: unknown \(200 empty body\)/ },
    { label: 'redirect elsewhere', fault: { path: '/explorer', kind: 'redirect-other' }, re: /\/explorer.*unknown.*302/i },
    { label: '401 without code', fault: { path: '/api/status', kind: '401-no-code' }, re: /\/api\/status.*unknown.*401/i },
  ];
  for (const c of cases) {
    const brain = createStandInBrain({ mode: 'private', fault: c.fault });
    const base = await brain.start();
    try {
      const r = await runScript([base, '--timeout', '500']);
      assert.equal(r.code, 1, `${c.label}: ${r.out}`);
      assert.match(r.out, c.re, `${c.label}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/);
    } finally {
      await brain.close();
    }
  }
});

test('a plain request that gets a 101 upgrade never exits 0 and becomes unknown', async () => {
  const atDoor = createStandInBrain({ mode: 'private', openDoor: 'api-status', fault: { path: '/browser/', kind: 'upgrade101' } });
  const base1 = await atDoor.start();
  try {
    const r = await runScript([base1, '--timeout', '400']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /api \/api\/status: open/);
    assert.match(r.out, /database \/browser\/: unknown/);
    assert.match(r.out, /read access: FAIL\s*$/);
  } finally {
    await atDoor.close();
  }

  const atReady = createStandInBrain({ mode: 'private', fault: { path: '/api/ready', kind: 'upgrade101' } });
  const base2 = await atReady.start();
  try {
    const r = await runScript([base2, '--timeout', '400']);
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, /no ready brain/i);
  } finally {
    await atReady.close();
  }
});

test('a dripping body or endless 100 Continue ends as unknown at the wall-clock limit and huge bodies are cut', async () => {
  const drip = createStandInBrain({ mode: 'private', fault: { path: '/api/status', kind: 'drip', status: 200 } });
  const base1 = await drip.start();
  try {
    const started = Date.now();
    const r = await runScript([base1, '--timeout', '300']);
    const elapsed = Date.now() - started;
    assert.equal(r.code, 1, r.out);
    assert.ok(elapsed < 3000, `drip should stop near timeout, took ${elapsed}ms`);
    assert.match(r.out, /api \/api\/status: unknown \(timeout\)/);
  } finally {
    await drip.close();
  }

  const cont = createStandInBrain({ mode: 'private', fault: { path: '/neo4j/', kind: 'continue100' } });
  const base2 = await cont.start();
  try {
    const started = Date.now();
    const r = await runScript([base2, '--timeout', '300']);
    const elapsed = Date.now() - started;
    assert.equal(r.code, 1, r.out);
    assert.ok(elapsed < 3000, `100 Continue should stop near timeout, took ${elapsed}ms`);
    assert.match(r.out, /database \/neo4j\/: unknown \(timeout\)/);
  } finally {
    await cont.close();
  }

  const huge = createStandInBrain({ mode: 'private', fault: { path: '/neo4j/', kind: 'hugeBody', status: 200 } });
  const base3 = await huge.start();
  try {
    const r = await runScript([base3, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database \/neo4j\/: open \(200; body cut at 64 KiB\)/);
  } finally {
    await huge.close();
  }
});

test('closed for a page requires exact 302 to /sign-in?next=<encoded> or 401 with sign-in-required, and missing page matches', async () => {
  const noCodePage = createStandInBrain({ mode: 'private', fault: { path: '/explorer', kind: '401-no-code' } });
  const baseNoCode = await noCodePage.start();
  try {
    const r = await runScript([baseNoCode, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /page \/explorer: unknown \(401\)/);
  } finally {
    await noCodePage.close();
  }

  for (const [label, opts] of [
    ['301 status', { pageRedirectStatus: 301 }],
    ['303 status', { pageRedirectStatus: 303 }],
    ['307 status', { pageRedirectStatus: 307 }],
    ['308 status', { pageRedirectStatus: 308 }],
    ['/sign-in.html path', { signInLocation: '/sign-in.html' }],
    ['other host', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: 'https://evil.example/sign-in?next=%2Fexplorer' } }],
    ['scheme-relative', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '//evil.example/sign-in?next=%2Fexplorer' } }],
    ['missing next', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in' } }],
    ['wrong next', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in?next=%2Fother' } }],
    ['extra param', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in?next=%2Fexplorer&x=1' } }],
    ['missing page wrong next', { missingPageLocation: '/sign-in?next=%2Fother' }],
    ['missing page wrong path', { missingPageLocation: '/sign-in.html?next=%2Fno-such-page' }],
    ['missing page wrong status', { missingPageStatus: 401 }],
  ]) {
    const brain = createStandInBrain({ mode: 'private', ...opts });
    const base = await brain.start();
    try {
      const r = await runScript([base, '--timeout', '500']);
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/, `${label}: ${r.out}`);
    } finally {
      await brain.close();
    }
  }
});

test('a door 401 with WWW-Authenticate is unknown and a sign-in-required body at a door is noted', async () => {
  const wwwAuthHttp = createStandInBrain({ mode: 'private', wwwAuth401Path: '/neo4j/' });
  const base1 = await wwwAuthHttp.start();
  try {
    const r = await runScript([base1, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database \/neo4j\/: unknown \(401 with WWW-Authenticate/);
  } finally {
    await wwwAuthHttp.close();
  }

  const wwwAuthWs = createStandInBrain({ mode: 'private', wwwAuth401Path: '/bolt' });
  const base2 = await wwwAuthWs.start();
  try {
    const r = await runScript([base2, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database WS \/bolt: unknown \(401 with WWW-Authenticate/);
  } finally {
    await wwwAuthWs.close();
  }

  const appBody = createStandInBrain({ mode: 'private', doorAppBody401Path: '/neo4j/' });
  const base3 = await appBody.start();
  try {
    const r = await runScript([base3, '--timeout', '500']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /database \/neo4j\/: closed \(401 \(note: body carried sign-in-required\)\)/);
  } finally {
    await appBody.close();
  }
});

test('foreign-origin responses that allow credentials fail even when closed', async () => {
  const apiCors = createStandInBrain({ mode: 'private', corsCredsPath: '/api/status' });
  const base1 = await apiCors.start();
  try {
    const r = await runScript([base1, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /foreign-origin api \/api\/status.*allows credentials/);
  } finally {
    await apiCors.close();
  }

  const wsCors = createStandInBrain({ mode: 'private', corsCredsPath: '/relay' });
  const base2 = await wsCors.start();
  try {
    const r = await runScript([base2, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /foreign-origin relay WS \/relay.*allows credentials/);
  } finally {
    await wsCors.close();
  }
});

test('the exit code and the last line agree, for both expected modes', async () => {
  const pub = createStandInBrain({ mode: 'public' });
  const base = await pub.start();
  try {
    const asPrivate = await runScript([base, '--expect', 'private']);
    assert.equal(asPrivate.code, 1, asPrivate.out);
    assert.match(asPrivate.out, /read access: FAIL\s*$/);
    const asPublic = await runScript([base, '--expect', 'public']);
    assert.equal(asPublic.code, 0, asPublic.out);
    assert.match(asPublic.out, /read access: PASS\s*$/);
    assert.doesNotMatch(asPublic.out, /\/control-panel\.html/, 'public mode must skip /control-panel.html');
    assert.doesNotMatch(asPublic.out, /\/api\/profiles/, 'public mode must omit /api/profiles');
    assert.match(asPublic.out, /ok {2}root WS \/: open/);
    // Verify public mode sent REQ, invalid-signature kind 20001 EVENT, and search REQ.
    const reqs = pub.receivedWsMessages.filter((x) => x.msg[0] === 'REQ').map((x) => x.msg);
    const evs = pub.receivedWsMessages.filter((x) => x.msg[0] === 'EVENT').map((x) => x.msg[1]);
    assert.ok(reqs.some((m) => m[2]?.kinds?.[0] === 0), 'read REQ missing');
    assert.ok(reqs.some((m) => m[2]?.search === 'test'), 'search REQ missing');
    assert.equal(evs.length, 1, 'expected one EVENT write check');
    assert.equal(evs[0].kind, 20001);
    assert.equal(verifyEvent(evs[0]), false, 'write check event signature must be invalid so nothing is stored');
    assert.equal(pub.storedEvents.length, 0);
  } finally {
    await pub.close();
  }

  // In public mode, root WS being closed fails.
  const noRoot = createStandInBrain({ mode: 'public', closeOwnerDoor: null, fault: { path: '/', kind: 'status', status: 401 } });
  const baseNoRoot = await noRoot.start();
  try {
    const r = await runScript([baseNoRoot, '--expect', 'public']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /FAIL {2}root WS \/: closed/);
  } finally {
    await noRoot.close();
  }
});

test('in public mode and owner mode, a relay that refuses or stays silent or a failed query is unknown', async () => {
  for (const wsReplyMode of ['closed-frame', 'notice-auth', 'ok-auth-required', 'ok-restricted', 'silent', 'close-early']) {
    const pub = createStandInBrain({ mode: 'public', wsReplyMode });
    const base = await pub.start();
    try {
      const r = await runScript([base, '--expect', 'public', '--timeout', '300']);
      assert.equal(r.code, 1, `${wsReplyMode}: ${r.out}`);
      assert.match(r.out, /unknown/, `${wsReplyMode}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/);
    } finally {
      await pub.close();
    }
  }

  const badQuery = createStandInBrain({ mode: 'public', queryResult: { success: false, data: [] } });
  const baseQ = await badQuery.start();
  try {
    const r = await runScript([baseQ, '--expect', 'public', '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /raw query POST \/api\/neo4j\/query: unknown/);
  } finally {
    await badQuery.close();
  }

  const badOwnerQuery = createStandInBrain({ mode: 'private', queryResult: { success: false, data: [] } });
  const baseOQ = await badOwnerQuery.start();
  try {
    const r = await runScript([baseOQ, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /owner query POST \/api\/neo4j\/query: unknown/);
  } finally {
    await badOwnerQuery.close();
  }
});

test('no ready brain at the address gives its own code', async () => {
  const brain = createStandInBrain({ readyStatus: 503 });
  const base = await brain.start();
  try {
    const r = await runScript([base]);
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, /no ready brain/i);
  } finally {
    await brain.close();
  }
});

test('bad arguments exit 2 without echoing any argument value, and missing packages exit 2 without a stack', async () => {
  const secret = 'super-secret-arg-token-12345';
  for (const [args, re] of [
    [[`--cookie=${secret}`], /unknown argument number 1/],
    [['https://example.test', `--owner=${secret}`], /unknown argument number 2/],
    [['https://example.test', secret], /unknown argument number 2/],
    [['https://example.test', '--expect', secret], /invalid value for --expect at argument number 3/],
    [['https://example.test', '--timeout', secret], /invalid value for --timeout at argument number 3/],
    [['https://example.test', '--expect'], /missing value for --expect at argument number 2/],
    [['https://example.test', '--timeout', '1e12'], /invalid value for --timeout at argument number 3/],
    [[`not-a-url-${secret}`], /address must be a valid http:\/\/ or https:\/\//],
    [[], /usage:/],
  ]) {
    const r = await runScript(args);
    assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.stderr, re, `${args.join(' ')}: ${r.stderr}`);
    assert.ok(!r.out.includes(secret), `argument leaked in output: ${r.out}`);
  }

  // Missing packages in an isolated temp dir exit 2 with no stack trace.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-no-pkgs-'));
  try {
    const copied = path.join(tmp, 'read-access.js');
    fs.copyFileSync(SCRIPT, copied);
    const r = spawnSync(process.execPath, [copied, 'https://example.test'], { encoding: 'utf8' });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /npm ci/);
    assert.doesNotMatch(r.stderr, /^\s+at /m);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('a brain whose health check or sign-in page is shut fails the check', async () => {
  for (const p of ['/api/auth/status', '/robots.txt', '/sign-in']) {
    const brain = createStandInBrain({ mode: 'private', alwaysOpenFault: { path: p, status: 401 } });
    const base = await brain.start();
    try {
      const r = await runScript([base]);
      assert.equal(r.code, 1, `${p}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/);
    } finally {
      await brain.close();
    }
  }
});

test('as the owner, stranger checks run first with no session, then every owner door answers', async () => {
  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /read access: PASS\s*$/);
    const lines = r.out.trim().split('\n');
    const firstOwnerIdx = lines.findIndex((l) => l.includes(' owner '));
    const strangerIdx = lines.findIndex((l) => l.includes(' page /: closed'));
    assert.ok(strangerIdx > -1 && firstOwnerIdx > strangerIdx, 'stranger checks must run before owner checks');
    const strangerReqs = brain.requests.filter((x) => !x.headers.cookie);
    const ownerReqs = brain.requests.filter((x) => x.headers.cookie);
    assert.ok(strangerReqs.length >= 15, 'expected stranger requests with no cookie');
    assert.ok(ownerReqs.length >= 10, 'expected owner requests with cookie');
    assert.ok(ownerReqs.every((x) => x.headers.cookie === OWNER_COOKIE));
  } finally {
    await brain.close();
  }

  // With --owner, an open stranger door must FAIL the run!
  const openOne = createStandInBrain({ mode: 'private', openDoor: 'root-ws' });
  const baseOpen = await openOne.start();
  try {
    const r = await runScript([baseOpen, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /FAIL {2}root WS \/: open/);
    assert.match(r.out, /read access: FAIL\s*$/);
  } finally {
    await openOne.close();
  }

  // With --owner --expect public, public stranger checks and owner checks (including /api/read-access cross-site) both run.
  const pub = createStandInBrain({ mode: 'public' });
  const basePub = await pub.start();
  try {
    const r = await runScript([basePub, '--owner', '--expect', 'public'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /ok {2}owner refused api \/api\/read-access \(foreign Origin alone\)/);
    assert.match(r.out, /read access: PASS\s*$/);
  } finally {
    await pub.close();
  }

  // With --owner, a closed owner database door or refused own-origin check fails.
  for (const [label, opts, re] of [
    ['closed /neo4j/', { closeOwnerDoor: 'neo4j' }, /FAIL {2}owner database \/neo4j\/: closed/],
    ['closed /browser/', { closeOwnerDoor: 'browser' }, /FAIL {2}owner database \/browser\/: closed/],
    ['own-origin refused', { refuseOwnOrigin: true }, /FAIL {2}owner own-origin api \/api\/status/],
  ]) {
    const bad = createStandInBrain({ mode: 'private', ...opts });
    const baseBad = await bad.start();
    try {
      const r = await runScript([baseBad, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, re, `${label}: ${r.out}`);
    } finally {
      await bad.close();
    }
  }
});

test('the owner\'s session is refused with a foreign Origin, with a cross-site Sec-Fetch-Site, and with both', async () => {
  for (const [label, opts] of [
    ['ignores Origin', { ignoreOrigin: true }],
    ['ignores Sec-Fetch-Site', { ignoreSecFetchSite: true }],
    ['ignores both together', { ignoreBothOnly: true }],
    ['ignores relay Origin only', { ignoreRelayOriginOnly: true }],
    ['cross-site 403 instead of 401 sign-in-required', { crossSiteStatus: { path: '/api/status', status: 403 } }],
    ['cross-site 500 instead of 401 sign-in-required', { crossSiteStatus: { path: '/api/status', status: 500 } }],
    ['cross-site plain 401 without code', { crossSiteStatus: { path: '/api/status', status: 401, body: {} } }],
  ]) {
    const bad = createStandInBrain({ mode: 'private', ...opts });
    const baseBad = await bad.start();
    try {
      const r = await runScript([baseBad, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/, `${label}: ${r.out}`);
    } finally {
      await bad.close();
    }
  }
});

test('the owner\'s mode refuses plain http outside loopback and bad session cookies with exit 2', async () => {
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('::1'), true);
  assert.equal(isLoopbackHost('[::1]'), true);
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('example.test'), false);
  const rHttp = await runScript(['http://example.test', '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
  assert.equal(rHttp.code, 2, rHttp.out);
  assert.match(rHttp.stderr, /http:\/\/.*loopback|clear/i);

  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const rNoCookie = await runScript([base, '--owner']);
    assert.equal(rNoCookie.code, 2, rNoCookie.out);

    const badVal = 'bs_session=abc\r\nX-Injected: evil';
    const rBadCookie = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: badVal });
    assert.equal(rBadCookie.code, 2, rBadCookie.out);
    assert.ok(!rBadCookie.out.includes('X-Injected'), 'bad cookie value leaked');
    assert.match(rBadCookie.stderr, /header/i);
  } finally {
    await brain.close();
  }
});

test('the session is in no output, also after an error, and redactCookie hides full and partial values', async () => {
  assert.equal(redactCookie(`hdr ${OWNER_COOKIE}`, OWNER_COOKIE), 'hdr [redacted]');
  assert.equal(redactCookie('tok secret-owner-cookie-value-99999', OWNER_COOKIE), 'tok [redacted]');

  const brain = createStandInBrain({ mode: 'private', fault: { path: '/api/status', kind: 'status', status: 500 } });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1);
    assert.ok(!r.out.includes(OWNER_COOKIE), 'cookie leaked in output');
    assert.ok(!r.out.includes('secret-owner-cookie-value-99999'), 'cookie value leaked in output');
    // Stranger run never sends BRAIN_SESSION_COOKIE even if set in env.
    brain.requests.length = 0;
    const rStranger = await runScript([base], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(rStranger.code, 1);
    assert.ok(brain.requests.every((x) => !x.headers.cookie), 'stranger run must never send cookie');
  } finally {
    await brain.close();
  }
});

test('an uncaught error exits 1 with read access: FAIL and never PASS', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-uncaught-'));
  const preload = path.join(tmp, 'boom.js');
  fs.writeFileSync(preload, "const http = require('node:http'); http.request = () => { throw new Error('boom-uncaught'); };\n");
  try {
    const r = spawnSync(process.execPath, ['--require', preload, SCRIPT, 'http://127.0.0.1:1'], { encoding: 'utf8' });
    assert.equal(r.status, 1, r.stderr + r.stdout);
    assert.match(r.stdout, /read access: FAIL\s*$/);
    assert.doesNotMatch(r.stdout, /PASS/);
    assert.match(r.stderr, /boom-uncaught/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('it leaves nothing stored on the brain, follows no redirect, asks no other host, and verifies TLS certificates', async () => {
  const brain = createStandInBrain({ mode: 'public' });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--expect', 'public']);
    assert.equal(r.code, 0, r.out);
    assert.equal(brain.storedEvents.length, 0, 'nothing may be stored on the brain');
  } finally {
    await brain.close();
  }

  // Second loopback server verifies redirects to another origin are never followed.
  let secondHits = 0;
  const second = http.createServer((_req, res) => { secondHits++; res.writeHead(200); res.end('second'); });
  await new Promise((r) => second.listen(0, '127.0.0.1', r));
  const secondUrl = `http://127.0.0.1:${second.address().port}/login`;
  const priv = createStandInBrain({ mode: 'private', fault: { path: '/explorer', kind: 'redirect-other', location: secondUrl } });
  const basePriv = await priv.start();
  try {
    const r2 = await runScript([basePriv, '--timeout', '500']);
    assert.equal(r2.code, 1, r2.out);
    assert.match(r2.out, /\/explorer.*unknown.*302/i);
    assert.equal(secondHits, 0, 'redirect to another host must never be followed');
  } finally {
    await priv.close();
    second.closeAllConnections();
    await new Promise((r) => second.close(r));
  }

  // Self-signed HTTPS server on loopback verifies TLS certificate checking is enabled.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-tls-'));
  const keyFile = path.join(tmp, 'key.pem');
  const certFile = path.join(tmp, 'cert.pem');
  const gen = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-keyout', keyFile, '-out', certFile, '-days', '1', '-nodes', '-subj', '/CN=127.0.0.1'], { encoding: 'utf8' });
  if (gen.status === 0) {
    const tlsServer = https.createServer({ key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) }, (_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ready":true}');
    });
    await new Promise((r) => tlsServer.listen(0, '127.0.0.1', r));
    try {
      const tlsUrl = `https://127.0.0.1:${tlsServer.address().port}`;
      const rTls = await runScript([tlsUrl, '--timeout', '500']);
      assert.equal(rTls.code, 2, rTls.out);
      assert.match(rTls.out, /no ready brain/i);
      assert.match(rTls.out, /CERT|SELF_SIGNED/i);
    } finally {
      tlsServer.closeAllConnections();
      await new Promise((r) => tlsServer.close(r));
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } else {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
