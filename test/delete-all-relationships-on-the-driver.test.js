'use strict';
/**
 * Story security-auth-exposure #26: deleting all relationships runs on the Bolt driver.
 *   Story: engineering-team/stories/security-auth-exposure/26-delete-all-relationships-on-the-driver.md
 *   Plan:  engineering-team/stories/security-auth-exposure/26-delete-all-relationships-on-the-driver.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md, with its
 *          amendment for story 25
 *
 * Stack-free: no Neo4j, no network, no root. The script runs in a child Node process with two preloads, as story 25's
 * suite runs its scripts:
 *   - test/helpers/cypherShellStandIn.js: child_process is replaced and recorded, and every path under /var/lib/,
 *     /var/log/ and /etc/ goes to a temp folder. For the code before the change it answers cypher-shell in plain format.
 *   - test/helpers/neo4jDriverStandIn.js in its preload form: it stands in for src/lib/neo4j-driver.js, answers from the
 *     case's rules or runs on the Cypher engine over the case's graph, writes every call (and the graph) to files when
 *     the process exits, and holds the event loop from its first call until closeDriver.
 * The child's exit code, stdout, stderr, both stand-ins' calls, the graph and every file it left are read after it ends.
 *
 * test/fixtures/delete-all-relationships-on-the-driver/before.json holds what the code before this story gave for each
 * case of AC-4 and what the route answered, recorded by
 * `node test/delete-all-relationships-on-the-driver.test.js --record-before`, and the 2 texts story 13 recorded.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { EventEmitter } = require('events');
const util = require('util');
const { spawnSync } = require('child_process');

const SD = require('./helpers/neo4jDriverStandIn');

const ROOT = path.resolve(__dirname, '..');
const CSI_FILE = path.join(ROOT, 'test/helpers/cypherShellStandIn.js');
const SD_FILE = path.join(ROOT, 'test/helpers/neo4jDriverStandIn.js');
const HARNESS = path.join(ROOT, 'test/helpers/accessHarness.js');
const DRIVER_HELPER = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver.js'));
const FIXTURE = path.join(ROOT, 'test/fixtures/delete-all-relationships-on-the-driver/before.json');
const STORY13_FIXTURE = path.join(ROOT, 'test/fixtures/one-helper-runs-cypher-shell/before.json');

const REL = 'src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.js';
const SH_REL = 'src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.sh';
const ROUTE_REL = 'src/api/pipeline/batch/commands/deleteAllRelationships.js';
const ROUTE = '/api/delete-all-relationships';
const INSTALLED_SH = `/usr/local/lib/node_modules/brainstorm/${SH_REL}`;

const MARK = `S26${crypto.randomBytes(10).toString('hex')}`;
const NL = '\n';

// The texts story 26 gives the queries.
const EXACT = {
  count: 'MATCH ()-[r]->() RETURN count(r) as count',
  batch: 'MATCH ()-[r]->() WITH r LIMIT $batchSize DELETE r RETURN count(r) as deleted',
};
// What picks each call out, by its text.
const PICK = { count: 'as count', batch: 'as deleted' };
const LABEL = { count: 'count relationships', batch: 'delete relationships batch' };
const LINE = { count: 'Error counting relationships', batch: 'Error deleting batch' };

const PROGRESS = 'var/lib/brainstorm/manage/deleteRels/progress.json';
const LOG = 'log/deleteAllRelationships.log';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const list = (problems) => `\n        - ${problems.join('\n        - ')}`;
const int = (n) => ({ $int: String(n) });

/* ─────────────── the cases ─────────────── */

const FAIL = 'fail';
const CASES = [
  { id: 'an empty graph', answers: { count: 0, batch: 0 } },
  { id: 'several batches', answers: { count: 1000000, batch: 400000 } },
  { id: 'resumed from progress.json', progress: { deleted: 400000, totalCount: 1000000, startTime: '2026-12-01T00:00:00.000Z' }, answers: { count: 1000000, batch: 400000 } },
  { id: 'a failed count', answers: { count: FAIL, batch: 0 } },
  { id: 'a failed batch', answers: { count: 5, batch: FAIL } },
  { id: "a folder that can't be made", blockProgress: true, answers: { count: 5, batch: 0 } },
];
const caseById = (id) => { const c = CASES.find((x) => x.id === id); if (!c) throw new Error(`no case ${id}`); return c; };

/** Five relationships among four users, one of whom has none. */
function smallGraph() {
  const user = (eid, pk) => ({ eid, labels: ['NostrUser'], props: { pubkey: pk } });
  const rel = (eid, type, from, to) => ({ eid, type, from, to, props: { timestamp: 1700000000 } });
  return {
    nodes: [user('u1', 'a1'.repeat(32)), user('u2', 'b2'.repeat(32)), user('u3', 'c3'.repeat(32)), user('u4', 'd4'.repeat(32))],
    rels: [rel('r1', 'FOLLOWS', 'u1', 'u2'), rel('r2', 'FOLLOWS', 'u2', 'u3'), rel('r3', 'MUTES', 'u1', 'u3'), rel('r4', 'REPORTS', 'u3', 'u1'), rel('r5', 'FOLLOWS', 'u2', 'u1')],
    nextEid: 100,
  };
}

/* ─────────────── running a case ─────────────── */

/** The cypher-shell stand-in's rules for the old code: each answer in plain format, or a failure. */
function csiRules(c) {
  const rules = [];
  for (const [what, a] of Object.entries(c.answers || {})) {
    if (a === FAIL) rules.push({ cypher: true, match: PICK[what], fail: 'exit', stderr: `Neo.ClientError.Statement.SyntaxError: ${MARK}${NL}` });
    else rules.push({ cypher: true, match: PICK[what], stdout: `${what === 'count' ? 'count' : 'deleted'}${NL}${a}${NL}` });
  }
  return rules;
}
/** The driver stand-in's rules: any extra rules first, then each answer as a row, or a failure. */
function driverRules(c, extra = []) {
  const rules = [...extra];
  for (const [what, a] of Object.entries(c.answers || {})) {
    if (a === FAIL) rules.push({ match: PICK[what], fail: 'database error' });
    else rules.push({ match: PICK[what], rows: [{ [what === 'count' ? 'count' : 'deleted']: int(a) }] });
  }
  return rules;
}

let TMP;
let runs = 0;
/**
 * Run the script in a child. old: the code before the change, with cypher-shell answering; otherwise the driver stand-in
 * answers, from rules or, with graph, on the engine. Returns { status, signal, stdout, stderr, csiCalls, driverCalls,
 * graph, files, root }.
 */
function runCase(c, { old = false, extraRules = [], args = [], graph = null, preloads = [], logDir, timeout = 30000 } = {}) {
  const dir = path.join(TMP, `run-${++runs}`);
  const root = path.join(dir, 'root');
  fs.mkdirSync(root, { recursive: true });
  if (c.progress) {
    fs.mkdirSync(path.join(root, path.dirname(PROGRESS)), { recursive: true });
    fs.writeFileSync(path.join(root, PROGRESS), JSON.stringify(c.progress, null, 2));
  }
  if (c.blockProgress) {
    fs.mkdirSync(path.join(root, 'var/lib/brainstorm'), { recursive: true });
    fs.writeFileSync(path.join(root, 'var/lib/brainstorm/manage'), 'a file where the folder goes\n');
    fs.mkdirSync(path.join(root, 'log'), { recursive: true });
  }
  if (logDir && logDir.blocked) fs.writeFileSync(path.join(root, 'blocked'), 'a file where the log folder goes\n');
  const csiScenario = path.join(dir, 'csi.json');
  const csiRecord = path.join(dir, 'csi-calls.json');
  fs.writeFileSync(csiScenario, JSON.stringify({ rules: old ? csiRules(c) : [], record: csiRecord, fakeRoot: root, now: 1765360800000 }));
  const sdScenario = path.join(dir, 'sd.json');
  const sdRecord = path.join(dir, 'sd-calls.json');
  const graphRecord = path.join(dir, 'graph.json');
  fs.writeFileSync(sdScenario, JSON.stringify({ rules: graph ? extraRules : driverRules(c, extraRules), record: sdRecord, marker: MARK, ...(graph ? { graph, graphRecord } : {}) }));
  const env = {
    ...process.env,
    CSI_SCENARIO: csiScenario,
    BRAINSTORM_LOG_DIR: logDir && logDir.blocked ? path.join(root, 'blocked/log') : path.join(root, 'log'),
    BRAINSTORM_CONF_PATH: path.join(root, 'etc/brainstorm.conf'),
    HOME: dir,
    LC_ALL: 'en_US.UTF-8',
    LANG: 'en_US.UTF-8',
  };
  for (const k of ['NEO4J_URI', 'NEO4J_USER', 'NEO4J_PASSWORD', 'NEO4J_USERNAME', 'NEO4J_ADDRESS', 'SDRIVER_SCENARIO', 'NODE_OPTIONS']) delete env[k];
  const preload = ['-r', CSI_FILE];
  if (!old) { env.SDRIVER_SCENARIO = sdScenario; preload.push('-r', SD_FILE); }
  for (const p of preloads) preload.push('-r', p);
  const r = spawnSync(process.execPath, [...preload, path.join(ROOT, REL), ...args], { cwd: root, env, encoding: 'utf8', timeout });
  const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
  const files = {};
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files[path.relative(root, p)] = fs.readFileSync(p, 'utf8'); } };
  walk(root);
  return { status: r.status, signal: r.signal, stdout: r.stdout || '', stderr: r.stderr || '', csiCalls: read(csiRecord) || [], driverCalls: read(sdRecord), graph: read(graphRecord), files, root };
}

const TIME = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g;
const ESTIMATE = /^(<time>: (?:Time elapsed|Estimated time remaining): )\S+( minutes)$/;
const RATE = /^(<time>: Deletion rate: )\S+( relationships per minute)$/;
/** Text with times and the temp root taken out. */
const normText = (text, root) => text.split(root).join('<root>').replace(TIME, '<time>');

/** Output as lines, with times, the time estimates' numbers and stack frames taken out. */
function entries(text, root) {
  const lines = normText(text, root).split(NL);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.filter((l) => !/^\s+at /.test(l)).map((l) => l.replace(ESTIMATE, '$1<n>$2').replace(RATE, '$1<n>$2'));
}

/** What a run gave, comparable across runs. */
function normalized(run) {
  const files = {};
  for (const [rel, text] of Object.entries(run.files)) files[rel] = rel.endsWith('.log') ? entries(text, run.root) : normText(text, run.root);
  return { status: run.status, stdout: entries(run.stdout, run.root), stderr: entries(run.stderr, run.root), files };
}

// The failure sentences change by design (the story's "Where outputs change"): each is read as `<label> failed:
// <reason>`, the reason taken out, in the old form and the new.
const OLD_SENTENCE = /cypher-shell failed \(([a-z0-9][a-z0-9 -]*)\): .*$/;
const NEW_SENTENCE = /\b(count relationships|delete relationships batch) failed: .*$/;
function comparable(n) {
  const fix = (es) => es.map((e) => e.replace(OLD_SENTENCE, '$1 failed: <reason>').replace(NEW_SENTENCE, '$1 failed: <reason>'));
  const files = {};
  for (const [rel, v] of Object.entries(n.files)) files[rel] = Array.isArray(v) ? fix(v) : v;
  return { status: n.status, stdout: fix(n.stdout), stderr: fix(n.stderr), files };
}

/** Which call each cypher-shell call of an old run was: 'count' or 'batch'. */
function cypherShellCalls(run) {
  return run.csiCalls.filter((k) => k.cypher).map((k) => {
    const text = `${(k.args || []).join(' ')} ${k.command || ''} ${k.input || ''}`;
    return new RegExp(PICK.count).test(text) ? 'count' : new RegExp(PICK.batch).test(text) ? 'batch' : 'other';
  });
}

/* ─────────────── the route ─────────────── */

/**
 * Run the route's handler on `req` with exec replaced by one that prints `out` and closes with `code`;
 * { commands, answers, headers }.
 */
async function routeAnswer(out, code = 0, req = { method: 'POST', body: {} }) {
  const cp = require('child_process');
  const realExec = cp.exec;
  const commands = [];
  cp.exec = (command) => {
    commands.push(command);
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    setImmediate(() => {
      if (out.stdout) child.stdout.emit('data', out.stdout);
      if (out.stderr) child.stderr.emit('data', out.stderr);
      child.emit('close', code);
    });
    return child;
  };
  const file = require.resolve(path.join(ROOT, ROUTE_REL));
  delete require.cache[file];
  const answers = [];
  const headers = {};
  const realLog = console.log;
  console.log = () => {};
  try {
    const { handleDeleteAllRelationships } = require(file);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('the route did not answer')), 5000);
      // A second answer, if the route gave one, would land in the 20 ms after the first.
      const res = { setHeader(k, v) { headers[k] = v; }, json(b) { answers.push(b); clearTimeout(timer); setTimeout(resolve, 20); return res; } };
      handleDeleteAllRelationships(req, res);
    });
  } finally {
    cp.exec = realExec;
    console.log = realLog;
    delete require.cache[file];
  }
  return { commands, answers, headers };
}

/** The error Express throws when a response is answered a second time. */
function headersSent() {
  const e = new Error('Cannot set headers after they are sent to the client');
  e.code = 'ERR_HTTP_HEADERS_SENT';
  return e;
}

/**
 * Run the route's handler as a run past 2 minutes goes: the handler starts, its 2-minute timer fires, and then the shell
 * script prints `out` and closes with `code`. setTimeout and clearTimeout stand in for 2 minutes only, and `res` throws
 * on a second answer as Express does. Returns { commands, answers, logs, thrown, timers }, thrown being what the close
 * listener threw.
 */
function longRunAnswer(out, code = 0) {
  const cp = require('child_process');
  const realExec = cp.exec;
  const realSetTimeout = global.setTimeout;
  const realClearTimeout = global.clearTimeout;
  const realLog = console.log;
  const commands = [];
  const timers = [];
  let child = null;
  cp.exec = (command) => {
    commands.push(command);
    child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    return child;
  };
  global.setTimeout = (fn, ms, ...rest) => {
    if (ms !== 120000) return realSetTimeout(fn, ms, ...rest);
    const t = { fn, ms, cleared: false };
    timers.push(t);
    return t;
  };
  global.clearTimeout = (t) => { if (timers.includes(t)) t.cleared = true; else realClearTimeout(t); };
  const logs = [];
  console.log = (...a) => { logs.push(util.format(...a)); };
  const file = require.resolve(path.join(ROOT, ROUTE_REL));
  delete require.cache[file];
  const answers = [];
  const headers = {};
  const res = {
    headersSent: false,
    setHeader(k, v) { if (this.headersSent) throw headersSent(); headers[k] = v; },
    json(b) { if (this.headersSent) throw headersSent(); answers.push(b); this.headersSent = true; return this; },
  };
  let thrown = null;
  try {
    const { handleDeleteAllRelationships } = require(file);
    handleDeleteAllRelationships({ method: 'POST', body: {} }, res);
    for (const t of timers) if (!t.cleared) t.fn();
    if (out.stdout) child.stdout.emit('data', out.stdout);
    if (out.stderr) child.stderr.emit('data', out.stderr);
    try { child.emit('close', code); } catch (e) { thrown = e; }
  } finally {
    cp.exec = realExec;
    global.setTimeout = realSetTimeout;
    global.clearTimeout = realClearTimeout;
    console.log = realLog;
    delete require.cache[file];
  }
  return { commands, answers, logs, thrown, timers };
}

/** A route answer, comparable: its output as lines. */
const answerShape = (a, root) => ({ ...a, output: entries(String(a.output || ''), root) });

/* ─────────────── memoized runs ─────────────── */

const NEW = {};
const newRun = (id) => { if (!NEW[id]) NEW[id] = runCase(caseById(id)); return NEW[id]; };
let FIX = null;
const fixture = () => { if (!FIX) FIX = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')); return FIX; };

let ENGINE = null;
/** The engine case: the small graph, a batch size of 2. */
const engineRun = () => { if (!ENGINE) ENGINE = runCase({ id: 'engine' }, { graph: smallGraph(), args: ['2'] }); return ENGINE; };

const STOPS = {};
/** Each failure kind at the first batch, on the engine with the small graph and no argument. */
function stopRuns() {
  if (Object.keys(STOPS).length) return STOPS;
  for (const kind of Object.keys(SD.KINDS)) STOPS[kind] = runCase({ id: `stop ${kind}` }, { graph: smallGraph(), extraRules: [{ match: PICK.batch, fail: kind }] });
  return STOPS;
}

const FAILURES = {};
/** Each failure kind at the count and at a batch. */
function failureRuns() {
  if (Object.keys(FAILURES).length) return FAILURES;
  for (const kind of Object.keys(SD.KINDS)) {
    FAILURES[`count|${kind}`] = runCase({ id: 'count fails', answers: { batch: 0 } }, { extraRules: [{ match: PICK.count, fail: kind }] });
    FAILURES[`batch|${kind}`] = runCase({ id: 'batch fails', answers: { count: 5 } }, { extraRules: [{ match: PICK.batch, fail: kind }] });
  }
  return FAILURES;
}

const BAD_ARGS = ['0', '-1', '2x', '', '1234567890123456'];
const USAGE = {};
const usageRuns = () => { if (!Object.keys(USAGE).length) for (const a of BAD_ARGS) USAGE[a] = runCase(caseById('several batches'), { args: [a] }); return USAGE; };

let LOG_BLOCKED = null;
const logBlockedRun = () => { if (!LOG_BLOCKED) LOG_BLOCKED = runCase(caseById('an empty graph'), { logDir: { blocked: true } }); return LOG_BLOCKED; };

/** The driver calls of a run, or throw: with none recorded, the script never reached the driver stand-in. */
function driverCalls(run, what) {
  assert(Array.isArray(run.driverCalls), `${what}: no driver call was recorded (exit ${run.status}): ${(run.stderr || run.stdout).slice(-300)}`);
  return run.driverCalls;
}
const fnsOf = (calls) => calls.map((c) => c.fn);

/** Where a run shows anything of the driver's error: [] when nowhere. */
function leaks(run) {
  const found = [];
  const look = (where, text) => {
    if (text.includes(MARK)) found.push(`${where} holds the marker`);
    if (text.includes(SD.HOST) || text.includes('sdriver-host')) found.push(`${where} holds the driver's host`);
    if (/running: /.test(text)) found.push(`${where} holds the driver's query text`);
  };
  look('stdout', run.stdout);
  look('stderr', run.stderr);
  for (const [rel, text] of Object.entries(run.files)) look(rel, text);
  return found;
}

/* ─────────────── setup ─────────────── */

function setUp() { TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'delete-all-relationships-on-the-driver-')); }
function tearDown() { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ } }

/* ─────────────── AC-1 ─────────────── */

test('AC-1 in every case, no child process runs cypher-shell', () => {
  const problems = [];
  const all = [...CASES.map((c) => [c.id, newRun(c.id)]), ['engine', engineRun()]];
  for (const [id, r] of all) {
    const shells = r.csiCalls.filter((k) => k.cypher || /cypher-shell/.test(`${k.command || ''} ${k.file || ''} ${(k.args || []).join(' ')}`));
    if (shells.length) problems.push(`${id}: ${shells.length} cypher-shell call(s)`);
    if (r.status === null) problems.push(`${id}: the script did not end`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-1 the file does not require the cypher-shell helper or name runCypherShell, and requires the driver helper only inside a function', () => {
  const problems = [];
  const src = fs.readFileSync(path.join(ROOT, REL), 'utf8');
  if (/lib\/cypher-shell/.test(src)) problems.push(`${REL} names src/lib/cypher-shell.js`);
  if (/runCypherShell/.test(src)) problems.push(`${REL} names runCypherShell`);
  const at = src.split(NL).map((l, i) => [l, i + 1]).filter(([l]) => /require\([^)]*lib\/neo4j-driver/.test(l));
  if (!at.length) problems.push(`${REL} never requires src/lib/neo4j-driver.js`);
  for (const [l, n] of at) if (/^(const|let|var)\b/.test(l) && !/=>/.test(l)) problems.push(`${REL}:${n} requires the driver helper when the file loads`);
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-2 ─────────────── */

test('AC-2 the count is one runCypher call and each batch one writeCypher call, with their texts, no transaction config and nothing else', () => {
  const problems = [];
  const calls = driverCalls(newRun('several batches'), 'several batches');
  const want = ['runCypher', 'writeCypher', 'writeCypher', 'writeCypher', 'runCypher', 'closeDriver'];
  if (show(fnsOf(calls)) !== show(want)) problems.push(`the calls are ${show(fnsOf(calls))}, expected ${show(want)}`);
  for (const c of calls.filter((k) => k.fn !== 'closeDriver')) {
    const text = c.fn === 'runCypher' ? EXACT.count : EXACT.batch;
    if (c.cypher !== text) problems.push(`${c.fn}: the query is ${show(c.cypher)}`);
    if (c.txConfig !== undefined) problems.push(`${c.fn}: the transaction config is ${show(c.txConfig)}`);
  }
  const resumed = driverCalls(newRun('resumed from progress.json'), 'resumed');
  const wantResumed = ['writeCypher', 'writeCypher', 'runCypher', 'closeDriver'];
  if (show(fnsOf(resumed)) !== show(wantResumed)) problems.push(`resumed: the calls are ${show(fnsOf(resumed))}, expected ${show(wantResumed)}`);
  assert(problems.length === 0, list(problems));
});

test('AC-2 each batch sends batchSize as a Neo4j integer, 400000 with no argument and the argument with one, and no text holds it', () => {
  const problems = [];
  const check = (what, calls, size) => {
    const batches = calls.filter((k) => k.fn === 'writeCypher');
    if (!batches.length) problems.push(`${what}: no batch`);
    for (const b of batches) {
      if (show(b.params) !== show({ batchSize: int(size) })) problems.push(`${what}: the parameters are ${show(b.params)}`);
      if (/LIMIT\s+\d/.test(b.cypher) || b.cypher.includes(String(size))) problems.push(`${what}: the query text holds the batch size`);
    }
    for (const c of calls.filter((k) => k.fn === 'runCypher')) if (show(c.params || {}) !== show({})) problems.push(`${what}: the count has parameters ${show(c.params)}`);
  };
  check('no argument', driverCalls(newRun('several batches'), 'several batches'), 400000);
  check('an argument of 2', driverCalls(engineRun(), 'engine'), 2);
  assert(problems.length === 0, list(problems));
});

test('AC-2 the largest argument, 15 digits, reaches the driver as that integer', () => {
  const LARGEST = '999999999999999';
  const r = runCase(caseById('an empty graph'), { args: [LARGEST] });
  const calls = driverCalls(r, '15 digits');
  const problems = [];
  if (r.status !== 0) problems.push(`exit ${r.status}: ${show(r.stderr.slice(-300))}`);
  if (r.stderr.includes('Usage:')) problems.push('the usage line was printed');
  const batches = calls.filter((k) => k.fn === 'writeCypher');
  if (batches.length !== 1) problems.push(`${batches.length} batches`);
  for (const b of batches) if (show(b.params) !== show({ batchSize: int(LARGEST) })) problems.push(`the parameters are ${show(b.params)}`);
  assert(problems.length === 0, list(problems));
});

test('AC-2 each text with its value written in is the text story 13 recorded', () => {
  const sites = fixture().sites;
  const was = (id) => JSON.parse(sites[id][0]).query;
  const calls = driverCalls(newRun('several batches'), 'several batches');
  const count = calls.find((k) => k.fn === 'runCypher');
  const batch = calls.find((k) => k.fn === 'writeCypher');
  assert(count && batch, `the calls: ${show(fnsOf(calls))}`);
  assert(count.cypher === was('deleteAllRelationships count'), `the count: now ${show(count.cypher)}, before ${show(was('deleteAllRelationships count'))}`);
  const written = batch.cypher.replace('$batchSize', batch.params.batchSize.$int);
  assert(written === was('deleteAllRelationships batch'), `the batch: now ${show(written)}, before ${show(was('deleteAllRelationships batch'))}`);
});

test('AC-2 on the Cypher engine, 5 relationships with a batch size of 2 go in 3 batches, the nodes stay, and progress.json goes', () => {
  const problems = [];
  const before = smallGraph();
  assert(before.rels.length === 5, 'the graph has 5 relationships to start with');
  const r = engineRun();
  const calls = driverCalls(r, 'engine');
  const want = ['runCypher', 'writeCypher', 'writeCypher', 'writeCypher', 'runCypher', 'closeDriver'];
  if (show(fnsOf(calls)) !== show(want)) problems.push(`the calls are ${show(fnsOf(calls))}, expected ${show(want)}`);
  if (r.status !== 0) problems.push(`exit ${r.status}: ${r.stderr.slice(-300)}`);
  if (!r.graph) problems.push('no graph was recorded');
  else {
    if (r.graph.rels.length !== 0) problems.push(`${r.graph.rels.length} relationships remain`);
    if (show(r.graph.nodes.map((n) => n.eid)) !== show(before.nodes.map((n) => n.eid))) problems.push(`the nodes are ${show(r.graph.nodes.map((n) => n.eid))}`);
  }
  const out = entries(r.stdout, r.root);
  const expect = ['<time>: Found 5 relationships to delete', '<time>: Processing batch #1...', '<time>: Deleted 2 relationships in this batch', '<time>: Processing batch #2...', '<time>: Deleted 2 relationships in this batch', '<time>: Processing batch #3...', '<time>: Deleted 1 relationships in this batch', '<time>: All relationships have been deleted', '<time>: Found 0 relationships to delete', '<time>: SUCCESS: All relationships have been deleted'];
  let at = -1;
  for (const line of expect) {
    const i = out.indexOf(line, at + 1);
    if (i < 0) { problems.push(`no line ${show(line)} after line ${at}: ${show(out)}`); break; }
    at = i;
  }
  if (r.files[PROGRESS] !== undefined) problems.push('progress.json is still there');
  assert(problems.length === 0, list(problems));
});

test("AC-2 an argument that isn't a whole number from 1 prints the usage line, exits 1, and makes nothing", () => {
  const problems = [];
  for (const [a, r] of Object.entries(usageRuns())) {
    const id = `argument ${show(a)}`;
    if (r.status !== 1) problems.push(`${id}: exit ${r.status}`);
    if (!r.stderr.split(NL).includes('Usage: node deleteAllRelationships.js [batch size, a whole number from 1]')) problems.push(`${id}: no usage line on stderr: ${show(r.stderr.slice(-300))}`);
    const calls = r.driverCalls || [];
    if (show(fnsOf(calls)) !== show(['closeDriver'])) problems.push(`${id}: the driver calls are ${show(fnsOf(calls))}`);
    const left = Object.keys(r.files);
    if (left.length) problems.push(`${id}: files left: ${show(left)}`);
    if (fs.existsSync(path.join(r.root, 'var')) || fs.existsSync(path.join(r.root, 'log'))) problems.push(`${id}: a folder was made`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-3 ─────────────── */

test('AC-3 each failure kind at the first batch: one batch, its lines, a second count, the graph as it was, exit 0', () => {
  const problems = [];
  for (const [kind, r] of Object.entries(stopRuns())) {
    const reason = SD.KINDS[kind].reason;
    const id = kind;
    const calls = r.driverCalls || [];
    const want = ['runCypher', 'writeCypher', 'runCypher', 'closeDriver'];
    if (show(fnsOf(calls)) !== show(want)) problems.push(`${id}: the calls are ${show(fnsOf(calls))}, expected ${show(want)}`);
    if (r.status !== 0) problems.push(`${id}: exit ${r.status}`);
    const out = entries(r.stdout, r.root);
    for (const line of [`<time>: Error deleting batch: delete relationships batch failed: ${reason}`, '<time>: No more relationships to delete or an error occurred', '<time>: WARNING: 5 relationships still remain']) {
      if (!out.includes(line)) problems.push(`${id}: no line ${show(line)}`);
    }
    if (out.filter((l) => l === '<time>: Found 5 relationships to delete').length !== 2) problems.push(`${id}: the relationships were not counted twice`);
    if (out.some((l) => /Processing batch #2/.test(l))) problems.push(`${id}: a second batch was started`);
    if (!r.graph || show(r.graph.rels) !== show(smallGraph().rels)) problems.push(`${id}: the graph changed: ${show(r.graph && r.graph.rels.length)}`);
    const progress = r.files[PROGRESS] ? JSON.parse(r.files[PROGRESS]) : null;
    if (!progress || progress.deleted !== 0 || progress.totalCount !== 5) problems.push(`${id}: progress.json is ${show(progress)}`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-3 the code before the change stops on a failed batch the same way', () => {
  const was = fixture().runs['a failed batch'];
  assert(was, 'the fixture has no run for a failed batch');
  assert(show(was.cypherShellCalls) === show(['count', 'batch', 'count']), `before, the calls were ${show(was.cypherShellCalls)}`);
  const now = driverCalls(newRun('a failed batch'), 'a failed batch');
  assert(show(fnsOf(now)) === show(['runCypher', 'writeCypher', 'runCypher', 'closeDriver']), `now, the calls are ${show(fnsOf(now))}`);
  assert(was.status === 0 && newRun('a failed batch').status === 0, `the exit codes: before ${was.status}, now ${newRun('a failed batch').status}`);
});

/* ─────────────── AC-4 ─────────────── */

/** The first place two values differ, as a path and both sides. */
function firstDiff(a, b, at = '') {
  if (show(a) === show(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const d = firstDiff(a[k], b[k], `${at}/${k}`);
      if (d) return d;
    }
  }
  return `${at || '/'}: now ${show(a)}, before ${show(b)}`;
}

for (const c of CASES) {
  test(`AC-4 ${c.id} gives what the old code gave`, () => {
    const was = fixture().runs[c.id];
    assert(was, `the fixture has no run for ${c.id}`);
    const { cypherShellCalls: _calls, ...wasRun } = was;
    const d = firstDiff(comparable(normalized(newRun(c.id))), comparable(wasRun));
    assert(!d, d);
  });
}

test('AC-4 the route runs the same shell script and answers its output as before', async () => {
  const was = fixture().answer;
  assert(was, 'the fixture has no route answer');
  const run = newRun('an empty graph');
  const now = await routeAnswer({ stdout: run.stdout, stderr: run.stderr });
  assert(show(now.commands) === show([INSTALLED_SH]), `the route ran ${show(now.commands)}`);
  assert(now.answers.length === 1, `the route answered ${now.answers.length} times`);
  const d = firstDiff({ commands: now.commands, headers: now.headers, answer: answerShape(now.answers[0], run.root) }, was);
  assert(!d, d);
});

test('AC-4 the route starts the same command and gives the same answer whatever the request holds in its body, query and params', async () => {
  const run = newRun('an empty graph');
  const out = { stdout: run.stdout, stderr: run.stderr };
  const base = await routeAnswer(out);
  assert(base.answers.length === 1, `with an empty body the route answered ${base.answers.length} times`);
  const values = [{ batchSize: '1' }, { batchSize: 2, size: '3' }, { batchSize: '1; touch /tmp/s26', args: '--batch 1' }, { batchSize: ['1', '2'] }];
  const requests = [];
  for (const v of values) {
    requests.push([`body ${show(v)}`, { method: 'POST', body: v }]);
    requests.push([`query ${show(v)}`, { method: 'POST', body: {}, query: v }]);
    requests.push([`params ${show(v)}`, { method: 'POST', body: {}, params: v }]);
    requests.push([`body, query and params ${show(v)}`, { method: 'POST', body: v, query: v, params: v }]);
  }
  const problems = [];
  for (const [id, req] of requests) {
    const now = await routeAnswer(out, 0, req);
    if (show(now.commands) !== show([INSTALLED_SH])) problems.push(`${id}: the route ran ${show(now.commands)}`);
    if (now.answers.length !== 1) problems.push(`${id}: the route answered ${now.answers.length} times`);
    else if (show(now.answers[0]) !== show(base.answers[0]) || show(now.headers) !== show(base.headers)) problems.push(`${id}: the answer differs from an empty body's`);
  }
  assert(problems.length === 0, list(problems));
});

test("AC-4 the route's handler reads nothing of the request", () => {
  const src = fs.readFileSync(path.join(ROOT, ROUTE_REL), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const lines = src.split(NL).filter((l) => /\breq\b/.test(l)).map((l) => l.trim());
  assert(show(lines) === show(['function handleDeleteAllRelationships(req, res) {']), `${ROUTE_REL} names the request on ${show(lines)}`);
  assert((src.match(/\breq\b/g) || []).length === 1, `${ROUTE_REL} names the request ${(src.match(/\breq\b/g) || []).length} times; only the handler's parameter may`);
  assert(!/\barguments\b/.test(src), `${ROUTE_REL} reads arguments`);
});

test('AC-4 the shell script runs the script with no argument and reads its exit code', () => {
  const sh = fs.readFileSync(path.join(ROOT, SH_REL), 'utf8');
  const runs_ = sh.split(NL).filter((l) => /\bnode\b/.test(l) && !/^\s*(#|echo)/.test(l));
  assert(show(runs_) === show(['node "$(dirname "$0")/deleteAllRelationships.js"']), `the shell script runs ${show(runs_)}`);
  assert(/^RESULT=\$\?$/m.test(sh), 'the shell script does not read the exit code');
});

/* ─────────────── AC-5 ─────────────── */

test('AC-5 the route table and the registration are as they were', () => {
  const table = require(path.join(ROOT, 'src/middleware/routeAccess.js'));
  const entry = table.ROUTE_ACCESS[`POST ${ROUTE}`];
  assert(show(entry) === show({ access: 'owner-only', kind: 'action' }), `the table's entry is ${show(entry)}`); // owner-only since ADR graph-operations-first-slice/0125
  const others = Object.keys(table.ROUTE_ACCESS).filter((k) => k.toLowerCase().includes('delete-all-relationships') && k !== `POST ${ROUTE}`);
  assert(others.length === 0, `other entries name the route: ${show(others)}`);
  const index = fs.readFileSync(path.join(ROOT, 'src/api/index.js'), 'utf8');
  const lines = index.split(NL).filter((l) => l.includes(ROUTE));
  assert(show(lines.map((l) => l.trim())) === show([`app.post('${ROUTE}', pipeline.handleDeleteAllRelationships);`]), `the registration: ${show(lines)}`);
  const batch = fs.readFileSync(path.join(ROOT, 'src/api/pipeline/batch/index.js'), 'utf8');
  assert(/handleDeleteAllRelationships\s*}\s*=\s*require\('\.\/commands\/deleteAllRelationships'\)/.test(batch), 'the pipeline does not take the handler from its command file');
});

test('AC-5 through the real authMiddleware, a visitor gets 401 and a stranger 403, in any case and with a trailing slash; an admin gets 403 (owner-only since ADR graph-operations-first-slice/0125); the owner and a local caller reach the handler', () => {
  const OWNER = 'a'.repeat(64);
  const ADMIN = 'c'.repeat(64);
  const STRANGER = 'b'.repeat(64);
  const dir = path.join(TMP, 'access');
  fs.mkdirSync(dir, { recursive: true });
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const callers = {
    owner: { session: { authenticated: true, pubkey: OWNER }, proxied: true },
    admin: { session: { authenticated: true, pubkey: ADMIN }, proxied: true },
    stranger: { session: { authenticated: true, pubkey: STRANGER }, proxied: true },
    visitor: { session: null, proxied: true },
    local: { session: null, proxied: false },
  };
  const urls = [ROUTE, '/API/Delete-All-Relationships', `${ROUTE}/`];
  const requests = [];
  const want = {};
  for (const url of urls) {
    for (const [caller, status] of [['visitor', 401], ['stranger', 403], ['admin', 403]]) {
      const id = `${caller} ${url}`;
      requests.push({ id, method: 'POST', url, caller });
      want[id] = { status, reached: false };
    }
  }
  for (const caller of ['owner', 'local']) {
    const id = `${caller} ${ROUTE}`;
    requests.push({ id, method: 'POST', url: ROUTE, caller });
    want[id] = { status: 200, reached: true };
  }
  const spec = { mode: 'middleware', callers, routes: [{ method: 'POST', path: ROUTE }], requests, customers: [], timeoutMs: 60000 };
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const env = { ...process.env, TAPESTRY_SETTINGS_PATH: settings, BRAINSTORM_CONF_PATH: conf, BRAINSTORM_BASE_DIR: dir };
  const child = spawnSync(process.execPath, [HARNESS, specFile, outFile], { cwd: ROOT, env, encoding: 'utf8', timeout: 90000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* below */ }
  assert(data && !data.error, `the harness: ${data ? data.error : `no result (exit ${child.status}) ${(child.stderr || '').slice(-300)}`}`);
  assert(data.ownerFromConfig === OWNER, `the conf seam answered ${show(data.ownerFromConfig)}`);
  const problems = [];
  for (const [id, w] of Object.entries(want)) {
    const r = data.results.find((x) => x.id === id);
    if (!r) { problems.push(`${id}: no result`); continue; }
    if (r.status !== w.status || r.reached !== w.reached) problems.push(`${id}: ${r.status}${r.reached ? ', reached the handler' : ''}; expected ${w.status}${w.reached ? ', reached' : ', not reached'}`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-6 ─────────────── */

test('AC-6 in every case the last driver call is closeDriver, made once, and the script ends', () => {
  const problems = [];
  const all = [
    ...CASES.map((c) => [c.id, newRun(c.id)]),
    ['engine', engineRun()],
    ...Object.entries(stopRuns()).map(([k, r]) => [`stop ${k}`, r]),
    ...Object.entries(failureRuns()),
    ...Object.entries(usageRuns()).map(([a, r]) => [`argument ${show(a)}`, r]),
    ["a log that can't be written", logBlockedRun()],
  ];
  for (const [id, r] of all) {
    if (r.status === null) { problems.push(`${id}: the script did not end (${r.signal})`); continue; }
    const calls = r.driverCalls;
    if (!Array.isArray(calls) || !calls.length) { problems.push(`${id}: no driver call was recorded`); continue; }
    if (calls[calls.length - 1].fn !== 'closeDriver') problems.push(`${id}: the last driver call is ${calls[calls.length - 1].fn}`);
    if (calls.filter((k) => k.fn === 'closeDriver').length !== 1) problems.push(`${id}: closeDriver ran ${calls.filter((k) => k.fn === 'closeDriver').length} times`);
    // The exit code is set before the close: what closeDriver saw is what the run ended with (null for exit 0).
    const seen = calls[calls.length - 1].exitCode;
    const want = r.status === 0 ? null : r.status;
    if (seen !== want) problems.push(`${id}: the exit code when the driver was closed was ${show(seen)}, the run's ${r.status}`);
  }
  if (!Object.values(usageRuns()).some((r) => r.status === 1) || logBlockedRun().status !== 1) problems.push('no run exits 1 through the usage check and through fail');
  const fatal = newRun("a folder that can't be made");
  if (fatal.status !== 1) problems.push(`the fatal path exits ${fatal.status}`);
  assert(problems.length === 0, list(problems));
});

test('AC-6 a failed close writes one failure line and leaves the exit code the work set', () => {
  const pre = path.join(TMP, 'close-fails.js');
  fs.writeFileSync(pre, [
    "'use strict';",
    `const SD = require(${show(SD_FILE)});`,
    `const mod = require.cache[${show(DRIVER_HELPER)}].exports;`,
    'const close = mod.closeDriver;',
    `mod.closeDriver = async () => { await close(); throw SD.failure('unreachable', { marker: ${show(MARK)} }); };`,
    '',
  ].join(NL));
  const problems = [];
  for (const [id, want] of [['an empty graph', 0], ["a folder that can't be made", 1]]) {
    const r = runCase(caseById(id), { preloads: [pre] });
    if (r.status !== want) problems.push(`${id}: exit ${r.status}, expected ${want}`);
    const lines = r.stderr.split(NL).filter((l) => l.startsWith('[failure] '));
    if (lines.length !== 1 || !lines[0].startsWith('[failure] close the driver: Neo4j unreachable')) problems.push(`${id}: the failure lines are ${show(lines)}`);
    for (const l of leaks(r)) problems.push(`${id}: ${l}`);
    const calls = r.driverCalls || [];
    if (!calls.length || calls[calls.length - 1].fn !== 'closeDriver') problems.push(`${id}: the calls are ${show(fnsOf(calls))}`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-6 the file calls process.exit nowhere', () => {
  assert(!/process\.exit\s*\(/.test(fs.readFileSync(path.join(ROOT, REL), 'utf8')), `process.exit in ${REL}`);
});

/* ─────────────── AC-7 ─────────────── */

test("AC-7 each failure kind at the count and at a batch logs a fixed sentence, and nothing of the driver's error is left anywhere", () => {
  const problems = [];
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    for (const at of ['count', 'batch']) {
      const r = failureRuns()[`${at}|${kind}`];
      const id = `${at}, ${kind}`;
      if (r.status !== 0) problems.push(`${id}: exit ${r.status}`);
      const line = `<time>: ${LINE[at]}: ${LABEL[at]} failed: ${k.reason}`;
      const out = entries(r.stdout, r.root);
      const log = r.files[LOG] ? entries(r.files[LOG], r.root) : [];
      const times = at === 'count' ? 2 : 1;
      if (out.filter((l) => l === line).length !== times) problems.push(`${id}: stdout has ${out.filter((l) => l === line).length} of ${show(line)}, expected ${times}: ${show(out)}`);
      if (log.filter((l) => l === line).length !== times) problems.push(`${id}: the log file has ${log.filter((l) => l === line).length} of ${show(line)}`);
      for (const l of leaks(r)) problems.push(`${id}: ${l}`);
    }
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-12 ─────────────── */

test('AC-12 a run past 2 minutes answers once, from the timer; the close logs the completion and throws nothing', () => {
  const run = newRun('an empty graph');
  const r = longRunAnswer({ stdout: run.stdout, stderr: run.stderr });
  const problems = [];
  if (show(r.commands) !== show([INSTALLED_SH])) problems.push(`the route ran ${show(r.commands)}`);
  if (r.timers.length !== 1) problems.push(`${r.timers.length} timers of 2 minutes`);
  if (r.thrown) problems.push(`the close listener threw ${r.thrown.code || r.thrown.message}`);
  const initiated = { success: true, continueInBackground: true, message: 'Delete all relationships initiated', output: 'Delete all relationships process started. This process will continue in the background.\n' };
  if (r.answers.length !== 1) problems.push(`the route answered ${r.answers.length} times: ${show(r.answers.map((a) => a.message))}`);
  else if (show(r.answers[0]) !== show(initiated)) problems.push(`the answer is ${show(r.answers[0])}`);
  if (!r.logs.includes('Delete all relationships process completed with code 0')) problems.push(`no completion line: ${show(r.logs)}`);
  assert(problems.length === 0, list(problems));
});

/* ─────────────── edge cases ─────────────── */

test('edge: a count or batch with no whole number in its row fails as unexpected, and integers read as numbers', () => {
  const problems = [];
  const noRow = runCase({ id: 'no row', answers: { batch: 0 } }, { extraRules: [{ match: PICK.count, rows: [] }] });
  if (!entries(noRow.stdout, noRow.root).includes('<time>: Error counting relationships: count relationships failed: unexpected')) problems.push(`a count with no row: ${show(noRow.stdout.slice(-400))}`);
  const nullBatch = runCase({ id: 'null batch', answers: { count: 5 } }, { extraRules: [{ match: PICK.batch, rows: [{ deleted: null }] }] });
  const nb = entries(nullBatch.stdout, nullBatch.root);
  if (!nb.includes('<time>: Error deleting batch: delete relationships batch failed: unexpected')) problems.push(`a batch with null: ${show(nullBatch.stdout.slice(-400))}`);
  if (nullBatch.status !== 0) problems.push(`a batch with null: exit ${nullBatch.status}`);
  const plain = runCase({ id: 'plain numbers', answers: {} }, { extraRules: [{ match: PICK.count, rows: [{ count: 5 }] }, { match: PICK.batch, rows: [{ deleted: 5 }] }] });
  const pl = entries(plain.stdout, plain.root);
  if (!pl.includes('<time>: Found 5 relationships to delete') || !pl.includes('<time>: Deleted 5 relationships in this batch')) problems.push(`numbers as numbers: ${show(pl)}`);
  assert(problems.length === 0, list(problems));
});

test("edge: a log file that can't be written ends with one failure line and exit 1", () => {
  const r = logBlockedRun();
  assert(r.status === 1, `exit ${r.status}`);
  const lines = r.stderr.split(NL).filter((l) => l.startsWith('[failure] '));
  assert(lines.length === 1 && lines[0].startsWith('[failure] delete all relationships: '), `the failure lines are ${show(lines)}: ${show(r.stderr.slice(-400))}`);
  assert(!/^\s+at /m.test(r.stderr), `stderr holds a stack: ${show(r.stderr.slice(-400))}`);
});

/* ─────────────── recording what the old code gave ─────────────── */

/** Run every case on the code before the change and write the fixture. Refuses once the script left cypher-shell. */
async function recordBefore() {
  if (!/lib\/cypher-shell/.test(fs.readFileSync(path.join(ROOT, REL), 'utf8'))) throw new Error(`${REL} no longer runs cypher-shell: the fixture records the code before story 26`);
  setUp();
  try {
    const story13 = JSON.parse(fs.readFileSync(STORY13_FIXTURE, 'utf8')).sites;
    const ids = ['deleteAllRelationships count', 'deleteAllRelationships batch'];
    const sites = Object.fromEntries(ids.map((id) => [id, story13[id]]));
    const recorded = {};
    let empty = null;
    for (const c of CASES) {
      const r = runCase(c, { old: true });
      if (c.id === 'an empty graph') empty = r;
      recorded[c.id] = { ...normalized(r), cypherShellCalls: cypherShellCalls(r) };
    }
    const routed = await routeAnswer({ stdout: empty.stdout, stderr: empty.stderr });
    const answer = { commands: routed.commands, headers: routed.headers, answer: answerShape(routed.answers[0], empty.root) };
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, `${JSON.stringify({
      recorded: 'against the code before story security-auth-exposure #26, by recordBefore() in test/delete-all-relationships-on-the-driver.test.js; sites copied from test/fixtures/one-helper-runs-cypher-shell/before.json',
      sites,
      runs: recorded,
      answer,
    }, null, 2)}\n`);
    console.log(`recorded ${CASES.length} runs and the route's answer to ${path.relative(ROOT, FIXTURE)}`);
  } finally {
    tearDown();
  }
}

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- deleting all relationships on the Bolt driver (epic security-auth-exposure, Story 26) ---');
  let pass = 0;
  let fail = 0;
  const failures = [];
  setUp();
  try {
    for (const [name, fn] of tests) {
      try {
        await fn();
        console.log(`  PASS  ${name}`);
        pass++;
      } catch (err) {
        console.log(`  FAIL  ${name}\n        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    tearDown();
  }
  console.log(`\ndelete-all-relationships-on-the-driver: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  if (process.argv.includes('--record-before')) {
    recordBefore().catch((e) => { console.error(e); process.exitCode = 1; });
  } else {
    process.exitCode = 1;
    run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
  }
}

module.exports = { run };
