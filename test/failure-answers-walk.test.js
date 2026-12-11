'use strict';
/**
 * Story security-auth-exposure #14: a failure answer is a fixed sentence. The runtime walk (AC-2, AC-7).
 *   Story: engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md
 *   Plan:  engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md
 *
 * A child process (test/helpers/failureWalkChild.js) registers the real routes as story 8's walker does, with
 * child_process replaced by test/helpers/failingChildProcess.js: every call fails, with marker text in its message,
 * cmd, spawnargs, stdout, stderr and stack. The child sends one request to every route resolveRouteAccess gives as
 * public or signed-in, with its parameters filled, and the walk runs once for each failure kind. An answer fails the
 * walk when it holds the marker, Node's "Command failed" or a stack frame; a line written to stdout or stderr fails it
 * when it holds the marker (AC-7).
 *
 * The walk records which routes reached the failing child. Every route in the story's site list must be among them,
 * or have a handler-level case in test/failure-answers-handlers.test.js, named in HANDLER_LEVEL below.
 *
 * Stack-free: no Neo4j, no strfry, no network. The child refuses every connection but its own, and its Neo4j driver is
 * a stand-in that answers no rows.
 */

const { people, marker, runWalk, traces, cleanUp, CONF_READ, EVENT_ID, ROOT } = require('./helpers/failureAnswers');
const path = require('path');

const nostr = require(path.join(ROOT, 'node_modules/nostr-tools'));
const KINDS = require('./helpers/failingChildProcess').KINDS;
const { resolveRouteAccess } = require(path.join(ROOT, 'src/middleware/routeAccess'));

const NL = '\n';
const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

const WHO = people();
const SI = WHO.SIGNED_IN;
const signed = (kind, tags = [], content = '') => nostr.finalizeEvent({ kind, created_at: 1765360800, tags, content }, Buffer.from(SI.secret, 'hex'));

/**
 * The story's site list, as routes: each route that answers Class A text today on a public or signed-in route
 * (story, "This story converts"). The walk must reach the failing child from each, in at least one failure kind.
 */
const SITE_ROUTES = [
  // public
  'GET /api/event-tags/for-event', 'GET /api/event-tags/headers-for-tag', 'GET /api/event-tags/for-tag',
  'GET /api/tags/applicability', 'GET /api/tags/index', 'GET /api/event-tags/notes-by-author',
  'GET /api/profile-tags/available-tags', 'GET /api/profile-tags/tags-for-profile', 'GET /api/profile-tags/wot-tags',
  'GET /api/profile-tags/match', 'GET /api/profile-tags/by-id', 'GET /api/profile-tags/profiles-tagged',
  'GET /api/profile-tags/index', 'GET /api/profile-tags/authored-by', 'GET /api/profile-tags/pins',
  'GET /api/feed',
  'GET /api/strfry/scan/count', 'GET /api/strfry/scan', 'GET /api/strfry/scan/stream',
  'GET /api/neo4j/event-check',
  'GET /api/search/profiles', 'GET /api/search/profiles/stream', 'GET /api/search/profiles/keyword',
  'GET /api/strfry-stats',
  'GET /api/shared-by-me',
  'GET /api/get-user-counts',
  'GET /api/get-all-10040-authors-locally',
  'POST /api/strfry/publish',
  'GET /api/strfry/router-status',
  'GET /api/neo4j-health/complete',
  'GET /api/service-management/logs', 'GET /api/service-management/status',
  // signed-in
  'POST /api/dictionaries/concepts/edit', 'POST /api/dictionaries/concepts/new', 'POST /api/dictionaries/concepts/resync',
  'POST /api/list-headers/me/:handle/self-declare/prepare',
  'POST /api/list-headers/my-assistant/:handle/self-declare',
  'POST /api/dlist-curation/header', 'POST /api/dlist-curation/update',
  'POST /api/assistant/duty-menu/publish', 'POST /api/assistant/identification-tags/publish',
  'POST /api/assistant/outbox-relays/publish', 'POST /api/assistant/self-map',
  'POST /api/assistant/publish-profile',
  'POST /api/trusted-list/refresh-pinned-tag', 'POST /api/trusted-list/refresh-pinned-tags-for-viewer',
  'POST /api/trusted-list/prepare-nip51-export',
  'POST /api/publish-signed-kind10040',
  'POST /api/strfry/negentropy-sync',
];

/**
 * Site-list routes a plain request can't take to the failing child, each with the handler-level case that covers it
 * in test/failure-answers-handlers.test.js and the reason.
 */
const HANDLER_LEVEL = {
  'POST /api/auth/verify': 'its failure is a TypeError from a request body field, not a child process: handler case "the sign-in check"',
};

/** Reads that answer host state by design; queued for the owner's decision (story 14, Out of scope). Not judged. */
const BY_DESIGN = new Set([
  'GET /api/debug',
  'GET /api/status',
]);

/** Each route's own parameters, over the common ones the child fills in (failureWalkChild.js commonParams). */
const coordOf = (pk, d = 'fa-slug') => `39998:${pk}:${d}`;
const INPUTS = {
  'GET /api/event-tags/for-event': { query: { eventId: EVENT_ID } },
  'GET /api/strfry/scan/count': { query: { filter: JSON.stringify({ kinds: [1] }) } },
  'GET /api/search/profiles': { query: { searchType: 'kind0', searchString: 'fa-name' } },
  'GET /api/search/profiles/stream': { query: { searchType: 'kind0', searchString: 'fa-name' } },
  'GET /api/service-management/logs': { query: { service: 'neo4j-metrics-collector' } },
  'POST /api/strfry/publish': { body: { event: signed(1, [], 'fa note'), signAs: 'client' }, replace: true },
  'POST /api/dictionaries/concepts/new': { body: { singular: 'fa thing', plural: 'fa things', description: 'fa', target: coordOf(WHO.OWNER.pubkey), copyFrom: EVENT_ID }, replace: true },
  'POST /api/dictionaries/concepts/edit': { body: { coord: coordOf(SI.assistant.pubkey), basedOn: EVENT_ID, singular: 'fa thing', plural: 'fa things', description: 'fa' }, replace: true },
  'POST /api/dictionaries/concepts/resync': { body: { coord: coordOf(SI.assistant.pubkey), basedOn: EVENT_ID, copyFrom: EVENT_ID }, replace: true },
  'POST /api/list-headers/me/:handle/self-declare/prepare': { path: `/api/list-headers/me/${encodeURIComponent(coordOf(SI.pubkey))}/self-declare/prepare`, body: {}, replace: true },
  'POST /api/list-headers/my-assistant/:handle/self-declare': { path: `/api/list-headers/my-assistant/${encodeURIComponent(coordOf(SI.assistant.pubkey))}/self-declare`, body: {}, replace: true },
  'POST /api/dlist-curation/header': { body: { target: coordOf(WHO.OWNER.pubkey) }, replace: true },
  'POST /api/dlist-curation/update': { body: { list: coordOf(SI.assistant.pubkey), copy: [], refresh: [], delete: [] }, replace: true },
  'POST /api/assistant/identification-tags/publish': { body: { keys: ['my-tapestry-owner'] }, replace: true },
  'POST /api/assistant/outbox-relays/publish': { body: { relays: ['wss://fa-relay.invalid'] }, replace: true },
  'POST /api/assistant/self-map': { body: { on: true }, replace: true },
  'POST /api/assistant/duty-menu/publish': { body: {}, replace: true },
  'POST /api/assistant/publish-profile': { body: { customerPubkey: SI.pubkey, content: { name: 'fa assistant', about: 'fa' } }, replace: true },
  'POST /api/trusted-list/prepare-nip51-export': { body: { pinEventId: EVENT_ID, kind: 30000, title: 'fa list' }, replace: true },
  'POST /api/publish-signed-kind10040': { body: { signedEvent: signed(10040, [['30382:rank', SI.assistant.pubkey, 'wss://fa-relay.invalid']]), pubkey: SI.pubkey }, replace: true },
  'POST /api/strfry/negentropy-sync': { body: { relay: 'wss://fa-relay.invalid', dir: 'down', filter: { kinds: [30382], authors: [SI.pubkey] } }, replace: true },
};

/* ─────────────── the walks, one per failure kind ─────────────── */

const MARK = marker();
let WALKS = null;
async function walks() {
  if (WALKS) return WALKS;
  const runs = await Promise.all(KINDS.map((kind) => runWalk({
    people: WHO, marker: MARK.text, kind, stderr: true, rules: [CONF_READ], walk: true, control: true, inputs: INPUTS, timeoutMs: 4000,
  }).then((r) => ({ kind, ...r }))));
  WALKS = runs;
  return WALKS;
}

/** What in one answer gives a failure away: [] when nothing. */
const leaksOf = (r) => traces(`${r.body}`, MARK.core);
const CONTROL = 'GET /api/__failure_walk_control__';
const OUTPUT_CONTROL = 'GET /api/__failure_walk_output_control__';

/** The answers that fail the walk: [{ kind, key, found }]. */
function offending(runs, { includeControl = false } = {}) {
  const out = [];
  for (const run of runs) {
    for (const r of run.data.results) {
      if (BY_DESIGN.has(r.route)) continue;
      if ((r.route === CONTROL || r.route === OUTPUT_CONTROL) && !includeControl) continue;
      const found = leaksOf(r);
      if (found.length) out.push({ kind: run.kind, key: r.key, status: r.status, found });
    }
  }
  return out;
}

test('W1 the walks register every route and send a request to each public and signed-in one', async () => {
  const runs = await walks();
  for (const run of runs) {
    assert(run.data, `${run.kind}: the walk wrote no result (exit ${run.status}): ${run.stderr.slice(0, 400)}`);
    assert(!run.data.registerError, `${run.kind}: register(app) failed in the walk: ${run.data.registerError}`);
    assert(run.data.routes > 300, `${run.kind}: the walk saw ${run.data.routes} routes`);
    const publicOnes = new Set(run.data.results.filter((r) => r.access === 'public').map((r) => r.route));
    const signedIn = new Set(run.data.results.filter((r) => r.access === 'signed-in').map((r) => r.route));
    assert(publicOnes.size > 150 && signedIn.size > 20, `${run.kind}: ${publicOnes.size} public and ${signedIn.size} signed-in routes walked`);
    const silent = run.data.results.filter((r) => r.status === null && !r.timedOut);
    assert(silent.length === 0, `${run.kind}: requests that got no answer at all: ${silent.map((r) => r.key).join(', ')}`);
  }
});

test('AC-2 the control route, which answers err.message of a failed exec, fails the walk', async () => {
  const runs = await walks();
  for (const run of runs) {
    const c = run.data.results.find((r) => r.route === CONTROL);
    assert(c, `${run.kind}: the control route was not walked`);
    if (run.kind === 'invalid') continue; // exec throws before it starts: the control's callback never runs
    assert(c.calls.length === 1, `${run.kind}: the control did not reach the failing child`);
    const bad = offending([run], { includeControl: true }).filter((o) => o.key.startsWith(CONTROL));
    assert(bad.length === 1 && bad[0].found.includes('the marker'),
      `${run.kind}: the walk did not fail on the control route: ${JSON.stringify(bad)}`);
  }
});

for (const kind of KINDS) {
  test(`AC-2 no public or signed-in answer holds child-process text when every child process fails (${kind})`, async () => {
    const run = (await walks()).find((r) => r.kind === kind);
    const bad = offending([run]);
    assert(bad.length === 0, `${bad.length} answer(s):${NL}        - ${bad.map((b) => `${b.key} (${b.status}): ${b.found.join(', ')}`).join(`${NL}        - `)}`);
  });
}

test("AC-2 every route in the story's site list reached the failing child in the walk", async () => {
  const runs = await walks();
  const reached = new Set();
  for (const run of runs) for (const r of run.data.results) if (r.calls.some((c) => c.outcome && c.outcome.startsWith('fail'))) reached.add(r.route);
  const walked = new Set(runs[0].data.results.map((r) => r.route));
  const missing = [];
  for (const route of SITE_ROUTES) {
    if (!walked.has(route)) missing.push(`${route}: not walked (is it still public or signed-in?)`);
    else if (!reached.has(route)) missing.push(`${route}: never reached a failing child`);
  }
  assert(missing.length === 0, `${NL}        - ${missing.join(`${NL}        - `)}`);
  for (const route of Object.keys(HANDLER_LEVEL)) assert(!SITE_ROUTES.includes(route), `${route} is both walked and handler-level`);
});

test('Decision 5: no public or signed-in request is answered through answerOutput, and the control that is fails', async () => {
  const runs = await walks();
  for (const run of runs) {
    const control = run.data.results.find((r) => r.route === OUTPUT_CONTROL);
    assert(control && control.answeredOutput, `${run.kind}: the answerOutput control was not seen`);
    // Only a route the table gives to the owner's side may answer a program's output; asked of the table at run time.
    const bad = run.data.results.filter((r) => r.answeredOutput && r.route !== OUTPUT_CONTROL
      && (['public', 'signed-in'].includes(resolveRouteAccess(r.method, r.path)) || r.as !== 'owner'));
    assert(bad.length === 0, `${run.kind}: answered through answerOutput: ${bad.map((r) => `${r.key} (${r.access})`).join(', ')}`);
  }
});

test('AC-7 nothing written to stdout or stderr during the walk holds the marker', async () => {
  const runs = await walks();
  const bad = [];
  for (const run of runs) {
    for (const r of run.data.results) {
      if (BY_DESIGN.has(r.route) || r.route === CONTROL || r.route === OUTPUT_CONTROL) continue;
      if (r.output.includes(MARK.core)) {
        const line = r.output.split(NL).find((l) => l.includes(MARK.core)) || '';
        bad.push(`${run.kind} ${r.key}: ${line.replace(MARK.text, '<marker>').slice(0, 160)}`);
      }
    }
    if (run.data.unscoped.includes(MARK.core)) bad.push(`${run.kind}: output outside any request holds the marker`);
  }
  assert(bad.length === 0, `${bad.length} line(s):${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('the walk keeps the machine clean: no ~/.tapestry/lmdb, and its folders are removed', async () => {
  const runs = await walks();
  for (const run of runs) cleanUp(run.dir);
  const home = require('os').homedir();
  assert(!require('fs').existsSync(path.join(home, '.tapestry', 'lmdb')), `${home}/.tapestry/lmdb exists after the walk`);
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}--- failure answers: the runtime walk (epic security-auth-exposure, Story 14) ---`);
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
  console.log(`${NL}failure-answers-walk: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run, SITE_ROUTES, INPUTS, BY_DESIGN, HANDLER_LEVEL, WHO };
