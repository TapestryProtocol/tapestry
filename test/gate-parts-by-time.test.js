'use strict';
/**
 * The gate's parts balance by measured suite time (ADR test-gate-speed/0001, Amendment 5).
 *
 * test/gate-timings.json holds each suite's time from earlier CI runs. The engine weighs every unit by that time; a
 * unit the file doesn't name weighs the median of its times, so a new suite still runs. GATE_PART places units
 * heaviest first into the lightest part, and side by side the heaviest starts first. Ties fall back to file size,
 * then unit order, so with no times at all the engine splits as Amendment 3 did (P20 and P21 still pin that).
 *
 *   T1  the parts balance by time, not by file size
 *   T2  a suite missing from the times runs in exactly one part, weighed at the median
 *   T3  side by side, the suite with the most measured time starts first
 *   T4  a times file that is missing or malformed ends the run FAIL before its first suite, naming GATE_TIMINGS
 *   T5  the run's first line names the times file and how many suites it lacks; unset, it is test/gate-timings.json
 *   T6  timingsFromLogs: each suite's median time across CI logs, FAIL lines and names outside the registry left out
 *   T7  the checked-in times file is valid, and the refresh script writes one the engine reads
 *
 * Engine tests drive runGate() in a child process over fixture suites, as test/gate-side-by-side.test.js does.
 */

const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const F = require('./helpers/gateFixtures');

const { short } = F;
const REPO = F.REPO;
const ADR = 'ADR test-gate-speed/0001, Amendment 5';
const TIMINGS_MODULE = path.join(REPO, 'test', 'helpers', 'gateTimings.js');
const REFRESH_SCRIPT = path.join(REPO, 'test', 'gate-timings.js');
const CHECKED_IN = path.join(REPO, 'test', 'gate-timings.json');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }

const Q = [1, 2, 3, 4, 5, 6].map((i) => `part-q${i}`);
function readJson(p) { const t = F.readSafe(p); try { return t === null ? null : JSON.parse(t); } catch { return null; } }
function span(sc, name) { return readJson(path.join(sc.dir, `span-${name}.json`)); }
function writeTimings(sc, ms, name = 'timings.json') {
  const p = path.join(sc.dir, name);
  fs.writeFileSync(p, typeof ms === 'string' ? ms : JSON.stringify({ ms }));
  return p;
}
/** Run the engine once per part over the same suites; each part's record and output. */
function runParts(sc, suites, count, extraEnv) {
  const out = [];
  for (let i = 1; i <= count; i++) {
    const before = new Set(F.readRecords(sc.recordDir).map((x) => x.path));
    const r = F.runEngineSync(sc, suites, { extraEnv: { GATE_JOBS: '2', GATE_PART: `${i}/${count}`, ...extraEnv } });
    const fresh = F.readRecords(sc.recordDir).filter((x) => !before.has(x.path));
    assert(fresh.length === 1 && fresh[0].rec, `each run writes one record; GATE_PART=${i}/${count} left ${fresh.length}. stdout: ${short(r.stdout)}`);
    assert(r.status === 0, `part ${i} of ${count} passes; it exited ${r.status}. stdout: ${short(r.stdout)} stderr: ${short(r.stderr)}`);
    out.push({ r, rec: fresh[0].rec, names: (fresh[0].rec.suites || []).map((s) => s.name).sort() });
  }
  return out;
}
function coversOnce(parts, names) {
  const all = parts.flatMap((p) => p.names);
  assert(all.length === names.length && JSON.stringify([...all].sort()) === JSON.stringify([...names].sort()),
    `the parts together must run every suite exactly once (${ADR}); they ran ${short(parts.map((p) => p.names))}`);
}

/* ═══ T1–T2 — the split ════════════════════════════════════════════════════════════════════════════ */

test('T1: GATE_PART balances the parts by measured time, not file size — the smallest file, measured longest, takes a part of its own', () => {
  F.need('runner');
  const sc = F.scenario();
  try {
    const suites = Q.map((n) => sc.suite(`${n}.test.js`));
    // part-q1 is the smallest file but the longest suite; by bytes it would share a part with others.
    const timings = writeTimings(sc, { 'part-q1': 10000, 'part-q2': 1000, 'part-q3': 1000, 'part-q4': 1000, 'part-q5': 1000, 'part-q6': 1000 });
    const parts = runParts(sc, suites, 2, { GATE_TIMINGS: timings });
    coversOnce(parts, Q);
    assert(JSON.stringify(parts[0].names) === JSON.stringify(['part-q1']) && JSON.stringify(parts[1].names) === JSON.stringify(Q.slice(1)),
      `the heaviest suite goes first into the lightest part, so part 1 holds part-q1 (10 s) alone and part 2 the five 1 s suites (${ADR}); ` +
      `got part 1 ${short(parts[0].names)}, part 2 ${short(parts[1].names)}`);
  } finally { sc.cleanup(); }
});

test('T2: a suite the times file doesn\'t name still runs, in exactly one part, weighed at the median of the file\'s times', () => {
  F.need('runner');
  const sc = F.scenario();
  try {
    const suites = Q.map((n) => sc.suite(`${n}.test.js`));
    // part-q6 is missing. Its weight is the median, 1000 ms, which puts the parts at { q2, q4, q6 } and { q1, q3, q5 }.
    // The mean (2200) would give { q2, q6 }, and a weight of 0 { q2, q3, q5 }: this pins the median.
    const timings = writeTimings(sc, { 'part-q1': 4000, 'part-q2': 4000, 'part-q3': 1000, 'part-q4': 1000, 'part-q5': 1000 });
    const parts = runParts(sc, suites, 2, { GATE_TIMINGS: timings });
    coversOnce(parts, Q);
    assert(JSON.stringify(parts[0].names) === JSON.stringify(['part-q2', 'part-q4', 'part-q6'])
      && JSON.stringify(parts[1].names) === JSON.stringify(['part-q1', 'part-q3', 'part-q5']),
      `part-q6, missing from the times, must weigh the median (1000 ms): parts [q2, q4, q6] and [q1, q3, q5] (${ADR}); ` +
      `got ${short(parts[0].names)} and ${short(parts[1].names)}`);
    for (const p of parts) {
      assert(/times: .*timings\.json, 1 of 6 suites not in it/.test(F.firstLine(p.r.stdout)),
        `the first line must say how many suites the times file lacks: "times: <file>, 1 of 6 suites not in it"; got ${JSON.stringify(F.firstLine(p.r.stdout))}`);
    }
  } finally { sc.cleanup(); }
});

/* ═══ T3 — the order units start in ════════════════════════════════════════════════════════════════ */

test('T3: side by side, the suite with the most measured time starts first, whatever its file size — and the record keeps unit order', () => {
  F.need('runner');
  const sc = F.scenario();
  try {
    const timings = writeTimings(sc, { 'size-small': 9000, 'size-middle': 5000, 'size-large': 1 });
    F.runEngineSync(sc, [sc.suite('size-small.test.js'), sc.suite('size-middle.test.js'), sc.suite('size-large.test.js')],
      { extraEnv: { GATE_JOBS: '2', GATE_TIMINGS: timings } });
    const small = span(sc, 'size-small');
    const middle = span(sc, 'size-middle');
    const large = span(sc, 'size-large');
    assert(small && middle && large, `precondition: all three run and record when they ran; got ${short({ small, middle, large }, 300)}`);
    assert(small.start < large.start && middle.start < large.start && large.start >= Math.min(small.end, middle.end),
      `with GATE_JOBS=2 the two longest by measured time start first and the largest file, measured shortest, waits for a free slot (${ADR}); ` +
      `started at small ${small.start}, middle ${middle.start}, large ${large.start}; ended small ${small.end}, middle ${middle.end}`);
    const recs = F.readRecords(sc.recordDir);
    const names = ((recs[0] && recs[0].rec && recs[0].rec.suites) || []).map((s) => s.name);
    assert(JSON.stringify(names) === JSON.stringify(['size-small', 'size-middle', 'size-large']),
      `the record keeps unit order; got ${short(names)}`);
  } finally { sc.cleanup(); }
});

/* ═══ T4–T5 — the times file ═══════════════════════════════════════════════════════════════════════ */

test('T4: a times file that is missing, not JSON, or holds a time that isn\'t a positive number ends the run FAIL before its first suite, naming GATE_TIMINGS', () => {
  F.need('runner');
  const cases = {
    missing: null,
    'not JSON': '{ "ms": ',
    'an array': '[]',
    'ms not an object': '{ "ms": [1, 2] }',
    'a zero time': '{ "ms": { "env-clean": 0 } }',
    'a negative time': '{ "ms": { "env-clean": -5 } }',
    'a string time': '{ "ms": { "env-clean": "900" } }',
  };
  const problems = [];
  for (const [what, body] of Object.entries(cases)) {
    const sc = F.scenario();
    try {
      const file = body === null ? path.join(sc.dir, 'no-such-timings.json') : writeTimings(sc, body);
      const r = F.runEngineSync(sc, [sc.suite('env-clean.test.js')], { extraEnv: { GATE_TIMINGS: file } });
      const ran = fs.existsSync(path.join(sc.dir, 'ran-env-clean.test.js'));
      const got = [];
      if (r.status !== 1) got.push(`it exited ${r.status}`);
      if (!/^Overall: FAIL\b/.test(F.lastLine(r.stdout))) got.push(`its last line was ${JSON.stringify(F.lastLine(r.stdout))}`);
      if (!/GATE_TIMINGS/.test(`${r.stdout}\n${r.stderr}`)) got.push('no line named GATE_TIMINGS');
      if (ran) got.push('the suite ran');
      if (got.length) problems.push(`${what}: ${got.join('; ')}`);
    } finally { sc.cleanup(); }
  }
  assert(problems.length === 0,
    `a bad times file must end the run before its first suite: Overall FAIL, exit 1, a line naming GATE_TIMINGS, no suite run (${ADR}):\n      - ${problems.join('\n      - ')}`);
});

test('T5: with GATE_TIMINGS unset the engine reads test/gate-timings.json, and its first line says so', () => {
  F.need('runner');
  const sc = F.scenario();
  try {
    const env = { GATE_JOBS: '2' };
    const r = F.runEngineSync(sc, [sc.suite('env-clean.test.js')], { extraEnv: env });
    assert(r.status === 0, `precondition: the run passes; exit ${r.status}. stdout: ${short(r.stdout)}`);
    assert(/times: test\/gate-timings\.json, 1 of 1 suite not in it/.test(F.firstLine(r.stdout)),
      `unset, GATE_TIMINGS is test/gate-timings.json, and the first line names it (${ADR}); got ${JSON.stringify(F.firstLine(r.stdout))}`);
  } finally { sc.cleanup(); }
});

/* ═══ T6–T7 — refreshing the times ═════════════════════════════════════════════════════════════════ */

test('T6: timingsFromLogs takes each suite\'s median time across CI logs, leaving out FAIL lines and names outside the registry', () => {
  assert(fs.existsSync(TIMINGS_MODULE), `test/helpers/gateTimings.js must exist (${ADR})`);
  const { timingsFromLogs } = require(TIMINGS_MODULE);
  const gh = (job, line) => `stack-free-part (${job})\tRun npm test\t2026-12-11T20:47:44.3078763Z ${line}`;
  const logA = [
    gh(1, '  [3/9] operations/graph/adopt: PASS (69 passed, 0 failed, 0 skipped) 240000ms'),
    gh(2, '  [1/9] harness-lint: PASS (12 passed, 0 failed, 0 skipped) 130000ms'),
    gh(2, '  [2/9] flaky-one: FAIL (1 passed, 1 failed, 0 skipped) 999999ms'),
    gh(1, '    [1/3] size-small: PASS (1 passed, 0 failed, 0 skipped) 812ms'),
  ].join('\n');
  const logB = '  [3/9] operations/graph/adopt: PASS (69 passed, 0 failed, 0 skipped) 200000ms\n' +
    '  [1/9] harness-lint: PASS (12 passed, 0 failed, 0 skipped) 110000ms\n' +
    '  [2/9] flaky-one: PASS (2 passed, 0 failed, 0 skipped) 3000ms\n';
  const logC = '  [3/9] operations/graph/adopt: PASS (69 passed, 0 failed, 0 skipped) 260000ms\n' +
    '  [4/9] skip-only: SKIP (0 passed, 0 failed, 3 skipped) 40ms\n';
  const got = timingsFromLogs([logA, logB, logC], ['operations/graph/adopt', 'harness-lint', 'flaky-one', 'skip-only', 'never-logged']);
  const want = { 'flaky-one': 3000, 'harness-lint': 120000, 'operations/graph/adopt': 240000, 'skip-only': 40 };
  assert(JSON.stringify(got) === JSON.stringify(want),
    `each unit's median time over the logs that ran it, FAIL lines left out, names outside the registry (a fixture engine's size-small) left out, keys sorted (${ADR}); ` +
    `want ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
});

test('T7: test/gate-timings.json is valid and holds the measured suites; the refresh script writes a file the engine reads', () => {
  F.need('runner');
  const { loadTimings } = require(TIMINGS_MODULE);
  const loaded = loadTimings(CHECKED_IN);
  assert(!loaded.error, `test/gate-timings.json must load: ${loaded.error}`);
  const n = Object.keys(loaded.timings.ms).length;
  assert(n >= 100, `test/gate-timings.json must hold the measured suites; it names ${n}`);

  const sc = F.scenario();
  try {
    const log = path.join(sc.dir, 'run.log');
    fs.writeFileSync(log, '  [1/600] harness-lint: PASS (12 passed, 0 failed, 0 skipped) 130000ms\n  [2/600] not-a-suite-here: PASS (1 passed, 0 failed, 0 skipped) 5ms\n');
    const out = path.join(sc.dir, 'written.json');
    const r = cp.spawnSync(process.execPath, [REFRESH_SCRIPT, '--out', out, log], { cwd: REPO, encoding: 'utf8', timeout: 60000 });
    assert(r.status === 0, `node test/gate-timings.js --out <file> <log> must exit 0; it exited ${r.status}. stderr: ${short(r.stderr)}`);
    const written = loadTimings(out);
    assert(!written.error && JSON.stringify(written.timings.ms) === JSON.stringify({ 'harness-lint': 130000 }),
      `the script writes the registry's units from the log, and nothing else; got ${short(written.error || written.timings.ms)}`);
  } finally { sc.cleanup(); }
});

async function run() {
  console.log('\n--- gate parts by measured time (ADR test-gate-speed/0001, Amendment 5) ---');
  let pass = 0, fail = 0, skipped = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      if (err && err.skipped) { console.log(`  SKIP  ${name} (${err.message})`); skipped++; continue; }
      console.log(`  FAIL  ${name}\n        ${err && err.message}`);
      failures.push({ name, message: err && err.message });
      fail++;
    }
  }
  console.log(`\ngate-parts-by-time: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, failures, skipped };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
