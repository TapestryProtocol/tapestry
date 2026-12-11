'use strict';
/**
 * graph-operations-first-slice #122: no write to strfry import stops its process.
 *   Story: engineering-team/stories/graph-operations-first-slice/122-no-write-to-strfry-import-stops-its-process.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/122-no-write-to-strfry-import-stops-its-process.test-plan.md
 *
 * Stack-free. Seven functions run `strfry import` and write to its standard input: four in the server, three in the
 * nip85 scripts. When the child has already exited, the write fails with EPIPE; with no listener on the stream, that
 * error stops the whole process. Each case runs in a child process of its own (this file with --case <site> <mode>),
 * so a case that stops its process is a failed test and the run goes on.
 *
 * Each function is taken from its file's own text on every run and compiled with `exec` in its scope: none of the
 * seven uses anything else from its module, and four of them aren't exported (two of the scripts run on load).
 *
 *   SW0  (guard) a Writable failing with EPIPE and no listener stops its process: the suite sees a stop as one
 *   SW1  (guard) each function is found in its file, once, and its file's exec is child_process.exec
 *   <site> real   the real exec with no strfry on PATH, over 64 KiB written: settles as a failed import, lives  [AC1-3, AC5]
 *   <site> write  stand-in: the write fails, then the exit is reported: the same                            [AC1, AC2, AC5]
 *   <site> exit   stand-in: the exit is reported, then the write fails: the same                            [AC1, AC2, AC5]
 *   <site> ok     (guard) a good import: settles as today, each event written once as one JSON line         [AC4]
 *   <site> source an error listener on child.stdin before the first write                                   [AC1, AC2]
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const NL = String.fromCharCode(10);
const REPO = path.resolve(__dirname, '..');
const RESULT = 'SW-RESULT ';
const LARGE_CHARS = 70000; // one event over a pipe's 64 KiB buffer
const RUN_EVENTS = 100; // a script's run: 100 events of 1,000 characters, over 64 KiB in all
const RUN_CHARS = 1000;

/** The seven sites. `kind` says how a failed import settles: 'server' rejects, 'script' logs and resolves. */
const SITES = {
  io: { file: 'src/api/io.js', fn: 'writeToStrfry', kind: 'server', command: 'strfry import --no-verify', okValue: '', reason: /^strfry import: Command failed/ },
  profileState: { file: 'src/api/assistant/profileState.js', fn: 'importToLocalRelay', kind: 'server', command: 'strfry import', okValue: undefined, reason: /^Command failed/, code: 127 },
  normalizeIndex: { file: 'src/api/normalize/index.js', fn: 'publishToStrfry', kind: 'server', command: 'strfry import', okValue: undefined, reason: /^strfry import failed: Command failed/ },
  normalizeHelpers: { file: 'src/api/normalize/helpers.js', fn: 'publishToStrfry', kind: 'server', command: 'strfry import', okValue: undefined, reason: /^strfry import failed: Command failed/ },
  nip85: { file: 'src/algos/nip85/publish_kind30382.js', fn: 'importToStrfry', kind: 'script', command: 'strfry import' },
  brainstormNip85: { file: 'src/algos/nip85/brainstorm-publish-kind30382.js', fn: 'importToStrfry', kind: 'script', command: 'strfry import' },
  customersNip85: { file: 'src/algos/customers/nip85/publish_kind30382.js', fn: 'importToStrfry', kind: 'script', command: 'strfry import' },
};
const SCRIPT_OK = { success: true, output: '' };

/** The text of the top-level `function <name>(` in `file`, through its closing brace at the start of a line. */
function functionText(file, name) {
  const src = fs.readFileSync(path.join(REPO, file), 'utf8');
  const head = `${NL}function ${name}(`;
  const at = src.indexOf(head);
  if (at < 0) throw new Error(`${file}: no top-level function ${name}`);
  if (src.indexOf(head, at + 1) >= 0) throw new Error(`${file}: function ${name} is defined more than once`);
  const close = src.indexOf(`${NL}}`, at + 1);
  if (close < 0) throw new Error(`${file}: function ${name} has no closing brace at the start of a line`);
  return src.slice(at + 1, close + 2);
}

/** The site's function, compiled with `exec` in its scope. */
function compile(site, exec) {
  // eslint-disable-next-line no-new-func
  return new Function('exec', `return (${functionText(site.file, site.fn)});`)(exec);
}

/* ─────────────── In the child: one case ─────────────── */

function epipe() {
  return Object.assign(new Error('write EPIPE'), { code: 'EPIPE', errno: -32, syscall: 'write' });
}

/** What exec's callback gets when /bin/sh can't find strfry. */
function exit127(command) {
  return Object.assign(new Error(`Command failed: ${command}${NL}/bin/sh: strfry: command not found${NL}`), {
    code: 127, killed: false, signal: null, cmd: command,
  });
}

/** A ChildProcess enough like exec's: a real Writable stdin, so a failed write emits 'error' as a socket's does. */
function standInExec(mode, seen) {
  const { Writable } = require('stream');
  const { EventEmitter } = require('events');
  return (command, options, callback) => {
    const cb = typeof options === 'function' ? options : callback;
    let called = false;
    const callOnce = (...args) => { if (!called) { called = true; seen.calledBack = true; cb(...args); } };
    seen.commands.push(String(command));
    const child = new EventEmitter();
    let written = '';
    child.stdin = new Writable({
      write(chunk, _enc, done) {
        written += String(chunk);
        if (mode === 'ok') { done(); return; }
        if (mode === 'write') {
          done(epipe());
          setImmediate(() => callOnce(exit127(command), '', ''));
        } else {
          callOnce(exit127(command), '', '');
          setImmediate(() => done(epipe()));
        }
      },
      final(done) {
        if (mode === 'ok') {
          seen.written.push(written);
          setImmediate(() => callOnce(null, '', ''));
        }
        done();
      },
    });
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => true;
    return child;
  };
}

function fakeEvent(i, chars) {
  return { id: `e${i}`, kind: 30382, pubkey: 'a'.repeat(64), created_at: 1765411200, tags: [['d', `p${i}`]], content: 'x'.repeat(chars), sig: 'b'.repeat(128) };
}

/** What the site's function is given: one event for a server function, a run for a script's. */
function input(site, mode) {
  if (site.kind === 'server') return [fakeEvent(0, mode === 'ok' ? 10 : LARGE_CHARS)];
  const count = mode === 'ok' ? 3 : RUN_EVENTS;
  return Array.from({ length: count }, (_, i) => fakeEvent(i, mode === 'ok' ? 10 : RUN_CHARS));
}

/** Two more turns of the event loop, so an error that comes late stops the child before it reports. */
const settle = () => new Promise((r) => setTimeout(r, 50)).then(() => new Promise((r) => setImmediate(r)));

async function runCase(siteName, mode) {
  const report = async (out) => { await settle(); process.stdout.write(`${RESULT}${JSON.stringify(out)}${NL}`); };

  if (siteName === 'SW0') {
    const { Writable } = require('stream');
    const w = new Writable({ write(_c, _e, done) { done(epipe()); } });
    w.write('x');
    return report({ alive: true });
  }

  const site = SITES[siteName];
  if (!site) throw new Error(`no site ${siteName}`);
  const seen = { commands: [], written: [], calledBack: false };
  let exec;
  if (mode === 'real') {
    process.env.PATH = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-no-strfry-'));
    exec = require('child_process').exec;
  } else if (['write', 'exit', 'ok'].includes(mode)) {
    exec = standInExec(mode, seen);
  } else {
    throw new Error(`no mode ${mode}`);
  }
  const fn = compile(site, exec);
  const events = input(site, mode);
  const arg = site.kind === 'server' ? events[0] : events;
  let outcome;
  try {
    const value = await fn(arg);
    outcome = { resolved: true, value: value === undefined ? '<undefined>' : value };
  } catch (err) {
    outcome = { rejected: true, message: String(err && err.message), code: err && err.code };
  }
  // Whether the stand-in import had called back (its exit) when the function settled: a function that settles from
  // the failed write instead would let a script go on to process.exit before the import's error is logged.
  const afterExit = seen.calledBack;
  if (mode === 'real') fs.rmdirSync(process.env.PATH);
  return report({ alive: true, afterExit, outcome, ids: events.map((e) => e.id), commands: seen.commands, written: seen.written });
}

/* ─────────────── In the parent: the tests ─────────────── */

function inChild(...args) {
  const r = spawnSync(process.execPath, [__filename, '--case', ...args], { cwd: REPO, encoding: 'utf8', timeout: 120000 });
  const line = (r.stdout || '').split(NL).find((l) => l.startsWith(RESULT));
  return { status: r.status, signal: r.signal, stderr: r.stderr || '', result: line ? JSON.parse(line.slice(RESULT.length)) : null };
}

function assertLived(name, run) {
  assert(run.result && run.result.alive, `${name}: the process stopped (exit ${run.status}${run.signal ? `, ${run.signal}` : ''}) before it reported:${NL}${run.stderr.split(NL).filter((l) => /EPIPE/.test(l)).slice(0, 3).join(NL) || run.stderr.split(NL).slice(-4).join(NL)}`);
  assert.strictEqual(run.status, 0, `${name}: exited ${run.status}`);
}

/** The site's function settled as a failed import, after the exit when the stand-in can tell, and the reason is the
 *  import's exit, not the write. */
function assertOneFailure(name, site, run, standIn) {
  assertLived(name, run);
  const { afterExit, outcome } = run.result;
  if (standIn) assert.strictEqual(afterExit, true, `${name}: settled before the import's exit was reported`);
  if (site.kind === 'server') {
    assert(outcome.rejected, `${name}: resolved ${JSON.stringify(outcome.value)} after a failed import`);
    assert(!/EPIPE/.test(outcome.message), `${name}: the reason is the failed write, not the import's exit: ${outcome.message}`);
    assert(site.reason.test(outcome.message), `${name}: the reason is not the import's exit: ${outcome.message}`);
    if (site.code !== undefined) assert.strictEqual(outcome.code, site.code, `${name}: the error's code is ${outcome.code}`);
  } else {
    assert(outcome.resolved, `${name}: rejected (${outcome.message}); a script's import resolves after a failed import`);
    assert.deepStrictEqual(outcome.value, SCRIPT_OK, `${name}: resolved ${JSON.stringify(outcome.value)}`);
    const line = run.stderr.split(NL).find((l) => l.startsWith('strfry import error:'));
    assert(line, `${name}: no error line for the import on stderr`);
    assert(line.startsWith('strfry import error: Command failed'), `${name}: the logged error is not the import's exit: ${line}`);
  }
}

function assertGoodImport(name, site, run) {
  assertLived(name, run);
  const { afterExit, outcome, ids, commands, written } = run.result;
  assert.strictEqual(afterExit, true, `${name}: settled before the import called back`);
  assert(outcome.resolved, `${name}: rejected a good import: ${outcome.message}`);
  const want = site.kind === 'server' ? (site.okValue === undefined ? '<undefined>' : site.okValue) : SCRIPT_OK;
  assert.deepStrictEqual(outcome.value, want, `${name}: resolved ${JSON.stringify(outcome.value)}`);
  assert.deepStrictEqual(commands, [site.command], `${name}: ran ${JSON.stringify(commands)}`);
  assert.strictEqual(written.length, 1, `${name}: the stand-in import was not ended once`);
  const lines = written[0].split(NL);
  assert.strictEqual(lines.pop(), '', `${name}: the last line written has no newline`);
  assert.deepStrictEqual(lines.map((l) => JSON.parse(l).id), ids, `${name}: wrote ${lines.length} lines for ${ids.length} events`);
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('SW0 (guard) a Writable failing with EPIPE and no listener stops its process', () => {
  const run = inChild('SW0', '-');
  assert(!(run.result && run.result.alive), 'SW0: the process reported alive, so the suite cannot tell a stopped process');
  assert.notStrictEqual(run.status, 0, 'SW0: exited 0');
  assert(/EPIPE/.test(run.stderr), 'SW0: no EPIPE on stderr');
});

test('SW1 (guard) each function is found in its file, once, and its exec is child_process.exec', () => {
  for (const [name, site] of Object.entries(SITES)) {
    const src = fs.readFileSync(path.join(REPO, site.file), 'utf8');
    assert(src.includes(`${NL}const { exec } = require('child_process');${NL}`), `SW1 ${name}: ${site.file} doesn't bind exec to child_process.exec at its top level`);
    const text = functionText(site.file, site.fn);
    assert(text.startsWith(`function ${site.fn}(`), `SW1 ${name}: found ${JSON.stringify(text.slice(0, 40))}`);
    assert(text.includes(`exec('${site.command}'`) || text.includes(`'${site.command}',`), `SW1 ${name}: ${site.fn} doesn't run ${site.command}`);
    assert.strictEqual(typeof compile(site, () => {}), 'function', `SW1 ${name}: didn't compile`);
  }
});

for (const [name, site] of Object.entries(SITES)) {
  const where = `${site.file} ${site.fn}`;
  const over = site.kind === 'server' ? 'one event over 64 KiB' : `a run of ${RUN_EVENTS} events over 64 KiB`;
  test(`${name} real: ${where}, the real exec with no strfry on PATH, ${over}: one failed import, the process lives`, () => {
    assertOneFailure(`${name} real`, site, inChild(name, 'real'));
  });
  test(`${name} write: ${where}, the write fails, then the exit: one failed import, the process lives`, () => {
    assertOneFailure(`${name} write`, site, inChild(name, 'write'), true);
  });
  test(`${name} exit: ${where}, the exit, then the write fails: one failed import, the process lives`, () => {
    assertOneFailure(`${name} exit`, site, inChild(name, 'exit'), true);
  });
  test(`${name} ok (guard): ${where}, a good import settles as today and writes each event once`, () => {
    assertGoodImport(`${name} ok`, site, inChild(name, 'ok'));
  });
  test(`${name} source: ${where} has an error listener on child.stdin before the first write`, () => {
    const text = functionText(site.file, site.fn);
    const listen = text.search(/child\.stdin\.on\(\s*'error'/);
    const write = text.search(/child\.stdin\.(?:write|end)\(/);
    assert(write >= 0, `${name} source: ${site.fn} no longer writes to child.stdin`);
    assert(listen >= 0, `${name} source: ${site.fn} has no error listener on child.stdin`);
    assert(listen < write, `${name} source: the error listener on child.stdin comes after the first write`);
  });
}

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}--- no write to strfry import stops its process (graph-operations-first-slice #122) ---`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}strfry-import-writes-never-stop-a-process: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  const at = process.argv.indexOf('--case');
  if (at > 0) {
    runCase(process.argv[at + 1], process.argv[at + 2]).catch((e) => { console.error(e); process.exitCode = 1; });
  } else {
    process.exitCode = 1;
    run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
  }
}

module.exports = { run };
