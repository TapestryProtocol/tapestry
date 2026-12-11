'use strict';
/**
 * Story security-auth-exposure #24: the instance status reads run on the Bolt driver.
 *   Story: engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.md
 *   Plan:  engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md (and its
 *          amendment for this story)
 *
 * Stack-free: no Neo4j, no supervisord or systemd, no browser, no network. Three things stand in:
 *   - src/lib/neo4j-driver.js, with test/helpers/neo4jDriverStandIn.js (ADR 0010 Decision 10), installed before any
 *     route file is required and set with rules per case. It records each call's function, query, parameters and
 *     transaction config; its engine form runs the count queries on test/helpers/cypherEngine.js.
 *   - child_process, with test/helpers/failingChildProcess.js, installed first, since the route files take `exec` when
 *     they load. Its rule answers the service check, and it records every call.
 *   - a control panel's DOM: the page's inline script runs in a vm context with a small stand-in document, window and
 *     fetch, so the suite can press "Check Neo4j" and read what the page shows.
 * Handlers are called in this process with a mock request and response; getNeo4jStatus with a response that has only
 * json, as src/api/index.js calls it. stdout and stderr are captured at the stream. The driver failures hold a random
 * marker, a host and port and the query text in their messages.
 *
 * test/fixtures/instance-status-reads-on-the-driver/answers-before.json holds what story 13's suite recorded for these
 * sites from the code before that story: the answers, the old query texts, what its stand-in printed, and the same
 * values as rows; and what SHOW INDEXES prints on Neo4j 5.
 */

const fs = require('fs');
const os = require('os');
const vm = require('vm');
const path = require('path');
const crypto = require('crypto');

const FCP = require('./helpers/failingChildProcess');
const SD = require('./helpers/neo4jDriverStandIn');
const E = require('./helpers/cypherEngine');

// The real spawnSync, taken before the child_process stand-in replaces it.
const realSpawnSync = FCP.REAL.spawnSync;

const ROOT = path.resolve(__dirname, '..');
const DRIVER_HELPER = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver.js'));
// Deleted in story 28; a require of it would show in require.cache under this path.
const SHELL_HELPER = path.join(ROOT, 'src/lib/cypher-shell.js');
const FIXTURE = path.join(ROOT, 'test/fixtures/instance-status-reads-on-the-driver/answers-before.json');
const neo4jPkg = require(path.join(ROOT, 'node_modules/neo4j-driver'));
const { EXPECTED_CONSTRAINTS, EXPECTED_INDEXES } = require(path.join(ROOT, 'src/api/status/queries/expectedNeo4jSchema.js'));

const FILES = {
  neo4jStatusApi: 'src/api/neo4j/neo4jStatus.js',
  neo4jStatusQuery: 'src/api/status/queries/neo4j.js',
  constraints: 'src/api/status/queries/neo4j-constraints.js',
};
const HANDLER_NAMES = { neo4jStatusApi: 'getNeo4jStatus', neo4jStatusQuery: 'handleNeo4jStatus', constraints: 'handleGetNeo4jConstraintsStatus' };
const RESOLVED = Object.fromEntries(Object.entries(FILES).map(([k, rel]) => [k, require.resolve(path.join(ROOT, rel))]));
const PAGES = ['public/pages/neo4j-control-panel.html', 'public/pages/control-panel.html'];

const MARK = `S24${crypto.randomBytes(10).toString('hex')}`;
const PASSWORD = `pw ${MARK} $HOME`;
const NL = '\n';
const SERVICE_CHECK = 'supervisorctl status neo4j 2>/dev/null || systemctl is-active neo4j 2>/dev/null';
const RUNNING = `neo4j                            RUNNING   pid 7, uptime 1:00:00${NL}`;

// The queries, as the story gives them.
const Q = {
  // getNeo4jStatus
  apiConstraints: 'SHOW CONSTRAINTS YIELD name, type, labelsOrTypes, properties RETURN name, type, labelsOrTypes, properties',
  apiIndexes: 'SHOW INDEXES YIELD name, state RETURN name, state',
  apiUsers: 'MATCH (n:NostrUser) RETURN count(n) AS userCount',
  apiRelationships: 'MATCH ()-[r]->() RETURN count(r) AS relationshipCount',
  apiFollows: 'MATCH ()-[r:FOLLOWS]->() RETURN count(r) AS count',
  apiReports: 'MATCH ()-[r:REPORTS]->() RETURN count(r) AS count',
  apiMutes: 'MATCH ()-[r:MUTES]->() RETURN count(r) AS count',
  apiRecent: 'MATCH ()-[r]->() WHERE r.timestamp >= $since RETURN count(r) AS recentCount',
  // handleNeo4jStatus
  qUsers: 'MATCH (u:NostrUser) RETURN count(u) AS count',
  qFollows: 'MATCH ()-[r:FOLLOWS]->() RETURN count(r) AS count',
  qMutes: 'MATCH ()-[r:MUTES]->() RETURN count(r) AS count',
  qReports: 'MATCH ()-[r:REPORTS]->() RETURN count(r) AS count',
  qConstraints: 'SHOW CONSTRAINTS YIELD name RETURN name ORDER BY name',
  qIndexes: 'SHOW INDEXES YIELD name RETURN name ORDER BY name',
  // handleGetNeo4jConstraintsStatus
  cConstraints: 'SHOW CONSTRAINTS YIELD name',
  cIndexes: "SHOW INDEXES YIELD name, state WHERE state = 'ONLINE' RETURN name",
};
const API_READS = ['apiConstraints', 'apiIndexes', 'apiUsers', 'apiRelationships', 'apiFollows', 'apiReports', 'apiMutes', 'apiRecent'];
const QUERY_READS = ['qUsers', 'qFollows', 'qMutes', 'qReports', 'qConstraints', 'qIndexes'];
const ROUTE_READS = ['cConstraints', 'cIndexes'];

// The texts the old code built (story 13 recorded them; AC-3 checks these against it).
const OLD = {
  apiUsers: () => 'MATCH (n:NostrUser) RETURN count(n) as userCount',
  apiRelationships: () => 'MATCH ()-[r]->() RETURN count(r) as relationshipCount',
  apiType: (t) => `MATCH ()-[r:${t}]->() RETURN count(r) as count`,
  apiRecent: (since) => `MATCH ()-[r]->() WHERE r.timestamp >= ${since} RETURN count(r) as recentCount`,
  qUsers: () => 'MATCH (u:NostrUser) RETURN count(u) as count;',
  qType: (t) => `MATCH ()-[r:${t}]->() RETURN count(r) as count;`,
};

const QUERY_FAILED = 'Could not run a status query against Neo4j.';
const ROUTE_FAILED = 'Could not read constraints and indexes from Neo4j.';
const QUERY_NO_PASSWORD = 'Neo4j password not configured. Please update /etc/brainstorm.conf with NEO4J_PASSWORD.';
const ROUTE_NO_PASSWORD = 'Neo4j password not configured (NEO4J_PASSWORD)';
const API_LABELS = {
  apiConstraints: 'instance constraints',
  apiIndexes: 'instance indexes',
  apiUsers: 'counting nostruser nodes',
  apiRelationships: 'counting relationships',
  apiFollows: 'counting follows relationships',
  apiReports: 'counting reports relationships',
  apiMutes: 'counting mutes relationships',
  apiRecent: 'counting recent relationships',
};

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const same = (a, b) => show(a) === show(b);
const num = (v) => (neo4jPkg.isInt(v) ? v.toNumber() : v);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exact = (text) => new RegExp(`^${esc(text)}$`);
const list = (problems) => `${NL}        - ${problems.join(`${NL}        - `)}`;

let FIX = null;
const fixture = () => { if (!FIX) FIX = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')); return FIX; };
const sinceNow = () => Math.floor(fixture().now / 1000) - 3600;

/* ─────────────── setup ─────────────── */

let TMP;
let CONF;
let CONF_NO_PASSWORD;
let sd;
let cp;
const ENV_KEYS = ['BRAINSTORM_CONF_PATH', 'BRAINSTORM_LOG_DIR', 'NEO4J_URI', 'NEO4J_USER', 'NEO4J_PASSWORD', 'NEO4J_USERNAME', 'NEO4J_ADDRESS'];
const SAVED_ENV = {};
const savedNow = Date.now;

function setUp() {
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'instance-status-reads-on-the-driver-'));
  for (const k of ENV_KEYS) { SAVED_ENV[k] = process.env[k]; delete process.env[k]; }
  CONF = path.join(TMP, 'brainstorm.conf');
  fs.writeFileSync(CONF, `export NEO4J_URI="bolt://s24-conf-host.invalid:7687"${NL}export NEO4J_USER="s24-user"${NL}export NEO4J_PASSWORD="${PASSWORD}"${NL}`);
  CONF_NO_PASSWORD = path.join(TMP, 'brainstorm-no-password.conf');
  fs.writeFileSync(CONF_NO_PASSWORD, `export NEO4J_URI="bolt://s24-conf-host.invalid:7687"${NL}export NEO4J_USER="s24-user"${NL}`);
  process.env.BRAINSTORM_CONF_PATH = CONF;
  process.env.BRAINSTORM_LOG_DIR = path.join(TMP, 'no-logs-here');
  Date.now = () => fixture().now;
  cp = FCP.install({ marker: MARK, kind: null, stderr: true, rules: [] });
  sd = SD.install({ marker: MARK });
}

function tearDown() {
  if (sd) sd.uninstall();
  FCP.uninstall();
  Date.now = savedNow;
  for (const file of Object.values(RESOLVED)) delete require.cache[file];
  for (const k of ENV_KEYS) { if (SAVED_ENV[k] === undefined) delete process.env[k]; else process.env[k] = SAVED_ENV[k]; }
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ }
}

/** Set both stand-ins for a case and clear what they recorded. */
function scenario({ driver = [], engine = null, service = RUNNING } = {}) {
  sd.setRules(driver);
  sd.setEngine(engine);
  cp.setScenario({ marker: MARK, kind: null, stderr: true, rules: [{ match: '^supervisorctl status neo4j', stdout: service }] });
  sd.takeCalls();
  cp.takeCalls();
}

/** Run fn with BRAINSTORM_CONF_PATH set to conf, then put the suite's back. */
async function withConf(conf, fn) {
  process.env.BRAINSTORM_CONF_PATH = conf;
  try { return await fn(); } finally { process.env.BRAINSTORM_CONF_PATH = CONF; }
}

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

/** getNeo4jStatus as src/api/index.js calls it: a response that has only json. */
function callAsInstanceStatus(handler) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ timedOut: true }), 5000);
    handler({}, { json: (d) => { clearTimeout(timer); resolve({ status: 200, body: JSON.parse(JSON.stringify(d)) }); } });
  });
}

const handlerOf = (key) => require(RESOLVED[key])[HANDLER_NAMES[key]];
/** Call one handler; { result, output }. */
const call = (key) => captured(() => (key === 'neo4jStatusApi' ? callAsInstanceStatus(handlerOf(key)) : callHandler(handlerOf(key), {})));

/** What of a driver's error a text holds; [] when none. */
function traces(text) {
  const t = String(text);
  const found = [];
  if (t.includes(MARK)) found.push('the marker');
  if (t.includes('sdriver-host')) found.push("the driver error's host");
  if (t.includes('Command failed')) found.push("Node's error text");
  return found;
}
const failureLines = (output) => output.split(NL).filter((l) => l.startsWith('[failure]'));
const lineParts = (l) => (/^\[failure\] ([a-z0-9 -]+): (.+?)(?: \(|$)/.exec(l) || []).slice(1, 3).join(': ');
const reads = (calls) => calls.filter((c) => c.fn === 'runCypher');

/* ─────────────── rows ─────────────── */

const int = (n) => neo4jPkg.int(n);
const ALIAS = {
  apiUsers: 'userCount', apiRelationships: 'relationshipCount', apiFollows: 'count', apiReports: 'count', apiMutes: 'count', apiRecent: 'recentCount',
  qUsers: 'count', qFollows: 'count', qMutes: 'count', qReports: 'count',
};

/** Every expected index online, and Neo4j's own two lookup indexes. */
const allIndexes = () => [
  { name: 'index_343aff4e', state: 'ONLINE' }, { name: 'index_f7700477', state: 'ONLINE' },
  ...EXPECTED_INDEXES.map((name) => ({ name, state: 'ONLINE' })),
];
const PUBKEY_RULE = { name: 'nostrUser_pubkey', type: 'UNIQUENESS', labelsOrTypes: ['NostrUser'], properties: ['pubkey'] };

/**
 * Rules answering each query by its exact text: a count for each count query (counts[key], or `count`), and the
 * schema rows given. A handler whose query differs from the story's gets no rows.
 */
function rules({ count = 5, counts = {}, constraints = fixture().rows.constraints, indexes = fixture().rows.indexes, constraintNames = fixture().rows.constraintNames, onlineIndexNames = fixture().rows.onlineIndexNames, fail = {} } = {}) {
  const out = [];
  for (const [key, kind] of Object.entries(fail)) out.push({ fn: 'runCypher', match: exact(Q[key]), fail: kind });
  for (const [key, alias] of Object.entries(ALIAS)) {
    const v = key in counts ? counts[key] : count;
    out.push({ fn: 'runCypher', match: exact(Q[key]), rows: v === undefined ? [] : [{ [alias]: typeof v === 'number' && Number.isInteger(v) ? int(v) : v }] });
  }
  out.push({ fn: 'runCypher', match: exact(Q.apiConstraints), rows: constraints });
  out.push({ fn: 'runCypher', match: exact(Q.apiIndexes), rows: indexes });
  out.push({ fn: 'runCypher', match: exact(Q.qConstraints), rows: constraints });
  out.push({ fn: 'runCypher', match: exact(Q.qIndexes), rows: indexes });
  out.push({ fn: 'runCypher', match: exact(Q.cConstraints), rows: constraintNames });
  out.push({ fn: 'runCypher', match: exact(Q.cIndexes), rows: onlineIndexNames });
  return out;
}

/** The recorded answers, as the driver now answers them. */
const recordedApi = () => fixture().answers.neo4jStatusApi;
const recordedQuery = () => fixture().answers.neo4jStatusQuery;
const recordedRoute = () => fixture().answers.constraints;
/** handleNeo4jStatus's recorded answer with its constraints and indexes the names of the recorded rows. */
function queryAnswerWith(constraints, indexes) {
  const was = recordedQuery();
  return { status: 200, body: { ...was.body, status: { ...was.body.status, constraints, indexes } } };
}

/* ─────────────── AC-1: reads go through the driver, with constant queries ─────────────── */

/** Each call's [query, plain params] against the expected; problems. */
function checkReads(what, calls, wantKeys, { ordered = false } = {}) {
  const problems = [];
  if (calls.some((c) => c.fn !== 'runCypher')) problems.push(`${what}: driver calls ${show(calls.map((c) => c.fn))}`);
  const got = reads(calls).map((c) => c.cypher);
  const want = wantKeys.map((k) => Q[k]);
  const a = ordered ? got : [...got].sort();
  const b = ordered ? want : [...want].sort();
  if (!same(a, b)) problems.push(`${what}: the reads are${NL}          ${a.join(`${NL}          `)}${NL}        expected${NL}          ${b.join(`${NL}          `)}`);
  for (const c of reads(calls)) {
    if (!same(c.txConfig, { timeout: 15000 })) problems.push(`${what}: ${c.cypher} has the transaction config ${show(c.txConfig)}`);
    const keys = Object.keys(c.params || {});
    const wantParams = c.cypher === Q.apiRecent ? ['since'] : [];
    if (!same(keys, wantParams)) problems.push(`${what}: ${c.cypher} has the parameters ${show(keys)}`);
  }
  return problems;
}

test('AC-1 getNeo4jStatus makes its 8 reads through runCypher, each with a constant query and a 15 s timeout', async () => {
  scenario({ driver: rules() });
  const { result } = await call('neo4jStatusApi');
  const problems = checkReads('getNeo4jStatus', sd.takeCalls(), API_READS);
  if (!result || !result.body || result.body.success !== true) problems.push(`answered ${show(result)}`);
  assert(problems.length === 0, list(problems));
});

test('AC-1 GET /api/neo4j-status makes its 6 reads through runCypher, in order, each with a constant query and a 15 s timeout', async () => {
  scenario({ driver: rules() });
  const { result } = await call('neo4jStatusQuery');
  const problems = checkReads('handleNeo4jStatus', sd.takeCalls(), QUERY_READS, { ordered: true });
  if (!result || result.status !== 200 || !result.body || result.body.success !== true) problems.push(`answered ${show(result)}`);
  assert(problems.length === 0, list(problems));
});

test('AC-1 GET /api/status/neo4j-constraints makes its 2 reads through runCypher, each with a constant query and a 15 s timeout', async () => {
  scenario({ driver: rules() });
  const { result } = await call('constraints');
  const problems = checkReads('handleGetNeo4jConstraintsStatus', sd.takeCalls(), ROUTE_READS);
  if (!result || result.status !== 200 || !result.body || result.body.success !== true) problems.push(`answered ${show(result)}`);
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-2: the hour's start is a Neo4j integer parameter ─────────────── */

test("AC-2 the hour's start reaches the driver as a Neo4j integer, and the query text holds no number from the clock", async () => {
  scenario({ driver: rules() });
  await call('neo4jStatusApi');
  const recent = reads(sd.takeCalls()).filter((c) => /timestamp/.test(c.cypher));
  assert(recent.length === 1, `${recent.length} reads of the recent relationships`);
  const { cypher, params } = recent[0];
  assert(params && neo4jPkg.isInt(params.since), `since is ${show(params && params.since)} (${typeof (params && params.since)}), not a Neo4j integer`);
  assert(params.since.toNumber() === sinceNow(), `since is ${params.since.toNumber()}, expected ${sinceNow()}`);
  assert(!/\d{5,}/.test(cypher) && !cypher.includes(String(sinceNow())), `the query text holds a number from the clock: ${cypher}`);
});

/* ─────────────── AC-3: counts are what they were ─────────────── */

/** Users, a node that is not a user, and relationships with timestamps around the hour's start, and none. */
function relationshipsGraph() {
  const since = sinceNow();
  const state = { nodes: [], rels: [], nextEid: 1 };
  E.run(state, 'CREATE (a:NostrUser {pubkey: "a"}) CREATE (b:NostrUser {pubkey: "b"}) CREATE (c:NostrUser {pubkey: "c"}) CREATE (e:NostrEvent {id: "e"})', {});
  const rels = [
    ['a', 'b', 'FOLLOWS', since - 3601], ['a', 'c', 'FOLLOWS', since - 1], ['b', 'a', 'FOLLOWS', since], ['c', 'a', 'FOLLOWS', since + 50],
    ['b', 'c', 'FOLLOWS', null], ['a', 'b', 'REPORTS', since + 1], ['c', 'b', 'REPORTS', since - 7200],
    ['a', 'c', 'MUTES', since + 3599], ['b', 'c', 'MUTES', null], ['c', 'a', 'MUTES', since - 1], ['a', 'c', 'OTHER', since + 10],
  ];
  for (const [from, to, type, ts] of rels) {
    const set = ts === null ? '' : ' SET r.timestamp = $ts';
    E.run(state, `MATCH (x:NostrUser {pubkey: $from}) MATCH (y:NostrUser {pubkey: $to}) CREATE (x)-[r:${type}]->(y)${set}`, { from, to, ts: ts === null ? null : int(ts) });
  }
  return state;
}
const copyOf = (s) => JSON.parse(JSON.stringify(s));
/** What an old text counts over a graph. */
function oldCount(state, text) {
  const [row] = E.run(copyOf(state), text.replace(/;\s*$/, ''), {}).rows;
  return Object.values(row)[0];
}
// The SHOW reads answer no rows: the engine runs the counts.
const SHOW_NONE = [Q.apiConstraints, Q.apiIndexes, Q.qConstraints, Q.qIndexes].map((q) => ({ fn: 'runCypher', match: exact(q), rows: [] }));

test('AC-3 the old query texts this suite rebuilds are the ones story 13 recorded', () => {
  const { sites } = fixture();
  const problems = [];
  const one = (id, texts) => { if (!same([...sites[id]].sort(), [...texts].sort())) problems.push(`${id}: recorded ${show(sites[id])}, rebuilt ${show(texts)}`); };
  one('neo4jStatus users', [OLD.apiUsers()]);
  one('neo4jStatus relationships', [OLD.apiRelationships()]);
  one('neo4jStatus relationship types', ['FOLLOWS', 'REPORTS', 'MUTES'].map(OLD.apiType));
  one('neo4jStatus recent relationships', [OLD.apiRecent(sinceNow())]);
  one('neo4jStatus constraints', ['SHOW CONSTRAINTS']);
  one('neo4jStatus indexes', ['SHOW INDEXES']);
  one('neo4j status executeCypher', [OLD.qUsers(), ...['FOLLOWS', 'MUTES', 'REPORTS'].map(OLD.qType), 'SHOW CONSTRAINTS;', 'SHOW INDEXES;']);
  one('neo4j-constraints runCypher', [`${Q.cConstraints};`, `${Q.cIndexes};`]);
  assert(problems.length === 0, list(problems));
});

test('AC-3 on the Cypher engine, the counts of getNeo4jStatus and GET /api/neo4j-status are what the old texts counted', async () => {
  const state = relationshipsGraph();
  const problems = [];
  scenario({ driver: SHOW_NONE, engine: { state } });
  const api = (await call('neo4jStatusApi')).result;
  const wantApi = {
    users: { total: oldCount(state, OLD.apiUsers()) },
    relationships: {
      total: oldCount(state, OLD.apiRelationships()),
      recent: oldCount(state, OLD.apiRecent(sinceNow())),
      follows: oldCount(state, OLD.apiType('FOLLOWS')),
      reports: oldCount(state, OLD.apiType('REPORTS')),
      mutes: oldCount(state, OLD.apiType('MUTES')),
    },
  };
  if (!api || !api.body) problems.push(`getNeo4jStatus answered ${show(api)}`);
  else if (!same({ users: api.body.users, relationships: api.body.relationships }, wantApi)) problems.push(`getNeo4jStatus: ${show({ users: api.body.users, relationships: api.body.relationships })}, the old texts count ${show(wantApi)}`);
  const distinct = new Set(Object.values(wantApi.relationships));
  assert(distinct.size >= 4 && wantApi.relationships.recent > 0 && wantApi.relationships.recent < wantApi.relationships.total, `the graph does not tell the counts apart: ${show(wantApi)}`);
  scenario({ driver: SHOW_NONE, engine: { state } });
  const q = (await call('neo4jStatusQuery')).result;
  const wantQ = { userCount: oldCount(state, OLD.qUsers()), relationships: { follow: oldCount(state, OLD.qType('FOLLOWS')), mute: oldCount(state, OLD.qType('MUTES')), report: oldCount(state, OLD.qType('REPORTS')) } };
  if (!q || !q.body || !q.body.status) problems.push(`handleNeo4jStatus answered ${show(q)}`);
  else if (!same({ userCount: q.body.status.userCount, relationships: q.body.status.relationships }, wantQ)) problems.push(`handleNeo4jStatus: ${show({ userCount: q.body.status.userCount, relationships: q.body.status.relationships })}, the old texts count ${show(wantQ)}`);
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-4: answers keep their keys and counts ─────────────── */

test('AC-4 getNeo4jStatus answers as it did on cypher-shell for the same output', async () => {
  scenario({ driver: rules({ constraints: [PUBKEY_RULE, ...fixture().rows.constraints], indexes: allIndexes() }) });
  const { result } = await call('neo4jStatusApi');
  assert(same(result, recordedApi()), `the answer differs${NL}        now: ${show(result)}${NL}        before: ${show(recordedApi())}`);
  assert(reads(sd.takeCalls()).length === 8, 'the 8 reads did not reach the driver');
});

test('AC-4 GET /api/neo4j-status answers as it did on cypher-shell for the same output, with its lists', async () => {
  scenario({ driver: rules() });
  const { result } = await call('neo4jStatusQuery');
  const want = queryAnswerWith(['c'], ['i']);
  assert(same(result, want), `the answer differs${NL}        now: ${show(result)}${NL}        expected: ${show(want)}`);
  assert(reads(sd.takeCalls()).length === 6, 'the 6 reads did not reach the driver');
});

test('AC-4 GET /api/status/neo4j-constraints answers as it did on cypher-shell for the same output', async () => {
  scenario({ driver: rules() });
  const { result } = await call('constraints');
  assert(same(result, recordedRoute()), `the answer differs${NL}        now: ${show(result)}${NL}        before: ${show(recordedRoute())}`);
  assert(reads(sd.takeCalls()).length === 2, 'the 2 reads did not reach the driver');
});

test('AC-4 the constraints route answers set up, with the current time, when every expected name is held', async () => {
  scenario({ driver: rules({ constraintNames: [...EXPECTED_CONSTRAINTS, 'other_rule'].map((name) => ({ name })), onlineIndexNames: [...EXPECTED_INDEXES, 'index_343aff4e'].map((name) => ({ name })) }) });
  const { result } = await call('constraints');
  const t = Math.floor(fixture().now / 1000);
  const want = { status: 200, body: { success: true, constraintsTimestamp: t, status: 'set up', setupTime: new Date(t * 1000).toISOString(), missingConstraints: [], missingIndexes: [] } };
  assert(same(result, want), `answered ${show(result)}, expected ${show(want)}`);
});

test('AC-4 the constraints route answers not set up, naming the index, when every constraint is held and one index is not', async () => {
  const missing = EXPECTED_INDEXES[EXPECTED_INDEXES.length - 1];
  scenario({ driver: rules({ constraintNames: EXPECTED_CONSTRAINTS.map((name) => ({ name })), onlineIndexNames: EXPECTED_INDEXES.filter((n) => n !== missing).map((name) => ({ name })) }) });
  const { result } = await call('constraints');
  const body = result && result.body;
  assert(body && body.status === 'not set up', `answered ${show(result)}, expected status 'not set up'`);
  assert(body && same(body.missingIndexes, [missing]) && same(body.missingConstraints, []), `missing lists were ${show(body)}, expected the index ${missing} alone`);
});

test('AC-4 a count that is not a whole number of 0 or more, or with no row, stays at 0 in both answers', async () => {
  const problems = [];
  const countKeys = Object.keys(ALIAS);
  const cases = [['7, as a sanity check', 7, 7], ['null', null, 0], ['-1', -1, 0], ['2.5', 2.5, 0], ["the text '5'", '5', 0], ['no row', undefined, 0]];
  for (const [what, v, want] of cases) {
    const counts = Object.fromEntries(countKeys.map((k) => [k, v]));
    scenario({ driver: rules({ counts }) });
    const api = (await call('neo4jStatusApi')).result;
    const wantApi = { users: { total: want }, relationships: { total: want, recent: want, follows: want, reports: want, mutes: want } };
    if (!api || !api.body || !same({ users: api.body.users, relationships: api.body.relationships }, wantApi)) problems.push(`${what}, getNeo4jStatus: ${show(api && api.body)}`);
    scenario({ driver: rules({ counts }) });
    const q = (await call('neo4jStatusQuery')).result;
    const wantQ = { userCount: want, relationships: { follow: want, mute: want, report: want } };
    const gotQ = q && q.body && q.body.status;
    if (!gotQ || !same({ userCount: gotQ.userCount, relationships: gotQ.relationships }, wantQ)) problems.push(`${what}, handleNeo4jStatus: ${show(q && q.body)}`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-5: name lists, and the pages show them ─────────────── */

test('AC-5 GET /api/neo4j-status answers constraints and indexes as the names of the rows, in order', async () => {
  const problems = [];
  const cases = [
    ['names in the order they come, a name that is not a string left out', [{ name: 'zeta' }, { name: 'alpha', type: 'UNIQUENESS' }, { name: 7 }, { name: null }, { other: 'x' }, { name: 'mid' }], ['zeta', 'alpha', 'mid'], [{ name: 'idx_b', state: 'POPULATING' }, { name: 'idx_a', state: 'ONLINE' }], ['idx_b', 'idx_a']],
    ['no rows', [], [], [], []],
  ];
  for (const [what, constraints, wantC, indexes, wantI] of cases) {
    scenario({ driver: rules({ constraints, indexes }) });
    const { result } = await call('neo4jStatusQuery');
    const want = queryAnswerWith(wantC, wantI);
    if (!same(result, want)) problems.push(`${what}: answered ${show(result)}, expected ${show(want)}`);
  }
  assert(problems.length === 0, list(problems));
});

/** A stand-in DOM element: children, text, listeners, and what innerHTML was set to. */
class FakeEl {
  constructor(tag, id) {
    this.tagName = String(tag || 'div').toUpperCase();
    this.id = id || '';
    this.children = [];
    this._text = '';
    this.html = [];
    this.style = {};
    this.listeners = {};
    this.attributes = {};
    this.dataset = {};
    this.className = '';
    this.disabled = false;
    this.value = '';
    this.href = '';
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this._text; }
  set textContent(v) { this.children = []; this._text = String(v); }
  get innerText() { return this.textContent; }
  set innerText(v) { this.textContent = v; }
  get innerHTML() { return this.html.length ? this.html[this.html.length - 1] : ''; }
  set innerHTML(v) { this.children = []; this._text = ''; this.html.push(String(v)); }
  appendChild(c) { this.children.push(c); return c; }
  append(...cs) { for (const c of cs) this.children.push(typeof c === 'string' ? Object.assign(new FakeEl('#text'), { _text: c }) : c); }
  insertBefore(c) { this.children.unshift(c); return c; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); return c; }
  remove() {}
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] === undefined ? null : this.attributes[k]; }
  querySelector() { return new FakeEl('div'); }
  querySelectorAll() { return []; }
  closest() { return null; }
  focus() {}
  click() { for (const f of this.listeners.click || []) f({ preventDefault() {}, target: this }); }
}

/** Every element under el, el included. */
const allUnder = (el) => [el, ...el.children.flatMap((c) => (c instanceof FakeEl ? allUnder(c) : []))];

/** Run a page's inline script on a stand-in DOM, press Check Neo4j with fetch answering body; the two outputs. */
async function runPage(rel, body) {
  const html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.includes('DOMContentLoaded'));
  assert(scripts.length === 1, `${rel}: ${scripts.length} inline scripts with a DOMContentLoaded handler`);
  const byId = new Map();
  const loaded = [];
  const fetched = [];
  const document = {
    getElementById(id) { if (!byId.has(id)) byId.set(id, new FakeEl('div', id)); return byId.get(id); },
    createElement: (tag) => new FakeEl(tag),
    createTextNode: (t) => Object.assign(new FakeEl('#text'), { _text: String(t) }),
    addEventListener(t, f) { if (t === 'DOMContentLoaded') loaded.push(f); },
    querySelector: () => new FakeEl('div'),
    querySelectorAll: () => [],
    body: new FakeEl('body'),
    head: new FakeEl('head'),
  };
  const fetch = (url) => {
    fetched.push(String(url));
    if (String(url).includes('/api/neo4j-status')) return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) });
    return new Promise(() => {});
  };
  const location = { hostname: 'instance.test', origin: 'https://instance.test', pathname: `/${path.basename(rel)}`, href: `https://instance.test/${path.basename(rel)}`, protocol: 'https:' };
  const noop = () => 0;
  const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
  const window = { location, addEventListener() {}, removeEventListener() {}, open() {}, scrollTo() {} };
  const context = vm.createContext({ document, window, location, fetch, console: quiet, setTimeout: noop, setInterval: noop, clearTimeout: noop, clearInterval: noop, alert: noop, confirm: () => false, localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} }, navigator: { userAgent: 'stand-in' }, URLSearchParams, encodeURIComponent, JSON, Promise, Date, Math, Array, Object, String, Number, Boolean, Error, TypeError });
  window.document = document;
  window.fetch = fetch;
  vm.runInContext(scripts[0], context, { filename: rel });
  for (const f of loaded) f();
  const button = document.getElementById('checkNeo4jBtn');
  assert((button.listeners.click || []).length > 0, `${rel}: no click listener on checkNeo4jBtn`);
  button.click();
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  return { constraints: document.getElementById('constraintsOutput'), indexes: document.getElementById('indexesOutput'), status: document.getElementById('neo4jStatus'), fetched };
}

/** What an output shows: the names of a list's items, or its text when it holds no list. */
function shown(el) {
  const items = allUnder(el).filter((x) => x.tagName === 'LI');
  return items.length ? { items: items.map((li) => li.textContent) } : { text: el.textContent };
}

const MARKUP = '<img src=x onerror=alert(1)>';
for (const page of PAGES) {
  test(`AC-5 ${path.basename(page)} lists each constraint and index name, a name with markup as text, and says when there are none`, async () => {
    const problems = [];
    const status = (constraints, indexes) => ({ success: true, status: { running: true, userCount: 5, relationships: { follow: 5, mute: 5, report: 5 }, constraints, indexes, error: null }, error: null });
    const full = await runPage(page, status(['nostrEvent_id', 'nostrUser_pubkey', MARKUP], ['index_343aff4e', 'nostrUser_hops']));
    if (!same(shown(full.constraints), { items: ['nostrEvent_id', 'nostrUser_pubkey', MARKUP] })) problems.push(`constraints show ${show(shown(full.constraints))}; the page's status line: ${show(full.status.textContent)}`);
    if (!same(shown(full.indexes), { items: ['index_343aff4e', 'nostrUser_hops'] })) problems.push(`indexes show ${show(shown(full.indexes))}`);
    const asHtml = [...allUnder(full.constraints), ...allUnder(full.indexes)].flatMap((x) => x.html).filter((h) => h.includes('<img'));
    if (asHtml.length) problems.push(`a name was written as markup: ${show(asHtml)}`);
    if (!full.fetched.some((u) => u.includes('/api/neo4j-status'))) problems.push('the page did not read /api/neo4j-status');
    const empty = await runPage(page, status([], []));
    if (!same(shown(empty.constraints), { text: 'No constraints found' })) problems.push(`no constraints show ${show(shown(empty.constraints))}`);
    if (!same(shown(empty.indexes), { text: 'No indexes found' })) problems.push(`no indexes show ${show(shown(empty.indexes))}`);
    assert(problems.length === 0, list(problems));
  });
}

/* ─────────────── AC-6: the index check reports Neo4j's indexes ─────────────── */

test('AC-6 the old index check answers missing for what SHOW INDEXES prints on Neo4j 5', () => {
  // The check before this story, as neo4jStatus.js made it over cypher-shell's output.
  const oldIndexCheck = (stdout) => (stdout.includes('INDEX') ? 'ok' : 'missing');
  const { showIndexesPlain, dbIndexesDescription } = fixture().neo4j5;
  assert(/nostrUser_hops/.test(showIndexesPlain) && /"ONLINE"/.test(showIndexesPlain), 'the sample holds no online index: it proves nothing');
  assert(oldIndexCheck(showIndexesPlain) === 'missing', 'the old check finds INDEX in what Neo4j 5 prints');
  assert(oldIndexCheck(dbIndexesDescription) === 'ok', "the old check does not match db.indexes()'s description, which it was written for");
});

test('AC-6 the index check is ok when every expected index is online, and missing when one is absent or not online', async () => {
  const problems = [];
  const drop = (name) => allIndexes().filter((r) => r.name !== name);
  const cases = [
    ['every expected index online, with the lookup indexes', allIndexes(), 'ok'],
    ['every expected index online, in another order, with others', [...allIndexes()].reverse().concat([{ name: 'extra', state: 'FAILED' }]), 'ok'],
    [`${EXPECTED_INDEXES[3]} absent`, drop(EXPECTED_INDEXES[3]), 'missing'],
    [`${EXPECTED_INDEXES[0]} populating`, allIndexes().map((r) => (r.name === EXPECTED_INDEXES[0] ? { ...r, state: 'POPULATING' } : r)), 'missing'],
    ['only the lookup indexes', allIndexes().slice(0, 2), 'missing'],
    ['no rows', [], 'missing'],
  ];
  for (const [what, indexes, want] of cases) {
    scenario({ driver: rules({ indexes }) });
    const { result } = await call('neo4jStatusApi');
    const got = result && result.body && result.body.indexes;
    if (!same(got, { status: want })) problems.push(`${what}: indexes ${show(got)}, expected ${show({ status: want })}`);
  }
  assert(problems.length === 0, list(problems));
});

test("AC-6 the constraint check is ok for a uniqueness constraint on NostrUser's pubkey under either type name, and missing otherwise", async () => {
  const problems = [];
  const rule = (o) => ({ ...PUBKEY_RULE, ...o });
  const cases = [
    ['UNIQUENESS', [rule({})], 'ok'],
    ['NODE_PROPERTY_UNIQUENESS, among others', [{ name: 'x', type: 'NODE_KEY', labelsOrTypes: ['NostrEvent'], properties: ['id'] }, rule({ type: 'NODE_PROPERTY_UNIQUENESS' })], 'ok'],
    ['a NODE_KEY on the same property', [rule({ type: 'NODE_KEY' })], 'missing'],
    ['uniqueness on another label', [rule({ labelsOrTypes: ['NostrEvent'] })], 'missing'],
    ['uniqueness on another property', [rule({ properties: ['uuid'] })], 'missing'],
    ['the three words from three constraints', [rule({ labelsOrTypes: ['NostrEvent'], properties: ['id'] }), rule({ type: 'NODE_KEY', properties: ['x'] }), rule({ type: 'NODE_PROPERTY_EXISTENCE', labelsOrTypes: ['Other'] })], 'missing'],
    ['no rows', [], 'missing'],
  ];
  for (const [what, constraints, want] of cases) {
    scenario({ driver: rules({ constraints, indexes: allIndexes() }) });
    const { result } = await call('neo4jStatusApi');
    const got = result && result.body && result.body.constraints;
    if (!same(got, { status: want })) problems.push(`${what}: constraints ${show(got)}, expected ${show({ status: want })}`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-7: failures answer fixed sentences ─────────────── */

test("AC-7 getNeo4jStatus: each driver failure kind leaves the counts at 0 and the checks at error, with one [failure] line per read, and nothing of the driver's error", async () => {
  const problems = [];
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    scenario({ driver: [{ fn: 'runCypher', match: '', fail: kind }] });
    const { result, output } = await call('neo4jStatusApi');
    if (reads(sd.takeCalls()).length !== 8) problems.push(`${kind}: not every read reached the driver`);
    const was = recordedApi().body;
    const want = { status: 200, body: { ...was, constraints: { status: 'error' }, indexes: { status: 'error' }, users: { total: 0 }, relationships: { total: 0, recent: 0, follows: 0, reports: 0, mutes: 0 } } };
    if (!same(result, want)) problems.push(`${kind}: answered ${show(result)}, expected ${show(want)}`);
    const got = failureLines(output).map(lineParts).sort();
    const exp = Object.values(API_LABELS).map((l) => `${l}: ${k.reason}`).sort();
    if (!same(got, exp)) problems.push(`${kind}: the [failure] lines are ${show(failureLines(output))}`);
    const seen = [...traces(show(result)), ...traces(output)];
    if (seen.length) problems.push(`${kind}: the answer or the log holds ${seen.join(', ')}`);
  }
  // One read fails: its part is 0 or error, the rest keep theirs, and one line is written.
  for (const key of API_READS) {
    scenario({ driver: rules({ constraints: [PUBKEY_RULE], indexes: allIndexes(), fail: { [key]: 'unreachable' } }) });
    const { result, output } = await call('neo4jStatusApi');
    const b = JSON.parse(JSON.stringify(recordedApi().body));
    if (key === 'apiConstraints') b.constraints.status = 'error';
    if (key === 'apiIndexes') b.indexes.status = 'error';
    if (key === 'apiUsers') b.users.total = 0;
    const relKey = { apiRelationships: 'total', apiRecent: 'recent', apiFollows: 'follows', apiReports: 'reports', apiMutes: 'mutes' }[key];
    if (relKey) b.relationships[relKey] = 0;
    if (!same(result, { status: 200, body: b })) problems.push(`${key} failing: answered ${show(result)}, expected ${show({ status: 200, body: b })}`);
    const lines = failureLines(output);
    if (lines.length !== 1 || lineParts(lines[0]) !== `${API_LABELS[key]}: Neo4j unreachable`) problems.push(`${key} failing: the [failure] lines are ${show(lines)}`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-7 GET /api/neo4j-status: each failure kind at each read answers the sentence with what was read before, makes no later read, and writes one line', async () => {
  const problems = [];
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    for (let at = 0; at < QUERY_READS.length; at++) {
      const key = QUERY_READS[at];
      const what = `${kind} at ${key}`;
      scenario({ driver: rules({ fail: { [key]: kind } }) });
      const { result, output } = await call('neo4jStatusQuery');
      const made = reads(sd.takeCalls()).map((c) => c.cypher);
      const before = QUERY_READS.slice(0, at + 1).map((x) => Q[x]);
      if (!same(made, before)) problems.push(`${what}: the reads made are ${show(made)}, expected ${show(before)}`);
      const status = {
        running: true,
        userCount: at > 0 ? 5 : 0,
        relationships: { follow: at > 1 ? 5 : 0, mute: at > 2 ? 5 : 0, report: at > 3 ? 5 : 0 },
        constraints: at > 4 ? ['c'] : [],
        indexes: [],
        error: QUERY_FAILED,
      };
      const want = { status: 200, body: { success: false, status, error: QUERY_FAILED } };
      if (!same(result, want)) problems.push(`${what}: answered ${show(result)}, expected ${show(want)}`);
      const lines = failureLines(output);
      if (lines.length !== 1 || lineParts(lines[0]) !== `neo4j status: ${k.reason}`) problems.push(`${what}: the [failure] lines are ${show(lines)}`);
      const seen = [...traces(show(result)), ...traces(output)];
      if (seen.length) problems.push(`${what}: the answer or the log holds ${seen.join(', ')}`);
    }
  }
  assert(problems.length === 0, list(problems));
});

test("AC-7 GET /api/status/neo4j-constraints: each failure kind answers the sentence with one line, and nothing of the driver's error", async () => {
  const problems = [];
  const want = { status: 200, body: { success: false, error: ROUTE_FAILED, constraintsTimestamp: 0, status: 'not set up', setupTime: null } };
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    for (const fail of [{ cConstraints: kind }, { cIndexes: kind }, { cConstraints: kind, cIndexes: kind }]) {
      const what = `${kind} at ${Object.keys(fail).join(' and ')}`;
      scenario({ driver: rules({ fail }) });
      const { result, output } = await call('constraints');
      if (!reads(sd.takeCalls()).length) { problems.push(`${what}: no read reached the driver`); continue; }
      if (!same(result, want)) problems.push(`${what}: answered ${show(result)}`);
      const lines = failureLines(output);
      if (lines.length !== 1 || lineParts(lines[0]) !== `read schema names: ${k.reason}`) problems.push(`${what}: the [failure] lines are ${show(lines)}`);
      const seen = [...traces(show(result)), ...traces(output)];
      if (seen.length) problems.push(`${what}: the answer or the log holds ${seen.join(', ')}`);
    }
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-8: no Neo4j child process ─────────────── */

test('AC-8 while each runs, the only child process started is the service check, by the two that started it before', async () => {
  const problems = [];
  for (const key of Object.keys(FILES)) {
    scenario({ driver: rules() });
    const { result } = await call(key);
    const children = cp.takeCalls().map((c) => FCP.commandLine(c));
    if (!result || result.status !== 200 || !result.body) problems.push(`${key}: answered ${show(result)}`);
    if (!reads(sd.takeCalls()).length) problems.push(`${key}: nothing reached the driver`);
    const want = key === 'constraints' ? [] : [SERVICE_CHECK];
    if (!same(children, want)) problems.push(`${key}: started ${show(children)}, expected ${show(want)}`);
  }
  assert(problems.length === 0, list(problems));
});

/** The source with comments blanked: block comments and line comments, strings left as they are. */
const withoutComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`])\/\/.*$/gm, '$1');

test('AC-8 the three files require neither helper when they load, none names runCypherShell or src/lib/cypher-shell.js, and the constraints route defines no runCypher', () => {
  const problems = [];
  for (const [key, file] of Object.entries(RESOLVED)) {
    const script = [
      `require(${show(file)});`,
      `process.stdout.write('RESULT:' + JSON.stringify({ driver: !!require.cache[${show(DRIVER_HELPER)}], shell: !!require.cache[${show(SHELL_HELPER)}] }));`,
    ].join(NL);
    const r = realSpawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: { ...process.env, BRAINSTORM_CONF_PATH: CONF, HOME: TMP } });
    const line = String(r.stdout).split(NL).find((l) => l.startsWith('RESULT:'));
    if (!line) { problems.push(`${key}: the load printed nothing (exit ${r.status}): ${String(r.stderr).slice(0, 200)}`); continue; }
    const loaded = JSON.parse(line.slice(7));
    if (loaded.shell) problems.push(`${key}: loading it loads src/lib/cypher-shell.js`);
    if (loaded.driver) problems.push(`${key}: loading it loads src/lib/neo4j-driver.js`);
    const src = withoutComments(fs.readFileSync(file, 'utf8'));
    if (/\brunCypherShell\b/.test(src)) problems.push(`${key}: names runCypherShell`);
    if (/lib\/cypher-shell/.test(src)) problems.push(`${key}: requires the cypher-shell helper`);
    if (/\bCypherShellError\b/.test(src)) problems.push(`${key}: names CypherShellError`);
    if (/(?:function\s+runCypher\b|(?:const|let|var)\s+runCypher\b|\{[^}]*\brunCypher\b[^}]*\}\s*=)/.test(src)) problems.push(`${key}: defines a runCypher of its own`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-8 a stand-in installed after a route file loaded is the one it reaches', async () => {
  sd.uninstall();
  delete require.cache[RESOLVED.constraints];
  const mod = require(RESOLVED.constraints);
  const late = SD.install({ marker: MARK });
  try {
    late.setRules(rules());
    late.takeCalls();
    const { result } = await captured(() => callHandler(mod.handleGetNeo4jConstraintsStatus, {}));
    const calls = late.takeCalls();
    assert(reads(calls).length === 2, `the stand-in installed after the load was not reached: ${show(calls.map((c) => c.fn))}`);
    assert(same(result, recordedRoute()), `the answer: ${show(result)}`);
  } finally {
    late.uninstall();
    delete require.cache[RESOLVED.constraints];
    sd = SD.install({ marker: MARK });
  }
});

/* ─────────────── AC-9: the gate is as it was ─────────────── */

test('AC-9 with the service check answering other than running, GET /api/neo4j-status answers as before and makes no driver call', async () => {
  const problems = [];
  for (const service of ['', `neo4j                            STOPPED   Dec 11 10:00 AM${NL}`, `inactive${NL}`]) {
    scenario({ driver: rules(), service });
    const { result } = await call('neo4jStatusQuery');
    const want = { status: 200, body: { success: true, status: { running: false, userCount: 0, relationships: { follow: 0, mute: 0, report: 0 }, constraints: [], indexes: [], error: null } } };
    if (!same(result, want)) problems.push(`service ${show(service)}: answered ${show(result)}`);
    if (sd.takeCalls().length) problems.push(`service ${show(service)}: called the driver`);
    if (!same(cp.takeCalls().map((c) => FCP.commandLine(c)), [SERVICE_CHECK])) problems.push(`service ${show(service)}: the service check did not run`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-9 with no password, each answers as before and makes no driver call', async () => {
  const problems = [];
  await withConf(CONF_NO_PASSWORD, async () => {
    const wants = {
      neo4jStatusApi: { status: 200, body: { ...recordedApi().body, constraints: { status: 'checking...' }, indexes: { status: 'checking...' }, users: { total: 0 }, relationships: { total: 0, recent: 0, follows: 0, reports: 0, mutes: 0 } } },
      neo4jStatusQuery: { status: 200, body: { success: false, status: { running: true, userCount: 0, relationships: { follow: 0, mute: 0, report: 0 }, constraints: [], indexes: [], error: QUERY_NO_PASSWORD }, error: QUERY_NO_PASSWORD } },
      constraints: { status: 200, body: { success: false, error: ROUTE_NO_PASSWORD, constraintsTimestamp: 0, status: 'not set up', setupTime: null } },
    };
    for (const key of Object.keys(FILES)) {
      scenario({ driver: rules() });
      const { result } = await call(key);
      if (!same(result, wants[key])) problems.push(`${key}: answered ${show(result)}, expected ${show(wants[key])}`);
      if (sd.takeCalls().length) problems.push(`${key}: called the driver`);
    }
  });
  assert(problems.length === 0, list(problems));
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- instance status reads on the Bolt driver (epic security-auth-exposure, Story 24) ---');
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
  console.log(`\ninstance-status-reads-on-the-driver: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
