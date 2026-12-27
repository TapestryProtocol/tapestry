'use strict';
/**
 * Guards the web server's read-access doors (docker/nginx.conf), the inner class-thread caller, and (when added)
 * the edge's root WebSocket door (deploy/edge/Caddyfile).
 *
 * Text checks and the child-process class-thread check always run.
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
const ROUTE_ACCESS = path.join(ROOT, 'src/middleware/routeAccess.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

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

function detectNginx() {
  const probe = spawnSync('nginx', ['-V'], { encoding: 'utf8' });
  if (probe.error) return { ok: false, reason: 'nginx is not installed on PATH' };
  const info = `${probe.stdout || ''}\n${probe.stderr || ''}`;
  if (!info.includes('http_auth_request_module')) {
    return { ok: false, reason: 'nginx lacks http_auth_request_module' };
  }
  return { ok: true, reason: null };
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

function httpReq(port, { method = 'GET', reqPath = '/', headers = {}, body = null, timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    const req = http.request({ hostname: '127.0.0.1', port, path: reqPath, method, headers, timeout: timeoutMs }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => { req.destroy(new Error('timeout')); });
    req.on('error', (err) => resolve({ error: err.message }));
    if (body !== null) req.write(body);
    req.end();
  });
}

function wsReq(port, { reqPath = '/', headers = {}, timeoutMs = 4000 } = {}) {
  return new Promise((resolve) => {
    const key = crypto.randomBytes(16).toString('base64');
    const timer = setTimeout(() => { req.destroy(); resolve({ error: 'timeout' }); }, timeoutMs);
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
      const done = () => {
        socket.destroy();
        resolve({ status: 101, headers: res.headers, echo: Buffer.concat(chunks).toString('utf8') });
      };
      const t = setTimeout(done, 150);
      socket.on('data', (c) => {
        chunks.push(c);
        if (Buffer.concat(chunks).toString('utf8').includes('echo:hello')) { clearTimeout(t); done(); }
      });
    });
    req.on('response', (res) => {
      clearTimeout(timer);
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', (err) => { clearTimeout(timer); resolve({ error: err.message }); });
    req.end();
  });
}

function acceptKey(clientKey) {
  return crypto.createHash('sha1').update(clientKey + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
}

function createBackendStub() {
  const hits = [];
  let statusCode = 200;
  const server = http.createServer((req, res) => {
    hits.push({ kind: 'http', method: req.method, url: req.url, headers: { ...req.headers } });
    res.writeHead(statusCode, { 'content-type': 'text/plain' });
    res.end(`backend:${req.method}:${req.url}`);
  });
  server.on('upgrade', (req, socket) => {
    hits.push({ kind: 'ws', method: req.method, url: req.url, headers: { ...req.headers } });
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(req.headers['sec-websocket-key'])}\r\n\r\n`,
    );
    socket.on('data', (c) => socket.write(`echo:${c.toString('utf8')}`));
  });
  return {
    hits,
    setStatus(code) { statusCode = code; },
    async start() {
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      return server.address().port;
    },
    async close() {
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

async function withRealNginx(fn) {
  const probe = detectNginx();
  if (!probe.ok) return { skipped: probe.reason };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nginx-doors-'));
  const listenPort = await freePort();
  const appHits = [];
  let appMode = { kind: 'status', status: 204, body: '' };
  const appServer = http.createServer((req, res) => {
    appHits.push({ method: req.method, url: req.url, headers: { ...req.headers } });
    if (appMode.kind === 'hang') return;
    if (appMode.kind === 'drop') { req.socket.destroy(); return; }
    if (appMode.kind === 'redirect') { res.writeHead(302, { location: '/sign-in' }); res.end(); return; }
    res.writeHead(appMode.status, appMode.headers || {});
    res.end(appMode.body || '');
  });
  await new Promise((r) => appServer.listen(0, '127.0.0.1', r));
  const appPort = appServer.address().port;
  const relayStub = createBackendStub();
  const httpDbStub = createBackendStub();
  const boltDbStub = createBackendStub();
  const relayPort = await relayStub.start();
  const httpDbPort = await httpDbStub.start();
  const boltDbPort = await boltDbStub.start();

  const rawConf = fs.readFileSync(NGINX_CONF, 'utf8')
    .replace(/listen\s+80\s*;/, `listen 127.0.0.1:${listenPort};`)
    .replaceAll('127.0.0.1:7778', `127.0.0.1:${appPort}`)
    .replaceAll('127.0.0.1:7780', `127.0.0.1:${relayPort}`)
    .replaceAll('127.0.0.1:7474', `127.0.0.1:${httpDbPort}`)
    .replaceAll('127.0.0.1:7687', `127.0.0.1:${boltDbPort}`)
    .replace(/include\s+\/etc\/nginx\/mime\.types\s*;/, '');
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
  try {
    let up = false;
    for (let i = 0; i < 40; i++) {
      const conn = await httpReq(listenPort, { reqPath: '/relay', timeoutMs: 200 });
      if (!conn.error) { up = true; break; }
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(up, 'nginx did not start listening on loopback');
    await fn({
      listenPort,
      appHits,
      relayStub,
      httpDbStub,
      boltDbStub,
      setAppMode(m) { appMode = m; },
      async stopApp() { appServer.closeAllConnections(); await new Promise((r) => appServer.close(r)); },
    });
    return { skipped: null };
  } finally {
    try { process.kill(child.pid, 'SIGTERM'); } catch {}
    await new Promise((r) => {
      const t = setTimeout(r, 1000);
      child.once('exit', () => { clearTimeout(t); r(); });
    });
    appServer.closeAllConnections();
    await new Promise((r) => appServer.close(r)).catch(() => {});
    await relayStub.close();
    await httpDbStub.close();
    await boltDbStub.close();
    fs.rmSync(dir, { recursive: true, force: true });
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

test('the file reads no read-access setting, and every path that goes past the app asks', () => {
  const conf = fs.readFileSync(NGINX_CONF, 'utf8');
  assert.doesNotMatch(conf, /BRAINSTORM_READ_ACCESS/);
  assert.doesNotMatch(stripComments(conf), /\binclude\s+(?!\/etc\/nginx\/mime\.types\b)/);

  const locations = parseLocations(stripComments(conf));
  const nonApp = locations.filter((l) => /proxy_pass\s+/.test(l.body) && !/proxy_pass\s+http:\/\/127\.0\.0\.1:7778\b/.test(l.body));
  assert.ok(nonApp.length >= 4, `expected at least 4 non-app proxy locations, found ${nonApp.length}`);
  for (const loc of nonApp) {
    assert.match(loc.body, /\bauth_request\s+\/_read_access_check\s*;/, `${loc.target} must call auth_request /_read_access_check`);
    assert.match(loc.body, /\berror_page\s+401\s+403\s+500\s*=\s*@read_access_denied\s*;/, `${loc.target} must map 401/403/500 to @read_access_denied`);
    assert.doesNotMatch(loc.body, /\bproxy_intercept_errors\s+on\s*;/, `${loc.target} must not intercept upstream errors`);
  }
  const denied = locations.find((l) => l.target === '@read_access_denied');
  assert.ok(denied, 'missing location @read_access_denied');
  assert.match(denied.body, /\breturn\s+401\s*;/, '@read_access_denied must return 401');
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

test('the app in the same tree has the check route', () => {
  const src = fs.readFileSync(ROUTE_ACCESS, 'utf8');
  assert.ok(src.includes("'GET /api/read-access/check'"), "src/middleware/routeAccess.js is missing 'GET /api/read-access/check'");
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
    const out = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['-e', childSrc], {
        cwd: ROOT,
        env: { ...process.env, TAPESTRY_API_BASE: apiBase },
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (d) => { stdout += d; });
      child.stderr.on('data', (d) => { stderr += d; });
      child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(`exit ${code}: ${stderr}`))));
    });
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
  return withRealNginx(async ({ listenPort, appHits, setAppMode }) => {
    setAppMode({ kind: 'status', status: 204 });
    for (const p of ['/relay', '/relay/status', '/neo4j/', '/browser/', '/bolt']) {
      appHits.length = 0;
      const r = await httpReq(listenPort, { reqPath: p });
      assert.equal(r.status, 200, `${p}: ${r.status}`);
      assert.equal(appHits.length, 1, `${p} must ask check route once`);
    }
    for (const p of ['/relay', '/bolt']) {
      appHits.length = 0;
      const r = await wsReq(listenPort, { reqPath: p });
      assert.equal(r.status, 101, `ws ${p}: ${r.status}`);
      assert.equal(appHits.length, 1, `ws ${p} must ask check route once`);
    }
  });
});

test('a refused caller gets 401, and the stand-in behind the door records no request', async () => {
  return withRealNginx(async ({ listenPort, relayStub, httpDbStub, boltDbStub, setAppMode }) => {
    for (const mode of [
      { kind: 'status', status: 401, body: '{"code":"sign-in-required"}' },
      { kind: 'status', status: 403, body: 'forbidden' },
      { kind: 'status', status: 404, body: 'missing' },
      { kind: 'redirect' },
      { kind: 'drop' },
    ]) {
      setAppMode(mode);
      relayStub.hits.length = 0;
      httpDbStub.hits.length = 0;
      boltDbStub.hits.length = 0;
      for (const p of ['/relay', '/relay/status', '/neo4j/', '/browser/', '/bolt']) {
        const r = await httpReq(listenPort, { reqPath: p });
        assert.equal(r.status, 401, `${JSON.stringify(mode)} ${p}: got ${r.status}`);
      }
      for (const p of ['/relay', '/bolt']) {
        const r = await wsReq(listenPort, { reqPath: p });
        assert.equal(r.status, 401, `${JSON.stringify(mode)} ws ${p}: got ${r.status}`);
      }
      assert.equal(relayStub.hits.length, 0);
      assert.equal(httpDbStub.hits.length, 0);
      assert.equal(boltDbStub.hits.length, 0);
    }
  });
});

test('the door stays shut when the app is down, slow, or answers 500', async () => {
  return withRealNginx(async ({ listenPort, relayStub, httpDbStub, boltDbStub, setAppMode, stopApp }) => {
    setAppMode({ kind: 'status', status: 500, body: 'boom' });
    assert.equal((await httpReq(listenPort, { reqPath: '/relay' })).status, 401);
    assert.equal((await wsReq(listenPort, { reqPath: '/bolt' })).status, 401);

    await stopApp();
    assert.equal((await httpReq(listenPort, { reqPath: '/neo4j/' })).status, 401);
    assert.equal((await wsReq(listenPort, { reqPath: '/relay' })).status, 401);
    assert.equal(relayStub.hits.length, 0);
    assert.equal(httpDbStub.hits.length, 0);
    assert.equal(boltDbStub.hits.length, 0);
  });
});

test('the question carries the caller\'s own headers, unchanged', async () => {
  return withRealNginx(async ({ listenPort, appHits, setAppMode }) => {
    setAppMode({ kind: 'status', status: 204 });
    appHits.length = 0;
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
    assert.ok(h['x-forwarded-for']);
    assert.equal(h.host, 'one.tapestry.test');
    assert.equal(h.cookie, 'bs_session=abc');
    assert.equal(h.origin, 'https://one.tapestry.test');
    assert.equal(h['sec-fetch-site'], 'same-origin');
    assert.equal(h['sec-fetch-mode'], 'cors');
    assert.equal(h['sec-fetch-dest'], 'empty');

    appHits.length = 0;
    await httpReq(listenPort, { reqPath: '/neo4j/' });
    const h2 = appHits[0].headers;
    for (const k of ['cookie', 'origin', 'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest']) {
      assert.equal(h2[k], undefined, `expected ${k} to stay absent`);
    }
  });
});

test('on a public brain each door answers, and an error from behind it is unchanged', async () => {
  return withRealNginx(async ({ listenPort, relayStub, setAppMode }) => {
    setAppMode({ kind: 'status', status: 204 });
    const ws = await wsReq(listenPort, { reqPath: '/relay?foo=bar' });
    assert.equal(ws.status, 101);
    assert.ok(ws.echo.includes('echo:hello'));
    relayStub.setStatus(500);
    const err = await httpReq(listenPort, { reqPath: '/relay?foo=bar' });
    assert.equal(err.status, 500);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  let skipped = 0;
  for (const t of tests) {
    try {
      const res = await t.fn();
      if (res && res.skipped) {
        console.log(`  - ${t.name} (SKIPPED: ${res.skipped})`);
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
  return { pass, fail, skipped };
}

module.exports = { run };
