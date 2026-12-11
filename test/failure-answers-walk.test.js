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

const { people, marker, instance, runWalk, traces, cleanUp, CONF_READ, EVENT_ID, ROOT } = require('./helpers/failureAnswers');
const fs = require('fs');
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
 * The Architecture's site list, as routes: each route that answers Class A text today on a public or signed-in route
 * (story, "This story converts"). The handler suite records and checks these.
 */
const ARCHITECTURE_ROUTES = [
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
 * The routes the story converts beyond the Architecture's list (story, Where the code differs): the fifteen the walk
 * found, and the other public and signed-in routes whose handlers it changed. With the list above, the routes the
 * walk must see reach the failing child (AC-2's third line).
 */
const ADDED_ROUTES = [
  'POST /api/create-unsigned-kind10040', 'GET /api/dlists/item-counts',
  'POST /api/list-headers/me/:handle/self-declare/commit', 'POST /api/list-headers/me/:handle/b-defer/prepare',
  'POST /api/list-headers/me/:handle/b-defer/commit',
  'GET /api/adoption-queue', 'GET /api/trusted-dictionary', 'GET /api/dictionaries/concepts',
  'GET /api/dictionaries/concepts/items', 'GET /api/adoption-twins',
  'GET /api/strfry-status', 'GET /api/instance-status', 'GET /api/get-kind0', 'GET /api/get-recently-active-pubkeys',
  'GET /api/assistant/status', 'GET /api/get-kind10040-info',
  'GET /api/get-nip85-status', 'GET /api/assistant/my-assistants', 'GET /api/neo4j-status',
];
const SITE_ROUTES = [...ARCHITECTURE_ROUTES, ...ADDED_ROUTES];

/**
 * Requests that may run out of time in the walk, each with its reason. Any other request that times out fails R5, and
 * R31 holds each entry to its reason: it starts no child process, and it does run out of time in some walk. What a
 * listed route answers is not judged; each file holds one site on known.json, for story 20.
 */
const MAY_TIME_OUT = {
  'GET /api/get-30382-count-externally': 'reads outside relays only, through a client that waits out its own timeout when the walk refuses the connection; it starts no child process',
  'GET /api/get-all-10040-authors-externally': 'reads outside relays only, through a client that waits out its own timeout when the walk refuses the connection; it starts no child process',
};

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
const LATE_CONTROL = 'GET /api/__failure_walk_late_control__';
const CHUNKED_CONTROL = 'GET /api/__failure_walk_chunked_control__';
const CONTROLS = new Set([CONTROL, OUTPUT_CONTROL, LATE_CONTROL, CHUNKED_CONTROL]);

/** The answers that fail the walk: [{ kind, key, found }]. */
function offending(runs, { includeControl = false } = {}) {
  const out = [];
  for (const run of runs) {
    for (const r of run.data.results) {
      if (BY_DESIGN.has(r.route)) continue;
      if (CONTROLS.has(r.route) && !includeControl) continue;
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

test('R5 no request runs out of time, but the ones listed with a reason', async () => {
  const runs = await walks();
  const bad = [];
  for (const run of runs) {
    for (const r of run.data.results) if (r.timedOut && !(r.route in MAY_TIME_OUT)) bad.push(`${run.kind} ${r.key}`);
  }
  assert(bad.length === 0, `${bad.length} request(s) ran out of time:${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('R5 nothing is thrown or rejected outside a handler during the walk', async () => {
  const runs = await walks();
  const bad = [];
  for (const run of runs) {
    for (const line of run.data.unscoped.split(NL)) {
      if (/^(uncaught|unhandled rejection):/.test(line)) bad.push(`${run.kind}: ${line.replace(MARK.text, '<marker>').slice(0, 200)}`);
    }
  }
  assert(bad.length === 0, `${bad.length} line(s):${NL}        - ${bad.join(`${NL}        - `)}`);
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
      if (BY_DESIGN.has(r.route) || CONTROLS.has(r.route)) continue;
      if (r.output.includes(MARK.core)) {
        const line = r.output.split(NL).find((l) => l.includes(MARK.core)) || '';
        bad.push(`${run.kind} ${r.key}: ${line.replace(MARK.text, '<marker>').slice(0, 160)}`);
      }
    }
    if (run.data.unscoped.includes(MARK.core)) bad.push(`${run.kind}: output outside any request holds the marker`);
  }
  assert(bad.length === 0, `${bad.length} line(s):${NL}        - ${bad.join(`${NL}        - `)}`);
});

/* ─────────────── Review round 2: what the walk could not see (findings 30, 31 and 37) ─────────────── */

test('R30 a line a request writes after it has answered is judged with it: the late control fails AC-7', async () => {
  const runs = await walks();
  for (const run of runs) {
    const c = run.data.results.find((r) => r.route === LATE_CONTROL);
    assert(c && c.status === 200, `${run.kind}: the late control was not walked or did not answer`);
    assert(c.lateOutput.includes(MARK.core) && c.output.includes(MARK.core), `${run.kind}: the late control's line was not kept with its request: ${JSON.stringify(c.lateOutput.slice(0, 120))}`);
    assert(c.calls.length === 1, `${run.kind}: the late control's child process was not kept with its request (${c.calls.length})`);
  }
});

test('R31 each route on the may-time-out list starts no child process, and does run out of time in some walk', async () => {
  const runs = await walks();
  const bad = [];
  for (const route of Object.keys(MAY_TIME_OUT)) {
    const all = runs.flatMap((run) => run.data.results.filter((r) => r.route === route).map((r) => ({ kind: run.kind, r })));
    if (all.length === 0) { bad.push(`${route}: not walked`); continue; }
    for (const { kind, r } of all) if (r.calls.length) bad.push(`${kind} ${r.key}: started ${r.calls.length} child process(es)`);
    if (!all.some(({ r }) => r.timedOut)) bad.push(`${route}: answered in time in every walk, so its entry is stale`);
  }
  assert(bad.length === 0, `${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('the walk records a chunked answer\'s body without its framing, however Node splits it into chunks', async () => {
  const runs = await walks();
  for (const run of runs) {
    const c = run.data.results.find((r) => r.route === CHUNKED_CONTROL);
    assert(c && c.status === 200 && c.chunked && c.complete, `${run.kind}: the chunked control: ${JSON.stringify(c && { status: c.status, chunked: c.chunked, complete: c.complete })}`);
    assert(c.body === 'event: fa\ndata: {"fa":1}\n\n', `${run.kind}: the body holds its framing: ${JSON.stringify(c.body)}`);
  }
});

test('R37 every chunked answer reached its last chunk, and each stream answered an event', async () => {
  const runs = await walks();
  const bad = [];
  let streams = 0;
  for (const run of runs) {
    for (const r of run.data.results) {
      if (r.timedOut || !r.chunked) continue;
      if (!r.complete) bad.push(`${run.kind} ${r.key}: ended before its last chunk`);
      if (/text\/event-stream/.test(r.contentType || '')) {
        streams++;
        if (!/^data: /m.test(r.body)) bad.push(`${run.kind} ${r.key}: a stream that answered no event`);
      }
    }
  }
  assert(streams >= KINDS.length, `only ${streams} stream answers were seen`);
  assert(bad.length === 0, `${NL}        - ${bad.join(`${NL}        - `)}`);
});

/* ─────────────── writes fail: the reads succeed, the writes fail ─────────────── */

/**
 * The routes that publish, each with the events its reads must find to reach its write. In this run `strfry scan`
 * answers from POOL by the call's filter, the publish policy is local-only, the instance names no DList relays, and
 * every other child fails: so each route reads what it needs and its write to this instance's relay fails.
 * The self-Map publish is not here: its read waits on relays the walk refuses, and it answers 503 before any write.
 */
const WRITE_ROUTES = [
  'POST /api/trusted-list/refresh-pinned-tag', 'POST /api/trusted-list/refresh-pinned-tags-for-viewer',
  'POST /api/dlist-curation/update', 'POST /api/dlist-curation/header',
  'POST /api/assistant/identification-tags/publish', 'POST /api/assistant/outbox-relays/publish',
  'POST /api/assistant/duty-menu/publish', 'POST /api/assistant/publish-profile',
];
const TAG_PINNING_Z = '39998:82b75e474dda005e912bcbb910391c60c2b89cc7faf5d3c30b7c59a324973833:tag-pinning';
const OWNER_TAG_AUTHOR = 'a73a298068496ba25d9d7f35839e5688cb60eab89d5aba095520d7835a9f9528';
function writesPool() {
  const by = (secretHex, ev) => nostr.finalizeEvent({ created_at: 1765360800, content: '', tags: [], ...ev }, Buffer.from(secretHex, 'hex'));
  const tag = by(SI.secret, { kind: 39999, tags: [['d', 'fa-tag']], content: JSON.stringify({ tag: { slug: 'fa-tag', name: 'fa tag' } }) });
  const pin = by(SI.secret, { kind: 39999, tags: [['d', 'fa-pin'], ['z', TAG_PINNING_Z], ['e', tag.id],
    ['curation-method', JSON.stringify({ method: 'nip85:rank', observer: SI.pubkey, cutoff: 1 })]] });
  // The identification tag's definition, as the tag-federation relays would hold it (its author's signature is not checked).
  const ownerTag = { id: 'ab'.repeat(32), pubkey: OWNER_TAG_AUTHOR, kind: 39999, created_at: 1765360800, tags: [['d', 'my-tapestry-owner']],
    content: JSON.stringify({ tag: { slug: 'my-tapestry-owner', name: 'My Tapestry Owner' } }), sig: 'cd'.repeat(64) };
  const shared = coordOf(WHO.OWNER.pubkey);
  const community = by(WHO.OWNER.secret, { kind: 39998, tags: [['d', 'fa-slug'], ['names', 'fa thing', 'fa things'], ['b', shared]] });
  const mine = by(SI.assistant.privkey, { kind: 39998, tags: [['d', 'fa-mine'], ['names', 'fa thing', 'fa things'], ['b', shared]] });
  const item = by(WHO.OWNER.secret, { kind: 9999, tags: [['z', shared], ['name', 'fa item']] });
  return {
    pool: [tag, pin, ownerTag, community, mine, item],
    inputs: {
      'POST /api/trusted-list/refresh-pinned-tag': { body: { pinEventId: pin.id }, replace: true },
      'POST /api/dlist-curation/update': { body: { list: coordOf(SI.assistant.pubkey, 'fa-mine'), copy: [{ original: item.id, version: item.id }], refresh: [], delete: [] }, replace: true },
    },
  };
}

/** The writes-fail scenario for runWalk, for `people` (WHO, or a copy of it with another stored key). */
function writesScenario(people = WHO, markerText = MARK.text) {
  const { pool, inputs } = writesPool();
  const inst = instance(people);
  fs.writeFileSync(path.join(inst.dir, 'settings.json'), JSON.stringify({ aRelays: { aDListRelays: [] } }));
  return {
    instance: inst, people, marker: markerText, kind: 'exit', stderr: true, walk: true, only: WRITE_ROUTES,
    inputs: { ...INPUTS, ...inputs }, timeoutMs: 6000,
    rules: [{ match: 'BRAINSTORM_PUBLISH_LOCAL_ONLY', stdout: 'true\n' }, CONF_READ, { match: '(^|[\\s/])strfry scan', events: pool }],
  };
}

let WRITES = null;
async function writesRun() {
  if (WRITES) return WRITES;
  const r = await runWalk(writesScenario());
  assert(r.data, `the writes-fail run wrote no result (exit ${r.status}): ${r.stderr.slice(0, 400)}`);
  WRITES = r;
  return WRITES;
}

test('R6 in the writes-fail run, each publishing route reads what it needs and reaches its failing write', async () => {
  const r = await writesRun();
  const missing = [];
  for (const route of WRITE_ROUTES) {
    const x = r.data.results.find((y) => y.route === route);
    if (!x) { missing.push(`${route}: not walked`); continue; }
    const wrote = x.calls.some((c) => /strfry import/.test(c.command || [c.file, ...(c.args || [])].join(' ')) && /^fail/.test(c.outcome || ''));
    if (!wrote) missing.push(`${route} (${x.status}): never reached its write`);
  }
  assert(missing.length === 0, `${NL}        - ${missing.join(`${NL}        - `)}`);
});

test('R31 in the writes-fail run, no request runs out of time', async () => {
  const r = await writesRun();
  const late = r.data.results.filter((x) => x.timedOut).map((x) => x.key);
  assert(late.length === 0, `${late.length} request(s) ran out of time: ${late.join(', ')}`);
});

test('R6 in the writes-fail run, no answer and no line written holds child-process text', async () => {
  const r = await writesRun();
  const bad = [];
  for (const x of r.data.results) {
    const found = leaksOf(x);
    if (found.length) bad.push(`${x.key} (${x.status}): ${found.join(', ')}: ${x.body.split(MARK.text).join('<marker>').slice(0, 160)}`);
    if (x.output.includes(MARK.core)) bad.push(`${x.key}: a line written holds the marker`);
  }
  if (r.data.unscoped.includes(MARK.core)) bad.push('output outside any request holds the marker');
  for (const line of r.data.unscoped.split(NL)) if (/^(uncaught|unhandled rejection):/.test(line)) bad.push(line.slice(0, 160));
  assert(bad.length === 0, `${bad.length}:${NL}        - ${bad.join(`${NL}        - `)}`);
});

test('the walk keeps the machine clean: no ~/.tapestry/lmdb, and its folders are removed', async () => {
  const runs = await walks();
  for (const run of runs) cleanUp(run.dir);
  if (WRITES) cleanUp(WRITES.dir);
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

module.exports = { run, SITE_ROUTES, ARCHITECTURE_ROUTES, ADDED_ROUTES, INPUTS, BY_DESIGN, HANDLER_LEVEL, WHO, WRITE_ROUTES, writesScenario };
