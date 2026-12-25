'use strict';
/**
 * One suite file run as several suites (ADR test-gate-speed/0001, Amendment 6).
 *
 * A registry entry { file, shares: n } is n units, <name>/share-<i>-of-<n>, each in a process of its own running every
 * n-th test of the file (test/helpers/suiteShares.js).
 *
 *   H1  the shares of a suite hold every test once, and their sizes differ by one at most
 *   H2  a test added anywhere in the file lands in one share
 *   H3  a share that isn't one, or that would hold no test, throws; with no share, the suite runs all its tests
 *   H4  the engine runs each share as a unit of its own: every test once, in the whole gate and over GATE_PART's parts
 *   H5  a failing test fails its share and the gate, and the output names it
 *   H6  a suite that ignores its share, reports another, or counts other than its share's tests, fails; so does one with
 *       fewer tests than shares
 *   H7  shares that isn't a whole number of 2 or more, or that sits beside expand, is that entry's FAIL
 *   H8  a share the times file doesn't name weighs its part of the whole suite's time, and the refresh script keeps it
 *   H9  every suite the registry runs in shares picks its tests by the share it is given
 *
 * Engine tests drive runGate() in a child process over fixture suites in a temp dir, as test/gate-side-by-side.test.js
 * does. Stack-free.
 */

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const F = require('./helpers/gateFixtures');
const T = require('./helpers/gateTimings');
const { unitsOf } = require('./helpers/gateRunner');
const { takeShare } = require('./helpers/suiteShares');

const { short } = F;
const REPO = F.REPO;
const TEST_DIR = path.join(REPO, 'test');
const HELPER = path.join(TEST_DIR, 'helpers', 'suiteShares.js');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const names = (n) => Array.from({ length: n }, (_, i) => `t${i + 1}`);
const sharesOf = (list, count) => Array.from({ length: count }, (_, i) => takeShare(list, { share: { index: i + 1, count } }).tests);
function errorOf(fn) { try { fn(); return null; } catch (e) { return e.message; } }

/** Write a fixture suite of `n` tests, t1 to tn, and return its registry entry. `fails` names tests that fail. */
function suiteOf(sc, name, n, { fails = [], ignoresShare = false, dropsOne = false, saysShare = 'mine.share' } = {}) {
  const abs = path.join(sc.dir, `${name}.test.js`);
  fs.writeFileSync(abs, `'use strict';
const { takeShare } = require(${JSON.stringify(HELPER)});
const tests = ${JSON.stringify(names(n))};
const fails = ${JSON.stringify(fails)};
module.exports = { run: async (options) => {
  const mine = ${ignoresShare ? '{ tests, share: null }' : 'takeShare(tests, options)'};
  let pass = 0, fail = 0;
  for (const t of mine.tests${dropsOne ? '.slice(1)' : ''}) {
    if (fails.includes(t)) { fail++; console.log('  FAIL - ' + t); } else { pass++; console.log('  ok - ' + t); }
  }
  return { pass, fail, skipped: 0, share: ${saysShare} };
} };
`);
  return { file: path.relative(TEST_DIR, abs) };
}
/** Run the engine; its status, output, record, and the names of the tests it printed. */
function gate(sc, suites, extraEnv = {}) {
  const before = new Set(F.readRecords(sc.recordDir).map((x) => x.path));
  const r = F.runEngineSync(sc, suites, { extraEnv: { GATE_JOBS: '2', ...extraEnv } });
  const [made] = F.readRecords(sc.recordDir).filter((x) => !before.has(x.path));
  assert(made && made.rec, `the run writes a record; stdout: ${short(r.stdout)} stderr: ${short(r.stderr)}`);
  return { ...r, rec: made.rec, ran: [...r.stdout.matchAll(/^ {2}(?:ok|FAIL) - (t\d+)$/gm)].map((m) => m[1]) };
}
const inOrder = (ran) => [...ran].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

test('H1: the shares of a suite hold every test exactly once, and their sizes differ by one at most', () => {
  for (const n of [2, 3, 7, 12, 120, 121]) {
    for (let count = 1; count <= Math.min(n, 9); count++) {
      const shares = sharesOf(names(n), count);
      assert(same(inOrder(shares.flat()), names(n)), `${n} tests in ${count} shares must each be in one share; got ${short(shares)}`);
      const sizes = shares.map((s) => s.length);
      assert(Math.max(...sizes) - Math.min(...sizes) <= 1, `${n} tests in ${count} shares must be shared out evenly; got ${sizes}`);
    }
  }
});

test('H2: a test added at the start, in the middle or at the end of the file lands in exactly one share', () => {
  for (const at of [0, 5, 11]) {
    const list = names(11);
    list.splice(at, 0, 'the new test');
    const all = sharesOf(list, 4).flat();
    assert(all.filter((t) => t === 'the new test').length === 1 && all.length === 12 && new Set(all).size === 12,
      `the new test at place ${at + 1} must be in one share, and every other test still in one; got ${short(all)}`);
  }
});

test('H3: a share that isn\'t one, or that would hold no test, throws; with no share asked for the suite runs all its tests', () => {
  const list = names(3);
  for (const share of [null, 0, 'all', {}, { index: 0, count: 2 }, { index: 3, count: 2 }, { index: 1 }, { index: 1.5, count: 2 }, { index: '1', count: 2 }]) {
    const e = errorOf(() => takeShare(list, { share }));
    assert(e && /is not a share of a suite/.test(e), `share ${JSON.stringify(share)} must be refused; got ${JSON.stringify(e)}`);
  }
  const empty = errorOf(() => takeShare(list, { share: { index: 4, count: 4 } }));
  assert(empty && /holds no test/.test(empty), `share 4 of 4 of a suite of 3 tests must be refused; got ${JSON.stringify(empty)}`);
  for (const options of [undefined, {}]) {
    const whole = takeShare(list, options);
    assert(same(whole.tests, list) && whole.share === null, `with no share the suite runs all its tests; got ${short(whole)}`);
  }
});

test('H4: the engine runs each share as a unit of its own, and every test runs once, in a whole run and over the parts of GATE_PART', () => {
  const sc = F.scenario();
  try {
    const entry = { ...suiteOf(sc, 'long', 7), shares: 3 };
    const whole = gate(sc, [entry, sc.suite('pass.test.js')]);
    assert(whole.status === 0, `the run passes; exit ${whole.status}. stdout: ${short(whole.stdout, 600)}`);
    const units = whole.rec.suites.map((s) => `${s.name} ${s.pass}/${s.fail}`);
    assert(same(units.slice(0, 3), ['long/share-1-of-3 3/0', 'long/share-2-of-3 2/0', 'long/share-3-of-3 2/0']) && units.length === 4,
      `the entry's units are its three shares, each with its own counts; got ${short(units)}`);
    assert(same(inOrder(whole.ran), names(7)), `every test runs once; got ${short(whole.ran)}`);
    assert(/\b4 suites \(2 registered, with long run in 3 shares\)/.test(F.firstLine(whole.stdout)),
      `the first line says how the suites are counted; got ${JSON.stringify(F.firstLine(whole.stdout))}`);
    const parts = [1, 2].map((i) => gate(sc, [entry, sc.suite('pass.test.js')], { GATE_PART: `${i}/2` }));
    assert(parts.every((p) => p.status === 0) && same(inOrder(parts.flatMap((p) => p.ran)), names(7)),
      `over the two parts every test still runs once; got ${short(parts.map((p) => p.ran))}`);
    // The same file with no shares: one unit, all its tests.
    const plain = gate(sc, [suiteOf(sc, 'long', 7)]);
    assert(plain.status === 0 && plain.rec.suites.length === 1 && same(plain.ran, names(7)), `with no shares it is one unit with every test; got ${short(plain.ran)}`);
  } finally { sc.cleanup(); }
});

test('H5: a failing test fails its share and the gate, and the output names both', () => {
  const sc = F.scenario();
  try {
    const r = gate(sc, [{ ...suiteOf(sc, 'long', 7, { fails: ['t5'] }), shares: 3 }]);
    assert(r.status === 1 && /^Overall: FAIL\b/.test(F.lastLine(r.stdout)), `the gate fails; exit ${r.status}, last line ${JSON.stringify(F.lastLine(r.stdout))}`);
    assert(/^Failed suites: long\/share-2-of-3$/m.test(r.stdout) && /^ {2}FAIL - t5$/m.test(r.stdout),
      `the output names the failed share and its test; got ${short(r.stdout, 900)}`);
    assert(same(inOrder(r.ran), names(7)), `the other tests still run; got ${short(r.ran)}`);
  } finally { sc.cleanup(); }
});

test('H6: a suite that ignores its share, reports another one, counts fewer tests than its share holds, or has fewer tests than shares, fails', () => {
  const sc = F.scenario();
  try {
    for (const [what, entry, want] of [
      ['ignores its share', { ...suiteOf(sc, 'ignores', 4, { ignoresShare: true }), shares: 2 }, /its result doesn't say it ran it/],
      ['reports a share of the same size, but not its own', { ...suiteOf(sc, 'other', 4, { saysShare: '{ ...mine.share, index: 3 - mine.share.index }' }), shares: 2 }, /its result doesn't say it ran it/],
      ['reports another count of shares', { ...suiteOf(sc, 'count', 4, { saysShare: '{ ...mine.share, count: 3 }' }), shares: 2 }, /its result doesn't say it ran it/],
      ['leaves a test out', { ...suiteOf(sc, 'drops', 4, { dropsOne: true }), shares: 2 }, /holds 2 of the suite's 4 tests, and its result counts 1/],
    ]) {
      const r = gate(sc, [entry]);
      assert(r.status === 1 && r.rec.suites.length === 2 && r.rec.suites.every((s) => s.verdict === 'FAIL' && want.test(String(s.error))),
        `a suite that ${what} must fail in each share, saying why; got exit ${r.status}, ${short(r.rec.suites, 500)}`);
    }
    const few = gate(sc, [{ ...suiteOf(sc, 'few', 2), shares: 3 }]);
    assert(few.status === 1 && few.rec.suites[2].verdict === 'FAIL' && /share 3 of 3 holds no test/.test(String(few.rec.suites[2].error)),
      `a share with no test must fail, never pass with nothing run; got exit ${few.status}, ${short(few.rec.suites, 500)}`);
  } finally { sc.cleanup(); }
});

test('H7: shares that isn\'t a whole number of 2 or more, or that sits beside expand, is that entry\'s FAIL', () => {
  const sc = F.scenario();
  try {
    const entry = suiteOf(sc, 'long', 4);
    for (const bad of [{ shares: 0 }, { shares: 1 }, { shares: 2.5 }, { shares: '4' }, { shares: null }, { shares: 2, expand: sc.folder('ops') }]) {
      const { units } = unitsOf([{ ...entry, ...bad }]);
      assert(units.length === 1 && /shares is a whole number of 2 or more/.test(String(units[0].problem)), `${JSON.stringify(bad)} must be refused; got ${short(units)}`);
    }
    const r = gate(sc, [{ ...entry, shares: 1 }]);
    assert(r.status === 1 && r.ran.length === 0, `such an entry fails the gate and runs nothing; got exit ${r.status}, ran ${short(r.ran)}`);
  } finally { sc.cleanup(); }
});

test('H8: a share the times file doesn\'t name weighs its part of the whole suite\'s time, by the suite\'s own row or by an older count of shares', () => {
  const units = (n) => unitsOf([{ file: 'long.test.js', shares: n }]).units;
  const weights = (ms, n) => units(n).map((u) => T.weightOf({ ms, fallback: 7 }, u));
  assert(same(weights({ long: 1200 }, 4), [300, 300, 300, 300]), `the whole suite's row is divided among its shares; got ${weights({ long: 1200 }, 4)}`);
  const two = { 'long/share-1-of-2': 700, 'long/share-2-of-2': 500 };
  assert(same(weights(two, 2), [700, 500]), `a share's own row wins; got ${weights(two, 2)}`);
  assert(same(weights({ ...two, long: 9000 }, 4), [300, 300, 300, 300]), `rows of another count add up to the whole, ahead of an older row; got ${weights({ ...two, long: 9000 }, 4)}`);
  assert(same(weights({ 'long/share-1-of-2': 700 }, 4), [7, 7, 7, 7]), `half a set says nothing about the whole, so the shares weigh the median; got ${weights({ 'long/share-1-of-2': 700 }, 4)}`);
  assert(same(weights({}, 2), [7, 7]), 'a suite the file knows nothing of weighs the median');

  // The refresh script, over the real registry: a share's row, and the whole suite's from a log older than its shares.
  const [shared] = unitsOf(require('./registry').suites).units.filter((u) => u.shareOf);
  const sc = F.scenario();
  try {
    const log = path.join(sc.dir, 'run.log');
    const out = path.join(sc.dir, 'written.json');
    fs.writeFileSync(log, `  [1/600] ${shared.shareOf}: PASS (9 passed, 0 failed, 0 skipped) 8000ms\n  [2/600] ${shared.name}: PASS (3 passed, 0 failed, 0 skipped) 2000ms\n`);
    const r = cp.spawnSync(process.execPath, [path.join(TEST_DIR, 'gate-timings.js'), '--out', out, log], { cwd: REPO, encoding: 'utf8', timeout: 60000 });
    assert(r.status === 0, `the refresh script exits 0; got ${r.status}, ${short(r.stderr)}`);
    const { ms } = JSON.parse(fs.readFileSync(out, 'utf8'));
    assert(same(ms, { [shared.shareOf]: 8000, [shared.name]: 2000 }), `it keeps both rows; got ${short(ms)}`);
  } finally { sc.cleanup(); }
});

test('H9: every suite the registry runs in shares picks its tests by the share it is given', async () => {
  const shared = require('./registry').suites.filter((e) => e.shares !== undefined);
  assert(shared.length > 0, 'precondition: the registry runs a suite in shares');
  for (const { file } of shared) {
    const abs = path.join(TEST_DIR, file);
    assert(/\btakeShare\(tests, options\)/.test(fs.readFileSync(abs, 'utf8')), `${file} must pick its tests with takeShare(tests, options)`);
    // A share past the last test: refused before the suite sets anything up.
    let message = null;
    try { await require(abs).run({ share: { index: 1000000, count: 1000000 } }); } catch (e) { message = e.message; }
    assert(/holds no test: the suite has \d+/.test(String(message)), `${file} must refuse a share that holds no test; got ${JSON.stringify(message)}`);
  }
});

async function run() {
  console.log('\n--- one suite file run in shares (ADR test-gate-speed/0001, Amendment 6) ---');
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err && err.message}`);
      failures.push({ name, message: err && err.message });
      fail++;
    }
  }
  console.log(`\ngate-suite-shares: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
