'use strict';
/**
 * Story security-auth-exposure #23: the count routes run on the Bolt driver.
 *   Story: engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.md
 *   Plan:  engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md (and its
 *          amendment for this story)
 *
 * Stack-free: no Neo4j, no systemd, no network. Two things stand in:
 *   - src/lib/neo4j-driver.js, with test/helpers/neo4jDriverStandIn.js (ADR 0010 Decision 10), installed before any
 *     route file is required and set with rules per case. It records each call's function, query, parameters and
 *     transaction config; its engine form runs the queries on test/helpers/cypherEngine.js.
 *   - child_process, with test/helpers/failingChildProcess.js, installed first, since the route files take `exec` when
 *     they load. Its rule answers `systemctl is-active neo4j`, and it records every call.
 * Handlers are called in this process with a mock request and response; the instance status is built from three of
 * them as src/api/index.js builds it. stdout and stderr are captured at the stream. The driver failures hold a random
 * marker, a host and port and the query text in their messages.
 *
 * test/fixtures/count-routes-on-the-driver/answers-before.json holds what story 13's suite recorded for these sites
 * from the code before that story: the answers, the requests that gave them, the old query texts and the counts.
 */

const fs = require('fs');
const os = require('os');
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
const FIXTURE = path.join(ROOT, 'test/fixtures/count-routes-on-the-driver/answers-before.json');
const neo4jPkg = require(path.join(ROOT, 'node_modules/neo4j-driver'));

const FILES = {
  hops: 'src/api/algos/hops/queries/hops-count.js',
  influence: 'src/api/algos/graperank/queries/influence-count.js',
  blacklist: 'src/api/lists/queries/blacklist-count.js',
  whitelist: 'src/api/lists/queries/whitelist-preview-count.js',
  listStatus: 'src/api/lists/listStatus.js',
  rankingStatus: 'src/api/ranking/rankingStatus.js',
  networkStatus: 'src/api/network/networkStatus.js',
};
const HANDLER_NAMES = {
  hops: 'handleGetHopsCount',
  influence: 'handleGetInfluenceCount',
  blacklist: 'handleGetBlacklistCount',
  whitelist: 'handleGetWhitelistPreviewCount',
  listStatus: 'getListStatus',
  rankingStatus: 'getRankingStatus',
  networkStatus: 'getNetworkStatus',
};
const RESOLVED = Object.fromEntries(Object.entries(FILES).map(([k, rel]) => [k, require.resolve(path.join(ROOT, rel))]));
const COUNT_ROUTES = ['hops', 'influence', 'blacklist', 'whitelist'];
const STATUS_ROUTES = ['listStatus', 'rankingStatus', 'networkStatus'];
const GATED = ['hops', 'influence', 'blacklist', 'whitelist', 'listStatus'];

const MARK = `S23${crypto.randomBytes(10).toString('hex')}`;
const PASSWORD = `pw ${MARK} $HOME`;
const NL = '\n';

// The queries, as the story gives them.
const Q = {
  hops: 'MATCH (n:NostrUser) WHERE n.hops <= $threshold RETURN count(n) AS userCount',
  influence: 'MATCH (n:NostrUser) WHERE n.influence >= $threshold RETURN count(n) AS userCount',
  blacklisted: 'MATCH (n:NostrUser) WHERE n.blacklisted = 1 RETURN count(n) AS userCount',
  previewAnd: 'MATCH (n:NostrUser) WHERE n.influence >= $influence AND n.hops <= $hops RETURN count(n) AS userCount',
  previewAndUnblacklisted: 'MATCH (n:NostrUser) WHERE n.influence >= $influence AND n.hops <= $hops AND (n.blacklisted IS NULL OR n.blacklisted = 0) RETURN count(n) AS userCount',
  previewOr: 'MATCH (n:NostrUser) WHERE n.influence >= $influence OR n.hops <= $hops RETURN count(n) AS userCount',
  previewOrUnblacklisted: 'MATCH (n:NostrUser) WHERE n.influence >= $influence OR n.hops <= $hops AND (n.blacklisted IS NULL OR n.blacklisted = 0) RETURN count(n) AS userCount',
  verified: 'MATCH (n:NostrUser) WHERE n.influence >= 0.05 RETURN count(n) AS verifiedCount',
  hopsEqual: 'MATCH (n:NostrUser) WHERE n.hops = $hops RETURN count(n) AS count',
  disconnected: 'MATCH (n:NostrUser) WHERE n.hops = 999 OR n.hops IS NULL RETURN count(n) AS count',
  followsNetwork: 'MATCH (n:NostrUser) WHERE n.hops < 100 RETURN count(n) AS count',
};

// The texts the old code built, with the values written in (story 13 recorded them; AC-3 checks these against it).
const OLD = {
  hops: (t) => `MATCH (n:NostrUser) WHERE n.hops <= ${t} RETURN count(n) as userCount;`,
  influence: (t) => `MATCH (n:NostrUser) WHERE n.influence >= ${t} RETURN count(n) as userCount;`,
  blacklisted: () => 'MATCH (n:NostrUser) WHERE n.blacklisted = 1 RETURN count(n) as userCount;',
  whitelist(influence, hops, logic, blacklist) {
    let q = 'MATCH (n:NostrUser) WHERE ';
    q += logic === 'AND' ? `n.influence >= ${influence} AND n.hops <= ${hops}` : `n.influence >= ${influence} OR n.hops <= ${hops}`;
    if (blacklist) q += ' AND (n.blacklisted IS NULL OR n.blacklisted = 0)';
    return `${q} RETURN count(n) as userCount;`;
  },
  verified: () => 'MATCH (n:NostrUser) WHERE n.influence >= 0.05 RETURN count(n) as verifiedCount',
  byHops: (h) => (h === 999 ? 'MATCH (n:NostrUser) WHERE n.hops = 999 OR n.hops IS NULL RETURN count(n) as count' : `MATCH (n:NostrUser) WHERE n.hops = ${h} RETURN count(n) as count`),
  total: () => 'MATCH (n:NostrUser) WHERE n.hops < 100 RETURN count(n) as count',
};

const SENTENCE = {
  hops: 'Could not count users within the hops threshold.',
  influence: 'Could not count users above the influence threshold.',
  blacklist: 'Could not count blacklisted users.',
  whitelist: 'Could not count users for the whitelist preview.',
};
const LABEL = { hops: 'count hops', influence: 'count influence', blacklist: 'count blacklist', whitelist: 'count whitelist preview' };
const BAD_INPUT = {
  hops: 'The hops threshold must be a whole number.',
  influence: 'The influence threshold must be a number.',
  whitelist: 'The influence must be a number and the hops a whole number.',
};
const NO_COUNT = 'Failed to parse user count from Neo4j response';
const NOT_RUNNING = 'Neo4j service is not running';
const NO_PASSWORD = 'Neo4j password not configured. Please update /etc/brainstorm.conf with NEO4J_PASSWORD.';
const HOPS_LIST = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const same = (a, b) => show(a) === show(b);
const num = (v) => (neo4jPkg.isInt(v) ? v.toNumber() : v);
const plain = (params) => Object.fromEntries(Object.entries(params || {}).map(([k, v]) => [k, num(v)]));

let FIX = null;
const fixture = () => { if (!FIX) FIX = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')); return FIX; };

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
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'count-routes-on-the-driver-'));
  for (const k of ENV_KEYS) { SAVED_ENV[k] = process.env[k]; delete process.env[k]; }
  CONF = path.join(TMP, 'brainstorm.conf');
  fs.writeFileSync(CONF, `export NEO4J_URI="bolt://s23-conf-host.invalid:7687"${NL}export NEO4J_USER="s23-user"${NL}export NEO4J_PASSWORD="${PASSWORD}"${NL}`);
  CONF_NO_PASSWORD = path.join(TMP, 'brainstorm-no-password.conf');
  fs.writeFileSync(CONF_NO_PASSWORD, `export NEO4J_URI="bolt://s23-conf-host.invalid:7687"${NL}export NEO4J_USER="s23-user"${NL}`);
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
function scenario({ driver = [], engine = null, systemctl = 'active' } = {}) {
  sd.setRules(driver);
  sd.setEngine(engine);
  cp.setScenario({ marker: MARK, kind: null, stderr: true, rules: [{ match: '^systemctl is-active neo4j', stdout: `${systemctl}${NL}` }] });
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

const handlerOf = (key) => require(RESOLVED[key])[HANDLER_NAMES[key]];
/** Call one route's handler with a query; { result, output }. */
const call = (key, query = {}) => captured(() => callHandler(handlerOf(key), { query }));

/** The instance status's five parts, from the three handlers as src/api/index.js calls them: a response with only json. */
async function instanceParts() {
  const fetch = (h) => new Promise((resolve) => h({}, { json: (d) => resolve(JSON.parse(JSON.stringify(d))) }));
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), 5000); });
  const all = await Promise.race([Promise.all(STATUS_ROUTES.map((k) => fetch(handlerOf(k)))), late]);
  clearTimeout(timer);
  if (!all) return { timedOut: true };
  const [list, ranking, network] = all;
  return { whitelist: list.whitelist, blacklist: list.blacklist, grapeRank: ranking.grapeRank, pageRank: ranking.pageRank, followsNetwork: network };
}

/** What of a driver's error or Node's error text a text holds; [] when none. */
function traces(text) {
  const t = String(text);
  const found = [];
  if (t.includes(MARK)) found.push('the marker');
  if (t.includes('sdriver-host')) found.push("the driver error's host");
  if (t.includes('Command failed')) found.push("Node's error text");
  return found;
}
const failureLines = (output) => output.split(NL).filter((l) => l.startsWith('[failure]'));
const reads = (calls) => calls.filter((c) => c.fn === 'runCypher');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Rows holding the counts story 13's suite recorded: 22 at hops 2, 17 verified users, 5 for every other count. */
function recordedRules() {
  const c = fixture().counts;
  return [
    { fn: 'runCypher', match: /\$hops\b[\s\S]*AS count$/, rows: (p) => [{ count: neo4jPkg.int(num(p.hops) === 2 ? c.networkHops2 : c.default) }] },
    { fn: 'runCypher', match: /AS verifiedCount$/, rows: [{ verifiedCount: neo4jPkg.int(c.verifiedUsers) }] },
    { fn: 'runCypher', match: /AS count$/, rows: [{ count: neo4jPkg.int(c.default) }] },
    { fn: 'runCypher', match: /AS userCount$/, rows: [{ userCount: neo4jPkg.int(c.default) }] },
  ];
}

/** A recorded answer with every count it holds at 0: what a status route answers when its reads fail or find none. */
function zeroed(key, body) {
  if (key === 'listStatus') return { ...body, blacklist: { ...body.blacklist, count: 0 } };
  if (key === 'rankingStatus') return { ...body, grapeRank: { ...body.grapeRank, verifiedUsers: 0 } };
  return { ...body, byHops: Object.fromEntries(Object.keys(body.byHops).map((k) => [k, 0])), total: 0 };
}

/* ─────────────── AC-1: reads go through the driver, with constant queries ─────────────── */

const COUNT_CASES = [
  { key: 'hops', query: { threshold: '2' }, cypher: Q.hops, params: { threshold: 2 } },
  { key: 'influence', query: { threshold: '0.7' }, cypher: Q.influence, params: { threshold: 0.7 } },
  { key: 'blacklist', query: {}, cypher: Q.blacklisted, params: {} },
  { key: 'whitelist', query: { influence: '0.3', hops: '2', logic: 'AND', blacklist: 'true' }, cypher: Q.previewAndUnblacklisted, params: { influence: 0.3, hops: 2 } },
  { key: 'whitelist', query: { influence: '0.3', hops: '2', logic: 'AND' }, cypher: Q.previewAnd, params: { influence: 0.3, hops: 2 } },
  { key: 'whitelist', query: { influence: '0.6', hops: '1', logic: 'OR', blacklist: 'true' }, cypher: Q.previewOrUnblacklisted, params: { influence: 0.6, hops: 1 } },
  { key: 'whitelist', query: {}, cypher: Q.previewOr, params: { influence: 0.5, hops: 1 } },
  { key: 'whitelist', query: { logic: 'and', blacklist: 'false' }, cypher: Q.previewOr, params: { influence: 0.5, hops: 1 } },
];

test('AC-1 the four count routes each read once through runCypher, with a constant query, their parameters and a 15 s timeout', async () => {
  const problems = [];
  for (const c of COUNT_CASES) {
    const what = `${c.key} ${show(c.query)}`;
    scenario({ driver: recordedRules() });
    const { result } = await call(c.key, c.query);
    const calls = sd.takeCalls();
    const r = reads(calls);
    if (r.length !== 1 || calls.length !== 1) { problems.push(`${what}: driver calls ${show(calls.map((x) => x.fn))}`); continue; }
    if (r[0].cypher !== c.cypher) problems.push(`${what}: the query is ${show(r[0].cypher)}`);
    if (!same(plain(r[0].params), c.params)) problems.push(`${what}: the parameters are ${show(plain(r[0].params))}`);
    if (!same(r[0].txConfig, { timeout: 15000 })) problems.push(`${what}: the transaction config is ${show(r[0].txConfig)}`);
    if (!result || result.status !== 200 || !result.body || result.body.success !== true) problems.push(`${what}: answered ${show(result)}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test("AC-1 the list, ranking and network status read through runCypher with constant queries and a 15 s timeout, the network status's hops as a parameter", async () => {
  const problems = [];
  const want = {
    listStatus: [{ cypher: Q.blacklisted, params: {} }],
    rankingStatus: [{ cypher: Q.verified, params: {} }],
    networkStatus: [...HOPS_LIST.map((h) => ({ cypher: Q.hopsEqual, params: { hops: h } })), { cypher: Q.disconnected, params: {} }, { cypher: Q.followsNetwork, params: {} }],
  };
  const key = (x) => show([x.cypher, x.params]);
  for (const route of STATUS_ROUTES) {
    scenario({ driver: recordedRules() });
    const { result } = await call(route);
    const calls = sd.takeCalls();
    if (calls.some((c) => c.fn !== 'runCypher')) problems.push(`${route}: driver calls ${show(calls.map((c) => c.fn))}`);
    const got = reads(calls).map((c) => ({ cypher: c.cypher, params: plain(c.params) })).map(key).sort();
    const exp = want[route].map(key).sort();
    if (!same(got, exp)) problems.push(`${route}: the reads are${NL}          ${got.join(`${NL}          `)}${NL}        expected${NL}          ${exp.join(`${NL}          `)}`);
    for (const c of reads(calls)) if (!same(c.txConfig, { timeout: 15000 })) problems.push(`${route}: ${c.cypher} has the transaction config ${show(c.txConfig)}`);
    if (!result || result.status !== 200 || !result.body || result.body.success !== true) problems.push(`${route}: answered ${show(result)}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-1 no query text holds a value from the request', async () => {
  const problems = [];
  const cases = [
    ['hops', { threshold: '7' }, ['7']],
    ['influence', { threshold: '0.7341' }, ['0.7341', '7341']],
    ['whitelist', { influence: '0.4321', hops: '3', logic: 'OR', blacklist: 'true' }, ['0.4321', '4321', '3']],
  ];
  for (const [key, query, values] of cases) {
    scenario({ driver: recordedRules() });
    await call(key, query);
    const r = reads(sd.takeCalls());
    if (!r.length) { problems.push(`${key}: no read reached the driver`); continue; }
    for (const v of values) if (r[0].cypher.includes(v)) problems.push(`${key}: the query text holds ${show(v)}: ${r[0].cypher}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-2: whole numbers go as integers ─────────────── */

/** The real helper, loaded apart, so the stand-in in require.cache is left as it was. */
function realHelper() {
  const saved = require.cache[DRIVER_HELPER];
  delete require.cache[DRIVER_HELPER];
  try {
    return require(DRIVER_HELPER);
  } finally {
    if (saved) require.cache[DRIVER_HELPER] = saved;
    else delete require.cache[DRIVER_HELPER];
  }
}

test('AC-2 wholeNumber gives a Neo4j integer for a safe integer and refuses anything else with a TypeError', async () => {
  const { result: helper } = await captured(() => realHelper());
  assert(typeof helper.wholeNumber === 'function', 'src/lib/neo4j-driver.js exports no wholeNumber');
  const problems = [];
  for (const n of [0, 2, -3, 1765360800, Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER]) {
    let got;
    try { got = helper.wholeNumber(n); } catch (e) { problems.push(`${n}: threw ${e.message}`); continue; }
    if (!neo4jPkg.isInt(got) || got.toString() !== String(n)) problems.push(`${n}: gave ${show(got)}`);
  }
  for (const bad of [1.5, -0.5, NaN, Infinity, -Infinity, 2 ** 53, -(2 ** 53), '2', null, undefined, neo4jPkg.int(2), [2], {}]) {
    let err = null;
    try { helper.wholeNumber(bad); } catch (e) { err = e; }
    if (!(err instanceof TypeError)) problems.push(`${typeof bad === 'object' ? show(bad) : String(bad)}: ${err ? `threw ${err.name}` : 'was taken'}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-2 hops reach the driver as Neo4j integers and influence thresholds as JavaScript numbers', async () => {
  const problems = [];
  const cases = [
    ['hops', { threshold: '2' }, { threshold: 'int' }],
    ['influence', { threshold: '0.7' }, { threshold: 'number' }],
    ['influence', { threshold: '1' }, { threshold: 'number' }],
    ['whitelist', { influence: '1', hops: '2' }, { influence: 'number', hops: 'int' }],
  ];
  const kind = (v) => (neo4jPkg.isInt(v) ? 'int' : typeof v);
  for (const [key, query, want] of cases) {
    scenario({ driver: recordedRules() });
    await call(key, query);
    const r = reads(sd.takeCalls());
    if (!r.length) { problems.push(`${key} ${show(query)}: no read reached the driver`); continue; }
    const got = Object.fromEntries(Object.entries(r[0].params || {}).map(([k, v]) => [k, kind(v)]));
    if (!same(got, want)) problems.push(`${key} ${show(query)}: the parameters' types are ${show(got)}, expected ${show(want)}`);
  }
  scenario({ driver: recordedRules() });
  await call('networkStatus');
  const hops = reads(sd.takeCalls()).filter((c) => c.params && 'hops' in c.params);
  if (hops.length !== HOPS_LIST.length) problems.push(`networkStatus: ${hops.length} reads with a hops parameter`);
  for (const c of hops) if (!neo4jPkg.isInt(c.params.hops)) problems.push(`networkStatus: hops ${show(c.params.hops)} is a ${typeof c.params.hops}`);
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-3: each route counts what it counted ─────────────── */

/** Users with influence and hops below, at and above the thresholds tried, and one node that is not a user. */
function usersGraph() {
  const state = { nodes: [], rels: [], nextEid: 1 };
  const users = [
    { influence: 0.9, hops: 0, blacklisted: 0 },
    { influence: 0.7, hops: 1, blacklisted: 1 },
    { influence: 0.5, hops: 2 },
    { influence: 0.3, hops: 2, blacklisted: 1 },
    { influence: 0.05, hops: 3, blacklisted: 0 },
    { influence: 0.049, hops: 5 },
    { influence: 0, hops: 10, blacklisted: 1 },
    { influence: 1, hops: 999 },
    { influence: 0.6 },
    { hops: 1, blacklisted: 0 },
    { influence: 0.8, hops: 150, blacklisted: 1 },
    { influence: 0.2, hops: 4 },
    { influence: 0.75, hops: 2, blacklisted: 1 },
  ];
  for (const props of users) E.run(state, 'CREATE (n:NostrUser) SET n += $props', { props });
  E.run(state, 'CREATE (n:NostrEvent) SET n += $props', { props: { influence: 0.9, hops: 1, blacklisted: 1 } });
  return state;
}
const copyOf = (s) => JSON.parse(JSON.stringify(s));
/** What an old text counts over a graph. */
function oldCount(state, text) {
  const [row] = E.run(copyOf(state), text.replace(/;\s*$/, ''), {}).rows;
  return Object.values(row)[0];
}

test('AC-3 the old query texts this suite rebuilds are the ones story 13 recorded', () => {
  const { sites, requests: rq } = fixture();
  const one = (id, text) => assert(same(sites[id], [text]), `${id}: recorded ${show(sites[id])}, rebuilt ${show(text)}`);
  one('hops count', OLD.hops(parseInt(rq.hops.threshold, 10)));
  one('influence count', OLD.influence(parseFloat(rq.influence.threshold)));
  one('blacklist count', OLD.blacklisted());
  one('list status blacklist count', OLD.blacklisted());
  one('whitelist preview count', OLD.whitelist(parseFloat(rq.whitelist.influence), parseInt(rq.whitelist.hops, 10), rq.whitelist.logic, rq.whitelist.blacklist === 'true'));
  one('ranking status verified count', OLD.verified());
  one('network status total', OLD.total());
  assert(same(sites['network status count by hops'], [...HOPS_LIST, 999].map(OLD.byHops).sort()), `network status count by hops: recorded ${show(sites['network status count by hops'])}`);
});

test('AC-3 on the Cypher engine, hops-count, influence-count and blacklist-count count what their old texts counted, for thresholds below, at and above stored values', async () => {
  const state = usersGraph();
  const problems = [];
  const cases = [
    ...['0', '1', '2', '3', '5', '10', '999', '-1', '2.7'].map((t) => ['hops', { threshold: t }, OLD.hops(parseInt(t, 10))]),
    ...['0', '0.05', '0.049', '0.3', '0.5', '0.7', '1', '-1', '0.5abc'].map((t) => ['influence', { threshold: t }, OLD.influence(parseFloat(t))]),
    ['blacklist', {}, OLD.blacklisted()],
  ];
  for (const [key, query, text] of cases) {
    scenario({ engine: { state } });
    const { result } = await call(key, query);
    const want = oldCount(state, text);
    if (!result || !same(result.body, { success: true, count: want })) problems.push(`${key} ${show(query)}: answered ${show(result)}, the old text counts ${want}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test("AC-3 on the Cypher engine, the whitelist preview's four forms count what the old texts counted, the OR form with the blacklist clause included", async () => {
  const state = usersGraph();
  const problems = [];
  let groupingShows = false;
  for (const logic of ['AND', 'OR']) {
    for (const blacklist of ['true', 'false']) {
      for (const [influence, hops] of [['0.5', '2'], ['0.3', '1'], ['0.7', '0'], ['0.75', '3']]) {
        const query = { influence, hops, logic, blacklist };
        const text = OLD.whitelist(parseFloat(influence), parseInt(hops, 10), logic, blacklist === 'true');
        const want = oldCount(state, text);
        scenario({ engine: { state } });
        const { result } = await call('whitelist', query);
        if (!result || !same(result.body, { success: true, count: want })) problems.push(`${show(query)}: answered ${show(result)}, the old text counts ${want}`);
        if (logic === 'OR' && blacklist === 'true') {
          const grouped = text.replace(/WHERE (.*?) AND \(n\.blacklisted/, 'WHERE ($1) AND (n.blacklisted');
          if (oldCount(state, grouped) !== want) groupingShows = true;
        }
      }
    }
  }
  assert(groupingShows, 'the graph never shows the OR form counting a blacklisted user above the influence threshold: the case proves nothing about the grouping');
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-3 on the Cypher engine, the list, ranking and network status count what their old texts counted', async () => {
  const state = usersGraph();
  const problems = [];
  scenario({ engine: { state } });
  const list = (await call('listStatus')).result;
  if (!list || !list.body || list.body.blacklist.count !== oldCount(state, OLD.blacklisted())) problems.push(`listStatus: ${show(list && list.body && list.body.blacklist)}, the old text counts ${oldCount(state, OLD.blacklisted())}`);
  scenario({ engine: { state } });
  const ranking = (await call('rankingStatus')).result;
  if (!ranking || !ranking.body || ranking.body.grapeRank.verifiedUsers !== oldCount(state, OLD.verified())) problems.push(`rankingStatus: ${show(ranking && ranking.body && ranking.body.grapeRank)}, the old text counts ${oldCount(state, OLD.verified())}`);
  scenario({ engine: { state } });
  const network = (await call('networkStatus')).result;
  const want = Object.fromEntries([...HOPS_LIST, 999].map((h) => [String(h), oldCount(state, OLD.byHops(h))]));
  if (!network || !network.body) problems.push(`networkStatus: answered ${show(network)}`);
  else {
    if (!same(network.body.byHops, want)) problems.push(`networkStatus byHops: ${show(network.body.byHops)}, the old texts count ${show(want)}`);
    if (network.body.total !== oldCount(state, OLD.total())) problems.push(`networkStatus total: ${network.body.total}, the old text counts ${oldCount(state, OLD.total())}`);
  }
  assert(Object.values(want).some((n) => n > 1) && Object.values(want).some((n) => n === 0), `the graph gives every hops value the same count: ${show(want)}`);
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-4: answers keep their keys and counts ─────────────── */

for (const key of [...COUNT_ROUTES, ...STATUS_ROUTES]) {
  test(`AC-4 ${key} answers as it did on cypher-shell for the same counts`, async () => {
    scenario({ driver: recordedRules() });
    const { result } = await call(key, fixture().requests[key]);
    const was = fixture().answers[key];
    assert(same(result, was), `the answer differs${NL}        now: ${show(result)}${NL}        before: ${show(was)}`);
    assert(reads(sd.takeCalls()).length > 0, 'no read reached the driver');
  });
}

test("AC-4 the instance status's whitelist, blacklist, grapeRank, pageRank and followsNetwork answer as they did on cypher-shell for the same counts", async () => {
  scenario({ driver: recordedRules() });
  const { result } = await captured(() => instanceParts());
  const was = fixture().answers.instanceStatus.body;
  const want = { whitelist: was.whitelist, blacklist: was.blacklist, grapeRank: was.grapeRank, pageRank: was.pageRank, followsNetwork: was.followsNetwork };
  assert(same(result, want), `the parts differ${NL}        now: ${show(result)}${NL}        before: ${show(want)}`);
  assert(reads(sd.takeCalls()).length === 15, 'the three handlers did not make their 15 reads through the driver');
});

/* ─────────────── AC-5: no count answers as no match did ─────────────── */

test('AC-5 no row, or a count that is not a whole number of 0 or more, answers as no match did', async () => {
  const problems = [];
  const variants = [
    ['no row', []],
    ['a null count', [{ userCount: null, verifiedCount: null, count: null }]],
    ['a negative count', [{ userCount: -1, verifiedCount: -1, count: -1 }]],
    ['a fraction', [{ userCount: 2.5, verifiedCount: 2.5, count: 2.5 }]],
    ['a row without the count', [{ other: 3 }]],
  ];
  for (const [name, rows] of variants) {
    for (const key of COUNT_ROUTES) {
      scenario({ driver: [{ fn: 'runCypher', match: '', rows }] });
      const { result } = await call(key, fixture().requests[key]);
      if (!reads(sd.takeCalls()).length) { problems.push(`${key}, ${name}: no read reached the driver`); continue; }
      if (!same(result, { status: 200, body: { success: false, error: NO_COUNT } })) problems.push(`${key}, ${name}: answered ${show(result)}`);
    }
    for (const key of STATUS_ROUTES) {
      scenario({ driver: [{ fn: 'runCypher', match: '', rows }] });
      const { result } = await call(key);
      if (!reads(sd.takeCalls()).length) { problems.push(`${key}, ${name}: no read reached the driver`); continue; }
      const want = { status: 200, body: zeroed(key, fixture().answers[key].body) };
      if (!same(result, want)) problems.push(`${key}, ${name}: answered ${show(result)}, expected ${show(want)}`);
    }
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-6: a bad threshold answers 400 ─────────────── */

test("AC-6 a bad threshold answers 400 with the route's fixed sentence, before any child process or driver call", async () => {
  const problems = [];
  const cases = [
    ['hops', { threshold: 'abc' }], ['hops', { threshold: 'NaN' }], ['hops', { threshold: '99999999999999999999' }],
    ['influence', { threshold: 'abc' }], ['influence', { threshold: 'Infinity' }], ['influence', { threshold: '-Infinity' }], ['influence', { threshold: '1e400' }],
    ['whitelist', { influence: 'abc' }], ['whitelist', { hops: 'xyz' }], ['whitelist', { influence: 'Infinity', hops: '2' }],
    ['whitelist', { influence: '0.5', hops: '99999999999999999999' }], ['whitelist', { influence: 'abc', hops: 'xyz', logic: 'AND', blacklist: 'true' }],
  ];
  for (const [key, query] of cases) {
    const what = `${key} ${show(query)}`;
    scenario({ driver: recordedRules() });
    const { result } = await call(key, query);
    const children = cp.takeCalls();
    const driverCalls = sd.takeCalls();
    if (!same(result, { status: 400, body: { success: false, error: BAD_INPUT[key] } })) problems.push(`${what}: answered ${show(result)}`);
    if (children.length) problems.push(`${what}: started ${show(children.map((c) => FCP.commandLine(c)))}`);
    if (driverCalls.length) problems.push(`${what}: called the driver (${show(driverCalls.map((c) => c.fn))})`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-6 the thresholds that answered before still reach the query', async () => {
  const problems = [];
  const cases = [
    ['hops', { threshold: '2.7' }, { threshold: 2 }], ['hops', {}, { threshold: 1 }], ['hops', { threshold: '0' }, { threshold: 0 }], ['hops', { threshold: '-1' }, { threshold: -1 }],
    ['influence', { threshold: '0.5abc' }, { threshold: 0.5 }], ['influence', {}, { threshold: 0.5 }], ['influence', { threshold: '0' }, { threshold: 0 }], ['influence', { threshold: '-1' }, { threshold: -1 }],
    ['whitelist', {}, { influence: 0.5, hops: 1 }], ['whitelist', { influence: '0.5abc', hops: '2.7' }, { influence: 0.5, hops: 2 }],
  ];
  for (const [key, query, params] of cases) {
    const what = `${key} ${show(query)}`;
    scenario({ driver: recordedRules() });
    const { result } = await call(key, query);
    const r = reads(sd.takeCalls());
    if (r.length !== 1) { problems.push(`${what}: ${r.length} reads; answered ${show(result)}`); continue; }
    if (!same(plain(r[0].params), params)) problems.push(`${what}: the parameters are ${show(plain(r[0].params))}`);
    if (!same(result, { status: 200, body: { success: true, count: fixture().counts.default } })) problems.push(`${what}: answered ${show(result)}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-7: failures answer fixed sentences ─────────────── */

test("AC-7 the four count routes: each driver failure kind answers the fixed sentence with one [failure] line, and nothing of the driver's error", async () => {
  const problems = [];
  for (const key of COUNT_ROUTES) {
    for (const [kind, k] of Object.entries(SD.KINDS)) {
      const what = `${key}, ${kind}`;
      scenario({ driver: [{ fn: 'runCypher', match: '', fail: kind }] });
      const { result, output } = await call(key, fixture().requests[key]);
      if (!reads(sd.takeCalls()).length) { problems.push(`${what}: the read never reached the driver`); continue; }
      if (!same(result, { status: 200, body: { success: false, error: SENTENCE[key] } })) problems.push(`${what}: answered ${show(result).slice(0, 300)}`);
      const lines = failureLines(output);
      const want = new RegExp(`^\\[failure\\] ${esc(LABEL[key])}: ${esc(k.reason)}( |$)`);
      if (lines.length !== 1 || !want.test(lines[0])) problems.push(`${what}: the [failure] lines are ${show(lines)}`);
      const seen = [...traces(show(result)), ...traces(output)];
      if (seen.length) problems.push(`${what}: the answer or the log holds ${seen.join(', ')}`);
    }
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test("AC-7 the list, ranking and network status: each driver failure kind leaves the count at 0, with one [failure] line per failed read, and nothing of the driver's error", async () => {
  const problems = [];
  const labels = {
    listStatus: ['count blacklist'],
    rankingStatus: ['count verified users'],
    networkStatus: [...Array(12).fill('count users by hops'), 'count follows network'],
  };
  for (const key of STATUS_ROUTES) {
    for (const [kind, k] of Object.entries(SD.KINDS)) {
      const what = `${key}, ${kind}`;
      scenario({ driver: [{ fn: 'runCypher', match: '', fail: kind }] });
      const { result, output } = await call(key);
      if (!reads(sd.takeCalls()).length) { problems.push(`${what}: no read reached the driver`); continue; }
      const want = { status: 200, body: zeroed(key, fixture().answers[key].body) };
      if (!same(result, want)) problems.push(`${what}: answered ${show(result)}, expected ${show(want)}`);
      const lines = failureLines(output);
      const got = lines.map((l) => (/^\[failure\] ([a-z0-9 -]+): (.+?)(?: \(|$)/.exec(l) || []).slice(1, 3).join(': ')).sort();
      const exp = labels[key].map((l) => `${l}: ${k.reason}`).sort();
      if (!same(got, exp)) problems.push(`${what}: the [failure] lines are ${show(lines)}`);
      const seen = [...traces(show(result)), ...traces(output)];
      if (seen.length) problems.push(`${what}: the answer or the log holds ${seen.join(', ')}`);
    }
  }
  // One read of many fails: its count is 0, the others keep theirs, and one line is written.
  const c = fixture().counts;
  scenario({
    driver: [
      { fn: 'runCypher', match: /\$hops/, rows: (p) => { if (num(p.hops) === 3) throw SD.failure('unreachable', { marker: MARK, cypher: 'hops 3' }); return [{ count: neo4jPkg.int(num(p.hops) === 2 ? c.networkHops2 : c.default) }]; } },
      ...recordedRules(),
    ],
  });
  const { result, output } = await call('networkStatus');
  const want = fixture().answers.networkStatus.body;
  const one = { status: 200, body: { ...want, byHops: { ...want.byHops, 3: 0 } } };
  if (!same(result, one)) problems.push(`networkStatus, hops 3 failing: answered ${show(result)}, expected ${show(one)}`);
  const lines = failureLines(output);
  if (lines.length !== 1 || !/^\[failure\] count users by hops: Neo4j unreachable( |$)/.test(lines[0])) problems.push(`networkStatus, hops 3 failing: the [failure] lines are ${show(lines)}`);
  if (traces(output).length) problems.push(`networkStatus, hops 3 failing: the log holds ${traces(output).join(', ')}`);
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── AC-8: no child process for Neo4j ─────────────── */

test('AC-8 while each route runs, the only child process started is systemctl is-active neo4j, by the routes that started it before', async () => {
  const problems = [];
  for (const key of [...COUNT_ROUTES, ...STATUS_ROUTES]) {
    scenario({ driver: recordedRules() });
    const { result } = await call(key, fixture().requests[key]);
    const children = cp.takeCalls().map((c) => FCP.commandLine(c));
    const driverCalls = sd.takeCalls();
    if (!result || result.status !== 200) problems.push(`${key}: answered ${show(result)}`);
    if (!driverCalls.length) problems.push(`${key}: nothing reached the driver`);
    const want = GATED.includes(key) ? ['systemctl is-active neo4j'] : [];
    if (!same(children, want)) problems.push(`${key}: started ${show(children.map((x) => x.slice(0, 80)))}, expected ${show(want)}`);
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/** The source with comments blanked: block comments and line comments, strings left as they are. */
const withoutComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:'"`])\/\/.*$/gm, '$1');

test('AC-8 the seven files require neither helper when they load, and none names runCypherShell or src/lib/cypher-shell.js', () => {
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
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-8 a stand-in installed after a route file loaded is the one it reaches', async () => {
  sd.uninstall();
  delete require.cache[RESOLVED.hops];
  const mod = require(RESOLVED.hops);
  const late = SD.install({ marker: MARK });
  try {
    late.setRules([{ fn: 'runCypher', match: '', rows: [{ userCount: neo4jPkg.int(41) }] }]);
    late.takeCalls();
    cp.setScenario({ marker: MARK, kind: null, stderr: true, rules: [{ match: '^systemctl is-active neo4j', stdout: `active${NL}` }] });
    const { result } = await captured(() => callHandler(mod.handleGetHopsCount, { query: { threshold: '2' } }));
    const calls = late.takeCalls();
    assert(reads(calls).length === 1, `the stand-in installed after the load was not reached: ${show(calls.map((c) => c.fn))}`);
    assert(same(result, { status: 200, body: { success: true, count: 41 } }), `the answer: ${show(result)}`);
  } finally {
    late.uninstall();
    delete require.cache[RESOLVED.hops];
    sd = SD.install({ marker: MARK });
  }
});

/* ─────────────── AC-9: the gate is as it was ─────────────── */

test('AC-9 with systemctl answering other than active, each gated route answers as before and makes no driver call', async () => {
  const problems = [];
  for (const answer of ['inactive', 'failed', '']) {
    for (const key of GATED) {
      const what = `${key}, systemctl ${show(answer)}`;
      scenario({ driver: recordedRules(), systemctl: answer });
      const { result } = await call(key, fixture().requests[key]);
      const children = cp.takeCalls().map((c) => FCP.commandLine(c));
      const want = key === 'listStatus'
        ? { status: 200, body: zeroed(key, fixture().answers[key].body) }
        : { status: 200, body: { success: false, error: NOT_RUNNING } };
      if (!same(result, want)) problems.push(`${what}: answered ${show(result)}, expected ${show(want)}`);
      if (!same(children, ['systemctl is-active neo4j'])) problems.push(`${what}: started ${show(children)}`);
      if (sd.takeCalls().length) problems.push(`${what}: called the driver`);
    }
  }
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

test('AC-9 with no password, each route answers as before and makes no driver call', async () => {
  const problems = [];
  await withConf(CONF_NO_PASSWORD, async () => {
    for (const key of [...COUNT_ROUTES, ...STATUS_ROUTES]) {
      scenario({ driver: recordedRules() });
      const { result } = await call(key, fixture().requests[key]);
      const want = COUNT_ROUTES.includes(key)
        ? { status: 200, body: { success: false, error: NO_PASSWORD } }
        : { status: 200, body: zeroed(key, fixture().answers[key].body) };
      if (!same(result, want)) problems.push(`${key}: answered ${show(result)}, expected ${show(want)}`);
      if (sd.takeCalls().length) problems.push(`${key}: called the driver`);
    }
  });
  assert(problems.length === 0, `${NL}        - ${problems.join(`${NL}        - `)}`);
});

/* ─────────────── controls ─────────────── */

test("control: the stand-in exports the real wholeNumber, and a rule's rows can come from a function of the call's parameters", async () => {
  const m = require(DRIVER_HELPER);
  assert(m === sd.module, 'require of src/lib/neo4j-driver.js does not give the stand-in');
  assert(typeof m.wholeNumber === 'function', 'the stand-in exports no wholeNumber');
  const four = m.wholeNumber(4);
  assert(neo4jPkg.isInt(four) && four.toNumber() === 4, `wholeNumber(4) gave ${show(four)}`);
  let threw = null;
  try { m.wholeNumber(1.5); } catch (e) { threw = e; }
  assert(threw instanceof TypeError, 'the stand-in\'s wholeNumber took 1.5');
  scenario({ driver: [{ fn: 'runCypher', match: /s23k/, rows: (p) => [{ v: num(p.k) * 2 }] }] });
  const rows = await m.runCypher('MATCH (s23k) RETURN $k AS v', { k: m.wholeNumber(21) }, { timeout: 3 });
  const [rec] = sd.takeCalls();
  assert(same(rows, [{ v: 42 }]), `the rows: ${show(rows)}`);
  assert(neo4jPkg.isInt(rec.params.k) && rec.params.k.toNumber() === 21 && same(rec.txConfig, { timeout: 3 }), `the record: ${show(rec)}`);
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- count routes on the Bolt driver (epic security-auth-exposure, Story 23) ---');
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
  console.log(`\ncount-routes-on-the-driver: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
