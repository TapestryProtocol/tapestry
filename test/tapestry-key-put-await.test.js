/**
 * POST /api/tapestry-key/:key (handlePut) is closed (410), and every store write left in its module is awaited.
 *
 *   TI1, TI2  handlePut answers 410, names what to use instead, and calls neither the store nor Neo4j, whatever the body
 *             holds.
 *   RI1       no store.put or store.remove in src/api/tapestry-key/index.js runs without an await: both are async, so
 *             without one the answer goes out before the write is durable, and the envelope read back is a Promise.
 *
 * Stack-free: this suite needs neither LMDB nor Neo4j. It injects fake tapestry-store and neo4j-driver modules into the
 * require cache (the seam used by close-unauth-write-surface.test.js) and loads handlePut fresh. Originals are restored
 * in run()'s finally so later suites in the shared runner are not contaminated.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const INDEX_FILE = path.join(ROOT, 'src/api/tapestry-key/index.js');
const INDEX_PATH = require.resolve(INDEX_FILE);
const STORE_PATH = require.resolve(path.join(ROOT, 'src/lib/tapestry-store'));
const DRIVER_PATH = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver'));
const DERIVE_PATH = require.resolve(path.join(ROOT, 'src/lib/tapestry-derive'));

function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

function mkRes() {
  return {
    statusCode: null,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(o) { this.body = o; return this; },
  };
}

// The epoch the fake store stamps onto every envelope.
const FAKE_TS = 1234567890;

/**
 * Load a fresh handlePut with tapestry-store + neo4j-driver stubbed, returning
 * the handler plus the call logs the stubs record.
 */
function loadHandlerWithStubs() {
  // Force fresh loads of the handler and anything that closes over the store.
  delete require.cache[INDEX_PATH];
  delete require.cache[DERIVE_PATH];

  const storeCalls = [];
  const cypherCalls = [];

  require.cache[STORE_PATH] = {
    id: STORE_PATH, filename: STORE_PATH, loaded: true,
    exports: {
      put: async (key, data, meta = {}) => {
        storeCalls.push({ key, data, meta });
        return { updatedAt: FAKE_TS, ...meta, data };
      },
      get() { return null; },
      remove: async () => {},
      stats() { return { count: 0, path: '(stub)' }; },
      listKeys() { return []; },
      close() {},
    },
  };

  require.cache[DRIVER_PATH] = {
    id: DRIVER_PATH, filename: DRIVER_PATH, loaded: true,
    exports: {
      runCypher: async (cypher, params) => { cypherCalls.push({ fn: 'runCypher', cypher, params }); return []; },
      writeCypher: async (cypher, params) => { cypherCalls.push({ fn: 'writeCypher', cypher, params }); return []; },
      getDriver() { return null; },
      closeDriver() {},
      toJS(x) { return x; },
    },
  };

  const mod = require(INDEX_PATH);
  return { handlePut: mod.handlePut, storeCalls, cypherCalls };
}

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

test('TI1: handlePut is closed (410) and performs neither store.put nor writeCypher', async () => {
  const { handlePut, storeCalls, cypherCalls } = loadHandlerWithStubs();
  const res = mkRes();
  await handlePut({ params: { key: 'k1' }, body: { data: { hello: 'world' } } }, res);

  assert(res.statusCode === 410 && res.body && res.body.success === false,
    `expected 410 { success: false }, got ${res.statusCode} ${JSON.stringify(res.body)}`);
  assert(/derive|graph update-node/i.test(String(res.body.error || '')),
    `expected 410 error to name replacement operation; got ${JSON.stringify(res.body)}`);
  assert(storeCalls.length === 0, `expected zero store.put calls on closed route, got ${storeCalls.length}`);
  assert(cypherCalls.length === 0, `expected zero Cypher calls on closed route, got ${cypherCalls.length}`);
});

test('TI2: handlePut answers 410 with a plain error sentence regardless of payload', async () => {
  const { handlePut, storeCalls, cypherCalls } = loadHandlerWithStubs();
  const res = mkRes();
  await handlePut({ params: { key: 'k2' }, body: { data: { a: 1 } } }, res);

  assert(res.statusCode === 410 && res.body && res.body.success === false,
    `expected 410 { success: false }, got ${res.statusCode} ${JSON.stringify(res.body)}`);
  assert(typeof res.body.error === 'string' && res.body.error.includes('closed'),
    `expected error to state the route is closed; got ${JSON.stringify(res.body)}`);
  assert(storeCalls.length === 0 && cypherCalls.length === 0, 'closed route must write nothing');
});

test('RI1: no un-awaited store.put(/store.remove( remains in tapestry-key/index.js (sibling-audit sentinel)', () => {
  const src = fs.readFileSync(INDEX_FILE, 'utf8');
  const offenders = [];
  src.split('\n').forEach((line, i) => {
    if (/\bstore\.(put|remove)\s*\(/.test(line) && !/\bawait\s+store\.(put|remove)\s*\(/.test(line)) {
      offenders.push(i + 1);
    }
  });
  assert(
    offenders.length === 0,
    `un-awaited store.put/store.remove at src/api/tapestry-key/index.js line(s) ${offenders.join(', ')} — async LMDB writes must be awaited.`
  );
});

async function run() {
  // Snapshot the cache entries we mutate so later suites in the shared runner
  // (node test/test.js) see the real modules again.
  const snapshot = {
    [INDEX_PATH]: require.cache[INDEX_PATH],
    [STORE_PATH]: require.cache[STORE_PATH],
    [DRIVER_PATH]: require.cache[DRIVER_PATH],
    [DERIVE_PATH]: require.cache[DERIVE_PATH],
  };
  let pass = 0;
  let fail = 0;
  try {
    for (const t of tests) {
      try {
        await t.fn();
        console.log(`  ✓ ${t.name}`);
        pass++;
      } catch (err) {
        console.log(`  ✗ ${t.name}`);
        console.log(`      ${err.message}`);
        fail++;
      }
    }
  } finally {
    for (const [p, entry] of Object.entries(snapshot)) {
      if (entry === undefined) delete require.cache[p];
      else require.cache[p] = entry;
    }
  }
  return { pass, fail };
}

module.exports = { run };
