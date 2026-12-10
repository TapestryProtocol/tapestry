'use strict';
/**
 * Story security-auth-exposure #13: one helper runs cypher-shell.
 *   Story: engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md
 *   Plan:  engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md
 *
 * Stack-free: no Neo4j, no strfry, no network. child_process is replaced by test/helpers/cypherShellStandIn.js, which
 * records every call and answers it from rules, building a failure the way Node builds it, so the suite sees what the
 * code would get from a real child process. Route
 * handlers are called in this process with mock req and res; the eight scripts run in a child with the stand-in as a
 * preload and their /var and /etc paths sent to a temp folder. stdout and stderr are captured at the stream, so every
 * console method and any direct write is caught.
 *
 * The password is random per run and holds a space and a `$` (the conf reader stops at the first quote, so the one in
 * the conf has none; the one the scripts read from their environment has a quote too). A second marker is the
 * stand-in's stderr text. No answer, log line or error may hold a trace of either.
 *
 * AC-2's "same text" check compares each call site's query (or stdin, or file, with its --format and --param values)
 * with test/fixtures/one-helper-runs-cypher-shell/before.json, which collectBefore() below recorded against the code
 * before the change: each command line the old code built was run through the real /bin/sh with a cypher-shell on
 * PATH that wrote down what it received. AC-6 compares each handler's answer with the answers recorded there.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const util = require('util');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const HELPER = path.join(ROOT, 'src/lib/cypher-shell.js');
const STANDIN_FILE = path.join(ROOT, 'test/helpers/cypherShellStandIn.js');
const FIXTURE = path.join(ROOT, 'test/fixtures/one-helper-runs-cypher-shell/before.json');

const CORE = crypto.randomBytes(12).toString('hex');
const PASSWORD = `Mk ${CORE} $HOME;|&`;
const ENV_PASSWORD = `Mk ${CORE} $HOME'";|&`;
const STDERR_MARK = `stand-in-stderr-${crypto.randomBytes(8).toString('hex')}`;
const USER = 'csi-neo4j-user';
const ADDRESS = 'neo4j://csi-host:7687';
const NOW = 1765360800000;

const PK_A = 'a1'.repeat(32);
const PK_B = 'b2'.repeat(32);
const OWNER_PK = 'c3'.repeat(32);
const CUSTOMER_PK = 'd4'.repeat(32);
const UUID = `39998:${'ab'.repeat(32)}:csi-slug`;
const EVENT = {
  id: 'cd'.repeat(32), pubkey: 'ab'.repeat(32), kind: 39998, created_at: 1700000100,
  tags: [['d', 'csi-slug'], ['names', 'csi thing', 'csi things']], content: '', sig: 'ef'.repeat(64),
};

const NL = '\n';
const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);

let TMP;
let FAKEBIN;
let standIn;

/** The helper module, or throw the reason it can't be used yet. */
function helper() {
  if (!fs.existsSync(HELPER)) throw new Error('src/lib/cypher-shell.js does not exist yet');
  return require(HELPER);
}

/* ─────────────── failure kinds ─────────────── */

const FAILURES = [
  { name: 'program missing', fail: 'missing', reason: 'not installed' },
  { name: 'non-zero exit with stderr', fail: 'exit', stderr: `Neo.ClientError.Statement.SyntaxError: ${STDERR_MARK}${NL}`, reason: 'exit 1' },
  { name: 'non-zero exit, nothing on stderr', fail: 'silent', reason: 'exit 1' },
  { name: 'sign-in refused', fail: 'exit', stderr: `The client is unauthorized due to authentication failure. ${STDERR_MARK}${NL}`, reason: 'sign-in refused' },
  { name: 'Neo4j unreachable', fail: 'exit', stderr: `Unable to connect to localhost:7687, ensure the database is running and that there is a working network connection to it. ${STDERR_MARK}${NL}`, reason: 'Neo4j unreachable' },
  { name: 'timeout', fail: 'timeout', reason: 'timed out' },
  { name: 'killed by a signal', fail: 'signal', reason: 'killed by SIGKILL' },
  { name: 'output over the buffer limit', fail: 'maxbuffer', reason: 'output too large' },
];
const MESSAGE = /^cypher-shell failed \(([a-z0-9][a-z0-9 -]*)\): (not installed|timed out|sign-in refused|Neo4j unreachable|output too large|exit \d+|killed by SIG[A-Z0-9]+)$/;

/* ─────────────── traces ─────────────── */

/** What of the connection settings, the command or its output a text holds; [] when it holds none. */
function traces(text) {
  const found = [];
  if (text.includes(CORE)) found.push('the marker password');
  if (text.includes(STDERR_MARK)) found.push("the stand-in's stderr");
  if (text.includes('Command failed')) found.push("Node's own error text");
  if (/cypher-shell\s+-/.test(text)) found.push('a cypher-shell command line');
  return found;
}

/** Run fn with stdout and stderr captured; { result, output }. Works for an async fn. */
async function captured(fn) {
  const chunks = [];
  const saved = { out: process.stdout.write, err: process.stderr.write };
  const grab = (chunk) => { chunks.push(String(chunk)); return true; };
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

/* ─────────────── rules ─────────────── */

const EVENT_ROWS = `id,created_at,uuid,name${NL}"${'99'.repeat(32)}",1700000000,"${UUID}","csi thing"${NL}`;
const SERVICE_RULES = [
  { cypher: false, match: 'supervisorctl', stdout: `neo4j                            RUNNING   pid 7, uptime 1:00:00${NL}` },
  { cypher: false, match: 'systemctl is-active', stdout: `active${NL}` },
  { cypher: false, match: 'strfry scan', stdout: `${JSON.stringify(EVENT)}${NL}` },
];
const HANDLER_CYPHER = [
  { cypher: true, match: 'SHOW CONSTRAINTS YIELD', stdout: `name${NL}"nostrEvent_id"${NL}"csi_constraint"${NL}` },
  { cypher: true, match: 'SHOW INDEXES YIELD', stdout: `name${NL}"csi_index"${NL}` },
  { cypher: true, match: 'SHOW CONSTRAINTS', stdout: `id, name, type, entityType, labelsOrTypes, properties${NL}1, "c", "UNIQUENESS", "NODE", ["NostrUser"], ["pubkey"]${NL}` },
  { cypher: true, match: 'SHOW INDEXES', stdout: `id, name, state, type${NL}1, "i", "ONLINE", "RANGE INDEX"${NL}` },
  { cypher: true, match: 'RETURN n\\.uuid AS uuid', stdout: `uuid${NL}"u-one"${NL}"u-two"${NL}` },
  { cypher: true, match: 'RETURN e\\.id AS id', stdout: EVENT_ROWS },
  { cypher: true, match: 'n\\.hops = 2 ', stdout: `count${NL}22${NL}` },
  { cypher: true, match: 'influence >= 0\\.05', stdout: `verifiedCount${NL}17${NL}` },
  { cypher: true, match: 'MERGE|DETACH DELETE|SET x:NostrEvent', stdout: '' },
  { cypher: true, match: '', stdout: `count${NL}5${NL}` },
];
const handlerRules = (failure, only) => [
  ...SERVICE_RULES,
  ...(failure ? [{ cypher: true, match: only || '', fail: failure.fail, stderr: failure.stderr }] : []),
  ...HANDLER_CYPHER,
];

/* ─────────────── route handlers ─────────────── */

const mod = (rel) => require(path.join(ROOT, rel));

function mkRes(done) {
  return {
    statusCode: 200, body: undefined,
    status(c) { this.statusCode = c; return this; },
    json(o) { this.body = o; done(this); return this; },
  };
}

/** Call a handler; resolves { status, body } when it answers, or { timedOut } after a while. */
function callHandler(handler, req) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ timedOut: true }), 1500);
    const res = mkRes((r) => { clearTimeout(timer); resolve({ status: r.statusCode, body: JSON.parse(JSON.stringify(r.body)) }); });
    Promise.resolve(handler({ query: {}, body: {}, params: {}, headers: {}, session: {}, ...req }, res)).catch((e) => {
      clearTimeout(timer); resolve({ threw: String(e && e.message) });
    });
  });
}

/** The instance status as src/api/index.js builds it: the four handlers with a mock response each. */
async function instanceStatus() {
  const fetch = (h) => new Promise((resolve) => h({}, { json: (d) => resolve(JSON.parse(JSON.stringify(d))) }));
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), 1500); });
  const all = await Promise.race([Promise.all([
    fetch(mod('src/api/neo4j/neo4jStatus.js').getNeo4jStatus),
    fetch(mod('src/api/lists/listStatus.js').getListStatus),
    fetch(mod('src/api/ranking/rankingStatus.js').getRankingStatus),
    fetch(mod('src/api/network/networkStatus.js').getNetworkStatus),
  ]), late]);
  clearTimeout(timer);
  if (!all) return { timedOut: true };
  const [neo4j, list, ranking, network] = all;
  return { status: 200, body: { success: true, timestamp: Math.floor(Date.now() / 1000), neo4j, whitelist: list.whitelist, blacklist: list.blacklist, grapeRank: ranking.grapeRank, pageRank: ranking.pageRank, followsNetwork: network } };
}

const EVENT_SYNC = 'src/api/neo4j/eventSync.js';
const HANDLERS = {
  constraints: () => callHandler(mod('src/api/status/queries/neo4j-constraints.js').handleGetNeo4jConstraintsStatus, {}),
  neo4jStatusQuery: () => callHandler(mod('src/api/status/queries/neo4j.js').handleNeo4jStatus, {}),
  influence: () => callHandler(mod('src/api/algos/graperank/queries/influence-count.js').handleGetInfluenceCount, { query: { threshold: '0.7' } }),
  hops: () => callHandler(mod('src/api/algos/hops/queries/hops-count.js').handleGetHopsCount, { query: { threshold: '2' } }),
  blacklist: () => callHandler(mod('src/api/lists/queries/blacklist-count.js').handleGetBlacklistCount, {}),
  whitelist: () => callHandler(mod('src/api/lists/queries/whitelist-preview-count.js').handleGetWhitelistPreviewCount, { query: { influence: '0.3', hops: '2', logic: 'AND', blacklist: 'true' } }),
  eventCheck: () => callHandler(mod(EVENT_SYNC).handleEventCheck, { query: { uuid: UUID } }),
  eventUuids: () => callHandler(mod(EVENT_SYNC).handleEventUuids, {}),
  eventUpdate: () => callHandler(mod(EVENT_SYNC).handleEventUpdate, { method: 'POST', body: { uuid: UUID } }),
  listStatus: () => callHandler(mod('src/api/lists/listStatus.js').getListStatus, {}),
  rankingStatus: () => callHandler(mod('src/api/ranking/rankingStatus.js').getRankingStatus, {}),
  networkStatus: () => callHandler(mod('src/api/network/networkStatus.js').getNetworkStatus, {}),
  neo4jStatusApi: () => callHandler(mod('src/api/neo4j/neo4jStatus.js').getNeo4jStatus, {}),
  instanceStatus: () => instanceStatus(),
  // The three other importers of executeCypher (io.js, normalize, pullClassThread) need more of the stack than this
  // suite stands in for; their case calls executeCypher as they do, and they get the error it throws (story's
  // "where the code differs").
  executeCypher: async () => {
    try { return { status: 200, body: { stdout: await mod(EVENT_SYNC).executeCypher(['MATCH (n) RETURN count(n) AS c', 'RETURN 1;']) } }; } catch (err) { return { status: 500, body: { success: false, error: err.message } }; }
  },
};

// What the four status handlers with no error field answer when every cypher-shell call fails: their success answer with each count
// left at its starting value and each status query marked 'error'.
const failedList = (x) => ({ ...x, count: 0 });
const failedRanking = (x) => ({ ...x, verifiedUsers: 0 });
const failedNetwork = (x) => ({ ...x, byHops: Object.fromEntries(Object.keys(x.byHops).map((k) => [k, 0])), total: 0 });
const failedNeo4j = (x) => ({ ...x, constraints: { status: 'error' }, indexes: { status: 'error' }, users: { total: 0 }, relationships: { total: 0, recent: 0, follows: 0, reports: 0, mutes: 0 } });

/** Each of the 16 handler cases, how it is driven, and its fixed answer for a failed cypher-shell call. */
const ERR_KEYS = ['error', 'success'];
const ROUTES = [
  { route: 'status/queries/neo4j-constraints.js', run: 'constraints', status: 200, keys: ['constraintsTimestamp', 'error', 'setupTime', 'status', 'success'], error: 'Could not read constraints and indexes from Neo4j.' },
  { route: 'status/queries/neo4j.js', run: 'neo4jStatusQuery', status: 200, keys: ['error', 'status', 'success'], error: 'Could not run a status query against Neo4j.' },
  { route: 'graperank/queries/influence-count.js', run: 'influence', status: 200, keys: ERR_KEYS, error: 'Could not count users above the influence threshold.' },
  { route: 'hops/queries/hops-count.js', run: 'hops', status: 200, keys: ERR_KEYS, error: 'Could not count users within the hops threshold.' },
  { route: 'lists/queries/blacklist-count.js', run: 'blacklist', status: 200, keys: ERR_KEYS, error: 'Could not count blacklisted users.' },
  { route: 'lists/queries/whitelist-preview-count.js', run: 'whitelist', status: 200, keys: ERR_KEYS, error: 'Could not count users for the whitelist preview.' },
  { route: 'eventSync.js handleEventCheck', run: 'eventCheck', status: 500, keys: ERR_KEYS, error: 'Could not read the event from Neo4j.' },
  { route: 'eventSync.js handleEventUuids', run: 'eventUuids', status: 500, keys: ERR_KEYS, error: 'Could not read event uuids from Neo4j.' },
  { route: 'eventSync.js handleEventUpdate (the read fails)', run: 'eventUpdate', status: 500, keys: ERR_KEYS, error: 'Could not update the event in Neo4j.', only: 'RETURN e\\.id' },
  { route: 'eventSync.js handleEventUpdate (the import fails)', run: 'eventUpdate', status: 500, keys: ERR_KEYS, error: 'Could not update the event in Neo4j.', only: 'MERGE|DETACH DELETE|SET x:NostrEvent' },
  { route: 'eventSync.js executeCypher, as io.js, normalize and pullClassThread.js call it', run: 'executeCypher', status: 500, keys: ERR_KEYS, error: /^cypher-shell failed \(event import\): / },
  { route: 'lists/listStatus.js', run: 'listStatus', status: 200, sameShape: true, failed: (b) => ({ ...b, blacklist: failedList(b.blacklist) }) },
  { route: 'ranking/rankingStatus.js', run: 'rankingStatus', status: 200, sameShape: true, failed: (b) => ({ ...b, grapeRank: failedRanking(b.grapeRank) }) },
  { route: 'network/networkStatus.js', run: 'networkStatus', status: 200, sameShape: true, failed: failedNetwork },
  { route: 'the instance status (four handlers together)', run: 'instanceStatus', status: 200, sameShape: true, failed: (b) => ({ ...b, neo4j: failedNeo4j(b.neo4j), blacklist: failedList(b.blacklist), grapeRank: failedRanking(b.grapeRank), followsNetwork: failedNetwork(b.followsNetwork) }) },
];

/** Keys of an object, recursively, as paths: the body's shape. */
function shapeOf(x, at = '') {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return [at];
  return Object.keys(x).sort().flatMap((k) => shapeOf(x[k], `${at}.${k}`));
}

/* ─────────────── what reaches cypher-shell ─────────────── */

const VALUE_FLAGS = new Set(['-a', '--address', '-u', '--username', '-p', '--password', '--format', '--param', '-P', '--file', '-f', '-d', '--database']);

/** The query, stdin, file, --format and --param values in one cypher-shell argument list. */
function textsFromArgv(argv, stdin) {
  const t = { query: null, input: stdin || '', file: null, format: null, params: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUE_FLAGS.has(a)) {
      const v = argv[++i];
      if (a === '--format') t.format = v;
      else if (a === '--param' || a === '-P') t.params.push(v);
      else if (a === '--file' || a === '-f') t.file = v;
      continue;
    }
    t.query = t.query === null ? a : `${t.query} ${a}`;
  }
  return t;
}

let shellRuns = 0;
/** A command line as the old code ran it: through the real /bin/sh, with the fake cypher-shell first on PATH. */
function throughShell(command, input) {
  const out = path.join(TMP, `argv-${++shellRuns}.json`);
  const cmd = command.split(ENV_PASSWORD).join('pw').split(PASSWORD).join('pw');
  const r = spawnSync('/bin/sh', ['-c', cmd], { env: { PATH: `${FAKEBIN}:${process.env.PATH}`, CSI_ARGV_OUT: out }, input: input || '', encoding: 'utf8', timeout: 15000 });
  if (!fs.existsSync(out)) throw new Error(`the fake cypher-shell was not reached by: ${cmd.slice(0, 200)} (${r.stderr})`);
  const { argv, stdin } = JSON.parse(fs.readFileSync(out, 'utf8'));
  return textsFromArgv(argv, stdin);
}

/** What one recorded cypher-shell call delivered. */
function textsOf(call) {
  if (call.file) return textsFromArgv(call.args || [], call.input);
  return throughShell(call.command, call.input);
}

/** The text a site's pick looks at. */
const body = (t) => t.query || t.input || t.file || '';

const all = () => true;
const has = (re) => (t) => re.test(body(t));
const SITES = [
  // Route handlers: 18 sites in 11 files.
  { id: 'neo4j-constraints runCypher', file: 'src/api/status/queries/neo4j-constraints.js', runs: ['constraints'], pick: all },
  { id: 'neo4j status executeCypher', file: 'src/api/status/queries/neo4j.js', runs: ['neo4jStatusQuery'], pick: all },
  { id: 'influence count', file: 'src/api/algos/graperank/queries/influence-count.js', runs: ['influence'], pick: all },
  { id: 'hops count', file: 'src/api/algos/hops/queries/hops-count.js', runs: ['hops'], pick: all },
  { id: 'blacklist count', file: 'src/api/lists/queries/blacklist-count.js', runs: ['blacklist'], pick: all },
  { id: 'whitelist preview count', file: 'src/api/lists/queries/whitelist-preview-count.js', runs: ['whitelist'], pick: all },
  { id: 'eventSync runCypher', file: EVENT_SYNC, runs: ['eventCheck', 'eventUuids', 'eventUpdate'], pick: (t) => t.format === 'plain' },
  { id: 'eventSync executeCypher', file: EVENT_SYNC, runs: ['eventUpdate', 'executeCypher'], pick: (t) => t.format !== 'plain' },
  { id: 'list status blacklist count', file: 'src/api/lists/listStatus.js', runs: ['listStatus'], pick: all },
  { id: 'ranking status verified count', file: 'src/api/ranking/rankingStatus.js', runs: ['rankingStatus'], pick: all },
  { id: 'network status count by hops', file: 'src/api/network/networkStatus.js', runs: ['networkStatus'], pick: has(/n\.hops = /) },
  { id: 'network status total', file: 'src/api/network/networkStatus.js', runs: ['networkStatus'], pick: has(/n\.hops < 100/) },
  { id: 'neo4jStatus constraints', file: 'src/api/neo4j/neo4jStatus.js', runs: ['neo4jStatusApi'], pick: has(/^SHOW CONSTRAINTS$/) },
  { id: 'neo4jStatus indexes', file: 'src/api/neo4j/neo4jStatus.js', runs: ['neo4jStatusApi'], pick: has(/^SHOW INDEXES$/) },
  { id: 'neo4jStatus users', file: 'src/api/neo4j/neo4jStatus.js', runs: ['neo4jStatusApi'], pick: has(/userCount/) },
  { id: 'neo4jStatus relationships', file: 'src/api/neo4j/neo4jStatus.js', runs: ['neo4jStatusApi'], pick: has(/relationshipCount/) },
  { id: 'neo4jStatus relationship types', file: 'src/api/neo4j/neo4jStatus.js', runs: ['neo4jStatusApi'], pick: has(/\[r:(FOLLOWS|REPORTS|MUTES)\]/) },
  { id: 'neo4jStatus recent relationships', file: 'src/api/neo4j/neo4jStatus.js', runs: ['neo4jStatusApi'], pick: has(/recentCount/) },
  // Scripts: 18 sites in 8 files.
  { id: 'createReconciliationQueue count', file: 'src/pipeline/reconcile/createReconciliationQueue.js', source: /runCypherShellSync\(\{(?=[^}]*query: countQuery)(?=[^}]*format: 'plain')(?=[^}]*connection: neo4j\(\))/ },
  { id: 'createReconciliationQueue page', file: 'src/pipeline/reconcile/createReconciliationQueue.js', source: /runCypherShellSync\(\{(?=[^}]*label: 'reconcile page of users')(?=[^}]*query[,\s}])(?=[^}]*format: 'plain')(?=[^}]*connection: neo4j\(\))/ },
  { id: 'createReconciliationQueue file', file: 'src/pipeline/reconcile/createReconciliationQueue.js', source: /runCypherShellSync\(\{(?=[^}]*file: queryFile)(?=[^}]*outFile: neo4jIdsFile)(?=[^}]*format: 'plain')(?=[^}]*connection: neo4j\(\))/ },
  { id: 'processReconciliationQueue no-target update', file: 'src/pipeline/reconcile/processReconciliationQueue.js', runs: ['reconcile'], pick: has(/SET u\.kind3EventId/), and: (t) => body(t).includes(PK_A), shellQuoting: true, failMatch: `${PK_A}[\\s\\S]*SET u\\.kind3EventId` },
  { id: 'processReconciliationQueue current targets', file: 'src/pipeline/reconcile/processReconciliationQueue.js', runs: ['reconcile'], pick: has(/RETURN target\.pubkey/), shellQuoting: true, failMatch: 'RETURN target\\.pubkey' },
  { id: 'processReconciliationQueue add', file: 'src/pipeline/reconcile/processReconciliationQueue.js', runs: ['reconcile'], pick: has(/UNWIND/), shellQuoting: true, failMatch: 'UNWIND' },
  { id: 'processReconciliationQueue remove', file: 'src/pipeline/reconcile/processReconciliationQueue.js', runs: ['reconcile'], pick: has(/DELETE r/), shellQuoting: true, failMatch: 'DELETE r\\s' },
  { id: 'processReconciliationQueue event id update', file: 'src/pipeline/reconcile/processReconciliationQueue.js', runs: ['reconcile'], pick: has(/SET u\.kind3EventId/), and: (t) => body(t).includes(PK_B), shellQuoting: true, failMatch: `${PK_B}[\\s\\S]*SET u\\.kind3EventId` },
  { id: 'logNeo4jMetrics executeCypher', file: 'src/neo4jDbHealth/logNeo4jMetrics.js', runs: ['metrics'], pick: all, failMatch: '' },
  { id: 'neo4jMaintenance executeCypher', file: 'src/neo4jDbHealth/neo4jMaintenance.js', runs: ['maintenance'], pick: all, failMatch: '' },
  { id: 'initializeScorecards own scores', file: 'src/algos/customers/personalizedGrapeRank/initializeScorecards.js', runs: ['scorecards'], pick: has(/NostrUserWotMetricsCard/), failMatch: 'NostrUserWotMetricsCard' },
  { id: 'initializeScorecards owner reachable', file: 'src/algos/customers/personalizedGrapeRank/initializeScorecards.js', runs: ['scorecards'], pick: has(/shortestPath/), failMatch: 'shortestPath' },
  { id: "initializeScorecards owner's scores", file: 'src/algos/customers/personalizedGrapeRank/initializeScorecards.js', runs: ['scorecards'], pick: has(/RETURN u\.pubkey AS pubkey/), failMatch: 'RETURN u\\.pubkey AS pubkey' },
  { id: 'updateNeo4jWithApoc file', file: 'src/algos/customers/personalizedGrapeRank/updateNeo4jWithApoc.js', runs: ['apoc'], pick: all, failMatch: '' },
  { id: 'deleteAllRelationships count', file: 'src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.js', runs: ['deleteAll'], pick: has(/count\(r\) as count/), failMatch: 'as count' },
  { id: 'deleteAllRelationships batch', file: 'src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.js', runs: ['deleteAll'], pick: has(/DELETE r RETURN/), failMatch: 'as deleted' },
  { id: 'deleteFollows count', file: 'src/manage/deleteRels/deleteFollows/deleteFollows.js', runs: ['deleteFollows'], pick: has(/count\(r\) as count/), failMatch: 'as count' },
  { id: 'deleteFollows batch', file: 'src/manage/deleteRels/deleteFollows/deleteFollows.js', runs: ['deleteFollows'], pick: has(/DELETE r RETURN/), failMatch: 'as deleted' },
];
const sitePicks = (site) => (t) => site.pick(t) && (!site.and || site.and(t));

/* ─────────────── scripts, in a child ─────────────── */

const SOURCE_CONF = (key, value) => ({ cypher: false, match: `echo \\$${key}\\b`, stdout: `${value}${NL}` });
const CONF_RULES = [
  SOURCE_CONF('NEO4J_URI', ADDRESS), SOURCE_CONF('NEO4J_USER', USER), SOURCE_CONF('NEO4J_PASSWORD', ENV_PASSWORD),
  SOURCE_CONF('BRAINSTORM_OWNER_PUBKEY', OWNER_PK),
];
const SCRIPTS = {
  reconcile: {
    rel: 'src/pipeline/reconcile/processReconciliationQueue.js', args: [],
    prepare(root) {
      const q = path.join(root, 'var/lib/brainstorm/pipeline/reconcile/queue');
      fs.mkdirSync(q, { recursive: true });
      fs.mkdirSync(path.join(root, 'var/lib/brainstorm/pipeline/reconcile/temp'), { recursive: true });
      fs.writeFileSync(path.join(q, `${PK_A}_3`), '');
      fs.writeFileSync(path.join(q, `${PK_B}_3`), '');
    },
    rules: [
      { cypher: false, match: `strfry scan.*${PK_A}`, stdout: `${JSON.stringify({ id: 'e1'.repeat(32), pubkey: PK_A, kind: 3, created_at: 1700000001, tags: [] })}${NL}` },
      { cypher: false, match: `strfry scan.*${PK_B}`, stdout: `${JSON.stringify({ id: 'e2'.repeat(32), pubkey: PK_B, kind: 3, created_at: 1700000002, tags: [['p', 'f1'.repeat(32)], ['p', 'f2'.repeat(32)]] })}${NL}` },
      { cypher: true, match: 'RETURN target\\.pubkey', stdout: `targetPubkey${NL}"${'f3'.repeat(32)}"${NL}"${'f1'.repeat(32)}"${NL}` },
      { cypher: true, match: '', stdout: '' },
    ],
  },
  metrics: { rel: 'src/neo4jDbHealth/logNeo4jMetrics.js', args: [], rules: [{ cypher: true, match: '', stdout: `heapUsed | heapMax${NL}1 | 2${NL}` }] },
  maintenance: { rel: 'src/neo4jDbHealth/neo4jMaintenance.js', args: ['all'], rules: [{ cypher: true, match: '', stdout: `name | type${NL}"i" | "RANGE"${NL}` }] },
  scorecards: {
    rel: 'src/algos/customers/personalizedGrapeRank/initializeScorecards.js', args: [CUSTOMER_PK, '7', 'csi-customer', 'warmStart'],
    prepare(root) {
      const t = path.join(root, 'var/lib/brainstorm/algos/personalizedGrapeRank/tmp');
      fs.mkdirSync(path.join(t, 'csi-customer'), { recursive: true });
      fs.writeFileSync(path.join(t, 'ratees.csv'), `ratee_pubkey${NL}"${'e5'.repeat(32)}"${NL}`);
    },
    rules: [
      ...CONF_RULES,
      { cypher: true, match: 'NostrUserWotMetricsCard', stdout: `pubkey, influence, average, confidence, input${NL}` },
      { cypher: true, match: 'shortestPath', stdout: `hops${NL}2${NL}` },
      { cypher: true, match: 'RETURN u\\.pubkey AS pubkey', stdout: `pubkey, influence, average, confidence, input${NL}"${'e5'.repeat(32)}", 0.5, 0.4, 0.3, 2${NL}` },
    ],
  },
  apoc: {
    rel: 'src/algos/customers/personalizedGrapeRank/updateNeo4jWithApoc.js', args: [CUSTOMER_PK, '7', 'csi-customer'],
    prepare(root) {
      fs.mkdirSync(path.join(root, 'var/log/brainstorm/customers/csi-customer'), { recursive: true });
      fs.mkdirSync(path.join(root, 'var/lib/neo4j/import'), { recursive: true });
      const t = path.join(root, 'var/lib/brainstorm/algos/personalizedGrapeRank/tmp/csi-customer');
      fs.mkdirSync(t, { recursive: true });
      fs.writeFileSync(path.join(t, 'scorecards.json'), JSON.stringify({ [CUSTOMER_PK]: [1, 1, 1, 9999] }));
    },
    rules: [...CONF_RULES, { cypher: true, match: '', stdout: `batches | total${NL}1 | 1${NL}` }],
  },
  deleteAll: {
    rel: 'src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.js', args: [],
    // A batch deletes nothing, so the loop stops after one batch even when the count fails (it loops until then).
    rules: [{ cypher: true, match: 'as count', stdout: `count${NL}5${NL}` }, { cypher: true, match: 'as deleted', stdout: `deleted${NL}0${NL}` }],
  },
  deleteFollows: {
    rel: 'src/manage/deleteRels/deleteFollows/deleteFollows.js', args: [],
    // A batch deletes nothing, so the loop stops after one batch even when the count fails (it loops until then).
    rules: [{ cypher: true, match: 'as count', stdout: `count${NL}5${NL}` }, { cypher: true, match: 'as deleted', stdout: `deleted${NL}0${NL}` }],
  },
};

let scriptRuns = 0;
/** Run a script in a child with the stand-in; { calls, output, files } where files is every file it left, as text. */
function runScript(name, extraRules = [], extraEnv = {}) {
  const s = SCRIPTS[name];
  const dir = path.join(TMP, `script-${++scriptRuns}`);
  const root = path.join(dir, 'root');
  fs.mkdirSync(root, { recursive: true });
  if (s.prepare) s.prepare(root);
  const scenario = path.join(dir, 'scenario.json');
  const recordFile = path.join(dir, 'calls.json');
  fs.writeFileSync(scenario, JSON.stringify({ rules: [...extraRules, ...s.rules], record: recordFile, fakeRoot: root, now: NOW }));
  const env = { ...process.env, CSI_SCENARIO: scenario, NEO4J_URI: ADDRESS, NEO4J_USER: USER, NEO4J_PASSWORD: ENV_PASSWORD, BRAINSTORM_LOG_DIR: path.join(root, 'log'), BRAINSTORM_CONF_PATH: path.join(root, 'etc/brainstorm.conf'), ...extraEnv };
  const r = spawnSync(process.execPath, ['-r', STANDIN_FILE, path.join(ROOT, s.rel), ...s.args], { cwd: root, env, encoding: 'utf8', timeout: 30000 });
  const calls = fs.existsSync(recordFile) ? JSON.parse(fs.readFileSync(recordFile, 'utf8')) : [];
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push({ path: path.relative(root, p), text: fs.readFileSync(p, 'utf8') }); } };
  walk(root);
  return { calls, output: `${r.stdout || ''}${r.stderr || ''}`, status: r.status, files };
}

/* ─────────────── collecting what each site delivers, and each handler's answer ─────────────── */

/** Run one scenario in success mode; { texts: [...], calls: [...], response }, a text for each cypher-shell call. */
async function runScenario(name, scriptEnv) {
  if (SCRIPTS[name]) {
    const calls = runScript(name, [], scriptEnv).calls.filter((c) => c.cypher);
    return { texts: calls.map(textsOf), calls };
  }
  standIn.setRules(handlerRules(null));
  standIn.takeCalls();
  const { result } = await captured(() => HANDLERS[name]());
  const calls = standIn.takeCalls().filter((c) => c.cypher);
  return { texts: calls.map(textsOf), calls, response: result };
}

/** Each run site's recorded cypher-shell calls, for one run of every scenario. */
async function callsBySite(scriptEnv) {
  const byRun = {};
  for (const site of SITES) for (const r of site.runs || []) if (!byRun[r]) byRun[r] = await runScenario(r, scriptEnv);
  const out = {};
  for (const site of SITES) {
    if (!site.runs) continue;
    out[site.id] = site.runs.flatMap((r) => byRun[r].calls.filter((c, i) => sitePicks(site)(byRun[r].texts[i])));
  }
  return out;
}

const canonText = (t) => JSON.stringify({ query: t.query, input: t.input, file: t.file, format: t.format, params: t.params });

/** Every site's delivered texts and every handler's answer, from the code as it is. */
async function collect() {
  const byRun = {};
  for (const site of SITES) for (const r of site.runs || []) if (!byRun[r]) byRun[r] = await runScenario(r);
  const sites = {};
  for (const site of SITES) {
    if (!site.runs) continue;
    sites[site.id] = site.runs.flatMap((r) => byRun[r].texts.filter(sitePicks(site))).map(canonText).sort();
  }
  const responses = {};
  for (const name of Object.keys(HANDLERS)) responses[name] = byRun[name] ? byRun[name].response : (await runScenario(name)).response;
  return { sites, responses };
}

/* ─────────────── setup ─────────────── */

const SAVED_ENV = {};
const ENV_KEYS = ['BRAINSTORM_CONF_PATH', 'BRAINSTORM_LOG_DIR', 'NEO4J_USER', 'NEO4J_PASSWORD', 'NEO4J_URI', 'NEO4J_USERNAME', 'NEO4J_ADDRESS'];
const savedNow = Date.now;

function setUp() {
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'one-helper-story-13-'));
  for (const k of ENV_KEYS) { SAVED_ENV[k] = process.env[k]; delete process.env[k]; }
  const conf = path.join(TMP, 'brainstorm.conf');
  fs.writeFileSync(conf, `export NEO4J_URI="bolt://localhost:7687"${NL}export NEO4J_USER="${USER}"${NL}export NEO4J_PASSWORD="${PASSWORD}"${NL}`);
  process.env.BRAINSTORM_CONF_PATH = conf;
  process.env.BRAINSTORM_LOG_DIR = path.join(TMP, 'no-logs-here');
  FAKEBIN = path.join(TMP, 'bin');
  fs.mkdirSync(FAKEBIN);
  const recorder = path.join(TMP, 'fake-cypher-shell.js');
  fs.writeFileSync(recorder, "const fs = require('fs'); let s = ''; try { s = fs.readFileSync(0, 'utf8'); } catch (e) {} fs.writeFileSync(process.env.CSI_ARGV_OUT, JSON.stringify({ argv: process.argv.slice(2), stdin: s }));\n");
  fs.writeFileSync(path.join(FAKEBIN, 'cypher-shell'), `#!/bin/sh\nexec "${process.execPath}" "${recorder}" "$@"\n`, { mode: 0o755 });
  Date.now = () => NOW;
  standIn = require(STANDIN_FILE).install(handlerRules(null));
  // event-update asks the graph whether it holds the letter already; neither module is under test here.
  const stub = (rel, exports) => { const id = require.resolve(path.join(ROOT, rel)); require.cache[id] = { id, filename: id, loaded: true, exports }; };
  stub('src/operations/catalog/export/_own.js', { holdsLetterOrNewer: async () => false, TURNED_AWAY: 'turned away' });
  stub('src/operations/graph.js', { read: async () => [], write: async () => [] });
}

function tearDown() {
  if (standIn) standIn.uninstall();
  Date.now = savedNow;
  for (const k of ENV_KEYS) { if (SAVED_ENV[k] === undefined) delete process.env[k]; else process.env[k] = SAVED_ENV[k]; }
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ }
}

/* ─────────────── AC-1, AC-2, AC-3: the helper ─────────────── */

const FORMS = [
  ['the promise form', (o) => helper().runCypherShell(o)],
  ['the sync form', (o) => helper().runCypherShellSync(o)],
];

async function helperCall(form, options, rules) {
  standIn.setRules(rules || [{ cypher: true, match: '', stdout: `x${NL}1${NL}` }]);
  standIn.takeCalls();
  let error = null;
  let result;
  const { output } = await captured(async () => { try { result = await form(options); } catch (e) { error = e; } });
  return { calls: standIn.takeCalls(), error, result, output };
}

test("AC-1 the helper's argument list holds no password, user or address, and no -u, -p or -a", async () => {
  for (const [form, fn] of FORMS) {
    const { calls, error } = await helperCall(fn, { label: 'csi test', query: 'RETURN 1 AS x', format: 'plain', connection: { user: USER, password: PASSWORD, address: ADDRESS } });
    assert(!error, `${form}: threw ${error && error.message}`);
    assert(calls.length === 1, `${form}: expected one call, got ${calls.length}`);
    const c = calls[0];
    assert(c.file === 'cypher-shell', `${form}: the program is ${show(c.file || c.command)}, not cypher-shell`);
    const args = c.args || [];
    for (const bad of ['-u', '-p', '-a', '--username', '--password', '--address']) assert(!args.includes(bad), `${form}: the arguments hold ${bad}: ${show(args)}`);
    const joined = args.join(' ');
    assert(!joined.includes(CORE) && !joined.includes(USER) && !joined.includes(ADDRESS), `${form}: the arguments hold the password, user or address: ${show(args)}`);
    assert(args.includes('RETURN 1 AS x') && args.includes('--format') && args.includes('plain'), `${form}: the query and --format plain are missing: ${show(args)}`);
  }
});

test("AC-1 the password is in the child's environment and nowhere else in the call", async () => {
  for (const [form, fn] of FORMS) {
    const { calls } = await helperCall(fn, { label: 'csi test', query: 'RETURN 1', connection: { user: USER, password: PASSWORD, address: ADDRESS } });
    const c = calls[0];
    const env = c.options.env || {};
    assert(env.NEO4J_PASSWORD === PASSWORD && env.NEO4J_USERNAME === USER && env.NEO4J_ADDRESS === ADDRESS, `${form}: the environment doesn't carry the user, password and address`);
    const rest = JSON.stringify({ ...c, options: { ...c.options, env: undefined } });
    assert(!rest.includes(CORE), `${form}: the password is in the call outside its environment`);
    // Without a connection, the conf's NEO4J_USER and NEO4J_PASSWORD are used, the same way.
    const d = (await helperCall(fn, { label: 'csi test', query: 'RETURN 1' })).calls[0];
    assert(d.options.env && d.options.env.NEO4J_PASSWORD === PASSWORD && d.options.env.NEO4J_USERNAME === USER, `${form}: without a connection, the conf's user and password are not in the environment`);
    assert(!JSON.stringify(d.args).includes(CORE), `${form}: without a connection, the arguments hold the password`);
  }
});

const INHERITED_URI = 'neo4j://csi-inherited-uri:7687';
const INHERITED_ADDRESS = 'neo4j://csi-inherited-address:7687';

/** Run fn with these process.env values set (undefined deletes one), then put the old ones back. */
async function withEnv(values, fn) {
  const saved = {};
  for (const [k, v] of Object.entries(values)) { saved[k] = process.env[k]; if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}

test("AC-1 an address given replaces the inherited NEO4J_URI and NEO4J_ADDRESS; with none given, the inherited ones are kept", async () => {
  const cases = [
    { inherited: { NEO4J_URI: INHERITED_URI }, address: ADDRESS, want: { NEO4J_ADDRESS: ADDRESS, NEO4J_URI: undefined } },
    { inherited: { NEO4J_ADDRESS: INHERITED_ADDRESS }, address: ADDRESS, want: { NEO4J_ADDRESS: ADDRESS, NEO4J_URI: undefined } },
    { inherited: { NEO4J_URI: INHERITED_URI }, address: undefined, want: { NEO4J_ADDRESS: undefined, NEO4J_URI: INHERITED_URI } },
    { inherited: { NEO4J_ADDRESS: INHERITED_ADDRESS }, address: undefined, want: { NEO4J_ADDRESS: INHERITED_ADDRESS, NEO4J_URI: undefined } },
  ];
  for (const [form, fn] of FORMS) {
    for (const c of cases) {
      const { calls, error } = await withEnv(c.inherited, () => helperCall(fn, { label: 'csi test', query: 'RETURN 1', connection: { user: USER, password: PASSWORD, address: c.address } }));
      const env = (calls[0] && calls[0].options.env) || {};
      const got = { NEO4J_ADDRESS: env.NEO4J_ADDRESS, NEO4J_URI: env.NEO4J_URI };
      assert(show(got) === show(c.want), `${form}, inherited ${show(c.inherited)}, address ${show(c.address)}: the child has ${show(got)}, expected ${show(c.want)}`);
      assert(!error, `${form}, inherited ${show(c.inherited)}, address ${show(c.address)}: ${error && error.message}`);
    }
  }
});

test("AC-1 the helper writes nothing into the parent's process.env, and the child inherits the parent's environment", async () => {
  await withEnv({ CSI_INHERITED: 'kept' }, async () => {
    for (const [form, fn] of FORMS) {
      const before = JSON.stringify(process.env);
      const { calls } = await helperCall(fn, { label: 'csi test', query: 'RETURN 1', connection: { user: USER, password: PASSWORD, address: ADDRESS } });
      assert(JSON.stringify(process.env) === before, `${form}: process.env changed during the call`);
      for (const k of ['NEO4J_PASSWORD', 'NEO4J_USERNAME', 'NEO4J_ADDRESS']) assert(process.env[k] === undefined, `${form}: the parent's process.env has ${k} after the call`);
      const env = calls[0].options.env || {};
      assert(env.CSI_INHERITED === 'kept' && env.PATH === process.env.PATH, `${form}: the child's environment does not carry the parent's (PATH, CSI_INHERITED)`);
    }
  });
});

test('AC-2 the helper never sets shell, in the promise form or the sync form', async () => {
  for (const [form, fn] of FORMS) {
    const { calls } = await helperCall(fn, { label: 'csi test', input: 'RETURN 1;\n' });
    assert(calls.length === 1 && calls[0].file === 'cypher-shell', `${form}: no execFile call`);
    assert(calls[0].options.shell === undefined || calls[0].options.shell === false, `${form}: shell is ${show(calls[0].options.shell)}`);
    assert(calls[0].input === 'RETURN 1;\n', `${form}: stdin is ${show(calls[0].input)}`);
  }
});

test('AC-2 statements for executeCypher arrive on stdin, one per line, each ending in a semicolon', async () => {
  standIn.setRules([{ cypher: true, match: '', stdout: 'done\n' }]);
  standIn.takeCalls();
  const { result } = await captured(() => mod(EVENT_SYNC).executeCypher(['MATCH (n) RETURN n', '  RETURN 1;;  ', 'RETURN 2']));
  const calls = standIn.takeCalls().filter((c) => c.cypher);
  assert(result === 'done\n', `executeCypher resolved ${show(result)}`);
  assert(calls.length === 1 && calls[0].file === 'cypher-shell', `executeCypher made ${show(calls.map((c) => c.fn))}`);
  assert(calls[0].input === 'MATCH (n) RETURN n;\nRETURN 1;\nRETURN 2;\n', `stdin was ${show(calls[0].input)}`);
});

test("AC-2 the event read sends its query to stdin on one line, with esc()'s backslashes as written", async () => {
  standIn.setRules(handlerRules(null));
  standIn.takeCalls();
  await captured(() => callHandler(mod(EVENT_SYNC).handleEventCheck, { query: { uuid: 'csi\nline\\two' } }));
  const calls = standIn.takeCalls().filter((c) => c.cypher);
  assert(calls.length === 1, `event-check made ${calls.length} cypher-shell calls`);
  const input = calls[0].input;
  assert(input.endsWith('\n') && input.indexOf('\n') === input.length - 1, `stdin is not one line: ${show(input)}`);
  assert(input.includes("{uuid: 'csi line\\\\two'}"), `the uuid did not arrive flattened and with its backslash doubled once: ${show(input)}`);
});

for (const f of FAILURES) {
  test(`AC-3 ${f.name} gives "${f.reason}", in both forms, and the error carries nothing of the command`, async () => {
    for (const [form, fn] of FORMS) {
      const { error } = await helperCall(fn, { label: 'csi test', query: 'RETURN 1', timeout: 5000, connection: { user: USER, password: PASSWORD } },
        [{ cypher: true, match: '', fail: f.fail, stderr: f.stderr }]);
      assert(error, `${form}: no error`);
      assert(error instanceof helper().CypherShellError, `${form}: not a CypherShellError (${error.constructor && error.constructor.name})`);
      const m = MESSAGE.exec(error.message);
      assert(m && m[1] === 'csi test' && m[2] === f.reason, `${form}: message ${show(error.message)}, expected reason ${show(f.reason)}`);
      for (const k of ['cmd', 'spawnargs', 'stderr', 'stdout', 'cause', 'output', 'path']) assert(!(k in error), `${form}: the error has ${k}`);
      for (const k of Object.keys(error)) assert(['label', 'reason', 'exitCode', 'signal'].includes(k), `${form}: the error has its own ${k}`);
      const seen = traces(`${error.stack}\n${util.inspect(error)}\n${JSON.stringify(error)}`);
      assert(seen.length === 0, `${form}: the error holds ${seen.join(', ')}`);
    }
  });
}

test('AC-3 a label that is not a fixed lower-case string is refused before anything runs', async () => {
  for (const [form, fn] of FORMS) {
    helper();
    for (const label of [`count ${'<script>'}`, 'Count Hops', `a${'b'.repeat(61)}`, '', 'count\nhops']) {
      const { calls, error } = await helperCall(fn, { label, query: 'RETURN 1' });
      assert(error instanceof TypeError && calls.length === 0, `${form}: the label ${show(label)} ran (${error ? error.message : 'no error'})`);
    }
    const { error } = await helperCall(fn, { label: `a${'b'.repeat(60)}`, query: 'RETURN 1' });
    assert(!error, `${form}: a 61-character label was refused (${error && error.message})`);
  }
});

/* ─────────────── AC-2: each site delivers the same text ─────────────── */

let BEFORE = null;
let NOW_COLLECTED = null;
function before() {
  if (!BEFORE) BEFORE = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  return BEFORE;
}
async function nowCollected() {
  if (!NOW_COLLECTED) NOW_COLLECTED = await collect();
  return NOW_COLLECTED;
}

/** The old code's quoting applied to a text: `cypher-shell "<query>" --format f --param n='v'`, through /bin/sh. */
function oldQuoting(canon) {
  const t = JSON.parse(canon);
  let cmd = 'cypher-shell';
  if (t.query !== null) cmd += ` "${t.query}"`;
  if (t.format) cmd += ` --format ${t.format}`;
  for (const p of t.params) { const i = p.indexOf('='); cmd += ` --param ${p.slice(0, i)}='${p.slice(i + 1)}'`; }
  if (t.file) cmd += ` --file "${t.file}"`;
  return canonText(throughShell(cmd, t.input));
}

for (const site of SITES) {
  test(`AC-2 ${site.id} (${path.basename(site.file)}) reaches cypher-shell as the text it received before`, async () => {
    if (site.source) {
      // createReconciliationQueue.js does not parse (on staging as here), so it cannot run: its calls are checked in
      // its source (story, "where the code differs").
      const src = fs.readFileSync(path.join(ROOT, site.file), 'utf8');
      assert(site.source.test(src), `${site.file}: no helper call matching ${site.source}`);
      return;
    }
    const was = before().sites[site.id];
    assert(Array.isArray(was) && was.length > 0, `the fixture has no texts for ${site.id}`);
    const now = (await nowCollected()).sites[site.id];
    assert(now && now.length === was.length, `${site.id}: ${now ? now.length : 0} calls now, ${was.length} before`);
    if (site.shellQuoting) {
      // Before, the shell removed this query's double quotes (or expanded its $parameter) on the way: the old quoting
      // applied to today's text gives exactly what cypher-shell received before (story, "where the code differs").
      const viaOld = now.map(oldQuoting).sort();
      assert(show(viaOld) === show(was), `${site.id}: today's text, quoted as the old code quoted it, is not what cypher-shell received before\n        now: ${show(now)}\n        before: ${show(was)}`);
      return;
    }
    assert(show(now) === show(was), `${site.id}: the text differs\n        now: ${show(now)}\n        before: ${show(was)}`);
  });
}

/* ─────────────── each site's timeout, buffer limit and environment ─────────────── */

const MB = 1024 * 1024;
// The timeout and maxBuffer each site gave exec or execSync before the change (none where a site gave none). Read from
// the code before the change; the helper passes them to execFile as given.
const SITE_LIMITS = {
  'eventSync runCypher': { timeout: 15000 },
  'eventSync executeCypher': { timeout: 30000 },
  'initializeScorecards owner reachable': { timeout: 30000, maxBuffer: 1 * MB },
  'initializeScorecards own scores': { timeout: 300000, maxBuffer: 500 * MB },
  "initializeScorecards owner's scores": { timeout: 300000, maxBuffer: 500 * MB },
  'updateNeo4jWithApoc file': { maxBuffer: 10 * MB },
};

test("each site keeps the timeout and buffer limit it had before the change", async () => {
  const bySite = await callsBySite();
  const problems = [];
  for (const site of SITES) {
    if (!site.runs) continue;
    const want = SITE_LIMITS[site.id] || {};
    const calls = bySite[site.id];
    if (!calls.length) { problems.push(`${site.id}: no call recorded`); continue; }
    for (const c of calls) {
      const got = { timeout: c.options.timeout, maxBuffer: c.options.maxBuffer };
      if (got.timeout !== want.timeout || got.maxBuffer !== want.maxBuffer) problems.push(`${site.id}: ${show(got)}, expected ${show(want)}`);
    }
  }
  assert(problems.length === 0, `\n        - ${problems.join('\n        - ')}`);
});

test("AC-1 each site gives cypher-shell the user and password in its environment; a script gives its address and drops the inherited NEO4J_URI; a handler keeps the inherited one", async () => {
  const handlerScripts = new Set(Object.keys(SCRIPTS));
  // The scripts read their address from NEO4J_URI, as the conf exports it; a stale NEO4J_ADDRESS is inherited too.
  const bySite = await withEnv({ NEO4J_URI: INHERITED_URI }, () => callsBySite({ NEO4J_ADDRESS: INHERITED_ADDRESS }));
  const problems = [];
  for (const site of SITES) {
    if (!site.runs) continue;
    const script = handlerScripts.has(site.runs[0]);
    for (const c of bySite[site.id]) {
      const env = c.options.env || {};
      const want = script
        ? { NEO4J_USERNAME: USER, NEO4J_PASSWORD: ENV_PASSWORD, NEO4J_ADDRESS: ADDRESS, NEO4J_URI: undefined }
        : { NEO4J_USERNAME: USER, NEO4J_PASSWORD: PASSWORD, NEO4J_ADDRESS: undefined, NEO4J_URI: INHERITED_URI };
      for (const [k, v] of Object.entries(want)) if (env[k] !== v) problems.push(`${site.id}: ${k} is ${env[k] === undefined ? 'unset' : (k === 'NEO4J_PASSWORD' ? 'not the password' : show(env[k]))}, expected ${v === undefined ? 'unset' : (k === 'NEO4J_PASSWORD' ? 'the password' : show(v))}`);
      if (!env.PATH) problems.push(`${site.id}: the child's environment has no PATH`);
    }
    if (!bySite[site.id].length) problems.push(`${site.id}: no call recorded`);
  }
  assert(problems.length === 0, `\n        - ${problems.join('\n        - ')}`);
});

/* ─────────────── the helper against a real program ─────────────── */

// A program named cypher-shell, first on PATH, run through the real child_process by a child Node process that
// requires the real helper. It refuses to start with both NEO4J_ADDRESS and NEO4J_URI set, as cypher-shell 5 does.
// A query holding csi-fail writes the marker and the password to stderr and stdout and exits 3; csi-sleep runs for 5 s;
// csi-big writes 300 kB.
const REAL_PROGRAM = (marker) => `const fs = require('fs');
let stdin = ''; try { stdin = fs.readFileSync(0, 'utf8'); } catch (e) {}
const args = process.argv.slice(2);
const env = process.env;
fs.appendFileSync(env.CSI_REAL_OUT, JSON.stringify({ args, stdin, env: { NEO4J_USERNAME: env.NEO4J_USERNAME, NEO4J_PASSWORD: env.NEO4J_PASSWORD, NEO4J_ADDRESS: env.NEO4J_ADDRESS, NEO4J_URI: env.NEO4J_URI, PATH: !!env.PATH } }) + '\\n');
const text = args.join(' ') + stdin;
if (env.NEO4J_ADDRESS !== undefined && env.NEO4J_URI !== undefined) {
  process.stderr.write('Specify one or none of environment variables NEO4J_ADDRESS and NEO4J_URI\\n');
  process.exit(1);
} else if (text.includes('csi-fail')) {
  process.stderr.write('${marker} ' + env.NEO4J_PASSWORD + ' ' + text + '\\n');
  process.stdout.write('${marker}\\n');
  process.exit(3);
} else if (text.includes('csi-sleep')) {
  setTimeout(() => {}, 5000);
} else if (text.includes('csi-big')) {
  process.stdout.write('x'.repeat(300000));
} else {
  process.stdout.write('x\\n1\\n');
}
`;

// Runs in a child Node process: argv[2] is the helper, argv[3] the record file, argv[4] the cases as JSON.
const REAL_DRIVER = `const fs = require('fs');
const H = require(process.argv[2]);
const out = process.argv[3];
const cases = JSON.parse(process.argv[4]);
(async () => {
  const results = [];
  for (const c of cases) {
    const saved = {};
    for (const [k, v] of Object.entries(c.env || {})) { saved[k] = process.env[k]; if (v === null) delete process.env[k]; else process.env[k] = v; }
    fs.writeFileSync(out, '');
    let result; let error = null;
    try { result = c.form === 'sync' ? H.runCypherShellSync(c.options) : await H.runCypherShell(c.options); }
    catch (e) { error = { message: e.message, isCypherShellError: e instanceof H.CypherShellError, own: Object.keys(e), stack: String(e.stack) }; }
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    const records = fs.readFileSync(out, 'utf8').split('\\n').filter(Boolean).map((l) => JSON.parse(l));
    let outFile = null;
    if (c.options.outFile) outFile = fs.readFileSync(c.options.outFile, 'utf8');
    results.push({ name: c.name, form: c.form, result, error, records, outFile });
  }
  process.stdout.write(JSON.stringify(results));
})();
`;

let REAL = null;
/** Run the real-process cases once; { results, stdout, stderr }. */
function realRuns() {
  if (REAL) return REAL;
  const bin = path.join(TMP, 'real-bin');
  const empty = path.join(TMP, 'real-empty');
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(empty, { recursive: true });
  const program = path.join(TMP, 'real-cypher-shell.js');
  fs.writeFileSync(program, REAL_PROGRAM(STDERR_MARK));
  fs.writeFileSync(path.join(bin, 'cypher-shell'), `#!/bin/sh\nexec "${process.execPath}" "${program}" "$@"\n`, { mode: 0o755 });
  const driver = path.join(TMP, 'real-driver.js');
  fs.writeFileSync(driver, REAL_DRIVER);
  const record = path.join(TMP, 'real-record.jsonl');
  const conn = { user: USER, password: PASSWORD, address: ADDRESS };
  const cases = [];
  for (const form of ['async', 'sync']) {
    cases.push({ name: 'success', form, options: { label: 'csi real', query: 'RETURN 1', format: 'plain', connection: conn } });
    cases.push({ name: 'address given, NEO4J_URI and a stale NEO4J_ADDRESS inherited', form, env: { NEO4J_URI: INHERITED_URI, NEO4J_ADDRESS: INHERITED_ADDRESS }, options: { label: 'csi real', query: 'RETURN 1', connection: conn } });
    cases.push({ name: 'no address given, NEO4J_URI inherited', form, env: { NEO4J_URI: INHERITED_URI }, options: { label: 'csi real', query: 'RETURN 1', connection: { user: USER, password: PASSWORD } } });
    cases.push({ name: 'exit 3 with the marker and the password on stderr and stdout', form, options: { label: 'csi real', query: 'RETURN csi-fail', connection: conn } });
    cases.push({ name: 'program missing', form, env: { PATH: empty }, options: { label: 'csi real', query: 'RETURN 1', connection: conn } });
    cases.push({ name: 'timeout', form, options: { label: 'csi real', query: 'RETURN csi-sleep', timeout: 300, connection: conn } });
    cases.push({ name: 'output over maxBuffer', form, options: { label: 'csi real', query: 'RETURN csi-big', maxBuffer: 1000, connection: conn } });
    cases.push({ name: 'statements on stdin', form, options: { label: 'csi real', input: 'RETURN 1;\nRETURN 2;\n', connection: conn } });
  }
  cases.push({ name: 'outFile', form: 'sync', options: { label: 'csi real', query: 'RETURN 1', format: 'plain', outFile: path.join(TMP, 'real-out.txt'), connection: conn } });
  cases.push({ name: 'outFile, exit 3', form: 'sync', options: { label: 'csi real', query: 'RETURN csi-fail', outFile: path.join(TMP, 'real-out-fail.txt'), connection: conn } });
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, CSI_REAL_OUT: record };
  for (const k of ['NEO4J_URI', 'NEO4J_ADDRESS', 'NEO4J_USERNAME', 'NEO4J_PASSWORD']) delete env[k];
  delete env.CSI_SCENARIO;
  const r = spawnSync(process.execPath, [driver, HELPER, record, JSON.stringify(cases)], { env, encoding: 'utf8', timeout: 60000 });
  let results = null;
  try { results = JSON.parse(r.stdout); } catch (e) { /* reported below */ }
  REAL = { results, stdout: r.stdout || '', stderr: r.stderr || '', status: r.status };
  return REAL;
}

function realCase(name, form) {
  const { results, stderr, status } = realRuns();
  assert(Array.isArray(results), `the real-process driver gave no results (exit ${status}): ${stderr.slice(0, 400)}`);
  const c = results.find((x) => x.name === name && x.form === form);
  assert(c, `no real-process result for ${name} (${form})`);
  return c;
}

const REAL_FORMS = ['async', 'sync'];

test('the helper against a real program: success, with the credentials in the environment and the query as an argument', () => {
  for (const form of REAL_FORMS) {
    const c = realCase('success', form);
    assert(!c.error && c.result === 'x\n1\n', `${form}: ${show(c.error || c.result)}`);
    const rec = c.records[0];
    assert(show(rec.args) === show(['--format', 'plain', 'RETURN 1']), `${form}: arguments ${show(rec.args)}`);
    assert(rec.env.NEO4J_USERNAME === USER && rec.env.NEO4J_PASSWORD === PASSWORD && rec.env.NEO4J_ADDRESS === ADDRESS && rec.env.PATH, `${form}: the environment lacks the user, password, address or PATH`);
  }
});

test('the helper against a real program: an address given starts cypher-shell even with NEO4J_URI and a stale NEO4J_ADDRESS inherited', () => {
  for (const form of REAL_FORMS) {
    const c = realCase('address given, NEO4J_URI and a stale NEO4J_ADDRESS inherited', form);
    assert(!c.error && c.result === 'x\n1\n', `${form}: ${show(c.error ? c.error.message : c.result)}`);
    const env = c.records[0].env;
    assert(env.NEO4J_ADDRESS === ADDRESS && env.NEO4J_URI === undefined, `${form}: the child had NEO4J_ADDRESS ${show(env.NEO4J_ADDRESS)} and NEO4J_URI ${show(env.NEO4J_URI)}`);
  }
});

test('the helper against a real program: with no address given, the inherited NEO4J_URI reaches cypher-shell as it is', () => {
  for (const form of REAL_FORMS) {
    const c = realCase('no address given, NEO4J_URI inherited', form);
    assert(!c.error && c.result === 'x\n1\n', `${form}: ${show(c.error ? c.error.message : c.result)}`);
    const env = c.records[0].env;
    assert(env.NEO4J_URI === INHERITED_URI && env.NEO4J_ADDRESS === undefined, `${form}: the child had NEO4J_ADDRESS ${show(env.NEO4J_ADDRESS)} and NEO4J_URI ${show(env.NEO4J_URI)}`);
  }
});

test("the helper against a real program: a failure is the fixed message, and the child's stderr reaches neither the error nor the parent's stderr", () => {
  const want = {
    'exit 3 with the marker and the password on stderr and stdout': 'exit 3',
    'program missing': 'not installed',
    timeout: 'timed out',
    'output over maxBuffer': 'output too large',
  };
  for (const form of REAL_FORMS) {
    for (const [name, reason] of Object.entries(want)) {
      const c = realCase(name, form);
      assert(c.error && c.error.isCypherShellError, `${form}, ${name}: ${show(c.error || c.result)}`);
      assert(c.error.message === `cypher-shell failed (csi real): ${reason}`, `${form}, ${name}: ${show(c.error.message)}`);
      const seen = traces(`${c.error.message}\n${c.error.stack}\n${c.error.own.join(' ')}`);
      assert(seen.length === 0, `${form}, ${name}: the error holds ${seen.join(', ')}`);
    }
  }
  const c = realCase('outFile, exit 3', 'sync');
  assert(c.error && c.error.message === 'cypher-shell failed (csi real): exit 3', `outFile, exit 3: ${show(c.error || c.result)}`);
  const { stderr } = realRuns();
  const seen = traces(stderr);
  assert(seen.length === 0, `the parent's stderr holds ${seen.join(', ')}`);
});

test('the helper against a real program: statements reach stdin whole, and outFile receives stdout', () => {
  for (const form of REAL_FORMS) {
    const c = realCase('statements on stdin', form);
    assert(!c.error && c.records[0].stdin === 'RETURN 1;\nRETURN 2;\n' && show(c.records[0].args) === '[]', `${form}: ${show(c.error || c.records[0])}`);
  }
  const c = realCase('outFile', 'sync');
  assert(!c.error && c.result === '' && c.outFile === 'x\n1\n', `outFile: result ${show(c.result)}, file ${show(c.outFile)}, error ${show(c.error)}`);
});

/* ─────────────── AC-4 and AC-5: routes ─────────────── */

for (const r of ROUTES) {
  test(`AC-4 ${r.route}: a failure answers the fixed message and holds none of the connection settings`, async () => {
    const baseline = before().responses[r.run];
    const problems = [];
    for (const f of FAILURES) {
      standIn.setRules(handlerRules(f, r.only));
      standIn.takeCalls();
      const { result, output } = await captured(() => HANDLERS[r.run]());
      const ran = standIn.takeCalls().filter((c) => c.cypher);
      if (ran.length === 0) { problems.push(`${f.name}: cypher-shell was never called`); continue; }
      if (!result || result.timedOut || result.threw) { problems.push(`${f.name}: no answer (${show(result)})`); continue; }
      if (result.status !== r.status) problems.push(`${f.name}: status ${result.status}, expected ${r.status}`);
      if (r.sameShape) {
        if (show(shapeOf(result.body)) !== show(shapeOf(baseline.body))) problems.push(`${f.name}: body shape ${show(shapeOf(result.body))}, today ${show(shapeOf(baseline.body))}`);
        else if (show(result.body) !== show(r.failed(baseline.body))) problems.push(`${f.name}: body ${show(result.body)}, expected ${show(r.failed(baseline.body))}`);
      } else {
        if (show(Object.keys(result.body || {}).sort()) !== show(r.keys)) problems.push(`${f.name}: body keys ${show(Object.keys(result.body || {}).sort())}, expected ${show(r.keys)}`);
        const e = result.body && result.body.error;
        const ok = r.error instanceof RegExp ? r.error.test(e) : e === r.error;
        if (!ok) problems.push(`${f.name}: error ${show(e)}, expected ${show(String(r.error))}`);
        if (result.body && result.body.success !== false) problems.push(`${f.name}: success is ${show(result.body.success)}`);
      }
      const inBody = traces(JSON.stringify(result.body));
      if (inBody.length) problems.push(`${f.name}: the body holds ${inBody.join(', ')}`);
      const inLog = traces(output);
      if (inLog.length) problems.push(`${f.name}: the console holds ${inLog.join(', ')}`);
    }
    assert(problems.length === 0, `\n        - ${problems.join('\n        - ')}`);
  });
}

/* ─────────────── AC-5: scripts ─────────────── */

const SCRIPT_FAILURES = FAILURES.filter((f) => ['program missing', 'non-zero exit with stderr', 'timeout'].includes(f.name));
const SCRIPT_FILES = [...new Set(SITES.filter((s) => s.runs && SCRIPTS[s.runs[0]]).map((s) => s.file))];

for (const file of SCRIPT_FILES) {
  test(`AC-5 ${path.basename(file)}: a failed cypher-shell call logs the fixed message and none of the connection settings`, async () => {
    const sites = SITES.filter((s) => s.file === file);
    const problems = [];
    for (const site of sites) {
      for (const f of SCRIPT_FAILURES) {
        const rules = [{ cypher: true, fail: f.fail, stderr: f.stderr, match: site.failMatch }];
        const { calls, output, files } = runScript(site.runs[0], rules);
        const hit = new RegExp(site.failMatch);
        const failed = calls.filter((c) => c.cypher && hit.test(`${standIn.commandLine(c)}\n${c.input || ''}`));
        if (failed.length === 0) { problems.push(`${site.id}, ${f.name}: the site's call never ran`); continue; }
        const inLog = traces(output);
        if (inLog.length) problems.push(`${site.id}, ${f.name}: stdout or stderr holds ${inLog.join(', ')}`);
        for (const file2 of files) {
          const inFile = traces(file2.text);
          if (inFile.length) problems.push(`${site.id}, ${f.name}: ${file2.path} holds ${inFile.join(', ')}`);
        }
      }
    }
    assert(problems.length === 0, `\n        - ${problems.join('\n        - ')}`);
  });
}

test('AC-5 createReconciliationQueue.js: it does not parse, so its three calls are checked in its source', () => {
  const rel = 'src/pipeline/reconcile/createReconciliationQueue.js';
  const r = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], { encoding: 'utf8' });
  assert(r.status !== 0, `${rel} parses now: run its calls (story, "where the code differs")`);
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const calls = (src.match(/runCypherShellSync\(/g) || []).length;
  assert(calls === 3, `${rel}: ${calls} helper calls, expected 3`);
  assert(!/execSync\([^)]*cypher-shell/.test(src) && !/-p\s+"?\$\{config\.neo4jPassword/.test(src), `${rel}: a cypher-shell command line is still built`);
});

/* ─────────────── AC-6: successful answers are unchanged ─────────────── */

for (const name of Object.keys(HANDLERS)) {
  test(`AC-6 ${name} answers as before when cypher-shell succeeds`, async () => {
    const was = before().responses[name];
    const now = (await nowCollected()).responses[name];
    assert(was, `the fixture has no answer for ${name}`);
    assert(show(now) === show(was), `${name}: the answer differs\n        now: ${show(now)}\n        before: ${show(was)}`);
  });
}

/* ─────────────── AC-7: the pattern can't come back ─────────────── */

const ALLOWED_TO_NAME = new Set(['src/lib/cypher-shell.js']);
// orphaned-processes.js looks for the name in `ps` output and starts nothing: its two lines are allowed by content, and
// any other line there that names the program is read like any other file's.
const ALLOWED_LINES = {
  'src/api/task-watchdog/queries/orphaned-processes.js': [
    /^const \{ stdout \} = await execAsync\('ps aux \| grep -E "\(brainstorm\|neo4j\|cypher-shell\|strfry\)" \| grep -v grep'\);$/,
    /^proc\.command\.includes\('cypher-shell'\) \|\|$/,
  ],
};
// Lines the wider rule allows, by content, each with its reason.
const ALLOWED_ARGV = {
  // The installer's command line; out of this story's scope and queued as a follow-up (story, Out of scope).
  'bin/update.js': [/^installCommand \+= ` --neo4jPassword=\$\{configArgs\.neo4jPassword\}`;$/],
  // Logs whether a key is present ('Yes' or 'No'), never the key.
  'src/algos/customers/nip85/publish_kind30382_backup_nsecFromConfig.js': [/Relay private key available: \$\{relayNsec \? 'Yes' : 'No'\}/],
};
const allowedBy = (table, rel, text) => (table[rel] || []).some((re) => re.test(text.trim()));

/**
 * The source with every comment blanked to spaces, newlines kept. Strings, template literals (with their ${} code)
 * and regex literals are read as such, so a /* or // inside one is not taken for a comment. A / starts a regex where
 * an operand is expected: at the start, after an operator or punctuation, or after a keyword such as return.
 */
function stripComments(src) {
  const out = src.split('');
  const n = src.length;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  const KEYWORD = /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;
  const regexAllowed = (i) => {
    let k = i - 1;
    while (k >= 0 && /\s/.test(out[k])) k--;
    if (k < 0) return true;
    const c = out[k];
    if (/[\w$]/.test(c)) return KEYWORD.test(out.slice(Math.max(0, k - 12), k + 1).join(''));
    return !/[)\]}'"`]/.test(c);
  };
  const quoted = (i, q) => {
    for (i++; i < n; i++) {
      if (src[i] === '\\') { i++; continue; }
      if (src[i] === q) return i + 1;
      if (src[i] === '\n') return i; // unterminated: stop at the line's end
    }
    return n;
  };
  const regex = (i) => {
    let cls = false;
    for (let k = i + 1; k < n; k++) {
      const c = src[k];
      if (c === '\n') return -1;
      if (c === '\\') { k++; continue; }
      if (cls) { if (c === ']') cls = false; } else if (c === '[') cls = true; else if (c === '/') {
        k++;
        while (k < n && /[a-z]/i.test(src[k])) k++;
        return k;
      }
    }
    return -1;
  };
  let template;
  const code = (i, inExpr) => {
    let depth = 0;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') { const s0 = i; while (i < n && src[i] !== '\n') i++; blank(s0, i); continue; }
      if (c === '/' && d === '*') { const s0 = i; const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; blank(s0, i); continue; }
      if (c === "'" || c === '"') { i = quoted(i, c); continue; }
      if (c === '`') { i = template(i + 1); continue; }
      if (c === '/' && regexAllowed(i)) { const e = regex(i); if (e > 0) { i = e; continue; } }
      if (c === '{') depth++;
      else if (c === '}') { if (inExpr && depth === 0) return i + 1; depth--; }
      i++;
    }
    return n;
  };
  template = (i) => {
    while (i < n) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '`') return i + 1;
      if (src[i] === '$' && src[i + 1] === '{') { i = code(i + 2, true); continue; }
      i++;
    }
    return n;
  };
  code(src.startsWith('#!') ? src.indexOf('\n') + 1 || n : 0, false);
  return out.join('');
}

/** Lines of code: comments blanked, then the lines left empty dropped. */
function codeLines(src) {
  return stripComments(src).split('\n')
    .map((text, i) => ({ n: i + 1, text }))
    .filter((l) => l.text.trim() !== '');
}
// A require of the helper names its module, not the program, so it is taken out before a line is matched.
const HELPER_REQUIRE = /require\(\s*(['"`])[./]*(?:[\w-]+\/)*lib\/cypher-shell(?:\.js)?\1\s*\)/g;
const named = (line) => /cypher-shell/.test(line.replace(HELPER_REQUIRE, ''));
const STARTS = (line) => named(line);
const SECRET_NAME = /password|secret|nsec/i;
// -p or --password at the start of an argument, with its value joined (`-p${pw}`, '-p' + pw, --password=) or not.
// --param and -P are other flags.
const PASSWORD_FLAG = /(^|[\s'"`(\[,{+=])(-p|--password)/;
const PASSES_PASSWORD = (line) => named(line) && (PASSWORD_FLAG.test(line) || SECRET_NAME.test(line));
// The wider rule, for any program: a password flag followed by an interpolated value in any string; a secret's flag as
// its own argument with its value next; or a password, secret or nsec interpolated into an exec, execFile or spawn call.
const EXEC_CALL = /\b(exec|execSync|execFile|execFileSync|spawn|spawnSync|execAsync|execFileAsync|execPromise)\s*\(/;
const ARGV_SECRET = (line) => /[\w-]*password[\w-]*[= ]\$\{/i.test(line)
  || /['"`]--?[\w-]*(password|secret|nsec)[\w-]*['"`]\s*,/i.test(line)
  || (EXEC_CALL.test(line) && /\$\{[^}]*(password|secret|nsec)[^}]*\}/i.test(line));

function sweep(files) {
  const starts = [];
  const passes = [];
  const argv = [];
  for (const { rel, src } of files) {
    for (const l of codeLines(src)) {
      if (STARTS(l.text) && !ALLOWED_TO_NAME.has(rel) && !allowedBy(ALLOWED_LINES, rel, l.text)) starts.push(`${rel}:${l.n}`);
      if (PASSES_PASSWORD(l.text)) passes.push(`${rel}:${l.n}`);
      if (ARGV_SECRET(l.text) && !allowedBy(ALLOWED_ARGV, rel, l.text)) argv.push(`${rel}:${l.n}`);
    }
  }
  return { starts, passes, argv };
}

function sourceFiles() {
  const out = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|mjs|cjs|ts)$/.test(e.name) && !/\.(bak|backup)$/.test(e.name)) out.push({ rel: path.relative(ROOT, p), src: fs.readFileSync(p, 'utf8') });
    }
  };
  for (const d of ['src', 'lib', 'bin']) walk(path.join(ROOT, d));
  return out;
}

test('AC-7 no file but the helper starts cypher-shell', () => {
  const files = sourceFiles();
  assert(files.length > 100, `the scan read only ${files.length} files`);
  assert(files.some((f) => f.rel === 'src/lib/cypher-shell.js' && STARTS(f.src)), 'the scan did not see the helper name cypher-shell');
  const { starts } = sweep(files);
  assert(starts.length === 0, `these lines start cypher-shell outside the helper:\n        - ${starts.join('\n        - ')}`);
});

test('AC-7 no line puts -p, --password or a password variable on a cypher-shell command line', () => {
  const { passes } = sweep(sourceFiles());
  assert(passes.length === 0, `these lines put a password on a cypher-shell command line:\n        - ${passes.join('\n        - ')}`);
});

test("AC-7 the scan's patterns catch the three spellings the old code used, and pass a comment", () => {
  const spellings = [
    'const command = `cypher-shell -u ${neo4jUser} -p ${neo4jPassword} "${query}"`;',
    'const r = execSync(`cypher-shell -a "${config.neo4jUri}" -u "${config.neo4jUser}" -p "${config.neo4jPassword}" "${query}" --format plain`).toString();',
    '    const cmd = `echo \'${escaped}\' | cypher-shell -u ${NEO4J_USER} -p ${NEO4J_PASSWORD} --format plain 2>/dev/null`;',
  ];
  for (const s of spellings) {
    const { starts, passes } = sweep([{ rel: 'src/x.js', src: s }]);
    assert(starts.length === 1 && passes.length === 1, `the scan misses ${show(s)}`);
  }
  const comment = sweep([{ rel: 'src/x.js', src: '        // Execute the query using cypher-shell\n/* cypher-shell -p x */\nconst a = 1;' }]);
  assert(comment.starts.length === 0 && comment.passes.length === 0, 'the scan flags a comment');
  const helperRequire = sweep([{ rel: 'src/x.js', src: "const { runCypherShell } = require('../../lib/cypher-shell');" }]);
  assert(helperRequire.starts.length === 0 && helperRequire.passes.length === 0, 'the scan flags a require of the helper');
  const notTheHelper = sweep([{ rel: 'src/x.js', src: "const run = require('cypher-shell'); execFile('cypher-shell', ['-p', password]);" }]);
  assert(notTheHelper.starts.length === 1 && notTheHelper.passes.length === 1, 'the scan passes a line that starts cypher-shell after a require');
});

test("AC-7 the scan reads code after a string, template or regex literal that holds /* or //", () => {
  const caught = (name, src, line) => {
    const { passes } = sweep([{ rel: 'src/x.js', src }]);
    assert(passes.includes(`src/x.js:${line}`), `${name}: the scan misses line ${line} (it flagged ${show(passes)})`);
  };
  caught('strings holding /* and */ around the call', "const open = '/*';\nconst c = execSync(`cypher-shell -u neo4j -p ${pw} \"${q}\"`);\nconst close = '*/';\n", 2);
  caught('a route string ending in /*', "app.get('/api/settings/*', h);\n\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 3);
  caught('a regex literal holding /*', "const re = /a\\/*b/;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a regex class holding /*', "const re = /[/*]+/g;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a template holding // before the call on the same line', "const u = `http://${host}/x`; execSync(`cypher-shell -u neo4j -p ${pw}`);\n", 1);
  caught('a template whose expression holds a string with /*', "const t = `a ${'/*'} b`;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a template whose expression holds a template with /*', "const t = `${ok ? `/*` : ''}`;\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  caught('a string holding a backslash-escaped quote and /*', "const s = 'it\\'s /*';\nconst c = `cypher-shell -u neo4j -p ${pw}`;\n", 2);
  // The old template put back at line 400 of a copy of src/api/index.js, after its '/api/settings/*' route string.
  const index = fs.readFileSync(path.join(ROOT, 'src/api/index.js'), 'utf8').split('\n');
  assert(index.slice(0, 399).some((l) => l.includes("'/api/settings/*'")), "src/api/index.js has no '/api/settings/*' before line 400 any more: move this control");
  index.splice(399, 0, '    const cmd = `cypher-shell -u ${neo4jUser} -p ${neo4jPassword} "${query}"`;');
  const { starts, passes } = sweep([{ rel: 'src/api/index.js', src: index.join('\n') }]);
  assert(starts.includes('src/api/index.js:400') && passes.includes('src/api/index.js:400'), `a copy of src/api/index.js with the old template at line 400: the scan flagged ${show({ starts, passes })}`);
});

test('AC-7 the scan still passes comments, whole-line, trailing and block', () => {
  const src = [
    '// cypher-shell -u neo4j -p secret',
    'const a = 1; // runs cypher-shell -p ${pw}',
    '/* cypher-shell -p x',
    ' * cypher-shell --password y',
    ' */',
    '/** The helper starts cypher-shell -p? Never. */',
    'const b = 2; /* cypher-shell -p z */ const c = 3;',
  ].join('\n');
  const { starts, passes } = sweep([{ rel: 'src/x.js', src }]);
  assert(starts.length === 0 && passes.length === 0, `the scan flags a comment: ${show({ starts, passes })}`);
});

test('AC-7 the scan reads every line of code in src/api/index.js, to its end', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/api/index.js'), 'utf8');
  const lines = codeLines(src);
  const last = src.split('\n').length;
  assert(lines.some((l) => l.n > last - 10 && /handleGetInstanceStatus/.test(l.text)), 'the scan did not see the module.exports at the end of src/api/index.js');
  assert(lines.some((l) => l.n > 400 && l.n < 420 && l.text.trim() !== ''), 'the scan did not see code at lines 400 to 420 of src/api/index.js');
});

test('AC-7 the scan catches -p joined to its value, --password, a secret variable, and a cypher-shell start in the file allowed to name it', () => {
  const ORPHANS = 'src/api/task-watchdog/queries/orphaned-processes.js';
  const flagged = (name, rel, src, which) => {
    const r = sweep([{ rel, src }]);
    assert(r[which].length === 1, `${name}: ${which} ${show(r[which])}`);
  };
  flagged('-p joined to an interpolation', 'src/x.js', "execFileSync('cypher-shell', ['-u', 'neo4j', `-p${pw}`, q]);", 'passes');
  flagged("-p joined by '+'", 'src/x.js', "execFileSync('cypher-shell', ['-p' + pw, q]);", 'passes');
  flagged('--password=', 'src/x.js', "execFileSync('cypher-shell', [`--password=${pw}`, q]);", 'passes');
  flagged('a variable named for a secret', 'src/x.js', "execFileSync('cypher-shell', ['-u', user, nsecValue]);", 'passes');
  flagged('-p joined, in the file allowed to name the program', ORPHANS, "function zz(s, q) { return require('child_process').execFileSync('cypher-shell', ['-u', 'neo4j', `-p${s}`, q]); }", 'passes');
  flagged('a start, in the file allowed to name the program', ORPHANS, "function zz(q) { return require('child_process').execFileSync('cypher-shell', [q]); }", 'starts');
  // The file's own two lines, which look for the name in ps output, pass.
  const own = fs.readFileSync(path.join(ROOT, ORPHANS), 'utf8');
  const r = sweep([{ rel: ORPHANS, src: own }]);
  assert(r.starts.length === 0 && r.passes.length === 0, `${ORPHANS} as it is: ${show(r)}`);
  // --param and -P are not the password flag.
  const p = sweep([{ rel: 'src/lib/cypher-shell.js', src: "args.push('--param', `${name}=${value}`); const x = ['cypher-shell', '-P', 'a=1'];" }]);
  assert(p.passes.length === 0, `--param or -P flagged as a password: ${show(p.passes)}`);
});

test('AC-7 the wider rule: no other program is given a password, secret or nsec on its command line', () => {
  const flagged = (name, src) => {
    const { argv } = sweep([{ rel: 'src/x.js', src }]);
    assert(argv.length === 1, `${name}: ${show(argv)}`);
  };
  flagged('another program given a password flag', 'execSync(`neo4j-admin dbms set-initial-password ${pw}`);');
  flagged('an installer given --neo4jPassword=', 'installCommand += ` --neo4jPassword=${configArgs.neo4jPassword}`;');
  flagged('a secret interpolated into an exec call', 'execSync(`publish --key ${relaySecret}`);');
  flagged('a password flag in an argument array', "execFile('mysql', ['--password', pw]);");
  const notFlagged = sweep([{ rel: 'src/x.js', src: 'const pw = execSync(`source ${conf} && echo $NEO4J_PASSWORD`, { shell: "/bin/bash" });' }]);
  assert(notFlagged.argv.length === 0, `reading the password from the conf is flagged: ${show(notFlagged.argv)}`);
  const { argv } = sweep(sourceFiles());
  assert(argv.length === 0, `these lines put a secret on a command line:\n        - ${argv.join('\n        - ')}`);
});

/* ─────────────── Run ─────────────── */

const CASE_TIMEOUT_MS = 180000;

async function run() {
  console.log('\n--- one helper runs cypher-shell (epic security-auth-exposure, Story 13) ---');
  let pass = 0;
  let fail = 0;
  const failures = [];
  const writes = { out: process.stdout.write, err: process.stderr.write };
  setUp();
  try {
    for (const [name, fn] of tests) {
      let timer;
      try {
        // A case that never settles fails here rather than letting the process drain and exit 0 with no summary.
        await Promise.race([fn(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`no result after ${CASE_TIMEOUT_MS / 1000} s`)), CASE_TIMEOUT_MS); })]);
        console.log(`  PASS  ${name}`);
        pass++;
      } catch (err) {
        // A case cut off by the timer may have left stdout and stderr captured.
        process.stdout.write = writes.out;
        process.stderr.write = writes.err;
        console.log(`  FAIL  ${name}\n        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      } finally {
        clearTimeout(timer);
      }
    }
  } finally {
    tearDown();
  }
  console.log(`\none-helper-runs-cypher-shell: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

/** Record the fixture from the code as it is: run once against the code before the change. */
async function collectBefore() {
  setUp();
  try {
    const { sites, responses } = await collect();
    return { recorded: 'against the code before story security-auth-exposure #13, by collectBefore() in test/one-helper-runs-cypher-shell.test.js', sites, responses };
  } finally {
    tearDown();
  }
}

if (require.main === module) {
  process.exitCode = 1; // cleared only by a summary with no failures
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run, collectBefore };
