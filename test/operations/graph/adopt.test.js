'use strict';
/**
 * graph adopt — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md (AC1–AC5)
 *   ADR:   engineering-team/decisions/dlist-watchlist/0004-graph-adopt-one-transaction-per-item.md (Decisions 1–10)
 *   Plan:  engineering-team/stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.test-plan.md
 *
 * Stack-free: the real catalog over the graph test/helpers/adoptGraph.js seeds (its header says what each node is
 * for), every statement run by test/helpers/cypherEngine.js (writes, the uniqueness rules and locks as Neo4j has them);
 * the items on the instance's own relay, ws://127.0.0.1:7777, through test/helpers/relayFake.js; and the rank reads
 * (the local strfry, outside relays, the relay host guard) through test/helpers/rankFake.js, which replaces
 * src/operations/catalog/graph/_rank.js's defaultDeps (the ADR's seam). The harness's spy watches everything that
 * signs or reads a key.
 *
 * beagle stands for rabbit breed: its section requires name, slug and description. The owner's Watchlist entry
 * "beagles" watches WATCHED, a peer's DList header, into beagle. The owner's Map names provider for 30382:rank.
 *
 * Runs (each over a fresh copy of the seed unless it says otherwise):
 *   MAIN      one item at a time: Lionhead (own element, a new external source), Holland Lop (an unlinked external
 *             source reused), Mini Rex (the item path, tolerated), Lucky (the name taken), Jersey Wooly (rank 5), Satin
 *             (rank from the outside relay), Havana (the newest assertion), Rhinelander (kind 9999, by id), a second
 *             Lionhead (its external source's name clashes), and Lionhead again
 *   NORANK    every skip decided before the rank: already adopted, own, not watched, not found
 *   RANKSKIP  the rank's skips and a failure: rank too low, no assertion, a rank that isn't a number, no schema
 *   VARIANT   one per rank fixture: no Map, the Map unreadable, no rank provider, the assertion unreadable (scan,
 *             relay), a relay that isn't public, a broader Map key
 *   LIST      a dry run over WATCHED, then the real run on the same graph
 *   CAPS      a list a call can't finish (MAX_ITEMS 2), carried on with next.until
 *   SETUP     the set-up check, one seed lacking each piece
 *   INPUTS    the input refusals; ACCESS who may call it, the command and the listing
 *   TOGETHER  two adopts of one item at once; MEANWHILE another adopt links the item's external source just before
 *             this one's lock
 *   Review round 1 (ADR dlist-watchlist/0004 Amendment 3, the owner's rulings of 2026-12-09):
 *   KIND-SPLIT a second holding more than PAGE (3) items, two of each kind; CROWDED one still full split by kind (PAGE 2);
 *             CAP-SECOND five items in one second, MAX_ITEMS 2; BUDGET a call whose BUDGET_MS is already spent;
 *             TWO-HEADERS an item two watched headers name, by item and by list; QUOTED-MEANWHILE the re-check under the
 *             lock for a d tag holding " and \ ; RELAY the own relay refusing the connection or not answering a request
 *   Amendment 3.2's cursor: SKIPPED-SECOND a second of five items, all skipped (rank-too-low, own), MAX_ITEMS 2;
 *             BAD-CURSOR after without until, on an item call, and not 64 hex
 *
 *   AD1  AC1: an item that fits becomes the owner's own element, holding the item's name and section
 *   AD2  AC1: a new external source in the owner's shape, linked from the new element by SOURCED_FROM
 *   AD3  AC1: one change entry, graph adopt, with an item-adopted change; the answer gives it
 *   AD4  AC1: an unlinked external source naming the item is reused, and no second one is made
 *   AD5  AC2: an item that doesn't fit comes in as its author's node, tolerated, with an inherit external source
 *   AD6  Decision 8: the owner already has an element of the item's name: the item path, nameTaken
 *   AD7  AC1, open question 3: a rank of exactly 5 adopts; an item with two z tags matches by either
 *   AD8  Decision 6: the local strfry first, the Map's outside relay only when it holds none
 *   AD9  Decision 6: the newest assertion wins
 *   AD10 Decision 1: a kind 9999 item, adopted by its id, its external source's bTag the id
 *   AD11 Decision 7.5: an external source's name taken by another bTag gains the item's d tag
 *   AD12 AC3: an item adopted twice in a row is skipped the second time: one external source, one link
 *   AD13 AC3, Decision 5.4: already adopted, by either path, is skipped with no rank read
 *   AD14 AC3, Decision 5.3: the owner's item and the assistant's are own, with no rank read
 *   AD15 AC3, Decision 3: not watched: no entry, no concept (none named; not a concept), watched twice
 *   AD16 Decision 3: a Watchlist entry by another author doesn't count
 *   AD17 AC3, Decision 4: not found: an address the relay doesn't hold; an event that isn't a list item
 *   AD18 AC3: none of NORANK's calls writes, records, signs or reads a rank
 *   AD19 AC3, Decision 6: rank too low gives the rank and the cutoff
 *   AD20 AC3, Decision 6: no rank: no assertion; a rank tag that isn't a number
 *   AD21 Decision 7.3: a refusal tolerate can't help (no schema) is failed, with its words
 *   AD22 AC3: none of RANKSKIP's calls writes, records or signs
 *   AD23 Decision 6: no rank, each reason the Map gives: no-owner-map, map-unreadable, no-rank-provider
 *   AD24 Decision 6: no rank when the assertion can't be read: the scan fails; the relay can't be reached
 *   AD25 Decision 6: the Map's relay whose host isn't public isn't read
 *   AD26 Decision 6: a broader Map key (30382) counts
 *   AD27 AC4: a list: every item once, each with its outcome, counted
 *   AD28 AC4: a dry run shows the items already in as already adopted, and leaves the graph as it was
 *   AD29 AC4, Decision 7: the dry run answers what the real run then does
 *   AD30 Decision 6: a list reads the Map once and each author's assertion once
 *   AD31 Decision 4: an address read twice is adopted once, at its newest version
 *   AD32 AC4, Decision 4: a list a call can't finish carries on with next.until, each item adopted once
 *   AD33 Decision 2: not-set-up names each missing piece, and reads nothing
 *   AD34 Decision 1: no-source, two-sources, bad-item, bad-list
 *   AD35 Decision 4: a list no own Watchlist entry watches is refused not-watched-list, before reading
 *   AD36 AC5: a visitor gets 401 and a stranger 403; an admin is answered as the owner is
 *   AD37 AC5: the command, with no sign-in, answers what the route answers
 *   AD38 AC5, Decision 1, Amendment 3.2: listed with its inputs (after among them) and refusals (bad-cursor); /docs
 *   AD39 AC5, Decision 9: the declaration and its description: the order of the checks, the reasons, the owner's rank
 *        and Watchlist
 *   AD40 AC5, Decision 10: the catalog's row and "At a glance"
 *   AD41 AC5, principle 4: adopting signs nothing, on either path
 *   AD42 Decision 9: every answer validates against the declared result
 *   AD43 Decision 7.1–7.2: two adopts of one item at once: one adopts, the other is already adopted
 *   AD44 Decision 7.2: the check again under the lock: a link made meanwhile makes it already adopted, nothing written
 *   AD45 Amendment 3.1: a second more crowded than PAGE is read again, split by kind: every item once, next null
 *   AD46 Amendment 3.1: a second still full split by kind is named in crowded { second, read, note }; the call goes on
 *   AD47 Amendment 3.1: crowded is null for an item call and [] for a list call with nothing crowded; declared
 *   AD48 Amendment 3.2: MAX_ITEMS, five in one second: at most 2 a call, next { until, after }, each answered once
 *   AD49 Amendment 3.2: BUDGET_MS spent: at most the item in hand, next.until not past that second
 *   AD50 Amendment 3.3: an item two watched headers name, by item: not-watched, watched-twice, naming both headers
 *   AD51 Amendment 3.3: the same item by list, over either header: skipped the same way; nothing changes for it
 *   AD52 Amendment 3.4: the re-check under the lock finds an address with " and \ in its d tag: already-adopted
 *   AD53 Amendment 3.5: the declared change line declares item-adopted's eight fields and every field it carries
 *   AD54 Amendment 3.6: the own relay's connection fails: item and list calls refused 500 failed, nothing written
 *   AD55 Amendment 3.6: an item call's request unanswered: the item failed, nothing written
 *   AD56 Amendment 3.6: a list call's first read unanswered: refused 500 failed, nothing written
 *   AD57 Amendment 3.6: a list call's later read unanswered: it stops with next.until; following it adopts each once
 *   AD58 Amendment 3.2: a second of more than MAX_ITEMS items, all skipped (rank-too-low, own): following next ends
 *   AD59 Amendment 3.2: after without until is refused bad-cursor (400), nothing read
 *   AD60 Amendment 3.2: after on an item call is refused bad-cursor
 *   AD61 Amendment 3.2: an after that isn't 64 hex is refused bad-cursor
 *   Review round 2 (ADR dlist-watchlist/0004 Amendment 4, the owner's ruling of 2026-12-09):
 *   AD62 Amendment 4.1: two versions of one address in one second, a stop due right after the newer: answered once
 *   AD63 Amendment 4.1: the newer version skipped watched-twice; the older, in the same second, is never adopted
 *   AD64 Amendment 4.1: the description says newest-only across calls rests on the relay keeping only the newest
 *   AD65 Amendment 4.2: a crowded second a call stops inside is named by it and by the resuming call, each its read
 *   AD66 Amendment 4.3: BUDGET_MS spent on a resumed call (until, after): it still answers an item; next ends
 *   AD67 Amendment 4.4: the catalog's adopt row names after, next.after, crowded and bad-cursor
 *   AD68 Amendment 4.5: after names the last item passed, never "the last item answered"
 *   AD69 (story graph-operations-first-slice #100, ADR graph-operations-first-slice/0100 Decision 5) beagle protected
 *        by the owner: an admin's adoption into it fails, reason protected-concept, writing nothing; a local caller's
 *        adopts it
 *   A commit that can't be confirmed:
 *   AD70 an item call answers 500 outcome-unknown, naming the item, whether or not the commit was saved; the same call
 *        again leaves the item adopted once
 *   AD71 a list call stops at that item: the items before it stay adopted and are counted in the answer, and no item
 *        after it is tried
 *   AD72 a dry run, which commits nothing, answers as ever
 *   AD73 the description and the catalog's row say what a call answers then
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const AG = require('../../helpers/adoptGraph');
const RF = require('../../helpers/rankFake');
const CG = require('../../helpers/cypherGraphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, assert, show } = S;
const { ITEMS, KEYS, refOf, WATCHED, HEADERS, ROUTE } = AG;
const { test, run } = S.makeSuite('operations: graph adopt');

const DECL = path.join(ROOT, 'src/operations/catalog/graph/adopt.js');
const REASONS = ['not-found', 'not-watched', 'own', 'already-adopted', 'no-rank', 'rank-too-low'];
// crowded: review round 1 (ADR dlist-watchlist/0004 Amendment 3, item 1), as import nostr answers it.
const ANSWER_KEYS = ['counts', 'crowded', 'dryRun', 'items', 'list', 'next', 'source'];
const ITEM_KEYS = ['author', 'change', 'detail', 'element', 'externalSource', 'item', 'nameTaken', 'outcome', 'path', 'rank', 'reason', 'reused', 'tolerated'].sort();
const OWN_SENTENCE = (name) => `The ${name} in our beagles is our own element, adopted from this author's item on a watched DList.`;
const ITEM_SENTENCE = (name) => `The ${name} in our beagles is this author's item, adopted from a watched DList.`;
const sourceName = (name, author) => `${name}, from ${AG.short(author.pubkey)}`;

/** The inputs a list call carries on with: next's until, and its after when it gives one (Amendment 3.2). */
const cursorOf = (next) => ({ until: next.until, ...(typeof next.after === 'string' ? { after: next.after } : {}) });

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/adopt.js does not exist yet (ADR dlist-watchlist/0004 Decision 1)');
}

// ── reading answers ──
/** `id`'s answer data, asserted 200 with Decision 9's shape. */
function answerOf(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true && x.body.data && Array.isArray(x.body.data.items), `${id} must answer 200 with { source, list, dryRun, counts, items, next } (ADR dlist-watchlist/0004 Decision 9); got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
/** The one item of a single-item call. */
function itemOf(a, id) {
  const d = answerOf(a, id);
  assert(d.items.length === 1 && d.source === 'item', `${id}: an item call answers source 'item' and exactly one item (Decision 9); got source ${show(d.source)}, ${d.items.length} items`);
  return d.items[0];
}
function adopted(a, id, path_) {
  const it = itemOf(a, id);
  assert(it.outcome === 'adopted' && it.reason === null, `${id} must be adopted, with reason null (AC1/AC2, Decision 9); got ${show(it).slice(0, 700)}`);
  if (path_) assert(it.path === path_, `${id} is adopted by the ${path_} path (Decision 7.3); got path ${show(it.path)}`);
  return it;
}
function skipped(a, id, reason) {
  const it = itemOf(a, id);
  assert(it.outcome === 'skipped' && it.reason === reason, `${id} must be skipped ${reason} (AC3, Decision 5); got ${show({ outcome: it.outcome, reason: it.reason, detail: it.detail })}`);
  assert(it.change === null, `${id}: a skipped item records no change (AC3); got change ${show(it.change)}`);
  return it;
}
/** Whether an item's detail says `word` (Decision 6: "The answer says which"). */
const says = (it, word) => show(it.detail).includes(word);
function refused(a, id, status, code) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.success === false && x.body.code === code, `${id} must be refused ${status} ${code} (ADR dlist-watchlist/0004); got ${x.status} ${show(x.body).slice(0, 500)}`);
  assert(typeof x.body.error === 'string' && x.body.error.length > 0, `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}
const reads = (log) => log.filter((e) => e.call === 'scanLocal' || e.call === 'readRelay');
const relayReqs = (log) => log.filter((e) => e.at === 'req');
const changesOf = (entry) => (entry && Array.isArray(entry.changes) ? entry.changes : []);
const adoptEntries = (s) => AG.entriesIn(s).filter((e) => e.operation === 'graph adopt');
const itemAdopted = (s, ref) => adoptEntries(s).filter((e) => changesOf(e).some((c) => c.change === 'item-adopted' && c.item === ref));

// ── the runs ──
const memo = {};
function once(name, fn) { if (!memo[name]) memo[name] = fn(); return memo[name]; }
const one = (e) => ({ item: refOf(e) });

function mainRun() {
  return once('main', async () => {
    const { file, k } = await AG.fresh('adopt-main');
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, spy: true, requests: [
      AG.adopt('own-new', one(ITEMS.lionhead)),
      AG.adopt('reuse', one(ITEMS.hollandLop)),
      AG.adopt('tolerated', one(ITEMS.miniRex)),
      AG.adopt('name-taken', one(ITEMS.luckyItem)),
      AG.adopt('edge', one(ITEMS.jerseyWooly)),
      AG.adopt('far', one(ITEMS.satin)),
      AG.adopt('newest', one(ITEMS.havana)),
      AG.adopt('nine', { item: ITEMS.rhinelander.id }),
      AG.adopt('clash', one(ITEMS.lionheadTwo)),
      AG.adopt('again', one(ITEMS.lionhead)),
    ] });
    return { a, k, before, after: a.state(), rankLog: a.rankLog() };
  });
}
function noRankRun() {
  return once('norank', async () => {
    const { file, k } = await AG.fresh('adopt-norank');
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, spy: true, requests: [
      AG.adopt('aa-item', one(ITEMS.englishLop)),
      AG.adopt('aa-own', one(ITEMS.flemishGiant)),
      AG.adopt('own-owner', one(ITEMS.polish)),
      AG.adopt('own-ta', one(ITEMS.chinchilla)),
      AG.adopt('nw-entry', one(ITEMS.cavy)),
      AG.adopt('nw-concept', one(ITEMS.hamster)),
      AG.adopt('nw-not-header', one(ITEMS.gerbil)),
      AG.adopt('nw-twice', one(ITEMS.ferret)),
      AG.adopt('nw-others', one(ITEMS.petBreed)),
      AG.adopt('nf-missing', { item: AG.MISSING_ITEM }),
      AG.adopt('nf-kind', { item: ITEMS.note.id }),
    ] });
    return { a, k, before, after: a.state(), rankLog: a.rankLog() };
  });
}
function rankSkipRun() {
  return once('rankskip', async () => {
    const { file, k } = await AG.fresh('adopt-rankskip');
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, spy: true, requests: [
      AG.adopt('too-low', one(ITEMS.silverFox)),
      AG.adopt('no-assertion', one(ITEMS.harlequin)),
      AG.adopt('not-a-number', one(ITEMS.thrianta)),
      AG.adopt('failed', one(ITEMS.scrollItem)),
    ] });
    return { a, k, before, after: a.state(), rankLog: a.rankLog() };
  });
}
/** One rank fixture's run: one item, over a fresh seed. */
function variantRun(variant, item) {
  return once(`variant-${variant}`, async () => {
    const { file, k } = await AG.fresh(`adopt-${variant}`);
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, rank: AG.rankFixture(variant), requests: [AG.adopt('v', one(item))] });
    return { a, k, before, after: a.state(), rankLog: a.rankLog() };
  });
}
function listRuns() {
  return once('list', async () => {
    const { file, k } = await AG.fresh('adopt-list');
    const before = CG.readState(file);
    const dry = AG.runAdopt({ file, items: AG.LIST_ITEMS, spy: true, requests: [AG.adopt('dry', { list: WATCHED, dryRun: true })] });
    const afterDry = CG.readState(file);
    const real = AG.runAdopt({ file, items: AG.LIST_ITEMS, requests: [AG.adopt('real', { list: WATCHED })] });
    return { dry, real, k, before, afterDry, after: real.state(), dryRankLog: dry.rankLog(), realRankLog: real.rankLog() };
  });
}
const CAPS_ITEMS = ['Caps One', 'Caps Two', 'Caps Three', 'Caps Four', 'Caps Five'].map((name, i) => AG.itemEvent(KEYS.avi, { name, description: `${name}, a breed`, at: AG.T0 + 200 + i }));
function capsRuns() {
  return once('caps', async () => {
    const { file, k } = await AG.fresh('adopt-caps');
    const pages = [];
    let cursor = {};
    for (let i = 0; i < 5; i++) {
      const a = AG.runAdopt({ file, items: CAPS_ITEMS, rank: AG.rankFixture('standard', { caps: { MAX_ITEMS: 2 } }), requests: [AG.adopt('page', { list: WATCHED, ...cursor })] });
      const d = answerOf(a, 'page');
      pages.push(d);
      if (!d.next) break;
      cursor = cursorOf(d.next);
    }
    return { pages, k, after: CG.readState(file) };
  });
}
const SETUP_CASES = Object.freeze([
  ['watchlist', ['watchlist'], [/watchlist/i]],
  ['externalSource', ['externalSource'], [/external.?source/i]],
  ['sourceType', ['sourceType'], [/source.?type/i]],
  ['nostr', ['nostr'], [/nostr/]],
  ['sourcedFrom', ['sourcedFrom'], [/SOURCED_FROM|sourced from/i]],
  ['all', ['watchlist', 'externalSource', 'sourceType', 'sourcedFrom'], [/watchlist/i, /external.?source/i, /source.?type/i, /SOURCED_FROM|sourced from/i]],
]);
function setupRuns() {
  return once('setup', async () => {
    const out = {};
    for (const [name, without] of SETUP_CASES) {
      const { file } = await AG.fresh(`adopt-setup-${name}`, { without });
      const before = CG.readState(file);
      const a = AG.runAdopt({ file, requests: [AG.adopt('setup', one(ITEMS.lionhead)), AG.adopt('setup-list', { list: WATCHED })] });
      out[name] = { a, before, after: a.state(), relayLog: a.relayLog(), rankLog: a.rankLog() };
    }
    return out;
  });
}
function inputsRun() {
  return once('inputs', async () => {
    const { file, k } = await AG.fresh('adopt-inputs');
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, requests: [
      AG.adopt('no-source', {}),
      AG.adopt('two-sources', { item: refOf(ITEMS.lionhead), list: WATCHED }),
      AG.adopt('bad-item', { item: 'not an item' }),
      AG.adopt('bad-list', { list: 'not a list' }),
      AG.adopt('not-watched-list', { list: HEADERS.unwatched }),
    ] });
    return { a, k, before, after: a.state(), relayLog: a.relayLog(), rankLog: a.rankLog() };
  });
}
function accessRun() {
  return once('access', async () => {
    const { file, k } = await AG.fresh('adopt-access');
    const a = AG.runAdopt({ file, requests: [
      AG.adopt('visitor', one(ITEMS.englishLop), 'visitor'),
      AG.adopt('stranger', one(ITEMS.englishLop), 'stranger'),
      AG.adopt('admin', one(ITEMS.englishLop), 'admin'),
      AG.adopt('owner', one(ITEMS.englishLop), 'owner'),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], cli: [{ id: 'cli', argv: ['graph', 'adopt', '--item', refOf(ITEMS.englishLop)] }] });
    return { a, k };
  });
}
function togetherRun() {
  return once('together', async () => {
    const { file, k } = await AG.fresh('adopt-together');
    const a = AG.runAdopt({ file, requests: [{ together: [AG.adopt('t1', one(ITEMS.lionhead)), AG.adopt('t2', one(ITEMS.lionhead))] }] });
    return { a, k, after: a.state() };
  });
}
function meanwhileRun() {
  return once('meanwhile', async () => {
    const { file, k } = await AG.fresh('adopt-meanwhile');
    const s = CG.readState(file);
    // Another adopt, holding the lock on beagle's header, links Holland Lop's external source and commits just before
    // this call's first write that names beagle (its lock, Decision 7.1).
    s.failures = { meanwhile: [{ match: k.beagle, rels: [{ from: k.lucky, to: k.hollandLopSource, type: 'SOURCED_FROM' }] }] };
    CG.writeState(file, s);
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, requests: [AG.adopt('m', one(ITEMS.hollandLop))] });
    return { a, k, before, after: a.state() };
  });
}

// ── AC1: an item that fits becomes the owner's own element ──
test('AD1 [AC1, Decisions 7.3 and 9]: an item that fits becomes a new element of beagle, the owner\'s own, holding the item\'s name and its section\'s fields; the answer says adopted by the own-element path', async () => {
  const { a, k, after } = await mainRun();
  const it = adopted(a, 'own-new', 'own-element');
  const d = answerOf(a, 'own-new');
  assert(d.dryRun === false && d.list === null && d.next === null, `an item call: dryRun false, list null, next null (Decision 9); got ${show({ dryRun: d.dryRun, list: d.list, next: d.next })}`);
  assert(show(d.counts) === show({ adopted: 1, skipped: 0, failed: 0 }), `counts { adopted: 1, skipped: 0, failed: 0 } (Decision 9); got ${show(d.counts)}`);
  assert(it.item === refOf(ITEMS.lionhead) && it.author === KEYS.avi.pubkey, `item and author name Lionhead and avi; got ${show({ item: it.item, author: it.author })}`);
  assert(it.rank === 7 && it.reused === false && it.nameTaken === false && Array.isArray(it.tolerated) && it.tolerated.length === 0, `rank 7, reused false, nameTaken false, tolerated empty (Decision 9); got ${show({ rank: it.rank, reused: it.reused, nameTaken: it.nameTaken, tolerated: it.tolerated })}`);
  const el = AG.nodeByKey(after, it.element);
  assert(el, `element names a node in the graph; got ${show(it.element)}`);
  assert(!el.labels.includes('NostrEvent') && el.props.pubkey !== KEYS.avi.pubkey, `the element is the owner's own, with no letter and not avi's (AC1: "the owner's own"); got ${show({ labels: el.labels, pubkey: el.props.pubkey })}`);
  assert(AG.into(after, it.element, 'HAS_ELEMENT').includes(k.beagleSuperset), `it is an element of beagle, under its superset (AC1); got parents ${show(AG.into(after, it.element, 'HAS_ELEMENT'))}`);
  const section = (AG.jsonOfNode(after, it.element) || {}).beagle;
  assert(section && section.name === 'Lionhead' && section.description === AG.LIONHEAD_DESC, `its beagle section holds the item's name and the fields of the item's section, the newest version's description (AC1, Decision 4); got ${show(section)}`);
});

test('AD2 [AC1, Decisions 7.5 and 7.6]: a new external source in the owner\'s shape — "<name>, from <8 hex>", the own-path description, sourceType tapestry:<nostr>, bTag the item\'s address, bTagType pointer — linked from the new element by SOURCED_FROM', async () => {
  const { a, k, after } = await mainRun();
  const it = adopted(a, 'own-new', 'own-element');
  const src = AG.nodeByKey(after, it.externalSource);
  assert(src, `externalSource names a node; got ${show(it.externalSource)}`);
  assert(AG.into(after, it.externalSource, 'HAS_ELEMENT').includes(k.externalSourceSuperset), 'it is an element of the external source concept (Decision 7.5: create-element on external source)');
  const es = (AG.jsonOfNode(after, it.externalSource) || {}).externalSource || {};
  const want = { name: sourceName('Lionhead', KEYS.avi), description: OWN_SENTENCE('Lionhead'), sourceType: k.SOURCE_TYPE, bTag: refOf(ITEMS.lionhead), bTagType: 'pointer' };
  for (const [f, v] of Object.entries(want)) assert(es[f] === v, `its externalSource.${f} is ${show(v)} (AC1, Decision 7.5); got ${show(es[f])}`);
  assert(show(AG.outOf(after, it.element, 'SOURCED_FROM')) === show([it.externalSource]), `the new element links to it by SOURCED_FROM, once (AC1, Decision 7.6); got ${show(AG.outOf(after, it.element, 'SOURCED_FROM'))}`);
  assert(AG.sourcesNaming(after, k, refOf(ITEMS.lionhead)).length === 1, 'one external source names Lionhead\'s address');
});

test('AD3 [AC1, Decision 7.7]: one change entry, operation graph adopt, holds an item-adopted change naming item, author, concept, path, tolerated, element, external source and reused; the answer\'s change is it', async () => {
  const { a, k, after } = await mainRun();
  const it = adopted(a, 'own-new', 'own-element');
  const entries = itemAdopted(after, refOf(ITEMS.lionhead));
  assert(entries.length === 1, `exactly one graph adopt entry records Lionhead's adoption (Decision 7.7); got ${entries.length}: ${show(AG.entriesIn(after).map((e) => e.operation))}`);
  const c = changesOf(entries[0]).filter((x) => x.change === 'item-adopted');
  assert(c.length === 1, `it holds one item-adopted change; got ${show(changesOf(entries[0]).map((x) => x.change))}`);
  const want = { item: refOf(ITEMS.lionhead), author: KEYS.avi.pubkey, concept: k.beagle, path: 'own-element', element: it.element, externalSource: it.externalSource, reused: false };
  for (const [f, v] of Object.entries(want)) assert(show(c[0][f]) === show(v), `item-adopted.${f} is ${show(v)} (Decision 7.7); got ${show(c[0][f])}`);
  assert(Array.isArray(c[0].tolerated) && c[0].tolerated.length === 0, `item-adopted.tolerated is empty on the own path; got ${show(c[0].tolerated)}`);
  assert(it.change && it.change.id === entries[0].tapestryKey && it.change.operation === 'graph adopt' && changesOf(it.change).filter((x) => x.change === 'item-adopted').length === 1, `the answer's change is that entry, graph adopt, with its one item-adopted change (Decision 9); got ${show(it.change).slice(0, 400)}`);
});

test('AD4 [AC1, open question 5, Decision 7.5]: an own external source that names the item\'s address with nothing linking to it is reused: reused true, no second one made, the new element linked to it', async () => {
  const { a, k, after } = await mainRun();
  const it = adopted(a, 'reuse', 'own-element');
  assert(it.reused === true && it.externalSource === k.hollandLopSource, `reused true, externalSource the existing one (AC1: "The answer says so"); got ${show({ reused: it.reused, externalSource: it.externalSource, existing: k.hollandLopSource })}`);
  assert(show(AG.sourcesNaming(after, k, refOf(ITEMS.hollandLop))) === show([k.hollandLopSource]), `no second external source names Holland Lop; got ${show(AG.sourcesNaming(after, k, refOf(ITEMS.hollandLop)))}`);
  assert(show(AG.into(after, k.hollandLopSource, 'SOURCED_FROM')) === show([it.element]), `the new element links to it by SOURCED_FROM, and only it; got ${show(AG.into(after, k.hollandLopSource, 'SOURCED_FROM'))}`);
  const c = changesOf((itemAdopted(after, refOf(ITEMS.hollandLop))[0])).find((x) => x.change === 'item-adopted');
  assert(c && c.reused === true, `its item-adopted change says reused (Decision 7.7); got ${show(c)}`);
});

// ── AC2: an item that doesn't fit comes in as it is ──
test('AD5 [AC2, Decisions 7.3 and 7.4]: an item that doesn\'t fit (no description) comes in as avi\'s node, its letter unchanged, an element of beagle with tolerate, its problems listed, an inherit external source it links to, and a pointer to graph list-misfits and graph update-node', async () => {
  const { a, k, after } = await mainRun();
  const it = adopted(a, 'tolerated', 'item');
  const ev = ITEMS.miniRex;
  const nodes = AG.nodesAt(after, refOf(ev));
  assert(nodes.length === 1, `one node at Mini Rex's address (AC2: "the other author's item is in the graph as their node"); got ${nodes.length}`);
  const node = nodes[0];
  assert(it.element === node.props.tapestryKey, `element is that node's tapestryKey (Decision 9); got ${show(it.element)}`);
  assert(node.props.pubkey === KEYS.avi.pubkey && node.props.id === ev.id && node.labels.includes('NostrEvent'), `the node is avi's event, recorded (Decision 7.4: record); got ${show({ labels: node.labels, pubkey: node.props.pubkey, id: node.props.id })}`);
  const letter = AG.tagsOfNode(after, node).find((t) => t.type === 'json');
  assert(letter && letter.value === ev.tags.find((t) => t[0] === 'json')[1], `its letter, the json tag, is the event's, unchanged (AC2); got ${show(letter)}`);
  assert(AG.into(after, node.props.tapestryKey, 'HAS_ELEMENT').includes(k.beagleSuperset), 'it is an element of beagle (AC2)');
  const msgs = show(it.tolerated);
  assert(Array.isArray(it.tolerated) && it.tolerated.length >= 1 && /description/.test(msgs) && it.tolerated.some((t) => t.rule === 'element-fits-schema'), `tolerated lists the missing description under element-fits-schema, as story 1 records it (AC2); got ${msgs.slice(0, 500)}`);
  assert(/list-misfits/.test(show(it)) && /update-node/.test(show(it)), `the answer points to graph list-misfits and graph update-node, as a tolerated add does (AC2, Decision 9); got ${show(it).slice(0, 600)}`);
  const es = (AG.jsonOfNode(after, it.externalSource) || {}).externalSource || {};
  const want = { name: sourceName('Mini Rex', KEYS.avi), description: ITEM_SENTENCE('Mini Rex'), sourceType: k.SOURCE_TYPE, bTag: refOf(ev), bTagType: 'inherit' };
  for (const [f, v] of Object.entries(want)) assert(es[f] === v, `its external source's ${f} is ${show(v)} (AC2, Decision 7.5); got ${show(es[f])}`);
  assert(show(AG.outOf(after, node.props.tapestryKey, 'SOURCED_FROM')) === show([it.externalSource]), `the item's node links to it by SOURCED_FROM, as Netherland Dwarf's does (AC2); got ${show(AG.outOf(after, node.props.tapestryKey, 'SOURCED_FROM'))}`);
  const c = changesOf(itemAdopted(after, refOf(ev))[0]).find((x) => x.change === 'item-adopted');
  assert(c && c.path === 'item' && Array.isArray(c.tolerated) && c.tolerated.length >= 1, `its item-adopted change says the item path and what was tolerated (Decision 7.7); got ${show(c)}`);
  const imports = AG.entriesIn(after).filter((e) => e.operation === 'import nostr' && changesOf(e).some((c) => c.node === node.props.tapestryKey));
  assert(imports.length === 1, `the event's recording is the import's own entry, in the same transaction (Decision 7.4, 7.7); got ${imports.length}`);
});

test('AD6 [Decision 8]: the owner already has an element named Lucky and avi\'s Lucky fits: it comes in as avi\'s node beside it, nameTaken, nothing tolerated, and the owner\'s Lucky is neither linked nor changed', async () => {
  const { a, k, before, after } = await mainRun();
  const it = adopted(a, 'name-taken', 'item');
  assert(it.nameTaken === true && Array.isArray(it.tolerated) && it.tolerated.length === 0, `nameTaken true, tolerated empty (Decision 8); got ${show({ nameTaken: it.nameTaken, tolerated: it.tolerated })}`);
  assert(show(it.detail).includes(k.lucky), `detail names the owner's element by its tapestryKey (Decision 8; Amendment 1, item 5); got ${show(it.detail)}`);
  const node = AG.nodesAt(after, refOf(ITEMS.luckyItem))[0];
  assert(node && it.element === node.props.tapestryKey && it.element !== k.lucky, `element is avi's Lucky, not the owner's; got ${show(it.element)}`);
  assert(AG.into(after, node.props.tapestryKey, 'HAS_ELEMENT').includes(k.beagleSuperset), 'avi\'s Lucky is an element of beagle');
  assert(AG.outOf(after, k.lucky, 'SOURCED_FROM').length === 0, 'the owner\'s Lucky is never linked to an item it may not be about (Decision 8)');
  const was = AG.nodeByKey(before, k.lucky), is = AG.nodeByKey(after, k.lucky);
  assert(show(was.props) === show(is.props) && show(AG.tagsOfNode(before, was)) === show(AG.tagsOfNode(after, is)), 'the owner\'s Lucky is as it was');
  const es = (AG.jsonOfNode(after, it.externalSource) || {}).externalSource || {};
  assert(es.bTagType === 'inherit' && es.bTag === refOf(ITEMS.luckyItem), `its external source is inherit, naming avi's Lucky (Decision 7.5, item path); got ${show(es)}`);
});

test('AD7 [AC1, open question 3, Decision 3]: a rank of exactly 5 adopts; Jersey Wooly carries two z tags, its author\'s own header first, and matches by the watched one', async () => {
  const { a } = await mainRun();
  const it = adopted(a, 'edge', 'own-element');
  assert(it.rank === 5, `the rank found is 5, and 5 counts (open question 3); got ${show(it.rank)}`);
});

test('AD8 [Decision 6]: the rank comes from the local strfry first; the Map\'s outside relay is read only for an author the local strfry holds none for, once its host is found public', async () => {
  const { a, rankLog } = await mainRun();
  adopted(a, 'own-new');
  const far = adopted(a, 'far', 'own-element');
  assert(far.rank === 9, `Satin's author's rank, 9, read from the Map's relay (Decision 6); got ${show(far.rank)}`);
  const avi = RF.assertionReads(rankLog, KEYS.avi.pubkey);
  assert(avi.length > 0 && avi.every((e) => e.call === 'scanLocal'), `avi's assertion is read from the local strfry only, never an outside relay; got ${show(avi.map((e) => e.call))}`);
  const faraway = RF.assertionReads(rankLog, KEYS.faraway.pubkey);
  const outside = faraway.filter((e) => e.call === 'readRelay');
  assert(faraway.some((e) => e.call === 'scanLocal') && outside.length >= 1 && outside.every((e) => e.url === AG.SCORES), `faraway's: the local strfry first, then the Map's relay ${AG.SCORES}; got ${show(faraway.map((e) => [e.call, e.url || null]))}`);
  assert(faraway.findIndex((e) => e.call === 'scanLocal') < faraway.findIndex((e) => e.call === 'readRelay'), 'the local scan comes before the outside read');
  assert(outside.every((e) => show(e.filter.authors) === show([KEYS.provider.pubkey]) && show(e.filter.kinds) === show([30382])), `the outside read asks the provider's kind 30382 for faraway (Decision 6); got ${show(outside.map((e) => e.filter))}`);
  assert(rankLog.some((e) => e.call === 'isPublicRelayHostWithin' && e.host === 'scores.example.com'), 'the relay host guard was asked about scores.example.com before it was read (Decision 6)');
});

test('AD9 [Decision 6]: the newest assertion wins: Havana\'s author has rank 2 and, later, rank 8, and is adopted at 8', async () => {
  const { a } = await mainRun();
  const it = adopted(a, 'newest', 'own-element');
  assert(it.rank === 8, `the newer assertion's rank, 8 (Decision 6); got ${show(it.rank)}`);
});

test('AD10 [Decisions 1 and 7.2]: a kind 9999 item, named by its event id, is adopted; its external source\'s bTag is the id', async () => {
  const { a, k, after } = await mainRun();
  const it = adopted(a, 'nine', 'own-element');
  assert(it.item === ITEMS.rhinelander.id, `item is the event's id (Decision 9: "its address or id"); got ${show(it.item)}`);
  const es = (AG.jsonOfNode(after, it.externalSource) || {}).externalSource || {};
  assert(es.bTag === ITEMS.rhinelander.id && es.name === sourceName('Rhinelander', KEYS.avi), `its external source names the id as bTag (Decision 7.2: for kind 9999, its id); got ${show(es)}`);
  assert(AG.sourcesNaming(after, k, ITEMS.rhinelander.id).length === 1, 'one external source names it');
});

test('AD11 [Decision 7.5]: an external source\'s name already taken by one with another bTag: a second Lionhead of avi\'s gets "Lionhead, from <8 hex> (lionhead-two)"', async () => {
  const { a, k, after } = await mainRun();
  const it = adopted(a, 'clash', 'item');
  assert(it.nameTaken === true, `the owner's Lionhead, adopted first, has the name: nameTaken (Decision 8); got ${show(it.nameTaken)}`);
  const es = (AG.jsonOfNode(after, it.externalSource) || {}).externalSource || {};
  assert(es.name === `${sourceName('Lionhead', KEYS.avi)} (lionhead-two)` && es.bTag === refOf(ITEMS.lionheadTwo), `the name gains " (<d tag>)" and the call is made once more (Decision 7.5); got ${show(es)}`);
  assert(AG.sourcesNaming(after, k, refOf(ITEMS.lionhead)).length === 1, 'the first Lionhead\'s external source is untouched');
});

test('AD12 [AC3]: Lionhead adopted twice in a row: the second call is skipped already-adopted, with one external source and one link', async () => {
  const { a, k, after } = await mainRun();
  const first = adopted(a, 'own-new');
  skipped(a, 'again', 'already-adopted');
  assert(show(AG.sourcesNaming(after, k, refOf(ITEMS.lionhead))) === show([first.externalSource]), 'one external source names Lionhead');
  assert(AG.into(after, first.externalSource, 'SOURCED_FROM').length === 1, 'one SOURCED_FROM link into it');
  assert(itemAdopted(after, refOf(ITEMS.lionhead)).length === 1, 'one graph adopt entry for Lionhead');
});

// ── AC3: what isn't adopted says why, and changes nothing ──
test('AD13 [AC3, Decision 5.4]: already adopted, by the item path (English Lop) and by the own-element path (Flemish Giant), is skipped with no rank read and rank null', async () => {
  const { a, rankLog } = await noRankRun();
  for (const id of ['aa-item', 'aa-own']) {
    const it = skipped(a, id, 'already-adopted');
    assert(it.rank === null, `${id}: rank null, none read (Decision 5.4); got ${show(it.rank)}`);
  }
  assert(reads(rankLog).length === 0, `no rank or Map is read for any of NORANK's calls (Decision 5: each skip here comes before the rank); the rank fake saw ${show(reads(rankLog)).slice(0, 400)}`);
});

test('AD14 [AC3, Decision 5.3, open question 2]: an item by the owner, or by the instance\'s assistant, is own, with no rank read', async () => {
  const { a, rankLog } = await noRankRun();
  for (const id of ['own-owner', 'own-ta']) {
    const it = skipped(a, id, 'own');
    assert(it.rank === null, `${id}: rank null (Decision 5.3: no rank is read); got ${show(it.rank)}`);
  }
  assert(itemOf(a, 'own-owner').author === AG.OWNER && itemOf(a, 'own-ta').author === AG.TA, 'author names the owner and the assistant');
  assert(reads(rankLog).length === 0, 'no rank read');
});

test('AD15 [AC3, Decision 3]: not watched: a header no entry watches (no-entry); an entry naming no concept, or a node that isn\'t a concept header (no-concept); a header two entries watch (watched-twice, naming both)', async () => {
  const { a, k } = await noRankRun();
  assert(says(skipped(a, 'nw-entry', 'not-watched'), 'no-entry'), `nw-entry's detail says no-entry (Decision 3); got ${show(itemOf(a, 'nw-entry').detail)}`);
  assert(says(skipped(a, 'nw-concept', 'not-watched'), 'no-concept'), `an entry with no conceptTapestryKey (the hamsters entry, which has no author and still counts as the owner's) is no-concept; got ${show(itemOf(a, 'nw-concept').detail)}`);
  assert(says(skipped(a, 'nw-not-header', 'not-watched'), 'no-concept'), `an entry naming a node that isn't a concept header is no-concept; got ${show(itemOf(a, 'nw-not-header').detail)}`);
  const twice = skipped(a, 'nw-twice', 'not-watched');
  const d = show(twice.detail);
  assert(says(twice, 'watched-twice'), `a header two of the owner's entries watch is watched-twice; got ${d}`);
  const names = (key, name) => d.includes(key) || d.includes(name);
  assert(names(k.entryFerrets, 'ferrets') && names(k.entryFerretsAgain, 'ferrets again'), `the detail names both entries (Decision 3: "naming both"); got ${d}`);
});

test('AD16 [Decision 3]: a Watchlist entry authored by another pubkey never sends items into the owner\'s concepts: pet-breed\'s item is not-watched, no-entry', async () => {
  const { a } = await noRankRun();
  assert(says(skipped(a, 'nw-others', 'not-watched'), 'no-entry'), `only the instance's own entries count; got ${show(itemOf(a, 'nw-others').detail)}`);
});

test('AD17 [AC3, Decision 4]: not found: an address the instance\'s relay doesn\'t hold; an event that isn\'t kind 9999 or 39999 (a note, by id)', async () => {
  const { a } = await noRankRun();
  const missing = skipped(a, 'nf-missing', 'not-found');
  assert(missing.item === AG.MISSING_ITEM, `item names the address asked for; got ${show(missing.item)}`);
  assert(says(skipped(a, 'nf-kind', 'not-found'), 'not-an-item'), `a kind 1 event is not-found, not-an-item (Decision 4); got ${show(itemOf(a, 'nf-kind').detail)}`);
});

test('AD18 [AC3]: none of NORANK\'s eleven calls writes anything, records a change, signs or reads a rank: the whole graph, change entries included, is as it was', async () => {
  const { a, before, after, rankLog } = await noRankRun();
  for (const id of ['aa-item', 'aa-own', 'own-owner', 'own-ta', 'nw-entry', 'nw-concept', 'nw-not-header', 'nw-twice', 'nw-others', 'nf-missing', 'nf-kind']) itemOf(a, id);
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was: every node, every link, every change entry (AC3: "nothing is written, recorded or signed")');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs or reads a key; the spy saw ${show(a.spy)}`);
  assert(reads(rankLog).length === 0, 'no rank read');
});

test('AD19 [AC3, Decision 6]: rank too low: Silver Fox\'s author ranks 2; the answer gives the rank found, 2, and the cutoff, 5', async () => {
  const { a } = await rankSkipRun();
  const it = skipped(a, 'too-low', 'rank-too-low');
  assert(it.rank === 2, `rank is the one found, 2 (AC3: "The answer gives the rank found"); got ${show(it.rank)}`);
  assert(/\b5\b/.test(show(it.detail)), `the detail gives the cutoff, 5 (Decision 6); got ${show(it.detail)}`);
});

test('AD20 [AC3, Decision 6]: no rank, saying which: no assertion for Harlequin\'s author; Thrianta\'s author\'s rank tag isn\'t a number (assertion-unreadable)', async () => {
  const { a } = await rankSkipRun();
  const none = skipped(a, 'no-assertion', 'no-rank');
  assert(says(none, 'no-assertion') && none.rank === null, `no-assertion, rank null; got ${show({ detail: none.detail, rank: none.rank })}`);
  const garbled = skipped(a, 'not-a-number', 'no-rank');
  assert(says(garbled, 'assertion-unreadable') && garbled.rank === null, `a rank tag that isn't a number is assertion-unreadable, rank null; got ${show({ detail: garbled.detail, rank: garbled.rank })}`);
});

test('AD21 [Decision 7.3]: an entry whose concept, scroll, has no schema: the item\'s create-element refusal can\'t be tolerated, so it is failed, with its words, and nothing is written', async () => {
  const { a } = await rankSkipRun();
  const it = itemOf(a, 'failed');
  assert(it.outcome === 'failed' && it.reason !== null, `failed, with a reason (Decision 7.3: any other refusal); got ${show(it).slice(0, 500)}`);
  assert(/no-schema|schema/.test(show([it.reason, it.detail])), `its words are create-element's no-schema refusal's; got ${show([it.reason, it.detail])}`);
  assert(answerOf(a, 'failed').counts.failed === 1, 'counted as failed');
});

test('AD22 [AC3]: none of RANKSKIP\'s calls writes, records or signs anything: the whole graph is as it was', async () => {
  const { a, before, after } = await rankSkipRun();
  for (const id of ['too-low', 'no-assertion', 'not-a-number', 'failed']) itemOf(a, id);
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was, change entries included');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `the spy saw ${show(a.spy)}`);
});

test('AD23 [AC3, Decision 6]: no rank, each reason the Map gives: the owner has no Map (no-owner-map), it can\'t be read (map-unreadable), it names no rank provider (no-rank-provider); each changes nothing', async () => {
  for (const [variant, word] of [['no-owner-map', 'no-owner-map'], ['map-unreadable', 'map-unreadable'], ['no-rank-provider', 'no-rank-provider']]) {
    const { a, before, after, rankLog } = await variantRun(variant, ITEMS.lionhead);
    const it = skipped(a, 'v', 'no-rank');
    assert(says(it, word), `${variant}: the detail says ${word} (Decision 6); got ${show(it.detail)}`);
    assert(RF.mapReads(rankLog).length >= 1, `${variant}: the owner's Map was looked for (the path ran); the rank fake saw ${show(rankLog).slice(0, 300)}`);
    assert(AG.wholeGraph(after) === AG.wholeGraph(before), `${variant}: the graph is as it was`);
  }
});

test('AD24 [AC3, Decision 6]: no rank when the assertion can\'t be read: the local scan fails, or the Map\'s relay can\'t be reached (assertion-unreadable)', async () => {
  for (const [variant, item] of [['assertion-scan-fails', ITEMS.lionhead], ['assertion-relay-down', ITEMS.satin]]) {
    const { a, before, after, rankLog } = await variantRun(variant, item);
    const it = skipped(a, 'v', 'no-rank');
    assert(says(it, 'assertion-unreadable'), `${variant}: assertion-unreadable, a scan or a relay that failed (Decision 6); got ${show(it.detail)}`);
    assert(RF.assertionReads(rankLog, item.pubkey).length >= 1, `${variant}: the assertion was asked for (the path ran)`);
    assert(AG.wholeGraph(after) === AG.wholeGraph(before), `${variant}: the graph is as it was`);
  }
});

test('AD25 [Decision 6]: the Map\'s relay for the provider is on a host that isn\'t public: it is never read, and Satin isn\'t adopted', async () => {
  const { a, before, after, rankLog } = await variantRun('private-relay', ITEMS.satin);
  const it = skipped(a, 'v', 'no-rank');
  assert(rankLog.some((e) => e.call === 'isPublicRelayHostWithin' && e.host === 'intranet.example.com'), `the relay host guard was asked about intranet.example.com (the path ran); the rank fake saw ${show(rankLog).slice(0, 400)}`);
  assert(!rankLog.some((e) => e.call === 'readRelay' && e.url === AG.INTRANET), 'the relay was never read (Decision 6: "if … isPublicRelayHostWithin passes it")');
  assert(it.rank === null, `no rank was found; got ${show(it.rank)}`);
  assert(says(it, 'assertion-unreadable'), `a relay that isn't read leaves the assertion unknown: assertion-unreadable (ADR 0004 Amendment 1, item 3); got ${show(it.detail)}`);
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was');
});

test('AD26 [Decision 6]: a Map whose key is the broader 30382 counts for rank, as the Map\'s readers count it', async () => {
  const { a } = await variantRun('broader-key', ITEMS.lionhead);
  const it = adopted(a, 'v', 'own-element');
  assert(it.rank === 7, `rank 7, from the provider the broader key names; got ${show(it.rank)}`);
});

// ── AC4: a watched DList at once ──
/** What each LIST item gets with the standard rank (AC1–AC3). */
const LIST_EXPECT = Object.freeze([
  ['lionhead', 'adopted', null, 'own-element'], ['hollandLop', 'adopted', null, 'own-element'], ['miniRex', 'adopted', null, 'item'],
  ['luckyItem', 'adopted', null, 'item'], ['jerseyWooly', 'adopted', null, 'own-element'], ['satin', 'adopted', null, 'own-element'],
  ['havana', 'adopted', null, 'own-element'], ['rhinelander', 'adopted', null, 'own-element'],
  ['silverFox', 'skipped', 'rank-too-low', null], ['harlequin', 'skipped', 'no-rank', null], ['thrianta', 'skipped', 'no-rank', null],
  ['polish', 'skipped', 'own', null], ['chinchilla', 'skipped', 'own', null],
  ['englishLop', 'skipped', 'already-adopted', null], ['flemishGiant', 'skipped', 'already-adopted', null],
]);
const byRef = (d) => Object.fromEntries((d.items || []).map((x) => [x.item, x]));

test('AD27 [AC4, Decisions 4 and 9]: a list: every item of WATCHED on the relay goes through AC1–AC3 once, with its own outcome, and each kind of result is counted', async () => {
  const { real } = await listRuns();
  const d = answerOf(real, 'real');
  assert(d.source === 'list' && d.list === WATCHED && d.dryRun === false, `source list, list the header, dryRun false (Decision 9); got ${show({ source: d.source, list: d.list, dryRun: d.dryRun })}`);
  const refs = d.items.map((x) => x.item);
  assert(new Set(refs).size === refs.length, `each item once (AC4); got ${show(refs)}`);
  assert(show([...refs].sort()) === show(LIST_EXPECT.map(([n]) => refOf(ITEMS[n])).sort()), `exactly the ${LIST_EXPECT.length} items tagged with WATCHED; got ${show(refs)}`);
  const m = byRef(d);
  for (const [n, outcome, reason, p] of LIST_EXPECT) {
    const x = m[refOf(ITEMS[n])];
    assert(x.outcome === outcome && x.reason === reason && (p === null || x.path === p), `${n}: ${outcome}${reason ? ` ${reason}` : ''}${p ? ` by the ${p} path` : ''}; got ${show({ outcome: x.outcome, reason: x.reason, path: x.path })}`);
  }
  const count = (o) => d.items.filter((x) => x.outcome === o).length;
  assert(show(d.counts) === show({ adopted: count('adopted'), skipped: count('skipped'), failed: count('failed') }) && d.counts.adopted === 8 && d.counts.skipped === 7, `counts each kind of result: 8 adopted, 7 skipped, 0 failed (AC4); got ${show(d.counts)}`);
  assert(d.next === null, `the call finished: next null; got ${show(d.next)}`);
});

test('AD28 [AC4]: a dry run over WATCHED shows the items already in (English Lop, Flemish Giant) as already adopted, says dryRun, and leaves the whole graph as it was, change entries included', async () => {
  const { dry, before, afterDry } = await listRuns();
  const d = answerOf(dry, 'dry');
  assert(d.dryRun === true, `dryRun true (Decision 9); got ${show(d.dryRun)}`);
  const m = byRef(d);
  for (const n of ['englishLop', 'flemishGiant']) {
    const x = m[refOf(ITEMS[n])];
    assert(x && x.outcome === 'skipped' && x.reason === 'already-adopted', `${n} is shown already adopted (AC4); got ${show(x)}`);
  }
  assert(AG.wholeGraph(afterDry) === AG.wholeGraph(before), 'with dryRun nothing is written: the whole graph, change entries included, is as it was (AC4, Decision 7)');
  assert(Array.isArray(dry.spy) && dry.spy.length === 0, `and nothing signs; the spy saw ${show(dry.spy)}`);
});

test('AD29 [AC4, Decision 7 (dryRun)]: the dry run answers, item for item, what the real run then does: outcome, reason, path, tolerated, nameTaken, rank, reused', async () => {
  const { dry, real } = await listRuns();
  const D = byRef(answerOf(dry, 'dry')), R = byRef(answerOf(real, 'real'));
  assert(show(Object.keys(D).sort()) === show(Object.keys(R).sort()), `the same items; dry ${show(Object.keys(D))}, real ${show(Object.keys(R))}`);
  const facts = (x) => show({ outcome: x.outcome, reason: x.reason, path: x.path, tolerated: x.tolerated, nameTaken: x.nameTaken, rank: x.rank, reused: x.reused });
  for (const ref of Object.keys(R)) assert(facts(D[ref]) === facts(R[ref]), `${ref}: the dry run said ${facts(D[ref])}; the real run did ${facts(R[ref])}`);
  assert(show(answerOf(dry, 'dry').counts) === show(answerOf(real, 'real').counts), 'the same counts');
});

test('AD30 [Decision 6]: a list call reads the owner\'s Map once and each author\'s assertion once, however many of their items it adopts', async () => {
  const { real, realRankLog } = await listRuns();
  answerOf(real, 'real');
  const maps = RF.mapReads(realRankLog).filter((e) => e.call === 'scanLocal');
  assert(maps.length === 1, `the Map is read once a call (Decision 6); got ${maps.length}`);
  for (const key of [KEYS.avi, KEYS.vinney, KEYS.faraway, KEYS.newest, KEYS.low]) {
    const local = RF.assertionReads(realRankLog, key.pubkey).filter((e) => e.call === 'scanLocal');
    assert(local.length === 1, `${key.label}'s assertion is read once in the call (Decision 6: "a list reads each author once"); got ${local.length}`);
  }
});

test('AD31 [Decision 4]: an address the relay holds two versions of is answered once and adopted at its newest version', async () => {
  const { real, after } = await listRuns();
  const d = answerOf(real, 'real');
  const lion = d.items.filter((x) => x.item === refOf(ITEMS.lionhead));
  assert(lion.length === 1, `Lionhead is answered once; got ${lion.length}`);
  const section = (AG.jsonOfNode(after, lion[0].element) || {}).beagle || {};
  assert(section.description === AG.LIONHEAD_DESC, `its element holds the newer version's description (Decision 4); got ${show(section.description)}`);
});

test('AD32 [AC4, Decision 4]: a list a call can\'t finish (MAX_ITEMS shortened to 2) answers next.until, and following it adopts every item exactly once', async () => {
  const { pages, after } = await capsRuns();
  assert(pages.length >= 3 && pages.length <= 4, `five items two a call: three calls (a fourth may find nothing new); got ${pages.length}`);
  for (const [i, p] of pages.entries()) {
    assert(p.items.length <= 2, `call ${i + 1} answers at most MAX_ITEMS items; got ${p.items.length}`);
    assert(new Set(p.items.map((x) => x.item)).size === p.items.length, `call ${i + 1} answers each item once`);
    if (i < pages.length - 1) assert(p.next && Number.isInteger(p.next.until), `call ${i + 1} was stopped: next { until } (Decision 4); got ${show(p.next)}`);
  }
  assert(pages[pages.length - 1].next === null, `the last call finished: next null; got ${show(pages[pages.length - 1].next)}`);
  const adoptedRefs = pages.flatMap((p) => p.items.filter((x) => x.outcome === 'adopted').map((x) => x.item)).sort();
  assert(show(adoptedRefs) === show(CAPS_ITEMS.map(refOf).sort()), `each of the five is adopted exactly once across the calls; got ${show(adoptedRefs)}`);
  for (const e of CAPS_ITEMS) assert(itemAdopted(after, refOf(e)).length === 1, `one graph adopt entry for ${refOf(e)}`);
});

// ── Decision 2: the set-up check ──
test('AD33 [Decision 2]: on an instance lacking a piece of the set-up, every call is refused not-set-up (409), naming each missing piece, with nothing read from a relay and nothing written', async () => {
  const runs = await setupRuns();
  for (const [name, , patterns] of SETUP_CASES) {
    const { a, before, after, relayLog, rankLog } = runs[name];
    for (const id of ['setup', 'setup-list']) {
      const body = refused(a, id, 409, 'not-set-up');
      for (const p of patterns) assert(p.test(body.error) || p.test(show(body)), `${name}, ${id}: the refusal names the missing piece ${p} (Decision 2); got ${show(body).slice(0, 500)}`);
    }
    assert(relayReqs(relayLog).length === 0, `${name}: nothing is read from the relay (Decision 2: "before anything is read from a relay"); the relay saw ${show(relayReqs(relayLog))}`);
    assert(reads(rankLog).length === 0, `${name}: no rank is read`);
    assert(AG.wholeGraph(after) === AG.wholeGraph(before), `${name}: the graph is as it was`);
  }
});

// ── Decision 1: the inputs ──
test('AD34 [Decision 1]: no source, two sources, an item or a list that isn\'t one: refused no-source, two-sources, bad-item and bad-list', async () => {
  const { a, before, after, relayLog } = await inputsRun();
  refused(a, 'no-source', 400, 'no-source');
  refused(a, 'two-sources', 400, 'two-sources');
  refused(a, 'bad-item', 400, 'bad-item');
  refused(a, 'bad-list', 400, 'bad-list');
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was');
  assert(relayReqs(relayLog).length === 0, 'nothing is read from the relay');
});

test('AD35 [Decision 4]: a list whose header no own Watchlist entry names is refused not-watched-list before anything is read', async () => {
  const { a, relayLog, rankLog } = await inputsRun();
  needDecl();
  const x = a.req('not-watched-list');
  assert(x.status === 409 && x.body && x.body.success === false && x.body.code === 'not-watched-list', `refused 409 not-watched-list (Decision 4; Amendment 1, item 4); got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(relayReqs(relayLog).length === 0 && reads(rankLog).length === 0, `before reading (Decision 4); the relay saw ${show(relayReqs(relayLog))}`);
});

// ── AC5: who may call it, and where it is written down ──
test('AD36 [AC5, Decision 1]: a visitor gets 401 and a stranger 403; an admin is answered as the owner is', async () => {
  const { a } = await accessRun();
  needDecl();
  const v = a.req('visitor'), s = a.req('stranger');
  assert(v.status === 401 && v.body && v.body.success === false, `a visitor is refused 401; got ${v.status} ${show(v.body).slice(0, 200)}`);
  assert(s.status === 403 && s.body && s.body.success === false, `a stranger is refused 403; got ${s.status} ${show(s.body).slice(0, 200)}`);
  const admin = itemOf(a, 'admin'), owner = itemOf(a, 'owner');
  assert(admin.outcome === 'skipped' && admin.reason === 'already-adopted' && show(admin) === show(owner), `an admin's answer is the owner's; admin ${show(admin).slice(0, 300)}, owner ${show(owner).slice(0, 300)}`);
});

test('AD37 [AC5]: tapestry graph adopt, run with no sign-in as a shell inside the instance runs it, answers what the route answers', async () => {
  const { a } = await accessRun();
  needDecl();
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(-300)}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && show(body.data) === show(answerOf(a, 'owner')), `its answer is the route's; got ${show(body).slice(0, 500)}`);
});

test('AD38 [AC5, Decision 1, Amendment 3.2]: listed for an admin as a POST write for the owner and admins, with inputs item, list, dryRun, until and after and its refusals, bad-cursor among them; /docs has its POST', async () => {
  const { a } = await accessRun();
  needDecl();
  const listed = a.req('list');
  const e = ((listed.body.data && listed.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'adopt');
  assert(e, `graph adopt is listed for an admin; problems: ${show(listed.body.data && listed.body.data.problems)}`);
  assert(e.kind === 'write' && e.method === 'POST' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph adopt', `a POST write for the owner and admins (Decision 1); got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(show(Object.keys(e.inputs).sort()) === show(['after', 'dryRun', 'item', 'list', 'until']), `its inputs are item, list, dryRun, until and after (Decision 1; ADR dlist-watchlist/0004 Amendment 3, item 2: after, the cursor); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['no-source:400', 'two-sources:400', 'bad-item:400', 'bad-list:400', 'bad-cursor:400', 'not-set-up:409', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  assert(codes.some((c) => c.startsWith('not-watched-list:')), `its refusals include not-watched-list; got ${show(codes)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ methods: p ? Object.keys(p) : null, text: p ? JSON.stringify(p) : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(S.tmp('adopt-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : null;
  assert(docs && show(docs.methods) === show(['post']), `/docs has POST ${ROUTE}; got ${String(line).slice(0, 300)} ${(child.stderr || '').slice(-300)}`);
  for (const w of ['item', 'list', 'dryRun', 'until', 'after', 'bad-cursor', 'already-adopted', 'rank-too-low']) assert(docs.text.includes(w), `/docs, made from the declaration, mentions ${w}`);
});

test('AD39 [AC5, Decisions 1, 6 and 9]: the declaration: a write with run, not apply, at src/operations/catalog/graph/adopt.js; its caps on it; its description names the checks in their order, each reason, the cutoff, and that the rank and the Watchlist are the owner\'s', () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  assert(decl.group === 'graph' && decl.name === 'adopt' && decl.kind === 'write' && decl.access === 'owner-and-admins', `graph adopt, a write for the owner and admins (Decision 1); got ${show({ group: decl.group, name: decl.name, kind: decl.kind, access: decl.access })}`);
  assert(typeof decl.run === 'function' && decl.apply === undefined, 'it has run(inputs, ctx), as import nostr has, and no apply (Decision 1: many transactions a call)');
  const caps = { RANK_CUTOFF: 5, MAX_ITEMS: 200, PAGE: 500, BUDGET_MS: 40000 };
  for (const [k, v] of Object.entries(caps)) assert(decl[k] === v, `the declaration carries ${k} = ${v}, so a suite can shorten it (Decisions 4 and 6, Implementation notes); got ${show(decl[k])}`);
  const text = [].concat(decl.description).join(' ');
  for (const r of REASONS) assert(text.includes(r), `the description names the reason ${r} (Decision 9: "what each reason means"); got ${show(text.slice(0, 600))}`);
  const at = (w) => text.indexOf(w);
  assert(at('not-found') < at('not-watched') && at('not-watched') < at('already-adopted') && at('already-adopted') < Math.min(...['no-rank', 'rank-too-low'].map(at)), `it gives the checks in Decision 5's order: not-found, not-watched, own, already-adopted, then the rank; got ${show(['not-found', 'not-watched', 'already-adopted', 'no-rank', 'rank-too-low'].map((w) => [w, at(w)]))}`);
  assert(/\b5\b/.test(text), 'it gives the cutoff, 5');
  assert(/owner/.test(text) && /Watchlist/.test(text) && /rank/.test(text), 'it says the rank and the Watchlist are the owner\'s (Decision 9)');
});

test('AD40 [AC5, Decision 10]: the catalog has an adopt row in § 2, naming its inputs and this ADR, and "At a glance" counts it among the graph writes', () => {
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const s2 = catalog.slice(catalog.indexOf('## 2.'), catalog.indexOf('## 3.'));
  const row = s2.split('\n').find((l) => l.startsWith('| `adopt` |')) || '';
  assert(row && /`item\??`/.test(row) && /`list\??`/.test(row) && /`dryRun\??`/.test(row) && /dlist-watchlist\/0004/.test(row), `§ 2 has an adopt row giving item, list, dryRun and ADR dlist-watchlist/0004 (Decision 10); got ${show(row.slice(0, 400))}`);
  // The counts come from the catalog's own rows, never a literal (story test-suite-hermeticity #5).
  const counted = OC.countedProblems(catalog, 'Graph writes', ['adopt']);
  assert(counted.length === 0, `"At a glance" counts adopt among the graph writes; ${counted.join('; ')}`);
});

test('AD41 [AC5, story Out of scope, CLAUDE.md principle 4]: adopting signs and publishes nothing, on the own-element path and the item path alike', async () => {
  const { a } = await mainRun();
  adopted(a, 'own-new', 'own-element');
  adopted(a, 'tolerated', 'item');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('AD42 [Decision 9, Amendment 3.1]: every answer validates against the declared result, which requires source, list, dryRun, counts, items, next and crowded, and each item\'s thirteen fields', async () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  assert(show([...(schema.required || [])].sort()) === show(ANSWER_KEYS), `the result requires ${ANSWER_KEYS.join(', ')} (Decision 9); got ${show(schema.required)}`);
  const item = ((schema.properties || {}).items || {}).items || {};
  assert(show([...(item.required || [])].sort()) === show(ITEM_KEYS), `an item requires ${ITEM_KEYS.join(', ')} (Decision 9); got ${show(item.required)}`);
  const P = item.properties || {};
  assert(show([...((P.outcome || {}).enum || [])].sort()) === show(['adopted', 'failed', 'skipped']), `outcome is adopted, skipped or failed; got ${show(P.outcome)}`);
  assert(show(((P.path || {}).enum || []).filter((x) => x !== null).sort()) === show(['item', 'own-element']), `path is own-element or item; got ${show(P.path)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const m = (await mainRun()).a, n = (await noRankRun()).a, r = (await rankSkipRun()).a, l = await listRuns();
  const answers = [
    ...['own-new', 'reuse', 'tolerated', 'name-taken', 'edge', 'far', 'newest', 'nine', 'clash', 'again'].map((id) => [id, m, id]),
    ...['aa-item', 'aa-own', 'own-owner', 'own-ta', 'nw-entry', 'nw-concept', 'nw-not-header', 'nw-twice', 'nw-others', 'nf-missing', 'nf-kind'].map((id) => [id, n, id]),
    ...['too-low', 'no-assertion', 'not-a-number', 'failed'].map((id) => [id, r, id]),
    ['dry', l.dry, 'dry'], ['real', l.real, 'real'],
  ];
  for (const [label, a, id] of answers) {
    const d = answerOf(a, id);
    assert(valid(d), `${label}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 500)}`);
  }
});

// ── Decision 7: one transaction per item, under the concept's lock ──
test('AD43 [Decisions 7.1 and 7.2]: two adopts of Lionhead sent at once: exactly one adopts it, the other is skipped already-adopted; one external source, one link, one graph adopt entry', async () => {
  const { a, k, after } = await togetherRun();
  const outs = ['t1', 't2'].map((id) => itemOf(a, id));
  const won = outs.filter((x) => x.outcome === 'adopted');
  const lost = outs.filter((x) => x.outcome === 'skipped' && x.reason === 'already-adopted');
  assert(won.length === 1 && lost.length === 1, `one adopted, one already-adopted (Decision 7.1: two adopts into one concept go one at a time); got ${show(outs.map((x) => [x.outcome, x.reason]))}`);
  const sources = AG.sourcesNaming(after, k, refOf(ITEMS.lionhead));
  assert(sources.length === 1, `one external source names Lionhead; got ${sources.length}`);
  assert(AG.into(after, sources[0], 'SOURCED_FROM').length === 1, 'one SOURCED_FROM link into it');
  assert(itemAdopted(after, refOf(ITEMS.lionhead)).length === 1, 'one graph adopt entry');
});

test('AD44 [Decision 7.2]: the check again under the lock: Holland Lop\'s external source was unlinked when the call read it, and another adopt linked it just before this call\'s lock; the call is skipped already-adopted and writes nothing', async () => {
  const { a, k, before, after } = await meanwhileRun();
  skipped(a, 'm', 'already-adopted');
  assert(after.log.some((e) => e.call === 'meanwhile'), 'the other adopt\'s link was committed during this call (the fake\'s meanwhile fired, so the path under the lock ran)');
  assert(show(AG.into(after, k.hollandLopSource, 'SOURCED_FROM')) === show([k.lucky]), `the only link into it is the other adopt's; got ${show(AG.into(after, k.hollandLopSource, 'SOURCED_FROM'))}`);
  const made = after.nodes.filter((n) => !before.nodes.some((b) => b.eid === n.eid));
  assert(made.length === 0, `no node is made; got ${show(made.map((n) => n.labels.concat(n.props.name || '')))}`);
  assert(adoptEntries(after).length === adoptEntries(before).length, 'no graph adopt entry is recorded');
});

// ── Review round 1 (ADR dlist-watchlist/0004 Amendment 3, the owner's rulings of 2026-12-09) ──
const A3 = 'ADR dlist-watchlist/0004 Amendment 3';
const CROWD_AT = AG.T0 + 500;
const breed = (name, { kind = 39999, at = CROWD_AT, z } = {}) => AG.itemEvent(KEYS.avi, { name, description: `${name}, a breed`, kind, at, ...(z ? { z } : {}) });
/** One list call's answer, or null with why, for a loop that follows next. */
function listAnswer(a, id) {
  const x = a.req(id);
  return x.status === 200 && x.body && x.body.success === true && x.body.data && Array.isArray(x.body.data.items) ? x.body.data : null;
}
/**
 * List calls over WATCHED, each a harness run on the same graph, following next (its until, and its after when it
 * gives one: Amendment 3.2's cursor) until next is null, at most `most` calls. → { pages, logs, done, file, k, before,
 * after }; done false when `most` calls still answered a next; logs[i] is call i's relay log.
 */
async function follow(prefix, items, { caps = {}, most = 10, first = {}, ownRelay = {}, timing = {} } = {}) {
  const { file, k } = await AG.fresh(prefix);
  const before = CG.readState(file);
  const pages = [];
  const logs = [];
  let cursor = {};
  let done = false;
  for (let i = 0; i < most; i++) {
    const firstCall = i === 0;
    const a = AG.runAdopt({ file, items, rank: AG.rankFixture('standard', { caps: firstCall && first.caps ? first.caps : caps }), ownRelay: firstCall ? ownRelay : {}, timing: firstCall ? timing : {}, requests: [AG.adopt('page', { list: WATCHED, ...cursor })] });
    needDecl();
    const d = listAnswer(a, 'page');
    assert(d, `${prefix}: call ${i + 1} must answer 200 with Decision 9's shape (${A3}); got ${a.req('page').status} ${show(a.req('page').body).slice(0, 500)}`);
    pages.push(d);
    logs.push(a.relayLog());
    if (!d.next) { done = true; break; }
    assert(Number.isInteger(d.next.until), `${prefix}: call ${i + 1}'s next is { until } (Decision 4); got ${show(d.next)}`);
    cursor = cursorOf(d.next);
  }
  return { pages, logs, done, file, k, before, after: CG.readState(file) };
}
/** Across `pages`: each ref's outcomes, in order. */
const outcomesByRef = (pages) => {
  const m = {};
  for (const p of pages) for (const x of p.items) (m[x.item] = m[x.item] || []).push(x.outcome === 'skipped' ? `skipped:${x.reason}` : x.outcome);
  return m;
};
/** Each of `events` adopted exactly once across the calls, never twice, none missed; repeats only already-adopted. */
function adoptedOnceEach(label, pages, events, after) {
  const m = outcomesByRef(pages);
  for (const e of events) {
    const got = m[refOf(e)] || [];
    assert(got.length > 0, `${label}: ${refOf(e)} was never answered: an item the calls never read (${A3}, items 1 and 2: never skipped in silence); answered ${show(Object.keys(m).length)} of ${events.length}`);
    assert(got.filter((o) => o === 'adopted').length === 1 && got.every((o) => o === 'adopted' || o === 'skipped:already-adopted'), `${label}: ${refOf(e)} is adopted exactly once, any repeat answered already-adopted (${A3}, item 2); got ${show(got)}`);
    assert(itemAdopted(after, refOf(e)).length === 1, `${label}: one graph adopt entry for ${refOf(e)}; got ${itemAdopted(after, refOf(e)).length}`);
  }
}

// Amendment 3.1: a second more crowded than PAGE, read whole once split by kind.
const KIND_SPLIT = Object.freeze([
  breed('Split Newer', { at: CROWD_AT + 1 }), breed('Split A'), breed('Split B'), breed('Split C', { kind: 9999 }), breed('Split D', { kind: 9999 }), breed('Split Older', { at: CROWD_AT - 1 }),
]);
function kindSplitRuns() { return once('kind-split', () => follow('adopt-kind-split', KIND_SPLIT, { caps: { PAGE: 3 } })); }
// Amendment 3.1: a second still full split by kind: crowded.
const CROWDED = Object.freeze([breed('Crowd Newer', { at: CROWD_AT + 1 }), breed('Crowd A'), breed('Crowd B'), breed('Crowd C'), breed('Crowd Older', { at: CROWD_AT - 1 })]);
function crowdedRun() {
  return once('crowded', async () => {
    const { file, k } = await AG.fresh('adopt-crowded');
    const a = AG.runAdopt({ file, items: CROWDED, rank: AG.rankFixture('standard', { caps: { PAGE: 2 } }), requests: [AG.adopt('crowd', { list: WATCHED })] });
    return { a, k, after: a.state(), relayLog: a.relayLog() };
  });
}
// Amendment 3.2: MAX_ITEMS reached partway through a second.
const CAP_SECOND = Object.freeze([...['Cap A', 'Cap B', 'Cap C', 'Cap D', 'Cap E'].map((n) => breed(n)), breed('Cap Older', { at: CROWD_AT - 1 })]);
function capSecondRuns() { return once('cap-second', () => follow('adopt-cap-second', CAP_SECOND, { caps: { MAX_ITEMS: 2 } })); }
// Amendment 3.2: BUDGET_MS spent before the call starts: at most the item in hand.
const BUDGET_SECOND = Object.freeze(['Budget A', 'Budget B', 'Budget C'].map((n) => breed(n)));
function budgetRuns() { return once('budget', () => follow('adopt-budget', BUDGET_SECOND, { first: { caps: { BUDGET_MS: -60000 } } })); }
// Amendment 3.3: an item two watched headers name.
const DUTCH = breed('Dutch', { at: AG.T0 + 15 });
function twoHeadersRun() {
  return once('two-headers', async () => {
    const { file, k } = await AG.fresh('adopt-two-headers');
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, items: [AG.EXTRA.bunny, DUTCH], requests: [
      AG.adopt('item', one(AG.EXTRA.bunny)),
      AG.adopt('list', { list: WATCHED }),
      AG.adopt('list-also', { list: HEADERS.alsoWatched }),
    ] });
    return { a, k, before, after: a.state() };
  });
}
// Amendment 3.4: the re-check under the lock, for an address whose d tag holds `"` and `\`.
function quotedMeanwhileRun() {
  return once('quoted-meanwhile', async () => {
    const { file, k } = await AG.fresh('adopt-quoted');
    const s = CG.readState(file);
    s.failures = { meanwhile: [{ match: k.beagle, rels: [{ from: k.lucky, to: k.quotedLopSource, type: 'SOURCED_FROM' }] }] };
    CG.writeState(file, s);
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, items: [AG.EXTRA.quotedLop], requests: [AG.adopt('q', one(AG.EXTRA.quotedLop))] });
    return { a, k, before, after: a.state() };
  });
}
// Amendment 3.6: the own relay failing.
const FAST = { REQUEST_MS: 300, CONNECT_MS: 300 };
function relayRun(name, ownRelay, requests) {
  return once(`relay-${name}`, async () => {
    const { file, k } = await AG.fresh(`adopt-relay-${name}`);
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, ownRelay, timing: FAST, requests });
    return { a, k, before, after: a.state(), relayLog: a.relayLog() };
  });
}
const LATER = Object.freeze(['Later A', 'Later B', 'Later C', 'Later D'].map((n, i) => breed(n, { at: CROWD_AT + 3 - i })));
function laterPageRuns() { return once('later-page', () => follow('adopt-later-page', LATER, { caps: { PAGE: 2 }, ownRelay: { noEose: [2] }, timing: FAST })); }

function refusedFailed(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 500 && x.body && x.body.success === false && x.body.code === 'failed', `${id} must be refused 500 failed (${A3}, item 6); got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body;
}

test('AD45 [Amendment 3.1]: a second holding more items than PAGE (PAGE 3, four items in one second, two of each kind) is read again on its own, then split by kind, and every item is answered once; next null, crowded empty', async () => {
  const { pages, done, after } = await kindSplitRuns();
  assert(done, `the calls finish (${A3}, item 1); the last still answered next ${show(pages[pages.length - 1].next)}`);
  for (const [i, p] of pages.entries()) assert(new Set(p.items.map((x) => x.item)).size === p.items.length, `call ${i + 1} answers each item once`);
  adoptedOnceEach('AD45', pages, KIND_SPLIT, after);
  const last = pages[pages.length - 1];
  assert(Array.isArray(last.crowded) && last.crowded.length === 0, `split by kind, the second was read whole: crowded is [] (${A3}, item 1); got ${show(last.crowded)}`);
});

test('AD46 [Amendment 3.1]: a second still full when split by kind (PAGE 2, three items of one kind in one second) is named in crowded as { second, read, note }; every item read is answered once, and the call goes on to the older second', async () => {
  const { a } = await crowdedRun();
  const d = answerOf(a, 'crowd');
  assert(Array.isArray(d.crowded), `a list call answers crowded, a list (${A3}, item 1: "Decision 9's answer gains crowded"); got ${show(d.crowded)}`);
  const entry = d.crowded.find((c) => c && c.second === CROWD_AT);
  assert(d.crowded.length === 1 && entry, `the second ${CROWD_AT} is named in crowded, and only it; got ${show(d.crowded)}`);
  assert(show(Object.keys(entry).sort()) === show(['note', 'read', 'second']) && Number.isInteger(entry.read) && typeof entry.note === 'string' && entry.note.length > 0, `each crowded second is { second, read, note }, the note in words (${A3}, item 1, as import nostr's); got ${show(entry)}`);
  const refs = d.items.map((x) => x.item);
  assert(new Set(refs).size === refs.length, `every item read is answered once; got ${show(refs)}`);
  const inSecond = CROWDED.filter((e) => e.created_at === CROWD_AT).map(refOf);
  const readThere = refs.filter((r) => inSecond.includes(r));
  assert(entry.read === readThere.length && entry.read >= 1 && entry.read < inSecond.length, `read counts that second's items answered (${readThere.length}), fewer than the ${inSecond.length} it holds; got read ${entry.read}`);
  assert(refs.includes(refOf(CROWDED[0])), 'the newer second\'s item is answered');
  assert(refs.includes(refOf(CROWDED[CROWDED.length - 1])), `the call goes on past the crowded second: the older item is answered (${A3}, item 1: "The call then goes on past that second"); got ${show(refs)}`);
  for (const x of d.items) assert(x.outcome === 'adopted', `${x.item}: adopted; got ${show([x.outcome, x.reason, x.detail])}`);
});

test('AD47 [Amendment 3.1, Decision 9]: crowded is null for an item call and [] for a list call where no second was crowded, as import nostr answers it (null for ids, a list for a filter); the result declares it as a nullable list of { second, read, note }', async () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const c = ((require(DECL).result.schema || {}).properties || {}).crowded || {};
  const it = c.items || {};
  assert(c.type === 'array' && c.nullable === true && show([...(it.required || [])].sort()) === show(['note', 'read', 'second']), `the result declares crowded: a nullable array of { second, read, note }, as import nostr's (${A3}, item 1); got ${show(c)}`);
  const m = (await mainRun()).a, n = (await noRankRun()).a, l = await listRuns();
  for (const [label, a, id] of [['own-new', m, 'own-new'], ['tolerated', m, 'tolerated'], ['nf-missing', n, 'nf-missing'], ['aa-item', n, 'aa-item']]) {
    const d = answerOf(a, id);
    assert(Object.prototype.hasOwnProperty.call(d, 'crowded') && d.crowded === null, `${label}, an item call: crowded null (${A3}, item 1); got ${show(d.crowded)}`);
  }
  for (const [label, a, id] of [['dry', l.dry, 'dry'], ['real', l.real, 'real']]) {
    const d = answerOf(a, id);
    assert(Array.isArray(d.crowded) && d.crowded.length === 0, `${label}, a list call with nothing crowded: crowded [] (${A3}, item 1); got ${show(d.crowded)}`);
  }
});

test('AD48 [Amendment 3.2, the cursor]: MAX_ITEMS (2), five items in one second: every call answers at most 2 items; a stopped call answers next { until, after }, after the id of the last item it answered in that second; following next answers every item exactly once, the lower id first, then next is null', async () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const nextSchema = ((require(DECL).result.schema || {}).properties || {}).next || {};
  assert(nextSchema.properties && nextSchema.properties.after && nextSchema.properties.after.type === 'string', `the result declares next.after, a string (${A3}, item 2: "next: { until, after }"); got ${show(nextSchema)}`);
  const { pages, done, after } = await capSecondRuns();
  const idOf = Object.fromEntries(CAP_SECOND.map((e) => [refOf(e), e.id]));
  for (const [i, p] of pages.entries()) {
    assert(p.items.length <= 2, `call ${i + 1} answers at most MAX_ITEMS (2) items: every answered item counts (${A3}, item 2); got ${p.items.length}: ${show(p.items.map((x) => [x.item.slice(-8), x.outcome, x.reason]))}`);
    if (!p.next) continue;
    const there = p.items.filter((x) => idOf[x.item] && CAP_SECOND.find((e) => e.id === idOf[x.item]).created_at === p.next.until);
    assert(there.length > 0, `call ${i + 1} stopped partway through the second ${p.next.until}, so it answered items there; got ${show(p.items.map((x) => x.item.slice(-8)))}`);
    assert(/^[0-9a-f]{64}$/.test(String(p.next.after)) && p.next.after === idOf[there[there.length - 1].item], `call ${i + 1}'s next is { until, after }, after the id of the last item it answered in that second, ${idOf[there[there.length - 1].item]} (${A3}, item 2); got ${show(p.next)}`);
  }
  assert(pages[0].next && pages[0].next.until === CROWD_AT, `the first call stops in the second ${CROWD_AT}; got ${show(pages[0].next)}`);
  assert(done, `following next ends with next null within ${pages.length} calls (${A3}, item 2); the calls answered ${show(pages.map((p) => p.items.map((x) => `${x.item.slice(-8)}:${x.outcome}${x.reason ? `:${x.reason}` : ''}`)))}`);
  const answered = pages.flatMap((p) => p.items.map((x) => x.item));
  assert(show([...answered].sort()) === show(CAP_SECOND.map(refOf).sort()), `every item is answered exactly once across the calls, none repeated, none missed (${A3}, item 2); got ${show(answered.map((r) => r.slice(-8)))}`);
  const inSecond = answered.filter((r) => CAP_SECOND.find((e) => refOf(e) === r).created_at === CROWD_AT).map((r) => idOf[r]);
  assert(show(inSecond) === show([...inSecond].sort()), `the second's items are answered in answer order, the lower id first, across the calls (${A3}, item 2); got ${show(inSecond.map((x) => x.slice(0, 8)))}`);
  adoptedOnceEach('AD48', pages, CAP_SECOND, after);
});

test('AD49 [Amendment 3.2]: BUDGET_MS already spent (set negative on the declaration) stops a call before the next item: at most one item answered, and next.until does not pass the second its items are in; following next adopts each item once', async () => {
  const { pages, done, after } = await budgetRuns();
  const p = pages[0];
  assert(p.items.length <= 1, `a call never runs past BUDGET_MS by more than the item in hand (${A3}, item 2); got ${p.items.length} items`);
  assert(p.next && Number.isInteger(p.next.until) && p.next.until >= CROWD_AT, `it answers next { until } no older than ${CROWD_AT}, the second its unread items are in, never null with items unread (${A3}, item 2); got ${show(p.next)}`);
  assert(done, 'following next with the budget restored finishes');
  adoptedOnceEach('AD49', pages, BUDGET_SECOND, after);
});

const watchedTwice = (it, label) => {
  assert(it.outcome === 'skipped' && it.reason === 'not-watched' && it.change === null, `${label}: skipped not-watched, no change (${A3}, item 3); got ${show({ outcome: it.outcome, reason: it.reason, detail: it.detail })}`);
  assert(typeof it.detail === 'string' && it.detail.startsWith('watched-twice'), `${label}: the detail starts with watched-twice (${A3}, item 3); got ${show(it.detail)}`);
  assert(it.detail.includes(WATCHED) && it.detail.includes(HEADERS.alsoWatched), `${label}: the detail names both headers, ${WATCHED} and ${HEADERS.alsoWatched} (${A3}, item 3: "The detail names the headers"); got ${show(it.detail)}`);
};
const nothingFor = (after, k, e, label) => {
  assert(AG.nodesAt(after, refOf(e)).length === 0, `${label}: no node at its address`);
  assert(AG.sourcesNaming(after, k, refOf(e)).length === 0, `${label}: no external source names it`);
  assert(itemAdopted(after, refOf(e)).length === 0, `${label}: no graph adopt entry names it`);
};

test('AD50 [Amendment 3.3]: an item whose z tags name two headers the owner watches, each by one entry, asked for by item, is skipped not-watched, watched-twice, naming both headers, and nothing changes', async () => {
  const { a, k, after } = await twoHeadersRun();
  watchedTwice(itemOf(a, 'item'), 'by item');
  nothingFor(after, k, AG.EXTRA.bunny, 'by item');
});

test('AD51 [Amendment 3.3]: the same item read by a list call over either watched header is skipped the same way, while the list\'s other item is adopted (the list path ran), and nothing changes for it', async () => {
  const { a, k, after } = await twoHeadersRun();
  const d = answerOf(a, 'list');
  const b = d.items.find((x) => x.item === refOf(AG.EXTRA.bunny));
  assert(b, `the list over WATCHED answers Bunny; got ${show(d.items.map((x) => x.item))}`);
  watchedTwice(b, 'list WATCHED');
  const dutch = d.items.find((x) => x.item === refOf(DUTCH));
  assert(dutch && dutch.outcome === 'adopted', `Dutch, tagged with WATCHED only, is adopted: the list path ran; got ${show(dutch)}`);
  const also = answerOf(a, 'list-also').items.find((x) => x.item === refOf(AG.EXTRA.bunny));
  assert(also, 'the list over the other watched header answers Bunny');
  watchedTwice(also, 'list alsoWatched');
  nothingFor(after, k, AG.EXTRA.bunny, 'by list');
});

test('AD52 [Amendment 3.4]: the re-check under the lock finds an external source naming an address whose d tag holds " and \\, as JSON writes it: another adopt links it just before this call\'s lock, and this call is skipped already-adopted, writing nothing', async () => {
  const { a, k, before, after } = await quotedMeanwhileRun();
  const ref = refOf(AG.EXTRA.quotedLop);
  assert(/"/.test(ref) && /\\/.test(ref), `the item's address holds " and \\; got ${show(ref)}`);
  assert(after.log.some((e) => e.call === 'meanwhile'), 'the other adopt\'s link was committed during this call (the fake\'s meanwhile fired at beagle\'s lock, so the path under the lock ran)');
  const it = itemOf(a, 'q');
  assert(it.outcome === 'skipped' && it.reason === 'already-adopted', `exactly one adopt takes the item: the other is already-adopted, found by the re-check under the lock with the address escaped as JSON escapes it (${A3}, item 4); got ${show({ outcome: it.outcome, reason: it.reason, path: it.path, reused: it.reused, externalSource: it.externalSource })}`);
  assert(show(AG.into(after, k.quotedLopSource, 'SOURCED_FROM')) === show([k.lucky]), `the only link into its external source is the other adopt's; got ${show(AG.into(after, k.quotedLopSource, 'SOURCED_FROM'))}`);
  const made = after.nodes.filter((n) => !before.nodes.some((b) => b.eid === n.eid));
  assert(made.length === 0, `no node is made; got ${show(made.map((n) => n.labels.concat(n.props.name || '')))}`);
  assert(adoptEntries(after).length === adoptEntries(before).length, 'no graph adopt entry is recorded');
});

test('AD53 [Amendment 3.5]: the declared change line declares the item-adopted change\'s fields, item, author, concept, path, tolerated, element, externalSource and reused, and every field the change actually carries', async () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const entry = ((((require(DECL).result.schema.properties || {}).items || {}).items || {}).properties || {}).change || {};
  const line = (((entry.properties || {}).changes || {}).items || {}).properties || {};
  const missing = ['item', 'author', 'concept', 'path', 'tolerated', 'element', 'externalSource', 'reused'].filter((f) => !line[f]);
  assert(missing.length === 0, `the change line graph adopt's answer declares (src/operations/changes.js's CHANGE, which /docs serves) has no ${missing.join(', ')} yet (${A3}, item 5); its fields: ${show(Object.keys(line))}`);
  const { a, after } = await mainRun();
  for (const [id, e] of [['own-new', ITEMS.lionhead], ['tolerated', ITEMS.miniRex]]) {
    adopted(a, id);
    const c = changesOf(itemAdopted(after, refOf(e))[0]).find((x) => x.change === 'item-adopted') || {};
    const undeclared = Object.keys(c).filter((f) => !line[f]);
    assert(undeclared.length === 0, `${id}: every field its item-adopted change carries is declared; undeclared ${show(undeclared)}`);
  }
});

test('AD54 [Amendment 3.6, story Deviation 8]: the connection to the instance\'s own relay fails: an item call and a list call are each refused 500 failed, and nothing is written', async () => {
  const { a, before, after, relayLog } = await relayRun('refuse', { connect: 'refuse' }, [AG.adopt('item', one(ITEMS.lionhead)), AG.adopt('list', { list: WATCHED })]);
  refusedFailed(a, 'item');
  refusedFailed(a, 'list');
  assert(relayLog.some((e) => e.at === 'connect' && e.ok === false), `the connection was tried and failed (the path ran); the relay saw ${show(relayLog).slice(0, 300)}`);
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was');
});

test('AD55 [Amendment 3.6]: the relay doesn\'t answer an item call\'s request: that item is answered failed, and nothing is written', async () => {
  const { a, before, after, relayLog } = await relayRun('item-silent', { noEose: [1] }, [AG.adopt('item', one(ITEMS.lionhead))]);
  const it = itemOf(a, 'item');
  assert(it.outcome === 'failed' && it.change === null, `the item is failed, with no change (${A3}, item 6); got ${show({ outcome: it.outcome, reason: it.reason, detail: it.detail })}`);
  assert(answerOf(a, 'item').counts.failed === 1, 'counted failed');
  assert(relayLog.some((e) => e.at === 'no-eose'), 'the request went unanswered (the path ran)');
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was');
});

test('AD56 [Amendment 3.6]: the relay doesn\'t answer a list call\'s first read: refused 500 failed, and nothing is written', async () => {
  const { a, before, after, relayLog } = await relayRun('list-silent', { noEose: [1] }, [AG.adopt('list', { list: WATCHED })]);
  refusedFailed(a, 'list');
  assert(relayLog.some((e) => e.at === 'no-eose'), 'the first read went unanswered (the path ran)');
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was');
});

test('AD57 [Amendment 3.6]: the relay doesn\'t answer a list call\'s later read (PAGE 2): the call stops with next.until, each item it read answered once, and following next adopts every item exactly once', async () => {
  const { pages, logs, done, after } = await laterPageRuns();
  const p = pages[0];
  assert(logs[0].some((e) => e.at === 'no-eose' && e.n > 1), `a read after the first went unanswered (the path ran); the relay saw ${show(logs[0].filter((e) => e.at !== 'connect')).slice(0, 400)}`);
  assert(p.next && Number.isInteger(p.next.until), `the first call stops with next { until } (${A3}, item 6); got ${show(p.next)}`);
  assert(new Set(p.items.map((x) => x.item)).size === p.items.length && p.items.every((x) => x.outcome === 'adopted'), `each item it read is answered once, adopted; got ${show(p.items.map((x) => [x.item.slice(-10), x.outcome]))}`);
  assert(done, 'following next with the relay answering finishes');
  adoptedOnceEach('AD57', pages, LATER, after);
});

// Amendment 3.2: a second of MAX_ITEMS or more items, none adopted (rank-too-low and own), still finishes.
const SKIPPED_SECOND = Object.freeze([
  ...['Low A', 'Low B', 'Low C'].map((name) => AG.itemEvent(KEYS.low, { name, description: `${name}, a breed`, at: CROWD_AT })),
  ...['Own A', 'Own B'].map((name) => AG.itemEvent(KEYS.owner, { name, description: `${name}, a breed`, at: CROWD_AT })),
]);
function skippedSecondRuns() { return once('skipped-second', () => follow('adopt-skipped-second', SKIPPED_SECOND, { caps: { MAX_ITEMS: 2 } })); }
// Amendment 3.2: bad-cursor.
const SOME_ID = ITEMS.lionhead.id;
function badCursorRun() {
  return once('bad-cursor', async () => {
    const { file, k } = await AG.fresh('adopt-bad-cursor');
    const before = CG.readState(file);
    const a = AG.runAdopt({ file, requests: [
      AG.adopt('no-until', { list: WATCHED, after: SOME_ID }),
      AG.adopt('item-call', { item: refOf(ITEMS.lionhead), until: AG.T0 + 40, after: SOME_ID }),
      AG.adopt('not-hex', { list: WATCHED, until: AG.T0 + 40, after: 'not-an-event-id' }),
      AG.adopt('short-hex', { list: WATCHED, until: AG.T0 + 40, after: SOME_ID.slice(1) }),
    ] });
    return { a, k, before, after: a.state(), relayLog: a.relayLog(), rankLog: a.rankLog() };
  });
}
async function badCursor(ids) {
  const { a, before, after, relayLog, rankLog } = await badCursorRun();
  for (const id of ids) {
    const body = refused(a, id, 400, 'bad-cursor');
    assert(/after/.test(body.error), `${id}: the refusal says in words what is wrong with after; got ${show(body.error)}`);
  }
  assert(relayReqs(relayLog).length === 0 && reads(rankLog).length === 0, `nothing is read from the relay or for a rank (${A3}, item 2); the relay saw ${show(relayReqs(relayLog)).slice(0, 300)}`);
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'the graph is as it was');
}

test('AD58 [Amendment 3.2, the cursor]: a second holding more than MAX_ITEMS (2) items, all skipped (three rank-too-low, two own): following next ends, each item answered exactly once, and nothing is written', async () => {
  const { pages, done, before, after } = await skippedSecondRuns();
  for (const [i, p] of pages.entries()) assert(p.items.length <= 2, `call ${i + 1} answers at most 2 items; got ${p.items.length}`);
  assert(done, `following next ends: the cursor carries each call past the items the last one answered, whatever their outcome (${A3}, item 2: "a second holding MAX_ITEMS or more items still finishes, whatever their outcomes"); ${pages.length} calls answered ${show(pages.map((p) => p.items.map((x) => `${x.item.slice(-6)}:${x.reason}`)))}`);
  const m = outcomesByRef(pages);
  for (const e of SKIPPED_SECOND) {
    const want = e.pubkey === KEYS.owner.pubkey ? 'skipped:own' : 'skipped:rank-too-low';
    assert(show(m[refOf(e)] || []) === show([want]), `${refOf(e).slice(-8)} is answered exactly once, ${want}; got ${show(m[refOf(e)] || [])}`);
  }
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'nothing is written: the whole graph, change entries included, is as it was');
});

test('AD59 [Amendment 3.2, bad-cursor]: after without until is refused 400 bad-cursor, with nothing read', async () => {
  await badCursor(['no-until']);
});

test('AD60 [Amendment 3.2, bad-cursor]: after on an item call (with until) is refused 400 bad-cursor, with nothing read', async () => {
  await badCursor(['item-call']);
});

test('AD61 [Amendment 3.2, bad-cursor]: an after that isn\'t 64 hex (words; 63 hex) is refused 400 bad-cursor, not a generic input refusal, with nothing read', async () => {
  await badCursor(['not-hex', 'short-hex']);
});

// ── Review round 2 (ADR dlist-watchlist/0004 Amendment 4, the owner's ruling of 2026-12-09) ──
const A4 = 'ADR dlist-watchlist/0004 Amendment 4';
const R2_AT = AG.T0 + 600;
/**
 * Two versions of one address of avi's in one second, the newer first: on a tie the lower id is the newer version
 * (NIP-01), so descriptions are varied until the newer one's id is the lower. z tags may differ between them.
 */
function versionsOf(name, d, { newerZ = [WATCHED], olderZ = [WATCHED], at = R2_AT } = {}) {
  for (let n = 0; n < 500; n++) {
    const newer = AG.itemEvent(KEYS.avi, { name, d, description: `${name}, the newer version ${n}`, z: newerZ, at });
    const older = AG.itemEvent(KEYS.avi, { name, d, description: `${name}, the older version ${n}`, z: olderZ, at });
    if (newer.id < older.id) return { newer, older };
  }
  throw new Error(`versionsOf: no pair for ${name}`);
}
/** An item of avi's in `at`'s second whose id is above `id`, so it is answered after it. */
function itemAfter(name, id, at = R2_AT) {
  for (let n = 0; n < 500; n++) {
    const x = AG.itemEvent(KEYS.avi, { name, description: `${name}, a breed ${n}`, at });
    if (x.id > id) return x;
  }
  throw new Error(`itemAfter: none for ${name}`);
}
const VERSIONED = versionsOf('Versioned Lop', 'versioned-lop');
const AFTER_VERSIONS = itemAfter('After Versions', VERSIONED.older.id);
function versionsRuns() { return once('versions', () => follow('adopt-versions', [VERSIONED.newer, VERSIONED.older, AFTER_VERSIONS], { caps: { MAX_ITEMS: 1 } })); }
const TWOFOLD = versionsOf('Twofold', 'twofold', { newerZ: [WATCHED, HEADERS.alsoWatched] });
function twofoldRuns() { return once('twofold', () => follow('adopt-twofold', [TWOFOLD.newer, TWOFOLD.older], { caps: { MAX_ITEMS: 1 } })); }
const CROWD_RESUME = Object.freeze(['Resume Crowd A', 'Resume Crowd B', 'Resume Crowd C', 'Resume Crowd D'].map((n) => breed(n, { at: R2_AT })));
function crowdResumeRuns() { return once('crowd-resume', () => follow('adopt-crowd-resume', CROWD_RESUME, { caps: { PAGE: 2, MAX_ITEMS: 1 } })); }
const BUDGET_RESUME = Object.freeze(['Late Budget A', 'Late Budget B', 'Late Budget C', 'Late Budget D', 'Late Budget E'].map((n) => breed(n, { at: R2_AT })));
function budgetResumeRuns() { return once('budget-resume', () => follow('adopt-budget-resume', BUDGET_RESUME, { first: { caps: { MAX_ITEMS: 2 } }, caps: { BUDGET_MS: -60000 } })); }
const callsLine = (pages) => show(pages.map((p) => ({ items: p.items.map((x) => `${x.item.split(':').pop().slice(0, 16)}:${x.outcome}${x.reason ? `:${x.reason}` : ''}`), next: p.next && { until: p.next.until, after: p.next.after && p.next.after.slice(0, 8) }, crowded: p.crowded })));
const declText = () => { needDecl(); delete require.cache[require.resolve(DECL)]; return require(DECL); };

test('AD62 [Amendment 4.1, R2-1]: two versions of one address in one second, MAX_ITEMS 1 so the stop would fall right after the newer: following next answers the address once, adopted at its newer version, and the older version is never answered or adopted', async () => {
  const { pages, done, after } = await versionsRuns();
  assert(done, `following next ends; ${callsLine(pages)}`);
  const m = outcomesByRef(pages);
  const ref = refOf(VERSIONED.newer);
  assert(ref === refOf(VERSIONED.older), 'the two versions share one address (the fixture)');
  assert(show(m[ref] || []) === show(['adopted']), `the address is answered exactly once, adopted: the older version is passed over before the caps are checked, so the stop never falls between them (${A4}, item 1); got ${show(m[ref] || [])} across ${callsLine(pages)}`);
  const it = pages.flatMap((p) => p.items).find((x) => x.item === ref);
  const section = (AG.jsonOfNode(after, it.element) || {}).beagle || {};
  const newerDesc = JSON.parse(VERSIONED.newer.tags.find((t) => t[0] === 'json')[1]).beagle.description;
  assert(it && section.description === newerDesc, `its element holds the newer version's description (Decision 4); got ${show(section.description)}`);
  assert(itemAdopted(after, ref).length === 1, `one graph adopt entry for it; got ${itemAdopted(after, ref).length}`);
  assert(show(m[refOf(AFTER_VERSIONS)] || []) === show(['adopted']), `the item after both versions is still reached, once; got ${show(m[refOf(AFTER_VERSIONS)] || [])}`);
});

test('AD63 [Amendment 4.1, R2-1, the Reviewer\'s worst case in one second]: the newer version is skipped watched-twice and the older, watched once, sits in the same second; with MAX_ITEMS 1 the older version is never adopted, and nothing is written for the address', async () => {
  const { pages, done, before, after, k } = await twofoldRuns();
  assert(done, `following next ends; ${callsLine(pages)}`);
  const ref = refOf(TWOFOLD.newer);
  const m = outcomesByRef(pages);
  assert(show(m[ref] || []) === show(['skipped:not-watched']), `the address is answered once, skipped not-watched (watched-twice), and its older version is never adopted after it (${A4}, item 1; Amendment 3.3; Decision 4: only the newest version counts); got ${show(m[ref] || [])} across ${callsLine(pages)}`);
  assert(AG.nodesAt(after, ref).length === 0 && AG.sourcesNaming(after, k, ref).length === 0, 'no node at the address, and no external source names it');
  assert(itemAdopted(after, ref).length === 0, 'no graph adopt entry names it');
  assert(AG.wholeGraph(after) === AG.wholeGraph(before), 'nothing is written: the whole graph is as it was');
});

test('AD64 [Amendment 4.1]: the description says that across calls "only the newest version is adopted" rests on the instance\'s own relay keeping only the newest version of an addressable item', () => {
  const text = [].concat(declText().description).join(' ');
  const sentences = text.split(/(?<=[.;:])\s+/);
  const says = sentences.filter((x) => /newest/i.test(x) && /(strfry|relay)/i.test(x) && /\b(keeps|holds|stores|replaces)\b/i.test(x));
  assert(says.length > 0, `a sentence of the description says the relay keeps only the newest version, so an older one isn't there to read (${A4}, item 1: "The answer's description says so"); sentences naming newest: ${show(sentences.filter((x) => /newest/i.test(x)))}`);
});

test('AD65 [Amendment 4.2, R2-2]: a crowded second a call stops inside (PAGE 2, MAX_ITEMS 1, four items of one kind): the stopping call names it in crowded with read = the second\'s items the relay gave it (2), and the resuming call names it again with its own read (2)', async () => {
  const { pages, done } = await crowdResumeRuns();
  assert(done, `following next ends; ${callsLine(pages)}`);
  const entryIn = (p) => (Array.isArray(p.crowded) ? p.crowded : []).find((c) => c && c.second === R2_AT);
  assert(pages[0].next && pages[0].next.until === R2_AT && typeof pages[0].next.after === 'string', `the first call stops partway through ${R2_AT} (the path under test); got ${show(pages[0].next)}`);
  const first = entryIn(pages[0]);
  assert(first && first.read === 2, `the call that stops inside the crowded second names it, read 2: the items of it the relay gave this call, answered or not (${A4}, item 2); got crowded ${show(pages[0].crowded)}`);
  const resumed = pages[1] && entryIn(pages[1]);
  assert(resumed && resumed.read === 2, `the resuming call reads the second again and names it again with its own read, 2 (${A4}, item 2); got crowded ${show(pages[1] && pages[1].crowded)}`);
  const refs = pages.flatMap((p) => p.items.map((x) => x.item));
  assert(new Set(refs).size === refs.length, `no item is answered twice across the calls; got ${show(refs.map((r) => r.slice(-10)))}`);
});

test('AD66 [Amendment 4.3, R2-5]: BUDGET_MS already spent on a call resumed with until and after still answers an item, so following next ends with every item answered once; a fresh call with the budget spent answers exactly one', async () => {
  const { pages, done, after } = await budgetResumeRuns();
  assert(pages[0].next && typeof pages[0].next.after === 'string', `the first call (MAX_ITEMS 2) stops partway through the second, giving after (the set-up); got ${show(pages[0].next)}`);
  assert(pages[1] && pages[1].items.length >= 1, `the resumed call, its budget already spent, still answers at least one item, so it makes progress (${A4}, item 3: "a call always answers at least one item before BUDGET_MS can stop it"); got ${pages[1] ? pages[1].items.length : 'no call'} items, next ${show(pages[1] && pages[1].next)}`);
  for (const [i, p] of pages.entries()) if (i < pages.length - 1) assert(p.items.length >= 1, `call ${i + 1}, which answered a next, answered at least one item; ${callsLine(pages)}`);
  assert(done, `following next ends (${A4}, item 3); ${pages.length} calls: ${callsLine(pages)}`);
  const refs = pages.flatMap((p) => p.items.map((x) => x.item));
  assert(new Set(refs).size === refs.length, 'no item is answered twice');
  adoptedOnceEach('AD66', pages, BUDGET_RESUME, after);
  const fresh = (await budgetRuns()).pages[0];
  assert(fresh.items.length === 1, `a fresh call whose budget is already spent answers exactly one item, the first (${A4}, item 3; AD49's run); got ${fresh.items.length}`);
});

test('AD67 [Amendment 4.4, R2-3, Decision 10]: the catalog\'s adopt row names after, next.after, crowded and bad-cursor', () => {
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = catalog.split('\n').find((l) => l.startsWith('| `adopt` |')) || '';
  assert(row, 'the catalog has an adopt row');
  for (const [w, re] of [['after (an input)', /`after\??`/], ['next.after', /next\.after/], ['crowded', /crowded/], ['bad-cursor', /bad-cursor/]]) {
    assert(re.test(row), `the adopt row names ${w} (${A4}, item 4); got ${show((row.split(' | ').find((c) => /item\?/.test(c)) || row).slice(0, 500))}`);
  }
});

test('AD68 [Amendment 4.5, R2-4]: the description, the after input and next.after say after names the last item passed, never the last item answered', () => {
  const d = declText();
  const texts = {
    description: [].concat(d.description).join(' '),
    'inputs.after': String(((d.inputs || {}).after || {}).description || ''),
    'next.after': String(((((d.result.schema.properties || {}).next || {}).properties || {}).after || {}).description || ''),
  };
  for (const [where, t] of Object.entries(texts)) {
    assert(!/last item (?:it )?answered/i.test(t), `${where} doesn't say after is the last item answered (${A4}, item 5: "the last item passed", as Amendment 3.2 says); got ${show(t.match(/[^.;]*last item[^.;]*/gi))}`);
  }
  for (const where of ['description', 'next.after']) {
    assert(/last item[^.;]{0,40}passed/i.test(texts[where]), `${where} says after names the last item passed (${A4}, item 5); got ${show(texts[where].match(/[^.;]*last item[^.;]*/gi))}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

test('AD69: an item into a concept the owner protects fails for an admin, reason protected-concept, and is adopted for a local caller', async () => {
  needDecl();
  const { file, k } = await AG.fresh('adopt-protected');
  const graphPost = (id, op, body, caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller, body });
  const made = AG.runAdopt({ file, requests: [graphPost('protected', 'create-concept', { name: 'protected' })] });
  assert(made.req('protected').status === 200, `the owner makes protected; got ${made.req('protected').status} ${show(made.req('protected').body).slice(0, 400)}`);
  const marks = made.req('protected').body.data.concept.conceptHeader;
  const a = AG.runAdopt({ file, requests: [
    graphPost('mark', 'add-to-concept', { node: k.beagle, concept: marks, fields: { description: 'the owner keeps it' } }),
    AG.adopt('admin', one(ITEMS.lionhead), 'admin'),
  ] });
  assert(a.req('mark').status === 200, `the owner marks beagle; got ${a.req('mark').status} ${show(a.req('mark').body).slice(0, 400)}`);
  const it = itemOf(a, 'admin');
  assert(it.outcome === 'failed' && it.reason === 'protected-concept' && it.change === null, `the admin's item fails, reason protected-concept, with no change; got ${show(it).slice(0, 600)}`);
  assert(itemAdopted(a.state(), refOf(ITEMS.lionhead)).length === 0, 'nothing of the admin\'s adoption was recorded');
  const b = AG.runAdopt({ file, requests: [AG.adopt('local', one(ITEMS.lionhead), 'local')] });
  adopted(b, 'local');
  assert(itemAdopted(b.state(), refOf(ITEMS.lionhead)).length === 1, 'the local caller\'s adoption was recorded');
});

/**
 * A preload under which the graph fake can't confirm its commit number `nth`: 'saved', the graph keeps what the
 * transaction wrote; 'unsaved', it doesn't. The caller gets graph.js's own outcome-unknown error either way. A
 * transaction that rolls back commits nothing and isn't counted.
 */
function unconfirmedPreload(dir, nth, mode) {
  const file = path.join(dir, `unconfirmed-${nth}-${mode}.js`);
  fs.writeFileSync(file, `'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = ${JSON.stringify(ROOT)};
const CG = require(path.join(ROOT, 'test/helpers/cypherGraphFake.js'));
const graph = require(path.join(ROOT, 'src/operations/graph.js'));
const make = CG.fakeGraph;
CG.fakeGraph = (stateFile) => {
  const fake = make(stateFile);
  let commits = 0;
  return { ...fake, async writeTransaction(work) {
    const before = fs.readFileSync(stateFile, 'utf8');
    const answer = await fake.writeTransaction(work);
    commits += 1;
    if (commits !== ${nth}) return answer;
    if (${JSON.stringify(mode)} === 'unsaved') fs.writeFileSync(stateFile, before);
    throw graph.commitOutcomeUnknown();
  } };
};
`);
  return file;
}
function unknownAnswer(a, id) {
  const x = a.req(id);
  assert(x.status === 500 && x.body && x.body.success === false && x.body.code === 'outcome-unknown', `${id} answers 500 outcome-unknown; got ${x.status} ${show(x.body).slice(0, 700)}`);
  assert(/graph history/.test(x.body.error) && /may or may not/.test(x.body.error), `${id}: it says the item may or may not be adopted and points to graph history; got ${show(x.body.error)}`);
  assert(!/nothing changed/i.test(x.body.error), `${id}: it never says nothing changed; got ${show(x.body.error)}`);
  return x.body;
}

test('AD70: an item whose commit can\'t be confirmed answers outcome-unknown, naming it, and the same call again leaves it adopted once', async () => {
  needDecl();
  for (const mode of ['saved', 'unsaved']) {
    const { file } = await AG.fresh(`adopt-unconfirmed-${mode}`);
    const ref = refOf(ITEMS.lionhead);
    const a = AG.runAdopt({ file, preload: [unconfirmedPreload(path.dirname(file), 1, mode)], requests: [AG.adopt('first', one(ITEMS.lionhead))] });
    const body = unknownAnswer(a, 'first');
    assert(body.error.includes(ref), `${mode}: the answer names the item; got ${show(body.error)}`);
    assert(itemAdopted(a.state(), ref).length === (mode === 'saved' ? 1 : 0), `${mode}: set-up: the commit was ${mode}`);
    const b = AG.runAdopt({ file, requests: [AG.adopt('again', one(ITEMS.lionhead))] });
    if (mode === 'saved') skipped(b, 'again', 'already-adopted'); else adopted(b, 'again', 'own-element');
    assert(itemAdopted(b.state(), ref).length === 1, `${mode}: one change entry adopts the item after both calls; got ${itemAdopted(b.state(), ref).length}`);
  }
});

test('AD71: a list call stops at the item whose commit can\'t be confirmed: those before it stay adopted and are counted, and none after it is tried', async () => {
  needDecl();
  for (const mode of ['saved', 'unsaved']) {
    const { file } = await AG.fresh(`adopt-list-unconfirmed-${mode}`);
    const a = AG.runAdopt({ file, items: CAPS_ITEMS, preload: [unconfirmedPreload(path.dirname(file), 3, mode)], requests: [AG.adopt('list', { list: WATCHED })] });
    const body = unknownAnswer(a, 'list');
    // Newest first: Caps Five, Four, Three, Two, One.
    const [one1, two, three, four, five] = CAPS_ITEMS.map(refOf);
    assert(body.error.includes(three) && ![one1, two, four, five].some((x) => body.error.includes(x)), `${mode}: the answer names the third item handled, and no other as unknown; got ${show(body.error)}`);
    assert(/2 adopted, 0 skipped, 0 failed/.test(body.error), `${mode}: it counts the items answered before it; got ${show(body.error)}`);
    const n = (x) => itemAdopted(a.state(), x).length;
    assert(n(five) === 1 && n(four) === 1, `${mode}: the two items before it stay adopted; got ${show([n(five), n(four)])}`);
    assert(n(three) === (mode === 'saved' ? 1 : 0), `${mode}: set-up: the third commit was ${mode}`);
    assert(n(two) === 0 && n(one1) === 0, `${mode}: no item after it is tried; got ${show([n(two), n(one1)])}`);
    const b = AG.runAdopt({ file, items: CAPS_ITEMS, requests: [AG.adopt('again', { list: WATCHED })] });
    answerOf(b, 'again');
    assert(CAPS_ITEMS.every((e) => itemAdopted(b.state(), refOf(e)).length === 1), `${mode}: the same call again leaves every item adopted once; got ${show(CAPS_ITEMS.map((e) => itemAdopted(b.state(), refOf(e)).length))}`);
  }
});

test('AD72: a dry run commits nothing, so it answers what each item would get', async () => {
  needDecl();
  const { file } = await AG.fresh('adopt-dry-unconfirmed');
  const a = AG.runAdopt({ file, preload: [unconfirmedPreload(path.dirname(file), 1, 'saved')], requests: [AG.adopt('dry', { ...one(ITEMS.lionhead), dryRun: true })] });
  adopted(a, 'dry', 'own-element');
  assert(itemAdopted(a.state(), refOf(ITEMS.lionhead)).length === 0, 'and nothing is written');
});

test('AD73: the description and the catalog\'s adopt row say what a call answers when an item\'s commit can\'t be confirmed', () => {
  const d = [].concat(declText().description).join(' ');
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `adopt` |')) || '';
  for (const [where, t] of [['the description', d], ['the catalog row', row]]) {
    assert(/outcome-unknown/.test(t) && /graph history/.test(t), `${where} names outcome-unknown and graph history`);
  }
});

module.exports = { run };
