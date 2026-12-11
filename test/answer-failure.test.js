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

// The cypher-shell helper and its CypherShellError were retired in story 28: an error of that name is read like any
// other, and only a FixedFailure keeps the reason it carries.
test("AC-1 a FixedFailure gets its own reason, and an error named CypherShellError gets unexpected", () => {
  const { reasonOf } = helper();
  for (const reason of ['Neo4j unreachable', 'sign-in refused', 'timed out', 'exit 1']) {
    const fixed = Object.assign(new Error('fa'), { name: 'FixedFailure', reason });
    assert(reasonOf(fixed) === reason, `${reason}: reasonOf gave ${JSON.stringify(reasonOf(fixed))} for a FixedFailure`);
    const retired = Object.assign(new Error('fa'), { name: 'CypherShellError', reason });
    assert(reasonOf(retired) === 'unexpected', `${reason}: reasonOf gave ${JSON.stringify(reasonOf(retired))} for an error named CypherShellError`);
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

// Story security-auth-exposure #22 (ADR 0010 Decision 7): the two rows added to ADR 0008 Decision 3's table, and
// fixedFailure.
test('AC-1 a Neo4j driver error whose transaction timed out gets timed out', () => {
  const neo4j = require(path.join(ROOT, 'node_modules/neo4j-driver'));
  const { reasonOf } = helper();
  for (const code of ['Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration', 'Neo.ClientError.Transaction.TransactionTimedOut']) {
    const e = new neo4j.Neo4jError(`bolt://${MARK}:7687 MATCH (n {x: '${MARK}'})`, code);
    assert(reasonOf(e) === 'timed out', `${code}: reasonOf gave ${JSON.stringify(reasonOf(e))}`);
  }
  const other = new neo4j.Neo4jError(`bolt://${MARK}:7687`, 'Neo.ClientError.Transaction.TransactionNotFound');
  assert(reasonOf(other) === 'database error', `another transaction error: reasonOf gave ${JSON.stringify(reasonOf(other))}`);
});

test('AC-1 a FixedFailure gets its own reason, and one whose reason is off the list gets unexpected', () => {
  const neo4j = require(path.join(ROOT, 'node_modules/neo4j-driver'));
  const h = helper();
  assert(typeof h.fixedFailure === 'function', 'answer-failure.js exports no fixedFailure');
  const cases = [
    [new neo4j.Neo4jError(`bolt://${MARK}:7687`, neo4j.error.SERVICE_UNAVAILABLE), 'Neo4j unreachable'],
    [new neo4j.Neo4jError(`bolt://${MARK}:7687`, 'Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration'), 'timed out'],
    [new Error(`fa ${MARK}`), 'unexpected'],
  ];
  for (const [err, want] of cases) {
    const f = h.fixedFailure('fa import', err);
    assert(h.reasonOf(f) === want, `a FixedFailure of ${want}: reasonOf gave ${JSON.stringify(h.reasonOf(f))}`);
  }
  const named = Object.assign(new Error('fa'), { name: 'FixedFailure', reason: `fa ${MARK}` });
  assert(h.reasonOf(named) === 'unexpected', `an error named FixedFailure with a free-text reason: ${JSON.stringify(h.reasonOf(named))}`);
});

test('fixedFailure builds its message from the label and the reason, with label, reason and a short code as its only own properties, and refuses a label that is not fixed', async () => {
  const neo4j = require(path.join(ROOT, 'node_modules/neo4j-driver'));
  const h = helper();
  assert(typeof h.fixedFailure === 'function', 'answer-failure.js exports no fixedFailure');
  const driverErr = new neo4j.Neo4jError(`bolt://${MARK}:7687 MATCH (n {x: '${MARK}'})`, neo4j.error.SERVICE_UNAVAILABLE);
  driverErr.cause = new Error(MARK);
  const got = await capture(() => h.fixedFailure('fa import', driverErr));
  const f = got.value;
  assert(got.err === '' && got.out === '', `fixedFailure wrote to the log: ${JSON.stringify(got.err + got.out)}`);
  assert(f instanceof Error && f.name === 'FixedFailure', `the error is ${f && f.name}`);
  assert(f.message === 'fa import failed: Neo4j unreachable', `the message is ${JSON.stringify(f.message)}`);
  assert(JSON.stringify(Object.keys(f).sort()) === JSON.stringify(['code', 'label', 'reason']), `its own properties: ${JSON.stringify(Object.keys(f))}`);
  assert(f.label === 'fa import' && f.reason === 'Neo4j unreachable' && f.code === 'ServiceUnavailable', `its fields: ${JSON.stringify(Object.assign({}, f))}`);
  assert(f.cause === undefined, 'it has a cause');
  const text = `${f.stack}\n${util.inspect(f)}\n${JSON.stringify(f)}`;
  assert(!text.includes(MARK), 'the error holds text from the error it replaces');
  // A code longer than 60 characters, or one that is not a short word, is left off.
  const long = h.fixedFailure('fa import', new neo4j.Neo4jError(MARK, 'Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration'));
  assert(JSON.stringify(Object.keys(long).sort()) === JSON.stringify(['label', 'reason']) && long.message === 'fa import failed: timed out', `a long code: ${JSON.stringify({ keys: Object.keys(long), m: long.message })}`);
  const odd = h.fixedFailure('fa import', Object.assign(new Error(MARK), { code: `E ${MARK}` }));
  assert(!('code' in odd) && odd.message === 'fa import failed: unexpected', `a code with a space: ${JSON.stringify(Object.assign({}, odd))}`);
  // The reason is checked against the closed list: an error that only says it is one of ours keeps its text out.
  for (const name of ['CypherShellError', 'FixedFailure']) {
    const posed = h.fixedFailure('fa import', Object.assign(new Error('x'), { name, reason: `fa ${MARK}` }));
    const seen = `${posed.message}\n${posed.stack}\n${util.inspect(posed)}\n${JSON.stringify(posed)}`;
    assert(posed.message === 'fa import failed: unexpected' && posed.reason === 'unexpected', `an error named ${name} with a free-text reason: ${JSON.stringify(posed.message)}`);
    assert(!seen.includes(MARK), `an error named ${name}: its free-text reason is in the new error`);
  }
  for (const label of ['Fa Import', '', 'fa\nimport', `a${'b'.repeat(61)}`, 7, null]) {
    let threw = null;
    try { h.fixedFailure(label, driverErr); } catch (e) { threw = e; }
    assert(threw instanceof TypeError, `the label ${JSON.stringify(label)} was taken`);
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

/* ─────────────── Review round 1: the closed list is one pattern (finding 7) ─────────────── */

test('R7 the closed list is one exported pattern, and every reason the helper gives matches it', async () => {
  const h = helper();
  assert(h.REASON instanceof RegExp, 'answer-failure.js does not export REASON, the closed list as one pattern');
  const good = ['not installed', 'timed out', 'output too large', 'exit 1', 'exit 255', 'killed by SIGTERM', 'sign-in refused', 'Neo4j unreachable', 'database error', 'file missing', 'not permitted', 'unreachable', 'unexpected'];
  for (const r of good) assert(h.REASON.test(r), `REASON refuses ${JSON.stringify(r)}`);
  for (const r of [`exit ${MARK}`, 'exit 1.5', 'exit -2', `killed by ${MARK}`, 'killed by SIG TERM', `unexpected ${MARK}`, '', 'Timed out']) {
    assert(!h.REASON.test(r), `REASON accepts ${JSON.stringify(r)}`);
  }
  for (const [kind, make] of Object.entries(FAILURES)) {
    const got = h.reasonOf(await make());
    assert(h.REASON.test(got), `${kind}: ${JSON.stringify(got)} does not match REASON`);
  }
});

test('R7 an error with a free-text reason gets "unexpected", one named CypherShellError or FixedFailure too', () => {
  const { reasonOf } = helper();
  const plain = Object.assign(new Error('fa'), { reason: `fa ${MARK}` });
  assert(reasonOf(plain) === 'unexpected', `a plain error's reason: ${JSON.stringify(reasonOf(plain))}`);
  const named = Object.assign(new Error('fa'), { name: 'CypherShellError', reason: `fa ${MARK}` });
  assert(reasonOf(named) === 'unexpected', `an error named CypherShellError: ${JSON.stringify(reasonOf(named))}`);
  const fixed = Object.assign(new Error('fa'), { name: 'FixedFailure', reason: `fa ${MARK}` });
  assert(reasonOf(fixed) === 'unexpected', `a FixedFailure with a free-text reason: ${JSON.stringify(reasonOf(fixed))}`);
});

test('R7 a child error whose signal is not a signal name, or whose status is not a whole number, gets "unexpected"', () => {
  const { reasonOf } = helper();
  const child = (extra) => Object.assign(new Error(`Command failed: fa ${MARK}`), { cmd: `fa ${MARK}`, killed: false }, extra);
  for (const signal of [`SIG ${MARK}`, MARK, 'sigterm']) {
    const got = reasonOf(child({ code: null, signal }));
    assert(got === 'unexpected', `signal ${JSON.stringify(signal)}: ${JSON.stringify(got)}`);
  }
  for (const code of [1.5, -2]) {
    const got = reasonOf(child({ code }));
    assert(got === 'unexpected', `status ${code}: ${JSON.stringify(got)}`);
  }
});

/* ─────────────── Review round 1: the frames (finding 8) ─────────────── */

const LINE_AT = (fn, file) => `    at ${fn} (${path.join(ROOT, file)}:1:2)`;

test('R8 a message line shaped like a frame under the checkout is not logged', async () => {
  const { logFailure } = helper();
  const e = new Error(`fa\n${LINE_AT(MARK, `src/${MARK}.js`)}`);
  const got = await capture(() => logFailure('fa frames', e));
  assert(!got.err.includes(MARK), `the log holds the message's line: ${JSON.stringify(got.err.slice(0, 400))}`);
});

test('R8 the same with the error renamed after its stack was read', async () => {
  const { logFailure } = helper();
  const e = new Error(`fa\n${LINE_AT(MARK, `src/${MARK}.js`)}`);
  // Read first, so the stack keeps the old name and framesOf takes its second cut (on Node 22 and 24 a stack read
  // after the rename starts with the new name).
  void e.stack;
  e.name = 'FaRenamed';
  const got = await capture(() => logFailure('fa frames', e));
  assert(!got.err.includes(MARK), `the log holds the message's line: ${JSON.stringify(got.err.slice(0, 400))}`);
});

test('R8 the same with the message replaced after the stack was read, or the stack assigned', async () => {
  const { logFailure } = helper();
  const e = new Error(`fa\n${LINE_AT(MARK, `src/${MARK}.js`)}`);
  void e.stack;
  e.message = 'fa other';
  const a = await capture(() => logFailure('fa frames', e));
  assert(!a.err.includes(MARK), `message replaced: ${JSON.stringify(a.err.slice(0, 400))}`);
  const f = new Error('fa');
  f.stack = `Error: fa old\n${LINE_AT(MARK, `src/${MARK}.js`)}\n${LINE_AT('faInside', 'src/lib/answer-failure.js')}`;
  const b = await capture(() => logFailure('fa frames', f));
  assert(!b.err.includes(MARK), `stack assigned: ${JSON.stringify(b.err.slice(0, 400))}`);
});

test('R8 a stack of 20 frames logs exactly 8', async () => {
  const { logFailure } = helper();
  const deep = (n) => (n === 0 ? (() => { throw new Error('fa deep'); })() : deep(n - 1));
  const err = await failureOf(() => deep(20));
  const got = await capture(() => logFailure('fa deep', err));
  const at = got.err.indexOf(' at ');
  assert(at >= 0, `no frames: ${JSON.stringify(got.err.slice(0, 300))}`);
  const frames = got.err.slice(at + 4).trim().split(' | ');
  assert(frames.length === 8, `${frames.length} frame(s): ${JSON.stringify(got.err.slice(0, 600))}`);
});

test('R8 a frame from outside the checkout, or with an odd function slot, is not logged as it is', async () => {
  const { logFailure } = helper();
  const e = new Error('fa');
  e.stack = [
    'Error: fa',
    `    at faOutside (/srv/${MARK}/x.js:1:2)`,
    `    at faNodeModule (${path.join(ROOT, 'node_modules', MARK, 'x.js')}:1:2)`,
    LINE_AT(`fa{${MARK}}`, 'src/lib/answer-failure.js'),
    LINE_AT('faInside', 'src/lib/answer-failure.js'),
  ].join('\n');
  const got = await capture(() => logFailure('fa frames', e));
  assert(!got.err.includes(MARK), `the log holds an outside frame or a function slot: ${JSON.stringify(got.err.slice(0, 400))}`);
  assert(got.err.includes('faInside (src/lib/answer-failure.js:1:2)') && got.err.includes('<anonymous> (src/lib/answer-failure.js:1:2)'), `the inside frames: ${JSON.stringify(got.err.slice(0, 400))}`);
});

/* ─────────────── Review round 1: the path, the name and the code (finding 9) ─────────────── */

test('R9 a path with a newline, an escape character or 300 characters is not logged', async () => {
  const { logFailure } = helper();
  for (const p of [`/srv/fa\n${MARK}`, `/srv/fa\u001b[31m${MARK}`, `/srv/fa ${MARK}`, `/srv/${MARK}${'a'.repeat(300)}`]) {
    const e = Object.assign(new Error(`ENOENT ${MARK}`), { code: 'ENOENT', errno: -2, syscall: 'open', path: p });
    const got = await capture(() => logFailure('fa path', e));
    assert(!got.err.includes(MARK), `path ${JSON.stringify(p.slice(0, 40))} logged: ${JSON.stringify(got.err.slice(0, 400))}`);
    assert(got.err.includes('path (not shown)'), `no "path (not shown)": ${JSON.stringify(got.err.slice(0, 300))}`);
    assert(got.err.split('\n').filter(Boolean).length === 1, 'more than one line');
  }
});

test('R9 a child failure\'s line holds no path and no syscall', async () => {
  const { logFailure } = helper();
  const err = await FAILURES['not installed']();
  const got = await capture(() => logFailure('fa run', err));
  assert(!/ path /.test(got.err) && !/syscall/.test(got.err), `the line: ${JSON.stringify(got.err.slice(0, 300))}`);
});

test('R9 a name or code that is not a short word is not logged', async () => {
  const { logFailure } = helper();
  const e = Object.assign(new Error('fa'), { name: `Fa ${MARK}`, code: `E${MARK}${'X'.repeat(80)}` });
  const got = await capture(() => logFailure('fa odd', e));
  assert(!got.err.includes(MARK), `the line: ${JSON.stringify(got.err.slice(0, 300))}`);
});

/* ─────────────── Review round 1: branches no test reached (finding 22) ─────────────── */

test('R22 a label of 61 characters is taken, one of 62 refused', async () => {
  const { logFailure } = helper();
  const ok = await capture(() => logFailure('a'.repeat(61), new Error('fa')));
  assert(ok.value === 'unexpected', 'a 61-character label was refused');
  const bad = await capture(() => failureOf(() => logFailure('a'.repeat(62), new Error('fa'))));
  assert(bad.value instanceof TypeError, 'a 62-character label was taken');
});

test('R22 a sync child whose output is over the limit (ENOBUFS) gets "output too large"', async () => {
  const { reasonOf } = helper();
  const err = await failureOf(() => cp.execFileSync(NODE, ['-e', 'process.stdout.write("x".repeat(5000))', MARK], { maxBuffer: 100, stdio: 'pipe' }));
  assert(err.code === 'ENOBUFS', `the setup gave ${err.code}`);
  assert(reasonOf(err) === 'output too large', `reasonOf gave ${JSON.stringify(reasonOf(err))}`);
});

test('R22 a program that is not executable (EACCES) gets "not installed"', async () => {
  const { reasonOf } = helper();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'answer-failure-'));
  try {
    const file = path.join(dir, `fa-${MARK}`);
    fs.writeFileSync(file, '#!/bin/sh\nexit 0\n', { mode: 0o644 });
    const err = await failureOf(() => execFile(file, [MARK]));
    assert(err.code === 'EACCES', `the setup gave ${err.code}`);
    assert(reasonOf(err) === 'not installed', `reasonOf gave ${JSON.stringify(reasonOf(err))}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('R22 Neo4j CredentialsExpired gets "sign-in refused", SessionExpired "Neo4j unreachable"', () => {
  const neo4j = require(path.join(ROOT, 'node_modules/neo4j-driver'));
  const { reasonOf } = helper();
  const a = new neo4j.Neo4jError(MARK, 'Neo.ClientError.Security.CredentialsExpired');
  assert(reasonOf(a) === 'sign-in refused', `CredentialsExpired: ${JSON.stringify(reasonOf(a))}`);
  const b = new neo4j.Neo4jError(MARK, neo4j.error.SESSION_EXPIRED);
  assert(reasonOf(b) === 'Neo4j unreachable', `SessionExpired: ${JSON.stringify(reasonOf(b))}`);
});

test('R22 an error whose cause is a network error gets "unreachable"', () => {
  const { reasonOf } = helper();
  const e = new TypeError(`fetch failed ${MARK}`, { cause: sysError('ECONNREFUSED') });
  assert(reasonOf(e) === 'unreachable', `reasonOf gave ${JSON.stringify(reasonOf(e))}`);
});

test('R22 answerFailure after headers were sent ends the response and sends nothing more', async () => {
  const { answerFailure } = helper();
  const res = fakeRes();
  res.headersSent = true;
  let ended = 0;
  res.end = () => { ended++; };
  const got = await capture(() => answerFailure(res, new Error(MARK), { label: 'fa stream', body: { success: false } }));
  assert(res.sent.length === 0, `it answered: ${JSON.stringify(res.sent)}`);
  assert(ended === 1, `end was called ${ended} time(s)`);
  assert(got.value === 'unexpected', `it returned ${JSON.stringify(got.value)}`);
});

test('R22 answerOutput answers the output even when the body holds an output key', async () => {
  const { answerOutput } = helper();
  const res = fakeRes();
  await capture(() => answerOutput(res, 'fa stdout', { success: true, output: `fa ${MARK}` }));
  assert(res.sent[0].body.output === 'fa stdout', `output: ${JSON.stringify(res.sent[0].body.output)}`);
});

test('R22 the stored-key decoder refuses a key of the wrong length that the library decodes', () => {
  const nostr = require(path.join(ROOT, 'node_modules/nostr-tools'));
  const { bech32 } = require(path.join(ROOT, 'node_modules/@scure/base'));
  const { decodeStoredKey } = require(path.join(ROOT, 'src/lib/stored-key.js'));
  const short = bech32.encode('nsec', bech32.toWords(new Uint8Array(31).fill(7)), 1000);
  assert(nostr.nip19.decode(short).data.length === 31, 'the setup: the library does not decode a 31-byte key');
  const err = (() => { try { decodeStoredKey(short, 'the fa key'); return null; } catch (e) { return e; } })();
  assert(err && err.message === 'the fa key could not be decoded', `the decoder gave ${err ? JSON.stringify(err.message) : 'no error'}`);
});

/* ─────────────── Review round 2: the frames are bounded (findings 26 and 27) ─────────────── */

test('R26 a frame whose path holds a control character, or is 5,000 characters long, is not logged', async () => {
  const { logFailure } = helper();
  for (const file of [`src/fa\u001b[31m\u0007${MARK}.js`, `src/${MARK}${'a'.repeat(5000)}.js`]) {
    const e = new Error('fa');
    e.stack = `Error: fa\n${LINE_AT('faOdd', file)}\n${LINE_AT('faInside', 'src/lib/answer-failure.js')}`;
    const got = await capture(() => logFailure('fa frames', e));
    assert(!got.err.includes(MARK) && !/[\u0000-\u001f\u007f]/.test(got.err.replace(/\n$/, '')), `the frame was logged: ${JSON.stringify(got.err.slice(0, 300))}`);
    assert(got.err.length < 400, `the line is ${got.err.length} characters long`);
    assert(got.err.includes('faInside (src/lib/answer-failure.js:1:2)'), `the printable frame was dropped: ${JSON.stringify(got.err.slice(0, 300))}`);
  }
});

test('R26 a function slot is logged only when it is an identifier, with new or async before it and [as name] after it', async () => {
  const { logFailure } = helper();
  const ok = ['new FaThing', 'async faRun', 'Object.faRun [as faAlias]', 'Object.<anonymous>', 'Fa.prototype.run'];
  const bad = [`fa words ${MARK}`, `fa${MARK}${'x'.repeat(100)}`, `new fa ${MARK}`, `fa [as ${MARK} x]`];
  const e = new Error('fa');
  e.stack = ['Error: fa', ...[...ok, ...bad].map((fn, i) => LINE_AT(fn, `src/lib/fa${i}.js`))].join('\n');
  const got = await capture(() => logFailure('fa frames', e));
  assert(!got.err.includes(MARK), `an odd function slot was logged: ${JSON.stringify(got.err.slice(0, 600))}`);
  for (const [i, fn] of ok.slice(0, 3).entries()) {
    assert(got.err.includes(`${fn} (src/lib/fa${i}.js:1:2)`), `the slot ${JSON.stringify(fn)} was not logged: ${JSON.stringify(got.err.slice(0, 600))}`);
  }
});

test('R27 an error renamed after its stack was read: the frames after the message are logged, and none of its lines', async () => {
  const { logFailure } = helper();
  // The message's last line also appears in this file's own frames' path, so a cut that does not look for its line
  // end lands in a frame and logs none.
  const make = () => new Error(`fa first\n${LINE_AT(MARK, `src/${MARK}.js`)}\nanswer-failure`);
  const e = make();
  void e.stack;
  e.name = 'FaRenamed';
  const got = await capture(() => logFailure('fa frames', e));
  assert(!got.err.includes(MARK), `the log holds the message's line: ${JSON.stringify(got.err.slice(0, 400))}`);
  assert(got.err.includes('test/answer-failure.test.js'), `the frames after the message were not logged: ${JSON.stringify(got.err.slice(0, 400))}`);
});

test('R27 an error renamed after its stack was read, whose last line occurs twice: none of its lines is logged', async () => {
  const { logFailure } = helper();
  const e = new Error(`fa dup\n${LINE_AT(MARK, `src/${MARK}.js`)}\nfa dup`);
  void e.stack;
  e.name = 'FaRenamed';
  const got = await capture(() => logFailure('fa frames', e));
  assert(!got.err.includes(MARK), `the log holds the message's line: ${JSON.stringify(got.err.slice(0, 400))}`);
  assert(got.err.includes('test/answer-failure.test.js'), `the frames after the message were not logged: ${JSON.stringify(got.err.slice(0, 400))}`);
});

/* ─────────────── Review round 2: the closed list's loose ends (finding 34) ─────────────── */

test('R34 REASON is anchored at its start, refuses exit 0 and leading zeros, and bounds the signal name', () => {
  const { REASON, reasonOf } = helper();
  for (const r of ['fa timed out', 'fa unexpected', 'exit 0', 'exit 01', `killed by SIG${'A'.repeat(300)}`]) {
    assert(!REASON.test(r), `REASON accepts ${JSON.stringify(r.slice(0, 40))}`);
  }
  assert(REASON.test('killed by SIGRTMIN') && REASON.test('killed by SIGKILL'), 'REASON refuses a signal name');
  const posed = Object.assign(new Error('fa'), { name: 'FixedFailure', reason: 'fa timed out' });
  assert(reasonOf(posed) === 'unexpected', 'a reason that ends in one from the list is taken');
  const child = Object.assign(new Error(`Command failed: fa ${MARK}`), { cmd: 'fa', killed: false, code: null, signal: `SIG${'A'.repeat(300)}` });
  assert(reasonOf(child) === 'unexpected', `a signal of 303 characters: ${JSON.stringify(reasonOf(child)).slice(0, 60)}`);
});

/* ─────────────── Review round 2: the refused-argument error (finding 35, mutation 67) ─────────────── */

test('R35 startChild, when Node refuses an argument, emits a fixed error and logs no part of the command', async () => {
  const { startChild } = require(path.join(ROOT, 'src/lib/start-child.js'));
  const thrown = await failureOf(() => cp.spawn(NODE, ['-e', '1', `fa\u0000${MARK}`]));
  assert(String(thrown.message).includes(MARK), 'the setup: Node\'s own error does not quote the argument');
  let emitted = null;
  const got = await capture(async () => {
    const child = startChild(NODE, ['-e', '1', `fa\u0000${MARK}`], {}, 'fa start');
    emitted = await new Promise((resolve) => child.on('error', resolve));
  });
  assert(emitted instanceof Error && emitted.message === 'fa start could not start (unexpected)', `the error: ${JSON.stringify(emitted && emitted.message)}`);
  assert(!String(emitted.stack).includes(MARK) && !JSON.stringify(Object.assign({}, emitted)).includes(MARK), 'the error holds the argument');
  assert(!got.err.includes(MARK) && !got.out.includes(MARK), `the log holds the argument: ${JSON.stringify(got.err.slice(0, 300))}`);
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
