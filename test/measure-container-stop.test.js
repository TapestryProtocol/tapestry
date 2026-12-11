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
 *   MC6 stop with docker unreachable removes nothing, says why and exits 1
 *   MC7 stop whose docker rm fails exits non-zero and doesn't say removed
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
case "$1 $2" in
  "container inspect")
    case "$FAKE_LABEL" in
      down) echo "Cannot connect to the Docker daemon at unix:///nowhere/docker.sock. Is the docker daemon running?" >&2; exit 1 ;;
      missing) echo "Error response from daemon: No such container: \${@: -1}" >&2; exit 1 ;;
      none) echo "" ;;
      *) echo "$FAKE_LABEL" ;;
    esac ;;
  "rm -f") [ "$FAKE_RM" = fail ] && { echo "Error response from daemon: removal failed" >&2; exit 1; } ;;
  logs*) echo "Started." ;;
  run*) echo "c0ffee" ;;
  *) : ;;
esac
exit 0
`;
/** The one inspect the script may make: of a container, by this name, reading start's label key. */
function assertInspected(calls, name) {
  const inspects = calls.filter((c) => /inspect/.test(c));
  assert(inspects.length === 1 && inspects[0].startsWith('container inspect ') && inspects[0].endsWith(` ${name}`) && inspects[0].includes('"tapestry.measure"'),
    `one docker container inspect of ${name}, reading tapestry.measure; got ${JSON.stringify(inspects)}`);
}

/** Runs container.sh with the stand-in docker; returns its status, output and the docker calls it made. */
function runScript(args, { label = 'list-misfits', name, rm } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-stop-'));
  try {
    fs.writeFileSync(path.join(dir, 'docker'), STAND_IN, { mode: 0o755 });
    const log = path.join(dir, 'calls.log');
    fs.writeFileSync(log, '');
    const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_LOG: log, FAKE_LABEL: label, FAKE_RM: rm || '' };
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
  assert(run && run.includes(`--label ${LABEL}`), `docker run has --label ${LABEL}; got ${JSON.stringify(run)}`);
  assert(run.indexOf(`--label ${LABEL}`) < run.indexOf('neo4j:5.26'), `--label comes before the image, so docker reads it, not the container's command; got ${JSON.stringify(run)}`);
});

test('MC2 [AC2]: stop on a container with the label removes it, says so and exits 0', () => {
  const r = runScript(['stop'], { label: 'list-misfits', name: 'mine' });
  assertInspected(r.calls, 'mine');
  assert(r.calls.includes('rm -f mine'), `docker rm -f mine is run; got ${JSON.stringify(r.calls)}`);
  assert(r.status === 0 && /mine removed/.test(r.stdout), `exits 0 and says mine removed; got ${r.status}, ${JSON.stringify(r.stdout)}`);
});

test('MC3 [AC2]: stop with no container of that name removes nothing, says so and exits 0', () => {
  const r = runScript(['stop'], { label: 'missing', name: 'gone' });
  assert(!r.calls.some((c) => c.startsWith('rm')), `no docker rm is run; got ${JSON.stringify(r.calls)}`);
  assertInspected(r.calls, 'gone');
  assert(r.status === 0, `exits 0; got ${r.status}: ${r.stderr}`);
  assert(r.stderr === '', `stderr is quiet; got ${JSON.stringify(r.stderr)}`);
  assert(/gone/.test(r.stdout + r.stderr) && /no container|nothing/i.test(r.stdout + r.stderr), `says there is no container named gone; got ${JSON.stringify(r.stdout + r.stderr)}`);
});

test('MC4 [AC2]: stop on a container without the label, or with another, removes nothing, names it on stderr and exits 1', () => {
  for (const label of ['none', 'something-else']) {
    const r = runScript(['stop'], { label, name: 'theirs' });
    assertInspected(r.calls, 'theirs');
    assert(!r.calls.some((c) => c.startsWith('rm')), `${label}: no docker rm is run; got ${JSON.stringify(r.calls)}`);
    assert(r.status === 1, `${label}: exits 1; got ${r.status}`);
    assert(/theirs/.test(r.stderr) && /label/.test(r.stderr), `${label}: stderr names theirs and the label; got ${JSON.stringify(r.stderr)}`);
  }
  const unnamed = runScript(['stop'], { label: 'none' });
  assertInspected(unnamed.calls, 'list-misfits-measure');
  assert(!unnamed.calls.some((c) => c.startsWith('rm')) && /list-misfits-measure/.test(unnamed.stderr), `with no name, an unlabelled list-misfits-measure is kept and named; got ${JSON.stringify([unnamed.calls, unnamed.stderr])}`);
});

test('MC5 [AC3]: the README says stop removes only a container start made', () => {
  const text = fs.readFileSync(README, 'utf8');
  assert(/`stop` removes only a container `start` made/.test(text), 'the README says stop removes only a container start made');
  assert(text.includes('`tapestry.measure=list-misfits`') && /keeps any container without that label/.test(text), 'it names the label and says stop keeps any container without it');
  assert(/before `start` labelled|made before the label/.test(text) && /docker rm -f/.test(text), 'it says how to remove a container a start made before the label');
});

test('MC6: stop with docker unreachable removes nothing, says why on stderr and exits 1', () => {
  const r = runScript(['stop'], { label: 'down', name: 'mine' });
  assert(!r.calls.some((c) => c.startsWith('rm')), `no docker rm is run; got ${JSON.stringify(r.calls)}`);
  assert(r.status === 1, `exits 1; got ${r.status}`);
  assert(/mine/.test(r.stderr) && /Cannot connect/.test(r.stderr) && !/nothing removed/.test(r.stdout), `stderr names mine and docker's own error, and stdout doesn't say there was no container; got ${JSON.stringify([r.stdout, r.stderr])}`);
});

test('MC7: stop whose docker rm fails exits non-zero and doesn\'t say the container was removed', () => {
  const r = runScript(['stop'], { label: 'list-misfits', name: 'mine', rm: 'fail' });
  assert(r.calls.includes('rm -f mine'), `docker rm -f mine is tried; got ${JSON.stringify(r.calls)}`);
  assert(r.status !== 0 && !/removed/.test(r.stdout), `exits non-zero, without saying removed; got ${r.status}, ${JSON.stringify(r.stdout)}`);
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
