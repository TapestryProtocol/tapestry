'use strict';
/**
 * Story security-auth-exposure #25: the customer GrapeRank scripts run on the Bolt driver.
 *   Story: engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.md
 *   Plan:  engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md, with its
 *          amendment for this story
 *
 * Stack-free: no Neo4j, no APOC, no network, no root. Each script runs in a child Node process with two preloads:
 *   - test/helpers/cypherShellStandIn.js, as story 13's suite uses it: child_process answers the scripts' `source … &&
 *     echo $KEY` reads from the case's conf, and `mkdir`, `chown` and `chmod` with nothing; it records every call, pins
 *     Date.now, and sends every path under /var/lib/, /var/log/ and /etc/ to a temp folder.
 *   - test/helpers/neo4jDriverStandIn.js in its preload form: it stands in for src/lib/neo4j-driver.js, answers from the
 *     case's rules, writes every call to a file when the process exits, and holds the event loop from its first call
 *     until closeDriver, as the driver's open connections do.
 * The child's exit code, stdout, stderr, both stand-ins' calls and every file it left are read after it ends.
 *
 * test/fixtures/customer-graperank-on-the-driver/before.json holds what the code before this story gave for each case
 * of AC-4, recorded by `node test/customer-graperank-on-the-driver.test.js --record-before` with the cypher-shell
 * stand-in printing each read's rows in plain format, and the 4 texts story 13 recorded for these sites.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const SD = require('./helpers/neo4jDriverStandIn');
const E = require('./helpers/cypherEngine');

const ROOT = path.resolve(__dirname, '..');
const CSI_FILE = path.join(ROOT, 'test/helpers/cypherShellStandIn.js');
const SD_FILE = path.join(ROOT, 'test/helpers/neo4jDriverStandIn.js');
const DRIVER_HELPER = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver.js'));
const FIXTURE = path.join(ROOT, 'test/fixtures/customer-graperank-on-the-driver/before.json');
const STORY13_FIXTURE = path.join(ROOT, 'test/fixtures/one-helper-runs-cypher-shell/before.json');
const neo4jPkg = require(path.join(ROOT, 'node_modules/neo4j-driver'));

const SCORECARDS_REL = 'src/algos/customers/personalizedGrapeRank/initializeScorecards.js';
const APOC_REL = 'src/algos/customers/personalizedGrapeRank/updateNeo4jWithApoc.js';
const FILES = [SCORECARDS_REL, APOC_REL];

const MARK = `S25${crypto.randomBytes(10).toString('hex')}`;
const PASSWORD = `pw-${MARK}`;
const NOW = 1765360800000;
const NL = '\n';

const CUSTOMER_PK = 'd4'.repeat(32);
const OWNER_PK = 'c3'.repeat(32);
const ID = '7';
const NAME = 'cgd-customer';
const R1 = 'e5'.repeat(32);
const R2 = 'e6'.repeat(32);
const R3 = 'e7'.repeat(32);
const R4 = 'e8'.repeat(32);

// The texts story 25 gives the queries.
const EXACT = {
  reachable: 'MATCH p = shortestPath((c:NostrUser {pubkey: $customerPubkey})-[:FOLLOWS*..3]->(o:NostrUser {pubkey: $ownerPubkey})) RETURN length(p) AS hops',
  ownerScores: 'MATCH (u:NostrUser) WHERE u.influence IS NOT NULL RETURN u.pubkey AS pubkey, u.influence AS influence, u.average AS average, u.confidence AS confidence, u.input AS input',
  customerScores: 'MATCH (u:NostrUserWotMetricsCard {customer_id: $customerId}) WHERE u.influence IS NOT NULL RETURN u.observee_pubkey AS pubkey, u.influence AS influence, u.average AS average, u.confidence AS confidence, u.input AS input',
};
const READ_TIMEOUT = { reachable: { timeout: 30000 }, scores: { timeout: 300000 } };
const UPDATE_FILE = `file:///graperank_updates_${NAME}.json`;

// What picks each call out, by its text.
const PICK = {
  customer: 'NostrUserWotMetricsCard',
  reachable: 'shortestPath',
  owner: 'RETURN u\\.pubkey AS pubkey',
  apoc: 'apoc\\.periodic\\.iterate',
};

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const list = (problems) => `\n        - ${problems.join('\n        - ')}`;

/* ─────────────── the cases ─────────────── */

const SCORE_COLUMNS = ['pubkey', 'influence', 'average', 'confidence', 'input'];
const APOC_COLUMNS = ['batches', 'total', 'timeTaken', 'committedOperations', 'failedOperations', 'failedBatches', 'retries', 'errorMessages'];
const int = (n) => ({ $int: String(n) });

const CUSTOMER_ROWS = [
  { pubkey: R1, influence: 0.5, average: 0.4, confidence: 0.3, input: 2 },
  { pubkey: R2, influence: 0.25, average: null, confidence: 0.125, input: int(3) },
  { pubkey: R3, influence: 1, average: 1, confidence: 1, input: 1 },
];
const OWNER_ROWS = [
  { pubkey: R2, influence: 0.75, average: 0.5, confidence: 0.25, input: 4.5 },
  { pubkey: R4, influence: 0.0625, average: 0.125, confidence: 0.5, input: int(6) },
  { pubkey: CUSTOMER_PK, influence: 1, average: 1, confidence: 1, input: 9999 },
];
const APOC_ROW = { batches: int(1), total: int(3), timeTaken: int(0), committedOperations: int(3), failedOperations: int(0), failedBatches: int(0), retries: int(0), errorMessages: {} };

const CONF = { NEO4J_URI: 'bolt://cgd-conf-host.invalid:7687', NEO4J_USER: 'cgd-user', NEO4J_PASSWORD: PASSWORD, BRAINSTORM_OWNER_PUBKEY: OWNER_PK };
const WARM = [CUSTOMER_PK, ID, NAME, 'warmStart'];
const UPDATE = [CUSTOMER_PK, ID, NAME];

const RATEES = `ratee_pubkey${NL}"${CUSTOMER_PK}"${NL}"${R1}"${NL}${R2}${NL}"${R1}"${NL}${NL}"${R4}"${NL}`;
const SCORECARDS_JSON = JSON.stringify({ [CUSTOMER_PK]: [1, 1, 1, 9999], [R1]: [0.5, 0.4, 0.3, 2], [R4]: [0, 0, 0, 0] });

const CASES = [
  { id: 'warm start, own scores', script: 'scorecards', args: WARM, reads: { customer: CUSTOMER_ROWS } },
  { id: 'warm start, owner within reach', script: 'scorecards', args: WARM, reads: { customer: [], reachable: [{ hops: int(2) }], owner: OWNER_ROWS } },
  { id: 'warm start, the customer is the owner', script: 'scorecards', args: WARM, conf: { BRAINSTORM_OWNER_PUBKEY: CUSTOMER_PK }, reads: { customer: [], owner: OWNER_ROWS } },
  { id: 'warm start, owner out of reach', script: 'scorecards', args: WARM, reads: { customer: [], reachable: [], owner: OWNER_ROWS } },
  { id: 'warm start, no owner in the conf', script: 'scorecards', args: WARM, conf: { BRAINSTORM_OWNER_PUBKEY: '' }, reads: { customer: [] } },
  { id: 'warm start, a conf value empty', script: 'scorecards', args: WARM, conf: { NEO4J_PASSWORD: '' }, reads: { customer: CUSTOMER_ROWS, reachable: [{ hops: int(1) }], owner: OWNER_ROWS } },
  { id: 'cold start', script: 'scorecards', args: [CUSTOMER_PK, ID, NAME], reads: { customer: CUSTOMER_ROWS } },
  { id: 'ratees.csv missing', script: 'scorecards', args: WARM, noRatees: true, reads: { customer: CUSTOMER_ROWS } },
  { id: 'update', script: 'apoc', args: UPDATE, reads: { apoc: [APOC_ROW] } },
  { id: 'update, scorecards missing', script: 'apoc', args: UPDATE, noScorecards: true, reads: { apoc: [APOC_ROW] } },
  { id: 'update, a conf value empty', script: 'apoc', args: UPDATE, conf: { NEO4J_URI: '' }, reads: { apoc: [APOC_ROW] } },
  { id: 'update, usage', script: 'apoc', args: [CUSTOMER_PK], reads: { apoc: [APOC_ROW] } },
];
const caseById = (id) => { const c = CASES.find((x) => x.id === id); if (!c) throw new Error(`no case ${id}`); return c; };

const SCRIPTS = {
  scorecards: {
    rel: SCORECARDS_REL,
    prepare(root, c) {
      const t = path.join(root, 'var/lib/brainstorm/algos/personalizedGrapeRank/tmp');
      fs.mkdirSync(c.noFolder ? t : path.join(t, NAME), { recursive: true });
      if (!c.noRatees) fs.writeFileSync(path.join(t, 'ratees.csv'), RATEES);
    },
  },
  apoc: {
    rel: APOC_REL,
    prepare(root, c) {
      fs.mkdirSync(path.join(root, `var/log/brainstorm/customers/${NAME}`), { recursive: true });
      fs.mkdirSync(path.join(root, 'var/lib/neo4j/import'), { recursive: true });
      const t = path.join(root, `var/lib/brainstorm/algos/personalizedGrapeRank/tmp/${NAME}`);
      fs.mkdirSync(t, { recursive: true });
      if (!c.noScorecards) fs.writeFileSync(path.join(t, 'scorecards.json'), SCORECARDS_JSON);
    },
  },
};

/* ─────────────── running a case ─────────────── */

/** A value as cypher-shell's plain format prints it. */
function plainValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'string') return `"${v}"`;
  if (typeof v === 'object' && '$int' in v) return v.$int;
  if (typeof v === 'object') return '{}';
  return String(v);
}
/** Rows as cypher-shell prints them in plain format: the header, then a line per row. */
const plain = (columns, rows) => [columns.join(', '), ...rows.map((r) => columns.map((k) => plainValue(r[k])).join(', '))].join(NL) + NL;
const COLUMNS = { customer: SCORE_COLUMNS, reachable: ['hops'], owner: SCORE_COLUMNS, apoc: APOC_COLUMNS };

/** The cypher-shell stand-in's rules: any extra rules first, the conf values, and for the old code each read's rows as plain text. */
function csiRules(c, old, extra = []) {
  const conf = { ...CONF, ...(c.conf || {}) };
  const rules = [...extra, ...Object.entries(conf).map(([k, v]) => ({ cypher: false, match: `echo \\$${k}\\b`, stdout: `${v}${NL}` }))];
  // The old update ran its statement from a file, so cypher-shell's command line names the file.
  const oldPick = { ...PICK, apoc: 'updateNeo4j\\.cypher' };
  if (old) for (const [read, rows] of Object.entries(c.reads || {})) rules.push({ cypher: true, match: oldPick[read], stdout: plain(COLUMNS[read], rows) });
  return rules;
}
/** The driver stand-in's rules: each read's rows, then any extra rules first. */
const driverRules = (c, extra = []) => [...extra, ...Object.entries(c.reads || {}).map(([read, rows]) => ({ match: PICK[read], rows }))];

let TMP;
let runs = 0;
/**
 * Run a case's script in a child. old: the code before the change, with cypher-shell answering; otherwise the driver
 * stand-in answers. csiExtra: cypher-shell stand-in rules put before the conf's. closeFails: the driver stand-in's
 * closeDriver rejects with the marker. Returns { status, signal, stdout, stderr, csiCalls, driverCalls, files, root }.
 */
function runCase(c, { old = false, extraRules = [], csiExtra = [], closeFails = false, args, timeout = 30000 } = {}) {
  const s = SCRIPTS[c.script];
  const dir = path.join(TMP, `run-${++runs}`);
  const root = path.join(dir, 'root');
  fs.mkdirSync(root, { recursive: true });
  s.prepare(root, c);
  const csiScenario = path.join(dir, 'csi.json');
  const csiRecord = path.join(dir, 'csi-calls.json');
  fs.writeFileSync(csiScenario, JSON.stringify({ rules: csiRules(c, old, csiExtra), record: csiRecord, fakeRoot: root, now: NOW }));
  const sdScenario = path.join(dir, 'sd.json');
  const sdRecord = path.join(dir, 'sd-calls.json');
  fs.writeFileSync(sdScenario, JSON.stringify({ rules: driverRules(c, extraRules), record: sdRecord, marker: MARK, closeFails }));
  const env = { ...process.env, CSI_SCENARIO: csiScenario, BRAINSTORM_LOG_DIR: path.join(root, 'log'), BRAINSTORM_CONF_PATH: path.join(root, 'etc/brainstorm.conf'), BRAINSTORM_TASK_PID: '4242', HOME: dir };
  for (const k of ['NEO4J_URI', 'NEO4J_USER', 'NEO4J_PASSWORD', 'NEO4J_USERNAME', 'NEO4J_ADDRESS', 'SDRIVER_SCENARIO']) delete env[k];
  const preload = ['-r', CSI_FILE];
  if (!old) { env.SDRIVER_SCENARIO = sdScenario; preload.push('-r', SD_FILE); }
  const r = spawnSync(process.execPath, [...preload, path.join(ROOT, s.rel), ...(args || c.args)], { cwd: root, env, encoding: 'utf8', timeout });
  const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
  const files = {};
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files[path.relative(root, p)] = fs.readFileSync(p, 'utf8'); } };
  walk(root);
  return { status: r.status, signal: r.signal, stdout: r.stdout || '', stderr: r.stderr || '', csiCalls: read(csiRecord) || [], driverCalls: read(sdRecord), files, root };
}

const TIME = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g;
/** Text with times, the temp root and pids taken out. */
const normText = (text, root) => text.split(root).join('<root>').replace(TIME, '<time>').replace(/pid=\d+/g, 'pid=<pid>');

/** Output as entries: a line, with the lines after it that hold no time of their own; stack frames taken out. */
function entries(text, root, script) {
  const out = [];
  const lines = normText(text, root).split(NL);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  for (const line of lines) {
    if (/^\s+at /.test(line)) continue;
    if (script === 'scorecards' || line.startsWith('<time>: ') || out.length === 0) out.push(line);
    else out[out.length - 1] += `${NL}${line}`;
  }
  return out;
}

/** What a run gave, comparable across runs. */
function normalized(run, script) {
  const files = {};
  for (const [rel, text] of Object.entries(run.files)) {
    if (rel.endsWith('events.jsonl')) {
      files[rel] = text.split(NL).filter(Boolean).map((l) => { const e = JSON.parse(l); return { eventType: e.eventType, taskName: e.taskName, target: e.target, metadata: e.metadata }; });
    } else files[rel] = rel.endsWith('.log') ? entries(text, run.root, script) : normText(text, run.root);
  }
  return { status: run.status, stdout: entries(run.stdout, run.root, script), stderr: entries(run.stderr, run.root, script), files };
}

// The lines and file that change by design (the story's "Where outputs change"), left out of AC-4's comparison.
const CHANGED_ENTRY = /^(<time>: )?(Cypher command:|Result:|Update statistics:)/;
const CHANGED_FILE = /updateNeo4j\.cypher$/;
function comparable(n) {
  const drop = (es) => es.filter((e) => !CHANGED_ENTRY.test(e));
  const files = {};
  for (const [rel, v] of Object.entries(n.files)) if (!CHANGED_FILE.test(rel)) files[rel] = Array.isArray(v) && typeof v[0] === 'string' ? drop(v) : v;
  return { status: n.status, stdout: drop(n.stdout), stderr: drop(n.stderr), files };
}

/* ─────────────── memoized runs ─────────────── */

const NEW = {};
const newRun = (id) => { if (!NEW[id]) NEW[id] = runCase(caseById(id)); return NEW[id]; };
let FIX = null;
const fixture = () => { if (!FIX) FIX = JSON.parse(fs.readFileSync(FIXTURE, 'utf8')); return FIX; };

/** The driver calls of a run, or throw: with none recorded, the script never reached the driver stand-in. */
function driverCalls(run, what) {
  assert(Array.isArray(run.driverCalls), `${what}: no driver call was recorded (exit ${run.status}): ${(run.stderr || run.stdout).slice(-300)}`);
  return run.driverCalls;
}
const fnsOf = (calls) => calls.map((c) => c.fn);

/** Where a run shows anything of the driver's error or the password: [] when nowhere. */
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

function setUp() {
  TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'customer-graperank-on-the-driver-'));
}
function tearDown() {
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ }
}

/* ─────────────── AC-1 ─────────────── */

test('AC-1 in every case, no child process runs cypher-shell', () => {
  const problems = [];
  for (const c of CASES) {
    const r = newRun(c.id);
    const shells = r.csiCalls.filter((k) => k.cypher || /cypher-shell/.test(`${k.command || ''} ${k.file || ''} ${(k.args || []).join(' ')}`));
    if (shells.length) problems.push(`${c.id}: ${shells.length} cypher-shell call(s)`);
    if (r.status === null) problems.push(`${c.id}: the script did not end`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-1 neither file requires the cypher-shell helper or names runCypherShell, and each requires the driver helper only inside a function', () => {
  const problems = [];
  for (const rel of FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/lib\/cypher-shell/.test(src)) problems.push(`${rel} names src/lib/cypher-shell.js`);
    if (/runCypherShell/.test(src)) problems.push(`${rel} names runCypherShell`);
    const lines = src.split(NL);
    const at = lines.map((l, i) => [l, i + 1]).filter(([l]) => /require\([^)]*lib\/neo4j-driver/.test(l));
    if (!at.length) problems.push(`${rel} never requires src/lib/neo4j-driver.js`);
    for (const [l, n] of at) if (/^(const|let|var)\b/.test(l) && !/=>/.test(l)) problems.push(`${rel}:${n} requires the driver helper when the file loads`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-2 ─────────────── */

test('AC-2 the reachability check is one runCypher call with its constant query and a 30 s timeout', () => {
  const calls = driverCalls(newRun('warm start, owner within reach'), 'owner within reach');
  assert(show(fnsOf(calls)) === show(['streamCypher', 'runCypher', 'streamCypher', 'closeDriver']), `the calls: ${show(fnsOf(calls))}`);
  const c = calls[1];
  assert(c.cypher === EXACT.reachable, `the query: ${show(c.cypher)}`);
  assert(show(c.txConfig) === show(READ_TIMEOUT.reachable), `the transaction config: ${show(c.txConfig)}`);
});

test('AC-2 each score read is one streamCypher call with its constant query and a 300 s timeout', () => {
  const problems = [];
  const within = driverCalls(newRun('warm start, owner within reach'), 'owner within reach');
  const own = driverCalls(newRun('warm start, own scores'), 'own scores');
  if (show(fnsOf(own)) !== show(['streamCypher', 'closeDriver'])) problems.push(`own scores: the calls are ${show(fnsOf(own))}`);
  const checks = [['customer scores', own[0], EXACT.customerScores], ['customer scores, none found', within[0], EXACT.customerScores], ["owner's scores", within[2], EXACT.ownerScores]];
  for (const [what, c, text] of checks) {
    if (!c) { problems.push(`${what}: no call`); continue; }
    if (c.fn !== 'streamCypher') problems.push(`${what}: ${c.fn}`);
    if (c.cypher !== text) problems.push(`${what}: the query is ${show(c.cypher)}`);
    if (show(c.txConfig) !== show(READ_TIMEOUT.scores)) problems.push(`${what}: the transaction config is ${show(c.txConfig)}`);
  }
  const asOwner = driverCalls(newRun('warm start, the customer is the owner'), 'the customer is the owner');
  if (show(fnsOf(asOwner)) !== show(['streamCypher', 'streamCypher', 'closeDriver']) || (asOwner[1] && asOwner[1].cypher !== EXACT.ownerScores)) problems.push(`the customer is the owner: the calls are ${show(asOwner.map((c) => [c.fn, c.cypher]))}`);
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-3 ─────────────── */

// Cards of customers 7 and 8, with and without influence, and users with and without influence.
function scoreGraph() {
  const card = (eid, customer, pk, influence) => ({ eid, labels: ['NostrUserWotMetricsCard'], props: { customer_id: customer, observee_pubkey: pk, ...(influence === null ? {} : { influence, average: 0.5, confidence: 0.25, input: 2 }) } });
  const user = (eid, pk, influence) => ({ eid, labels: ['NostrUser'], props: { pubkey: pk, ...(influence === null ? {} : { influence, average: 0.125, confidence: 0.5, input: 3 }) } });
  return {
    nodes: [card('c1', 7, R1, 0.5), card('c2', 7, R2, null), card('c3', 8, R3, 0.75), card('c4', 7, R4, 0), user('u1', R1, 0.25), user('u2', R2, null), user('u3', R3, 1)],
    rels: [],
    nextEid: 100,
  };
}

test('AC-3 on the Cypher engine, each score query with its parameters finds what the old text found', () => {
  const sites = fixture().sites;
  const oldText = (id) => JSON.parse(sites[id][0]).query;
  const within = driverCalls(newRun('warm start, owner within reach'), 'owner within reach');
  const problems = [];
  const pairs = [['initializeScorecards own scores', within[0]], ["initializeScorecards owner's scores", within[2]]];
  for (const [id, call] of pairs) {
    if (!call || call.fn !== 'streamCypher') { problems.push(`${id}: no streamed read`); continue; }
    const params = SD.reviveInts(call.params || {});
    const now = E.run(scoreGraph(), call.cypher, params).rows;
    const was = E.run(scoreGraph(), oldText(id), {}).rows;
    if (!was.length) problems.push(`${id}: the old text finds no row, so the comparison is vacuous`);
    if (show(now) !== show(was)) problems.push(`${id}: now ${show(now)}, before ${show(was)}`);
  }
  assert(problems.length === 0, list(problems));
});

test('AC-3 the reachability query with its values written in is the text story 13 recorded', () => {
  const call = driverCalls(newRun('warm start, owner within reach'), 'owner within reach')[1];
  assert(call && call.fn === 'runCypher', 'no reachability read');
  const p = call.params || {};
  const written = call.cypher.replace('$customerPubkey', `'${p.customerPubkey}'`).replace('$ownerPubkey', `'${p.ownerPubkey}'`);
  const was = JSON.parse(fixture().sites['initializeScorecards owner reachable'][0]).query;
  assert(written === was, `now ${show(written)}\n        before ${show(was)}`);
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
    const now = normalized(newRun(c.id), c.script);
    const d = firstDiff(comparable(now), comparable(was));
    assert(!d, d);
  });
}

test('AC-4 the update sets up its log folder with the commands the old code ran, after the usage check and before the conf is read', () => {
  const logDir = `/var/log/brainstorm/customers/${NAME}`;
  const logFile = `${logDir}/updateNeo4jWithApoc.log`;
  const want = [`mkdir -p ${logDir}`, `chown brainstorm:brainstorm ${logDir}`, `touch ${logFile}`, `chown brainstorm:brainstorm ${logFile}`];
  const commands = (r) => r.csiCalls.filter((k) => !k.cypher).map((k) => k.command || [k.file, ...(k.args || [])].join(' '));
  const problems = [];
  const update = commands(newRun('update'));
  if (show(update.slice(0, 4)) !== show(want)) problems.push(`update: the first commands are ${show(update.slice(0, 5))}`);
  const usage = commands(newRun('update, usage'));
  const setUp = usage.filter((k) => /^(mkdir|chown|touch) /.test(k));
  if (setUp.length) problems.push(`usage: the log folder was set up: ${show(setUp)}`);
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-5 ─────────────── */

test("AC-5 the score reads reach the script only through streamCypher's callback", () => {
  const problems = [];
  for (const c of CASES.filter((x) => x.script === 'scorecards')) {
    const calls = newRun(c.id).driverCalls || [];
    for (const k of calls) {
      if (k.cypher && /AS influence/.test(k.cypher) && k.fn !== 'streamCypher') problems.push(`${c.id}: a score read through ${k.fn}`);
    }
  }
  const own = newRun('warm start, own scores');
  if (!(own.driverCalls || []).some((k) => k.fn === 'streamCypher')) problems.push('own scores: no streamed read');
  assert(problems.length === 0, list(problems));
});

/** The real helper, loaded apart, against a fake of the package's driver() whose run answers by subscription. */
async function withStreamingFake(records, fn) {
  const seen = { sessions: [], order: [], awaited: false };
  const record = (obj) => ({ keys: Object.keys(obj), get: (k) => obj[k] });
  const fakeDriver = {
    session(opts) {
      const s = { mode: opts && opts.defaultAccessMode, runs: [], closed: false };
      seen.sessions.push(s);
      return {
        run(cypher, params, txConfig) {
          s.runs.push({ cypher, params, txConfig });
          return {
            subscribe(o) {
              let i = 0;
              const next = () => {
                if (i < records.length) { seen.order.push(`next ${i}`); o.onNext(record(records[i++])); setImmediate(next); return; }
                seen.order.push('completed');
                o.onCompleted({});
              };
              setImmediate(next);
            },
            then(res) { seen.awaited = true; res({ records: [] }); },
          };
        },
        async close() { s.closed = true; },
      };
    },
    async close() {},
  };
  const realDriver = neo4jPkg.driver;
  neo4jPkg.driver = () => fakeDriver;
  const saved = require.cache[DRIVER_HELPER];
  delete require.cache[DRIVER_HELPER];
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  process.env.BRAINSTORM_CONF_PATH = path.join(TMP, 'no-such.conf');
  const writes = { out: process.stdout.write, err: process.stderr.write };
  let helper;
  try {
    helper = require(DRIVER_HELPER);
    // The conf reader logs each key it looks for; the suite's output stays the cases'.
    process.stdout.write = () => true;
    process.stderr.write = () => true;
    return await fn(helper, seen);
  } finally {
    process.stdout.write = writes.out;
    process.stderr.write = writes.err;
    try { if (helper) await helper.closeDriver(); } catch { /* the fake's close */ }
    neo4jPkg.driver = realDriver;
    if (saved) require.cache[DRIVER_HELPER] = saved; else delete require.cache[DRIVER_HELPER];
    if (savedConf === undefined) delete process.env.BRAINSTORM_CONF_PATH; else process.env.BRAINSTORM_CONF_PATH = savedConf;
  }
}

test('AC-5 streamCypher opens a read session, passes its txConfig to run, hands each record on before the result completes, and closes the session', async () => {
  await withStreamingFake([{ pubkey: R1, input: neo4jPkg.int(2) }, { pubkey: R2, input: null }], async (helper, seen) => {
    const got = [];
    await helper.streamCypher('MATCH (u) RETURN u.pubkey AS pubkey, u.input AS input', { k: 1 }, (row) => { got.push(row); seen.order.push(`row ${got.length - 1}`); }, { timeout: 4321 });
    assert(seen.sessions.length === 1, `${seen.sessions.length} sessions`);
    const s = seen.sessions[0];
    assert(s.mode === neo4jPkg.session.READ, `the access mode is ${show(s.mode)}`);
    assert(s.runs.length === 1 && show(s.runs[0].txConfig) === show({ timeout: 4321 }), `run was given ${show(s.runs.map((r) => r.txConfig))}`);
    assert(show(s.runs[0].params) === show({ k: 1 }), `the parameters: ${show(s.runs[0].params)}`);
    assert(show(got) === show([{ pubkey: R1, input: 2 }, { pubkey: R2, input: null }]), `the rows: ${show(got)}`);
    assert(show(seen.order) === show(['next 0', 'row 0', 'next 1', 'row 1', 'completed']), `each record is handed on as it comes: ${show(seen.order)}`);
    assert(seen.awaited === false, 'the result was awaited whole');
    assert(s.closed, 'the session was not closed');
  });
});

test("AC-5 streamCypher called with three arguments gives session.run no transaction config, as _system.js's cypherEach calls it", async () => {
  await withStreamingFake([{ pubkey: R1 }], async (helper, seen) => {
    const got = [];
    await helper.streamCypher('MATCH (u) RETURN u.pubkey AS pubkey', {}, (row) => { got.push(row); });
    const s = seen.sessions[0];
    assert(s && s.runs.length === 1, `run was called ${s ? s.runs.length : 0} times`);
    assert(s.runs[0].txConfig === undefined, `run was given ${show(s.runs[0].txConfig)} as its transaction config, expected undefined`);
    assert(show(got) === show([{ pubkey: R1 }]), `the rows: ${show(got)}`);
  });
});

/* ─────────────── AC-6 ─────────────── */

test('AC-6 the pubkeys, the customer id and the file name reach the driver as parameters, the id as a Neo4j integer, and no query text holds them', () => {
  const problems = [];
  const within = driverCalls(newRun('warm start, owner within reach'), 'owner within reach');
  const update = driverCalls(newRun('update'), 'update');
  const want = [
    ['customer scores', within[0], { customerId: int(ID) }],
    ['owner reachable', within[1], { customerPubkey: CUSTOMER_PK, ownerPubkey: OWNER_PK }],
    ["owner's scores", within[2], {}],
    ['update', update[0], { file: UPDATE_FILE, customerId: int(ID) }],
  ];
  for (const [what, c, params] of want) {
    if (!c || !c.cypher) { problems.push(`${what}: no call`); continue; }
    if (show(c.params || {}) !== show(params)) problems.push(`${what}: the parameters are ${show(c.params)}, expected ${show(params)}`);
    for (const v of [CUSTOMER_PK, OWNER_PK, NAME, 'graperank_updates_']) if (c.cypher.includes(v)) problems.push(`${what}: the query text holds ${v.slice(0, 20)}`);
    if (/customer_id:\s*\d/.test(c.cypher)) problems.push(`${what}: the query text holds the customer id`);
  }
  assert(problems.length === 0, list(problems));
});

test("AC-6 a customer id that isn't 1 to 15 digits sends no read and no write", () => {
  const problems = [];
  for (const bad of ['7x', '-1', '', '1234567890123456']) {
    const warm = runCase(caseById('warm start, own scores'), { args: [CUSTOMER_PK, bad, NAME, 'warmStart'] });
    const wc = warm.driverCalls || [];
    if (wc.some((k) => k.cypher && /NostrUserWotMetricsCard/.test(k.cypher))) problems.push(`${show(bad)}: the customer's read was sent`);
    if (!`${warm.stdout}${warm.stderr}`.split(NL).includes('Warm start failed, falling back to cold start: customer scores failed: unexpected')) problems.push(`${show(bad)}: the warm start's line is missing: ${show(warm.stdout.slice(-300) + warm.stderr.slice(-300))}`);
    if (warm.status !== 0) problems.push(`${show(bad)}: initializeScorecards exited ${warm.status}`);
    if (!fs.existsSync(path.join(warm.root, `var/lib/brainstorm/algos/personalizedGrapeRank/tmp/${NAME}/scorecards_init.json`))) problems.push(`${show(bad)}: no scorecards_init.json`);
    const up = runCase(caseById('update'), { args: [CUSTOMER_PK, bad, NAME] });
    const uc = up.driverCalls || [];
    if (uc.some((k) => k.fn === 'writeCypher' || k.fn === 'writeStatements')) problems.push(`${show(bad)}: the update was sent`);
    if (up.status !== 1) problems.push(`${show(bad)}: updateNeo4jWithApoc exited ${up.status}`);
    if (!up.stdout.includes('Error executing APOC update: apoc score update failed: unexpected')) problems.push(`${show(bad)}: the update's line is missing: ${show(up.stdout.slice(-300) + up.stderr.slice(-300))}`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-7 ─────────────── */

test('AC-7 the update is one writeCypher call with no transaction config, and its text with the values written in is the statement the old code wrote, without its semicolon', () => {
  const run = newRun('update');
  const calls = driverCalls(run, 'update');
  assert(show(fnsOf(calls)) === show(['writeCypher', 'closeDriver']), `the calls: ${show(fnsOf(calls))}`);
  const c = calls[0];
  assert(c.txConfig === undefined, `the transaction config: ${show(c.txConfig)}`);
  // The procedure's config hands APOC a `params` map, once; every $name in its two statements, which are strings the
  // outer query's parameters don't reach, is a key of that map, and every value of the map a parameter the driver sent.
  const PARAMS_ENTRY = /,\s*params:\s*\{file: \$file, customerId: \$customerId\}/g;
  const paramsEntries = c.cypher.match(PARAMS_ENTRY) || [];
  assert(paramsEntries.length === 1, `the procedure's config holds ${paramsEntries.length} params entries, expected 1: ${show(c.cypher)}`);
  const strings = [...c.cypher.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
  assert(strings.length === 2, `the procedure is given ${strings.length} statement strings, expected 2`);
  const keys = [...paramsEntries[0].matchAll(/(\w+):\s*\$(\w+)/g)];
  const mapKeys = new Set(keys.map((k) => k[1]));
  const inStrings = [...new Set(strings.flatMap((t) => [...t.matchAll(/\$(\w+)/g)].map((m) => m[1])))];
  assert(show(inStrings) === show(['file', 'customerId']), `the statements name ${show(inStrings)}`);
  for (const name of inStrings) assert(mapKeys.has(name), `$${name} in a statement is not a key of params ${show([...mapKeys])}`);
  for (const [, , value] of keys) assert(Object.prototype.hasOwnProperty.call(c.params || {}, value), `params' $${value} is not a parameter the driver sent: ${show(c.params)}`);
  const written = c.cypher
    .replace(PARAMS_ENTRY, '')
    .replace('apoc.load.json($file)', `apoc.load.json('${UPDATE_FILE}')`)
    .replace('{customer_id: $customerId}', `{customer_id: ${ID}}`);
  const oldFile = `var/lib/brainstorm/algos/personalizedGrapeRank/tmp/${NAME}/updateNeo4j.cypher`;
  const was = fixture().runs.update.files[oldFile];
  assert(typeof was === 'string', 'the fixture has no statement the old code wrote');
  // Without its trailing semicolon, which cypher-shell read as the end of a statement; the driver is given one statement.
  assert(!/;\s*$/.test(c.cypher), 'the statement sent ends with a semicolon');
  assert(written === was.replace(/;\s*$/, ''), `now, with the values written in:\n${written}\n        before:\n${was}`);
  assert(!Object.keys(run.files).some((rel) => CHANGED_FILE.test(rel)), 'updateNeo4j.cypher is still written');
  const out = entries(run.stdout, run.root, 'apoc');
  const row = Object.fromEntries(Object.entries(APOC_ROW).map(([k, v]) => [k, v && v.$int !== undefined ? Number(v.$int) : v]));
  if (!out.includes(`<time>: Cypher command: ${c.cypher}`)) throw new Error(`no Cypher command line holding the statement sent: ${show(out.filter((e) => /Cypher command/.test(e)))}`);
  if (!out.includes(`<time>: Result: ${JSON.stringify(row)}`)) throw new Error(`no Result line holding the row: ${show(out.filter((e) => /Result/.test(e)))}`);
});

/* ─────────────── AC-8 ─────────────── */

const FAILURE_RUNS = {};
/** Each failure kind at each place, run once: { 'customer|unreachable': run, … }. */
function failureRuns() {
  if (Object.keys(FAILURE_RUNS).length) return FAILURE_RUNS;
  for (const kind of Object.keys(SD.KINDS)) {
    FAILURE_RUNS[`customer|${kind}`] = runCase(caseById('warm start, own scores'), { extraRules: [{ match: PICK.customer, fail: kind }] });
    FAILURE_RUNS[`reachable|${kind}`] = runCase(caseById('warm start, owner within reach'), { extraRules: [{ match: PICK.reachable, fail: kind }] });
    FAILURE_RUNS[`owner|${kind}`] = runCase(caseById('warm start, owner within reach'), { extraRules: [{ match: PICK.owner, fail: kind }] });
    FAILURE_RUNS[`apoc|${kind}`] = runCase(caseById('update'), { extraRules: [{ match: PICK.apoc, fail: kind }] });
  }
  return FAILURE_RUNS;
}

test('AC-8 in every case the last driver call is closeDriver, and the script ends', () => {
  const problems = [];
  const all = [...CASES.map((c) => [c.id, newRun(c.id)]), ...Object.entries(failureRuns())];
  for (const [id, r] of all) {
    if (r.status === null) { problems.push(`${id}: the script did not end (${r.signal})`); continue; }
    const calls = r.driverCalls;
    if (!Array.isArray(calls) || !calls.length) { problems.push(`${id}: no driver call was recorded`); continue; }
    if (calls[calls.length - 1].fn !== 'closeDriver') problems.push(`${id}: the last driver call is ${calls[calls.length - 1].fn}`);
    if (calls.filter((k) => k.fn === 'closeDriver').length !== 1) problems.push(`${id}: closeDriver ran ${calls.filter((k) => k.fn === 'closeDriver').length} times`);
  }
  assert(problems.length === 0, list(problems));
});

test("AC-8 the stand-in holds a script that never closes the driver, and lets one that closes it end", () => {
  const dir = path.join(TMP, 'hold');
  fs.mkdirSync(dir, { recursive: true });
  const scenario = path.join(dir, 'sd.json');
  fs.writeFileSync(scenario, JSON.stringify({ rules: [], record: path.join(dir, 'calls.json') }));
  const env = { ...process.env, SDRIVER_SCENARIO: scenario };
  const open = spawnSync(process.execPath, ['-r', SD_FILE, '-e', `require(${show(DRIVER_HELPER)}).runCypher('RETURN 1')`], { env, encoding: 'utf8', timeout: 2500 });
  assert(open.status === null, `a script that never closes the driver ended (exit ${open.status})`);
  const closed = spawnSync(process.execPath, ['-r', SD_FILE, '-e', `const d = require(${show(DRIVER_HELPER)}); d.runCypher('RETURN 1').then(() => d.closeDriver())`], { env, encoding: 'utf8', timeout: 10000 });
  assert(closed.status === 0, `a script that closes the driver did not end cleanly (exit ${closed.status}, ${closed.signal}): ${closed.stderr.slice(-300)}`);
});

test('AC-8 neither file calls process.exit', () => {
  const found = FILES.filter((rel) => /process\.exit\s*\(/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8')));
  assert(found.length === 0, `process.exit in ${found.join(', ')}`);
});

/** The lines of a run's stderr that start with a prefix. */
const linesStarting = (text, prefix) => text.split(NL).filter((l) => l.startsWith(prefix));

test("AC-8 initializeScorecards: when main's catch runs (no customer folder), the script exits 1 with its line and closes the driver after setting the exit code", () => {
  const r = runCase({ ...caseById('warm start, own scores'), noFolder: true });
  const problems = [];
  if (r.status !== 1) problems.push(`exit ${r.status}, expected 1`);
  const lines = linesStarting(r.stderr, 'Error initializing scorecards: ');
  if (lines.length !== 1) problems.push(`${lines.length} "Error initializing scorecards:" lines on stderr: ${show(r.stderr.slice(-400))}`);
  if (linesStarting(r.stderr, '[failure] ').length) problems.push(`a [failure] line: ${show(r.stderr.slice(-400))}`);
  const calls = r.driverCalls || [];
  if (show(fnsOf(calls)) !== show(['streamCypher', 'closeDriver'])) problems.push(`the driver calls: ${show(fnsOf(calls))}`);
  else if (calls[1].exitCode !== 1) problems.push(`the exit code when the driver was closed: ${show(calls[1].exitCode)}, expected 1`);
  if (Object.keys(r.files).some((rel) => rel.endsWith('scorecards_init.json'))) problems.push('scorecards_init.json was written');
  assert(problems.length === 0, list(problems));
});

test('AC-8 updateNeo4jWithApoc: when main rejects (its log folder cannot be made), the script exits 1 with one fixed line and closes the driver after it', () => {
  const r = runCase(caseById('update'), { csiExtra: [{ cypher: false, match: '^mkdir -p ', fail: 'exit', stderr: 'mkdir: cannot create directory\n' }] });
  const problems = [];
  if (r.status !== 1) problems.push(`exit ${r.status}, expected 1`);
  const lines = linesStarting(r.stderr, '[failure] apoc score update: ');
  if (lines.length !== 1) problems.push(`${lines.length} "[failure] apoc score update:" lines on stderr: ${show(r.stderr.slice(-400))}`);
  else if (/mkdir|Command failed|var\/log/.test(lines[0])) problems.push(`the line holds the command: ${show(lines[0])}`);
  if (/Command failed/.test(`${r.stdout}${r.stderr}`)) problems.push(`the output holds the command's error: ${show(r.stderr.slice(-400))}`);
  const calls = r.driverCalls || [];
  if (show(fnsOf(calls)) !== show(['closeDriver'])) problems.push(`the driver calls: ${show(fnsOf(calls))}`);
  else if (calls[0].exitCode !== 1) problems.push(`the exit code when the driver was closed: ${show(calls[0].exitCode)}, expected 1 (fail runs before the close)`);
  assert(problems.length === 0, list(problems));
});

test("AC-8 a failed close is logged as one fixed line, leaves the exit code, and shows nothing of the close's error", () => {
  const problems = [];
  const runs = [
    ['initializeScorecards', runCase(caseById('warm start, own scores'), { closeFails: true }), 0],
    ['updateNeo4jWithApoc', runCase(caseById('update'), { closeFails: true }), 0],
    ['updateNeo4jWithApoc, the update failing', runCase(caseById('update'), { closeFails: true, extraRules: [{ match: PICK.apoc, fail: 'database error' }] }), 1],
  ];
  for (const [id, r, status] of runs) {
    if (r.status !== status) problems.push(`${id}: exit ${r.status}, expected ${status}`);
    const lines = linesStarting(r.stderr, '[failure] close the driver: ');
    if (lines.length !== 1) problems.push(`${id}: ${lines.length} "[failure] close the driver:" lines: ${show(r.stderr.slice(-400))}`);
    if (/Unhandled|unhandled|Node\.js v\d/.test(`${r.stdout}${r.stderr}`)) problems.push(`${id}: an unhandled rejection: ${show(r.stderr.slice(-400))}`);
    const calls = r.driverCalls || [];
    if (!calls.length || calls[calls.length - 1].fn !== 'closeDriver') problems.push(`${id}: the last driver call is not closeDriver: ${show(fnsOf(calls))}`);
    for (const l of leaks(r)) problems.push(`${id}: ${l}`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── AC-9 ─────────────── */

test("AC-9 initializeScorecards: each failure kind at each read falls back to a cold start with a fixed line, exit 0, and nothing of the driver's error", () => {
  const problems = [];
  const initFile = `var/lib/brainstorm/algos/personalizedGrapeRank/tmp/${NAME}/scorecards_init.json`;
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    const at = {
      customer: { line: `Warm start failed, falling back to cold start: customer scores failed: ${k.reason}`, error: `customer scores failed: ${k.reason}` },
      reachable: { line: `shortestPath query failed: owner reachable failed: ${k.reason}`, error: null },
      owner: { line: `Warm start failed, falling back to cold start: owner scores failed: ${k.reason}`, error: `owner scores failed: ${k.reason}` },
    };
    for (const [where, want] of Object.entries(at)) {
      const r = failureRuns()[`${where}|${kind}`];
      const id = `${where}, ${kind}`;
      if (r.status !== 0) problems.push(`${id}: exit ${r.status}`);
      if (!`${r.stdout}${r.stderr}`.split(NL).includes(want.line)) problems.push(`${id}: no line ${show(want.line)} in ${show((r.stdout + r.stderr).slice(-400))}`);
      const init = r.files[initFile] ? JSON.parse(r.files[initFile]) : null;
      const cold = init && Object.entries(init).every(([pk, v]) => (pk === CUSTOMER_PK ? show(v) === show([1, 1, 1, 9999]) : show(v) === show([0, 0, 0, 0])));
      if (!cold) problems.push(`${id}: scorecards_init.json is not a cold start: ${show(init)}`);
      const ev = (r.files['log/taskQueue/events.jsonl'] || '').split(NL).filter(Boolean).map((l) => JSON.parse(l)).find((e) => e.metadata && e.metadata.step === 'initialize_scorecards_summary');
      if (!ev) problems.push(`${id}: no summary event`);
      else if (ev.metadata.warm_start_error !== want.error) problems.push(`${id}: warm_start_error is ${show(ev.metadata.warm_start_error)}, expected ${show(want.error)}`);
      for (const l of leaks(r)) problems.push(`${id}: ${l}`);
    }
  }
  assert(problems.length === 0, list(problems));
});

test("AC-9 updateNeo4jWithApoc: each failure kind exits 1 with fixed lines, and nothing of the driver's error in any output or file", () => {
  const problems = [];
  const logFile = `var/log/brainstorm/customers/${NAME}/updateNeo4jWithApoc.log`;
  for (const [kind, k] of Object.entries(SD.KINDS)) {
    const r = failureRuns()[`apoc|${kind}`];
    const id = `update, ${kind}`;
    if (r.status !== 1) problems.push(`${id}: exit ${r.status}`);
    const out = entries(r.stdout, r.root, 'apoc');
    const log = r.files[logFile] ? entries(r.files[logFile], r.root, 'apoc') : [];
    for (const line of [`<time>: Error executing APOC update: apoc score update failed: ${k.reason}`, `<time>: Error updating Neo4j: apoc score update failed: ${k.reason}`]) {
      if (!out.includes(line)) problems.push(`${id}: stdout has no ${show(line)}`);
      if (!log.includes(line)) problems.push(`${id}: the log file has no ${show(line)}`);
    }
    for (const l of leaks(r)) problems.push(`${id}: ${l}`);
  }
  assert(problems.length === 0, list(problems));
});

/* ─────────────── edge cases ─────────────── */

test('edge: a score row with no pubkey is skipped, and hops read as an integer, a number, null or absent', () => {
  const problems = [];
  const own = runCase(caseById('warm start, own scores'), { extraRules: [{ match: PICK.customer, rows: [{ pubkey: null, influence: 1, average: 1, confidence: 1, input: 1 }, ...CUSTOMER_ROWS.slice(0, 1)] }] });
  if (!own.stdout.includes('Warm start: loaded 1 existing scores from Neo4j (source=self)')) problems.push(`a null pubkey counted: ${show(own.stdout.slice(0, 400))}`);
  const hops = [[int(2), 'owner is 2 hop(s) downstream'], [2, 'owner is 2 hop(s) downstream'], [null, 'owner not within 3 hops'], [undefined, 'owner not within 3 hops']];
  for (const [h, line] of hops) {
    const row = h === undefined ? {} : { hops: h };
    const r = runCase(caseById('warm start, owner within reach'), { extraRules: [{ match: PICK.reachable, rows: [row] }] });
    if (!r.stdout.includes(line)) problems.push(`hops ${show(h)}: no line holding ${show(line)}: ${show(r.stdout.slice(0, 400))}`);
  }
  assert(problems.length === 0, list(problems));
});

test('edge: a score row whose pubkey is an empty string is skipped, and a score given as a string is read as its number', () => {
  const problems = [];
  const rows = [{ pubkey: '', influence: 1, average: 1, confidence: 1, input: 1 }, { pubkey: R1, influence: '0.5', average: 0.4, confidence: '0.3', input: 2 }];
  const r = runCase(caseById('warm start, own scores'), { extraRules: [{ match: PICK.customer, rows }] });
  if (!r.stdout.includes('Warm start: loaded 1 existing scores from Neo4j (source=self)')) problems.push(`an empty pubkey counted: ${show(r.stdout.slice(0, 400))}`);
  const init = r.files[`var/lib/brainstorm/algos/personalizedGrapeRank/tmp/${NAME}/scorecards_init.json`];
  const card = init ? JSON.parse(init)[R1] : null;
  if (show(card) !== show([0.5, 0.4, 0.3, 2])) problems.push(`the ratee's card is ${show(card)}, expected [0.5,0.4,0.3,2]`);
  assert(problems.length === 0, list(problems));
});

test("edge: the customer is the owner and a conf value is empty, so the owner's scores are not read", () => {
  const c = caseById('warm start, the customer is the owner');
  const r = runCase({ ...c, conf: { ...c.conf, NEO4J_PASSWORD: '' } });
  const problems = [];
  if (r.status !== 0) problems.push(`exit ${r.status}`);
  if (show(fnsOf(r.driverCalls || [])) !== show(['closeDriver'])) problems.push(`the driver calls: ${show(fnsOf(r.driverCalls || []))}`);
  if (!r.stdout.includes('Warm start: customer is the owner; loaded 0 scores from NostrUser (source=owner)')) problems.push(`no line for the owner's scores: ${show(r.stdout.slice(0, 400))}`);
  if (!r.stdout.includes('Successfully created scorecards_init.json')) problems.push('the script did not run to its end');
  assert(problems.length === 0, list(problems));
});

/* ─────────────── recording what the old code gave ─────────────── */

/** Run every case on the code before the change and write the fixture. Refuses once the scripts left cypher-shell. */
function recordBefore() {
  for (const rel of FILES) {
    if (!/lib\/cypher-shell/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) throw new Error(`${rel} no longer runs cypher-shell: the fixture records the code before story 25`);
  }
  setUp();
  try {
    const story13 = JSON.parse(fs.readFileSync(STORY13_FIXTURE, 'utf8')).sites;
    const ids = ['initializeScorecards own scores', 'initializeScorecards owner reachable', "initializeScorecards owner's scores", 'updateNeo4jWithApoc file'];
    const sites = Object.fromEntries(ids.map((id) => [id, story13[id]]));
    const recorded = {};
    for (const c of CASES) {
      const r = runCase(c, { old: true });
      const cypherCalls = r.csiCalls.filter((k) => k.cypher).length;
      recorded[c.id] = { ...normalized(r, c.script), cypherShellCalls: cypherCalls };
    }
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, `${JSON.stringify({
      recorded: 'against the code before story security-auth-exposure #25, by recordBefore() in test/customer-graperank-on-the-driver.test.js; sites copied from test/fixtures/one-helper-runs-cypher-shell/before.json',
      sites,
      runs: recorded,
    }, null, 2)}\n`);
    console.log(`recorded ${CASES.length} runs to ${path.relative(ROOT, FIXTURE)}`);
  } finally {
    tearDown();
  }
}

/* ─────────────── Run ─────────────── */

async function run() {
  console.log('\n--- customer GrapeRank scripts on the Bolt driver (epic security-auth-exposure, Story 25) ---');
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
  console.log(`\ncustomer-graperank-on-the-driver: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  if (process.argv.includes('--record-before')) {
    recordBefore();
  } else {
    process.exitCode = 1;
    run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
  }
}

module.exports = { run };
