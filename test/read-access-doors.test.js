'use strict';
/**
 * Guards the web server's read-access doors (docker/nginx.conf) and the inner class-thread caller.
 *
 * Text checks, the backend stand-in cleanup check, and the child-process class-thread check always run.
 * Real-nginx checks run when `nginx` is on PATH with http_auth_request_module; otherwise they are reported as skipped.
 */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const NGINX_CONF = path.join(ROOT, 'docker/nginx.conf');
const CADDYFILE = path.join(ROOT, 'deploy/edge/Caddyfile');
const ROUTE_ACCESS = path.join(ROOT, 'src/middleware/routeAccess.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const DOORS = [
  { path: '/relay', stubKey: 'relayStub', wsUpgrades: true },
  { path: '/neo4j/', stubKey: 'httpDbStub', wsUpgrades: false },
  { path: '/browser/', stubKey: 'httpDbStub', wsUpgrades: false },
  { path: '/bolt', stubKey: 'boltDbStub', wsUpgrades: true },
];

const CLOSED_APP_BODY = JSON.stringify({
  success: false,
  code: 'sign-in-required',
  error: 'Sign in as the owner or an admin to open this.',
});

/** Parses top-level `location ... { ... }` blocks inside `server { ... }` in nginx.conf. */
function parseLocations(conf) {
  const blocks = [];
  const re = /^\s*location\s+([^{]+?)\s*\{/gm;
  let m;
  while ((m = re.exec(conf)) !== null) {
    const start = m.index + m[0].length;
    let depth = 1;
    let i = start;
    while (i < conf.length && depth > 0) {
      if (conf[i] === '{') depth++;
      else if (conf[i] === '}') depth--;
      i++;
    }
    blocks.push({ target: m[1].trim(), body: conf.slice(start, i - 1) });
  }
  return blocks;
}

function stripComments(text) {
  return text.split('\n').map((l) => l.replace(/#.*$/, '')).join('\n');
}

// Directives that can send a request somewhere, or answer it, without the question being asked. None is used.
const REFUSED_WORDS = ['if', 'rewrite', 'grpc_pass', 'fastcgi_pass', 'uwsgi_pass', 'scgi_pass', 'memcached_pass', 'try_files'];
const countWord = (text, word) => (text.match(new RegExp(`\\b${word}\\b`, 'gi')) || []).length;

/** True when the location's one proxy_pass goes to the app's port and it holds none of the refused words. */
function isAppLocation(loc) {
  return countWord(loc.body, 'proxy_pass') === 1
    && /\bproxy_pass\s+http:\/\/127\.0\.0\.1:7778(?:\/[^\s;]*)?\s*;/.test(loc.body)
    && REFUSED_WORDS.every((w) => countWord(loc.body, w) === 0);
}

const CASE_LIMIT_MS = 20000;

/** Settles as `promise` does, or fails by name after `ms`, calling `onLimit` first to stop what was waited for. */
async function withLimit(promise, what, onLimit, ms = CASE_LIMIT_MS) {
  let timer = null;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          onLimit();
          reject(new Error(`${what} timed out after ${ms}ms`));
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function detectNginx() {
  const probe = spawnSync('nginx', ['-V'], { encoding: 'utf8' });
  if (probe.error) return { ok: false, reason: 'nginx is not installed on PATH', version: null };
  const info = `${probe.stdout || ''}\n${probe.stderr || ''}`;
  if (!info.includes('http_auth_request_module')) {
    return { ok: false, reason: 'nginx lacks http_auth_request_module', version: null };
  }
  const vm = info.match(/nginx version:\s*([^\s]+)/);
  return { ok: true, reason: null, version: vm ? vm[1] : 'unknown' };
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function httpReq(port, { method = 'GET', reqPath = '/', headers = {}, body = null, chunked = false, timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const reqHeaders = { ...headers };
    if (body !== null && !chunked && reqHeaders['content-length'] === undefined && reqHeaders['Content-Length'] === undefined) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }
    if (chunked && reqHeaders['transfer-encoding'] === undefined && reqHeaders['Transfer-Encoding'] === undefined) {
      reqHeaders['Transfer-Encoding'] = 'chunked';
    }
    const timer = setTimeout(() => {
      req.destroy(new Error('timeout'));
      done({ error: 'timeout' });
    }, timeoutMs);
    const done = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const req = http.request({ hostname: '127.0.0.1', port, path: reqPath, method, headers: reqHeaders }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => done({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', (err) => done({ error: err.message }));
      res.on('close', () => { if (!res.complete) done({ error: 'response closed early' }); });
    });
    req.on('error', (err) => done({ error: err.message }));
    if (body !== null) {
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
      if (chunked) {
        const half = Math.max(1, Math.floor(buf.length / 2));
        req.write(buf.subarray(0, half));
        req.write(buf.subarray(half));
      } else {
        req.write(buf);
      }
    }
    req.end();
  });
}

function rawHttpReq(port, rawRequest, timeoutMs = 4000) {
  return new Promise((resolve) => {
    let settled = false;
    const chunks = [];
    const sock = net.connect(port, '127.0.0.1');
    const timer = setTimeout(() => {
      sock.destroy();
      done({ error: 'timeout' });
    }, timeoutMs);
    const done = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sock.destroy();
      resolve(val);
    };
    sock.on('connect', () => { sock.write(rawRequest); });
    sock.on('data', (c) => chunks.push(c));
    sock.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      const sep = text.indexOf('\r\n\r\n');
      const head = sep >= 0 ? text.slice(0, sep) : text;
      const body = sep >= 0 ? text.slice(sep + 4) : '';
      const lines = head.split('\r\n');
      const statusMatch = (lines[0] || '').match(/^HTTP\/\d\.\d\s+(\d+)/);
      const headers = {};
      for (const line of lines.slice(1)) {
        const idx = line.indexOf(':');
        if (idx > 0) headers[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
      }
      done({ status: statusMatch ? Number(statusMatch[1]) : 0, headers, body });
    });
    sock.on('error', (err) => done({ error: err.message }));
  });
}

function wsReq(port, { reqPath = '/', headers = {}, timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    const key = crypto.randomBytes(16).toString('base64');
    let settled = false;
    const timer = setTimeout(() => { req.destroy(); done({ error: 'timeout' }); }, timeoutMs);
    const done = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: reqPath,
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
      clearTimeout(timer);
      socket.on('error', () => {});
      socket.write('hello');
      const chunks = [];
      const finish = () => {
        clearTimeout(t);
        socket.destroy();
        done({ status: 101, headers: res.headers, echo: Buffer.concat(chunks).toString('utf8') });
      };
      const t = setTimeout(finish, 300);
      socket.on('data', (c) => {
        chunks.push(c);
        if (Buffer.concat(chunks).toString('utf8').includes('echo:hello')) finish();
      });
      socket.on('close', finish);
    });
    req.on('response', (res) => {
      clearTimeout(timer);
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => done({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', (err) => done({ error: err.message }));
      res.on('close', () => { if (!res.complete) done({ error: 'response closed early' }); });
    });
    req.on('error', (err) => done({ error: err.message }));
    req.end();
  });
}

function acceptKey(clientKey) {
  return crypto.createHash('sha1').update(clientKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
}

function createBackendStub() {
  const hits = [];
  const openSockets = new Set();
  let statusCode = 200;
  let respHeaders = { 'content-type': 'text/plain' };
  let respBody = null;
  const server = http.createServer((req, res) => {
    let bodyBytes = 0;
    req.on('data', (c) => { bodyBytes += c.length; });
    req.on('end', () => {
      hits.push({ kind: 'http', method: req.method, url: req.url, headers: { ...req.headers }, bodyBytes });
      res.writeHead(statusCode, respHeaders);
      res.end(respBody !== null ? respBody : `backend:${req.method}:${req.url}`);
    });
  });
  server.on('upgrade', (req, socket) => {
    openSockets.add(socket);
    socket.on('close', () => openSockets.delete(socket));
    socket.on('error', () => {});
    socket.on('end', () => socket.destroy());
    hits.push({ kind: 'ws', method: req.method, url: req.url, headers: { ...req.headers }, bodyBytes: 0 });
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(req.headers['sec-websocket-key'])}\r\n\r\n`,
    );
    socket.on('data', (c) => socket.write(`echo:${c.toString('utf8')}`));
  });
  return {
    hits,
    setStatus(code) { statusCode = code; respHeaders = { 'content-type': 'text/plain' }; respBody = null; },
    setResponse(code, headers = {}, body = null) {
      statusCode = code;
      respHeaders = { 'content-type': 'text/plain', ...headers };
      respBody = body;
    },
    async start() {
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      return server.address().port;
    },
    async close() {
      for (const s of openSockets) s.destroy();
      openSockets.clear();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

async function withRealNginx(fn, { caseTimeoutMs = CASE_LIMIT_MS, connectTimeout = null, readTimeout = null } = {}) {
  const probe = detectNginx();
  if (!probe.ok) return { skipped: probe.reason };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nginx-doors-'));
  const listenPort = await freePort();
  const appHits = [];
  let appMode = { kind: 'status', status: 204, body: '' };
  const appServer = http.createServer((req, res) => {
    const baseHit = { method: req.method, url: req.url, headers: { ...req.headers }, rawHeaders: [...req.rawHeaders], bodyBytes: 0 };
    if (appMode.kind === 'hang') { appHits.push(baseHit); return; }
    if (appMode.kind === 'drop') { appHits.push(baseHit); req.socket.destroy(); return; }
    let bodyBytes = 0;
    req.on('data', (c) => { bodyBytes += c.length; });
    req.on('end', () => {
      appHits.push({ ...baseHit, bodyBytes });
      if (appMode.kind === 'redirect') { res.writeHead(302, { location: '/sign-in' }); res.end(); return; }
      res.writeHead(appMode.status, appMode.headers || {});
      res.end(appMode.body || '');
    });
  });
  await new Promise((r) => appServer.listen(0, '127.0.0.1', r));
  const appPort = appServer.address().port;
  const relayStub = createBackendStub();
  const httpDbStub = createBackendStub();
  const boltDbStub = createBackendStub();
  const relayPort = await relayStub.start();
  const httpDbPort = await httpDbStub.start();
  const boltDbPort = await boltDbStub.start();

  let rawConf = fs.readFileSync(NGINX_CONF, 'utf8')
    .replace(/listen\s+80\s*;/, `listen 127.0.0.1:${listenPort};`)
    .replaceAll('127.0.0.1:7778', `127.0.0.1:${appPort}`)
    .replaceAll('127.0.0.1:7780', `127.0.0.1:${relayPort}`)
    .replaceAll('127.0.0.1:7474', `127.0.0.1:${httpDbPort}`)
    .replaceAll('127.0.0.1:7687', `127.0.0.1:${boltDbPort}`)
    .replace(/include\s+\/etc\/nginx\/mime\.types\s*;/, '');
  if (connectTimeout) rawConf = rawConf.replace('proxy_connect_timeout 3s;', `proxy_connect_timeout ${connectTimeout};`);
  if (readTimeout) rawConf = rawConf.replace('proxy_read_timeout 10s;', `proxy_read_timeout ${readTimeout};`);
  const fullConf = `pid ${path.join(dir, 'nginx.pid')};
error_log ${path.join(dir, 'error.log')} warn;
events { worker_connections 64; }
http {
  access_log off;
  client_body_temp_path ${path.join(dir, 'body')};
  proxy_temp_path ${path.join(dir, 'proxy')};
  fastcgi_temp_path ${path.join(dir, 'fastcgi')};
  uwsgi_temp_path ${path.join(dir, 'uwsgi')};
  scgi_temp_path ${path.join(dir, 'scgi')};
${rawConf}
}
`;
  const confPath = path.join(dir, 'nginx.conf');
  fs.writeFileSync(confPath, fullConf);
  const child = spawn('nginx', ['-c', confPath, '-g', 'daemon off;'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const resetCounts = () => {
    appHits.length = 0;
    relayStub.hits.length = 0;
    httpDbStub.hits.length = 0;
    boltDbStub.hits.length = 0;
  };
  let caseTimer = null;
  try {
    let up = false;
    for (let i = 0; i < 40; i++) {
      // Probe the internal check path so nginx answers 404 without contacting the app or any door backend.
      const conn = await httpReq(listenPort, { reqPath: '/_read_access_check', timeoutMs: 200 });
      if (!conn.error) { up = true; break; }
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(up, `nginx did not start listening on loopback: ${stderr}`);
    resetCounts();
    const ctx = {
      listenPort,
      appHits,
      relayStub,
      httpDbStub,
      boltDbStub,
      resetCounts,
      setAppMode(m) { appMode = m; },
      async stopApp() { appServer.closeAllConnections(); await new Promise((r) => appServer.close(r)); },
    };
    await Promise.race([
      fn(ctx),
      new Promise((_, reject) => {
        caseTimer = setTimeout(() => reject(new Error(`real-nginx case timed out after ${caseTimeoutMs}ms`)), caseTimeoutMs);
      }),
    ]);
    return { skipped: null };
  } finally {
    if (caseTimer) clearTimeout(caseTimer);
    try { process.kill(child.pid, 'SIGTERM'); } catch {}
    if (child.exitCode === null && child.signalCode === null) {
      await new Promise((r) => {
        const t = setTimeout(() => { try { process.kill(child.pid, 'SIGKILL'); } catch {} r(); }, 1000);
        child.once('exit', () => { clearTimeout(t); r(); });
      });
    }
    appServer.closeAllConnections();
    await new Promise((r) => appServer.close(r)).catch(() => {});
    await relayStub.close();
    await httpDbStub.close();
    await boltDbStub.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function runDoorMatrix(ctx, { expectOpen, label, reqTimeoutMs = 4000 }) {
  const { listenPort, appHits, relayStub, httpDbStub, boltDbStub, resetCounts } = ctx;
  const stubs = { relayStub, httpDbStub, boltDbStub };
  for (const door of DOORS) {
    // Plain HTTP
    resetCounts();
    const rHttp = await httpReq(listenPort, { reqPath: door.path, timeoutMs: reqTimeoutMs });
    if (expectOpen) {
      assert.equal(rHttp.status, 200, `${label} HTTP ${door.path}: ${JSON.stringify(rHttp)}`);
      assert.equal(appHits.length, 1, `${label} HTTP ${door.path}: must ask check once`);
      assert.equal(stubs[door.stubKey].hits.length, 1, `${label} HTTP ${door.path}: backend must see 1 hit`);
    } else {
      assert.equal(rHttp.status, 401, `${label} HTTP ${door.path}: ${JSON.stringify(rHttp)}`);
      assert.equal(rHttp.headers['www-authenticate'], undefined, `${label} HTTP ${door.path}: unexpected WWW-Authenticate`);
      assert.equal(relayStub.hits.length, 0, `${label} HTTP ${door.path}: relay must see 0 hits`);
      assert.equal(httpDbStub.hits.length, 0, `${label} HTTP ${door.path}: httpDb must see 0 hits`);
      assert.equal(boltDbStub.hits.length, 0, `${label} HTTP ${door.path}: boltDb must see 0 hits`);
    }

    // Upgrade request
    resetCounts();
    const rWs = await wsReq(listenPort, { reqPath: door.path, timeoutMs: reqTimeoutMs });
    if (expectOpen) {
      if (door.wsUpgrades) {
        assert.equal(rWs.status, 101, `${label} WS ${door.path}: ${JSON.stringify(rWs)}`);
        assert.ok(rWs.echo && rWs.echo.includes('echo:hello'), `${label} WS ${door.path}: bytes must flow both ways`);
        assert.equal(stubs[door.stubKey].hits[0]?.headers?.upgrade?.toLowerCase(), 'websocket');
      } else {
        assert.equal(rWs.status, 200, `${label} WS ${door.path}: ${JSON.stringify(rWs)}`);
      }
      assert.equal(appHits.length, 1, `${label} WS ${door.path}: must ask check once`);
      assert.equal(stubs[door.stubKey].hits.length, 1, `${label} WS ${door.path}: backend must see 1 hit`);
    } else {
      assert.equal(rWs.status, 401, `${label} WS ${door.path}: ${JSON.stringify(rWs)}`);
      assert.equal(rWs.headers['www-authenticate'], undefined, `${label} WS ${door.path}: unexpected WWW-Authenticate`);
      assert.equal(relayStub.hits.length, 0, `${label} WS ${door.path}: relay must see 0 hits`);
      assert.equal(httpDbStub.hits.length, 0, `${label} WS ${door.path}: httpDb must see 0 hits`);
      assert.equal(boltDbStub.hits.length, 0, `${label} WS ${door.path}: boltDb must see 0 hits`);
    }
  }
}

/* ── Text checks (always run) ── */

test('the question goes to the app\'s own port from an internal location, with no body and with time limits', () => {
  const conf = stripComments(fs.readFileSync(NGINX_CONF, 'utf8'));
  const locations = parseLocations(conf);
  const check = locations.find((l) => l.target === '= /_read_access_check');
  assert.ok(check, 'missing location = /_read_access_check');
  assert.match(check.body, /\binternal\s*;/, 'check location must be internal');
  assert.match(check.body, /\bproxy_method\s+GET\s*;/, 'check location must force GET');
  assert.match(check.body, /\bproxy_pass\s+http:\/\/127\.0\.0\.1:7778\/api\/read-access\/check\s*;/, 'check must go to 127.0.0.1:7778/api/read-access/check');
  assert.match(check.body, /\bproxy_pass_request_body\s+off\s*;/, 'check must send no body');
  assert.match(check.body, /\bproxy_set_header\s+Content-Length\s+""\s*;/i, 'check must clear Content-Length');
  assert.match(check.body, /\bproxy_set_header\s+X-Forwarded-For\s+\$proxy_add_x_forwarded_for\s*;/, 'check must set X-Forwarded-For');
  assert.match(check.body, /\bproxy_set_header\s+Host\s+\$host\s*;/, 'check must set Host $host');
  assert.match(check.body, /\bproxy_set_header\s+Upgrade\s+""\s*;/i, 'check must clear Upgrade');
  assert.match(check.body, /\bproxy_set_header\s+Connection\s+""\s*;/i, 'check must clear Connection');
  assert.match(check.body, /\bproxy_connect_timeout\s+3s\s*;/, 'check must set 3s connect timeout');
  assert.match(check.body, /\bproxy_read_timeout\s+10s\s*;/, 'check must set 10s read timeout');
  for (const h of ['Cookie', 'Origin', 'Sec-Fetch-Site', 'Sec-Fetch-Mode', 'Sec-Fetch-Dest']) {
    assert.doesNotMatch(check.body, new RegExp(`proxy_set_header\\s+${h}\\b`, 'i'), `check must not set or clear ${h}`);
  }
  const rootLoc = locations.find((l) => l.target === '/');
  assert.ok(rootLoc, 'missing location /');
  for (const h of ['Cookie', 'Origin', 'Sec-Fetch-Site', 'Sec-Fetch-Mode', 'Sec-Fetch-Dest']) {
    assert.doesNotMatch(rootLoc.body, new RegExp(`proxy_set_header\\s+${h}\\b`, 'i'), `location / must not set or clear ${h}`);
  }
});

test('the check location ignores a redirect named in the app\'s answer', () => {
  const check = parseLocations(stripComments(fs.readFileSync(NGINX_CONF, 'utf8'))).find((l) => l.target === '= /_read_access_check');
  assert.ok(check, 'missing location = /_read_access_check');
  assert.match(check.body, /\bproxy_ignore_headers\s+X-Accel-Redirect\s*;/, 'check must ignore X-Accel-Redirect');
});

test('the file reads no read-access setting, and every path that goes past the app asks', () => {
  const conf = fs.readFileSync(NGINX_CONF, 'utf8');
  const stripped = stripComments(conf);
  assert.doesNotMatch(conf, /BRAINSTORM_READ_ACCESS/);
  assert.doesNotMatch(stripped, /\binclude\s+(?!\/etc\/nginx\/mime\.types\s*;)/, 'only /etc/nginx/mime.types may be included');
  assert.doesNotMatch(stripped, /\bsatisfy\b/i, 'satisfy directive is not allowed');
  assert.doesNotMatch(stripped, /\ballow\b/i, 'allow directive is not allowed');
  assert.doesNotMatch(stripped, /\bdeny\b/i, 'deny directive is not allowed');
  assert.doesNotMatch(stripped, /\bproxy_pass_request_headers\b/i, 'proxy_pass_request_headers is not allowed');
  assert.doesNotMatch(stripped, /\bproxy_intercept_errors\b/i, 'proxy_intercept_errors is not allowed');
  assert.equal((stripped.match(/\bserver\s*\{/g) || []).length, 1, 'expected exactly one server block');

  for (const word of REFUSED_WORDS) {
    assert.equal(countWord(stripped, word), 0, `${word} is not allowed anywhere in the file`);
  }

  const locations = parseLocations(stripped);
  for (const loc of locations) {
    assert.ok(countWord(loc.body, 'proxy_pass') <= 1, `location ${loc.target} may hold at most one proxy_pass`);
    if (loc.target !== '@read_access_denied') {
      assert.equal(countWord(loc.body, 'return'), 0, `location ${loc.target}: return is allowed only in @read_access_denied`);
    }
  }
  const locationWords = (stripped.match(/\blocation\b/g) || []).length;
  assert.equal(locationWords, locations.length, `found ${locationWords} location words but parsed ${locations.length} blocks`);

  const nonApp = locations.filter((l) => countWord(l.body, 'proxy_pass') > 0 && !isAppLocation(l));
  assert.ok(nonApp.length >= 4, `expected at least 4 non-app proxy locations, found ${nonApp.length}`);
  for (const loc of nonApp) {
    assert.match(loc.body, /\bauth_request\s+\/_read_access_check\s*;/, `${loc.target} must call auth_request /_read_access_check`);
    assert.match(loc.body, /\berror_page\s+401\s+403\s+500\s*=\s*@read_access_denied\s*;/, `${loc.target} must map 401/403/500 to @read_access_denied`);
  }
  const relayLoc = locations.find((l) => l.target === '/relay');
  const boltLoc = locations.find((l) => l.target === '/bolt');
  for (const loc of [relayLoc, boltLoc]) {
    assert.ok(loc, 'missing upgrade door location');
    assert.match(loc.body, /\bproxy_set_header\s+Upgrade\s+\$http_upgrade\s*;/, `${loc.target} must forward Upgrade`);
    assert.match(loc.body, /\bproxy_set_header\s+Connection\s+"upgrade"\s*;/i, `${loc.target} must set Connection "upgrade"`);
  }
  const denied = locations.find((l) => l.target === '@read_access_denied');
  assert.ok(denied, 'missing location @read_access_denied');
  assert.match(denied.body, /\breturn\s+401\s*;/, '@read_access_denied must return 401');
  assert.equal(countWord(stripped, 'return'), 1, 'return is allowed once, in @read_access_denied');
});

test('every location that passes a request to the app adds the forwarding header', () => {
  const locations = parseLocations(stripComments(fs.readFileSync(NGINX_CONF, 'utf8')));
  const toApp = locations.filter((l) => /proxy_pass\s+http:\/\/127\.0\.0\.1:7778\b/.test(l.body));
  assert.ok(toApp.length >= 1, 'expected at least one proxy_pass to 127.0.0.1:7778');
  for (const loc of toApp) {
    assert.match(
      loc.body,
      /\bproxy_set_header\s+X-Forwarded-For\s+\$proxy_add_x_forwarded_for\s*;/,
      `location ${loc.target} passes to 127.0.0.1:7778 without X-Forwarded-For`,
    );
  }
});

function parseNginxTimeoutSeconds(body, directive) {
  const matches = [...body.matchAll(new RegExp(`\\b${directive}\\s+([^;\\s]+)\\s*;`, 'g'))];
  assert.ok(matches.length <= 1, `expected at most one ${directive}, found ${matches.length}`);
  if (matches.length === 0) return null;
  const raw = matches[0][1];
  const m = /^(\d+)(s|m|h)?$/.exec(raw);
  assert.ok(m, `unexpected ${directive} value ${JSON.stringify(raw)}`);
  const n = Number(m[1]);
  const unit = m[2] || 's';
  return unit === 'h' ? n * 3600 : unit === 'm' ? n * 60 : n;
}

function stripLocationBlocks(strippedConf) {
  let out = '';
  const re = /^\s*location\s+[^{]+?\s*\{/gm;
  let last = 0;
  let m;
  while ((m = re.exec(strippedConf)) !== null) {
    out += strippedConf.slice(last, m.index);
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < strippedConf.length && depth > 0) {
      if (strippedConf[i] === '{') depth++;
      else if (strippedConf[i] === '}') depth--;
      i++;
    }
    last = i;
    re.lastIndex = i;
  }
  return out + strippedConf.slice(last);
}

test('graph and import locations wait longer than the CLI default timeout and forward headers cleanly', () => {
  const { timeoutMs } = require(path.join(ROOT, 'clients/cli/src/instance.js'));
  const cliDefaultSeconds = timeoutMs({}) / 1000;
  assert.ok(Number.isFinite(cliDefaultSeconds) && cliDefaultSeconds > 0, `unexpected CLI default timeout: ${cliDefaultSeconds}`);

  const stripped = stripComments(fs.readFileSync(NGINX_CONF, 'utf8'));
  const locations = parseLocations(stripped);
  const rootIdx = locations.findIndex((l) => l.target === '/');
  assert.ok(rootIdx >= 0, 'missing location /');

  for (const target of ['/api/tapestry/graph/', '/api/tapestry/import/']) {
    const idx = locations.findIndex((l) => l.target === target);
    assert.ok(idx >= 0, `missing location ${target}`);
    assert.ok(idx < rootIdx, `location ${target} must sit above location /`);
    const loc = locations[idx];
    assert.match(loc.body, /\bproxy_set_header\s+X-Forwarded-For\s+\$proxy_add_x_forwarded_for\s*;/, `${target} must set X-Forwarded-For`);
    assert.match(loc.body, /\bproxy_set_header\s+Host\s+\$host\s*;/, `${target} must set Host $host`);
    assert.match(loc.body, /\bproxy_pass\s+http:\/\/127\.0\.0\.1:7778\s*;/, `${target} must use bare proxy_pass http://127.0.0.1:7778;`);
    assert.match(loc.body, /\bproxy_http_version\s+1\.1\s*;/, `${target} must set proxy_http_version 1.1`);
    const readS = parseNginxTimeoutSeconds(loc.body, 'proxy_read_timeout');
    const sendS = parseNginxTimeoutSeconds(loc.body, 'proxy_send_timeout');
    assert.ok(readS !== null && readS > cliDefaultSeconds, `${target} proxy_read_timeout (${readS}s) must exceed CLI default (${cliDefaultSeconds}s)`);
    assert.ok(sendS !== null && sendS > cliDefaultSeconds, `${target} proxy_send_timeout (${sendS}s) must exceed CLI default (${cliDefaultSeconds}s)`);
  }
});

test('every other location keeps its exact proxy time limits and server sets none', () => {
  const stripped = stripComments(fs.readFileSync(NGINX_CONF, 'utf8'));
  const serverOutsideLocations = stripLocationBlocks(stripped);
  assert.doesNotMatch(serverOutsideLocations, /\bproxy_read_timeout\b/, 'server level must not set proxy_read_timeout');
  assert.doesNotMatch(serverOutsideLocations, /\bproxy_send_timeout\b/, 'server level must not set proxy_send_timeout');

  const locations = parseLocations(stripped);
  const expectedOtherLimits = {
    '/api/firmware/install': { read: 600, send: 600 },
    '/api/neo4j/wipe': { read: 600, send: 600 },
    '/api/strfry/scan/count': { read: 600, send: 600 },
    '/api/strfry/scan/stream': { read: 600, send: 600 },
    '/api/tapestry/lifecycle/': { read: 900, send: 900 },
    '= /api/tapestry/lifecycle/upload-backup': { read: 900, send: 900 },
    '/': { read: null, send: null },
    '= /_read_access_check': { read: 10, send: null },
    '@read_access_denied': { read: null, send: null },
    '/relay': { read: null, send: null },
    '/neo4j/': { read: null, send: null },
    '/browser/': { read: null, send: null },
    '/bolt': { read: 3600, send: 3600 },
  };
  const actualOtherLimits = {};
  for (const loc of locations) {
    if (loc.target === '/api/tapestry/graph/' || loc.target === '/api/tapestry/import/') continue;
    actualOtherLimits[loc.target] = {
      read: parseNginxTimeoutSeconds(loc.body, 'proxy_read_timeout'),
      send: parseNginxTimeoutSeconds(loc.body, 'proxy_send_timeout'),
    };
  }
  assert.deepEqual(actualOtherLimits, expectedOtherLimits);
});

test('the app in the same tree has the check route', () => {
  const src = fs.readFileSync(ROUTE_ACCESS, 'utf8');
  assert.ok(src.includes("'GET /api/read-access/check'"), "src/middleware/routeAccess.js is missing 'GET /api/read-access/check'");
});

test('the backend stand-in closes cleanly after an upgraded connection', async () => {
  const stub = createBackendStub();
  const port = await stub.start();
  let req = null;
  let client = null;
  try {
    await withLimit(new Promise((resolve, reject) => {
      const key = crypto.randomBytes(16).toString('base64');
      req = http.request({
        hostname: '127.0.0.1',
        port,
        path: '/relay',
        headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': key },
      });
      req.on('error', reject);
      req.on('upgrade', (_res, socket) => {
        client = socket;
        socket.on('error', () => {});
        socket.write('hello');
        socket.once('data', resolve);
      });
      req.end();
    }), 'the upgrade', () => req.destroy());
    const started = Date.now();
    await Promise.race([
      stub.close(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('backend stub close hung after upgrade')), 1000).unref()),
    ]);
    assert.ok(Date.now() - started < 1000, 'close() must finish promptly after upgrade');
  } finally {
    if (client) client.destroy();
    stub.close(); // Not awaited: a stand-in that can't close must not hold the run.
  }
});

/* ── Child-process inner caller check (always runs) ── */

test('pulling a class thread works on a private brain', async () => {
  const curator = 'c'.repeat(64);
  const assistant = 'a'.repeat(64);
  const dTag = 'moth';
  const supersetAddr = `39999:${curator}:${dTag}-superset`;
  const received = [];

  const stubApp = http.createServer((req, res) => {
    received.push({ method: req.method, url: req.url, headers: { ...req.headers } });
    if (req.headers['x-forwarded-for'] || req.headers['x-real-ip']) {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ success: false, code: 'sign-in-required' }));
      return;
    }
    const u = new URL(req.url, 'http://127.0.0.1');
    res.writeHead(200, { 'content-type': 'application/json' });
    if (u.pathname === '/api/relay/external') {
      res.end(JSON.stringify({ success: true, events: [], unreachable: [] }));
      return;
    }
    res.end(JSON.stringify({ success: true }));
  });
  await new Promise((r) => stubApp.listen(0, '127.0.0.1', r));
  const apiBase = `http://127.0.0.1:${stubApp.address().port}`;

  const childSrc = `
    const Module = require('node:module');
    const path = require('node:path');
    const ROOT = process.cwd();
    function stub(rel, exportsObj) {
      const file = require.resolve(path.join(ROOT, rel));
      const m = new Module(file, module);
      m.filename = file;
      m.loaded = true;
      m.exports = exportsObj;
      require.cache[file] = m;
    }
    const curator = ${JSON.stringify(curator)};
    const assistant = ${JSON.stringify(assistant)};
    const supersetAddr = ${JSON.stringify(supersetAddr)};
    stub('src/lib/neo4j-driver.js', {
      runCypher: async (cypher) => {
        if (cypher.includes('IS_THE_CONCEPT_FOR')) return [];
        return [{ labels: ['NostrEvent', 'Superset'], id: '0'.repeat(64), pubkey: curator, kind: 39999 }];
      },
      writeCypher: async () => [],
    });
    const real = require(path.join(ROOT, 'src/api/neo4j/eventSync.js'));
    stub('src/api/neo4j/eventSync.js', {
      buildImportCypher: real.buildImportCypher,
      buildPruneCypher: real.buildPruneCypher,
      executeCypher: async () => [],
    });
    stub('src/lib/installedFirmware.js', {
      concepts: () => [{ slug: 'moth', address: '39998:' + assistant + ':moth' }],
    });
    stub('src/lib/routeFirmware.js', {
      load: async () => {},
      communityReferences: async (addrs) => new Map(addrs.map((a) => [a, ['39998:' + curator + ':moth']])),
    });
    stub('src/utils/assistantKeys.js', { getOwnerAssistantPubkey: () => assistant });
    const { handlePullCommunityClassThread } = require(path.join(ROOT, 'src/api/concept/pullClassThread.js'));
    (async () => {
      const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
      await handlePullCommunityClassThread({ params: { handle: 'moth' }, body: {}, query: {} }, res);
      process.stdout.write('@@PULL@@' + JSON.stringify({ status: res.code, body: res.body, supersetAddr }) + '\\n');
    })().catch((err) => { console.error(err); process.exit(1); });
  `;

  try {
    let child = null;
    const out = await withLimit(new Promise((resolve, reject) => {
      child = spawn(process.execPath, ['-e', childSrc], {
        cwd: ROOT,
        env: { ...process.env, TAPESTRY_API_BASE: apiBase },
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => { stdout += d; });
      child.stderr.on('data', (d) => { stderr += d; });
      child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(`exit ${code}: ${stderr}`))));
    }), 'the child process', () => child.kill('SIGKILL'));
    const line = out.split('\n').find((l) => l.startsWith('@@PULL@@'));
    assert.ok(line, `missing result line: ${out}`);
    const parsed = JSON.parse(line.slice('@@PULL@@'.length));
    assert.equal(parsed.status, 200, JSON.stringify(parsed.body));
    assert.equal(parsed.body.success, true, JSON.stringify(parsed.body));
    assert.ok(received.length >= 3, `expected relay walk calls to stand-in app, got ${received.length}`);
    for (const r of received) {
      assert.equal(r.headers['x-forwarded-for'], undefined, `unexpected X-Forwarded-For on ${r.url}`);
      assert.equal(r.headers['x-real-ip'], undefined, `unexpected X-Real-IP on ${r.url}`);
    }
  } finally {
    stubApp.closeAllConnections();
    await new Promise((r) => stubApp.close(r));
  }
});

/* ── Real nginx checks (skipped when nginx or http_auth_request_module is absent) ── */

test('each door asks before it opens, for WebSocket and plain HTTP', async () => {
  return withRealNginx(async (ctx) => {
    ctx.setAppMode({ kind: 'status', status: 204 });
    await runDoorMatrix(ctx, { expectOpen: true, label: '204' });
  });
});

test('a refused caller gets 401, and the stand-in behind the door records no request', async () => {
  return withRealNginx(async (ctx) => {
    const modes = [
      ['401', { kind: 'status', status: 401, headers: { 'content-type': 'application/json' }, body: CLOSED_APP_BODY }],
      ['403', { kind: 'status', status: 403, body: 'forbidden' }],
      ['404', { kind: 'status', status: 404, body: 'missing' }],
      ['431', { kind: 'status', status: 431, body: 'headers too large' }],
      ['302', { kind: 'redirect' }],
      ['drop', { kind: 'drop' }],
    ];
    for (const [label, mode] of modes) {
      ctx.setAppMode(mode);
      await runDoorMatrix(ctx, { expectOpen: false, label });
    }
  });
});

test('the door stays shut when the app is down, slow, or answers 500', async () => {
  return withRealNginx(async (ctx) => {
    assert.equal(ctx.appHits.length, 0, 'appHits must start at zero once nginx is up');
    assert.equal(ctx.relayStub.hits.length, 0, 'relayStub hits must start at zero once nginx is up');
    assert.equal(ctx.httpDbStub.hits.length, 0, 'httpDbStub hits must start at zero once nginx is up');
    assert.equal(ctx.boltDbStub.hits.length, 0, 'boltDbStub hits must start at zero once nginx is up');

    ctx.setAppMode({ kind: 'status', status: 500, body: 'boom' });
    await runDoorMatrix(ctx, { expectOpen: false, label: '500' });

    ctx.setAppMode({ kind: 'hang' });
    await runDoorMatrix(ctx, { expectOpen: false, label: 'hang', reqTimeoutMs: 4000 });

    await ctx.stopApp();
    await runDoorMatrix(ctx, { expectOpen: false, label: 'stopped' });
  }, { connectTimeout: '1s', readTimeout: '1s', caseTimeoutMs: 30000 });
});

test('a refusal that names a path is still a refusal, at every door', async () => {
  return withRealNginx(async (ctx) => {
    for (const status of [401, 403, 404, 500]) {
      for (const named of [...DOORS.map((d) => d.path), '/']) {
        ctx.setAppMode({ kind: 'status', status, headers: { 'X-Accel-Redirect': named }, body: CLOSED_APP_BODY });
        await runDoorMatrix(ctx, { expectOpen: false, label: `${status} naming ${named}` });
      }
    }
  });
});

test('a yes that names a path opens the door that was asked, not the one named', async () => {
  return withRealNginx(async (ctx) => {
    const { listenPort, resetCounts, setAppMode } = ctx;
    const stubs = [ctx.relayStub, ctx.httpDbStub, ctx.boltDbStub];
    // What the service behind each door sees; the two database pages share a stand-in, so the path tells them apart.
    const urlBehind = { '/relay': '/', '/neo4j/': '/', '/browser/': '/browser/', '/bolt': '/bolt' };
    for (const named of [...DOORS.map((d) => d.path), '/']) {
      setAppMode({ kind: 'status', status: 204, headers: { 'X-Accel-Redirect': named } });
      await runDoorMatrix(ctx, { expectOpen: true, label: `204 naming ${named}` });
      for (const door of DOORS) {
        for (const [kind, send] of [['HTTP', httpReq], ['WS', wsReq]]) {
          resetCounts();
          await send(listenPort, { reqPath: door.path });
          const seen = stubs.flatMap((s) => s.hits.map((h) => h.url));
          assert.deepEqual(seen, [urlBehind[door.path]], `204 naming ${named}, ${kind} ${door.path}: only the asked door may see the request`);
          assert.equal(ctx[door.stubKey].hits.length, 1, `204 naming ${named}, ${kind} ${door.path}: the asked door must see it`);
        }
      }
    }
  });
});

test('the question carries the caller\'s own headers, unchanged', async () => {
  return withRealNginx(async (ctx) => {
    const { listenPort, appHits, relayStub, boltDbStub, resetCounts, setAppMode } = ctx;
    setAppMode({ kind: 'status', status: 204 });
    resetCounts();
    await httpReq(listenPort, {
      reqPath: '/relay?x=1',
      headers: {
        Host: 'one.tapestry.test',
        Cookie: 'bs_session=abc',
        Origin: 'https://one.tapestry.test',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
      },
    });
    assert.equal(appHits.length, 1);
    const h = appHits[0].headers;
    assert.equal(appHits[0].method, 'GET');
    assert.equal(appHits[0].url, '/api/read-access/check');
    assert.equal(h['x-forwarded-for'], '127.0.0.1');
    assert.equal(h.host, 'one.tapestry.test');
    assert.equal(h.cookie, 'bs_session=abc');
    assert.equal(h.origin, 'https://one.tapestry.test');
    assert.equal(h['sec-fetch-site'], 'same-origin');
    assert.equal(h['sec-fetch-mode'], 'cors');
    assert.equal(h['sec-fetch-dest'], 'empty');

    resetCounts();
    await httpReq(listenPort, { reqPath: '/neo4j/' });
    const h2 = appHits[0].headers;
    for (const k of ['cookie', 'origin', 'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest']) {
      assert.equal(h2[k], undefined, `expected ${k} to stay absent`);
    }

    // Forwarding header handling: none, empty, 127.0.0.1, ::1, and two separate X-Forwarded-For headers.
    const xffCases = [
      ['none', 'GET /relay HTTP/1.1\r\nHost: one.tapestry.test\r\nConnection: close\r\n\r\n', '127.0.0.1'],
      ['empty', 'GET /relay HTTP/1.1\r\nHost: one.tapestry.test\r\nX-Forwarded-For: \r\nConnection: close\r\n\r\n', ', 127.0.0.1'],
      ['127.0.0.1', 'GET /relay HTTP/1.1\r\nHost: one.tapestry.test\r\nX-Forwarded-For: 127.0.0.1\r\nConnection: close\r\n\r\n', '127.0.0.1, 127.0.0.1'],
      ['::1', 'GET /relay HTTP/1.1\r\nHost: one.tapestry.test\r\nX-Forwarded-For: ::1\r\nConnection: close\r\n\r\n', '::1, 127.0.0.1'],
      ['two headers', 'GET /relay HTTP/1.1\r\nHost: one.tapestry.test\r\nX-Forwarded-For: 10.0.0.1\r\nX-Forwarded-For: 10.0.0.2\r\nConnection: close\r\n\r\n', '10.0.0.1, 10.0.0.2, 127.0.0.1'],
    ];
    for (const [label, raw, expectedXff] of xffCases) {
      resetCounts();
      const res = await rawHttpReq(listenPort, raw);
      assert.equal(res.status, 200, `XFF ${label}: ${JSON.stringify(res)}`);
      assert.equal(appHits.length, 1, `XFF ${label}: check hit count`);
      assert.equal(appHits[0].headers['x-forwarded-for'], expectedXff, `XFF ${label}: got ${appHits[0].headers['x-forwarded-for']}`);
    }

    // Upgrade and Connection stay off the check while reaching the backend on WS doors.
    resetCounts();
    const wsBolt = await wsReq(listenPort, { reqPath: '/bolt' });
    assert.equal(wsBolt.status, 101);
    assert.equal(appHits[0].headers.upgrade, undefined, 'Upgrade must stay off the check');
    assert.notEqual(String(appHits[0].headers.connection || '').toLowerCase(), 'upgrade', 'Connection: upgrade must stay off the check');
    assert.equal(boltDbStub.hits[0].headers.upgrade.toLowerCase(), 'websocket');

    // POST 5 MB body (Content-Length and chunked): check sees no body, no length, no chunked header.
    const bigBody = Buffer.alloc(5 * 1024 * 1024, 'x');
    for (const [label, chunked] of [['Content-Length', false], ['chunked', true]]) {
      setAppMode({ kind: 'status', status: 401, body: CLOSED_APP_BODY });
      resetCounts();
      const denied = await httpReq(listenPort, { method: 'POST', reqPath: '/relay', body: bigBody, chunked, timeoutMs: 8000 });
      assert.equal(denied.status, 401, `POST ${label} denied: ${JSON.stringify(denied)}`);
      assert.equal(appHits[0].method, 'GET');
      assert.equal(appHits[0].bodyBytes, 0, `POST ${label} check must have 0 body bytes`);
      assert.equal(appHits[0].headers['transfer-encoding'], undefined, `POST ${label} check must not have transfer-encoding`);
      assert.ok(!appHits[0].headers['content-length'] || appHits[0].headers['content-length'] === '0', `POST ${label} check must have no body length`);
      assert.equal(relayStub.hits.length, 0, `POST ${label} denied must not reach relay`);

      setAppMode({ kind: 'status', status: 204 });
      resetCounts();
      const allowed = await httpReq(listenPort, { method: 'POST', reqPath: '/relay', body: bigBody, chunked, timeoutMs: 8000 });
      assert.equal(allowed.status, 200, `POST ${label} allowed: ${JSON.stringify(allowed)}`);
      assert.equal(appHits[0].method, 'GET');
      assert.equal(appHits[0].bodyBytes, 0);
      assert.equal(relayStub.hits.length, 1);
      assert.equal(relayStub.hits[0].bodyBytes, bigBody.length, `POST ${label} relay must receive whole 5 MB body`);
    }
  });
});

test('on a public brain each door answers, and an error from behind it is unchanged', async () => {
  return withRealNginx(async (ctx) => {
    const { listenPort, relayStub, httpDbStub, boltDbStub, resetCounts, setAppMode } = ctx;
    setAppMode({ kind: 'status', status: 204 });

    // Exact path and query that reach the relay and database through each open door.
    const pathCases = [
      ['/neo4j/a/b?c=d', httpDbStub, '/a/b?c=d'],
      ['/browser/a?b', httpDbStub, '/browser/a?b'],
      ['/relay/status', relayStub, '//status'],
      ['/relay/status?k=v', relayStub, '//status?k=v'],
      ['/bolt/x?y', boltDbStub, '/bolt/x?y'],
    ];
    for (const [reqPath, stub, expectedUrl] of pathCases) {
      resetCounts();
      const r = await httpReq(listenPort, { reqPath });
      assert.equal(r.status, 200, `${reqPath}: ${JSON.stringify(r)}`);
      assert.equal(stub.hits.length, 1, `${reqPath}: expected 1 hit`);
      assert.equal(stub.hits[0].url, expectedUrl, `${reqPath}: expected ${expectedUrl}, got ${stub.hits[0].url}`);
    }

    // Upgraded bytes flow both ways on /relay and /bolt.
    for (const p of ['/relay?foo=bar', '/bolt?foo=bar']) {
      resetCounts();
      const ws = await wsReq(listenPort, { reqPath: p });
      assert.equal(ws.status, 101, `${p}: ${JSON.stringify(ws)}`);
      assert.ok(ws.echo.includes('echo:hello'), `${p}: expected echoed bytes`);
    }

    // Errors from behind an open door pass through unchanged.
    relayStub.setStatus(500);
    const relayErr = await httpReq(listenPort, { reqPath: '/relay?foo=bar' });
    assert.equal(relayErr.status, 500);

    httpDbStub.setResponse(401, { 'www-authenticate': 'Basic realm="Neo4j"' }, 'db-401');
    const db401 = await httpReq(listenPort, { reqPath: '/neo4j/' });
    assert.equal(db401.status, 401);
    assert.equal(db401.headers['www-authenticate'], 'Basic realm="Neo4j"');
    assert.equal(db401.body, 'db-401');

    httpDbStub.setStatus(403);
    assert.equal((await httpReq(listenPort, { reqPath: '/neo4j/' })).status, 403);
    httpDbStub.setStatus(500);
    assert.equal((await httpReq(listenPort, { reqPath: '/neo4j/' })).status, 500);
  });
});

test('path variants and the internal check path cannot bypass a closed door', async () => {
  return withRealNginx(async (ctx) => {
    const { listenPort, appHits, relayStub, httpDbStub, boltDbStub, resetCounts, setAppMode } = ctx;
    setAppMode({ kind: 'status', status: 401, headers: { 'content-type': 'application/json' }, body: CLOSED_APP_BODY });

    for (const p of ['/relayx', '/relay/', '/relay%2f', '/%72elay', '//relay', '/./relay', '/x/../bolt', '/bolt/anything', '/relay%252f']) {
      resetCounts();
      const r = await httpReq(listenPort, { reqPath: p });
      assert.ok(r.status === 401 || r.status === 400 || r.status === 404, `${p}: unexpected status ${r.status}`);
      assert.equal(r.headers['www-authenticate'], undefined, `${p}: unexpected WWW-Authenticate`);
      assert.equal(relayStub.hits.length, 0, `${p}: relay must see 0 hits`);
      assert.equal(httpDbStub.hits.length, 0, `${p}: httpDb must see 0 hits`);
      assert.equal(boltDbStub.hits.length, 0, `${p}: boltDb must see 0 hits`);
    }

    // Paths that match location / go to the app, never directly to a door backend.
    for (const p of ['/RELAY', '/browser/../db/x']) {
      resetCounts();
      const r = await httpReq(listenPort, { reqPath: p });
      assert.equal(r.status, 401, `${p}: ${JSON.stringify(r)}`);
      assert.equal(appHits.length, 1, `${p}: must reach app`);
      assert.equal(relayStub.hits.length, 0);
      assert.equal(httpDbStub.hits.length, 0);
      assert.equal(boltDbStub.hits.length, 0);
    }

    // Internal check path is never reachable from outside.
    resetCounts();
    const internal = await httpReq(listenPort, { reqPath: '/_read_access_check' });
    assert.equal(internal.status, 404);
    assert.equal(appHits.length, 0);
    assert.equal(relayStub.hits.length, 0);
    assert.equal(httpDbStub.hits.length, 0);
    assert.equal(boltDbStub.hits.length, 0);
  });
});

function detectCaddy() {
  const probe = spawnSync('caddy', ['version'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) return { ok: false, reason: 'caddy is not installed on PATH' };
  return { ok: true, reason: null, version: (probe.stdout || '').trim() };
}

function buildTestCaddyfile({ listenPort, webPort, dbPort, siteDomain = '*.tapestry.test' }) {
  const raw = fs.readFileSync(CADDYFILE, 'utf8');
  const brainStart = raw.indexOf('*.{$BASE_DOMAIN');
  assert.ok(brainStart > -1, 'missing *.{$BASE_DOMAIN site block in deploy/edge/Caddyfile');
  let block = raw.slice(brainStart);
  block = block.replace(/^\*\.[^\n]*\{/, `http://${siteDomain}:${listenPort} {`);
  block = block.replace(/\ttls\s*\{\s*on_demand\s*\}\n/, '');
  block = block.replaceAll('brain-{labels.2}-tapestry:80', `127.0.0.1:${webPort}`);
  block = block.replaceAll('brain-{labels.2}-tapestry:7687', `127.0.0.1:${dbPort}`);
  return `{\n\tadmin off\n\tauto_https off\n\tdefault_bind 127.0.0.1\n\tservers {\n\t\tprotocols h1\n\t}\n}\n\n${block}\n`;
}

async function withRealCaddy(fn) {
  const probe = detectCaddy();
  if (!probe.ok) return { skipped: probe.reason };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caddy-doors-'));
  const listenPort = await freePort();
  const dbStub = createBackendStub();
  const dbPort = await dbStub.start();
  const webHits = [];
  let webHandler = (req, res) => {
    if (req.url === '/api/read-access/check') { res.writeHead(204); res.end(); return; }
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end(`web:${req.method}:${req.url}`);
  };
  const webServer = http.createServer((req, res) => {
    webHits.push({ method: req.method, url: req.url, headers: { ...req.headers } });
    webHandler(req, res);
  });
  await new Promise((r) => webServer.listen(0, '127.0.0.1', r));
  const webPort = webServer.address().port;

  const confPath = path.join(dir, 'Caddyfile');
  fs.writeFileSync(confPath, buildTestCaddyfile({ listenPort, webPort, dbPort }));
  let stderr = '';
  const child = spawn('caddy', ['run', '--config', confPath, '--adapter', 'caddyfile'], {
    env: {
      ...process.env,
      HOME: dir,
      XDG_DATA_HOME: path.join(dir, 'data'),
      XDG_CONFIG_HOME: path.join(dir, 'config'),
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  child.stderr.on('data', (d) => { stderr += d; });
  try {
    let up = false;
    for (let i = 0; i < 60; i++) {
      const conn = await httpReq(listenPort, { reqPath: '/ping', headers: { Host: 'one.tapestry.test' }, timeoutMs: 200 });
      if (!conn.error) { up = true; break; }
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(up, `caddy did not start on loopback:\n${stderr}`);
    await fn({
      listenPort,
      webHits,
      dbStub,
      setWebHandler(h) { webHandler = h; },
      async stopWeb() { webServer.closeAllConnections(); await new Promise((r) => webServer.close(r)); },
      version: probe.version,
    });
    return { skipped: null };
  } finally {
    try { process.kill(child.pid, 'SIGTERM'); } catch {}
    if (child.exitCode === null && child.signalCode === null) {
      await new Promise((r) => {
        const t = setTimeout(() => { try { process.kill(child.pid, 'SIGKILL'); } catch {} r(); }, 1500);
        child.once('exit', () => { clearTimeout(t); r(); });
      });
    }
    webServer.closeAllConnections();
    await new Promise((r) => webServer.close(r)).catch(() => {});
    await dbStub.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/* ── Edge Caddyfile checks ── */

/**
 * A Caddyfile as its lines, each a string of tokens with one space between, without comments and blank lines. Caddy
 * starts a comment at a # that begins a token, and ends a directive at the end of its line, so the lines are kept apart.
 */
function caddyLines(text) {
  return text.split('\n').map((line) => {
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    const comment = tokens.findIndex((t) => t.startsWith('#'));
    return (comment === -1 ? tokens : tokens.slice(0, comment)).join(' ');
  }).filter(Boolean);
}

/** The lines of the block that `opening` starts, from that line to its closing brace, and the lines around it. */
function cutBlock(lines, opening) {
  const start = lines.indexOf(opening);
  assert.ok(start > -1, `missing "${opening}"`);
  assert.equal(lines.lastIndexOf(opening), start, `"${opening}" must be there once`);
  let depth = 0;
  let end = start;
  do {
    if (lines[end].endsWith('{')) depth++;
    else if (lines[end] === '}') depth--;
    end++;
  } while (depth > 0 && end < lines.length);
  assert.equal(depth, 0, `"${opening}" is never closed`);
  return { block: lines.slice(start, end), rest: [...lines.slice(0, start), ...lines.slice(end)] };
}

// The two blocks that guard the database's address. A change to either is a change to who gets in, so it is made here too.
const BOLT_MATCHER = caddyLines(`
  @bolt {
    path /
    header Connection *Upgrade*
    header Upgrade websocket
  }
`);
const BOLT_ROUTE = caddyLines(`
  route @bolt {
    reverse_proxy brain-{labels.2}-tapestry:80 {
      method GET
      rewrite /api/read-access/check
      header_up -Connection
      header_up -Upgrade
      header_up X-Forwarded-Method {method}
      header_up X-Forwarded-Uri {uri}
      @open status 204
      handle_response @open {
        vars read_access open
      }
      handle_response {
        respond 401
      }
    }
    reverse_proxy brain-{labels.2}-tapestry:7687
  }
`);
// Every other proxy line in the file. The database's port is in the checked route above and nowhere else.
const OTHER_PROXIES = ['reverse_proxy launcher:9000', 'reverse_proxy brain-{labels.2}-tapestry:80'];

test('the file names no brain and reads no read-access setting', () => {
  const cf = fs.readFileSync(CADDYFILE, 'utf8');
  assert.doesNotMatch(cf, /BRAINSTORM_READ_ACCESS/);
  assert.doesNotMatch(stripComments(cf), /\bbrain-(?!\{labels\.2\})[a-z0-9-]+-tapestry\b/, 'Caddyfile must name no brain');
  assert.doesNotMatch(cf, /trusted_proxies/, 'Caddyfile must not trust incoming forwarding headers from unknown proxies');
});

test('the root address\'s matcher and its checked route are the expected blocks, token for token', () => {
  const lines = caddyLines(fs.readFileSync(CADDYFILE, 'utf8'));
  const site = cutBlock(lines, '*.{$BASE_DOMAIN:tapestry.ninja} {').block;
  assert.deepEqual(cutBlock(site, '@bolt {').block, BOLT_MATCHER);
  assert.deepEqual(cutBlock(site, 'route @bolt {').block, BOLT_ROUTE);
});

test('every upstream in the edge\'s file is on the list, and the database\'s port is only behind the check', () => {
  const lines = caddyLines(fs.readFileSync(CADDYFILE, 'utf8'));
  const { rest } = cutBlock(lines, 'route @bolt {');
  // Quotes and backslashes can spell a directive another way, and the file needs none but the header's value.
  assert.deepEqual(rest.filter((l) => /["`\\]|<</.test(l) && !l.startsWith('header Strict-Transport-Security ')), []);
  const proxies = rest.filter((l) => /\breverse_proxy\b/.test(l));
  assert.deepEqual([...proxies].sort(), [...OTHER_PROXIES].sort(), 'a new upstream has to be added to this list');
  // Other directives that send a request somewhere, or bring lines in from elsewhere.
  assert.deepEqual(rest.filter((l) => /\b(forward_auth|php_fastcgi|import|invoke|to|dynamic|transport)\b/.test(l)), []);
  assert.deepEqual(rest.filter((l) => /:(7687|7474|7778|7780)\b/.test(l)), [], 'no other line may name a brain\'s inner port');
  const settings = [...new Set(rest.join('\n').match(/\{\$[^}]*\}/g))].sort();
  assert.deepEqual(settings, ['{$BASE_DOMAIN:tapestry.ninja}', '{$CADDY_GLOBAL_EXTRA}'], 'no other setting may reach the file');
});

test('204 lets the WebSocket through; any other answer gives 401, and the stand-in database records no request', async () => {
  return withRealCaddy(async ({ listenPort, dbStub, setWebHandler }) => {
    setWebHandler((req, res) => { res.writeHead(204); res.end(); });
    dbStub.hits.length = 0;
    const open = await wsReq(listenPort, { reqPath: '/', headers: { Host: 'one.tapestry.test' } });
    assert.equal(open.status, 101, `204 expected 101, got ${JSON.stringify(open)}`);
    assert.ok(open.echo.includes('echo:hello'), `bytes must flow both ways: ${JSON.stringify(open)}`);
    assert.equal(dbStub.hits.length, 1);
    assert.equal(dbStub.hits[0].headers.upgrade.toLowerCase(), 'websocket');

    const refusedCases = [
      ['200', (req, res) => { res.writeHead(200); res.end('ok'); }],
      ['301', (req, res) => { res.writeHead(301, { location: '/sign-in' }); res.end(); }],
      ['401', (req, res) => { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{"success":false,"code":"sign-in-required"}'); }],
      ['403', (req, res) => { res.writeHead(403); res.end('forbidden'); }],
      ['404', (req, res) => { res.writeHead(404); res.end('missing'); }],
      ['500', (req, res) => { res.writeHead(500); res.end('boom'); }],
    ];
    for (const [label, handler] of refusedCases) {
      setWebHandler(handler);
      dbStub.hits.length = 0;
      const r = await wsReq(listenPort, { reqPath: '/', headers: { Host: 'one.tapestry.test' } });
      assert.equal(r.status, 401, `check=${label}: expected 401, got ${JSON.stringify(r)}`);
      assert.equal(dbStub.hits.length, 0, `check=${label}: DB must see 0 requests`);
    }
  });
});

test('no answer from the brain keeps it shut', async () => {
  return withRealCaddy(async ({ listenPort, dbStub, setWebHandler, stopWeb }) => {
    setWebHandler((req) => { req.socket.destroy(); });
    dbStub.hits.length = 0;
    const dropped = await wsReq(listenPort, { reqPath: '/', headers: { Host: 'one.tapestry.test' } });
    assert.ok(dropped.status === 401 || dropped.status === 502, `drop expected 401/502, got ${JSON.stringify(dropped)}`);
    assert.equal(dbStub.hits.length, 0);

    await stopWeb();
    const down = await wsReq(listenPort, { reqPath: '/', headers: { Host: 'one.tapestry.test' } });
    assert.ok(down.status === 401 || down.status === 502, `down expected 401/502, got ${JSON.stringify(down)}`);
    assert.equal(dbStub.hits.length, 0);
  });
});

test('the edge question carries the caller\'s own headers, unchanged', async () => {
  return withRealCaddy(async ({ listenPort, webHits, setWebHandler }) => {
    setWebHandler((req, res) => { res.writeHead(204); res.end(); });
    webHits.length = 0;
    const r = await wsReq(listenPort, {
      reqPath: '/',
      headers: {
        Host: 'one.tapestry.test',
        Cookie: 'bs_session=edge-cookie',
        Origin: 'https://one.tapestry.test',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'websocket',
        'Sec-Fetch-Dest': 'empty',
      },
    });
    assert.equal(r.status, 101);
    assert.equal(webHits.length, 1);
    const hit = webHits[0];
    assert.equal(hit.method, 'GET');
    assert.equal(hit.url, '/api/read-access/check');
    assert.ok(hit.headers['x-forwarded-for'], 'missing X-Forwarded-For');
    assert.equal(hit.headers.host, 'one.tapestry.test');
    assert.equal(hit.headers.cookie, 'bs_session=edge-cookie');
    assert.equal(hit.headers.origin, 'https://one.tapestry.test');
    assert.equal(hit.headers['sec-fetch-site'], 'same-origin');
    assert.equal(hit.headers['sec-fetch-mode'], 'websocket');
    assert.equal(hit.headers['sec-fetch-dest'], 'empty');
  });
});

test('any other request goes to the web server, and the edge asks nothing', async () => {
  return withRealCaddy(async ({ listenPort, webHits, dbStub }) => {
    webHits.length = 0;
    dbStub.hits.length = 0;
    const r = await httpReq(listenPort, { reqPath: '/', headers: { Host: 'one.tapestry.test' } });
    assert.equal(r.status, 200);
    assert.equal(r.body, 'web:GET:/');
    assert.equal(webHits.length, 1);
    assert.equal(webHits[0].url, '/');
    assert.equal(dbStub.hits.length, 0);
  });
});

test('two brains behind one edge are each asked their own question', async () => {
  return withRealCaddy(async ({ listenPort, webHits, dbStub, setWebHandler }) => {
    setWebHandler((req, res) => {
      if (req.url === '/api/read-access/check' && req.headers.host === 'one.tapestry.test') {
        res.writeHead(204); res.end(); return;
      }
      res.writeHead(401); res.end('Unauthorized');
    });
    webHits.length = 0;
    dbStub.hits.length = 0;
    const one = await wsReq(listenPort, { reqPath: '/', headers: { Host: 'one.tapestry.test' } });
    const two = await wsReq(listenPort, { reqPath: '/', headers: { Host: 'two.tapestry.test' } });
    assert.equal(one.status, 101);
    assert.equal(two.status, 401);
    assert.equal(webHits.length, 2);
    assert.equal(webHits[0].headers.host, 'one.tapestry.test');
    assert.equal(webHits[1].headers.host, 'two.tapestry.test');
    assert.equal(dbStub.hits.length, 1);
  });
});


async function run() {
  let pass = 0;
  let fail = 0;
  let skipped = 0;
  const skipReasons = new Map();
  for (const t of tests) {
    try {
      const res = await t.fn();
      if (res && res.skipped) {
        console.log(`  - ${t.name} (SKIPPED: ${res.skipped})`);
        skipReasons.set(res.skipped, (skipReasons.get(res.skipped) || 0) + 1);
        skipped++;
      } else {
        console.log(`  ✓ ${t.name}`);
        pass++;
      }
    } catch (err) {
      console.log(`  ✗ ${t.name}`);
      console.log(`      ${err.message}`);
      fail++;
    }
  }
  console.log(`\nread access, the doors: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  if (skipped > 0) {
    const summary = [...skipReasons.entries()].map(([reason, count]) => `${count} ${reason}`).join('; ');
    console.log(`skipped cases: ${skipped} skipped (${summary})`);
  }
  return { pass, fail, skipped };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0), (err) => { console.error(err); process.exit(1); });
}

module.exports = { run };
