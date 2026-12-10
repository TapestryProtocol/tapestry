'use strict';
/**
 * Story security-auth-exposure #14: a failure answer is a fixed sentence. The helper (AC-1, AC-7).
 *   Story: engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md
 *   Plan:  engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md (Decisions 2, 3, 5)
 *
 * src/lib/answer-failure.js exports reasonOf, logFailure, answerFailure and answerOutput. Each kind of error gets a
 * reason from the closed list; the line logFailure writes holds none of the error's message, cmd, spawnargs, stdout or
 * stderr; a label that is not a fixed lower-case string is refused. The child-process failures here are real ones,
 * started by this test, as story 13's suite does: a missing program, a non-zero exit with stderr, a timeout, a signal,
 * output over the limit.
 *
 * Stack-free: no Neo4j, no strfry, no network beyond a refused connection to 127.0.0.1.
 */

const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const util = require('util');
const cp = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const HELPER = path.join(ROOT, 'src/lib/answer-failure.js');
const NL = '\n';
const NODE = process.execPath;

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

function helper() {
  if (!fs.existsSync(HELPER)) throw new Error('src/lib/answer-failure.js does not exist yet');
  return require(HELPER);
}

const MARK = `Mk${crypto.randomBytes(10).toString('hex')}`;

/** What fn writes to stderr and stdout while it runs (sync or async): { value, err, out }. */
async function capture(fn) {
  const err = [];
  const out = [];
  const realErr = process.stderr.write;
  const realOut = process.stdout.write;
  process.stderr.write = function write(chunk, ...rest) { err.push(String(chunk)); const cb = rest.find((x) => typeof x === 'function'); if (cb) cb(); return true; };
  process.stdout.write = function write(chunk, ...rest) { out.push(String(chunk)); const cb = rest.find((x) => typeof x === 'function'); if (cb) cb(); return true; };
  try {
    const value = await fn();
    return { value, err: err.join(''), out: out.join('') };
  } finally {
    process.stderr.write = realErr;
    process.stdout.write = realOut;
  }
}

/** The error a promise rejects with, or a function throws. */
async function failureOf(fn) {
  try { await fn(); } catch (e) { return e; }
  throw new Error('it did not fail');
}

const execFile = util.promisify(cp.execFile);
const exec = util.promisify(cp.exec);

/* real failing child processes, each with the marker in its command line and stderr */
const FAILURES = {
  'not installed': () => failureOf(() => execFile(`fa-no-such-program-${MARK}`, [MARK])),
  'exit 3': () => failureOf(() => execFile(NODE, ['-e', 'process.stderr.write(process.argv[1] + " err\\n"); process.exit(3)', MARK])),
  'exit 4 (exec, shell)': () => failureOf(() => exec(`"${NODE}" -e "process.stderr.write('${MARK} err'); process.exit(4)" ${MARK}`)),
  'timed out': () => failureOf(() => execFile(NODE, ['-e', 'setTimeout(() => {}, 20000)', MARK], { timeout: 300 })),
  'output too large': () => failureOf(() => execFile(NODE, ['-e', 'process.stdout.write(process.argv[1].repeat(4000))', MARK], { maxBuffer: 1000 })),
  'killed by SIGTERM': () => failureOf(() => execFile(NODE, ['-e', 'process.stderr.write(process.argv[1]); process.kill(process.pid, "SIGTERM"); setTimeout(() => {}, 5000)', MARK])),
  'exit 5 (execSync)': () => failureOf(() => cp.execSync(`"${NODE}" -e "process.stderr.write('${MARK}'); process.exit(5)" ${MARK}`, { stdio: 'pipe' })),
};
const EXPECTED = {
  'not installed': 'not installed',
  'exit 3': 'exit 3',
  'exit 4 (exec, shell)': 'exit 4',
  'timed out': 'timed out',
  'output too large': 'output too large',
  'killed by SIGTERM': 'killed by SIGTERM',
  'exit 5 (execSync)': 'exit 5',
};

function sysError(code, message) {
  const e = new Error(message || `${code}: ${MARK}`);
  e.code = code;
  e.errno = -1;
  e.syscall = 'connect';
  return e;
}

/* ─────────────── AC-1: the exports ─────────────── */

test('AC-1 src/lib/answer-failure.js exports reasonOf, logFailure, answerFailure and answerOutput', () => {
  const h = helper();
  for (const name of ['reasonOf', 'logFailure', 'answerFailure', 'answerOutput']) assert(typeof h[name] === 'function', `${name} is not exported`);
});

/* ─────────────── AC-1: the closed list of reasons ─────────────── */

for (const [kind, make] of Object.entries(FAILURES)) {
  test(`AC-1 a real child process that fails (${kind}) gets the reason "${EXPECTED[kind]}"`, async () => {
    const err = await make();
    assert(JSON.stringify({ m: err.message, c: err.cmd, s: err.stderr }).includes(MARK) || String(err.message).includes(MARK), `the ${kind} failure does not carry the marker; the setup is wrong`);
    const { reasonOf } = helper();
    assert(reasonOf(err) === EXPECTED[kind], `reasonOf gave ${JSON.stringify(reasonOf(err))}`);
  });
}

test("AC-1 a CypherShellError gets its own reason", () => {
  const { CypherShellError } = require(path.join(ROOT, 'src/lib/cypher-shell.js'));
  const { reasonOf } = helper();
  for (const reason of ['Neo4j unreachable', 'sign-in refused', 'timed out', 'exit 1']) {
    const e = new CypherShellError('fa read', reason, { exitCode: 1 });
    assert(reasonOf(e) === reason, `${reason}: reasonOf gave ${JSON.stringify(reasonOf(e))}`);
  }
});

test('AC-1 a Neo4j driver error gets sign-in refused, Neo4j unreachable or database error, by its code', () => {
  const neo4j = require(path.join(ROOT, 'node_modules/neo4j-driver'));
  const { reasonOf } = helper();
  const cases = [
    ['Neo.ClientError.Security.Unauthorized', 'sign-in refused'],
    [neo4j.error.SERVICE_UNAVAILABLE, 'Neo4j unreachable'],
    ['Neo.ClientError.Statement.SyntaxError', 'database error'],
    ['Neo.TransientError.General.DatabaseUnavailable', 'database error'],
  ];
  for (const [code, want] of cases) {
    const e = new neo4j.Neo4jError(`bolt://${MARK}:7687 MATCH (n {x: '${MARK}'})`, code);
    assert(reasonOf(e) === want, `${code}: reasonOf gave ${JSON.stringify(reasonOf(e))}`);
  }
});

test('AC-1 a missing file gets "file missing", and a refused one "not permitted"', async () => {
  const { reasonOf } = helper();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'answer-failure-'));
  try {
    const missing = await failureOf(() => fs.readFileSync(path.join(dir, 'absent.json')));
    assert(missing.code === 'ENOENT', 'the setup did not give ENOENT');
    assert(reasonOf(missing) === 'file missing', `ENOENT: reasonOf gave ${JSON.stringify(reasonOf(missing))}`);
    const asyncMissing = await failureOf(() => fs.promises.readFile(path.join(dir, 'absent.json')));
    assert(reasonOf(asyncMissing) === 'file missing', `ENOENT (promise): reasonOf gave ${JSON.stringify(reasonOf(asyncMissing))}`);
    for (const code of ['EACCES', 'EPERM']) {
      const e = sysError(code);
      e.syscall = 'open';
      assert(reasonOf(e) === 'not permitted', `${code}: reasonOf gave ${JSON.stringify(reasonOf(e))}`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AC-1 a network error gets "unreachable": a real refused connection, and ENOTFOUND, ETIMEDOUT, ECONNRESET', async () => {
  const { reasonOf } = helper();
  const server = net.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  await new Promise((r) => server.close(r));
  const refused = await new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port });
    s.on('error', resolve);
    s.on('connect', () => { s.destroy(); resolve(null); });
  });
  assert(refused && refused.code === 'ECONNREFUSED', 'the setup did not give ECONNREFUSED');
  assert(reasonOf(refused) === 'unreachable', `ECONNREFUSED: reasonOf gave ${JSON.stringify(reasonOf(refused))}`);
  for (const code of ['ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET']) {
    assert(reasonOf(sysError(code)) === 'unreachable', `${code}: reasonOf gave ${JSON.stringify(reasonOf(sysError(code)))}`);
  }
});

test('AC-1 anything else gets "unexpected"', () => {
  const { reasonOf } = helper();
  const odd = [new TypeError(`Cannot read properties of undefined (reading '${MARK}')`), new Error(MARK), `${MARK}`, null, undefined, {}, 42, Object.assign(new Error(MARK), { code: `E${MARK}` })];
  for (const e of odd) assert(reasonOf(e) === 'unexpected', `${String(e && e.message || e)}: reasonOf gave ${JSON.stringify(reasonOf(e))}`);
});

/* ─────────────── AC-1, AC-7: the log line ─────────────── */

test('AC-1 logFailure writes one stderr line with the label and the reason, and returns the reason', async () => {
  const { logFailure } = helper();
  const err = await FAILURES['exit 3']();
  const got = await capture(() => logFailure('fa scan', err));
  assert(got.value === 'exit 3', `logFailure returned ${JSON.stringify(got.value)}`);
  assert(got.out === '', `logFailure wrote to stdout: ${JSON.stringify(got.out)}`);
  const lines = got.err.split(NL).filter((l) => l.trim());
  assert(lines.length >= 1 && got.err.includes('fa scan') && got.err.includes('exit 3'), `the line: ${JSON.stringify(got.err)}`);
});

for (const [kind, make] of Object.entries(FAILURES)) {
  test(`AC-1/AC-7 the line logFailure writes holds none of message, cmd, spawnargs, stdout or stderr (${kind})`, async () => {
    const { logFailure } = helper();
    const err = await make();
    const got = await capture(() => logFailure('fa run', err));
    assert(!got.err.includes(MARK) && !got.out.includes(MARK), `the marker is in the log: ${JSON.stringify(got.err.slice(0, 300))}`);
    assert(!got.err.includes('Command failed'), `"Command failed" is in the log: ${JSON.stringify(got.err.slice(0, 300))}`);
  });
}

test('AC-1 the line holds the error name and code and at most 8 stack frames, without the message', async () => {
  const { logFailure } = helper();
  const deep = (n) => (n === 0 ? (() => { const e = new Error(`${MARK}\n    at fake (/srv/${MARK}.js:1:1)`); e.code = 'EFA'; throw e; })() : deep(n - 1));
  const err = await failureOf(() => deep(20));
  const got = await capture(() => logFailure('fa deep', err));
  assert(!got.err.includes(MARK), `the message is in the log: ${JSON.stringify(got.err.slice(0, 300))}`);
  assert(got.err.includes('Error') && got.err.includes('EFA'), `no name or code: ${JSON.stringify(got.err.slice(0, 300))}`);
  const frames = got.err.split(NL).filter((l) => /^\s*at\s/.test(l) || /\bat\s.+:\d+:\d+/.test(l));
  assert(frames.length >= 1 && frames.length <= 8, `${frames.length} frame line(s)`);
});

test('AC-1 a system error adds its syscall and path', async () => {
  const { logFailure } = helper();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'answer-failure-'));
  try {
    const err = await failureOf(() => fs.readFileSync(path.join(dir, 'absent.json')));
    const got = await capture(() => logFailure('fa read', err));
    assert(got.err.includes('open') && got.err.includes(path.join(dir, 'absent.json')), `no syscall or path: ${JSON.stringify(got.err)}`);
    assert(got.err.includes('file missing'), `no reason: ${JSON.stringify(got.err)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AC-1 a label that is not a fixed lower-case string is refused, by logFailure and answerFailure', async () => {
  const { logFailure, answerFailure } = helper();
  const err = new Error(MARK);
  const res = fakeRes();
  for (const label of ['Fa Scan', 'fa_scan', 'fa; rm', `fa ${MARK}\n`, '', 'fa/scan', 42, null, undefined]) {
    const a = await capture(() => failureOf(() => logFailure(label, err)));
    assert(a.value instanceof TypeError, `logFailure(${JSON.stringify(label)}) did not throw a TypeError`);
    const b = await capture(() => failureOf(() => answerFailure(res, err, { label })));
    assert(b.value instanceof TypeError, `answerFailure with label ${JSON.stringify(label)} did not throw a TypeError`);
  }
  assert(res.sent.length === 0, 'a refused label still sent an answer');
});

/* ─────────────── AC-1: the answer ─────────────── */

function fakeRes() {
  return {
    statusCode: 200,
    sent: [],
    headersSent: false,
    status(n) { this.statusCode = n; return this; },
    json(b) { this.sent.push({ status: this.statusCode, body: b }); this.headersSent = true; return this; },
    send(b) { this.sent.push({ status: this.statusCode, body: b }); this.headersSent = true; return this; },
  };
}

test('AC-1 answerFailure answers status 500 by default with the body as given, adding nothing', async () => {
  const { answerFailure } = helper();
  const err = await FAILURES['exit 3']();
  const res = fakeRes();
  const body = { success: false, error: 'Could not count the events.' };
  const got = await capture(() => answerFailure(res, err, { label: 'fa count', body }));
  assert(res.sent.length === 1, `${res.sent.length} answer(s)`);
  assert(res.sent[0].status === 500, `status ${res.sent[0].status}`);
  assert(JSON.stringify(res.sent[0].body) === JSON.stringify(body), `the body changed: ${JSON.stringify(res.sent[0].body)}`);
  assert(!got.err.includes(MARK) && got.err.includes('fa count'), `the log: ${JSON.stringify(got.err.slice(0, 300))}`);
});

test('AC-1 answerFailure takes a status, including 200, and a body built from the reason', async () => {
  const { answerFailure } = helper();
  const err = await FAILURES['timed out']();
  const res = fakeRes();
  await capture(() => answerFailure(res, err, { label: 'fa stats', status: 200, body: (reason) => ({ success: false, error: 'Could not read the relay.', reason }) }));
  assert(res.sent.length === 1 && res.sent[0].status === 200, JSON.stringify(res.sent));
  assert(JSON.stringify(res.sent[0].body) === JSON.stringify({ success: false, error: 'Could not read the relay.', reason: 'timed out' }), JSON.stringify(res.sent[0].body));
  assert(!JSON.stringify(res.sent).includes(MARK), 'the marker is in the answer');
});

test('AC-1 answerOutput answers stdout with the body and never stderr', async () => {
  const { answerOutput } = helper();
  const res = fakeRes();
  await capture(() => answerOutput(res, `fa output ${MARK}`, { success: true }));
  assert(res.sent.length === 1, `${res.sent.length} answer(s)`);
  const text = JSON.stringify(res.sent[0].body);
  assert(text.includes(`fa output ${MARK}`) && text.includes('"success":true'), `the answer: ${text}`);
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}--- failure answers: the helper (epic security-auth-exposure, Story 14) ---`);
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
  console.log(`${NL}answer-failure: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
