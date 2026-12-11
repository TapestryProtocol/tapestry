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
const SITE_ROUTES = WALK.SITE_ROUTES;
const MARK = marker();
const OUT = `So${crypto.randomBytes(8).toString('hex')}`;

/** The closed list of reasons (ADR 0008 Decision 3); `exit <n>` and `killed by <signal>` as patterns. */
const REASON = /^(?:not installed|timed out|output too large|exit \d+|killed by SIG[A-Z0-9]+|sign-in refused|Neo4j unreachable|database error|file missing|not permitted|unreachable|unexpected)$/;
const REASON_IN_TEXT = /\b(?:not installed|timed out|output too large|exit \d+|killed by SIG[A-Z0-9]+|sign-in refused|Neo4j unreachable|database error|file missing|not permitted|unreachable|unexpected)\b/g;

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
    if (NO_LONGER_ANSWERS_STDOUT.has(x.key)) continue;
    const old = was[x.key];
    if (!old) { bad.push(`${x.key}: not in the fixture`); continue; }
    if (old.status !== x.status) bad.push(`${x.key}: status ${x.status}, was ${old.status}`);
    else if (old.body !== normal(x.body)) bad.push(`${x.key}: the body changed:${NL}            now ${normal(x.body).slice(0, 160)}${NL}            was ${old.body.slice(0, 160)}`);
  }
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('AC-8 exception: the signed-in kind 10040 publish no longer answers the script\'s stdout', async () => {
  const r = await runs();
  const x = r.success.data.results.find((y) => y.key === 'POST /api/publish-signed-kind10040 as signed-in');
  assert(x, 'not called');
  assert(!x.body.includes(OUT), `the answer holds the script's stdout: ${normal(x.body).slice(0, 200)}`);
  const old = before().success[x.key];
  assert(old && old.status === x.status, `status ${x.status}, was ${old && old.status}`);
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

let KEY_RUNS = null;
async function keyRuns() {
  if (KEY_RUNS) return KEY_RUNS;
  const keys = badKeys();
  KEY_RUNS = await Promise.all(Object.entries(keys).map(async ([how, nsec]) => {
    const people = JSON.parse(JSON.stringify(WHO));
    people.SIGNED_IN.assistant.privkey = nsec;
    const r = await runWalk({ people, marker: MARK.text, kind: 'exit', stderr: true, rules: [CONF_READ], walk: true, only: ['POST /api/assistant/publish-profile'], inputs: WALK.INPUTS, timeoutMs: 4000 });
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

test('AC-5 the profile publish answers a fixed sentence, and neither the answer nor any log line quotes the key', async () => {
  const runsByHow = await keyRuns();
  const bodies = new Set();
  for (const r of runsByHow) {
    assert(r.data && !r.data.registerError, `the run wrote no result: ${r.stderr.slice(0, 300)}`);
    const x = r.data.results.find((y) => y.route === 'POST /api/assistant/publish-profile');
    assert(x, 'the profile publish was not called');
    assert(!x.body.includes(inner(r.nsec)), `a key that ${r.how}: the answer quotes it: ${x.body.slice(0, 200)}`);
    assert(!x.output.includes(inner(r.nsec)) && !r.data.unscoped.includes(inner(r.nsec)), `a key that ${r.how}: a log line quotes it`);
    assert(traces(x.body).length === 0, `a key that ${r.how}: ${traces(x.body).join(', ')}`);
    bodies.add(x.body);
  }
  assert(bodies.size === 1, `the answers differ: ${[...bodies].join(' / ')}`);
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
