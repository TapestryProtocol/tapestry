'use strict';
/**
 * The list-misfits measurement container's stop removes only its own container.
 *   Story: engineering-team/stories/graph-operations-first-slice/117-the-measurement-container-stop-removes-only-its-own.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/117-the-measurement-container-stop-removes-only-its-own.test-plan.md
 *
 * Docker-free: each case puts a stand-in `docker` first on PATH. It logs each call's arguments, answers `inspect` from
 * FAKE_LABEL (a label value, `none` for a container with no label, `missing` for no container), and answers `logs`
 * with a Started. line.
 *
 *   MC1 start labels its container
 *   MC2 stop removes a container with the label
 *   MC3 stop with no container of that name removes nothing and exits 0
 *   MC4 stop on a container without the label removes nothing, says why and exits 1
 *   MC5 the README says stop removes only a container start made
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts/measure/list-misfits/container.sh');
const README = path.join(ROOT, 'scripts/measure/list-misfits/README.md');
const LABEL = 'tapestry.measure=list-misfits';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }

const STAND_IN = `#!/bin/bash
printf '%s\\n' "$*" >> "$FAKE_LOG"
case "$1" in
  inspect)
    case "$FAKE_LABEL" in
      missing) echo "Error: No such object: \${@: -1}" >&2; exit 1 ;;
      none) echo "" ;;
      *) echo "$FAKE_LABEL" ;;
    esac ;;
  logs) echo "Started." ;;
  run) echo "c0ffee" ;;
  *) : ;;
esac
exit 0
`;

/** Runs container.sh with the stand-in docker; returns its status, output and the docker calls it made. */
function runScript(args, { label = 'list-misfits', name } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-stop-'));
  try {
    fs.writeFileSync(path.join(dir, 'docker'), STAND_IN, { mode: 0o755 });
    const log = path.join(dir, 'calls.log');
    fs.writeFileSync(log, '');
    const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_LOG: log, FAKE_LABEL: label };
    delete env.MEASURE_CONTAINER;
    if (name) env.MEASURE_CONTAINER = name;
    const r = spawnSync('bash', [SCRIPT, ...args], { env, encoding: 'utf8', timeout: 30000 });
    const calls = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean);
    return { status: r.status, stdout: r.stdout, stderr: r.stderr, calls };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('MC1 [AC1]: start runs its container with the label tapestry.measure=list-misfits', () => {
  const r = runScript(['start']);
  const run = r.calls.find((c) => c.startsWith('run '));
  assert(r.status === 0, `start exits 0; got ${r.status}: ${r.stderr}`);
  assert(run && run.includes(`--label ${LABEL}`), `docker run carries --label ${LABEL}; got ${JSON.stringify(run)}`);
});

test('MC2 [AC2]: stop on a container with the label removes it, says so and exits 0', () => {
  const r = runScript(['stop'], { label: 'list-misfits', name: 'mine' });
  assert(r.calls.includes('rm -f mine'), `docker rm -f mine is run; got ${JSON.stringify(r.calls)}`);
  assert(r.status === 0 && /mine removed/.test(r.stdout), `exits 0 and says mine removed; got ${r.status}, ${JSON.stringify(r.stdout)}`);
});

test('MC3 [AC2]: stop with no container of that name removes nothing, says so and exits 0', () => {
  const r = runScript(['stop'], { label: 'missing', name: 'gone' });
  assert(!r.calls.some((c) => c.startsWith('rm')), `no docker rm is run; got ${JSON.stringify(r.calls)}`);
  assert(r.status === 0, `exits 0; got ${r.status}: ${r.stderr}`);
  assert(/gone/.test(r.stdout + r.stderr) && /no container|nothing/i.test(r.stdout + r.stderr), `says there is no container named gone; got ${JSON.stringify(r.stdout + r.stderr)}`);
});

test('MC4 [AC2]: stop on a container without the label, or with another, removes nothing, names it on stderr and exits 1', () => {
  for (const label of ['none', 'something-else']) {
    const r = runScript(['stop'], { label, name: 'theirs' });
    assert(!r.calls.some((c) => c.startsWith('rm')), `${label}: no docker rm is run; got ${JSON.stringify(r.calls)}`);
    assert(r.status === 1, `${label}: exits 1; got ${r.status}`);
    assert(/theirs/.test(r.stderr) && /label/.test(r.stderr), `${label}: stderr names theirs and the label; got ${JSON.stringify(r.stderr)}`);
  }
  const unnamed = runScript(['stop'], { label: 'none' });
  assert(!unnamed.calls.some((c) => c.startsWith('rm')) && /list-misfits-measure/.test(unnamed.stderr), `with no name, an unlabelled list-misfits-measure is kept and named; got ${JSON.stringify([unnamed.calls, unnamed.stderr])}`);
});

test('MC5 [AC3]: the README says stop removes only a container start made', () => {
  const text = fs.readFileSync(README, 'utf8');
  assert(/stop.{0,80}only a container .{0,20}start.{0,10}made/is.test(text) || /removes only a container `start` made/.test(text), 'the README says stop removes only a container start made');
});

function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`\nmeasure-container-stop: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  const { fail } = run();
  process.exitCode = fail === 0 ? 0 : 1;
}

module.exports = { run };
