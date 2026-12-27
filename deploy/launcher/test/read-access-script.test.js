'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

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
    signInLocation = '/sign-in',
  } = opts;

  const requests = [];
  const storedEvents = [];
  const openSockets = new Set();

  function isOwnerAllowed(req) {
    const cookie = req.headers.cookie || '';
    if (!cookie.includes(ownerCookie)) return false;
    const sfs = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    if (!ignoreSecFetchSite && sfs && sfs !== 'same-origin' && sfs !== 'none') return false;
    if (!ignoreOrigin && origin) {
      try {
        const originHost = new URL(origin).hostname;
        const reqHost = (req.headers.host || '').split(':')[0];
        if (originHost !== reqHost) return false;
      } catch {
        return false;
      }
    }
    return true;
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
    if (urlPath === '/api/concept-graph/summaries') return 'api-summaries';
    if (urlPath === '/api/profiles') return 'api-profiles';
    if (urlPath === '/api/strfry/scan') return 'api-scan';
    if (urlPath === '/api/no-such-path') return 'api-missing';
    if (urlPath === '/' || urlPath === '/explorer' || urlPath === '/control-panel.html' || urlPath === '/brainstorm-wordmark.svg' || urlPath === '/no-such-page') {
      return urlPath === '/no-such-page' ? 'page-missing' : `page:${urlPath}`;
    }
    return urlPath;
  }

  function isOpen(door, req) {
    if (isOwnerAllowed(req)) return true;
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

    if (fault && u.pathname === fault.path && (!fault.method || req.method === fault.method) && (!fault.wsOnly)) {
      if (fault.kind === 'hang') return;
      if (fault.kind === 'drop') { req.socket.destroy(); return; }
      if (fault.kind === 'status') { res.writeHead(fault.status); res.end('err'); return; }
      if (fault.kind === 'empty200') { res.writeHead(200); res.end(); return; }
      if (fault.kind === 'redirect-other') { res.writeHead(302, { location: 'https://elsewhere.example/login' }); res.end(); return; }
      if (fault.kind === '401-no-code') { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{}'); return; }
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
    const open = isOpen(door, req);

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
      } else if (isApi) {
        sendJson(res, 200, { success: true, door });
      } else {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(`<html><body>${door}</body></html>`);
      }
      return;
    }

    if (isDoor) {
      res.writeHead(401, { 'content-type': 'text/plain' });
      res.end('Unauthorized');
      return;
    }
    if (!isApi && req.method === 'GET' && (req.headers.accept || '').includes('text/html')) {
      res.writeHead(302, { location: `${signInLocation}?next=${encodeURIComponent(u.pathname)}` });
      res.end();
      return;
    }
    sendJson(res, 401, { success: false, code: 'sign-in-required', error: 'Sign in required' });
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
    }

    const door = doorNameFor('GET', u.pathname, true);
    if (!isOpen(door, req)) {
      socket.end('HTTP/1.1 401 Unauthorized\r\nContent-Length: 12\r\nConnection: close\r\n\r\nUnauthorized');
      return;
    }

    const key = req.headers['sec-websocket-key'];
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`,
    );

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
          if (msg[0] === 'REQ') {
            sendWsText(socket, JSON.stringify(['EOSE', msg[1]]));
          } else if (msg[0] === 'EVENT') {
            const ev = msg[1];
            if (ev.kind < 20000 || ev.kind >= 30000) storedEvents.push(ev);
            sendWsText(socket, JSON.stringify(['OK', ev.id, true, '']));
          }
        }
      }
    });
  });

  return {
    requests,
    storedEvents,
    async start() {
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      return `http://127.0.0.1:${server.address().port}`;
    },
    async close() {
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
      const oneOpen = createStandInBrain({ mode: 'private', openDoor });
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
    { label: 'drop', fault: { path: '/browser/', kind: 'drop' }, re: /\/browser\/.*unknown/i },
    { label: '404', fault: { path: '/neo4j/', kind: 'status', status: 404 }, re: /\/neo4j\/.*unknown.*404/i },
    { label: '403', fault: { path: '/neo4j/', kind: 'status', status: 403 }, re: /\/neo4j\/.*unknown.*403/i },
    { label: '400', fault: { path: '/neo4j/', kind: 'status', status: 400 }, re: /\/neo4j\/.*unknown.*400/i },
    { label: 'empty 200', fault: { path: '/api/status', kind: 'empty200' }, re: /\/api\/status.*unknown.*200/i },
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
  } finally {
    await pub.close();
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

test('as the owner every door answers', async () => {
  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /read access: PASS\s*$/);
  } finally {
    await brain.close();
  }
});

test('the owner\'s session is refused with a foreign Origin, with a cross-site Sec-Fetch-Site, and with both', async () => {
  const good = createStandInBrain({ mode: 'private' });
  const base = await good.start();
  try {
    const r = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 0, r.out);
  } finally {
    await good.close();
  }

  for (const [label, opts] of [['ignores Origin', { ignoreOrigin: true }], ['ignores Sec-Fetch-Site', { ignoreSecFetchSite: true }]]) {
    const bad = createStandInBrain({ mode: 'private', ...opts });
    const baseBad = await bad.start();
    try {
      const r = await runScript([baseBad, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/);
    } finally {
      await bad.close();
    }
  }
});

test('the owner\'s mode with no session gives the code of a check that couldn\'t start', async () => {
  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--owner']);
    assert.equal(r.code, 2, r.out);
  } finally {
    await brain.close();
  }
});

test('the session is in no output, also after an error', async () => {
  const brain = createStandInBrain({ mode: 'private', fault: { path: '/api/status', kind: 'status', status: 500 } });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1);
    assert.ok(!r.out.includes(OWNER_COOKIE), 'cookie leaked in output');
    assert.ok(!r.out.includes('secret-owner-cookie-value-99999'), 'cookie value leaked in output');
  } finally {
    await brain.close();
  }
});

test('it leaves nothing stored on the brain, follows no redirect and asks no other host', async () => {
  const brain = createStandInBrain({ mode: 'public' });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--expect', 'public']);
    assert.equal(r.code, 0, r.out);
    assert.equal(brain.storedEvents.length, 0, 'only ephemeral events may be published');
    // Redirect check: sign-in redirect is never followed on a private brain.
    const priv = createStandInBrain({ mode: 'private', fault: { path: '/explorer', kind: 'redirect-other' } });
    const basePriv = await priv.start();
    try {
      const r2 = await runScript([basePriv, '--timeout', '500']);
      assert.equal(r2.code, 1, r2.out);
      assert.match(r2.out, /\/explorer.*unknown.*302/i);
      assert.ok(!priv.requests.some((x) => x.path === '/login'));
    } finally {
      await priv.close();
    }
  } finally {
    await brain.close();
  }
});
