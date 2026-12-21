'use strict';
/**
 * The instance drains a refused upload body up to a bound before closing (Story graph-operations-first-slice #131,
 * ADR graph-operations-first-slice/0131) — auto-discovered under test/operations/.
 *
 * Stack-free. Mounts src/operations/http.js's registerOperationRoutes on local Express servers over a fixture catalog
 * and tests both clients/cli/src/files.js's sendFile and raw TCP (net.connect) senders.
 *
 *   RD1  250 consecutive 12 MiB mid-upload refusals deliver 422 JSON every time without exceeding the 8 MiB drain bound
 *   RD2  every refusal and early-answer path in http.js drains unread bodies and delivers its JSON answer
 *        (gate 401/403, file 415, declared 413 + declaredOnly, JSON POST 415, 400 missing-input,
 *         chunked limitStream 413, 500 before/during read, catch 500 on unserializable result)
 *   RD3  a sender that never stops writing is cut off at the byte bound (8 MiB)
 *   RD4  a sender that stalls without finishing or closing is cut off at the time bound (2 s) after receiving 422
 *   RD5  a non-interleaving sender writing all 4 MiB before reading receives the 422 refusal every time (25x)
 *   RD6  exported defaults (8 MiB, 2 s), custom byte bound cut-off, and shared helper structure in http.js
 */

const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const { Readable } = require('stream');
const express = require('express');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: instance drains refused upload body before closing');

const HTTP_MOD_PATH = path.join(ROOT, 'src/operations/http.js');
const REFUSAL_PATH = path.join(ROOT, 'src/operations/refusal.js');
const { sendFile } = require(path.join(ROOT, 'clients/cli/src/files.js'));

const EXPECTED_DRAIN_BYTES = 8 * 1024 * 1024;
const EXPECTED_DRAIN_MS = 2000;
const FOUR_MB = Buffer.alloc(4 * 1024 * 1024, 0x5a);
const TWELVE_MB_LENGTH = 12 * 1024 * 1024;
const SIXTY_FOUR_KB = Buffer.alloc(64 * 1024, 0x41);

const servers = [];

function bufferStream(buf, chunkSize = 65536) {
  let off = 0;
  return new Readable({
    read() {
      if (off >= buf.length) { this.push(null); return; }
      const end = Math.min(off + chunkSize, buf.length);
      this.push(buf.subarray(off, end));
      off = end;
    },
  });
}

function repeatedStream(chunk, totalBytes) {
  let sent = 0;
  return new Readable({
    read() {
      if (sent >= totalBytes) { this.push(null); return; }
      const n = Math.min(chunk.length, totalBytes - sent);
      this.push(n === chunk.length ? chunk : chunk.subarray(0, n));
      sent += n;
    },
  });
}

const BASE = {
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'Refused upload drain fixture operation',
  description: 'Fixture operation for test/operations/refused-upload-drain.test.js.',
  inputs: {},
  result: { description: 'Anything', schema: { type: 'object' } },
  refusals: [],
};

function declSource(fields, { run: runFn = 'async run() { return { ok: true }; }', head = '' } = {}) {
  const body = Object.entries(fields).map(([k, v]) => `  ${show(k)}: ${show(v)},`).join(NL);
  return `'use strict';${NL}${head}${NL}module.exports = {${NL}${body}${NL}  ${runFn}${NL}};${NL}`;
}

function makeFixtureCatalog() {
  const dir = tmp('rd-catalog-');
  const files = {
    'graph/mid-refuse.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'mid-refuse',
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 2 * 1024 * 1024 * 1024 } },
      refusals: [{ code: 'not-a-backup', status: 422, when: 'Refused after first chunk' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL_PATH)});`,
      run: `async run(inputs, context) {
        for await (const chunk of context.body) {
          if (chunk.length > 0) throw refusal('not-a-backup', 'Rejected mid-stream after inspecting header.');
        }
        return { ok: true };
      }`,
    }),
    'graph/owner-upload.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'owner-upload',
      access: 'owner-only',
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 2 * 1024 * 1024 * 1024 } },
    }, {
      run: `async run(inputs, context) {
        let bytes = 0;
        for await (const c of context.body) bytes += c.length;
        return { bytes };
      }`,
    }),
    'graph/capped-upload.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'capped-upload',
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 1024 } },
    }, {
      run: `async run(inputs, context) {
        let bytes = 0;
        for await (const c of context.body) bytes += c.length;
        return { bytes };
      }`,
    }),
    'graph/need-input-upload.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'need-input-upload',
      inputs: { label: { schema: { type: 'string' }, required: true, description: 'Required label' } },
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 2 * 1024 * 1024 * 1024 } },
    }, {
      run: `async run(inputs, context) {
        let bytes = 0;
        for await (const c of context.body) bytes += c.length;
        return { label: inputs.label, bytes };
      }`,
    }),
    'graph/throw-unread.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'throw-unread',
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 1024 } },
    }, {
      run: `async run() { throw new Error('failed before reading body'); }`,
    }),
    'graph/throw-mid.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'throw-mid',
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 2 * 1024 * 1024 * 1024 } },
    }, {
      run: `async run(inputs, context) {
        for await (const c of context.body) {
          if (c.length > 0) throw new Error('failed mid-stream');
        }
        return { ok: true };
      }`,
    }),
    'graph/bad-json-result.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'bad-json-result',
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 2 * 1024 * 1024 * 1024 } },
    }, {
      run: `async run() { return { unserializable: BigInt(42) }; }`,
    }),
    'graph/json-write.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'json-write',
    }, {
      run: `async run() { return { ok: true }; }`,
    }),
    'graph/ping.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'ping',
      kind: 'read',
    }, {
      run: `async run() { return { pong: true }; }`,
    }),
  };
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text);
  }
  return dir;
}

/**
 * Start a local Express server mounting registerOperationRoutes directly (no authMiddleware in front, so http.js's
 * own gate runs on every caller mode selected by X-Test-Caller: local | admin | visitor).
 */
async function startAppServer(catalogDir, routeOpts = {}) {
  const { registerOperationRoutes } = require(HTTP_MOD_PATH);
  const app = express();
  app.use(express.json({ limit: '1mb', strict: false }));
  app.use((req, res, next) => {
    const role = req.headers['x-test-caller'] || 'local';
    if (role === 'local') {
      req.localTrusted = true;
    } else if (role === 'admin') {
      req.session = { authenticated: true, pubkey: 'aa'.repeat(32) };
    } else if (role === 'visitor') {
      req.session = {};
    }
    next();
  });

  const socketReads = [];
  const server = http.createServer(app);
  server.on('connection', (sock) => {
    sock.once('close', () => socketReads.push(sock.bytesRead));
  });
  registerOperationRoutes(app, { dir: catalogDir, ...routeOpts });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  const port = server.address().port;
  return {
    server,
    port,
    origin: `http://127.0.0.1:${port}`,
    socketReads,
    activeConnections: () => new Promise((resolve, reject) => server.getConnections((err, n) => (err ? reject(err) : resolve(n)))),
  };
}

let CATALOG_DIR = null;
let APP = null;
let PREV_ENV = null;

async function ready() {
  if (APP) return;
  const confDir = tmp('rd-conf-');
  const confPath = path.join(confDir, 'brainstorm.conf');
  const settingsPath = path.join(confDir, 'settings.json');
  fs.writeFileSync(confPath, `export BRAINSTORM_OWNER_PUBKEY="${'bb'.repeat(32)}"${NL}`);
  fs.writeFileSync(settingsPath, JSON.stringify({ adminPubkeys: ['aa'.repeat(32)] }));
  PREV_ENV = {
    BRAINSTORM_CONF_PATH: process.env.BRAINSTORM_CONF_PATH,
    TAPESTRY_SETTINGS_PATH: process.env.TAPESTRY_SETTINGS_PATH,
  };
  process.env.BRAINSTORM_CONF_PATH = confPath;
  process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
  // Stub installedFirmware.ensure so fixture graph ops never try to open Neo4j.
  const reader = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  reader.ensure = async () => {};
  CATALOG_DIR = makeFixtureCatalog();
  APP = await startAppServer(CATALOG_DIR);
}

// ── RD1: 250 consecutive refused uploads ──────────────────────────────────────────────────────────────────────────

test('RD1: 250 consecutive 12 MiB mid-upload refusals deliver 422 JSON every time without exceeding the 8 MiB drain bound', async () => {
  await ready();
  const httpMod = require(HTTP_MOD_PATH);
  const runs = 250;
  let got422 = 0;
  const failures = [];
  const readsBefore = APP.socketReads.length;

  for (let i = 0; i < runs; i++) {
    try {
      const r = await sendFile(APP.origin, 'POST', '/api/tapestry/graph/mid-refuse', {
        open: () => repeatedStream(SIXTY_FOUR_KB, TWELVE_MB_LENGTH),
        contentType: 'application/octet-stream',
        contentLength: TWELVE_MB_LENGTH,
        timeout: 10000,
        version: '0.0.0',
      });
      if (r.status === 422 && r.json && r.json.code === 'not-a-backup') got422++;
      else failures.push(`#${i}: unexpected ${r.status} ${show(r.json)}`);
    } catch (e) {
      failures.push(`#${i}: ${(e && e.message) || e}`);
    }
  }
  assert(got422 === runs, `expected ${runs}/${runs} 422 refusals, got ${got422}/${runs}; first failures: ${show(failures.slice(0, 3))}`);

  // Let server sockets finish closing and verify every connection stayed within the 8 MiB bound.
  // Because each upload declares 12 MiB (> 8 MiB), reading the full body would fail this check.
  await new Promise((r) => setTimeout(r, 50));
  const reads = APP.socketReads.slice(readsBefore);
  assert(reads.length === runs, `expected ${runs} closed sockets recorded, got ${reads.length}`);
  const maxRead = reads.reduce((m, n) => (n > m ? n : m), 0);
  const bound = httpMod.REFUSED_BODY_DRAIN_BYTES || EXPECTED_DRAIN_BYTES;
  assert(maxRead > 0 && maxRead <= bound, `max socket bytesRead (${maxRead}) must be > 0 and <= drain bound (${bound})`);
});

// ── RD2: every refusal and early-answer path in http.js ───────────────────────────────────────────────────────────

test('RD2: every refusal and early-answer path in http.js drains unread bodies and delivers its JSON answer', async () => {
  await ready();
  const cases = [
    {
      name: 'gate 401 sign-in-required',
      route: '/api/tapestry/graph/owner-upload',
      contentType: 'application/octet-stream',
      caller: 'visitor',
      wantStatus: 401,
      wantCode: 'sign-in-required',
    },
    {
      name: 'gate 403 not-allowed',
      route: '/api/tapestry/graph/owner-upload',
      contentType: 'application/octet-stream',
      caller: 'admin',
      wantStatus: 403,
      wantCode: 'not-allowed',
    },
    {
      name: 'file-body 415 wrong-content-type',
      route: '/api/tapestry/graph/mid-refuse',
      contentType: 'text/plain',
      caller: 'local',
      wantStatus: 415,
      wantCode: 'wrong-content-type',
    },
    {
      name: 'file-body declared 413 too-large',
      route: '/api/tapestry/graph/capped-upload',
      contentType: 'application/octet-stream',
      caller: 'local',
      wantStatus: 413,
      wantCode: 'too-large',
    },
    {
      name: 'non-file-body POST 415 wrong-content-type',
      route: '/api/tapestry/graph/json-write',
      contentType: 'text/plain',
      caller: 'local',
      wantStatus: 415,
      wantCode: 'wrong-content-type',
    },
    {
      name: 'file-body 400 missing-input',
      route: '/api/tapestry/graph/need-input-upload',
      contentType: 'application/octet-stream',
      caller: 'local',
      wantStatus: 400,
      wantCode: 'missing-input',
    },
    {
      name: 'file-body chunked limitStream 413 too-large',
      route: '/api/tapestry/graph/capped-upload',
      contentType: 'application/octet-stream',
      caller: 'local',
      chunked: true,
      wantStatus: 413,
      wantCode: 'too-large',
    },
    {
      name: 'file-body 500 thrown before reading body (over maxBytes)',
      route: '/api/tapestry/graph/throw-unread',
      contentType: 'application/octet-stream',
      caller: 'local',
      chunked: true,
      wantStatus: 500,
      wantCode: 'failed',
    },
    {
      name: 'file-body 500 thrown mid-stream',
      route: '/api/tapestry/graph/throw-mid',
      contentType: 'application/octet-stream',
      caller: 'local',
      wantStatus: 500,
      wantCode: 'failed',
    },
    {
      name: 'file-body catch 500 on unserializable result',
      route: '/api/tapestry/graph/bad-json-result',
      contentType: 'application/octet-stream',
      caller: 'local',
      wantStatus: 500,
      wantCode: 'failed',
    },
  ];

  // Use raw http.request piping FOUR_MB with X-Test-Caller header for each case, 10x each.
  const sendCase = (c) => new Promise((resolve, reject) => {
    const headers = { 'Content-Type': c.contentType, 'X-Test-Caller': c.caller };
    if (c.chunked) headers['Transfer-Encoding'] = 'chunked';
    else headers['Content-Length'] = String(FOUR_MB.length);
    let gotResponse = false;
    let settled = false;
    let reqErr = null;
    const done = (err, val) => { if (!settled) { settled = true; if (err) reject(err); else resolve(val); } };
    const src = bufferStream(FOUR_MB);
    const req = http.request({ host: '127.0.0.1', port: APP.port, method: 'POST', path: c.route, headers, agent: false }, (res) => {
      gotResponse = true;
      src.destroy();
      let text = '';
      res.on('data', (d) => { text += d; });
      res.on('end', () => {
        let body = null;
        try { body = JSON.parse(text); } catch { /* reported below */ }
        done(null, { status: res.statusCode, body, connection: res.headers.connection });
      });
      res.on('error', (e) => done(e));
    });
    req.on('error', (e) => { reqErr = e; src.destroy(); });
    req.on('close', () => { if (!gotResponse) done(reqErr || new Error('closed before response')); });
    src.on('error', () => {});
    src.pipe(req);
  });

  for (const c of cases) {
    for (let i = 0; i < 10; i++) {
      const r = await sendCase(c);
      assert(r.status === c.wantStatus && r.body && r.body.code === c.wantCode,
        `${c.name} (#${i}): expected ${c.wantStatus} ${c.wantCode}; got ${r.status} ${show(r.body)}`);
    }
  }

  // declaredOnly 413: headers declare 20 GiB, 0 bytes sent — must answer immediately, NOT wait for 2 s drain timeout.
  const t0 = Date.now();
  const decl = await new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: APP.port, method: 'POST', path: '/api/tapestry/graph/capped-upload',
      headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(20 * 1024 ** 3), 'X-Test-Caller': 'local' },
      agent: false,
    }, (res) => {
      let text = '';
      res.on('data', (d) => { text += d; });
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(text), ms: Date.now() - t0 }));
    });
    req.on('error', reject);
    req.end();
  });
  assert(decl.status === 413 && decl.body.code === 'too-large' && decl.ms < 500,
    `declaredOnly 413 must answer promptly (< 500 ms); got ${show(decl)}`);

  // Server still healthy after all refusal and 500 paths (including unread over-cap limitStream).
  const ping = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: APP.port, path: '/api/tapestry/graph/ping', agent: false }, (res) => {
      let text = '';
      res.on('data', (d) => { text += d; });
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(text) }));
    }).on('error', reject);
  });
  assert(ping.status === 200 && ping.body && ping.body.data && ping.body.data.pong === true, `server healthy after all paths; got ${show(ping)}`);
});

// ── RD3: runaway sender cut off at byte bound ─────────────────────────────────────────────────────────────────────

test('RD3: a sender that never stops writing is cut off at the byte bound (8 MiB)', async () => {
  await ready();
  const httpMod = require(HTTP_MOD_PATH);
  assert(typeof httpMod.drainRequestBody === 'function', 'http.js must export drainRequestBody');
  const readsBefore = APP.socketReads.length;
  const t0 = Date.now();

  const res = await new Promise((resolve) => {
    let written = 0;
    let settled = false;
    const finish = (how) => {
      if (settled) return;
      settled = true;
      resolve({ written, how, ms: Date.now() - t0 });
    };
    const sock = net.connect(APP.port, '127.0.0.1', () => {
      // Never read the response, never stop writing.
      sock.pause();
      sock.write([
        'POST /api/tapestry/graph/mid-refuse HTTP/1.1',
        'Host: 127.0.0.1',
        'Content-Type: application/octet-stream',
        'Content-Length: 1073741824',
        'X-Test-Caller: local',
        '',
        '',
      ].join('\r\n'));
      const pump = () => {
        while (!settled && !sock.destroyed) {
          written += SIXTY_FOUR_KB.length;
          if (!sock.write(SIXTY_FOUR_KB)) {
            sock.once('drain', pump);
            return;
          }
          // Safety guard so a broken server cannot hang the test forever.
          if (written > 64 * 1024 * 1024) {
            sock.destroy();
            finish('safety-cap');
            return;
          }
        }
      };
      pump();
    });
    sock.on('error', (e) => finish(e.code || e.message));
    sock.on('close', () => finish('close'));
  });

  await new Promise((r) => setTimeout(r, 50));
  const serverRead = APP.socketReads.slice(readsBefore)[0] || 0;
  assert(res.how !== 'safety-cap', `server must cut off an infinite sender before 64 MiB; got ${show(res)}`);
  assert(res.ms < 3000, `runaway sender must be cut off promptly; took ${res.ms} ms (${show(res)})`);
  assert(serverRead > 0 && serverRead <= EXPECTED_DRAIN_BYTES + 2 * 1024 * 1024,
    `server bytesRead must stay bounded near 8 MiB; got ${serverRead} (${show(res)})`);

  // Direct unit check on drainRequestBody byte limit
  const fakeReq = new Readable({ read() {} });
  fakeReq.complete = false;
  fakeReq.socket = { destroyed: false, readableEnded: false, on() {}, removeListener() {} };
  const p = httpMod.drainRequestBody(fakeReq, { maxBytes: 1000, maxMs: 5000 });
  fakeReq.push(Buffer.alloc(600, 0x61));
  fakeReq.push(Buffer.alloc(600, 0x62));
  const out = await p;
  assert(out.exceeded === true && out.reason === 'byte-limit' && out.drained === 1200,
    `drainRequestBody must stop at byte-limit; got ${show(out)}`);
});

// ── RD4: stalled sender cut off at time bound ─────────────────────────────────────────────────────────────────────

test('RD4: a sender that stalls without finishing or closing is cut off at the time bound (2 s) after receiving 422', async () => {
  await ready();
  const t0 = Date.now();
  let firstResponseMs = null;
  let received = '';

  const closed = await new Promise((resolve) => {
    let settled = false;
    const finish = (how) => {
      if (settled) return;
      settled = true;
      resolve({ how, ms: Date.now() - t0 });
    };
    const sock = net.connect(APP.port, '127.0.0.1', () => {
      sock.write([
        'POST /api/tapestry/graph/mid-refuse HTTP/1.1',
        'Host: 127.0.0.1',
        'Content-Type: application/octet-stream',
        'Content-Length: 104857600',
        'X-Test-Caller: local',
        '',
        '',
      ].join('\r\n'));
      // Send one chunk to trigger mid-stream refusal, then stall forever without ending or closing.
      sock.write(Buffer.alloc(1024, 0x42));
    });
    sock.on('data', (d) => {
      received += d.toString('utf8');
      if (firstResponseMs === null && received.includes('"not-a-backup"')) firstResponseMs = Date.now() - t0;
    });
    sock.on('error', (e) => finish(e.code || e.message));
    sock.on('close', () => finish('close'));
    const guard = setTimeout(() => { sock.destroy(); finish('guard-timeout'); }, 6000);
    guard.unref();
    sock.once('close', () => clearTimeout(guard));
  });

  assert(firstResponseMs !== null && firstResponseMs < 500,
    `stalled sender must still receive the 422 response promptly (< 500 ms); got firstResponseMs=${firstResponseMs}, received=${show(received.slice(0, 300))}`);
  assert(closed.how !== 'guard-timeout' && closed.ms >= 1500 && closed.ms < 4500,
    `stalled sender must be cut off at the 2 s time bound (1.5-4.5 s); got ${show(closed)}`);
  await new Promise((r) => setTimeout(r, 30));
  const open = await APP.activeConnections();
  assert(open === 0, `no connection left open after cut-off; active=${open}`);
});

// ── RD5: non-interleaving sender writing all 4 MiB before reading ─────────────────────────────────────────────────

test('RD5: a non-interleaving sender writing all 4 MiB before reading receives the 422 refusal every time (25x)', async () => {
  await ready();
  let ok = 0;
  const failures = [];
  for (let i = 0; i < 25; i++) {
    const r = await new Promise((resolve) => {
      let err = null;
      const sock = net.connect(APP.port, '127.0.0.1', () => {
        sock.pause();
        sock.write([
          'POST /api/tapestry/graph/mid-refuse HTTP/1.1',
          'Host: 127.0.0.1',
          'Content-Type: application/octet-stream',
          `Content-Length: ${FOUR_MB.length}`,
          'X-Test-Caller: local',
          '',
          '',
        ].join('\r\n'));
        sock.write(FOUR_MB, () => {
          let data = '';
          sock.on('data', (d) => { data += d.toString('utf8'); });
          sock.on('close', () => resolve({ data, err }));
          sock.resume();
        });
      });
      sock.on('error', (e) => { err = e.code || e.message; });
    });
    if (/HTTP\/1\.1 422\b/.test(r.data) && r.data.includes('"not-a-backup"')) ok++;
    else failures.push(`#${i}: err=${r.err}, data=${show(r.data.slice(0, 120))}`);
  }
  assert(ok === 25, `expected 25/25 422 refusals for synchronous 4 MiB sender, got ${ok}/25; ${show(failures.slice(0, 3))}`);
});

// ── RD6: exported bounds, custom byte bound cut-off, and shared helper ────────────────────────────────────────────

test('RD6: exported defaults are 8 MiB and 2 s, custom drainBytes cuts off past the bound, and http.js uses one shared helper', async () => {
  await ready();
  const httpMod = require(HTTP_MOD_PATH);
  assert(httpMod.REFUSED_BODY_DRAIN_BYTES === EXPECTED_DRAIN_BYTES,
    `REFUSED_BODY_DRAIN_BYTES must be ${EXPECTED_DRAIN_BYTES}; got ${show(httpMod.REFUSED_BODY_DRAIN_BYTES)}`);
  assert(httpMod.REFUSED_BODY_DRAIN_MS === EXPECTED_DRAIN_MS,
    `REFUSED_BODY_DRAIN_MS must be ${EXPECTED_DRAIN_MS}; got ${show(httpMod.REFUSED_BODY_DRAIN_MS)}`);
  assert(typeof httpMod.answerJson === 'function' && typeof httpMod.drainRequestBody === 'function',
    'http.js exports answerJson and drainRequestBody');

  // Mount with a tiny 64 KiB byte bound and verify a non-reading 4 MiB sender is cut off well before 4 MiB.
  const tight = await startAppServer(CATALOG_DIR, { drainBytes: 64 * 1024, drainMs: 2000 });
  const cut = await new Promise((resolve) => {
    let written = 0;
    let settled = false;
    const finish = (how) => { if (!settled) { settled = true; resolve({ written, how }); } };
    const sock = net.connect(tight.port, '127.0.0.1', () => {
      sock.pause();
      sock.write([
        'POST /api/tapestry/graph/mid-refuse HTTP/1.1',
        'Host: 127.0.0.1',
        'Content-Type: application/octet-stream',
        `Content-Length: ${FOUR_MB.length}`,
        'X-Test-Caller: local',
        '',
        '',
      ].join('\r\n'));
      const pump = () => {
        while (!settled && !sock.destroyed) {
          written += SIXTY_FOUR_KB.length;
          if (!sock.write(SIXTY_FOUR_KB)) { sock.once('drain', pump); return; }
          if (written >= FOUR_MB.length) { sock.end(); return; }
        }
      };
      pump();
    });
    sock.on('error', (e) => finish(e.code || e.message));
    sock.on('close', () => finish('close'));
  });
  await new Promise((r) => setTimeout(r, 50));
  const serverRead = tight.socketReads[0] || 0;
  assert(serverRead > 0 && serverRead < 2 * 1024 * 1024,
    `tight 64 KiB bound must cut off 4 MiB sender well before 4 MiB; serverRead=${serverRead}, cut=${show(cut)}`);

  // Verify operationHandler in src/operations/http.js routes early refusals through answerJson, not direct res.status(...).json.
  const src = S.stripComments(fs.readFileSync(HTTP_MOD_PATH, 'utf8'));
  const opHandlerIdx = src.indexOf('function operationHandler');
  const listHandlerIdx = src.indexOf('function listHandler');
  assert(opHandlerIdx > 0 && listHandlerIdx > opHandlerIdx, 'found operationHandler in src/operations/http.js');
  const opBody = src.slice(opHandlerIdx, listHandlerIdx);
  const helperCalls = (opBody.match(/\banswerJson\(/g) || []).length;
  assert(helperCalls >= 6, `operationHandler must share answerJson across all refusal/answer paths; found ${helperCalls}`);
});

async function runAll() {
  try {
    return await run();
  } finally {
    for (const s of servers) { try { s.close(); } catch { /* gone */ } }
    if (PREV_ENV) {
      for (const [k, v] of Object.entries(PREV_ENV)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
