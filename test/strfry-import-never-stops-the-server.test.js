'use strict';
/**
 * graph-operations-first-slice #121: a strfry import that can't be written to never stops the server.
 *   Story: engineering-team/stories/graph-operations-first-slice/121-a-failed-strfry-import-never-stops-the-server.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/121-a-failed-strfry-import-never-stops-the-server.test-plan.md
 *
 * Stack-free. POST /api/strfry/publish (handlePublishEvent) runs `strfry import` and writes the event to its standard
 * input. When the child has already exited, the write fails with EPIPE; with no listener on the stream, that error
 * stops the whole process. Each case below runs in a child process of its own (this file with --case <name>), so a
 * case that stops its process is a failed test and the run goes on.
 *
 *   SE0  (guard) a Writable failing with EPIPE and no listener stops its process: the suite sees a stop as one
 *   SE1  the write fails, then the exit is reported: one failure answer, the process lives          [AC1, AC4]
 *   SE2  the exit is reported, then the write fails: the same                                       [AC1, AC4]
 *   SE3  (guard) a good import: success, the event written once, the brain-write hook run once      [AC3]
 *   SE4  the real exec with no strfry on PATH, 200 small publishes then 20 over 64 KiB: each fails, the process lives
 *                                                                                                   [AC2]
 *   SE5  by source: an error listener on child.stdin before the event is written                    [AC1]
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const NL = String.fromCharCode(10);
const REPO = path.resolve(__dirname, '..');
const PUBLISH_EVENT = path.join(REPO, 'src/api/strfry/commands/publishEvent.js');
const KEYS_MOD = path.join(REPO, 'src/utils/assistantKeys.js');
const BRAIN_MOD = path.join(REPO, 'src/api/strfry/tapestryBrainWrite.js');
const FAILED_BODY = { success: false, error: 'The event could not be saved on this relay.' };
const RESULT = 'SE-RESULT ';
const SMALL = 200;
const LARGE = 20;
const LARGE_CHARS = 70000;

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
    seen.commands.push(String(command));
    const child = new EventEmitter();
    let written = '';
    child.stdin = new Writable({
      write(chunk, _enc, done) {
        written += String(chunk);
        if (mode === 'ok') { done(); return; }
        if (mode === 'write-first') {
          done(epipe());
          setImmediate(() => cb(exit127(command), '', ''));
        } else {
          cb(exit127(command), '', '');
          setImmediate(() => done(epipe()));
        }
      },
      final(done) {
        if (mode === 'ok') {
          seen.written.push(written);
          setImmediate(() => cb(null, '', ''));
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

function signedEvent(content = 'story 121') {
  const { generateSecretKey, finalizeEvent } = require('nostr-tools');
  return finalizeEvent({ kind: 1, created_at: Math.floor(Date.now() / 1000), tags: [], content }, generateSecretKey());
}

function fakeRes() {
  const res = { answers: [], statusCode: 200, headersSent: false };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.answers.push({ status: res.statusCode, body }); res.headersSent = true; return res; };
  res.end = () => { res.answers.push({ status: res.statusCode, ended: true }); res.headersSent = true; return res; };
  return res;
}

/** Load a fresh publishEvent.js with the brain-write hook and the key store stood in for. */
function loadHandler(seen) {
  const stub = (file, exports) => {
    const full = require.resolve(file);
    require.cache[full] = { id: full, filename: full, loaded: true, exports };
  };
  stub(BRAIN_MOD, { maybeBrainWriteTapestry: async () => { seen.brainWrites++; return null; }, isOwnedTapestryEvent: () => false });
  stub(KEYS_MOD, { getOwnerAssistantKeys: async () => null, getAssistantKeys: async () => null, getOwnerAssistantPubkey: () => null });
  delete require.cache[require.resolve(PUBLISH_EVENT)];
  return require(PUBLISH_EVENT).handlePublishEvent;
}

async function publishOnce(handle, content) {
  const event = signedEvent(content);
  const res = fakeRes();
  await handle({ method: 'POST', path: '/api/strfry/publish', headers: {}, session: {}, body: { event, signAs: 'client' } }, res);
  return { event, answers: res.answers };
}

/** Two more turns of the event loop, so an error that comes late stops the child before it reports. */
const settle = () => new Promise((r) => setTimeout(r, 50)).then(() => new Promise((r) => setImmediate(r)));

async function runCase(name) {
  const seen = { commands: [], written: [], brainWrites: 0 };
  const report = async (out) => { await settle(); process.stdout.write(`${RESULT}${JSON.stringify(out)}${NL}`); };

  if (name === 'SE0') {
    const { Writable } = require('stream');
    const w = new Writable({ write(_c, _e, done) { done(epipe()); } });
    w.write('x');
    return report({ alive: true });
  }

  if (name === 'SE4') {
    process.env.PATH = fs.mkdtempSync(path.join(os.tmpdir(), 'se4-no-strfry-'));
    const handle = loadHandler(seen);
    const answers = [];
    for (let i = 0; i < SMALL; i++) answers.push(...(await publishOnce(handle)).answers);
    // Larger than a pipe's buffer (64 KiB), so the event is written in parts and the part after the shell's exit
    // fails with EPIPE every time; a small one fails only when the shell has exited before it is written.
    for (let i = 0; i < LARGE; i++) answers.push(...(await publishOnce(handle, 'x'.repeat(LARGE_CHARS))).answers);
    return report({ alive: true, answers, brainWrites: seen.brainWrites });
  }

  const mode = { SE1: 'write-first', SE2: 'exit-first', SE3: 'ok' }[name];
  if (!mode) throw new Error(`no case ${name}`);
  require('child_process').exec = standInExec(mode, seen);
  const handle = loadHandler(seen);
  const { event, answers } = await publishOnce(handle);
  return report({ alive: true, answers, eventId: event.id, commands: seen.commands, written: seen.written, brainWrites: seen.brainWrites });
}

/* ─────────────── In the parent: the tests ─────────────── */

function inChild(name) {
  const r = spawnSync(process.execPath, [__filename, '--case', name], { cwd: REPO, encoding: 'utf8', timeout: 120000 });
  const line = (r.stdout || '').split(NL).find((l) => l.startsWith(RESULT));
  return { status: r.status, signal: r.signal, stderr: r.stderr || '', result: line ? JSON.parse(line.slice(RESULT.length)) : null };
}

function assertLived(name, run) {
  assert(run.result && run.result.alive, `${name}: the process stopped (exit ${run.status}${run.signal ? `, ${run.signal}` : ''}) before it reported:${NL}${run.stderr.split(NL).filter((l) => /EPIPE/.test(l)).slice(0, 3).join(NL) || run.stderr.split(NL).slice(-4).join(NL)}`);
  assert.strictEqual(run.status, 0, `${name}: exited ${run.status}`);
}

function assertOneFailure(name, run) {
  assertLived(name, run);
  const { answers, brainWrites } = run.result;
  assert.strictEqual(answers.length, 1, `${name}: answered ${answers.length} times, not once`);
  assert.deepStrictEqual(answers[0], { status: 200, body: FAILED_BODY }, `${name}: answered ${JSON.stringify(answers[0])}`);
  assert.strictEqual(brainWrites, 0, `${name}: the brain-write hook ran after a failed import`);
  const line = run.stderr.split(NL).find((l) => l.startsWith('[failure] publish import:'));
  assert(line, `${name}: no failure line for the import on stderr`);
  assert(line.startsWith('[failure] publish import: exit 127 '), `${name}: the failure's reason is not the import's exit: ${line}`);
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('SE0 (guard) a Writable failing with EPIPE and no listener stops its process', () => {
  const run = inChild('SE0');
  assert(!(run.result && run.result.alive), 'SE0: the process reported alive, so the suite cannot tell a stopped process');
  assert.notStrictEqual(run.status, 0, 'SE0: exited 0');
  assert(/EPIPE/.test(run.stderr), 'SE0: no EPIPE on stderr');
});

test('SE1 the write fails, then the exit is reported: one failure answer, the process lives', () => {
  assertOneFailure('SE1', inChild('SE1'));
});

test('SE2 the exit is reported, then the write fails: one failure answer, the process lives', () => {
  assertOneFailure('SE2', inChild('SE2'));
});

test('SE3 (guard) a good import answers success and writes the event once', () => {
  const run = inChild('SE3');
  assertLived('SE3', run);
  const { answers, eventId, commands, written, brainWrites } = run.result;
  assert.strictEqual(answers.length, 1, `SE3: answered ${answers.length} times`);
  assert.strictEqual(answers[0].status, 200);
  assert.strictEqual(answers[0].body.success, true, `SE3: answered ${JSON.stringify(answers[0].body)}`);
  assert.strictEqual(answers[0].body.event.id, eventId);
  assert.deepStrictEqual(commands, ['strfry import']);
  assert.strictEqual(written.length, 1, 'SE3: the stand-in import was not ended once');
  const lines = written[0].split(NL);
  assert.strictEqual(lines.length, 2, `SE3: wrote ${JSON.stringify(written[0])}, not one line`);
  assert.strictEqual(lines[1], '');
  assert.strictEqual(JSON.parse(lines[0]).id, eventId);
  assert.strictEqual(brainWrites, 1, `SE3: the brain-write hook ran ${brainWrites} times`);
});

test('SE4 the real exec with no strfry on PATH: 200 small publishes and 20 over 64 KiB each fail, the process lives', () => {
  const run = inChild('SE4');
  assertLived('SE4', run);
  const { answers, brainWrites } = run.result;
  assert.strictEqual(answers.length, SMALL + LARGE, `SE4: ${answers.length} answers for ${SMALL + LARGE} publishes`);
  answers.forEach((a, i) => assert.deepStrictEqual(a, { status: 200, body: FAILED_BODY }, `SE4: publish ${i + 1} answered ${JSON.stringify(a)}`));
  assert.strictEqual(brainWrites, 0);
});

test('SE5 by source: child.stdin has an error listener before the event is written', () => {
  const src = fs.readFileSync(PUBLISH_EVENT, 'utf8');
  const listen = src.search(/child\.stdin\.on\(\s*'error'/);
  const write = src.search(/child\.stdin\.(?:write|end)\(\s*eventJson/);
  assert(write >= 0, 'SE5: publishEvent.js no longer writes eventJson to child.stdin');
  assert(listen >= 0, 'SE5: publishEvent.js has no error listener on child.stdin');
  assert(listen < write, 'SE5: the error listener on child.stdin comes after the write');
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}--- a failed strfry import never stops the server (graph-operations-first-slice #121) ---`);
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
  console.log(`${NL}strfry-import-never-stops-the-server: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  const at = process.argv.indexOf('--case');
  if (at > 0) {
    runCase(process.argv[at + 1]).catch((e) => { console.error(e); process.exitCode = 1; });
  } else {
    process.exitCode = 1;
    run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
  }
}

module.exports = { run };
