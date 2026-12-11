'use strict';
/**
 * Story security-auth-exposure #14: a failure answer is a fixed sentence. The converted handlers (AC-3, AC-4, AC-5,
 * AC-7, AC-8).
 *   Story: engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md
 *   Plan:  engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md
 *
 * Each route in the story's site list is called through the real routes (test/helpers/failureWalkChild.js, walking
 * only those routes), once for each kind of child failure, with stderr and without. Its answer must keep the status
 * code and body keys the unchanged code gives (recorded in test/fixtures/failure-answers/answers-before.json), hold
 * no marker, no "Command failed" and no stack frame, and its text must be the same whatever failed: a fixed sentence,
 * with any reason from the closed list. Nothing logged during the run holds the marker.
 *
 * AC-8: with every child process answering sample output, each answer equals the one the unchanged code gives, but for
 * the two exceptions the story names: the signed-in kind 10040 publish no longer answers the script's stdout, and the
 * point-of-view sync answers output only to the owner's side.
 *
 * AC-5: a stored Assistant key that fails its checksum, and one of the wrong length, are never quoted.
 *
 * To record the fixture from unchanged code: node test/failure-answers-handlers.test.js --record
 *
 * Stack-free: no Neo4j, no strfry, no network.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { marker, runWalk, traces, cleanUp, CONF_READ, ROOT } = require('./helpers/failureAnswers');
const { KINDS } = require('./helpers/failingChildProcess');
const WALK = require('./failure-answers-walk.test.js');

const nostr = require(path.join(ROOT, 'node_modules/nostr-tools'));
const FIXTURE = path.join(ROOT, 'test/fixtures/failure-answers/answers-before.json');
const RECORD = process.argv.includes('--record');
const NL = '\n';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

const WHO = WALK.WHO;
// The Architecture's list: the fixture holds these routes' answers from the unchanged code.
const SITE_ROUTES = WALK.ARCHITECTURE_ROUTES;
const MARK = marker();
const OUT = `So${crypto.randomBytes(8).toString('hex')}`;

/** The closed list of reasons (ADR 0008 Decision 3), as the helper exports it: one pattern for the code and the tests. */
const { REASON } = require(path.join(ROOT, 'src/lib/answer-failure.js'));
const REASON_IN_TEXT = new RegExp(`\\b${REASON.source.replace(/^\^/, '').replace(/\$$/, '')}\\b`, 'g');

/** The sign-in check with a request body of each type (AC-4). */
const SIGN_IN_BODIES = { number: 1, array: ['x'], object: { a: 1 }, boolean: true };
const SIGN_IN = Object.entries(SIGN_IN_BODIES).map(([type, pubkey]) => ({
  key: `POST /api/auth/verify with a ${type} pubkey`, route: 'POST /api/auth/verify', method: 'POST', path: '/api/auth/verify', body: { pubkey }, as: 'public',
}));
const POV = WALK.INPUTS['POST /api/strfry/negentropy-sync'].body;
const OWNER_POV = { key: 'POST /api/strfry/negentropy-sync as owner', route: 'POST /api/strfry/negentropy-sync', method: 'POST', path: '/api/strfry/negentropy-sync', body: POV, as: 'owner' };

/** The two success answers the story changes (AC-8's exceptions): the stdout they may no longer hold. */
const NO_LONGER_ANSWERS_STDOUT = new Set([
  'POST /api/publish-signed-kind10040 as signed-in',
  'POST /api/strfry/negentropy-sync as signed-in',
]);

/**
 * event-check's success answer as the Bolt driver gives it (story security-auth-exposure #22, AC-11). In the success run
 * every child answers two lines of sample text and the walk's driver answers no rows. On cypher-shell the Neo4j read was
 * a child, whose text parsed into a row with no id, so the answer was missing_from_strfry with neo4j {created_at: null};
 * on the driver the read finds nothing, so the answer is not_found. Same keys, same status.
 */
const DRIVER_NOW_READS = new Set([
  'GET /api/neo4j/event-check as public',
  'GET /api/neo4j/event-check as signed-in',
]);

/**
 * Success answers left as they are (story 14, Where the code differs). Their failure answers are converted; what they
 * answer when the program succeeds is not judged here.
 *   HOST_STATE_SUCCESS  reads that answer host state by design; queued for the owner's decision
 *   CLASS_B_SUCCESS     a parser's message about the program's output, Class B: story 20
 * Each maps a route to the field that holds the program's output.
 */
const HOST_STATE_SUCCESS = {
  'GET /api/strfry/router-status': ['router', 'process', 'detail'],
  'GET /api/service-management/logs': ['logs'],
};
const CLASS_B_SUCCESS = {
  'GET /api/strfry-stats': ['error'],
};

/* ─────────────── what an answer looks like, for the fixture ─────────────── */

function parsed(text) {
  try { return { json: JSON.parse(text) }; } catch { return { json: null }; }
}
function keysOf(text) {
  if (!text) return '(empty)';
  const { json } = parsed(text);
  if (json === null) return '(text)';
  if (typeof json !== 'object' || Array.isArray(json)) return `(${Array.isArray(json) ? 'array' : typeof json})`;
  return Object.keys(json).sort().join(',');
}
/** An answer with the run's own values replaced, so two runs of unchanged code give the same text. */
function normal(text) {
  let t = String(text || '');
  const names = { SIGNED_IN: WHO.SIGNED_IN, OWNER: WHO.OWNER };
  for (const [who, p] of Object.entries(names)) {
    for (const [k, v] of [['pubkey', p.pubkey], ['npub', p.npub], ['assistant', p.assistant.pubkey], ['assistant npub', p.assistant.npub]]) t = t.split(v).join(`<${who} ${k}>`);
  }
  for (const [who, p] of Object.entries(names)) {
    // a short form, as in a name made from a key's first or last characters
    for (const [k, v] of [['pubkey', p.pubkey], ['assistant', p.assistant.pubkey]]) t = t.split(v.slice(0, 8)).join(`<${who} ${k} start>`).split(v.slice(0, 6)).join(`<${who} ${k} start>`).split(v.slice(-6)).join(`<${who} ${k} end>`);
  }
  t = t.split(OUT).join('<OUT>').split(MARK.text).join('<MARK>').split(MARK.core).join('<MARK>');
  t = t.replace(/\bSo[0-9a-f]{4,15}\b/g, '<OUT>'); // the sample output, cut short by a parser's message
  t = t.replace(/\/(?:private\/)?var\/folders\/[^"\s]+?failure-answers-[A-Za-z0-9]+/g, '<dir>').replace(/\/tmp\/failure-answers-[A-Za-z0-9]+/g, '<dir>');
  t = t.replace(/\b[0-9a-f]{128}\b/g, '<sig>').replace(/\b[0-9a-f]{64}\b/g, '<hex>');
  t = t.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z/g, '<date>').replace(/\b1[7-9]\d{8,11}\b/g, '<time>');
  t = t.replace(/"(?:ms|duration|durationMs|elapsed|elapsedMs|took)":\d+/g, '"$1":<n>');
  return t;
}
/** Every string in a JSON answer, by its path. */
function strings(value, at = '', out = {}) {
  if (typeof value === 'string') out[at || '.'] = value;
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) strings(v, `${at}.${k}`, out);
  return out;
}

/* ─────────────── the runs ─────────────── */

async function inBatches(jobs, size) {
  const out = [];
  for (let i = 0; i < jobs.length; i += size) out.push(...await Promise.all(jobs.slice(i, i + size).map((j) => j())));
  return out;
}

const VARIANTS = [];
for (const kind of KINDS) for (const stderr of [true, false]) VARIANTS.push({ kind, stderr, name: `${kind}${stderr ? '' : ', no stderr'}` });

let RUNS = null;
async function runs() {
  if (RUNS) return RUNS;
  const base = { people: WHO, marker: MARK.text, walk: true, only: SITE_ROUTES, inputs: WALK.INPUTS, timeoutMs: 4000 };
  const failing = VARIANTS.map((v) => () => runWalk({ ...base, kind: v.kind, stderr: v.stderr, rules: [CONF_READ], requests: [...SIGN_IN, OWNER_POV] }).then((r) => ({ ...v, ...r })));
  const success = () => runWalk({ ...base, kind: 'exit', stderr: true, rules: [CONF_READ, { match: '.', stdout: `${OUT} line one\n${OUT} line two\n` }], requests: [OWNER_POV] }).then((r) => ({ name: 'success', ...r }));
  const all = await inBatches([...failing, success], 5);
  RUNS = { failing: all.slice(0, failing.length), success: all[all.length - 1] };
  for (const r of all) {
    if (!r.data) throw new Error(`the ${r.name} run wrote no result (exit ${r.status}): ${r.stderr.slice(0, 400)}`);
    if (r.data.registerError) throw new Error(`register(app) failed in the ${r.name} run: ${r.data.registerError}`);
    cleanUp(r.dir);
  }
  return RUNS;
}

function record(r) {
  const failure = {};
  for (const run of r.failing) {
    for (const x of run.data.results) {
      failure[x.key] = failure[x.key] || {};
      failure[x.key][run.name] = { status: x.status, keys: keysOf(x.body) };
    }
  }
  const success = {};
  for (const x of r.success.data.results) success[x.key] = { status: x.status, keys: keysOf(x.body), body: normal(x.body) };
  return { note: 'Recorded from the unchanged code by node test/failure-answers-handlers.test.js --record. Status code and body keys of each failure answer; each success answer with the run\'s own values replaced.', failure, success };
}

let BEFORE = null;
function before() {
  if (!BEFORE) {
    assert(fs.existsSync(FIXTURE), 'test/fixtures/failure-answers/answers-before.json is missing: record it from the unchanged code with --record');
    BEFORE = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  }
  return BEFORE;
}

/* ─────────────── AC-3, AC-4, AC-7: failure answers ─────────────── */

test('the runs cover every site-list route and the sign-in check, in every variant', async () => {
  const r = await runs();
  for (const run of r.failing) {
    const routes = new Set(run.data.results.map((x) => x.route));
    const missing = SITE_ROUTES.filter((s) => !routes.has(s));
    assert(missing.length === 0, `${run.name}: not called: ${missing.join(', ')}`);
    assert(run.data.results.filter((x) => x.route === 'POST /api/auth/verify').length === SIGN_IN.length, `${run.name}: the sign-in check was not called with each body`);
  }
});

test('AC-3 each failure answer keeps the status code it has today', async () => {
  const r = await runs();
  const was = before().failure;
  const bad = [];
  for (const run of r.failing) {
    for (const x of run.data.results) {
      const old = (was[x.key] || {})[run.name];
      if (!old) bad.push(`${x.key} (${run.name}): not in the fixture`);
      else if (old.status !== x.status) bad.push(`${x.key} (${run.name}): ${x.status}, was ${old.status}`);
    }
  }
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('AC-3 each failure answer keeps the body keys it has today (a stack key may go)', async () => {
  const r = await runs();
  const was = before().failure;
  const bad = [];
  for (const run of r.failing) {
    for (const x of run.data.results) {
      const old = (was[x.key] || {})[run.name];
      if (!old) continue;
      const now = keysOf(x.body);
      const oldKeys = old.keys.split(',').filter((k) => k !== 'stack').join(',');
      if (now !== old.keys && now !== oldKeys) bad.push(`${x.key} (${run.name}): ${now}, was ${old.keys}`);
    }
  }
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('AC-3 no failure answer holds the marker, "Command failed" or a stack frame, at any status', async () => {
  const r = await runs();
  const bad = [];
  for (const run of r.failing) {
    for (const x of run.data.results) {
      const found = traces(x.body, MARK.core);
      if (found.length) bad.push(`${x.key} (${run.name}, ${x.status}): ${found.join(', ')}`);
    }
  }
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

// Compared among the answers of one status: where a route already answers a missing program and a program that exited
// non-zero with different statuses (a search whose grep found nothing, a header that was not found), those are
// different outcomes, and AC-3's first check holds each status to the one it had.
test('AC-3 each answer\'s text is the same whatever failed: a fixed sentence, any reason from the closed list', async () => {
  const r = await runs();
  const seen = {};
  const bad = [];
  for (const run of r.failing) {
    for (const x of run.data.results) {
      const { json } = parsed(x.body);
      if (!json || typeof json !== 'object') continue;
      for (const [at, s] of Object.entries(strings(json))) {
        if (/(^|\.)reason$/.test(at) && !REASON.test(s)) bad.push(`${x.key} (${run.name}): ${at} is "${s.slice(0, 80)}", not a reason from the closed list`);
        const fixed = normal(s).replace(REASON_IN_TEXT, '<reason>');
        const k = `${x.key} (${x.status}) ${at}`;
        seen[k] = seen[k] || new Map();
        seen[k].set(fixed, run.name);
      }
    }
  }
  for (const [k, texts] of Object.entries(seen)) {
    if (texts.size > 1) bad.push(`${k}: ${texts.size} different texts, e.g. ${[...texts.entries()].slice(0, 2).map(([t, n]) => `(${n}) "${t.slice(0, 90)}"`).join(' / ')}`);
  }
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('AC-4 the sign-in check answers a fixed sentence for a request body of any type', async () => {
  const r = await runs();
  const texts = new Set();
  for (const run of r.failing) {
    for (const x of run.data.results.filter((y) => y.route === 'POST /api/auth/verify')) {
      assert(traces(x.body).length === 0, `${x.key}: ${traces(x.body).join(', ')} in ${x.body.slice(0, 200)}`);
      const { json } = parsed(x.body);
      assert(json && !('stack' in json), `${x.key}: the answer holds a stack key: ${x.body.slice(0, 200)}`);
      texts.add(JSON.stringify(json));
    }
  }
  assert(texts.size === 1, `the sign-in check answers ${texts.size} different bodies: ${[...texts].slice(0, 3).join(' / ')}`);
});

test('AC-7 nothing logged during the failure runs holds the marker', async () => {
  const r = await runs();
  const bad = [];
  for (const run of r.failing) {
    for (const x of run.data.results) {
      if (x.output.includes(MARK.core)) bad.push(`${x.key} (${run.name}): ${(x.output.split(NL).find((l) => l.includes(MARK.core)) || '').split(MARK.text).join('<marker>').slice(0, 150)}`);
    }
    if (run.data.unscoped.includes(MARK.core)) bad.push(`${run.name}: output outside any request`);
  }
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

/* ─────────────── AC-8: success answers ─────────────── */

test('AC-8 with every child answering sample output, each answer equals the unchanged code\'s', async () => {
  const r = await runs();
  const was = before().success;
  const bad = [];
  for (const x of r.success.data.results) {
    if (NO_LONGER_ANSWERS_STDOUT.has(x.key) || DRIVER_NOW_READS.has(x.key)) continue;
    const old = was[x.key];
    if (!old) { bad.push(`${x.key}: not in the fixture`); continue; }
    if (old.status !== x.status) bad.push(`${x.key}: status ${x.status}, was ${old.status}`);
    else if (old.body !== normal(x.body)) bad.push(`${x.key}: the body changed:${NL}            now ${normal(x.body).slice(0, 160)}${NL}            was ${old.body.slice(0, 160)}`);
  }
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('AC-8 exception: event-check reads Neo4j through the driver, which finds no node, so it answers not_found (story 22)', async () => {
  const r = await runs();
  for (const key of DRIVER_NOW_READS) {
    const x = r.success.data.results.find((y) => y.key === key);
    assert(x, `${key}: not called`);
    const old = before().success[key];
    assert(old && old.status === x.status && old.keys === keysOf(x.body), `${key}: status ${x.status} and keys ${keysOf(x.body)}, was ${old && old.status} and ${old && old.keys}`);
    const want = { ...JSON.parse(old.body), status: 'not_found', needsUpdate: false, neo4j: null, strfry: null };
    assert(normal(x.body) === JSON.stringify(want), `${key}: the body is ${normal(x.body).slice(0, 200)}, expected ${JSON.stringify(want)}`);
  }
});

test('AC-8 exception: the signed-in kind 10040 publish no longer answers the script\'s stdout', async () => {
  const r = await runs();
  const x = r.success.data.results.find((y) => y.key === 'POST /api/publish-signed-kind10040 as signed-in');
  assert(x, 'not called');
  assert(!x.body.includes(OUT), `the answer holds the script's stdout: ${normal(x.body).slice(0, 200)}`);
  const old = before().success[x.key];
  assert(old && old.status === x.status, `status ${x.status}, was ${old && old.status}`);
});

let PUBLISHED = null;
/** The kind 10040 publish with its script saying it published, so the success branch runs. */
async function publishedRun() {
  if (PUBLISHED) return PUBLISHED;
  const route = 'POST /api/publish-signed-kind10040';
  PUBLISHED = await runWalk({ people: WHO, marker: MARK.text, walk: true, only: [route], inputs: WALK.INPUTS, timeoutMs: 4000, kind: 'exit', stderr: true,
    rules: [CONF_READ, { match: 'brainstorm-create-and-publish-kind10040', stdout: `${OUT} line one\nEvent published successfully\n${OUT} line two\n` }, { match: '.', stdout: '' }] });
  cleanUp(PUBLISHED.dir);
  return PUBLISHED;
}

test('R13 the kind 10040 publish, when its script says it published, answers success without the script\'s output, and logs none of it', async () => {
  const r = await publishedRun();
  assert(r.data, `the run wrote no result (exit ${r.status}): ${r.stderr.slice(0, 300)}`);
  const x = r.data.results.find((y) => y.key === 'POST /api/publish-signed-kind10040 as signed-in');
  assert(x, 'not called');
  let body = null;
  try { body = JSON.parse(x.body); } catch { /* reported below */ }
  assert(x.status === 200 && body && body.success === true, `the success branch did not run: ${x.status} ${normal(x.body).slice(0, 200)}`);
  assert(!x.body.includes(OUT), `the answer holds the script's output: ${normal(x.body).slice(0, 200)}`);
  assert(!x.output.includes(OUT), `a log line holds the script's output: ${normal(x.output.split(NL).find((l) => l.includes(OUT)) || '').slice(0, 200)}`);
});

test('AC-8 exception: the point-of-view sync answers output to the owner\'s side only', async () => {
  const r = await runs();
  const signedIn = r.success.data.results.find((y) => y.key === 'POST /api/strfry/negentropy-sync as signed-in');
  const owner = r.success.data.results.find((y) => y.key === 'POST /api/strfry/negentropy-sync as owner');
  assert(signedIn && owner, 'not called both ways');
  assert(!signedIn.body.includes(OUT), `the signed-in answer holds the sync's output: ${normal(signedIn.body).slice(0, 200)}`);
  const old = before().success[owner.key];
  assert(old && old.body === normal(owner.body), `the owner's answer changed: ${normal(owner.body).slice(0, 200)}`);
});

test('the success answers left as they are still answer the program\'s output, unchanged, and are site-list routes', async () => {
  const r = await runs();
  const was = before().success;
  for (const [route, at] of Object.entries({ ...HOST_STATE_SUCCESS, ...CLASS_B_SUCCESS })) {
    assert(SITE_ROUTES.includes(route), `${route} is not in the story's site list`);
    const got = r.success.data.results.filter((x) => x.route === route);
    assert(got.length > 0, `${route}: not called`);
    for (const x of got) {
      const { json } = parsed(x.body);
      const value = at.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), json);
      assert(typeof value === 'string' && normal(value).includes('<OUT>'), `${x.key}: ${at.join('.')} no longer holds the program's output; move the route out of this list`);
      assert(was[x.key] && was[x.key].body === normal(x.body), `${x.key}: the answer changed: ${normal(x.body).slice(0, 160)}`);
    }
  }
});

/* ─────────────── AC-5: a stored key that can't be decoded ─────────────── */

function badKeys() {
  const nsec = nostr.nip19.nsecEncode(nostr.generateSecretKey());
  const flip = nsec[nsec.length - 1] === 'q' ? 'p' : 'q';
  return {
    'fails its checksum': `${nsec.slice(0, -1)}${flip}`,
    'is the wrong length': `${nsec}${'q'.repeat(32)}`,
  };
}
const inner = (nsec) => nsec.slice(8, 40);

/** The signed-in routes that read the caller's stored Assistant key and sign with it. */
const KEY_ROUTES = [
  'POST /api/assistant/publish-profile', 'POST /api/assistant/identification-tags/publish',
  'POST /api/assistant/outbox-relays/publish', 'POST /api/assistant/duty-menu/publish', 'POST /api/assistant/self-map',
];

let KEY_RUNS = null;
async function keyRuns() {
  if (KEY_RUNS) return KEY_RUNS;
  const keys = badKeys();
  KEY_RUNS = await Promise.all(Object.entries(keys).map(async ([how, nsec]) => {
    const people = JSON.parse(JSON.stringify(WHO));
    people.SIGNED_IN.assistant.privkey = nsec;
    // The writes-fail scenario, so each route reads what it needs before it reads the key.
    const r = await runWalk({ ...WALK.writesScenario(people, MARK.text), only: KEY_ROUTES });
    cleanUp(r.dir);
    return { how, nsec, ...r };
  }));
  return KEY_RUNS;
}

test('AC-5 the setup: each stored key fails to decode, quoting itself', () => {
  for (const [how, nsec] of Object.entries(badKeys())) {
    let message = '';
    try { nostr.nip19.decode(nsec); } catch (e) { message = e.message; }
    assert(message.includes(inner(nsec)), `a key that ${how} did not fail quoting itself: ${message}`);
  }
});

for (const route of KEY_ROUTES) {
  test(`AC-5 ${route} answers a fixed sentence, and neither the answer nor any log line quotes the key`, async () => {
    const runsByHow = await keyRuns();
    const bodies = new Set();
    for (const r of runsByHow) {
      assert(r.data && !r.data.registerError, `the run wrote no result: ${r.stderr.slice(0, 300)}`);
      const x = r.data.results.find((y) => y.route === route);
      assert(x, 'the route was not called');
      assert(!x.body.includes(inner(r.nsec)), `a key that ${r.how}: the answer quotes it: ${x.body.slice(0, 200)}`);
      const line = x.output.split(NL).find((l) => l.includes(inner(r.nsec)));
      assert(!line && !r.data.unscoped.includes(inner(r.nsec)), `a key that ${r.how}: a log line quotes it: ${String(line).split(r.nsec).join('<key>').slice(0, 160)}`);
      assert(traces(x.body).length === 0, `a key that ${r.how}: ${traces(x.body).join(', ')}`);
      bodies.add(x.body);
    }
    assert(bodies.size === 1, `the answers differ: ${[...bodies].join(' / ')}`);
  });
}

test('AC-5 the owner-scores hand-over logs no stored key it cannot decode', async () => {
  const { createOwnerScoresHandlers } = require(path.join(ROOT, 'src/api/owner-scores'));
  const owner = 'a1'.repeat(32);
  const sba = 'b2'.repeat(32);
  const own = 'c3'.repeat(32);
  for (const [how, nsec] of Object.entries(badKeys())) {
    const h = createOwnerScoresHandlers({
      getConfigFromFile: () => owner, getOwnerAssistantPubkey: async () => sba, hasAskedForOwnAssistant: async () => true,
      getOwnAssistantPubkeyFor: async () => own, getOwnAssistantKeys: async () => ({ privkey: nsec, pubkey: own }),
      getOwnerAssistantKeys: async () => ({ privkey: nsec, pubkey: sba }),
      // The owner's Treasure Map is held here, so the state reads as finished and the hand-over reaches the key.
      scanLocal: async (f) => (f.kinds[0] === 10040 ? [{ kind: 10040, pubkey: owner, created_at: 1, tags: [] }] : []),
      readRelay: async () => ({ status: 'ok', events: [] }), mapDefaultRelays: () => [],
      syncScoreClaims: async () => ({ ok: true, claimsScores: false }),
    });
    let logged = '';
    const saved = { error: console.error, log: console.log, warn: console.warn };
    console.error = (...a) => { logged += `${a.join(' ')}${NL}`; };
    console.log = console.error;
    console.warn = console.error;
    let body = null;
    try {
      await h.handleHandOver({ localTrusted: true }, { status() { return this; }, json(b) { body = b; return this; } });
    } finally { Object.assign(console, saved); }
    assert(body && body.own && body.own.reason === 'failed', `a key that ${how}: the hand-over did not reach the key: ${JSON.stringify(body)}`);
    assert(!logged.includes(inner(nsec)) && !JSON.stringify(body).includes(inner(nsec)), `a key that ${how}: the log quotes it: ${logged.split(nsec).join('<key>').slice(0, 200)}`);
  }
});

test('AC-5 the two NIP-85 publish scripts that read a stored key no longer hand it to the decoder bare', () => {
  // They run when required, so they are read, not run (the customer copy below is read the same way).
  for (const rel of ['src/algos/nip85/publish_nip85_30382.js', 'src/algos/nip85/brainstorm-publish-kind30382.js']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert(!/nip19\.decode\(/.test(src), `${rel} still calls nip19.decode`);
    assert(/decodeStoredKey\(/.test(src), `${rel} does not decode the key with decodeStoredKey`);
  }
});

test('AC-5 the NIP-85 publish script\'s key decoder throws a fixed error that does not quote the key', async () => {
  const { createEvent } = require(path.join(ROOT, 'src/algos/nip85/publish_kind30382.js'));
  const user = { pubkey: WHO.SIGNED_IN.pubkey, personalizedPageRank: 0, hops: 1, influence: 0.5, average: 0.5, confidence: 0.5, input: 1, verifiedFollowerCount: 0, verifiedMuterCount: 0, verifiedReporterCount: 0 };
  const messages = new Set();
  for (const [how, nsec] of Object.entries(badKeys())) {
    let err = null;
    try { createEvent(user, { privkey: nsec, pubkey: WHO.SIGNED_IN.assistant.pubkey }); } catch (e) { err = e; }
    assert(err, `a key that ${how} was signed with`);
    assert(!String(err.message).includes(inner(nsec)) && !String(err.stack).includes(inner(nsec)), `a key that ${how}: the error quotes it: ${err.message}`);
    messages.add(err.message);
  }
  assert(messages.size === 1, `the errors differ: ${[...messages].join(' / ')}`);
});

test('AC-5 the customer copy of the NIP-85 publish script no longer hands the stored key to the decoder bare', () => {
  // It runs main() when required, so it is read, not run: the decode of the stored key must go through code that
  // throws its own fixed error (ADR 0008 Decision 4), the decoder the test above exercises.
  const src = fs.readFileSync(path.join(ROOT, 'src/algos/customers/nip85/publish_kind30382.js'), 'utf8');
  assert(!/nip19\.decode\(\s*relayPrivateKey\s*\)/.test(src), 'src/algos/customers/nip85/publish_kind30382.js still calls nip19.decode(relayPrivateKey)');
});

/* ─────────────── paths the runs do not reach ─────────────── */

/** Run fn with stdout and stderr captured; what was written. */
async function quietly(fn) {
  let logged = '';
  const out = process.stdout.write;
  const err = process.stderr.write;
  process.stdout.write = (c, ...r) => { logged += String(c); const cb = r.find((x) => typeof x === 'function'); if (cb) cb(); return true; };
  process.stderr.write = process.stdout.write;
  try { await fn(); } finally { process.stdout.write = out; process.stderr.write = err; }
  return logged;
}

test('R22 the profile search stream, when its own code throws, sends a reason from the closed list as its error event', async () => {
  // A repeated query key reaches the handler as a list, which the stream's own code can't escape: it throws in the try.
  const { EventEmitter } = require('events');
  const { handleOldSearchProfilesStream } = require(path.join(ROOT, 'src/api/search/profiles/index.js'));
  const req = new EventEmitter();
  req.query = { searchType: 'kind0', searchString: ['fa', MARK.text] };
  req.setTimeout = () => {};
  let body = '';
  let ended = false;
  const res = { setTimeout() {}, writeHead() {}, write(s) { body += s; return true; }, end() { ended = true; } };
  const logged = await quietly(async () => {
    handleOldSearchProfilesStream(req, res);
    for (let i = 0; i < 50 && !ended; i++) await new Promise((r) => setTimeout(r, 10));
  });
  assert(ended, `the stream did not end: ${body.slice(0, 200)}`);
  const error = body.split('\n\n').map((b) => /^event: error\ndata: (.*)$/s.exec(b)).find(Boolean);
  assert(error, `no error event: ${body.slice(0, 300)}`);
  const data = JSON.parse(error[1]);
  assert(REASON.test(data.error), `the error event's reason is not from the closed list: ${JSON.stringify(data)}`);
  assert(!logged.includes(MARK.core), 'a log line holds the marker');
});

test('R22 the customer kind 10040 check, when its scan fails, gives a reason from the closed list and logs no marker', async () => {
  const standIn = require('./helpers/failingChildProcess');
  const CustomerManager = require(path.join(ROOT, 'src/utils/customerManager.js'));
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'failure-answers-cm-'));
  const results = [];
  try {
    for (const kind of KINDS) {
      standIn.install({ marker: MARK.text, kind, stderr: true, rules: [] });
      let out;
      const logged = await quietly(async () => { out = await new CustomerManager({ customersDir: dir }).checkKind10040Status(WHO.SIGNED_IN.pubkey); });
      standIn.uninstall();
      results.push({ kind, out, logged });
    }
  } finally {
    standIn.uninstall();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  for (const { kind, out, logged } of results) {
    assert(out && out.exists === false && REASON.test(out.error), `${kind}: ${JSON.stringify(out).split(MARK.text).join('<marker>').slice(0, 200)}`);
    assert(!logged.includes(MARK.core), `${kind}: a log line holds the marker`);
  }
});

/* ─────────────── Review round 2: the list update's place reasons (findings 23, 24 and 25) ─────────────── */

const UPDATE = () => require(path.join(ROOT, 'src/api/dlist-curation/update.js'));
const REFUSAL_WORD = /^relay refused \((?:duplicate|pow|blocked|rate-limited|invalid|restricted|mute|error|auth-required)\)$/;

test('R23 a relay refusal answers its NIP-01 prefix word alone, whatever follows it', () => {
  const { relayError } = UPDATE();
  assert(typeof relayError === 'function', 'update.js does not export relayError');
  const cases = [
    [new Error(`blocked: ${'x'.repeat(300)} ${MARK.text}`), 'relay refused (blocked)', 'a long tail'],
    [new Error(`error: \u001b[31m${MARK.text}`), 'relay refused (error)', 'an escape character'],
    [new Error(`error: <a href="https://fa.invalid/${MARK.text}">fa</a>`), 'relay refused (error)', 'markup'],
    [new Error(`rate-limited: slow\n${MARK.text}`), 'relay refused (rate-limited)', 'a line break'],
    [`auth-required: ${MARK.text}`, 'relay refused (auth-required)', 'a bare string'],
    [new Error(`nope: ${MARK.text}`), 'unexpected', 'an unknown prefix'],
    [new Error(`fa ${MARK.text}`), 'unexpected', 'no prefix'],
    [Object.assign(new Error(`blocked: ${MARK.text}`), { code: 'ECONNREFUSED' }), 'unreachable', 'an Error with a code'],
  ];
  for (const [err, want, what] of cases) {
    const got = relayError(err);
    assert(got === want, `${what}: want ${JSON.stringify(want)}, got ${JSON.stringify(String(got).split(MARK.text).join('<marker>').slice(0, 120))}`);
  }
});

test('R23 the local write answers a reason, never a refusal it did not get from a relay', () => {
  const { normalizeError } = UPDATE();
  assert(typeof normalizeError === 'function', 'update.js does not export normalizeError');
  const got = normalizeError(new Error(`blocked: ${MARK.text}`));
  assert(got === 'unexpected', `a local Error that reads like a refusal: ${JSON.stringify(String(got).split(MARK.text).join('<marker>'))}`);
});

test('R24 a string the library rejects with is answered only as a refusal word or a reason', () => {
  const { normalizeError, relayError, fulfilledFailure } = UPDATE();
  const cases = [
    ['connect ECONNREFUSED 10.20.30.40:443', 'unreachable'],
    ['websocket error', 'unreachable'],
    [`fa ${MARK.text}`, 'unreachable'],
    ['connection timed out', 'timed out'],
    [`blocked: ${MARK.text}`, 'relay refused (blocked)'],
  ];
  for (const fn of [normalizeError, relayError]) {
    for (const [text, want] of cases) {
      const got = fn(text);
      assert(got === want, `${fn.name}(${JSON.stringify(text.split(MARK.text).join('<marker>'))}): got ${JSON.stringify(String(got).split(MARK.text).join('<marker>'))}`);
    }
    for (const odd of [null, undefined, { message: MARK.text }, 7]) {
      const got = String(fn(odd));
      assert(REASON.test(got), `${fn.name}(${JSON.stringify(odd)}): ${JSON.stringify(got.split(MARK.text).join('<marker>'))}`);
    }
  }
  assert(typeof fulfilledFailure === 'function', 'update.js does not export fulfilledFailure');
  assert(fulfilledFailure(`connection failure: Received network error ${MARK.text}`) === 'connection failure', 'a fulfilled connection failure keeps its text');
  assert(fulfilledFailure('') === null && fulfilledFailure(undefined) === null, 'a send that went through reads as a failure');
});

test('R25 the handler\'s own time limits, and the library\'s, answer "timed out"', async () => {
  const { relayError, withTimeout } = UPDATE();
  assert(typeof withTimeout === 'function', 'update.js does not export withTimeout');
  const never = new Promise(() => {});
  for (const message of ['connection timed out', 'no answer within 5000ms']) {
    const err = await withTimeout(never, 5, message).then(() => null, (e) => e);
    assert(err && relayError(err) === 'timed out', `withTimeout(${JSON.stringify(message)}): ${JSON.stringify(err && relayError(err))}`);
  }
  assert(relayError(new Error('publish timed out')) === 'timed out', `the library's publish timeout: ${JSON.stringify(relayError(new Error('publish timed out')))}`);
});

/* ─────────────── Review round 2: what the two wrappers reject with (finding 28) ─────────────── */

/** Run fn with the stand-in installed for one kind (or a hanging child), and the wrappers' own timers cut short. */
async function withStandIn(kind, fn) {
  const standIn = require('./helpers/failingChildProcess');
  const realTimeout = global.setTimeout;
  global.setTimeout = (cb, ms, ...rest) => realTimeout(cb, ms >= 5000 ? 5 : ms, ...rest);
  standIn.install({ marker: MARK.text, kind: kind === 'hang' ? null : kind, stderr: true, rules: kind === 'hang' ? [{ match: '', hang: true }] : [] });
  try {
    return await fn();
  } finally {
    standIn.uninstall();
    global.setTimeout = realTimeout;
  }
}

/** Every own field of an error, as text. */
const fieldsOf = (e) => Object.getOwnPropertyNames(e).map((k) => { try { return `${k}=${JSON.stringify(e[k])}`; } catch { return k; } }).join(' ');

const WRAPPER_REASONS = { missing: 'not installed', exit: 'exit 1', timeout: 'killed by SIGTERM', signal: 'killed by SIGKILL', hang: 'timed out' };
const WRAPPERS = {
  'the local import (publishToStrfry)': () => require(path.join(ROOT, 'src/api/trustedList/index.js')).publishToStrfry({ id: 'fa', kind: 1 }),
  "the list update's scan (scanStrfry)": () => UPDATE().scanStrfry({ kinds: [1] }),
};
for (const [name, call] of Object.entries(WRAPPERS)) {
  test(`R28 ${name} rejects with a fixed message, no field holds the child's output, and its reason is the failure's`, async () => {
    const reasonOf = require(path.join(ROOT, 'src/lib/answer-failure.js')).reasonOf;
    for (const kind of [...Object.keys(WRAPPER_REASONS), 'invalid']) {
      let err = null;
      await withStandIn(kind, async () => { try { await call(); } catch (e) { err = e; } });
      assert(err instanceof Error, `${kind}: it did not reject with an Error: ${String(err)}`);
      assert(!String(err.message).includes(MARK.core) && !String(err.stack).includes(MARK.core), `${kind}: the message holds the child's text: ${String(err.message).split(MARK.text).join('<marker>').slice(0, 160)}`);
      assert(!fieldsOf(err).includes(MARK.core), `${kind}: a field holds the child's text: ${fieldsOf(err).split(MARK.text).join('<marker>').slice(0, 200)}`);
      const want = WRAPPER_REASONS[kind];
      const got = reasonOf(err);
      assert(want ? got === want : REASON.test(got), `${kind}: reasonOf gave ${JSON.stringify(got)}, want ${JSON.stringify(want || 'a reason')}`);
    }
  });
}

/** A pin on a tag, the tag, and a refresh whose publish throws an Error holding the marker. */
function refreshDeps() {
  const observer = 'a'.repeat(64);
  const pin = { id: 'fa-pin', kind: 39999, pubkey: observer, created_at: 1, content: '{}',
    tags: [['e', 'c'.repeat(64)], ['curation-method', JSON.stringify({ method: 'nip85:rank', observer, cutoff: 1, noteMethod: 'notes:net-endorsed', targetTypes: ['pubkey', 'note'] })]] };
  const member = 'd'.repeat(64);
  const deps = {
    lookupTag: async () => ({ eventId: 'c'.repeat(64), slug: 'fa-tag', name: 'fa tag', authorPubkey: 'b'.repeat(64) }),
    aggregateProfilesTagged: async () => ({ byTarget: new Map([[member, { endorsements: 2, disputes: 0, weightedSum: 1, weightedInput: 1 }]]), wotFiltering: false }),
    aggregateNotesTagged: async () => ({ members: [], fullMembers: [{ id: 'e'.repeat(64), applications: 2, disputes: 0, createdAt: 1 }], scanTruncated: false, total: 1 }),
    publishTL: async () => { throw new Error(`strfry import exited 1: ${MARK.text}`); },
  };
  return { pin, deps };
}

for (const fn of ['runOnePin', 'runOneNotePin']) {
  test(`R28 ${fn}, when its publish throws an Error that holds the child's text, answers "publish failed (<reason>)" and logs the failure`, async () => {
    const mod = require(path.join(ROOT, 'src/api/trustedList/refreshPinnedTags.js'));
    const { pin, deps } = refreshDeps();
    let out;
    const logged = await quietly(async () => { out = await mod[fn](pin, { deps }); });
    const shown = JSON.stringify(out).split(MARK.text).join('<marker>').slice(0, 200);
    assert(out && out.status === 'error' && out.errorReason === 'publish failed (unexpected)', `the answer: ${shown}`);
    assert(!JSON.stringify(out).includes(MARK.core), `the answer holds the child's text: ${shown}`);
    assert(/\[failure\] pinned tag publish: unexpected/.test(logged), `no failure line was logged: ${JSON.stringify(logged.slice(0, 200))}`);
    assert(!logged.includes(MARK.core), 'a log line holds the marker');
  });
}

/* ─────────────── Review round 2: the Neo4j status's early answer (findings 14 and 37) ─────────────── */

test('R37 the Neo4j status, with no credentials and a service check that throws, answers its sentence with a reason', async () => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'failure-answers-neo4j-'));
  const conf = path.join(dir, 'brainstorm.conf');
  fs.writeFileSync(conf, 'export NEO4J_USER="neo4j"\nexport NEO4J_PASSWORD=""\n');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  process.env.BRAINSTORM_CONF_PATH = conf;
  let body = null;
  let logged = '';
  try {
    await withStandIn('invalid', async () => {
      const { getNeo4jStatus } = require(path.join(ROOT, 'src/api/neo4j/neo4jStatus.js'));
      logged = await quietly(async () => {
        await new Promise((resolve) => {
          getNeo4jStatus({}, { status() { return this; }, json(b) { body = b; resolve(); return this; } });
        });
      });
    });
  } finally {
    if (savedConf === undefined) delete process.env.BRAINSTORM_CONF_PATH; else process.env.BRAINSTORM_CONF_PATH = savedConf;
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const m = body && /^The Neo4j status could not be read \((.+)\)\.$/.exec(String(body.error));
  assert(body && body.success === false && m && REASON.test(m[1]), `the answer: ${JSON.stringify(body).split(MARK.text).join('<marker>').slice(0, 200)}`);
  assert(!JSON.stringify(body).includes(MARK.core) && !logged.includes(MARK.core), 'the answer or a log line holds the marker');
});

/* ─────────────── Review round 2: the profile publish's key (finding 35, mutation 56) ─────────────── */

test('R35 the profile publish decodes a stored key only through decodeStoredKey', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/api/assistant/index.js'), 'utf8');
  assert(!/nip19\.decode\(\s*relayKeys\.privkey\s*\)/.test(src), 'src/api/assistant/index.js hands the stored key to nip19.decode bare');
  assert(/decodeStoredKey\(\s*relayKeys\.privkey\b/.test(src), 'src/api/assistant/index.js does not decode the stored key with decodeStoredKey');
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}--- failure answers: the converted handlers (epic security-auth-exposure, Story 14) ---`);
  if (RECORD) {
    const r = await runs();
    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
    fs.writeFileSync(FIXTURE, `${JSON.stringify(record(r), null, 2)}\n`);
    console.log(`  recorded ${FIXTURE}`);
    return { pass: 1, fail: 0, failures: [] };
  }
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
  console.log(`${NL}failure-answers-handlers: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
