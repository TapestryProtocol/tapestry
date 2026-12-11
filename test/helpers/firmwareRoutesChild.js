'use strict';
/**
 * The child process of test/operations/firmware-routes-read-graph.test.js (story graph-operations-first-slice #96): it
 * loads src/api/firmware/index.js for real, with src/lib/neo4j-driver's runCypher answered by the cypher engine over a
 * state file (test/helpers/cypherGraphFake.js), registers the routes on a stand-in app that records each GET handler by
 * its path and each POST handler by 'POST <path>', and calls the handlers. A child of its own, so the stand-in driver in
 * require.cache never reaches another suite, and the installed-firmware reader's snapshot starts empty.
 * src/firmware/install.js, which reads the firmware's files when it loads, is a stand-in unless the spec asks for the
 * real one (realInstall).
 *
 * argv[2]: a spec file, JSON { stateFile, calls: [{ route, params }], failReads, carriedFn, realInstall, lmdb }
 *   route        manifest | versions | install-status | ready | concept | install (POST /api/firmware/install)
 *   params       req.params for the call (concept takes { slug })
 *   failReads    every runCypher call throws new Error('bolt://localhost secret detail')
 *   carriedFn    { activeDir, versionsDir }: also call src/api/firmware/carried.js's carried() with these, and with none
 *   realInstall  leave src/firmware/install.js as it is, so registering the routes may load it for real
 *   lmdb         [[key, value]]: put into the store (TAPESTRY_LMDB_PATH, under the test's folder) before the calls
 * The environment comes from the test: TAPESTRY_FIRMWARE_DIR, TA_PUBKEY (absent with no assistant key), and the on-boot
 * variables the ready handler reads when it is registered.
 * stdout: one line `RESULT:<json>`: { results: [{ status, body }], registered, carried?, error? }. status is 200 when the
 * handler set none; registered lists the paths registered, POSTs as 'POST <path>'.
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.resolve(__dirname, '../..');
const PATHS = Object.freeze({
  manifest: '/api/firmware/manifest',
  versions: '/api/firmware/versions',
  'install-status': '/api/firmware/install-status',
  ready: '/api/ready',
  concept: '/api/firmware/concept/:slug',
  install: 'POST /api/firmware/install',
});

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

/** A stand-in for src/firmware/install.js, which reads the firmware's files when it loads. */
function stubInstall() {
  const noInstall = async () => { throw new Error('the stand-in install.js runs no install (test/helpers/firmwareRoutesChild.js)'); };
  stubModule(require.resolve(path.join(ROOT, 'src/firmware/install')), {
    handleFirmwareInstall: noInstall, createInternalBridge: noInstall, install: noInstall,
    pass1_bootstrap: noInstall, pass2_enrich: noInstall, pass_communityReferences: noInstall,
  });
}

async function main() {
  const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  for (const level of ['log', 'warn', 'error', 'info', 'debug']) console[level] = () => {};

  const CG = require('./cypherGraphFake');
  const fake = CG.fakeGraph(spec.stateFile);
  const read = async (q, p) => {
    if (spec.failReads) throw new Error('bolt://localhost secret detail');
    return fake.read(q, p);
  };
  stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
    runCypher: read,
    streamCypher: async (q, p, on) => { for (const r of await read(q, p)) on(r); },
    writeCypher: async () => { throw new Error('the firmware routes write nothing here'); },
    explainCypher: async () => [],
    getDriver: () => { throw new Error('the stand-in driver has no driver'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  });
  if (!spec.realInstall) stubInstall();

  if (Array.isArray(spec.lmdb) && spec.lmdb.length) {
    const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
    for (const [k, v] of spec.lmdb) await store.put(k, v);
  }

  const handlers = new Map();
  const app = {
    get: (p, h) => handlers.set(p, h),
    post: (p, h) => handlers.set(`POST ${p}`, h),
    put: () => {}, delete: () => {}, patch: () => {}, use: () => {},
  };
  require(path.join(ROOT, 'src/api/firmware/index.js')).registerFirmwareApiRoutes(app);

  const results = [];
  for (const call of spec.calls || []) {
    const handler = handlers.get(PATHS[call.route]);
    if (!handler) { results.push({ status: null, body: { error: `no handler registered for ${call.route}` } }); continue; }
    const res = {
      statusCode: null, body: undefined, headersSent: false,
      status(code) { this.statusCode = code; return this; },
      json(o) { this.body = o; this.headersSent = true; return this; },
      send(x) { this.body = x; this.headersSent = true; return this; },
      end(x) { if (x !== undefined) this.body = x; this.headersSent = true; return this; },
      setHeader() {}, set() { return this; },
    };
    await handler({ params: call.params || {}, query: {}, headers: {}, body: {}, method: call.route === 'install' ? 'POST' : 'GET' }, res, () => {});
    results.push({ status: res.statusCode === null ? 200 : res.statusCode, body: res.body === undefined ? null : JSON.parse(JSON.stringify(res.body)) });
  }
  const out = { results, registered: [...handlers.keys()] };
  if (spec.carriedFn) {
    const { carried } = require(path.join(ROOT, 'src/api/firmware/carried.js'));
    out.carried = { given: carried(spec.carriedFn), env: carried() };
  }
  if (Array.isArray(spec.lmdb) && spec.lmdb.length) {
    try { await require(path.join(ROOT, 'src/lib/tapestry-store')).close(); } catch { /* the store may hold nothing open */ }
  }
  process.stdout.write(`RESULT:${JSON.stringify(out)}\n`);
}

main().catch((err) => {
  process.stdout.write(`RESULT:${JSON.stringify({ error: String((err && err.stack) || err) })}\n`);
  process.exitCode = 1;
});
