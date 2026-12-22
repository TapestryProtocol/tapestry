'use strict';
/**
 * The first install's files (catalog/lifecycle/_setup.js), as far as they go without a graph: the environment's
 * lists, and what a step refuses before it writes anything. The whole install runs in test/fiber/setup.ui.e2e.js.
 *
 * Run: node test/operations/lifecycle/setup-files.test.js
 */
const assert = require('assert');
const http = require('http');
const S = require('../../../src/operations/catalog/lifecycle/_setup');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const refused = async (inputs) => { try { await S.install(inputs); } catch (err) { return err; } return assert.fail('it was not refused'); };
let base;

test('SF1: a list keeps its order, and leaves out an entry that is not name=address', () => {
  process.env.TAPESTRY_SETUP_WEFTS = ' b=https://x.test/b.weft?v=1 , a=http://x.test/a.weft,nope,c=ftp://x.test/c,=https://x.test/d,';
  assert.deepStrictEqual(S.sources().wefts, [{ name: 'b', url: 'https://x.test/b.weft?v=1' }, { name: 'a', url: 'http://x.test/a.weft' }]);
  process.env.TAPESTRY_SETUP_WEFTS = '';
  assert.deepStrictEqual(S.sources().wefts, []);
});
test('SF2: with no address, the firmware step is refused as not-configured', async () => {
  delete process.env.TAPESTRY_SETUP_WARP;
  assert.strictEqual((await refused({ step: 'firmware' })).code, 'not-configured');
});
test('SF3: a file that is not the firmware this app is built for is refused as wrong-file', async () => {
  process.env.TAPESTRY_SETUP_WARP = `${base}/other.warp`;
  assert.strictEqual((await refused({ step: 'firmware' })).code, 'wrong-file');
  const job = S.current();
  assert.strictEqual(job.running, false);
  assert.strictEqual(job.code, 'wrong-file');
});
test('SF4: a missing file and a silent host are refused as download-failed, and neither names the address', async () => {
  for (const url of [`${base}/missing`, 'http://127.0.0.1:1/gone.warp']) {
    process.env.TAPESTRY_SETUP_WARP = url;
    const err = await refused({ step: 'firmware' });
    assert.strictEqual(err.code, 'download-failed');
    assert.ok(!/127\.0\.0\.1|https?:/.test(err.message + S.current().error), err.message);
  }
});

test('SF5: a foundation of several files says which of the carried wefts it leaves out; one file is taken as all', () => {
  const of = (...names) => names.map((name) => ({ name, url: 'https://x.test' }));
  assert.deepStrictEqual(S.leftOut(of('meaning', 'nostr', 'app', 'stem')), ['json', 'wot', 'neo4j']);
  assert.deepStrictEqual(S.leftOut(of('meaning', 'json', 'nostr', 'wot', 'neo4j', 'app')), []);
  assert.deepStrictEqual(S.leftOut(of('everything')), []);
});

const VARS = ['TAPESTRY_FIRMWARE', 'TAPESTRY_SETUP_WARP', 'TAPESTRY_SETUP_WEFTS'];

async function run() {
  const saved = VARS.map((k) => [k, process.env[k]]);
  const { warn, error } = console;
  process.env.TAPESTRY_FIRMWARE = 'v2';
  const server = http.createServer((req, res) => { if (req.url === '/other.warp') return res.end('another file\n'); res.statusCode = 404; return res.end(); });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  base = `http://127.0.0.1:${server.address().port}`;
  const failures = [];
  try {
    for (const [name, fn] of tests) {
      console.warn = () => {}; console.error = () => {};
      let failed = null;
      try { await fn(); } catch (err) { failed = err; } finally { Object.assign(console, { warn, error }); }
      console.log(failed ? `  FAIL  ${name}\n        ${failed.message}` : `  PASS  ${name}`);
      if (failed) failures.push({ name, message: failed.message });
    }
  } finally {
    for (const [k, v] of saved) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    server.closeAllConnections();
    await new Promise((done) => { server.close(done); });
  }
  const pass = tests.length - failures.length;
  console.log(`\noperations: the first install's files: ${pass} passed, ${failures.length} failed, 0 skipped`);
  return { pass, fail: failures.length, failures, skipped: 0 };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
