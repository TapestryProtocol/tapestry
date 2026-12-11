'use strict';
/**
 * The class-thread pull makes its own anchor: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/98-class-thread-pull-makes-its-anchor.md (AC1 to AC9)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0098-class-thread-pull-makes-its-anchor.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/98-class-thread-pull-makes-its-anchor.test-plan.md
 *
 * Stack-free. Each case runs handlePullCommunityClassThread in a child process (test/helpers/classThreadPullChild.js)
 * with the Neo4j driver, the importer (the real builders, and an executeCypher that throws as it does with no
 * cypher-shell), the firmware manifest, the assistant's keys and fetch stood in for. Letters are signed here, with keys
 * made here: a curator's and a stranger's.
 *
 *   PA1   a labelled anchor is used: nothing fetched or published for it, anchor.source graph, today's keys
 *   PA2   no node: the strict read, then the import, prune and label statements through writeCypher; source relay
 *   PA3   a placeholder with no letter is fetched over
 *   PA4   the publish comes after the writes, with the letter unchanged; published true
 *   PA5   a publish that answers success: false leaves the anchor written; published false
 *   PA6   a publish that rejects, the same
 *   PA7   a node holding the curator's letter, unlabelled, is labelled and used; source labelled
 *   PA8   one holding a stranger's pubkey, another kind, or a short id is fetched over
 *   PA9   the newest letter wins; at the same second, the lower id
 *   PA10  a letter of another kind, author or d tag, with a bad id or signature, malformed so verifyEvent throws, a
 *         null, a letter with no tags, or one whose second d tag is the Superset's, is set aside
 *   PA11  a stranger's letter beside the curator's: the curator's is written, the stranger's named nowhere
 *   PA12  relays read, nothing there: 409 anchor-not-found, its sentence
 *   PA13  no relay read: 409 anchor-unread, its sentence
 *   PA14  the request rejects, answers what isn't JSON, or answers with no success key: as PA13
 *   PA15  a read that answers with an unreachable list, nothing there: anchor-not-found, the list passed on as it came
 *   PA16  the link, from the superset the header is the concept for, with no properties: its statement and the
 *         superset read character for character; a node gone before the link's statement gives link none
 *   PA17  no assistant key, no header, no superset, two supersets, a superset with no uuid: no link, and the walk runs
 *   PA18  a curator who is the assistant, or a superset at the anchor's address: no link, each guard alone
 *   PA19  a second pull finds the anchor and the link
 *   PA20  the walk is as it was: a walked letter still goes to executeCypher, and is counted under errors; a
 *         stranger's walked letter is skipped at the trust gate
 *   PA21  the early refusals (as story 112 left them), character for character, with no read, write or request
 *   PA22  the old refusal's words are gone from the source
 *   PA23  a write that fails answers 500, and the next pull finds the letter and labels it
 */

const fs = require('fs');
const path = require('path');
const nodeAssert = require('assert');
const { spawnSync } = require('child_process');
const nt = require('nostr-tools');
const S = require('../../helpers/graphOpsSuite');
const { buildImportCypher, buildPruneCypher } = require('../../../src/api/neo4j/eventSync');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph, the class-thread pull makes its own anchor');

const CHILD = path.join(ROOT, 'test/helpers/classThreadPullChild.js');
const PULL = path.join(ROOT, 'src/api/concept/pullClassThread.js');
const NOT_INSTALLED = 'cypher-shell failed (event import): not installed';
const LABEL = 'MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n:Superset';
const LINK = 'MATCH (a:NostrEvent|TapestryNode {uuid:$from}), (b:NostrEvent|TapestryNode {uuid:$to}) WITH a, b, EXISTS { (a)-[:IS_A_SUPERSET_OF]->(b) } AS had MERGE (a)-[:IS_A_SUPERSET_OF]->(b) RETURN had';
const flat = (cypher) => String(cypher || '').replace(/\s+/g, ' ').trim();

const curatorKey = nt.generateSecretKey();
const strangerKey = nt.generateSecretKey();
const CURATOR = nt.getPublicKey(curatorKey);
const STRANGER = nt.getPublicKey(strangerKey);
const ADDRESS = `39999:${CURATOR}:moth-superset`;
const HEADER = `39998:${CURATOR}:moth`;
const LOCAL = `39999:${TA}:moths-superset`;
const BUILT = `39999:${TA}:moth-superset`;
// The relay the anchor is read from: the route's community relay, since story graph-operations-first-slice #112 (ADR
// 0112 Decision 9) took the relay hints out of the reference.
const HINTS = ['wss://dcosl.brainstorm.world'];
const TODAY = ['success', 'supersetUuid', 'fetched', 'materialized', 'edgesMerged', 'skipped', 'errors', 'truncated', 'depth'];
const NEVER = ['/api/firmware/install', 'TAPESTRY_LOCAL_TRUST', 'seed-firmware'];

const manifest = (reference) => ({ concepts: [{ slug: 'moth', dir: 'moth', ...(reference === undefined ? { communityReference: { headerATag: HEADER } } : reference) }] });

/** A letter signed with `key`, as a relay would hand it on (a JSON copy). */
function sign(key, { kind = 39999, d = 'moth-superset', createdAt = 1700000000, content = '', extra = [] } = {}) {
  const ev = nt.finalizeEvent({ kind, created_at: createdAt, tags: [['d', d], ['name', 'moths'], ...extra], content }, key);
  return JSON.parse(JSON.stringify(ev));
}
const flip = (hex) => hex.slice(0, -1) + (hex.slice(-1) === '0' ? '1' : '0');

const LETTER = sign(curatorKey, { content: 'the moths superset' });
const found = (events, unreachable = []) => ({ json: { success: true, events, count: events.length, relays: HINTS, unreachable } });
const LABELLED = { labels: ['NostrEvent', 'ListItem', 'TapestryNode', 'Superset'], id: LETTER.id, pubkey: CURATOR, kind: 39999 };

const UNREAD = (address, relays) => `The community Superset ${address} isn't in this instance's graph, and the community relay could not be read (${relays.join(', ')}). Nothing changed. Pull again when it answers, or record the letter with import nostr from a relay that holds it (addresses: ${address}) and pull again.`;
const NOT_FOUND = (address, relays) => `The community Superset ${address} isn't in this instance's graph, and the community relay (${relays.join(', ')}) holds no letter at that address that its curator signed. Nothing changed. If another relay holds it, record the letter with import nostr from that relay (addresses: ${address}) and pull again.`;

/** Run the handler in the child on spec (over the defaults: PA2's state); → { results, log, state, res }. */
function pull(over = {}) {
  const dir = tmp('class-thread-pull-anchor-');
  const spec = {
    address: ADDRESS, curator: CURATOR, assistant: TA, manifest: manifest(), node: null,
    header: true, supersets: [LOCAL], link: false, anchor: found([LETTER]), ...over,
  };
  const file = path.join(dir, 'spec.json');
  fs.writeFileSync(file, JSON.stringify(spec));
  const r = spawnSync(process.execPath, [CHILD, file], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
  const at = (r.stdout || '').lastIndexOf('@@RESULT@@');
  assert(at >= 0, `the child answered (exit ${r.status}): ${(r.stderr || r.stdout || '').slice(-800)}`);
  const out = JSON.parse(r.stdout.slice(at + 10).split('\n')[0]);
  return { ...out, res: out.results[0] };
}

const same = (a, b) => { try { nodeAssert.deepStrictEqual(a, b); return true; } catch { return false; } };
const filterOf = (e) => { try { return JSON.parse(e.query.filter || '{}'); } catch { return {}; } };
const relayReads = (log) => log.filter((e) => e.via === 'fetch' && e.path === '/api/relay/external');
const anchorReads = (log) => relayReads(log).filter((e) => filterOf(e)['#d']);
const walkReads = (log) => relayReads(log).filter((e) => { const f = filterOf(e); return f['#n'] || f['#s'] || f['#z']; });
const publishes = (log) => log.filter((e) => e.via === 'fetch' && e.path === '/api/strfry/publish');
const writes = (log) => log.filter((e) => e.via === 'write');
const executes = (log) => log.filter((e) => e.via === 'execute');
const names = (e, x) => JSON.stringify([e.cypher || '', e.params || {}, e.statements || [], e.query || {}, e.body || null]).includes(x);
const labelsAddress = (e) => e.via === 'write' && /SET \w+:Superset\b/.test(e.cypher) && Object.values(e.params || {}).includes(ADDRESS);
const linkWrites = (log) => writes(log).filter((e) => /IS_A_SUPERSET_OF/.test(e.cypher));

/** The writes the anchor step makes for `letter`, in order: its import, its prune, then the label. */
function assertAnchorWritten(log, letter, label) {
  const want = [...buildImportCypher(letter), ...buildPruneCypher(letter, { derivedEdges: true })];
  const w = writes(log);
  const got = w.slice(0, want.length).map((e) => e.cypher);
  assert(same(got, want), `${label}: the first writes are buildImportCypher's and buildPruneCypher's statements for ${letter.id}, in order; got ${show(got.map((c) => c.slice(0, 80)))}`);
  assert(w.slice(0, want.length).every((e) => Object.keys(e.params || {}).length === 0), `${label}: the builders' statements run as they are, with no parameters`);
  assert(w[want.length] && labelsAddress(w[want.length]), `${label}: then one statement sets Superset on the node at ${ADDRESS}; got ${show(w[want.length])}`);
  assert(w[want.length].cypher === LABEL && same(w[want.length].params, { uuid: ADDRESS }), `${label}: the label statement is the install's, ${show(LABEL)} with uuid the address; got ${show(w[want.length])}`);
  return log.indexOf(w[want.length]);
}

function assertWalked(log, label) {
  const w = walkReads(log).map(filterOf);
  assert(w.some((f) => same(f['#n'], [ADDRESS])) && w.some((f) => same(f['#s'], [ADDRESS])) && w.some((f) => same(f['#z'], [HEADER])),
    `${label}: the walk made its three first-level requests (#n, #s at the anchor, #z at the curator's header); got ${show(w)}`);
}

function assertRefused(out, code, label) {
  const { res, log } = out;
  assert(res.status === 409 && res.body && res.body.success === false && res.body.code === code, `${label}: 409 { success: false, code: ${code} }; got ${res.status} ${show(res.body)}`);
  assert(writes(log).length === 0, `${label}: nothing written; got ${show(writes(log).map((e) => e.cypher.slice(0, 60)))}`);
  assert(publishes(log).length === 0, `${label}: nothing published; got ${show(publishes(log))}`);
  assert(walkReads(log).length === 0, `${label}: no walk request; got ${show(walkReads(log).map((e) => e.query))}`);
  assert(executes(log).length === 0, `${label}: nothing handed to executeCypher`);
  for (const w of NEVER) assert(!res.body.error.includes(w), `${label}: the sentence names no ${w}; got ${show(res.body.error)}`);
}

// ── AC1 ──
test('PA1 [AC1, AC5, AC9]: a labelled anchor is used as today, with the link there', () => {
  const { res, log } = pull({ node: LABELLED, link: true });
  assert(res.status === 200 && res.body.success === true, `200 success; got ${res.status} ${show(res.body)}`);
  assert(anchorReads(log).length === 0, `no request has the anchor's #d filter; got ${show(anchorReads(log).map((e) => e.query))}`);
  assert(publishes(log).length === 0, `nothing published; got ${show(publishes(log))}`);
  assert(same(res.body.anchor, { source: 'graph', id: null, published: null, link: 'present', linkFrom: LOCAL }), `anchor is { source: graph, id: null, published: null, link: present, linkFrom: ${LOCAL} }; got ${show(res.body.anchor)}`);
  assertWalked(log, 'PA1');
  assert(same(Object.keys(res.body).sort(), [...TODAY, 'anchor'].sort()), `today's keys, and anchor alone besides; got ${show(Object.keys(res.body))}`);
  assert(res.body.supersetUuid === ADDRESS, `supersetUuid is the anchor's address; got ${show(res.body.supersetUuid)}`);
});

// ── AC2, AC3 ──
test('PA2 [AC2, AC3]: a missing anchor is fetched strictly, checked, and written through writeCypher', () => {
  const { res, log } = pull();
  const reads = anchorReads(log);
  assert(reads.length === 1, `one request for the anchor; got ${reads.length}`);
  const q = reads[0].query;
  assert(q.strict === '1', `it asks with strict=1; got ${show(q)}`);
  assert(q.relays === HINTS.join(','), `it asks the community relay; got ${show(q.relays)}`);
  assert(same(filterOf(reads[0]), { kinds: [39999], authors: [CURATOR], '#d': ['moth-superset'] }), `the filter is { kinds: [39999], authors: [curator], '#d': ['moth-superset'] }; got ${q.filter}`);
  assertAnchorWritten(log, LETTER, 'PA2');
  const read = log.find((e) => e.via === 'read' && same(e.params, { u: ADDRESS }));
  assert(read && /RETURN labels\(s\) AS labels, s\.id AS id, s\.pubkey AS pubkey, s\.kind AS kind\b/.test(flat(read.cypher)), `the anchor read returns labels, id, pubkey and kind; got ${show(read)}`);
  assert(executes(log).length === 0, `executeCypher was not called; got ${executes(log).length} calls`);
  assert(res.status === 200 && res.body.anchor && res.body.anchor.source === 'relay' && res.body.anchor.id === LETTER.id, `200, anchor.source relay, anchor.id the letter's; got ${res.status} ${show(res.body)}`);
  assertWalked(log, 'PA2');
});

test('PA3 [AC2]: a placeholder with no letter is fetched over', () => {
  const { res, log } = pull({ node: { labels: ['NostrEvent', 'TapestryNode'], pubkey: CURATOR, kind: 39999 } });
  assert(anchorReads(log).length === 1, `the anchor's filter was requested; got ${anchorReads(log).length}`);
  assertAnchorWritten(log, LETTER, 'PA3');
  assert(res.status === 200 && res.body.anchor && res.body.anchor.source === 'relay' && res.body.anchor.id === LETTER.id, `anchor.source relay; got ${res.status} ${show(res.body)}`);
});

test('PA4 [AC3]: the publish comes after the writes, with the letter unchanged, and published is true', () => {
  const { res, log } = pull({ publish: { json: { success: true } } });
  const label = assertAnchorWritten(log, LETTER, 'PA4');
  const p = publishes(log);
  assert(p.length === 1, `one publish; got ${p.length}`);
  assert(log.indexOf(p[0]) > label, `the publish comes after the label statement (log ${log.indexOf(p[0])} after ${label})`);
  assert(p[0].method === 'POST' && p[0].body && same(p[0].body.event, LETTER), `the publish sends the letter, unchanged; got ${show(p[0].body)}`);
  assert(res.body.anchor && res.body.anchor.published === true, `anchor.published is true; got ${show(res.body.anchor)}`);
});

test('PA5 [AC3]: a publish that answers success: false leaves the anchor written, and published is false', () => {
  const { res, log } = pull({ publish: { json: { success: false, error: 'strfry is not there' } } });
  assert(res.status === 200, `200; got ${res.status} ${show(res.body)}`);
  assertAnchorWritten(log, LETTER, 'PA5');
  assert(res.body.anchor && res.body.anchor.published === false, `anchor.published is false; got ${show(res.body.anchor)}`);
});

test('PA6 [AC3]: a publish that rejects leaves the anchor written, and published is false', () => {
  const { res, log } = pull({ publish: { reject: true } });
  assert(res.status === 200, `200; got ${res.status} ${show(res.body)}`);
  assertAnchorWritten(log, LETTER, 'PA6');
  assert(res.body.anchor && res.body.anchor.published === false, `anchor.published is false; got ${show(res.body.anchor)}`);
});

// ── AC4 ──
test('PA7 [AC4]: a node holding the curator\'s letter, unlabelled, is labelled and used', () => {
  const { res, log } = pull({ node: { labels: ['NostrEvent', 'ListItem', 'TapestryNode'], id: LETTER.id, pubkey: CURATOR, kind: 39999 } });
  const w = writes(log);
  assert(w.filter(labelsAddress).length === 1, `one statement sets Superset at the address; got ${show(w.map((e) => e.cypher.slice(0, 60)))}`);
  assert(w.filter(labelsAddress)[0].cypher === LABEL && same(w.filter(labelsAddress)[0].params, { uuid: ADDRESS }), `the label statement is the install's, ${show(LABEL)}; got ${show(w.filter(labelsAddress)[0])}`);
  assert(!w.some((e) => /MERGE \(e:NostrEvent/.test(e.cypher)), 'no import statement ran');
  assert(anchorReads(log).length === 0, `no request has the anchor's filter; got ${anchorReads(log).length}`);
  assert(res.status === 200 && res.body.anchor && res.body.anchor.source === 'labelled', `anchor.source labelled; got ${res.status} ${show(res.body)}`);
  assert(res.body.anchor.id === null && res.body.anchor.published === null, `anchor.id and anchor.published are null; got ${show(res.body.anchor)}`);
  assertWalked(log, 'PA7');
});

test('PA8 [AC4]: a node holding a stranger\'s pubkey, another kind, or a short id is not labelled from the graph; it is fetched over', () => {
  const unlabelled = ['NostrEvent', 'ListItem', 'TapestryNode'];
  const cases = {
    "a stranger's pubkey": { labels: unlabelled, id: LETTER.id, pubkey: STRANGER, kind: 39999 },
    'kind 39998': { labels: unlabelled, id: LETTER.id, pubkey: CURATOR, kind: 39998 },
    'an id of eight hex characters': { labels: unlabelled, id: LETTER.id.slice(0, 8), pubkey: CURATOR, kind: 39999 },
  };
  for (const [what, node] of Object.entries(cases)) {
    const { res, log } = pull({ node });
    assert(anchorReads(log).length === 1, `PA8 ${what}: the anchor's filter was requested; got ${anchorReads(log).length}`);
    assertAnchorWritten(log, LETTER, `PA8 ${what}`);
    assert(res.body.anchor && res.body.anchor.source === 'relay', `PA8 ${what}: anchor.source relay; got ${show(res.body)}`);
  }
});

test('PA9 [AC2]: the newest letter wins, and at the same second the lower id', () => {
  const older = sign(curatorKey, { createdAt: 1700000000, content: 'older' });
  const newer = sign(curatorKey, { createdAt: 1700000100, content: 'newer' });
  const a = pull({ anchor: found([older, newer]) });
  assertAnchorWritten(a.log, newer, 'PA9 newer');
  assert(a.res.body.anchor && a.res.body.anchor.id === newer.id, `anchor.id is the newer's; got ${show(a.res.body.anchor)}`);
  const x = sign(curatorKey, { createdAt: 1700000200, content: 'x' });
  const y = sign(curatorKey, { createdAt: 1700000200, content: 'y' });
  const [low, high] = x.id < y.id ? [x, y] : [y, x];
  const b = pull({ anchor: found([high, low]) });
  assertAnchorWritten(b.log, low, 'PA9 same second');
  assert(b.res.body.anchor && b.res.body.anchor.id === low.id, `anchor.id is the lower id; got ${show(b.res.body.anchor)}`);
});

// ── AC7 ──
test('PA10 [AC7]: a letter of another kind, author or d tag, with a bad id or signature, or malformed, is set aside', () => {
  const badId = sign(curatorKey, { content: 'bad id' }); badId.id = flip(badId.id);
  const badSig = sign(curatorKey, { content: 'bad sig' }); badSig.sig = flip(badSig.sig);
  // Letters that make verifyEvent throw, or that the guards before it turn away.
  const noContent = sign(curatorKey, { content: 'no content' }); delete noContent.content;
  const stringDate = sign(curatorKey, { content: 'a string date' }); stringDate.created_at = String(stringDate.created_at);
  const noTags = sign(curatorKey, { content: 'no tags' }); delete noTags.tags;
  const bad = {
    'kind 39998': sign(curatorKey, { kind: 39998 }),
    'the stranger': sign(strangerKey),
    'd moth-supersets': sign(curatorKey, { d: 'moth-supersets' }),
    'a changed id': badId,
    'a changed signature': badSig,
    'content deleted': noContent,
    'created_at a string': stringDate,
    'null': null,
    'no tags': noTags,
    'd other, then d moth-superset': sign(curatorKey, { d: 'other', content: 'second d', extra: [['d', 'moth-superset']] }),
  };
  for (const [what, ev] of Object.entries(bad)) {
    const out = pull({ anchor: found([ev]) });
    assertRefused(out, 'anchor-not-found', `PA10 ${what}`);
    assert(out.res.body.setAside === 1, `PA10 ${what}: setAside is 1; got ${show(out.res.body.setAside)}`);
  }
  const all = pull({ anchor: found(Object.values(bad)) });
  assertRefused(all, 'anchor-not-found', 'PA10 together');
  const n = Object.keys(bad).length;
  assert(all.res.body.setAside === n, `PA10 together: setAside is ${n}; got ${show(all.res.body.setAside)}`);
});

test('PA11 [AC7]: a stranger\'s letter beside the curator\'s: the curator\'s is written, the stranger\'s named nowhere', () => {
  const theirs = sign(strangerKey, { content: 'not the curator' });
  const { res, log } = pull({ anchor: found([theirs, LETTER]) });
  assert(res.status === 200, `200; got ${res.status} ${show(res.body)}`);
  assertAnchorWritten(log, LETTER, 'PA11');
  assert(!writes(log).some((e) => names(e, theirs.id)), 'no statement names the stranger\'s letter\'s id');
  assert(!publishes(log).some((e) => names(e, theirs.id)), 'the stranger\'s letter is not published');
});

// ── AC6 ──
test('PA12 [AC6]: relays read and nothing there: 409 anchor-not-found, its sentence character for character', () => {
  const out = pull({ anchor: found([]) });
  assertRefused(out, 'anchor-not-found', 'PA12');
  const b = out.res.body;
  assert(b.error === NOT_FOUND(ADDRESS, HINTS), `the sentence, character for character; got ${show(b.error)}`);
  assert(b.supersetUuid === ADDRESS && same(b.relays, HINTS) && same(b.unreachable, []) && b.setAside === 0, `supersetUuid, relays, unreachable [], setAside 0; got ${show(b)}`);
  assert(same(Object.keys(b).sort(), ['code', 'error', 'relays', 'setAside', 'success', 'supersetUuid', 'unreachable']), `the body's keys; got ${show(Object.keys(b))}`);
});

test('PA13 [AC6]: no relay read: 409 anchor-unread, its sentence character for character', () => {
  const out = pull({ anchor: { json: { success: false, events: [], error: 'Could not read both', relays: HINTS, unreachable: HINTS } } });
  assertRefused(out, 'anchor-unread', 'PA13');
  const b = out.res.body;
  assert(b.error === UNREAD(ADDRESS, HINTS), `the sentence, character for character; got ${show(b.error)}`);
  assert(b.supersetUuid === ADDRESS && same(b.relays, HINTS) && same(b.unreachable, HINTS), `supersetUuid, relays, unreachable both hints; got ${show(b)}`);
  assert(same(Object.keys(b).sort(), ['code', 'error', 'relays', 'success', 'supersetUuid', 'unreachable']), `the body's keys; got ${show(Object.keys(b))}`);
});

test('PA14 [AC6]: a request that rejects, an answer that isn\'t JSON, or one with no success key, is answered as PA13', () => {
  for (const [what, anchor] of [['rejects', { reject: true }], ['not JSON', { notJson: true }], ['no success key', { json: { events: [LETTER] } }]]) {
    const out = pull({ anchor });
    assertRefused(out, 'anchor-unread', `PA14 ${what}`);
    assert(out.res.body.error === UNREAD(ADDRESS, HINTS), `PA14 ${what}: the sentence; got ${show(out.res.body.error)}`);
    assert(same(out.res.body.unreachable, HINTS) && same(out.res.body.relays, HINTS), `PA14 ${what}: unreachable is the community relay; got ${show(out.res.body)}`);
  }
});

test('PA15 [AC6]: a read that answers with an unreachable list and nothing there: anchor-not-found, the list passed on as it came', () => {
  const out = pull({ anchor: found([], [HINTS[0]]) });
  assertRefused(out, 'anchor-not-found', 'PA15');
  assert(same(out.res.body.unreachable, [HINTS[0]]), `unreachable is the list the relay route answered; got ${show(out.res.body.unreachable)}`);
  assert(out.res.body.error === NOT_FOUND(ADDRESS, HINTS), `the sentence; got ${show(out.res.body.error)}`);
});

// ── AC5 ──
test('PA16 [AC5]: the link, from the superset the header is the concept for, with no properties, and none when the node is gone', () => {
  const { res, log } = pull();
  const links = linkWrites(log);
  assert(links.length === 1, `one IS_A_SUPERSET_OF statement; got ${show(links.map((e) => e.cypher))}`);
  const l = links[0];
  assert(/MERGE/.test(l.cypher) && Object.values(l.params || {}).includes(LOCAL) && Object.values(l.params || {}).includes(ADDRESS), `it MERGEs from ${LOCAL} to ${ADDRESS}; got ${show(l)}`);
  assert(/\[\w*:IS_A_SUPERSET_OF\]/.test(l.cypher), `the relationship carries no property map; got ${l.cypher}`);
  assert(same(l.params, { from: LOCAL, to: ADDRESS }), `from is the local superset, to the anchor; got ${show(l.params)}`);
  assert(flat(l.cypher) === LINK, `the statement, character for character (spaces folded): ${LINK}; got ${flat(l.cypher)}`);
  const sup = log.filter((e) => e.via === 'read' && /IS_THE_CONCEPT_FOR/.test(e.cypher));
  assert(sup.length === 1 && flat(sup[0].cypher).includes('{uuid:$h})-[:IS_THE_CONCEPT_FOR]->(s)') && same(sup[0].params, { h: `39998:${TA}:moth` }),
    `one superset read, {uuid:$h})-[:IS_THE_CONCEPT_FOR]->(s) with h the header at the assistant's pubkey; got ${show(sup)}`);
  assert(res.body.anchor && res.body.anchor.link === 'made' && res.body.anchor.linkFrom === LOCAL, `anchor.link made, linkFrom ${LOCAL}; got ${show(res.body.anchor)}`);
  assert(!log.some((e) => names(e, BUILT)), `no statement names ${BUILT}, an address built from the slug`);

  // The node at the address gone between the anchor step and the link: the MERGE answers no row.
  const gone = pull({ goneBeforeLink: true });
  assert(gone.res.status === 200 && gone.res.body.success === true, `gone: 200; got ${gone.res.status} ${show(gone.res.body)}`);
  assert(linkWrites(gone.log).length === 1, `gone: the link's statement ran once; got ${linkWrites(gone.log).length}`);
  assert(gone.res.body.anchor && gone.res.body.anchor.link === 'none' && gone.res.body.anchor.linkFrom === null, `gone: link none, linkFrom null; got ${show(gone.res.body.anchor)}`);
  assertWalked(gone.log, 'PA16 gone');
});

test('PA17 [AC5]: no assistant key, no header, no superset, two supersets, a superset with no uuid: no link, and the walk still runs', () => {
  const cases = {
    'no assistant key': { assistant: null },
    'no header': { header: false },
    'a header with no superset': { supersets: [] },
    'a header with two supersets': { supersets: [LOCAL, `39999:${TA}:moths-superset-two`] },
    'a superset with no uuid': { supersets: [null] },
  };
  for (const [what, over] of Object.entries(cases)) {
    const { res, log } = pull(over);
    assert(res.status === 200 && res.body.success === true, `PA17 ${what}: 200; got ${res.status} ${show(res.body)}`);
    assert(linkWrites(log).length === 0, `PA17 ${what}: no IS_A_SUPERSET_OF statement; got ${show(linkWrites(log))}`);
    assert(res.body.anchor && res.body.anchor.link === 'none' && res.body.anchor.linkFrom === null, `PA17 ${what}: link none, linkFrom null; got ${show(res.body.anchor)}`);
    assertWalked(log, `PA17 ${what}`);
  }
});

test('PA18 [AC5]: a curator who is the assistant, or a superset at the anchor\'s address: no link, and the walk runs', () => {
  const own = `39999:${TA}:moth-superset`;
  const ownReference = {
    address: own, curator: TA,
    manifest: manifest({ communityReference: { headerATag: `39998:${TA}:moth` } }),
    node: { labels: ['NostrEvent', 'ListItem', 'TapestryNode', 'Superset'], id: LETTER.id, pubkey: TA, kind: 39999 },
  };
  const cases = {
    'the curator is the assistant, and its superset is the anchor': { ...ownReference, supersets: [own] },
    'the curator is the assistant, and its superset is at another address': { ...ownReference, supersets: [LOCAL] },
    'another curator, and the header is the concept for the anchor': { node: LABELLED, supersets: [ADDRESS] },
  };
  for (const [what, over] of Object.entries(cases)) {
    const { res, log } = pull(over);
    assert(res.status === 200, `PA18 ${what}: 200; got ${res.status} ${show(res.body)}`);
    assert(linkWrites(log).length === 0, `PA18 ${what}: no IS_A_SUPERSET_OF statement; got ${show(linkWrites(log))}`);
    assert(res.body.anchor && res.body.anchor.link === 'none' && res.body.anchor.linkFrom === null && res.body.anchor.source === 'graph', `PA18 ${what}: anchor.source graph, link none; got ${show(res.body.anchor)}`);
    assert(walkReads(log).length === 3, `PA18 ${what}: the walk ran; got ${walkReads(log).length} requests`);
  }
});

// ── AC8 ──
test('PA19 [AC8]: a second pull finds the anchor and the link, and fetches nothing for the anchor', () => {
  const { results, log } = pull({ runs: 2 });
  assert(results[0].body.anchor && results[0].body.anchor.source === 'relay' && results[0].body.anchor.link === 'made', `the first wrote them; got ${show(results[0].body)}`);
  const second = results[1].body;
  assert(results[1].status === 200 && second.anchor && second.anchor.source === 'graph' && second.anchor.link === 'present', `the second: source graph, link present; got ${results[1].status} ${show(second)}`);
  assert(anchorReads(log.filter((e) => e.run === 1)).length === 0, 'the second made no request for the anchor');
});

// ── AC9 ──
test('PA20 [AC9]: the walk is as it was: a walked letter is published and handed to executeCypher, a stranger\'s skipped', () => {
  const wing = sign(curatorKey, { d: 'moth-wing', content: 'wing', extra: [['n', ADDRESS]] });
  const { res, log } = pull({ walk: { n: [wing] } });
  assert(res.status === 200 && res.body.anchor && res.body.anchor.source === 'relay', `200, anchor fetched; got ${res.status} ${show(res.body)}`);
  const pub = publishes(log).find((e) => e.body && e.body.event && e.body.event.id === wing.id);
  assert(pub, 'the walk published its letter');
  const ex = executes(log);
  assert(ex.length === 1 && log.indexOf(ex[0]) > log.indexOf(pub), `the walked letter's import went to executeCypher, once, after its publish, and nothing went before; got ${ex.length}`);
  const uuid = `39999:${CURATOR}:moth-wing`;
  assert(res.body.errors.some((e) => e.step === 'materialize' && e.uuid === uuid && e.message === NOT_INSTALLED), `it is under errors with the step materialize; got ${show(res.body.errors)}`);
  assert(res.body.fetched === 1 && res.body.materialized === 0, `fetched 1, materialized 0; got ${show(res.body)}`);

  // A stranger's letter claiming the anchor through n: the trust gate skips it.
  const theirs = sign(strangerKey, { d: 'moth-wing', content: 'not the curator', extra: [['n', ADDRESS]] });
  const t = pull({ walk: { n: [theirs] } });
  const theirUuid = `39999:${STRANGER}:moth-wing`;
  assert(t.res.status === 200 && t.res.body.skipped === 1, `the stranger: skipped 1; got ${t.res.status} ${show(t.res.body)}`);
  assert(t.res.body.errors.some((e) => e.step === 'trust-gate' && e.uuid === theirUuid), `the stranger: an entry under errors with the step trust-gate; got ${show(t.res.body.errors)}`);
  assert(!publishes(t.log).some((e) => names(e, theirs.id)), 'the stranger\'s letter is not published');
  assert(executes(t.log).length === 0, `the stranger's letter is not handed to executeCypher; got ${executes(t.log).length} calls`);
  assert(!writes(t.log).some((e) => names(e, theirUuid)), 'no statement names the stranger\'s letter');
});

test('PA21 [AC9]: the early refusals keep their status and words, and read, write and ask nothing', () => {
  // Story graph-operations-first-slice #112 (ADR 0112 Decision 9) left two: no handle, and no reference, which a
  // reference that isn't a header address also answers. The 400s for a malformed headerATag and for no relay hints went.
  const tag = `30000:${CURATOR}:moth`;
  const none = 'no communityReference for handle "moth" \u2014 Phase B pull is only available for concepts of the installed firmware whose header points at a community concept';
  const cases = [
    ['no handle', { handle: '' }, 'handle is required'],
    ['no reference', { manifest: manifest({}) }, none],
    ['a reference that isn\'t a header address', { manifest: manifest({ communityReference: { headerATag: tag } }) }, none],
  ];
  for (const [what, over, error] of cases) {
    const { res, log } = pull(over);
    assert(res.status === 400 && same(res.body, { success: false, error }), `PA21 ${what}: 400 { success: false, error: ${show(error)} }; got ${res.status} ${show(res.body)}`);
    assert(log.length === 0, `PA21 ${what}: no read, write or request; got ${show(log)}`);
  }
});

test('PA22 [AC6]: the old refusal\'s words are gone from the route\'s source', () => {
  const src = fs.readFileSync(PULL, 'utf8');
  for (const w of ['Run firmware install first', '#11 anchor missing']) assert(!src.includes(w), `pullClassThread.js has no ${show(w)}`);
});

// ── Decision 4: a step that stops halfway ──
test('PA23 [AC3]: a label statement that fails answers 500; the next pull finds the letter and labels it', () => {
  const nth = buildImportCypher(LETTER).length + buildPruneCypher(LETTER, { derivedEdges: true }).length + 1;
  const { results, log } = pull({ runs: 2, failWrite: nth });
  const failed = log.find((e) => e.failed);
  assert(failed && failed.run === 0 && failed.cypher === LABEL, `the label statement of the first run failed; got ${show(failed)}`);
  // The failure answers through answerFailure since story 112 (ADR security-auth-exposure/0008): its own words, not the error's.
  assert(results[0].status === 500 && same(results[0].body, { success: false, error: 'Could not pull the community class thread.' }), `the first: 500 { success: false, error }; got ${results[0].status} ${show(results[0].body)}`);
  assert(publishes(log.filter((e) => e.run === 0)).length === 0, 'the first published nothing');
  const second = results[1];
  assert(second.status === 200 && second.body.anchor && second.body.anchor.source === 'labelled', `the second: 200, anchor.source labelled; got ${second.status} ${show(second.body)}`);
  assert(anchorReads(log.filter((e) => e.run === 1)).length === 0, 'the second made no request for the anchor');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
