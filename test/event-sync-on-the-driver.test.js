'use strict';
/**
 * Story security-auth-exposure #22: event sync runs on the Bolt driver.
 *   Story: engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.md
 *   Plan:  engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md
 *
 * Stack-free: no Neo4j, no strfry, no network. Three things stand in:
 *   - src/lib/neo4j-driver.js, with test/helpers/neo4jDriverStandIn.js (ADR 0010 Decision 10), installed before
 *     src/api/neo4j/eventSync.js is required and set with rules per case. It records each call's function, query,
 *     parameters and transaction config; its engine form runs statements on test/helpers/cypherEngine.js.
 *   - child_process, with test/helpers/failingChildProcess.js: its rules answer `strfry scan`, or fail it, and it
 *     records every call.
 *   - the neo4j-driver package's driver(), with a recording fake local to this suite, for the cases that test the
 *     helper's writeCypher and writeStatements themselves.
 * Handlers are called in this process with a mock request and response. stdout and stderr are captured at the stream,
 * so every console line and every direct write is searched. The driver failures carry a random marker, a host and port
 * and the query text in their messages.
 *
 * test/fixtures/event-sync-on-the-driver/answers-before.json holds the three event answers story 13's suite recorded
 * from the code before that story, and the rows they came from, written as the driver gives them.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const util = require('util');
const crypto = require('crypto');

const FCP = require('./helpers/failingChildProcess');
const SD = require('./helpers/neo4jDriverStandIn');
const E = require('./helpers/cypherEngine');

// The real spawnSync, taken before the child_process stand-in replaces it.
const realSpawnSync = FCP.REAL.spawnSync;

const ROOT = path.resolve(__dirname, '..');
const EVENT_SYNC = require.resolve(path.join(ROOT, 'src/api/neo4j/eventSync.js'));
const DRIVER_HELPER = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver.js'));
// Deleted in story 28; a require of it would show in require.cache under this path.
const SHELL_HELPER = path.join(ROOT, 'src/lib/cypher-shell.js');
const ANSWER_FAILURE = path.join(ROOT, 'src/lib/answer-failure.js');
const FIXTURE = path.join(ROOT, 'test/fixtures/event-sync-on-the-driver/answers-before.json');
const neo4jPkg = require(path.join(ROOT, 'node_modules/neo4j-driver'));

const MARK = `S22${crypto.randomBytes(10).toString('hex')}`;
const PASSWORD = `pw ${MARK} $HOME`;
const NL = '\n';

const CHECK_FAILED = 'Could not read the event from Neo4j.';
const UPDATE_FAILED = 'Could not update the event in Neo4j.';
const UUIDS_FAILED = 'Could not read event uuids from Neo4j.';

// The queries, by what they read or write.
const CHECK_READ = /RETURN e\.id AS id, e\.created_at AS created_at, e\.uuid AS uuid, e\.name AS name/;
const NODE_READ = /RETURN e\.id AS id, e\.created_at AS created_at LIMIT 1/;
const UUIDS_READ = /RETURN n\.uuid AS uuid/;
const HOLDS_READ = /UNWIND \$uuids/;
const DELETE_TAGS = /-\[r:HAS_TAG\]->\(t:NostrEventTag\) DETACH DELETE t/;
// The exact texts ADR 0010 gives them.
const EXACT = {
  check: 'MATCH (e:NostrEvent|TapestryNode {uuid: $uuid}) RETURN e.id AS id, e.created_at AS created_at, e.uuid AS uuid, e.name AS name LIMIT 1',
  node: 'MATCH (e:NostrEvent|TapestryNode {uuid: $uuid}) RETURN e.id AS id, e.created_at AS created_at LIMIT 1',
  deleteTags: 'MATCH (e:NostrEvent|TapestryNode {uuid: $uuid})-[r:HAS_TAG]->(t:NostrEventTag) DETACH DELETE t',
};

const PK = 'ab'.repeat(32);
const SIG = 'ef'.repeat(64);

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const same = (a, b) => show(a) === show(b);

let FIX = null;
const fixture = () => { if (!FIX) FIX = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')); return FIX; };
const UUID = () => fixture().request.uuid;
const EVENT = () => fixture().strfry[0];

/* ─────────────── setup ─────────────── */

let TMP;
let CONF;
let sd;
let cp;
const ENV_KEYS = ['BRAINSTORM_CONF_PATH', 'BRAINSTORM_LOG_DIR', 'NEO4J_URI', 'NEO4J_USER', 'NEO4J_PASSWORD', 'NEO4J_USERNAME', 'NEO4J_ADDRESS', 'TA_PUBKEY'];
const SAVED_ENV = {};

function setUp() {
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'event-sync-on-the-driver-'));
  for (const k of ENV_KEYS) { SAVED_ENV[k] = process.env[k]; delete process.env[k]; }
  CONF = path.join(TMP, 'brainstorm.conf');
  fs.writeFileSync(CONF, `export NEO4J_URI="bolt://s22-conf-host.invalid:7687"${NL}export NEO4J_USER="s22-user"${NL}export NEO4J_PASSWORD="${PASSWORD}"${NL}`);
  process.env.BRAINSTORM_CONF_PATH = CONF;
  process.env.BRAINSTORM_LOG_DIR = path.join(TMP, 'no-logs-here');
  process.env.TA_PUBKEY = 'ff'.repeat(32);
  cp = FCP.install({ marker: MARK, kind: null, stderr: true, rules: [] });
  sd = SD.install({ marker: MARK });
}

function tearDown() {
  if (sd) sd.uninstall();
  FCP.uninstall();
  delete require.cache[EVENT_SYNC];
  for (const k of ENV_KEYS) { if (SAVED_ENV[k] === undefined) delete process.env[k]; else process.env[k] = SAVED_ENV[k]; }
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ }
}

const eventSync = () => require(EVENT_SYNC);

/** Set both stand-ins for a case and clear what they recorded. */
function scenario({ driver = [], child = [], engine = null } = {}) {
  sd.setRules(driver);
  sd.setEngine(engine);
  cp.setScenario({ marker: MARK, kind: null, stderr: true, rules: child });
  sd.takeCalls();
  cp.takeCalls();
}
const STRFRY_EVENTS = (events) => ({ match: '^strfry scan', events });
// strfry answers this event for any filter, so a request uuid strfry wouldn't match still reaches the import.
const STRFRY_ANY = (event) => ({ match: '^strfry scan', stdout: `${JSON.stringify(event)}${NL}` });

/* ─────────────── calling handlers ─────────────── */

/** Run fn with stdout and stderr captured; { result, output }. */
async function captured(fn) {
  const chunks = [];
  const saved = { out: process.stdout.write, err: process.stderr.write };
  const grab = (chunk, ...rest) => { chunks.push(String(chunk)); const cb = rest.find((x) => typeof x === 'function'); if (cb) cb(); return true; };
  process.stdout.write = grab;
  process.stderr.write = grab;
  try {
    const result = await fn();
    await new Promise((r) => setImmediate(r));
    return { result, output: chunks.join('') };
  } finally {
    process.stdout.write = saved.out;
    process.stderr.write = saved.err;
  }
}

/** Call a handler; resolves { status, body } when it answers, or { timedOut } after a while. */
function callHandler(handler, req) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ timedOut: true }), 5000);
    const res = {
      statusCode: 200,
      headersSent: false,
      status(c) { this.statusCode = c; return this; },
      json(o) { clearTimeout(timer); this.headersSent = true; resolve({ status: this.statusCode, body: JSON.parse(JSON.stringify(o)) }); return this; },
      end() { clearTimeout(timer); resolve({ status: this.statusCode, body: undefined }); },
    };
    Promise.resolve(handler({ query: {}, body: {}, params: {}, headers: {}, ...req }, res)).catch((e) => {
      clearTimeout(timer); resolve({ threw: String(e && e.message) });
    });
  });
}

const check = (uuid) => captured(() => callHandler(eventSync().handleEventCheck, { query: { uuid } }));
const update = (uuid) => captured(() => callHandler(eventSync().handleEventUpdate, { method: 'POST', body: { uuid } }));
const uuids = () => captured(() => callHandler(eventSync().handleEventUuids, {}));

/** What of a driver's error, strfry's command line or Node's error text a text holds; [] when none. */
function traces(text) {
  const t = String(text);
  const found = [];
  if (t.includes(MARK)) found.push('the marker');
  if (t.includes('sdriver-host')) found.push("the driver error's host");
  if (t.includes('Command failed')) found.push("Node's error text");
  if (/strfry scan/.test(t)) found.push("strfry's command line");
  return found;
}
const failureLines = (output) => output.split(NL).filter((l) => l.startsWith('[failure]'));

const reads = (calls) => calls.filter((c) => c.access === 'read');
const writes = (calls) => calls.filter((c) => c.access === 'write');
const strfryOnly = (calls) => calls.every((c) => /^strfry scan /.test(FCP.commandLine(c)));
const stripped = (s) => String(s).trim().replace(/;*$/, '');

/* ─────────────── AC-1: reads go through the driver, with the uuid as a parameter ─────────────── */

/** uuids that would break a query built as text, each with its own marker so the text can be searched for it. */
const ODD_UUIDS = [
  `39998:${PK}:s22a-it's`,
  `39998:${PK}:s22b-back\\slash`,
  `39998:${PK}:s22c-line\nbreak`,
  `39998:${PK}:s22d-a,comma`,
  `39998:${PK}:s22e-cost$5`,
  `39998:${PK}:s22f-${'x'.repeat(300)}`,
];
const markOf = (uuid) => /s22[a-f]-/.exec(uuid)[0];

test('AC-1 event-check reads through runCypher with the uuid as a parameter and a 15 s timeout, for uuids holding a quote, a backslash, a line break and a comma', async () => {
  const texts = new Set();
  for (const uuid of ODD_UUIDS) {
    scenario({ child: [STRFRY_EVENTS([])] });
    const { result } = await check(uuid);
    const calls = sd.takeCalls();
    const read = calls.filter((c) => c.fn === 'runCypher' && CHECK_READ.test(c.cypher));
    assert(read.length === 1, `${show(markOf(uuid))}: ${read.length} event-check reads through runCypher (calls: ${show(calls.map((c) => c.fn))})`);
    assert(same(read[0].params, { uuid }), `${show(markOf(uuid))}: the parameters are ${show(read[0].params)}`);
    assert(same(read[0].txConfig, { timeout: 15000 }), `${show(markOf(uuid))}: the transaction config is ${show(read[0].txConfig)}`);
    assert(!read[0].cypher.includes(markOf(uuid)), `${show(markOf(uuid))}: the query text holds the uuid: ${read[0].cypher}`);
    assert(read[0].cypher === EXACT.check, `the query is ${show(read[0].cypher)}`);
    assert(writes(calls).length === 0, `${show(markOf(uuid))}: event-check wrote`);
    assert(result.status === 200 && result.body && result.body.status === 'not_found', `${show(markOf(uuid))}: the route answered ${show(result)}`);
    texts.add(read[0].cypher);
  }
  assert(texts.size === 1, `the query text changes with the uuid: ${show([...texts])}`);
});

test('AC-1 event-check given a uuid that is not a string reads it as a parameter, finds nothing and answers as before', async () => {
  const odd = ['a', 'b'];
  scenario({ child: [STRFRY_EVENTS([])] });
  const { result, output } = await check(odd);
  const read = sd.takeCalls().filter((c) => c.fn === 'runCypher' && CHECK_READ.test(c.cypher));
  assert(read.length === 1 && same(read[0].params, { uuid: odd }), `the read: ${show(read)}`);
  assert(result.status === 500 && same(result.body, { success: false, error: CHECK_FAILED }), `the answer: ${show(result)}`);
  const lines = failureLines(output);
  assert(lines.length === 1 && /^\[failure\] event check: unexpected( |$)/.test(lines[0]), `the log: ${show(lines)}`);
});

test('AC-1 event-update reads the node through runCypher with the uuid as a parameter and a 15 s timeout', async () => {
  for (const uuid of [UUID(), ...ODD_UUIDS]) {
    scenario({ child: [STRFRY_ANY(EVENT())] });
    const { result } = await update(uuid);
    const calls = sd.takeCalls();
    const read = calls.filter((c) => c.fn === 'runCypher' && NODE_READ.test(c.cypher));
    assert(read.length === 1, `${show(uuid.slice(-20))}: ${read.length} node reads through runCypher (calls: ${show(calls.map((c) => c.fn))}); answer ${show(result)}`);
    assert(same(read[0].params, { uuid }), `the parameters are ${show(read[0].params)}`);
    assert(same(read[0].txConfig, { timeout: 15000 }), `the transaction config is ${show(read[0].txConfig)}`);
    if (uuid !== UUID()) assert(!read[0].cypher.includes(markOf(uuid)), `the query text holds the uuid: ${read[0].cypher}`);
    assert(read[0].cypher === EXACT.node, `the query is ${show(read[0].cypher)}`);
    assert(result.status === 200 && result.body.success === true, `the route answered ${show(result)}`);
  }
});

test('AC-1 event-uuids reads through runCypher with no parameter and a 15 s timeout', async () => {
  scenario();
  const { result } = await uuids();
  const calls = sd.takeCalls();
  const read = calls.filter((c) => c.fn === 'runCypher' && UUIDS_READ.test(c.cypher));
  assert(read.length === 1 && calls.length === 1, `event-uuids made ${show(calls.map((c) => c.fn))}`);
  assert(!read[0].params || Object.keys(read[0].params).length === 0, `the parameters are ${show(read[0].params)}`);
  assert(same(read[0].txConfig, { timeout: 15000 }), `the transaction config is ${show(read[0].txConfig)}`);
  assert(read[0].cypher.trim() === 'MATCH (n:NostrEvent) RETURN n.uuid AS uuid', `the query is ${show(read[0].cypher)}`);
  assert(result.status === 200 && same(result.body, { success: true, uuids: [] }), `the route answered ${show(result)}`);
});

/* ─────────────── AC-2: event-update writes in one call ─────────────── */

test('AC-2 event-update at a node that exists hands the delete of its tags and the import to one writeStatements call, delete first, with a 30 s timeout', async () => {
  scenario({ driver: [{ fn: 'runCypher', match: NODE_READ, rows: fixture().rows.eventUpdate }], child: [STRFRY_EVENTS([EVENT()])] });
  const { result } = await update(UUID());
  const calls = sd.takeCalls();
  const w = writes(calls);
  assert(w.length === 1 && w[0].fn === 'writeStatements', `the writes: ${show(w.map((c) => c.fn))}`);
  assert(same(w[0].txConfig, { timeout: 30000 }), `the transaction config is ${show(w[0].txConfig)}`);
  const [first, ...rest] = w[0].statements;
  assert(first.cypher === EXACT.deleteTags, `the first statement is not the delete of the node's tags: ${first.cypher}`);
  assert(same(first.params, { uuid: UUID() }), `the delete's parameters are ${show(first.params)}`);
  assert(!first.cypher.includes(UUID()), `the delete's text holds the uuid: ${first.cypher}`);
  const want = eventSync().buildImportCypher(EVENT()).map(stripped);
  assert(same(rest.map((s) => stripped(s.cypher)), want), `the statements after the delete are not the import's, in order:${NL}        ${show(rest.map((s) => s.cypher.slice(0, 80)))}`);
  assert(same(result, { status: 200, body: { success: true, action: 'updated', uuid: UUID(), eventId: EVENT().id } }), `the answer: ${show(result)}`);
});

test('AC-2 event-update at a new address hands the import alone to one writeStatements call', async () => {
  scenario({ child: [STRFRY_EVENTS([EVENT()])] });
  const { result } = await update(UUID());
  const calls = sd.takeCalls();
  assert(calls.some((c) => c.fn === 'runCypher' && NODE_READ.test(c.cypher)), 'the node was never read');
  const w = writes(calls);
  assert(w.length === 1 && w[0].fn === 'writeStatements', `the writes: ${show(w.map((c) => c.fn))}`);
  assert(same(w[0].txConfig, { timeout: 30000 }), `the transaction config is ${show(w[0].txConfig)}`);
  const want = eventSync().buildImportCypher(EVENT()).map(stripped);
  assert(same(w[0].statements.map((s) => stripped(s.cypher)), want), `the statements are not the import alone: ${show(w[0].statements.map((s) => s.cypher.slice(0, 80)))}`);
  assert(same(result, { status: 200, body: { success: true, action: 'imported', uuid: UUID(), eventId: EVENT().id } }), `the answer: ${show(result)}`);
});

/* ─────────────── AC-3: a failed write leaves nothing ─────────────── */

const SLUG = 's22-engine';
const ENGINE_UUID = `39998:${PK}:${SLUG}`;
const OLD = { id: '0a'.repeat(32), pubkey: PK, kind: 39998, created_at: 1700000000, tags: [['d', SLUG], ['names', 's22 old'], ['t', 's22-old-only']], content: '', sig: SIG };
const NEW = { id: 'cd'.repeat(32), pubkey: PK, kind: 39998, created_at: 1700000100, tags: [['d', SLUG], ['names', 's22 new'], ['e', 'fe'.repeat(32)]], content: '', sig: SIG };

/** A graph holding OLD, imported by today's builder on the engine. */
function graphWithOld() {
  const state = { nodes: [], rels: [], nextEid: 1 };
  for (const q of eventSync().buildImportCypher(OLD)) E.run(state, q, {});
  return state;
}
/** The uuids of the tag nodes the node at an address holds. */
function tagsAt(state, uuid) {
  const node = state.nodes.find((n) => n.props.uuid === uuid && !n.labels.includes('NostrEventTag'));
  assert(node, `no node at ${uuid}`);
  const byEid = new Map(state.nodes.map((n) => [n.eid, n]));
  return state.rels.filter((r) => r.type === 'HAS_TAG' && r.from === node.eid).map((r) => byEid.get(r.to).props.uuid).sort();
}
const tagUuids = (event) => event.tags.map((t, i) => `${event.id.slice(-8)}_${i}_${t[0]}`).sort();

test("AC-3 on the Cypher engine, an import statement that fails leaves the node's old tags and nothing of the call", async () => {
  const state = graphWithOld();
  const before = show(state);
  assert(same(tagsAt(state, ENGINE_UUID), tagUuids(OLD)), 'the graph does not start with the old letter\'s tags');
  scenario({
    engine: { state },
    driver: [{ fn: 'runCypher', match: HOLDS_READ, rows: [] }, { fn: 'writeStatements', match: /MERGE \(ref:NostrEvent \{id:/, fail: 'database error' }],
    child: [STRFRY_EVENTS([NEW])],
  });
  const { result } = await update(ENGINE_UUID);
  const calls = sd.takeCalls();
  const w = writes(calls);
  assert(w.length === 1 && w[0].fn === 'writeStatements' && w[0].rolledBack === true, `the write: ${show(w.map((c) => ({ fn: c.fn, rolledBack: c.rolledBack })))}`);
  assert(w[0].ran === w[0].statements.length && w[0].ran > 2, `the delete and the import's earlier statements ran before the last failed: ran ${w[0].ran} of ${w[0].statements.length}`);
  assert(same(result, { status: 500, body: { success: false, error: UPDATE_FAILED } }), `the answer: ${show(result)}`);
  assert(show(state) === before, 'the graph changed: something of the failed call was kept');
  assert(same(tagsAt(state, ENGINE_UUID), tagUuids(OLD)), `the node's tags: ${show(tagsAt(state, ENGINE_UUID))}`);
});

test("AC-3 on the Cypher engine, an update leaves the node with the new letter's tags only", async () => {
  const state = graphWithOld();
  scenario({ engine: { state }, driver: [{ fn: 'runCypher', match: HOLDS_READ, rows: [] }], child: [STRFRY_EVENTS([NEW])] });
  const { result } = await update(ENGINE_UUID);
  assert(same(result, { status: 200, body: { success: true, action: 'updated', uuid: ENGINE_UUID, eventId: NEW.id } }), `the answer: ${show(result)}`);
  const w = writes(sd.takeCalls());
  assert(w.length === 1 && w[0].fn === 'writeStatements' && !w[0].rolledBack, `the write: ${show(w.map((c) => c.fn))}`);
  assert(same(tagsAt(state, ENGINE_UUID), tagUuids(NEW)), `the node's tags: ${show(tagsAt(state, ENGINE_UUID))}, expected ${show(tagUuids(NEW))}`);
  const oldSuffix = `${OLD.id.slice(-8)}_`;
  const left = state.nodes.filter((n) => n.labels.includes('NostrEventTag') && String(n.props.uuid).startsWith(oldSuffix));
  assert(left.length === 0, `the old letter's tag nodes are still in the graph: ${show(left.map((n) => n.props.uuid))}`);
  const node = state.nodes.find((n) => n.props.uuid === ENGINE_UUID);
  assert(node.props.id === NEW.id && node.props.name === 's22 new', `the node: ${show(node.props)}`);
});

/* ─────────────── AC-4: the driver helper ─────────────── */

/**
 * The real helper, loaded apart, over a fake of the package's driver(). script.rows[i] are the records the i-th run
 * answers (plain objects); script.failAt fails the run at that index with script.error. executeWrite runs its work
 * 1 + script.retries times, as the driver does after an error it can retry, and answers the last run's result; with
 * script.commitError it rejects with that after the work resolves, as a failed commit does. Returns { helper, log }.
 */
async function withRealHelper(script, fn) {
  const log = { sessions: [], drivers: 0 };
  let i = 0;
  const record = (obj) => ({ keys: Object.keys(obj), get: (k) => obj[k] });
  const answer = () => {
    const at = i++;
    if (script.failAt === at) return Promise.reject(script.error);
    return Promise.resolve({ records: ((script.rows && script.rows[at]) || []).map(record), summary: {} });
  };
  const fakeDriver = {
    session(opts) {
      const s = { mode: opts && opts.defaultAccessMode, runs: [], executeWrites: [], executeReads: [], txRuns: [], closed: false };
      log.sessions.push(s);
      const tx = { run(cypher, params, ...more) { s.txRuns.push({ cypher, params, more }); return answer(); } };
      return {
        run(cypher, params, txConfig) { s.runs.push({ cypher, params, txConfig }); return answer(); },
        async executeWrite(work, txConfig) {
          s.executeWrites.push({ txConfig, runs: 0 });
          let out;
          for (let k = 0; k <= (script.retries || 0); k++) { s.executeWrites[s.executeWrites.length - 1].runs++; out = await work(tx); }
          if (script.commitError) throw script.commitError;
          return out;
        },
        async executeRead(work, txConfig) { s.executeReads.push({ txConfig }); return work(tx); },
        async close() { s.closed = true; },
      };
    },
    async close() {},
  };
  const realDriver = neo4jPkg.driver;
  neo4jPkg.driver = () => { log.drivers++; return fakeDriver; };
  const saved = require.cache[DRIVER_HELPER];
  delete require.cache[DRIVER_HELPER];
  let helper;
  try {
    helper = require(DRIVER_HELPER);
  } finally {
    if (saved) require.cache[DRIVER_HELPER] = saved;
    else delete require.cache[DRIVER_HELPER];
  }
  try {
    // The conf reader logs each key it reads; the suite's output stays the cases'.
    return (await captured(() => fn(helper, log))).result;
  } finally {
    try { await helper.closeDriver(); } catch { /* the fake's close */ }
    neo4jPkg.driver = realDriver;
  }
}
const statementsOf = (n) => Array.from({ length: n }, (_, k) => ({ cypher: `MATCH (s22:S22 {k: $k}) SET s22.n = ${k}`, params: { k: `k${k}` } }));

test('AC-4 writeStatements runs every statement in order inside one executeWrite, in a write session, with the txConfig given', async () => {
  await withRealHelper({}, async (helper, log) => {
    assert(typeof helper.writeStatements === 'function', 'src/lib/neo4j-driver.js exports no writeStatements');
    const statements = statementsOf(3);
    await helper.writeStatements(statements, { timeout: 1234 });
    assert(log.sessions.length === 1, `${log.sessions.length} sessions opened`);
    const s = log.sessions[0];
    assert(s.mode === neo4jPkg.session.WRITE, `the session's access mode is ${show(s.mode)}`);
    assert(s.executeWrites.length === 1 && same(s.executeWrites[0].txConfig, { timeout: 1234 }), `executeWrite calls: ${show(s.executeWrites)}`);
    assert(s.runs.length === 0 && s.executeReads.length === 0, 'a statement ran outside the transaction function');
    assert(same(s.txRuns.map((r) => ({ cypher: r.cypher, params: r.params })), statements), `the statements ran as ${show(s.txRuns)}`);
    assert(s.closed, 'the session was not closed');
  });
});

test('AC-4 writeStatements runs nothing after a statement that fails, rejects with that error, and closes its session', async () => {
  const error = SD.failure('database error', { marker: MARK, cypher: 'the second' });
  await withRealHelper({ failAt: 1, error }, async (helper, log) => {
    assert(typeof helper.writeStatements === 'function', 'src/lib/neo4j-driver.js exports no writeStatements');
    let got = null;
    try { await helper.writeStatements(statementsOf(3), { timeout: 1 }); } catch (e) { got = e; }
    assert(got === error, `it rejected with ${got && got.message}`);
    const s = log.sessions[0];
    assert(s && s.txRuns.length === 2, `${s ? s.txRuns.length : 0} statements ran; the third must not`);
    assert(s.closed, 'the session was not closed');
  });
});

test('AC-4 writeStatements resolves one row list per statement, each row converted as toJS converts it', async () => {
  const rows = [[{ n: neo4jPkg.int(7), s: 'x' }, { n: neo4jPkg.int(8), s: null }], [], [{ list: [neo4jPkg.int(1), 'y'] }]];
  await withRealHelper({ rows }, async (helper) => {
    assert(typeof helper.writeStatements === 'function', 'src/lib/neo4j-driver.js exports no writeStatements');
    const got = await helper.writeStatements(statementsOf(3), { timeout: 1 });
    assert(same(got, [[{ n: 7, s: 'x' }, { n: 8, s: null }], [], [{ list: [1, 'y'] }]]), `it resolved ${show(got)}`);
  });
});

test('AC-4 writeStatements is safe to retry: when the driver runs the transaction function again, it resolves with the last run\'s rows alone', async () => {
  const rows = [[{ n: 1 }], [{ n: 2 }], [{ n: 3 }], [{ n: 4 }]];
  await withRealHelper({ rows, retries: 1 }, async (helper, log) => {
    const got = await helper.writeStatements(statementsOf(2), { timeout: 1 });
    const s = log.sessions[0];
    assert(s.executeWrites.length === 1 && s.executeWrites[0].runs === 2 && s.txRuns.length === 4, `the fake did not run the work twice: ${show(s.executeWrites)}, ${s.txRuns.length} statements`);
    assert(same(got, [[{ n: 3 }], [{ n: 4 }]]), `it resolved ${show(got)}; a retry must start with no rows`);
    assert(s.closed, 'the session was not closed');
  });
});

test('AC-4 writeStatements rejects with the error of a commit that fails after its statements ran, and closes its session', async () => {
  const error = SD.failure('unreachable', { marker: MARK, cypher: 'the commit' });
  await withRealHelper({ commitError: error }, async (helper, log) => {
    let got = null;
    try { await helper.writeStatements(statementsOf(3), { timeout: 1 }); } catch (e) { got = e; }
    assert(got === error, `it rejected with ${got && got.message}`);
    const s = log.sessions[0];
    assert(s && s.txRuns.length === 3, `${s ? s.txRuns.length : 0} statements ran before the commit`);
    assert(s.closed, 'the session was not closed');
  });
});

test('AC-4 writeStatements with an empty list resolves [] and opens no session', async () => {
  await withRealHelper({}, async (helper, log) => {
    assert(typeof helper.writeStatements === 'function', 'src/lib/neo4j-driver.js exports no writeStatements');
    const got = await helper.writeStatements([], { timeout: 1 });
    assert(same(got, []), `it resolved ${show(got)}`);
    assert(log.sessions.length === 0, `${log.sessions.length} sessions opened`);
  });
});

test('AC-4 writeCypher passes txConfig to session.run, and a call with two arguments passes none', async () => {
  await withRealHelper({ rows: [[{ c: neo4jPkg.int(2) }], []] }, async (helper, log) => {
    const got = await helper.writeCypher('MATCH (n) SET n.s22 = $v RETURN count(n) AS c', { v: 1 }, { timeout: 4321 });
    await helper.writeCypher('MATCH (n) SET n.s22 = $v', { v: 2 });
    assert(same(got, [{ c: 2 }]), `writeCypher resolved ${show(got)}`);
    const [a, b] = log.sessions;
    assert(a && b && a.mode === neo4jPkg.session.WRITE && b.mode === neo4jPkg.session.WRITE, `the access modes: ${show(log.sessions.map((s) => s.mode))}`);
    assert(same(a.runs[0].txConfig, { timeout: 4321 }), `with a txConfig, session.run got ${show(a.runs[0].txConfig)}`);
    assert(b.runs[0].txConfig === undefined, `with two arguments, session.run got ${show(b.runs[0].txConfig)}`);
    assert(a.closed && b.closed, 'a session was not closed');
  });
});

test('AC-1 the helper\'s runCypher opens a read session and passes txConfig to session.run, and a call with two arguments passes none', async () => {
  await withRealHelper({ rows: [[{ c: neo4jPkg.int(3) }], []] }, async (helper, log) => {
    const got = await helper.runCypher('MATCH (n) RETURN count(n) AS c', { v: 1 }, { timeout: 15000 });
    await helper.runCypher('MATCH (n) RETURN n', { v: 2 });
    assert(same(got, [{ c: 3 }]), `runCypher resolved ${show(got)}`);
    const [a, b] = log.sessions;
    assert(a && b && a.mode === neo4jPkg.session.READ && b.mode === neo4jPkg.session.READ, `the access modes: ${show(log.sessions.map((s) => s.mode))}`);
    assert(same(a.runs[0].txConfig, { timeout: 15000 }), `with a txConfig, session.run got ${show(a.runs[0].txConfig)}`);
    assert(b.runs[0].txConfig === undefined, `with two arguments, session.run got ${show(b.runs[0].txConfig)}`);
    assert(a.closed && b.closed, 'a session was not closed');
  });
});

/* ─────────────── AC-5: executeCypher keeps its contract ─────────────── */

test('AC-5 executeCypher hands its statements, trimmed of trailing semicolons, to one writeStatements call with a 30 s timeout, and resolves with undefined', async () => {
  scenario();
  const { result } = await captured(async () => {
    try { return { value: await eventSync().executeCypher(['MATCH (n) RETURN n', '  RETURN 1;;  ', 'RETURN 2']) }; } catch (e) { return { error: e.message }; }
  });
  const calls = sd.takeCalls();
  assert(calls.length === 1 && calls[0].fn === 'writeStatements', `executeCypher made ${show(calls.map((c) => c.fn))}`);
  assert(same(calls[0].statements.map((s) => s.cypher), ['MATCH (n) RETURN n', 'RETURN 1', 'RETURN 2']), `the statements: ${show(calls[0].statements)}`);
  assert(same(calls[0].txConfig, { timeout: 30000 }), `the transaction config is ${show(calls[0].txConfig)}`);
  assert('value' in result && result.value === undefined, `executeCypher gave ${show(result)}`);
  assert(cp.takeCalls().length === 0, 'executeCypher started a child process');
});

test('AC-5 executeCypher rejects with "event import failed: <reason>" for each failure kind, and the error holds nothing of the driver\'s message', async () => {
  const problems = [];
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    scenario({ driver: [{ fn: 'writeStatements', match: '', fail: kind }] });
    let err = null;
    const { output } = await captured(async () => { try { await eventSync().executeCypher([`MATCH (n {s22: '${MARK}'}) RETURN n`]); } catch (e) { err = e; } });
    const ran = sd.takeCalls().filter((c) => c.fn === 'writeStatements');
    if (!ran.length) { problems.push(`${kind}: writeStatements was never called`); continue; }
    if (!err) { problems.push(`${kind}: executeCypher did not reject`); continue; }
    if (err.message !== `event import failed: ${k.reason}`) problems.push(`${kind}: the message is ${show(err.message)}`);
    const own = Object.keys(err);
    if (own.some((x) => !['label', 'reason', 'code'].includes(x))) problems.push(`${kind}: the error's own properties are ${show(own)}`);
    if (err.cause !== undefined) problems.push(`${kind}: the error has a cause`);
    const all = `${err.message}\n${err.stack}\n${util.inspect(err)}\n${JSON.stringify(err)}\n${JSON.stringify(Object.assign({}, err))}`;
    const seen = traces(all);
    if (seen.length || all.includes("s22: '")) problems.push(`${kind}: the error holds ${seen.join(', ') || 'the query text'}`);
    if (traces(output).length) problems.push(`${kind}: the log holds ${traces(output).join(', ')}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-6: success answers keep their shape and values ─────────────── */

function successRules() {
  const rows = fixture().rows;
  return [
    { fn: 'runCypher', match: CHECK_READ, rows: rows.eventCheck },
    { fn: 'runCypher', match: NODE_READ, rows: rows.eventUpdate },
    { fn: 'runCypher', match: UUIDS_READ, rows: rows.eventUuids },
  ];
}

test('AC-6 event-check answers as it did on cypher-shell for the same rows', async () => {
  scenario({ driver: successRules(), child: [STRFRY_EVENTS(fixture().strfry)] });
  const { result } = await check(UUID());
  assert(same(result, fixture().answers.eventCheck), `the answer differs${NL}        now: ${show(result)}${NL}        before: ${show(fixture().answers.eventCheck)}`);
  assert(typeof result.body.neo4j.created_at === 'number', 'created_at is not a number');
});

test('AC-6 event-uuids answers as it did on cypher-shell for the same rows', async () => {
  scenario({ driver: successRules() });
  const { result } = await uuids();
  assert(same(result, fixture().answers.eventUuids), `the answer differs${NL}        now: ${show(result)}${NL}        before: ${show(fixture().answers.eventUuids)}`);
});

test('AC-6 event-update answers as it did on cypher-shell for the same rows', async () => {
  scenario({ driver: successRules(), child: [STRFRY_EVENTS(fixture().strfry)] });
  const { result } = await update(UUID());
  assert(same(result, fixture().answers.eventUpdate), `the answer differs${NL}        now: ${show(result)}${NL}        before: ${show(fixture().answers.eventUpdate)}`);
});

test('AC-6 event-check answers created_at null for a node without one, and a name with a comma whole', async () => {
  const name = 's22 one, two "three" NULL';
  for (const row of [{ id: '77'.repeat(32), created_at: null, uuid: UUID(), name }, { id: '77'.repeat(32), uuid: UUID(), name }]) {
    scenario({ driver: [{ fn: 'runCypher', match: CHECK_READ, rows: [row] }], child: [STRFRY_EVENTS([])] });
    const { result } = await check(UUID());
    const want = { success: true, uuid: UUID(), status: 'missing_from_strfry', needsUpdate: false, neo4j: { id: row.id, created_at: null, name }, strfry: null };
    assert(same(result, { status: 200, body: want }), `row ${show(row)}: ${show(result)}`);
  }
  scenario({ driver: [{ fn: 'runCypher', match: UUIDS_READ, rows: [{ uuid: 'a,b' }, { uuid: null }, { uuid: 'NULL' }, { uuid: 'q"q' }] }] });
  const { result } = await uuids();
  assert(same(result, { status: 200, body: { success: true, uuids: ['a,b', 'NULL', 'q"q'] } }), `event-uuids: ${show(result)}`);
});

/* ─────────────── AC-7: failures answer fixed sentences ─────────────── */

/** One failing run: the answer must be the sentence, the log one [failure] line, and neither may hold a trace. */
function judge(problems, what, { result, output }, { sentence, label, reason }) {
  if (!result || result.timedOut || result.threw) { problems.push(`${what}: no answer (${show(result)})`); return; }
  if (!same(result, { status: 500, body: { success: false, error: sentence } })) problems.push(`${what}: answered ${show(result).slice(0, 300)}`);
  const lines = failureLines(output);
  const want = new RegExp(`^\\[failure\\] ${label}: ${reason ? reason.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '[^(]+?'}( |$)`);
  if (lines.length !== 1 || !want.test(lines[0])) problems.push(`${what}: the [failure] lines are ${show(lines)}`);
  const inBody = traces(show(result.body));
  if (inBody.length) problems.push(`${what}: the answer holds ${inBody.join(', ')}`);
  const inLog = traces(output);
  if (inLog.length) problems.push(`${what}: the log holds ${inLog.join(', ')}`);
}

test('AC-7 event-check: each driver failure kind answers the fixed sentence, and neither the answer nor the log holds the marker', async () => {
  const problems = [];
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    scenario({ driver: [{ fn: 'runCypher', match: CHECK_READ, fail: kind }], child: [STRFRY_EVENTS([EVENT()])] });
    const run = await check(UUID());
    const calls = sd.takeCalls();
    if (!calls.some((c) => c.fn === 'runCypher' && CHECK_READ.test(c.cypher))) { problems.push(`${kind}: the read never reached the driver`); continue; }
    judge(problems, kind, run, { sentence: CHECK_FAILED, label: 'event check', reason: k.reason });
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-7 event-uuids: each driver failure kind answers the fixed sentence, and neither the answer nor the log holds the marker', async () => {
  const problems = [];
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    scenario({ driver: [{ fn: 'runCypher', match: UUIDS_READ, fail: kind }] });
    const run = await uuids();
    if (!sd.takeCalls().some((c) => c.fn === 'runCypher')) { problems.push(`${kind}: the read never reached the driver`); continue; }
    judge(problems, kind, run, { sentence: UUIDS_FAILED, label: 'event uuids', reason: k.reason });
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-7 event-update: each driver failure kind, at the turned-away read, the node read and the write, answers the fixed sentence, and neither the answer nor the log holds the marker', async () => {
  const exists = { fn: 'runCypher', match: NODE_READ, rows: fixture().rows.eventUpdate };
  const PLACES = [
    { place: 'the turned-away read', rule: { fn: 'runCypher', match: HOLDS_READ }, read: HOLDS_READ },
    { place: 'the node read', rule: { fn: 'runCypher', match: NODE_READ }, read: NODE_READ },
    { place: "the write's first statement", rule: { fn: 'writeStatements', match: DELETE_TAGS }, write: true },
    { place: "the write's last statement", rule: { fn: 'writeStatements', match: /MERGE \(t\d+:NostrEventTag/ }, write: true },
  ];
  const problems = [];
  for (const p of PLACES) {
    for (const [kind, k] of Object.entries(SD.KINDS)) {
      const what = `${p.place}, ${kind}`;
      scenario({ driver: [{ ...p.rule, fail: kind }, exists], child: [STRFRY_EVENTS([EVENT()])] });
      const run = await update(UUID());
      const calls = sd.takeCalls();
      if (p.read) {
        if (!calls.some((c) => c.fn === 'runCypher' && p.read.test(c.cypher))) { problems.push(`${what}: the read never reached the driver`); continue; }
        if (writes(calls).length) problems.push(`${what}: a write was made after the read failed`);
      } else {
        const w = writes(calls);
        if (!(w.length === 1 && w[0].fn === 'writeStatements' && w[0].rolledBack === true)) { problems.push(`${what}: no failed writeStatements call (${show(w.map((c) => c.fn))})`); continue; }
      }
      judge(problems, what, run, { sentence: UPDATE_FAILED, label: 'event update', reason: k.reason });
    }
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-7 event-check and event-update: a failed strfry scan answers the fixed sentence, without the command line', async () => {
  const problems = [];
  for (const [route, call, sentence, label] of [['event-check', check, CHECK_FAILED, 'event check'], ['event-update', update, UPDATE_FAILED, 'event update']]) {
    for (const kind of ['exit', 'missing', 'timeout']) {
      scenario({ child: [{ match: '^strfry scan', fail: kind }] });
      const run = await call(UUID());
      const scans = cp.takeCalls().filter((c) => /^strfry scan /.test(FCP.commandLine(c)));
      if (!scans.length) { problems.push(`${route}, ${kind}: strfry scan never ran`); continue; }
      judge(problems, `${route}, ${kind}`, run, { sentence, label });
    }
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-9: no child process but strfry ─────────────── */

test('AC-9 while each route runs, the only child process started is strfry scan', async () => {
  const problems = [];
  const runs = [
    ['event-check', () => check(UUID()), true],
    ['event-update, a node that exists', () => update(UUID()), true],
    ['event-uuids', () => uuids(), false],
  ];
  for (const [route, call, scans] of runs) {
    scenario({ driver: successRules(), child: [STRFRY_EVENTS(fixture().strfry)] });
    const { result } = await call();
    const children = cp.takeCalls();
    const driverCalls = sd.takeCalls();
    if (!result || result.status !== 200) problems.push(`${route}: answered ${show(result)}`);
    if (!driverCalls.length) problems.push(`${route}: nothing reached the driver`);
    if (!strfryOnly(children)) problems.push(`${route}: started ${show(children.map((c) => FCP.commandLine(c).slice(0, 60)))}`);
    if (scans && !children.length) problems.push(`${route}: strfry scan never ran`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/** The source with comments blanked: line comments and block comments, strings left as they are. */
const withoutComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`])\/\/.*$/gm, '$1');

test('AC-9 eventSync.js requires neither helper when it loads, and has no CypherShellError, answerFor, parseCSV or runCypher of its own', () => {
  const script = [
    `require(${show(EVENT_SYNC)});`,
    `process.stdout.write('RESULT:' + JSON.stringify({ driver: !!require.cache[${show(DRIVER_HELPER)}], shell: !!require.cache[${show(SHELL_HELPER)}] }));`,
  ].join(NL);
  const r = realSpawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: { ...process.env, BRAINSTORM_CONF_PATH: CONF, HOME: TMP } });
  const line = String(r.stdout).split(NL).find((l) => l.startsWith('RESULT:'));
  assert(line, `the load printed nothing (exit ${r.status}): ${String(r.stderr).slice(0, 300)}`);
  const loaded = JSON.parse(line.slice(7));
  assert(!loaded.shell, 'loading eventSync.js loads src/lib/cypher-shell.js');
  assert(!loaded.driver, 'loading eventSync.js loads src/lib/neo4j-driver.js');
  const src = withoutComments(fs.readFileSync(EVENT_SYNC, 'utf8'));
  const found = [];
  if (/\bCypherShellError\b/.test(src)) found.push('CypherShellError');
  if (/\banswerFor\b/.test(src)) found.push('answerFor');
  if (/\bparseCSV\b/.test(src)) found.push('parseCSV');
  if (/\bfunction\s+runCypher\b|\b(?:const|let|var)\s+runCypher\b/.test(src)) found.push('a runCypher of its own');
  if (/lib\/cypher-shell/.test(src)) found.push('a require of the cypher-shell helper');
  assert(found.length === 0, `eventSync.js still has ${found.join(', ')}`);
});

test('AC-9 a stand-in installed after eventSync.js loaded is the one its routes reach', async () => {
  sd.uninstall();
  delete require.cache[EVENT_SYNC];
  const es = require(EVENT_SYNC);
  const late = SD.install({ marker: MARK });
  try {
    late.setRules([{ fn: 'runCypher', match: UUIDS_READ, rows: [{ uuid: 's22-late' }] }]);
    late.takeCalls();
    const { result } = await captured(() => callHandler(es.handleEventUuids, {}));
    const calls = late.takeCalls();
    assert(calls.some((c) => c.fn === 'runCypher' && UUIDS_READ.test(c.cypher)), `the stand-in installed after the load was not reached: ${show(calls.map((c) => c.fn))}`);
    assert(same(result, { status: 200, body: { success: true, uuids: ['s22-late'] } }), `the answer: ${show(result)}`);
  } finally {
    late.uninstall();
    delete require.cache[EVENT_SYNC];
    sd = SD.install({ marker: MARK });
  }
});

/* ─────────────── controls ─────────────── */

test('control: the stand-in records parameters as given, answers its rules, and each failure kind\'s error gets the reason reasonOf gives it', async () => {
  const m = require(DRIVER_HELPER);
  assert(m === sd.module, 'require of src/lib/neo4j-driver.js does not give the stand-in');
  scenario({ driver: [{ fn: 'runCypher', match: /RETURN 's22'/, rows: [{ a: 1 }] }] });
  const params = { uuid: "it's\n\\" };
  const rows = await m.runCypher("MATCH (x) RETURN 's22' AS a", params, { timeout: 7 });
  params.uuid = 'changed';
  const none = await m.runCypher('MATCH (y) RETURN y', {});
  const calls = sd.takeCalls();
  assert(same(rows, [{ a: 1 }]) && same(none, []), `the rows: ${show({ rows, none })}`);
  assert(same(calls[0], { fn: 'runCypher', access: 'read', cypher: "MATCH (x) RETURN 's22' AS a", params: { uuid: "it's\n\\" }, txConfig: { timeout: 7 } }), `the record: ${show(calls[0])}`);
  let threw = null;
  try { m.getDriver(); } catch (e) { threw = e; }
  assert(threw, 'getDriver did not throw');
  assert(m.toJS(neo4jPkg.int(5)) === 5, 'toJS is not the real one');
  const { reasonOf } = require(ANSWER_FAILURE);
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    const err = SD.failure(kind, { marker: MARK, cypher: 'MATCH (s22q) RETURN s22q' });
    assert(err instanceof neo4jPkg.Neo4jError && err.code === k.code, `${kind}: ${err.name} ${err.code}`);
    assert(err.message.includes(MARK) && err.message.includes(SD.HOST) && err.message.includes('MATCH (s22q) RETURN s22q'), `${kind}: the message lacks the marker, the host or the query: ${err.message}`);
    assert(String(err.stack).includes(`/${MARK}/`), `${kind}: no stack frame holds the marker`);
    if (kind === 'timed out') assert(/^Neo\.ClientError\.Transaction\.TransactionTimedOut/.test(err.code), `${kind}: the code is ${err.code}`);
    else assert(reasonOf(err) === k.reason, `${kind}: reasonOf gives ${show(reasonOf(err))}, the stand-in says ${show(k.reason)}`);
  }
  scenario({ driver: [{ fn: 'writeStatements', match: /second/, fail: 'unreachable' }] });
  let failed = null;
  try { await m.writeStatements([{ cypher: 'first', params: { a: 1 } }, { cypher: 'second' }, { cypher: 'third' }], { timeout: 9 }); } catch (e) { failed = e; }
  const [w] = sd.takeCalls();
  assert(failed && failed.code === SD.KINDS.unreachable.code, `writeStatements did not fail as its rule says: ${failed && failed.code}`);
  assert(w.fn === 'writeStatements' && w.access === 'write' && w.ran === 2 && w.rolledBack === true && w.statements.length === 3 && same(w.txConfig, { timeout: 9 }), `the record: ${show(w)}`);
  // A read refuses a statement that writes, even one a rule matches, as Neo4j refuses it in a READ session.
  scenario({ driver: [{ match: /S22|s22/, rows: [{ a: 1 }] }] });
  for (const q of ['MERGE (n:S22 {k: 1})', 'MATCH (n:S22) SET n.s22 = 1 RETURN n', 'MATCH (n:S22) DETACH DELETE n', 'CALL s22.proc() YIELD x CREATE (:S22)']) {
    for (const fn of ['runCypher', 'streamCypher']) {
      let refused = null;
      try { if (fn === 'runCypher') await m.runCypher(q, {}); else await m.streamCypher(q, {}, () => {}); } catch (e) { refused = e; }
      assert(refused instanceof neo4jPkg.Neo4jError && refused.code === 'Neo.ClientError.Statement.AccessMode', `${fn} ${show(q)}: ${refused ? `${refused.name} ${refused.code}` : 'not refused'}`);
      assert(reasonOf(refused) === 'database error', `${fn} ${show(q)}: reasonOf gives ${show(reasonOf(refused))}`);
    }
  }
  // Rule rows come back as the real helper gives them, each value through toJS.
  scenario({ driver: [{ match: /s22int/, rows: [{ n: neo4jPkg.int(5), l: [neo4jPkg.int(1), 'y'] }] }] });
  const ints = await m.runCypher('MATCH (s22int) RETURN 1', {});
  const [wrote] = await m.writeStatements([{ cypher: 'MERGE (s22int:S22) RETURN 1' }]);
  assert(same(ints, [{ n: 5, l: [1, 'y'] }]) && same(wrote, ints), `rule rows: ${show({ ints, wrote })}`);
  sd.takeCalls();
});

test('control: the stand-in\'s engine form saves a writeStatements call only when every statement succeeds', async () => {
  const m = sd.module;
  const state = { nodes: [], rels: [], nextEid: 1 };
  scenario({ engine: { state }, driver: [{ fn: 'writeStatements', match: /S22Fail/, fail: 'database error' }] });
  let err = null;
  try { await m.writeStatements([{ cypher: "CREATE (:S22 {k: 'a'})" }, { cypher: "CREATE (:S22Fail {k: 'b'})" }]); } catch (e) { err = e; }
  assert(err && state.nodes.length === 0, `a failed call was kept: ${show(state.nodes)}`);
  await m.writeStatements([{ cypher: "CREATE (:S22 {k: 'a'})" }, { cypher: "MATCH (a:S22 {k: 'a'}) CREATE (a)-[:S22R]->(:S22 {k: $k})", params: { k: 'b' } }]);
  assert(state.nodes.length === 2 && state.rels.length === 1, `a call that succeeded was not kept: ${show(state)}`);
  let dangling = null;
  try { await m.writeStatements([{ cypher: "MATCH (a:S22 {k: 'a'}) DELETE a" }]); } catch (e) { dangling = e; }
  assert(dangling && state.nodes.length === 2, 'a call that left a relationship without its node was kept');
  const rows = await m.runCypher('MATCH (n:S22) RETURN n.k AS k ORDER BY k', {});
  assert(same(rows, [{ k: 'a' }, { k: 'b' }]), `a read on the engine gave ${show(rows)}`);
  let refused = null;
  try { await m.runCypher("CREATE (:S22 {k: 'c'})", {}); } catch (e) { refused = e; }
  assert(refused instanceof neo4jPkg.Neo4jError && refused.code === 'Neo.ClientError.Statement.AccessMode', `a write sent as a read on the engine: ${refused ? `${refused.name} ${refused.code}` : 'not refused'}`);
  assert(state.nodes.length === 2, 'a write sent as a read changed the graph');
  sd.takeCalls();
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- event sync on the Bolt driver (epic security-auth-exposure, Story 22) ---');
  let pass = 0;
  let fail = 0;
  const failures = [];
  const writes0 = { out: process.stdout.write, err: process.stderr.write };
  setUp();
  try {
    for (const [name, fn] of tests) {
      try {
        await fn();
        console.log(`  PASS  ${name}`);
        pass++;
      } catch (err) {
        process.stdout.write = writes0.out;
        process.stderr.write = writes0.err;
        console.log(`  FAIL  ${name}\n        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    tearDown();
  }
  console.log(`\nevent-sync-on-the-driver: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
