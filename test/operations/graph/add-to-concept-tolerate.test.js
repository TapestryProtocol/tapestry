'use strict';
/**
 * graph add-to-concept --tolerate — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md (AC1–AC5)
 *   ADR:   engineering-team/decisions/dlist-watchlist/0001-add-to-concept-tolerate.md (Decisions 1–9)
 *   Plan:  engineering-team/stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.test-plan.md
 *
 * Stack-free: the real catalog over a graph test/helpers/membershipGraph.js seeds for test/helpers/graphFake.js (its
 * header says what each node is for), with the harness's spy on everything that signs or reads a key; and, for rule 10,
 * over test/helpers/enumerationGraph.js's linked seed, where bot's project is enumerated by project's elements.
 *
 * The membership seed gains one node here, Dutch: another author's (OTHER's) letter whose JSON is only
 * { "name": "Dutch" }, in no concept, as Vinney's Dutch reached the owner's instance (story, Background). beagle stands
 * for rabbit breed: its schema is create-concept's, a beagle section whose name, slug and description are required.
 * gadget's wants size, an integer; scroll has no schema.
 *
 * TOL, one run: tolerated misfits (own, beside, a wrong type), one that fits, a repeat, the refusals tolerate never
 * lets through, refusals without it, the command, and the listing; HIST reads TOL's graph back through graph history.
 * WT, a run of its own: a call that writes no section, only wordTypes, tolerated. ENUM: rule 10's value-not-allowed,
 * tolerated alone and beside a rule-4 misfit, and refused without tolerate.
 *
 *   TT1  a misfit of the instance's own node is added when tolerated: gadget's size left out, nothing made up
 *   TT2  the answer lists every problem in tolerated, as the refusal would have; the concept's verdict says it doesn't fit
 *   TT3  the change entry records a misfit-tolerated change with the same problems
 *   TT4  graph history finds the entry by the concept and by the node
 *   TT5  Dutch, another author's letter holding only a name, joins beagle as it is: beside, the letter unchanged
 *   TT6  a wrong type is tolerated too: Whiskers into beagle with a description that isn't text
 *   TT7  tolerate on a node that fits adds it as today: tolerated is empty, no misfit-tolerated change
 *   TT8  a tolerated add, repeated, is already-element: nothing changes or is recorded, tolerated empty
 *   TT9  without tolerate, or with tolerate false, a misfit is refused as today, and the refusal names tolerate
 *   TT10 tolerate never lets through no-schema
 *   TT11 tolerate never lets through a refusal before the schema check: another name, a node looked after elsewhere,
 *        tolerate that isn't a boolean
 *   TT12 a call that writes no section, only keys in wordTypes, is tolerated too
 *   TT13 rule 10: a value an enumerated field doesn't allow is tolerated, listed under enumerated-value-allowed;
 *        its words drop the refusal's closing "Nothing changed." (ADR dlist-watchlist/0001 Amendment 1, item 1)
 *   TT14 rule 10 runs beside a rule-4 misfit under tolerate: both listed, rule 4's first, neither saying "Nothing changed."
 *   TT15 without tolerate, rule 10's refusal names tolerate too, and still says nothing changed
 *   TT16 the command takes --tolerate true, with no sign-in, and its entry is the command's; nothing is signed
 *   TT17 it is listed with tolerate, a boolean, false by default; its description and /docs say what tolerate does,
 *        naming the two rules by name and no "rule 10" (Amendment 1, item 2)
 *   TT18 every answer validates against the declared result, rule 10's and the wordTypes-only call's included:
 *        tolerated required, the change's problems published
 *   TT19 the written rules say so: the rulebook's rules 7 and 10, BIBLE §10's Intentional Violations, the catalog's row
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const M = require('../../helpers/membershipGraph');
const EG = require('../../helpers/enumerationGraph');

const { ROOT, assert, show, tmp } = S;
const { OTHER } = M;
const { test, run } = S.makeSuite('operations: graph add-to-concept --tolerate');

const ROUTE = '/api/tapestry/graph/add-to-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/add-to-concept.js');
const RULE4 = 'element-fits-schema';
const RULE10 = 'enumerated-value-allowed';
const HAS_ELEMENT = 'HAS_ELEMENT';
/** Words a refusal uses to name tolerate as the way on (ADR Decision 4). */
const NAMES_TOLERATE = /\btolerate\b/;

const post = (id, caller, body, extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });
const add = (id, node, concept, extra = {}, caller = 'owner') => post(id, caller, { node, concept, ...extra });
const get = (id, url) => ({ id, method: 'GET', url, caller: 'owner' });

function runOn(file, requests, { cli = [], spy = false } = {}) {
  const dir = path.dirname(file);
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir });
  return S.answered(r);
}

// ── Dutch: another author's letter that holds only a name, in no concept ──
const DUTCH = '00000000-0000-4000-8000-0000000000f1';
const DUTCH_D = 'dutch-0a1b2c3d';
const DUTCH_UUID = `39999:${OTHER}:${DUTCH_D}`;
const DUTCH_LETTER = JSON.stringify({ name: 'Dutch' });
function addDutch(s) {
  const node = {
    eid: s.nextEid++,
    labels: ['NostrEvent', 'ListItem', 'TapestryNode'],
    props: { uuid: DUTCH_UUID, kind: 39999, pubkey: OTHER, name: 'Dutch', created_at: 1763000000, id: crypto.createHash('sha256').update(`event ${DUTCH_UUID}`).digest('hex'), tapestryKey: DUTCH },
  };
  s.nodes.push(node);
  [['d', DUTCH_D], ['name', 'Dutch'], ['json', DUTCH_LETTER]].forEach((t, i) => {
    const tag = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: C.tagUuid(DUTCH_UUID, t, i), type: t[0], value: t[1], tapestryKey: `00000000-0000-4000-8000-0000000000f${i + 2}` } };
    s.nodes.push(tag);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: node.eid, to: tag.eid, props: {} });
  });
}

/** A fresh membership seed, Dutch added, in a directory of its own; { file, k }. */
async function fresh(prefix) {
  const seed = await M.seedMemberships();
  addDutch(seed.state);
  const file = seed.file(tmp(prefix));
  return { file, k: seed.keys };
}

// ── reading a state ──
const nodeByKey = (g, key) => g.nodes.find((n) => n.props.tapestryKey === key) || null;
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const into = (g, key) => C.into(g, key, HAS_ELEMENT).sort();
const jsonTags = (g, key) => C.tags(g, key).filter((t) => t.type === 'json');
const ownSections = (g, key) => { const n = nodeByKey(g, key); const v = n && n.props.tapestryOwnSections; return typeof v === 'string' ? JSON.parse(v) : v || null; };
const changeOf = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);
const err = (body) => String(body && body.error);
const messagesOf = (problems) => (Array.isArray(problems) ? problems : []).map((p) => String(p && p.message));
/** A refusal's closing sentence, false once tolerate has added the node (ADR dlist-watchlist/0001 Amendment 1, item 1). */
const NOTHING_CHANGED = /Nothing changed\.?\s*$/;
/** Every word a tolerated add answers and records: each item's message, its problems', and the entry's problems'. */
const toleratedWords = (d) => [
  ...(d.tolerated || []).flatMap((x) => [String(x && x.message), ...messagesOf(x && x.problems)]),
  ...changeOf(d, 'misfit-tolerated').flatMap((c) => messagesOf(c.problems)),
];
const nodeState = (g, key) => show({ into: into(g, key), json: C.json(g, key), own: ownSections(g, key) });

// ── TOL: the run most tests read ──
let TOL = null;
function tol() {
  if (TOL) return TOL;
  TOL = (async () => {
    const { file, k } = await fresh('add-to-concept-tolerate-');
    const before = S.readState(file);
    const a = runOn(file, [
      add('own-missing', k.commandBeagle, k.gadget, { tolerate: true }),
      add('own-missing-again', k.commandBeagle, k.gadget, { tolerate: true }),
      add('own-type', k.whiskers, k.beagle, { fields: { description: 5 }, tolerate: true }),
      add('dutch', DUTCH, k.beagle, { tolerate: true }),
      add('fits', k.markMe, k.gadget, { fields: { size: 3, color: 'green' }, tolerate: true }),
      add('no-tolerate', k.rover, k.gadget),
      add('tolerate-false', k.lucky, k.gadget, { tolerate: false }),
      add('no-schema', k.fetch, k.scroll, { tolerate: true }),
      add('bad-name', k.fetch, k.gadget, { fields: { name: 'Someone Else' }, tolerate: true }),
      add('made-elsewhere', k.walkers, k.gadget, { tolerate: true }),
      add('not-boolean', k.fetch, k.gadget, { tolerate: 'yes' }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [{ id: 'cli', argv: ['graph', 'add-to-concept', '--node', k.odie, '--concept', k.gadget, '--tolerate', 'true'] }],
    });
    const after = S.readState(file);
    return { a, k, file, before, after };
  })();
  return TOL;
}
async function ok(id) {
  const x = (await tol()).a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200 (ADR dlist-watchlist/0001 Decision 1: add-to-concept takes tolerate); got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
/** The one tolerated item for `rule` in an answer, asserted to be there. */
function toleratedBy(d, rule, id) {
  assert(Array.isArray(d.tolerated), `${id}: the answer has tolerated, a list (Decision 5); got ${show(d).slice(0, 400)}`);
  const items = d.tolerated.filter((t) => t && t.rule === rule);
  assert(items.length === 1, `${id}: tolerated lists one item for ${rule}; got ${show(d.tolerated)}`);
  return items[0];
}

let HIST = null;
function hist() {
  if (HIST) return HIST;
  HIST = (async () => {
    const { file, k } = await tol();
    return runOn(file, [
      get('h-gadget', `/api/tapestry/graph/history?node=${k.gadget}&limit=200`),
      get('h-own', `/api/tapestry/graph/history?node=${k.commandBeagle}&limit=50`),
      get('h-beagle', `/api/tapestry/graph/history?node=${k.beagle}&limit=200`),
      get('h-dutch', `/api/tapestry/graph/history?node=${DUTCH}&limit=50`),
    ]);
  })();
  return HIST;
}

// ── AC1: a misfit is added when tolerated ──
test('TT1 [AC1, Decisions 1 and 3]: a misfit of the instance\'s own node is added when tolerated: Command Beagle joins gadget without the size gadget requires, and none is made up', async () => {
  const d = await ok('own-missing');
  const { k, after } = await tol();
  assert(d.outcome === 'added' && d.concept === k.gadget && d.kept === 'json-tag', `added to gadget, its sections in its json tag, as an add that fits is; got ${show(d).slice(0, 400)}`);
  assert(into(after, k.commandBeagle).includes(k.gadgetSuperset), `Command Beagle is directly under gadget's superset; got ${show(into(after, k.commandBeagle))}`);
  const j = C.json(after, k.commandBeagle) || {};
  assert(show(j.gadget) === show({ name: 'Command Beagle', slug: 'command-beagle' }), `gadget's section holds its name and slug alone: no size is made up (AC1); got ${show(j.gadget)}`);
  assert(j.word && Array.isArray(j.word.wordTypes) && j.word.wordTypes.includes('gadget'), `wordTypes gains gadget, as for any add; got ${show(j.word)}`);
  const m = changeOf(d, 'membership-added');
  const sec = changeOf(d, 'section-added');
  assert(m.length === 1 && m[0].concept === k.gadget && sec.length === 1 && sec[0].field === 'gadget', `the entry records the membership and the section, as any add's does; got ${show(d.change).slice(0, 500)}`);
});

test('TT2 [AC1, Decision 5]: the answer lists every problem in tolerated, as the refusal would have, and its verdict for gadget says the node doesn\'t fit', async () => {
  const d = await ok('own-missing');
  const { k } = await tol();
  const t = toleratedBy(d, RULE4, 'own-missing');
  assert(t.code === 'invalid-fields', `the tolerated item is rule 4's invalid-fields; got ${show(t)}`);
  assert(messagesOf(t.problems).some((m) => /`?gadget\.size`? is required/.test(m)), `its problems name gadget.size as required; got ${show(t.problems)}`);
  assert(/doesn't fit the JSON schema of/.test(String(t.message)) && /gadget\.size/.test(String(t.message)), `its message is the refusal's own words, naming gadget.size; got ${show(t.message)}`);
  assert(d.tolerated.length === 1, `only rule 4 found anything: tolerated has one item; got ${show(d.tolerated)}`);
  const v = (d.concepts || [])[0];
  assert(v && v.concept === k.gadget && v.fits === false && messagesOf(v.problems).some((m) => /gadget\.size/.test(m)), `the answer's verdict for gadget, first, says it doesn't fit, naming gadget.size; got ${show(d.concepts)}`);
  assert(/tolerate/.test(String(d.note)), `the note says the node was added with tolerate; got ${show(d.note)}`);
});

test('TT3 [AC4, Decision 6]: the change entry records a misfit-tolerated change: the node, the concept, the rule and the same problems as the answer', async () => {
  const d = await ok('own-missing');
  const { k } = await tol();
  const t = toleratedBy(d, RULE4, 'own-missing');
  const mt = changeOf(d, 'misfit-tolerated');
  assert(mt.length === 1, `one misfit-tolerated change, for the one rule that found a misfit; got ${show(d.change).slice(0, 600)}`);
  assert(mt[0].node === k.commandBeagle && mt[0].concept === k.gadget && mt[0].rule === RULE4, `it names the node, the concept and the rule; got ${show(mt[0])}`);
  assert(show(mt[0].problems) === show(t.problems), `its problems are the answer's; got ${show(mt[0].problems)} beside ${show(t.problems)}`);
});

test('TT4 [AC4, Decision 6]: graph history finds the tolerated add\'s entry by the concept and by the node, its misfit-tolerated change and problems with it', async () => {
  const d = await ok('own-missing');
  const h = await hist();
  for (const id of ['h-gadget', 'h-own']) {
    const x = h.req(id);
    assert(x.status === 200, `${id} answers 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
    const entry = (x.body.data.entries || []).find((e) => e.id === d.change.id);
    assert(entry, `${id}: graph history finds the entry; got ${show(x.body.data.entries.map((e) => e.id))}`);
    const mt = (entry.changes || []).filter((c) => c.change === 'misfit-tolerated');
    assert(mt.length === 1 && messagesOf(mt[0].problems).some((m) => /gadget\.size/.test(m)), `${id}: the entry carries its misfit-tolerated change, naming gadget.size; got ${show(entry.changes)}`);
  }
});

// ── AC2: another author's item, as it is ──
test('TT5 [AC2]: Dutch, another author\'s letter holding only a name, joins beagle as it is: beside, its letter unchanged, the missing description listed', async () => {
  const d = await ok('dutch');
  const { k, before, after } = await tol();
  assert(d.outcome === 'added' && d.kept === 'beside', `added, the owner's section kept beside the letter (story graph-operations-first-slice #22, AC5); got ${show(d).slice(0, 400)}`);
  assert(into(after, DUTCH).includes(k.beagleSuperset), `Dutch is directly under beagle's superset; got ${show(into(after, DUTCH))}`);
  assert(show(ownSections(after, DUTCH)) === show({ beagle: { name: 'Dutch', slug: 'dutch' } }), `tapestryOwnSections holds beagle's section, its name and slug alone, nothing made up; got ${show(ownSections(after, DUTCH))}`);
  const jt = jsonTags(after, DUTCH);
  assert(jt.length === 1 && jt[0].value === DUTCH_LETTER && show(C.tags(after, DUTCH)) === show(C.tags(before, DUTCH)), `the letter as the graph records it is unchanged: its tags, its json tag { "name": "Dutch" }; got ${show(C.tags(after, DUTCH))}`);
  const t = toleratedBy(d, RULE4, 'dutch');
  assert(messagesOf(t.problems).some((m) => /`?beagle\.description`? is required/.test(m)), `the missing description is among the problems; got ${show(t.problems)}`);
  const sec = changeOf(d, 'section-added');
  assert(sec.length === 1 && sec[0].property === 'tapestryOwnSections' && changeOf(d, 'misfit-tolerated').length === 1, `the entry records the section kept beside and the misfit; got ${show(d.change).slice(0, 600)}`);
  const h = (await hist()).req('h-dutch');
  assert(h.status === 200 && (h.body.data.entries || []).some((e) => e.id === d.change.id), `graph history finds it by the node; got ${h.status} ${show(h.body).slice(0, 300)}`);
});

test('TT6 [AC1]: a wrong type is tolerated too: Whiskers joins beagle with a description that isn\'t text, kept as given', async () => {
  const d = await ok('own-type');
  const { k, after } = await tol();
  assert(d.outcome === 'added' && into(after, k.whiskers).includes(k.beagleSuperset), `Whiskers is added to beagle; got ${show(d).slice(0, 400)}`);
  assert((C.json(after, k.whiskers) || {}).beagle && C.json(after, k.whiskers).beagle.description === 5, `its beagle section holds the description as given; got ${show((C.json(after, k.whiskers) || {}).beagle)}`);
  const t = toleratedBy(d, RULE4, 'own-type');
  assert(messagesOf(t.problems).some((m) => /beagle\.description/.test(m) && /string/.test(m)), `the problem names beagle.description and the type it must be; got ${show(t.problems)}`);
});

// ── AC3: nothing else changes ──
test('TT7 [AC3, Decision 5]: tolerate on a node that fits adds it as today: tolerated is empty, and the entry has no misfit-tolerated change', async () => {
  const d = await ok('fits');
  const { k, after } = await tol();
  assert(d.outcome === 'added' && into(after, k.markMe).includes(k.gadgetSuperset), `Mark Me joins gadget; got ${show(d).slice(0, 400)}`);
  assert(show(d.tolerated) === show([]), `nothing was tolerated: tolerated is an empty list; got ${show(d.tolerated)}`);
  assert(changeOf(d, 'misfit-tolerated').length === 0 && changeOf(d, 'membership-added').length === 1, `the entry records the membership and no misfit; got ${show(d.change).slice(0, 500)}`);
  assert((d.concepts || [])[0] && d.concepts[0].fits === true, `its verdict for gadget says it fits; got ${show(d.concepts)}`);
});

test('TT8 [AC3, Decision 1]: a tolerated add, repeated, is already-element: nothing changes, nothing is recorded, and tolerated is empty', async () => {
  const first = await ok('own-missing');
  const d = await ok('own-missing-again');
  const { after } = await tol();
  assert(d.outcome === 'already-element' && d.change === null, `already-element, with no entry; got ${show(d).slice(0, 400)}`);
  assert(show(d.tolerated) === show([]), `nothing was tolerated by the repeat; got ${show(d.tolerated)}`);
  const ids = entriesIn(after).map((n) => n.props.tapestryKey);
  assert(ids.includes(first.change.id), 'the first add\'s entry is there');
  assert((d.concepts || [])[0] && d.concepts[0].fits === false, `the verdict still says the node doesn't fit gadget; got ${show(d.concepts)}`);
});

test('TT9 [AC3, Decision 4]: without tolerate, or with tolerate false, a misfit is refused invalid-fields as today, nothing changes, and the refusal names tolerate as the way on', async () => {
  const { a, k, before, after } = await tol();
  for (const [id, key, who] of [['no-tolerate', k.rover, 'Rover, tolerate left out'], ['tolerate-false', k.lucky, 'Lucky, tolerate: false']]) {
    const x = a.req(id);
    assert(x.status === 400 && x.body.code === 'invalid-fields' && x.body.rule === RULE4, `${who}: refused 400 invalid-fields by ${RULE4}; got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(err(x.body).startsWith("The element's JSON doesn't fit the JSON schema of") && /gadget\.size/.test(err(x.body)), `${who}: the rule's own message comes first, naming gadget.size; got ${show(err(x.body))}`);
    assert(NAMES_TOLERATE.test(err(x.body)), `${who}: the refusal ends by naming tolerate, which adds the node anyway (Decision 4); got ${show(err(x.body))}`);
    assert(!('input' in x.body), `${who}: the refusal names no input; only graph create-element's invalid-fields does (story graph-operations-first-slice #67, AC3); got ${show(x.body).slice(0, 400)}`);
    assert(nodeState(after, key) === nodeState(before, key), `${who}: nothing about the node changed; got ${nodeState(after, key)}`);
  }
});

test('TT10 [AC3, Decision 2]: tolerate never lets through no-schema: Fetch into scroll is refused, with the rule\'s message, and nothing changes', async () => {
  const { a, k, before, after } = await tol();
  const x = a.req('no-schema');
  assert(x.status === 409 && x.body.code === 'no-schema' && x.body.rule === RULE4, `refused 409 no-schema by ${RULE4}, tolerate or not; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(!NAMES_TOLERATE.test(err(x.body)), `no-schema's message is unchanged: tolerate is no way on for a concept with no schema; got ${show(err(x.body))}`);
  assert(!into(after, k.fetch).includes(k.scrollSuperset) && nodeState(after, k.fetch) === nodeState(before, k.fetch), 'Fetch is in scroll no more than before');
});

test('TT11 [AC3, Decision 2]: tolerate never lets through a refusal before the schema check: another name, a node another operation looks after, and tolerate that isn\'t a boolean', async () => {
  const { a } = await tol();
  for (const [id, status, code] of [['bad-name', 400, 'bad-fields'], ['made-elsewhere', 409, 'made-elsewhere'], ['not-boolean', 400, 'invalid-input']]) {
    const x = a.req(id);
    assert(x.status === status && x.body.code === code, `${id}: refused ${status} ${code}, tolerate or not; got ${x.status} ${show(x.body).slice(0, 400)}`);
  }
  // The path under test ran: the same run's other calls got as far as the write (TT1).
  assert((await ok('own-missing')).outcome === 'added', 'the path under test ran: own-missing was added in the same run');
});

// ── WT: a call that writes no section, only keys in wordTypes ──
let WT = null;
function wt() {
  if (WT) return WT;
  WT = (async () => {
    const { file, k } = await fresh('add-to-concept-tolerate-wt-');
    const a = runOn(file, [
      add('wt-dog', k.markMe, k.dog),
      add('wt-gr', k.markMe, k.dog, { set: k.goldenRetrieverSuperset, tolerate: true }),
    ]);
    return { a, k, after: S.readState(file) };
  })();
  return WT;
}

test('TT12 [AC1, Decision 3]: a call that writes no section, only keys in wordTypes, is tolerated too: Mark Me, in dog with no breed, goes into golden retriever\'s superset', async () => {
  const { a, k, after } = await wt();
  const setup = a.req('wt-dog');
  assert(setup.status === 200 && setup.body.data.outcome === 'added', `the premise: Mark Me joins dog with no breed; got ${setup.status} ${show(setup.body).slice(0, 300)}`);
  const x = a.req('wt-gr');
  assert(x.status === 200 && x.body.data.outcome === 'added', `story graph-operations-first-slice #22's AT54 refuses this call; with tolerate it is added; got ${x.status} ${show(x.body).slice(0, 500)}`);
  const d = x.body.data;
  assert(into(after, k.markMe).includes(k.goldenRetrieverSuperset), `Mark Me is in golden retriever's superset; got ${show(into(after, k.markMe))}`);
  const t = toleratedBy(d, RULE4, 'wt-gr');
  assert(t.code === 'invalid-fields' && t.problems.length > 0, `the misfit is listed; got ${show(t)}`);
  assert(changeOf(d, 'misfit-tolerated').length === 1 && changeOf(d, 'section-added').length === 0, `the entry records the misfit, and no section was written; got ${show(d.change).slice(0, 600)}`);
});

// ── ENUM: rule 10 ──
let ENUM = null;
function enumRuns() {
  if (ENUM) return ENUM;
  ENUM = (async () => {
    const ctx = await EG.prepareLinked('add-to-concept-tolerate-enumerated');
    const { file, c, el } = ctx;
    const before = S.readState(file);
    const a = runOn(file, [
      add('v-only', el.wanderer, c.bot, { fields: { description: 'a person who is a bot too', project: 'Loom' }, tolerate: true }),
      // A description that isn't text: since ADR tapestry-explorer-change/0003 bot, made by graph create-concept, doesn't
      // require one, so Grace's rule-4 misfit is its description's type.
      add('v-both', el.grace, c.bot, { fields: { description: 7, project: 'Loom' }, tolerate: true }),
      add('v-refused', el.ada, c.bot, { fields: { description: 'a person who is a bot too', project: 'Loom' } }),
    ]);
    return { a, ctx, before, after: S.readState(file) };
  })();
  return ENUM;
}

test('TT13 [AC1, Decisions 3 and 5]: a value an enumerated field doesn\'t allow is tolerated: Wanderer joins bot with project "Loom", listed under enumerated-value-allowed', async () => {
  const { a, ctx, after } = await enumRuns();
  const x = a.req('v-only');
  assert(x.status === 200 && x.body.data.outcome === 'added', `added, tolerated; story graph-operations-first-slice #19's AT70 refuses the same call without tolerate; got ${x.status} ${show(x.body).slice(0, 500)}`);
  const d = x.body.data;
  assert(((C.json(after, ctx.el.wanderer) || {}).bot || {}).project === 'Loom', `Wanderer's bot section holds the project as given; got ${show((C.json(after, ctx.el.wanderer) || {}).bot)}`);
  const t = toleratedBy(d, RULE10, 'v-only');
  assert(t.code === 'value-not-allowed' && Array.isArray(t.problems) && t.problems.length === 1 && t.problems[0].path === 'bot.project' && /Loom/.test(String(t.problems[0].message)),
    `one problem, at bot.project, its message naming the value (Decision 5); got ${show(t)}`);
  assert(d.tolerated.length === 1, `rule 4 found nothing: only rule 10's item; got ${show(d.tolerated)}`);
  const mt = changeOf(d, 'misfit-tolerated');
  assert(mt.length === 1 && mt[0].rule === RULE10 && show(mt[0].problems) === show(t.problems), `the entry's misfit-tolerated names rule 10, with the same problems; got ${show(mt)}`);
  const words = toleratedWords(d);
  assert(words.length === 3 && words.every((m) => !NOTHING_CHANGED.test(m)), `no tolerated words end "Nothing changed.": the node was added, and the entry is never rewritten (Amendment 1, item 1); got ${show(words)}`);
  assert(/graph create-element there adds one\.$/.test(t.message), `only the closing sentence is dropped: the rest of the refusal's words stay, to its last sentence (Amendment 1, item 1); got ${show(t.message)}`);
});

test('TT14 [AC1, Decision 3]: under tolerate, rule 10 runs beside a rule-4 misfit: Grace, with a description that isn\'t text and project "Loom", has both listed, rule 4\'s first', async () => {
  const { a } = await enumRuns();
  const x = a.req('v-both');
  assert(x.status === 200 && x.body.data.outcome === 'added', `added; got ${x.status} ${show(x.body).slice(0, 500)}`);
  const d = x.body.data;
  assert(Array.isArray(d.tolerated) && d.tolerated.length === 2 && d.tolerated[0].rule === RULE4 && d.tolerated[1].rule === RULE10, `two items, rule 4's then rule 10's; got ${show(d.tolerated)}`);
  assert(messagesOf(d.tolerated[0].problems).some((m) => /`?bot\.description`?/.test(m) && !/required/.test(m)), `rule 4's names bot.description, not as required; got ${show(d.tolerated[0])}`);
  const mt = changeOf(d, 'misfit-tolerated');
  assert(mt.length === 2 && mt[0].rule === RULE4 && mt[1].rule === RULE10, `the entry has a misfit-tolerated change for each, in the same order; got ${show(mt)}`);
  const words = toleratedWords(d);
  assert(words.length > 0 && words.every((m) => !NOTHING_CHANGED.test(m)), `neither rule's tolerated words end "Nothing changed." (Amendment 1, item 1); got ${show(words)}`);
});

test('TT15 [AC3, Decision 4]: without tolerate, rule 10\'s refusal names tolerate too, and nothing changes', async () => {
  const { a, ctx, before, after } = await enumRuns();
  const x = a.req('v-refused');
  assert(x.status === 400 && x.body.code === 'value-not-allowed' && x.body.rule === RULE10, `refused 400 value-not-allowed by ${RULE10}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(/bot\.project/.test(err(x.body)) && NAMES_TOLERATE.test(err(x.body)), `the rule's message, naming bot.project, then tolerate as the way on (Decision 4); got ${show(err(x.body))}`);
  assert(/Nothing changed\./.test(err(x.body)), `the refusal still says nothing changed, since nothing did (Amendment 1, item 1); got ${show(err(x.body))}`);
  assert(nodeState(after, ctx.el.ada) === nodeState(before, ctx.el.ada), 'Ada is as she was');
});

// ── AC5: the command, the listing, /docs ──
test('TT16 [AC5]: the command takes --tolerate true with no sign-in, and its entry is the command\'s; nothing is signed', async () => {
  const { a, k } = await tol();
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && body.data.outcome === 'added' && body.data.node.tapestryKey === k.odie, `the command answers as the route does; got ${show(body).slice(0, 400)}`);
  const t = toleratedBy(body.data, RULE4, 'cli');
  assert(messagesOf(t.problems).some((m) => /gadget\.size/.test(m)), `the command's add tolerated gadget's missing size; got ${show(t)}`);
  assert(show(body.data.change.by) === show({ role: 'local', pubkey: null }), `its entry names the command; got ${show(body.data.change.by)}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('TT17 [AC5, Decisions 1 and 8]: it is listed with tolerate, a boolean, false by default, not required; its description and /docs say what tolerate does', async () => {
  const { a } = await tol();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'add-to-concept');
  assert(e, 'graph add-to-concept is listed');
  const t = (e.inputs || {}).tolerate;
  assert(t && !t.required && t.schema && t.schema.type === 'boolean' && t.schema.default === false, `tolerate is listed: a boolean, false by default, not required; got ${show(e.inputs)}`);
  assert(show(e.repeatKey) === show(['node', 'concept', 'set']), `repeatKey stays node, concept and set (Decision 1); got ${show(e.repeatKey)}`);
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  const text = [].concat(decl.description).join(' ');
  for (const part of ['tolerate', 'invalid-fields', 'value-not-allowed', 'no-schema', 'tolerated', 'graph history']) {
    assert(text.includes(part), `the description, which /docs and the listing are made from, mentions ${part} (Decision 8); got ${show(text.slice(-900))}`);
  }
  const tolItems = (((decl.result.schema.properties || {}).tolerated) || {});
  const tolText = [tolItems.description, ((tolItems.items || {}).properties || {}).problems && tolItems.items.properties.problems.description].join(' ');
  for (const name of [RULE4, RULE10]) {
    assert(text.includes(name) && tolText.includes(name), `the description and tolerated's descriptions name ${name} by name (Amendment 1, item 2); got ${show(tolText)}`);
  }
  const published = [text, show(decl.inputs), show(decl.result)].join(' ');
  const ruleTen = published.match(/.{0,80}\brule 10\b.{0,40}/);
  assert(!ruleTen, `nothing published says "rule 10": in the description's numbering, BIBLE §10's, rule 10 keeps concept slugs unique (Amendment 1, item 2); got ${show(ruleTen && ruleTen[0])}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const op = (withOperationDocs({}).paths[${JSON.stringify(ROUTE)}] || {}).post || null;
    process.stdout.write('RESULT:' + JSON.stringify(op));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('add-to-concept-tolerate-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && /tolerate/.test(line), `/docs's POST ${ROUTE} describes tolerate; got ${String(line).slice(0, 300)} ${(child.stderr || '').slice(-300)}`);
});

test('TT18 [AC1, AC4, Decisions 5 and 6]: every answer validates against the declared result, which requires tolerated and publishes the change\'s problems', async () => {
  const { a } = await tol();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  assert(Array.isArray(schema.required) && schema.required.includes('tolerated'), `the declared result requires tolerated; got ${show(schema.required)}`);
  const item = (((schema.properties || {}).tolerated || {}).items || {});
  assert(show([...(item.required || [])].sort()) === show(['code', 'concept', 'message', 'problems', 'rule']), `a tolerated item is { rule, code, concept, message, problems }: each names its concept (ADR dlist-watchlist/0002 Decision 8); got ${show(item)}`);
  const change = ((((schema.properties || {}).change || {}).properties || {}).changes || {}).items || {};
  assert(change.properties && change.properties.problems && change.properties.problems.type === 'array', `the published change shape has problems, a list, for misfit-tolerated; got ${show(change.properties && Object.keys(change.properties))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const e = (await enumRuns()).a;
  const w = (await wt()).a;
  for (const [id, x] of [...['own-missing', 'own-missing-again', 'dutch', 'fits', 'own-type'].map((i) => [i, a.req(i)]), ['v-only', e.req('v-only')], ['v-both', e.req('v-both')], ['wt-gr', w.req('wt-gr')]]) {
    assert(x.status === 200, `${id} answered 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(valid(x.body.data), `${id}'s answer validates against the declared result; got ${show(valid.errors)}`);
  }
});

// ── AC5: the written rules ──
/** The text of a markdown document from the heading that starts with `from` up to the next heading at its level or above. */
function sectionOf(file, from) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const start = text.indexOf(from);
  assert(start >= 0, `${file} has a heading starting ${show(from)}`);
  const level = (from.match(/^#+/) || ['##'])[0];
  const rest = text.slice(start + from.length);
  const next = rest.search(new RegExp(`\\n#{1,${level.length}} `));
  return next < 0 ? rest : rest.slice(0, next);
}

test('TT19 [AC5, Decision 9]: the written rules say so: the rulebook\'s rules 7 and 10 name tolerate and the owner\'s principle, BIBLE §10\'s Intentional Violations lists a tolerated misfit, and the catalog\'s row gives tolerate', async () => {
  for (const [from, code] of [['## 7. `element-fits-schema`', 'invalid-fields'], ['## 10. `enumerated-value-allowed`', 'value-not-allowed']]) {
    const s = sectionOf('docs/GRAPH_RULES.md', from);
    assert(/\btolerate\b/.test(s) && /add-to-concept/.test(s) && s.includes(code), `the rulebook's ${from.slice(3)} says add-to-concept with tolerate adds a misfit (${code}) and reports it (Decision 9); it doesn't yet`);
    assert(/`?tolerance`?/.test(s), `the rulebook's ${from.slice(3)} cites the owner's principle, tolerance (Decision 9); it doesn't yet`);
    assert(/dlist-watchlist\/0001/.test(s), `the rulebook's ${from.slice(3)} gives ADR dlist-watchlist/0001 among its sources (Decision 9); it doesn't yet`);
  }
  const bible = sectionOf('BIBLE.md', '### Intentional Violations');
  assert(/\btolerate\b/.test(bible), `BIBLE §10's Intentional Violations lists a misfit added with tolerate (Decision 9); got ${show(bible.slice(0, 600))}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `add-to-concept` |')) || '';
  assert(/\btolerate\b/.test(row), `the catalog's add-to-concept row gives tolerate (Decision 9); got ${show(row.slice(0, 400))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
