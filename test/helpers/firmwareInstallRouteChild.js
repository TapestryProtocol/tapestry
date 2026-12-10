'use strict';
/**
 * The child process of test/operations/firmware-install-refuses-without-local-trust.test.js (graph-operations-first-slice
 * #73): it loads registerNormalizeRoutes for real, with stand-ins, and calls the handler it registers for
 * POST /api/firmware/install once per case. A child of its own, so the stand-ins it puts in require.cache never reach
 * another suite.
 *
 * stdin: { cases: [{ trust, body?, noBody?, headers?, markEnv? }] }
 *   trust    the value of TAPESTRY_LOCAL_TRUST for the call; null deletes it
 *   noBody   the request has no `body` at all
 *   markEnv  for the call alone, every other variable of the environment holds a marker value
 * stdout: one line `@@RESULT@@<json>` with { registered, isRouteExport, results }, where each result is
 *   { status, json, writes, returnedMarker, installCalls, sameArgs, bridgeCalls, appHandleCalls, threw }.
 *
 * The stand-ins: src/firmware/install.js (records each call of handleFirmwareInstall and createInternalBridge, and
 * returns a marker; the real file never runs), and those test/helpers/saveSchemaChild.js uses for the driver, the
 * assistant's keys and the store. Nothing is launched and nothing leaves the process.
 */

const path = require('path');
const Module = require('module');
const childProcess = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const TRUST = 'TAPESTRY_LOCAL_TRUST';
const MARKER = Object.freeze({ marker: 'the stand-in install handler' });

const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const resolve0 = Module._resolveFilename;
Module._resolveFilename = function resolveInCheckout(request, ...rest) {
  if (typeof request === 'string' && request.startsWith(PREFIX)) request = path.join(ROOT, request.slice(PREFIX.length));
  return resolve0.call(this, request, ...rest);
};

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

async function main() {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  const scenario = JSON.parse(input);

  // Console output from the code under test goes nowhere, so stdout carries only the result line.
  for (const level of ['log', 'warn', 'error', 'info']) console[level] = () => {};

  const record = { install: [], bridge: [] };
  stubModule(require.resolve(path.join(ROOT, 'src/firmware/install')), {
    handleFirmwareInstall: (...args) => { record.install.push(args); return MARKER; },
    createInternalBridge: (...args) => { record.bridge.push(args); return {}; },
    install: async () => { throw new Error('the stand-in install.js runs no install'); },
    pass1_bootstrap: async () => { throw new Error('the stand-in install.js runs no pass'); },
    pass2_enrich: async () => { throw new Error('the stand-in install.js runs no pass'); },
    pass_communityReferences: async () => { throw new Error('the stand-in install.js runs no pass'); },
  });
  const noGraph = async () => { throw new Error('the stand-in driver has no graph (test/helpers/firmwareInstallRouteChild.js)'); };
  stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
    runCypher: noGraph, streamCypher: noGraph, writeCypher: noGraph, explainCypher: noGraph,
    getDriver: () => { throw new Error('the stand-in driver has no driver'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  });
  stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
    getOwnerAssistantKeys: async () => ({ privkey: '11'.repeat(32), pubkey: 'dd'.repeat(32) }),
    getOwnerAssistantPubkey: () => 'dd'.repeat(32),
  });
  const cache = new Map();
  stubModule(require.resolve(path.join(ROOT, 'src/lib/tapestry-store')), {
    get: (key) => cache.get(key) || null,
    put: async (key, data) => { const e = { updatedAt: 1700000000, data }; cache.set(key, e); return e; },
    remove: async (key) => { cache.delete(key); },
    stats: () => ({ entries: cache.size }),
    listKeys: () => [...cache.keys()],
    close: async () => {},
    getDb: () => null,
  });
  const refused = (what) => () => { throw Object.assign(new Error(`${what} is refused by the test`), { code: 'EPERM' }); };
  for (const name of ['exec', 'spawn', 'spawnSync', 'execFile', 'execFileSync', 'execSync', 'fork']) childProcess[name] = refused(`child_process.${name}`);
  globalThis.fetch = async (url) => { throw new Error(`a network call to ${url} is refused by the test`); };

  const registered = [];
  const app = {
    get: () => {},
    post: (p, h) => { if (p === '/api/firmware/install') registered.push(h); },
    put: () => {}, delete: () => {}, patch: () => {}, use: () => {},
  };
  const { registerNormalizeRoutes } = require(path.join(ROOT, 'src/api/normalize'));
  await registerNormalizeRoutes(app);

  const routeFile = path.join(ROOT, 'src/api/firmware/installRoute.js');
  let routeExport = null;
  try { routeExport = require(routeFile).firmwareInstallRoute; } catch { /* not there yet: isRouteExport is false */ }
  const handler = registered[0];

  const results = [];
  for (const c of scenario.cases || []) {
    record.install.length = 0;
    record.bridge.length = 0;
    const writes = [];
    let appHandleCalls = 0;
    const res = {
      statusCode: null, body: null,
      status(code) { this.statusCode = code; return this; },
      json(o) { this.body = o; return this; },
      send(x) { writes.push(['send', x]); return this; },
      end(x) { writes.push(['end', x]); return this; },
      write(x) { writes.push(['write', x]); return true; },
      set(...a) { writes.push(['set', a]); return this; },
      setHeader(...a) { writes.push(['setHeader', a]); return this; },
      type(x) { writes.push(['type', x]); return this; },
    };
    const req = {
      method: 'POST', path: '/api/firmware/install', url: '/api/firmware/install', params: {}, query: {},
      headers: { ...(c.headers || {}) },
      app: { handle: () => { appHandleCalls++; } },
    };
    if (!c.noBody) req.body = c.body === undefined ? {} : c.body;

    const saved = { ...process.env };
    if (c.markEnv) for (const k of Object.keys(process.env)) process.env[k] = `MARKER-ENV-${k}`;
    if (c.trust === null) delete process.env[TRUST]; else process.env[TRUST] = c.trust;
    let returned;
    let threw = null;
    try { returned = await handler(req, res); } catch (err) { threw = String(err && err.message); }
    for (const k of Object.keys(process.env)) delete process.env[k];
    Object.assign(process.env, saved);

    const calls = record.install.map((args) => args);
    results.push({
      status: res.statusCode,
      json: res.body,
      writes: writes.concat(res.statusCode !== null ? [['status', res.statusCode]] : [], res.body !== null ? [['json', res.body]] : []),
      returnedMarker: returned === MARKER,
      installCalls: calls.length,
      sameArgs: calls.length === 1 && calls[0].length === 2 && calls[0][0] === req && calls[0][1] === res,
      bridgeCalls: record.bridge.length,
      appHandleCalls,
      threw,
    });
  }

  process.stdout.write(`\n@@RESULT@@${JSON.stringify({
    registered: registered.length,
    isRouteExport: typeof routeExport === 'function' && handler === routeExport,
    results,
  })}\n`);
}

main().catch((err) => {
  process.stdout.write(`\n@@RESULT@@${JSON.stringify({ error: String((err && err.stack) || err) })}\n`);
  process.exitCode = 1;
});
