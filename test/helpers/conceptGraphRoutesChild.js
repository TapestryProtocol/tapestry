'use strict';
/**
 * The child process of test/operations/tapestries-routes-read-graph.test.js (story graph-operations-first-slice #113):
 * it loads src/api/concept-graph/index.js for real, with src/lib/neo4j-driver's runCypher answered by the cypher engine
 * over a state file (test/helpers/cypherGraphFake.js), registers the routes on a stand-in app that records each GET
 * handler by its path, and calls the handlers. A child of its own, as test/helpers/firmwareRoutesChild.js is, so the
 * stand-in driver in require.cache never reaches another suite, and the installed-firmware reader's snapshot starts
 * empty.
 *
 * argv[2]: a spec file, JSON { stateFile, calls: [{ route, params, query }], failReads, lmdb }
 *   route        concept-headers | core-nodes (params { handle }) | node-json (query { uuid }: a string or an array of
 *                strings, as Express gives a repeated key) | firmware-concept (params { slug }) | reader (the
 *                installed-firmware reader itself, after ensure: query { owns, conceptAddress }, each a list,
 *                answered in the body as { slugs, basis, concepts, conceptAddress, owns })
 *   failReads    every runCypher call throws new Error('bolt://localhost secret detail')
 *   lmdb         [[key, value]]: put into the store (TAPESTRY_LMDB_PATH, under the test's folder) before the calls
 * The environment comes from the test: TAPESTRY_FIRMWARE_DIR (an empty folder) and TA_PUBKEY (absent with no assistant
 * key).
 * stdout: one line `RESULT:<json>`: { results: [{ status, body }], registered, error? }. status is 200 when the handler
 * set none.
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.resolve(__dirname, '../..');
const PATHS = Object.freeze({
  'concept-headers': '/api/concept-graph/concept-headers',
  'core-nodes': '/api/concept-graph/node/:handle/core-nodes',
  'node-json': '/api/concept-graph/node-json',
  'firmware-concept': '/api/concept-graph/firmware-concept/:slug',
});

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

/** The reader's answers for a `reader` call, after ensure over the state. */
async function readerAnswers(read, query = {}) {
  const fw = require(path.join(ROOT, 'src/lib/installedFirmware'));
  await fw.ensure(read);
  const list = (x) => (Array.isArray(x) ? x : []);
  const call = (name, arg) => (typeof fw[name] === 'function' ? fw[name](arg) : `${name} is not exported`);
  return {
    slugs: fw.KERNEL.slugs,
    basis: fw.basis(),
    concepts: fw.concepts(),
    conceptAddress: Object.fromEntries(list(query.conceptAddress).map((s) => [s, fw.conceptAddress(s)])),
    owns: list(query.owns).map((a) => call('ownsHeader', a)),
  };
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
    writeCypher: async () => { throw new Error('the concept-graph routes write nothing here'); },
    explainCypher: async () => [],
    getDriver: () => { throw new Error('the stand-in driver has no driver'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  });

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
  require(path.join(ROOT, 'src/api/concept-graph/index.js')).registerConceptGraphRoutes(app);

  const results = [];
  for (const call of spec.calls || []) {
    if (call.route === 'reader') {
      try { results.push({ status: 200, body: JSON.parse(JSON.stringify(await readerAnswers(read, call.query))) }); }
      catch (err) { results.push({ status: 500, body: { error: String((err && err.message) || err) } }); }
      continue;
    }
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
    await handler({ params: call.params || {}, query: call.query || {}, headers: {}, body: {}, method: 'GET' }, res, () => {});
    results.push({ status: res.statusCode === null ? 200 : res.statusCode, body: res.body === undefined ? null : JSON.parse(JSON.stringify(res.body)) });
  }
  const out = { results, registered: [...handlers.keys()] };
  const storeFile = require.resolve(path.join(ROOT, 'src/lib/tapestry-store'));
  if (require.cache[storeFile]) {
    try { await require(storeFile).close(); } catch { /* the store may hold nothing open */ }
  }
  process.stdout.write(`RESULT:${JSON.stringify(out)}\n`);
}

main().catch((err) => {
  process.stdout.write(`RESULT:${JSON.stringify({ error: String((err && err.stack) || err) })}\n`);
  process.exitCode = 1;
});
