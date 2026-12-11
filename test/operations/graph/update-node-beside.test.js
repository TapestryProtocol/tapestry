'use strict';
/**
 * graph update-node on a node kept beside, and its tolerate — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.md (AC1–AC5)
 *   ADR:   engineering-team/decisions/dlist-watchlist/0002-update-node-edits-sections-kept-beside.md (Decisions 1–12)
 *   Plan:  engineering-team/stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.test-plan.md
 *
 * Stack-free: the real catalog over the graph test/helpers/membershipGraph.js seeds for test/helpers/graphFake.js (its
 * header says what each node is for), with the harness's spy on everything that signs or reads a key; over
 * test/helpers/enumerationGraph.js's linked seed for rule 10; and, for the re-import, test/helpers/importFixtures.js's
 * cypher engine and fake relays, with the graph operations run over the imported graph in between.
 *
 * The membership seed gains two of OTHER's letters here. Dutch, whose JSON is only { "name": "Dutch" }, in no concept,
 * as Vinney's Dutch reached the owner's instance (story 1's suite has it too); beagle stands for rabbit breed, its
 * section's name, slug and description required. Lop, in beagle by its letter's own z tag, its JSON { "name": "Lop" }:
 * a node kept beside with no beagle section anywhere. gadget's section wants size, an integer, and takes color only as
 * red or green; scroll has no schema.
 *
 * SETUP, one run, then copied for each run after it: Dutch joins beagle with tolerate (its description missing); the
 * placeholder and firmware's json-data-type header join pet; peerLucky and Command Beagle join gadget with color blue,
 * tolerated (size missing, color not allowed); scrolled joins gadget, tolerated (size missing).
 * REFUSE: every call that must refuse, and the graph compared whole after them. FIX: the calls that change something,
 * their repeats, and the command. HIST reads FIX's graph back. ENUM: rule 10. REIMPORT: an import, an add and a fix,
 * then the letter imported again and a newer version of it.
 *
 *   UB1  Dutch given its description: updated, kept beside, and beagle now judges it fitting
 *   UB2  Dutch's letter as the graph records it is unchanged, and nothing is signed
 *   UB3  every kind kept beside changes in the owner's section: a person node, a placeholder, firmware's own element,
 *        another author's node in two concepts
 *   UB4  a node in several concepts changes only the section named; the letter's section of that key stays the letter's
 *        (the command, peerTwoOwn)
 *   UB5  a partial fix kept beside, without tolerate: refused, naming what is still wrong and tolerate as the way on
 *   UB6  the same with tolerate: saved, what is still wrong listed, each item naming its concept
 *   UB7  the same for one of the instance's own nodes: refused, then saved in its json tag
 *   UB8  rule 10: a value an enumerated field doesn't allow, refused naming tolerate, then tolerated
 *   UB9  tolerate on a change that leaves the node fitting: saved, nothing tolerated
 *   UB10 tolerate lets nothing else through, and tolerate: false is no tolerate
 *   UB11 without tolerate, a refusal that also names a concept with no schema doesn't name tolerate
 *   UB12 a new name for a node kept beside is refused by its kind, saying the name is its author's
 *   UB13 a section the author's letter, or firmware's file, holds stays theirs
 *   UB14 no section in either place is no-section; a concept header kept beside is still made-elsewhere
 *   UB15 the refusals changed nothing and recorded nothing
 *   UB16 one of the instance's own nodes, without tolerate, answers as today, with tolerated empty
 *   UB17 the same call again changes nothing and records nothing; the same name again is no rename
 *   UB18 the change entry: each field as it was and is, kept beside in tapestryOwnSections; each misfit tolerated
 *   UB19 graph history finds a fix by the node and by the concept
 *   UB20 after the letter is imported again, and a newer version of it, the membership and the fix are still there
 *   UB21 the node's JSON as readers get it, the letter with the owner's sections over it, holds the fix
 *   UB22 the command takes --tolerate true with no sign-in; nothing is signed
 *   UB23 it is listed with tolerate; its summary, description and /docs say what it changes and what stays theirs
 *   UB24 every answer validates against the declared result; tolerated items, add-to-concept's too, name their concept
 *   UB25 the written rules, BIBLE §10 and the catalog say update-node saves a misfit when tolerated
 *   UB26 the ledger row this story closes is closed
 *   UB27 the tolerate pieces are add-to-concept's and update-node's both, from _schemas.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const M = require('../../helpers/membershipGraph');
const EG = require('../../helpers/enumerationGraph');
const IF = require('../../helpers/importFixtures');
const CG = require('../../helpers/cypherGraphFake');

const { ROOT, assert, show, tmp } = S;
const { OTHER } = M;
const { test, run } = S.makeSuite('operations: graph update-node, kept beside and tolerated');

const ROUTE = '/api/tapestry/graph/update-node';
const ADD = '/api/tapestry/graph/add-to-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/update-node.js');
const ADD_DECL = path.join(ROOT, 'src/operations/catalog/graph/add-to-concept.js');
const SCHEMAS = path.join(ROOT, 'src/operations/catalog/graph/_schemas.js');
const RULE4 = 'element-fits-schema';
const RULE10 = 'enumerated-value-allowed';
const OWN = 'tapestryOwnSections';
const LEDGER = 'ledger/2026-11-18-update-node-refuses-owner-sections-beside.md';
/** A refusal naming tolerate as the way on (ADR dlist-watchlist/0002 Decision 6). */
const NAMES_TOLERATE = /\btolerate\b/;
const NOTHING_CHANGED = /Nothing changed\.?\s*$/;
const DUTCH_DESC = 'A small rabbit breed with a white blaze and saddle';

const post = (id, url, body, caller = 'owner') => ({ id, method: 'POST', url, caller, body });
const upd = (id, body, caller) => post(id, ROUTE, body, caller);
const add = (id, body) => post(id, ADD, body);
const get = (id, url) => ({ id, method: 'GET', url, caller: 'owner' });

/** The installed-firmware list's address (story graph-operations-first-slice #110), which firmware's refusals name. */
const LIST = `39999:${S.TA}:installed-firmware`;
function runOn(file, requests, { cli = [], spy = false } = {}) {
  // Story graph-operations-first-slice #110: what firmware made is read from the installed-firmware list, which names
  // firmware's concepts, elements and memberships in the seed (membershipGraph's firmwareListOf).
  const r = S.runHarness({ spy, firmwareList: M.firmwareListOf(S.readState(file)), scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) });
  return S.answered(r);
}

// ── two of OTHER's letters the seed gains ──
const letterNode = (s, { key, d, name, json, extraTags = [], tagKey }) => {
  const uuid = `39999:${OTHER}:${d}`;
  const node = {
    eid: s.nextEid++,
    labels: ['NostrEvent', 'ListItem', 'TapestryNode'],
    props: { uuid, kind: 39999, pubkey: OTHER, name, created_at: 1763000000, id: crypto.createHash('sha256').update(`event ${uuid}`).digest('hex'), tapestryKey: key },
  };
  s.nodes.push(node);
  [['d', d], ['name', name], ...extraTags, ['json', json]].forEach((t, i) => {
    const tag = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: C.tagUuid(uuid, t, i), type: t[0], value: t[1], tapestryKey: tagKey(i) } };
    s.nodes.push(tag);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: node.eid, to: tag.eid, props: {} });
  });
  return node;
};
const DUTCH = '00000000-0000-4000-8000-0000000000f1';
const DUTCH_UUID = `39999:${OTHER}:dutch-0a1b2c3d`;
const DUTCH_LETTER = JSON.stringify({ name: 'Dutch' });
const LOP = '00000000-0000-4000-8000-0000000000e1';
function addLetters(s, k) {
  letterNode(s, { key: DUTCH, d: 'dutch-0a1b2c3d', name: 'Dutch', json: DUTCH_LETTER, tagKey: (i) => `00000000-0000-4000-8000-0000000000f${i + 2}` });
  const beagle = s.nodes.find((n) => n.props.tapestryKey === k.beagle);
  const sup = s.nodes.find((n) => n.props.tapestryKey === k.beagleSuperset);
  const lop = letterNode(s, { key: LOP, d: 'lop-1a2b3c4d', name: 'Lop', json: JSON.stringify({ name: 'Lop' }), extraTags: [['z', beagle.props.uuid]], tagKey: (i) => `00000000-0000-4000-8000-0000000000e${i + 2}` });
  s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: sup.eid, to: lop.eid, props: {} });
}

// ── reading a state ──
const nodeByKey = (g, key) => g.nodes.find((n) => n.props.tapestryKey === key) || null;
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const ownSections = (g, key) => { const n = nodeByKey(g, key); const v = n && n.props[OWN]; return typeof v === 'string' ? JSON.parse(v) : v || null; };
const tagsOf = (g, key) => C.tags(g, key).map((t) => ({ type: t.type, value: t.value })).sort((a, b) => show(a).localeCompare(show(b)));
const changeOf = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);
const err = (body) => String(body && body.error);
const messagesOf = (problems) => (Array.isArray(problems) ? problems : []).map((p) => String(p && p.message));
const verdictOf = (d, concept) => ((d && d.concepts) || []).find((c) => c.concept === concept) || null;
/** The graph without its change entries, for "nothing changed": every other node's labels and properties, every link. */
const graphOf = (g) => {
  const entries = new Set(entriesIn(g).map((n) => n.eid));
  return show({
    nodes: g.nodes.filter((n) => !entries.has(n.eid)).map((n) => ({ eid: n.eid, labels: [...n.labels].sort(), props: n.props })),
    rels: g.rels.filter((r) => !entries.has(r.from) && !entries.has(r.to)).map((r) => ({ type: r.type, from: r.from, to: r.to, props: r.props })),
  });
};

// ── SETUP: the adds every later run starts from ──
const SETUP_IDS = ['add-dutch', 'add-ph', 'add-hdr', 'add-peer-lucky', 'add-cb', 'add-scr'];
let SETUP = null;
function setup() {
  if (SETUP) return SETUP;
  SETUP = (async () => {
    const seed = await M.seedMemberships();
    const k = seed.keys;
    addLetters(seed.state, k);
    const file = seed.file(tmp('update-node-beside-setup-'));
    const a = runOn(file, [
      add('add-dutch', { node: DUTCH, concept: k.beagle, tolerate: true }),
      add('add-ph', { node: k.placeholder, concept: k.pet, fields: { name: 'Far Away', description: 'far' } }),
      add('add-hdr', { node: k.jsonDataType, concept: k.pet, fields: { description: 'a concept, filed as a pet' } }),
      add('add-peer-lucky', { node: k.peerLucky, concept: k.gadget, fields: { color: 'blue' }, tolerate: true }),
      add('add-cb', { node: k.commandBeagle, concept: k.gadget, fields: { color: 'blue' }, tolerate: true }),
      add('add-scr', { node: k.scrolled, concept: k.gadget, tolerate: true }),
    ]);
    for (const id of SETUP_IDS) {
      const x = a.req(id);
      assert(x.status === 200 && x.body.data && x.body.data.outcome === 'added', `setup: ${id} must add its node (story dlist-watchlist #1's tolerate; story graph-operations-first-slice #22): the runs after it start from it; got ${x.status} ${show(x.body).slice(0, 500)}`);
    }
    return { file, k, a, state: S.readState(file) };
  })();
  return SETUP;
}
/** A copy of SETUP's graph, in a directory of its own. */
async function copyOf(prefix) {
  const { file } = await setup();
  const f = path.join(tmp(prefix), 'graph.json');
  fs.copyFileSync(file, f);
  return f;
}

// ── REFUSE: every call that must refuse ──
let REFUSE = null;
function refuseRun() {
  if (REFUSE) return REFUSE;
  REFUSE = (async () => {
    const { k } = await setup();
    const file = await copyOf('update-node-beside-refuse-');
    const before = S.readState(file);
    const a = runOn(file, [
      upd('dutch-rename', { node: DUTCH, name: 'Dutch Rabbit' }),
      upd('dutch-rename-tol', { node: DUTCH, name: 'Dutch Rabbit', tolerate: true }),
      upd('person-rename', { node: k.personInPet, name: 'Someone' }),
      upd('ph-rename', { node: k.placeholder, name: 'Near' }),
      upd('fw-rename', { node: k.fwNumber, name: 'Numeral' }),
      upd('peer-letter', { node: k.peerItem, concept: k.beagle, fields: { description: 'the owner says' } }),
      upd('peer-letter-tol', { node: k.peerItem, concept: k.beagle, fields: { description: 'the owner says' }, tolerate: true }),
      upd('fw-file', { node: k.fwNumber, concept: k.jsonDataType, fields: { title: 'Numbers' } }),
      upd('lop-none', { node: LOP, concept: k.beagle, fields: { description: 'a lop' } }),
      upd('hdr', { node: k.jsonDataType, concept: k.pet, fields: { description: 'another concept' } }),
      upd('partial-beside', { node: k.peerLucky, concept: k.gadget, fields: { size: 3 } }),
      upd('partial-beside-false', { node: k.peerLucky, concept: k.gadget, fields: { size: 3 }, tolerate: false }),
      upd('partial-own', { node: k.commandBeagle, concept: k.gadget, fields: { size: 3 } }),
      upd('scr-rename', { node: k.scrolled, name: 'Scrolled Up' }),
      upd('scr-rename-tol', { node: k.scrolled, name: 'Scrolled Up', tolerate: true }),
      upd('not-boolean', { node: DUTCH, description: 'x', tolerate: 'yes' }),
      upd('tol-bad-fields', { node: DUTCH, fields: { name: 'Someone Else' }, tolerate: true }),
    ]);
    return { a, k, file, before, after: S.readState(file) };
  })();
  return REFUSE;
}
async function refused(id, status, code) {
  const x = (await refuseRun()).a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body;
}

// ── FIX: the calls that change something, their repeats, and the command ──
let FIX = null;
function fixRun() {
  if (FIX) return FIX;
  FIX = (async () => {
    const { k } = await setup();
    const file = await copyOf('update-node-beside-fix-');
    const before = S.readState(file);
    const a = runOn(file, [
      upd('dutch-fix', { node: DUTCH, fields: { description: DUTCH_DESC } }),
      upd('dutch-again', { node: DUTCH, fields: { description: DUTCH_DESC } }),
      upd('dutch-again-tol', { node: DUTCH, fields: { description: DUTCH_DESC }, tolerate: true }),
      upd('dutch-same-name', { node: DUTCH, name: 'Dutch' }),
      upd('peer-pet', { node: k.peerItem, concept: k.pet, description: 'filed under pet by the owner, described again' }),
      upd('person-fix', { node: k.personInPet, description: 'a person, filed as a pet, described again' }),
      upd('ph-fix', { node: k.placeholder, description: 'nearer' }),
      upd('fw-fix', { node: k.fwNumber, concept: k.pet, description: 'a number, filed as a pet' }),
      upd('partial-beside-tol', { node: k.peerLucky, concept: k.gadget, fields: { size: 3 }, tolerate: true }),
      upd('partial-own-tol', { node: k.commandBeagle, concept: k.gadget, fields: { size: 3 }, tolerate: true }),
      upd('own-plain', { node: k.lucky, description: 'a lucky beagle, described again' }),
      upd('own-plain-tol', { node: k.gizmo, fields: { size: 4 }, tolerate: true }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [{ id: 'cli', argv: ['graph', 'update-node', '--node', k.peerTwoOwn, '--concept', k.pet, '--description', 'filled in by the command', '--tolerate', 'true'] }],
    });
    return { a, k, file, before, after: S.readState(file) };
  })();
  return FIX;
}
const UPDATED = ['dutch-fix', 'peer-pet', 'person-fix', 'ph-fix', 'fw-fix', 'partial-beside-tol', 'partial-own-tol', 'own-plain', 'own-plain-tol'];
async function ok(id) {
  const x = (await fixRun()).a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200 (ADR dlist-watchlist/0002 Decisions 1, 3 and 4: update-node changes the owner's section kept beside any node, and takes tolerate); got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
/** The one tolerated item for `rule`, asserted to be there. */
function toleratedBy(d, rule, id) {
  assert(Array.isArray(d.tolerated), `${id}: the answer has tolerated, a list (Decision 7); got ${show(d).slice(0, 400)}`);
  const items = d.tolerated.filter((t) => t && t.rule === rule);
  assert(items.length === 1, `${id}: tolerated lists one item for ${rule}; got ${show(d.tolerated)}`);
  return items[0];
}

let HIST = null;
function hist() {
  if (HIST) return HIST;
  HIST = (async () => {
    const { file, k } = await fixRun();
    return runOn(file, [
      get('h-dutch', `/api/tapestry/graph/history?node=${DUTCH}&limit=50`),
      get('h-beagle', `/api/tapestry/graph/history?node=${k.beagle}&limit=200`),
      get('h-gadget', `/api/tapestry/graph/history?node=${k.gadget}&limit=200`),
      get('h-peer-lucky', `/api/tapestry/graph/history?node=${k.peerLucky}&limit=50`),
    ]);
  })();
  return HIST;
}

let ENUM = null;
function enumRun() {
  if (ENUM) return ENUM;
  ENUM = (async () => {
    const ctx = await EG.prepareLinked('update-node-beside-enumerated');
    const a = runOn(ctx.file, [
      upd('g-refused', { node: ctx.el.grokThree, fields: { project: 'Loom' } }),
      upd('g-tol', { node: ctx.el.grokThree, fields: { project: 'Loom' }, tolerate: true }),
    ]);
    return { a, ctx, after: S.readState(ctx.file) };
  })();
  return ENUM;
}

// ── AC1: fill in a section kept beside ──
test('UB1 [AC1, Decisions 1 and 3]: Dutch, kept beside OTHER\'s letter, given its description: updated in the owner\'s section, and beagle (rabbit breed\'s stand-in) now judges it fitting', async () => {
  const d = await ok('dutch-fix');
  const { k, after } = await fixRun();
  assert(d.outcome === 'updated' && show(d.changed) === show(['fields.description']), `updated, its description changed; got ${show({ outcome: d.outcome, changed: d.changed })}`);
  assert(show(ownSections(after, DUTCH)) === show({ beagle: { name: 'Dutch', slug: 'dutch', description: DUTCH_DESC } }), `the owner's beagle section, kept beside, holds the description; got ${show(ownSections(after, DUTCH))}`);
  const v = verdictOf(d, k.beagle);
  assert(v && v.fits === true, `the answer's verdict for beagle says Dutch fits now (AC1's last bullet); got ${show(d.concepts)}`);
  assert(d.node && d.node.tapestryKey === DUTCH && d.node.own === false && d.node.hasLetter === true, `the node is Dutch, another author's, with a letter: own false (Decision 7); got ${show(d.node)}`);
  assert(d.letterOutOfDate === false, `its letter isn't out of date: the change is kept beside it, never in it (Decision 7); got ${show(d.letterOutOfDate)}`);
});

test('UB2 [AC1, Decision 3]: Dutch\'s letter as the graph records it is unchanged: its node\'s name and id, its tags and its json tag; nothing is signed', async () => {
  await ok('dutch-fix');
  const { before, after, a } = await fixRun();
  assert(show(tagsOf(after, DUTCH)) === show(tagsOf(before, DUTCH)), `Dutch's tags are as they were; before ${show(tagsOf(before, DUTCH))}, after ${show(tagsOf(after, DUTCH))}`);
  assert(show(C.json(after, DUTCH)) === show(JSON.parse(DUTCH_LETTER)), `its json tag still holds the letter's JSON alone; got ${show(C.json(after, DUTCH))}`);
  const [b, n] = [nodeByKey(before, DUTCH).props, nodeByKey(after, DUTCH).props];
  for (const p of ['uuid', 'pubkey', 'name', 'tapestryValue', 'id', 'created_at']) assert(show(n[p]) === show(b[p]), `its ${p} is unchanged; was ${show(b[p])}, now ${show(n[p])}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(/tapestryOwnSections/.test(String((await ok('dutch-fix')).note)), `the note says the change is kept beside the letter, in tapestryOwnSections (Decision 7); got ${show((await ok('dutch-fix')).note)}`);
});

test('UB3 [AC1, Decisions 1–3]: every kind kept beside changes in the owner\'s section only: a person node, a placeholder, firmware\'s own element, another author\'s node in two concepts', async () => {
  const { k, before, after } = await fixRun();
  for (const [id, key, desc, own] of [
    ['person-fix', k.personInPet, 'a person, filed as a pet, described again', false],
    ['ph-fix', k.placeholder, 'nearer', false],
    ['fw-fix', k.fwNumber, 'a number, filed as a pet', true],
    ['peer-pet', k.peerItem, 'filed under pet by the owner, described again', false],
  ]) {
    const d = await ok(id);
    assert(d.outcome === 'updated' && show(d.changed) === show(['fields.description']), `${id}: updated, its description changed; got ${show({ outcome: d.outcome, changed: d.changed })}`);
    const was = ownSections(before, key) || {};
    const now = ownSections(after, key) || {};
    assert(now.pet && now.pet.description === desc, `${id}: the owner's pet section holds the new description; got ${show(now)}`);
    assert(show(Object.keys(now).sort()) === show(Object.keys(was).sort()), `${id}: no other section is added or taken out; was ${show(Object.keys(was))}, now ${show(Object.keys(now))}`);
    assert(show(C.json(after, key)) === show(C.json(before, key)) && show(tagsOf(after, key)) === show(tagsOf(before, key)), `${id}: its own JSON (its letter's, or firmware's file's) and its tags are unchanged`);
    assert(d.node.own === own && d.letterOutOfDate === false, `${id}: node.own is ${own}, and its letter isn't out of date (Decision 7); got ${show({ own: d.node.own, letterOutOfDate: d.letterOutOfDate })}`);
  }
  const peerLetter = C.json(after, k.peerItem) || {};
  assert(peerLetter.beagle && peerLetter.beagle.description === (C.json(before, k.peerItem) || {}).beagle.description, `Peer Item's beagle section, its letter's, is as it was; got ${show(peerLetter.beagle)}`);
});

test('UB4 [AC1, Decision 3]: a node in several concepts changes only the section named, and a section the owner keeps replaces the letter\'s of that key whole (the command\'s call on peerTwoOwn)', async () => {
  const { a, k, before, after } = await fixRun();
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const was = ownSections(before, k.peerTwoOwn);
  const now = ownSections(after, k.peerTwoOwn);
  assert(now && now.pet && now.pet.description === 'filled in by the command' && now.pet.color === 'brown', `the owner's pet section gains the description and keeps its color; got ${show(now)}`);
  assert(show(now.graph) === show(was.graph), `the owner's graph section is as it was; was ${show(was.graph)}, now ${show(now.graph)}`);
  assert(show((C.json(after, k.peerTwoOwn) || {}).pet) === show((C.json(before, k.peerTwoOwn) || {}).pet), `the letter's own pet section, "the author's own pet words", is unchanged; got ${show((C.json(after, k.peerTwoOwn) || {}).pet)}`);
});

// ── AC2: strict unless tolerated ──
test('UB5 [AC2, Decision 6]: a partial fix kept beside, without tolerate, is refused invalid-fields, naming what is still wrong, and tolerate as the way on', async () => {
  const body = await refused('partial-beside', 400, 'invalid-fields');
  assert(body.rule === RULE4, `by ${RULE4}; got ${show(body)}`);
  assert(/gadget\.color/.test(err(body)) && !/gadget\.size/.test(err(body)), `it names gadget.color, still blue, and not gadget.size, which this call gives; got ${err(body)}`);
  assert(NAMES_TOLERATE.test(err(body)) && /\banyway\b/.test(err(body)), `the refusal ends with the way on: the same call with tolerate saves the change anyway (Decision 6); got ${err(body)}`);
});

test('UB6 [AC2, Decisions 5, 7 and 8]: the same partial fix with tolerate is saved: the owner\'s section takes the size, and tolerated lists the color, naming gadget', async () => {
  const d = await ok('partial-beside-tol');
  const { k, after } = await fixRun();
  assert(d.outcome === 'updated' && show(d.changed) === show(['fields.size']), `updated, its size changed; got ${show({ outcome: d.outcome, changed: d.changed })}`);
  assert(show((ownSections(after, k.peerLucky) || {}).gadget) === show({ name: 'Lucky', slug: 'lucky', color: 'blue', size: 3 }), `the owner's gadget section holds the size, the color as it was; got ${show(ownSections(after, k.peerLucky))}`);
  const t = toleratedBy(d, RULE4, 'partial-beside-tol');
  assert(t.code === 'invalid-fields' && t.concept === k.gadget, `the tolerated item is ${RULE4}'s invalid-fields, naming gadget (Decision 8: each item names its concept); got ${show(t)}`);
  assert(messagesOf(t.problems).some((m) => /gadget\.color/.test(m)) && !messagesOf(t.problems).some((m) => /gadget\.size/.test(m)), `its problems name gadget.color alone; got ${show(t.problems)}`);
  assert(d.tolerated.length === 1, `rule 10 found nothing: one item; got ${show(d.tolerated)}`);
  const v = verdictOf(d, k.gadget);
  assert(v && v.fits === false, `the verdict for gadget still says it doesn't fit; got ${show(d.concepts)}`);
  const words = [String(t.message), ...messagesOf(t.problems)];
  assert(words.every((m) => !NOTHING_CHANGED.test(m)), `no tolerated word ends "Nothing changed.": the change was saved (ADR dlist-watchlist/0001 Amendment 1, item 1); got ${show(words)}`);
});

test('UB7 [AC2, Decisions 5 and 6]: one of the instance\'s own nodes alike: Command Beagle\'s partial fix is refused naming tolerate, then saved in its json tag with tolerate', async () => {
  const body = await refused('partial-own', 400, 'invalid-fields');
  assert(/gadget\.color/.test(err(body)) && NAMES_TOLERATE.test(err(body)), `refused, naming gadget.color and tolerate as the way on; got ${err(body)}`);
  const d = await ok('partial-own-tol');
  const { k, after } = await fixRun();
  const g = (C.json(after, k.commandBeagle) || {}).gadget;
  assert(g && g.size === 3 && g.color === 'blue', `its json tag's gadget section holds the size, the color as it was; got ${show(g)}`);
  assert(ownSections(after, k.commandBeagle) === null, `nothing is kept beside one of the instance's own nodes; got ${show(ownSections(after, k.commandBeagle))}`);
  const t = toleratedBy(d, RULE4, 'partial-own-tol');
  assert(t.concept === k.gadget && messagesOf(t.problems).some((m) => /gadget\.color/.test(m)), `tolerated names gadget and its color; got ${show(t)}`);
  assert(d.node.own === true, `node.own is true; got ${show(d.node)}`);
});

test('UB8 [AC2, Decisions 5 and 6]: rule 10: a value an enumerated field doesn\'t allow is refused naming tolerate, and saved with it, listed under enumerated-value-allowed', async () => {
  const { a, ctx, after } = await enumRun();
  const x = a.req('g-refused');
  assert(x.status === 400 && x.body.code === 'value-not-allowed' && x.body.rule === RULE10, `refused 400 value-not-allowed by ${RULE10}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(/bot\.project/.test(err(x.body)) && NAMES_TOLERATE.test(err(x.body)) && /Nothing changed\./.test(err(x.body)), `the rule's message, naming bot.project, saying nothing changed, then tolerate as the way on; got ${err(x.body)}`);
  const y = a.req('g-tol');
  assert(y.status === 200 && y.body.data.outcome === 'updated', `saved with tolerate; got ${y.status} ${show(y.body).slice(0, 500)}`);
  const t = toleratedBy(y.body.data, RULE10, 'g-tol');
  assert(t.code === 'value-not-allowed' && t.concept === ctx.c.bot && t.problems.length === 1 && t.problems[0].path === 'bot.project', `one problem, at bot.project, the item naming bot; got ${show(t)}`);
  assert(((C.json(after, ctx.el.grokThree) || {}).bot || {}).project === 'Loom', `Grok Three's bot section holds the project as given; got ${show(C.json(after, ctx.el.grokThree))}`);
});

test('UB9 [AC2, Decision 7]: tolerate on a change that leaves the node fitting saves it, and nothing is tolerated', async () => {
  const d = await ok('own-plain-tol');
  assert(d.outcome === 'updated' && Array.isArray(d.tolerated) && d.tolerated.length === 0 && changeOf(d, 'misfit-tolerated').length === 0, `gizmo's size changed, tolerated empty, no misfit-tolerated change; got ${show({ outcome: d.outcome, tolerated: d.tolerated, change: d.change && d.change.changes })}`);
  const body = JSON.parse((await fixRun()).a.cmd('cli').stdout);
  assert(body.data && Array.isArray(body.data.tolerated) && body.data.tolerated.length === 0, `the command's fix of peerTwoOwn, which now fits pet, tolerated nothing; got ${show(body.data && body.data.tolerated)}`);
});

test('UB10 [AC2, Decisions 2, 4 and 5]: tolerate lets nothing else through, and tolerate false is no tolerate', async () => {
  for (const [id, status, code] of [['dutch-rename-tol', 409, 'not-own-node'], ['peer-letter-tol', 409, 'not-own-node'], ['scr-rename-tol', 409, 'no-schema'], ['tol-bad-fields', 400, 'bad-fields'], ['not-boolean', 400, 'invalid-input']]) {
    await refused(id, status, code);
  }
  const f = await refused('partial-beside-false', 400, 'invalid-fields');
  assert(NAMES_TOLERATE.test(err(f)), `tolerate: false is refused as tolerate left out, naming tolerate; got ${err(f)}`);
});

test('UB11 [AC2, Decision 6]: without tolerate, a refusal that also names a concept with no schema doesn\'t name tolerate, which wouldn\'t save it', async () => {
  const x = (await refuseRun()).a.req('scr-rename');
  assert(x.status === 400 || x.status === 409, `scrolled's rename, judged by gadget and by scroll, is refused; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(['invalid-fields', 'no-schema'].includes(x.body.code) && /gadget\.size/.test(err(x.body)) && /scroll/.test(err(x.body)), `one refusal names gadget's problem and scroll's lack of a schema (ADR graph-operations-first-slice/0021 Decision 11); got ${show(x.body).slice(0, 500)}`);
  assert(!NAMES_TOLERATE.test(err(x.body)), `it doesn't name tolerate: a finding it joins, no-schema, is one tolerate never lets through (Decision 6); got ${err(x.body)}`);
});

// ── AC3: what stays as it is ──
test('UB12 [AC3, Decision 2]: a new name for a node kept beside is refused by its kind, naming the node, saying the name is its author\'s', async () => {
  const dutch = await refused('dutch-rename', 409, 'not-own-node');
  assert(dutch.input === 'node' && err(dutch).includes(OTHER) && err(dutch).includes(DUTCH_UUID), `names the input node, its author and its address; got ${show(dutch)}`);
  assert(/\bname\b/i.test(err(dutch)) && /copy-node/.test(err(dutch)) && /A10\.24/.test(err(dutch)), `says its name is the author's, and that graph copy-node (A10.24) makes a copy of one's own; got ${err(dutch)}`);
  assert(/\bsection\b/i.test(err(dutch)) && /\bbeside\b/i.test(err(dutch)), `and that update-node changes the owner's own section kept beside it (Decision 2); got ${err(dutch)}`);
  for (const [id, code] of [['person-rename', 'person-node'], ['ph-rename', 'placeholder-node'], ['fw-rename', 'firmware-node']]) {
    const body = await refused(id, 409, code);
    assert(body.input === 'node' && /\bname\b/i.test(err(body)), `${id}: ${code}, naming the input node, saying the name isn't the owner's to change; got ${show(body)}`);
  }
  const fw = await refused('fw-rename', 409, 'firmware-node');
  // Story graph-operations-first-slice #110: the refusal names the installed-firmware list, and no file.
  assert(err(fw).includes(LIST) && !/\.json\b/.test(err(fw)), `firmware's refusal names the installed-firmware list and no file; got ${err(fw)}`);
});

test('UB13 [AC3, Decision 2]: a section the author\'s letter, or firmware, holds stays theirs: refused by kind, naming the section', async () => {
  const peer = await refused('peer-letter', 409, 'not-own-node');
  assert(peer.input === 'node' && err(peer).includes(OTHER) && /\bbeagle\b/.test(err(peer)) && /\bletter\b/i.test(err(peer)), `Peer Item's beagle section, its letter's: names the author, the section and the letter; got ${err(peer)}`);
  const fw = await refused('fw-file', 409, 'firmware-node');
  assert(err(fw).includes(LIST) && !/\.json\b/.test(err(fw)) && /jsonDataType/.test(err(fw)) && /seed-firmware/.test(err(fw)), `firmware's number: names the installed-firmware list (story graph-operations-first-slice #110), the section and lifecycle seed-firmware; got ${err(fw)}`);
});

test('UB14 [AC3, Decision 2]: a node kept beside with the section in neither place is no-section, pointing to add-to-concept; a concept header kept beside is still made-elsewhere', async () => {
  const lop = await refused('lop-none', 409, 'no-section');
  assert(lop.input === 'concept' && /add-to-concept/.test(err(lop)) && /\bbeagle\b/.test(err(lop)), `names the input concept, the section and graph add-to-concept; got ${show(lop)}`);
  const hdr = await refused('hdr', 409, 'made-elsewhere');
  assert(/update-concept/.test(err(hdr)), `json-data-type's header, kept beside in pet, is still graph update-concept's (story graph-operations-first-slice #49); got ${err(hdr)}`);
});

test('UB15 [AC2, AC3]: the refusals changed nothing and recorded nothing: the graph is as it was, with no new change entry', async () => {
  const { a, before, after } = await refuseRun();
  for (const id of ['dutch-rename', 'partial-beside', 'partial-own', 'scr-rename', 'scr-rename-tol', 'peer-letter', 'fw-file']) assert(a.req(id).status >= 400, `${id} was refused`);
  assert(graphOf(after) === graphOf(before), 'every node, property and link is as it was');
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry was recorded; before ${entriesIn(before).length}, after ${entriesIn(after).length}`);
});

test('UB16 [AC3, Decision 7]: one of the instance\'s own nodes, without tolerate, answers as today: the same fields, tolerated empty, its letter now out of date', async () => {
  const d = await ok('own-plain');
  const { k, after } = await fixRun();
  const TODAY = ['outcome', 'node', 'changed', 'concepts', 'copies', 'skipped', 'letterOutOfDate', 'cacheOutOfDate', 'note', 'change'];
  assert(show(Object.keys(d).sort()) === show([...TODAY, 'tolerated'].sort()), `today's fields, and tolerated (Decision 7); got ${show(Object.keys(d).sort())}`);
  assert(Array.isArray(d.tolerated) && d.tolerated.length === 0, `tolerated is empty; got ${show(d.tolerated)}`);
  assert(d.node.own === true && d.letterOutOfDate === true, `lucky is the instance's own, lettered: own true, its letter out of date, as today; got ${show({ own: d.node.own, letterOutOfDate: d.letterOutOfDate })}`);
  assert(((C.json(after, k.lucky) || {}).beagle || {}).description === 'a lucky beagle, described again', 'its json tag holds the description, as today');
  const fc = changeOf(d, 'field-changed');
  assert(fc.length === 1 && fc[0].property === undefined, `its field-changed has no property: nothing is kept beside (Decision 9); got ${show(fc)}`);
});

test('UB17 [AC3, Decision 4]: the same call again changes nothing and records nothing, with tolerate or without; the same name given again is no rename', async () => {
  const { a, before, after } = await fixRun();
  for (const id of ['dutch-again', 'dutch-again-tol', 'dutch-same-name']) {
    const d = await ok(id);
    assert(d.outcome === 'unchanged' && d.change === null && Array.isArray(d.tolerated) && d.tolerated.length === 0, `${id}: unchanged, no entry, tolerated empty; got ${show({ outcome: d.outcome, change: d.change, tolerated: d.tolerated })}`);
  }
  const cli = JSON.parse(a.cmd('cli').stdout);
  const made = UPDATED.length + (cli.data && cli.data.outcome === 'updated' ? 1 : 0);
  assert(entriesIn(after).length - entriesIn(before).length === made, `one entry for each call that changed something, ${made}; got ${entriesIn(after).length - entriesIn(before).length}`);
});

// ── AC4: recorded, and lasting ──
test('UB18 [AC4, Decision 9]: the entry records each field as it was and is, kept beside in tapestryOwnSections, and each misfit tolerated', async () => {
  const { k } = await fixRun();
  const d = await ok('dutch-fix');
  const fc = changeOf(d, 'field-changed');
  assert(fc.length === 1 && show(fc[0]) === show({ change: 'field-changed', node: DUTCH, concept: k.beagle, field: 'description', was: null, now: DUTCH_DESC, property: OWN }),
    `one field-changed: Dutch, beagle, its description from none to the one given, property tapestryOwnSections (Decision 9); got ${show(fc)}`);
  const p = await ok('partial-beside-tol');
  const size = changeOf(p, 'field-changed');
  assert(size.length === 1 && size[0].field === 'size' && size[0].was === null && size[0].now === 3 && size[0].property === OWN && size[0].concept === k.gadget, `the size, from none to 3, kept beside; got ${show(size)}`);
  const mt = changeOf(p, 'misfit-tolerated');
  const t = p.tolerated[0];
  assert(mt.length === 1 && mt[0].node === k.peerLucky && mt[0].concept === k.gadget && mt[0].rule === RULE4 && show(mt[0].problems) === show(t.problems), `one misfit-tolerated: the node, gadget, the rule, the answer's problems (Decision 9); got ${show(mt)}`);
});

test('UB19 [AC4, Decision 9]: graph history finds a fix by the node and by the concept, a tolerated one with its misfit-tolerated change', async () => {
  const d = await ok('dutch-fix');
  const p = await ok('partial-beside-tol');
  const h = await hist();
  const ids = (id) => ((h.req(id).body.data || {}).entries || []).map((e) => e.id);
  assert(ids('h-dutch').includes(d.change.id) && ids('h-beagle').includes(d.change.id), `Dutch's fix is found by Dutch and by beagle; got ${show({ dutch: ids('h-dutch'), beagle: ids('h-beagle').length })}`);
  for (const id of ['h-gadget', 'h-peer-lucky']) {
    const e = ((h.req(id).body.data || {}).entries || []).find((x) => x.id === p.change.id);
    assert(e && (e.changes || []).some((c) => c.change === 'misfit-tolerated'), `${id}: finds peerLucky's tolerated fix, with its misfit-tolerated change; got ${show(e)}`);
  }
});

test('UB20 [AC4, Decision 3]: after the letter is imported again, and a newer version of it, the node is still in the concept and the owner\'s section holds the fix', async () => {
  IF.needDecl();
  const state = IF.emptyGraph();
  const dog = IF.ownConcept(state);
  const al = IF.KEYS.alice;
  const pip = IF.letter(al, { kind: 39999, at: 1700030000, tags: [['d', 'pip'], ['name', 'Pip'], ['json', JSON.stringify({ name: 'Pip' })]] });
  const pip2 = IF.letter(al, { kind: 39999, at: 1700030100, tags: [['d', 'pip'], ['name', 'Pip'], ['json', JSON.stringify({ name: 'Pip', colour: 'brown' })]] });
  const relays = { [IF.PEER_RELAY]: IF.relay([pip, pip2]) };
  const at = (rid, ids) => IF.imp(rid, 'admin', { relay: IF.PEER_RELAY, ids });
  const a = IF.runImport({ state, relays, label: 'update-node-beside-reimport', requests: [at('first', [pip.id])] });
  IF.data(a, 'first');
  const key = IF.nodesAt(a.state(), IF.addressOf(pip))[0].props.tapestryKey;
  const header = IF.nodesAt(a.state(), dog.addr.header)[0].props.tapestryKey;
  const b = IF.readWith(a.state(), [
    add('add', { node: key, concept: header }),
    upd('fix', { node: key, fields: { description: 'a pip, described by the owner' } }),
  ]);
  assert(b.req('add').status === 200, `the add of alice's Pip to dog: 200; got ${b.req('add').status} ${show(b.req('add').body).slice(0, 300)}`);
  const fix = b.req('fix');
  assert(fix.status === 200 && fix.body.data.outcome === 'updated', `the fix of Pip, kept beside alice's letter: updated (Decision 1); got ${fix.status} ${show(fix.body).slice(0, 400)}`);
  CG.writeState(a.file, b.state());
  const c = IF.runImport({ file: a.file, relays, requests: [at('again', [pip.id]), at('newer', [pip2.id])] });
  IF.data(c, 'again');
  IF.data(c, 'newer');
  const s = c.state();
  const n = s.nodes.find((x) => x.props.tapestryKey === key);
  assert(n && n.props.id === pip2.id, `the node holds the newer version; got ${show(n && n.props)}`);
  const own = n.props[OWN] ? JSON.parse(n.props[OWN]) : null;
  assert(own && own.dog && own.dog.description === 'a pip, described by the owner', `the owner's dog section still holds the fix; got ${show(own)}`);
  const sup = IF.nodesAt(s, dog.addr.superset)[0];
  assert(s.rels.filter((r) => r.type === 'HAS_ELEMENT' && r.from === sup.eid && r.to === n.eid).length === 1, 'Pip is still in dog');
});

test('UB21 [AC4, Decision 3]: the node\'s JSON as readers get it, the letter with the owner\'s sections over it, holds the fix: Dutch\'s description', async () => {
  await ok('dutch-fix');
  const { after } = await fixRun();
  const F = require(path.join(ROOT, 'src/operations/catalog/graph/_fields.js'));
  const own = F.ownSectionsOf(nodeByKey(after, DUTCH).props[OWN]).sections;
  const view = F.overlaySections(C.json(after, DUTCH), own);
  assert(view.name === 'Dutch' && view.beagle && view.beagle.description === DUTCH_DESC, `the view holds the letter's name and the owner's beagle section with its description; got ${show(view)}`);
  const word = fs.readFileSync(path.join(ROOT, 'src/lib/derivers/word.js'), 'utf8');
  assert(/ownSectionsOf\(node\.tapestryOwnSections\)/.test(word) && /overlaySections\(/.test(word), 'the derive step reads the node the same way, laying tapestryOwnSections over its JSON (memberships-shared derives it)');
});

// ── AC5: written down, and reaching agents ──
test('UB22 [AC5, Decision 4]: the command takes --tolerate true with no sign-in, answers as the route does, and its entry is the command\'s; nothing is signed', async () => {
  const { a, k } = await fixRun();
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && body.data.outcome === 'updated' && body.data.node.tapestryKey === k.peerTwoOwn && body.data.node.own === false, `updated, peerTwoOwn, another author's; got ${show(body).slice(0, 400)}`);
  assert(show(body.data.change.by) === show({ role: 'local', pubkey: null }), `its entry names the command; got ${show(body.data.change.by)}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('UB23 [AC5, Decisions 4 and 10]: it is listed with tolerate; its summary, description and /docs say what it changes for a node kept beside, what stays the author\'s, and tolerate', async () => {
  const { a } = await fixRun();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'update-node');
  assert(e, 'graph update-node is listed');
  const t = (e.inputs || {}).tolerate;
  assert(t && !t.required && t.schema && t.schema.type === 'boolean' && t.schema.default === false, `tolerate is listed: a boolean, false by default, not required; got ${show(e.inputs)}`);
  assert(show(e.repeatKey) === show(['node', 'concept', 'name', 'description', 'fields']), `repeatKey is unchanged (Decision 4); got ${show(e.repeatKey)}`);
  const status = Object.fromEntries((e.refusals || []).map((x) => [x.code, x.status]));
  for (const [code, st] of [['not-own-node', 409], ['person-node', 409], ['placeholder-node', 409], ['firmware-node', 409], ['no-section', 409], ['invalid-fields', 400], ['value-not-allowed', 400], ['no-schema', 409]]) {
    assert(status[code] === st, `its refusals include ${code} (${st}); got ${show(status)}`);
  }
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  assert(/\bbeside\b/.test(decl.summary), `the summary says it changes the owner's section kept beside any other node (Decision 10); got ${show(decl.summary)}`);
  const text = [].concat(decl.description).join(' ');
  for (const part of ['tapestryOwnSections', 'tolerate', 'invalid-fields', 'value-not-allowed', 'no-schema', 'tolerated', 'graph history', RULE4, RULE10, 'not-own-node', 'person-node', 'placeholder-node', 'firmware-node']) {
    assert(text.includes(part), `the description, which /docs and the listing are made from, mentions ${part} (Decision 10); got ${show(text.slice(0, 900))}`);
  }
  const refusalText = (e.refusals || []).filter((x) => ['not-own-node', 'person-node', 'placeholder-node', 'firmware-node'].includes(x.code)).map((x) => x.when).join(' ');
  assert(/\bname\b/i.test(refusalText) && /\bbeside\b|\bsection\b/i.test(refusalText) && !/which no operation changes/.test(refusalText), `the four kinds' declared words are update-node's own: a name, or a section the letter or file holds, not "which no operation changes" (Decision 10); got ${show(refusalText).slice(0, 600)}`);
  const published = [text, show(decl.inputs), show(decl.result)].join(' ');
  const ruleTen = published.match(/.{0,80}\brule 10\b.{0,40}/);
  assert(!ruleTen, `nothing published says "rule 10", which in BIBLE §10's numbering keeps concept slugs unique (ADR dlist-watchlist/0001 Amendment 1, item 2); got ${show(ruleTen && ruleTen[0])}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const op = (withOperationDocs({}).paths[${JSON.stringify(ROUTE)}] || {}).post || null;
    process.stdout.write('RESULT:' + JSON.stringify(op));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('update-node-beside-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && /tolerate/.test(line) && /tapestryOwnSections/.test(line), `/docs's POST ${ROUTE} describes tolerate and the sections kept beside; got ${String(line).slice(0, 300)} ${(child.stderr || '').slice(-300)}`);
});

test('UB24 [AC1, AC4, Decisions 7–9]: every answer validates against the declared result; tolerated items, add-to-concept\'s too, are one shape naming their concept', async () => {
  const { a } = await fixRun();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  assert(Array.isArray(schema.required) && schema.required.includes('tolerated'), `the declared result requires tolerated (Decision 7); got ${show(schema.required)}`);
  const item = (((schema.properties || {}).tolerated || {}).items || {});
  assert(show([...(item.required || [])].sort()) === show(['code', 'concept', 'message', 'problems', 'rule']), `a tolerated item is { rule, code, concept, message, problems } (Decision 8); got ${show(item)}`);
  delete require.cache[require.resolve(SCHEMAS)];
  const Sch = require(SCHEMAS);
  delete require.cache[require.resolve(ADD_DECL)];
  const addItem = (((require(ADD_DECL).result.schema.properties || {}).tolerated || {}).items || {});
  assert(Sch.TOLERATED_ITEM && show(item) === show(Sch.TOLERATED_ITEM) && show(addItem) === show(Sch.TOLERATED_ITEM), `update-node's and add-to-concept's items are _schemas.js's TOLERATED_ITEM (Decision 8); got ${show({ shared: Sch.TOLERATED_ITEM, add: addItem })}`);
  const change = ((((schema.properties || {}).change || {}).properties || {}).changes || {}).items || {};
  assert(/tapestryOwnSections/.test(String(((change.properties || {}).property || {}).description)), `the published change's property says it can be tapestryOwnSections, for a section kept beside (Decision 9); got ${show((change.properties || {}).property)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const e = (await enumRun()).a;
  const answers = [...UPDATED, 'dutch-again', 'dutch-again-tol', 'dutch-same-name'].map((i) => [i, a.req(i)]);
  for (const [id, x] of [...answers, ['g-tol', e.req('g-tol')], ['cli', { status: 200, body: JSON.parse(a.cmd('cli').stdout) }]]) {
    assert(x.status === 200, `${id} answered 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(valid(x.body.data), `${id}'s answer validates against the declared result; got ${show(valid.errors)}`);
  }
  const { a: s, k } = await setup();
  const t = (s.req('add-dutch').body.data.tolerated || [])[0];
  assert(t && t.concept === k.beagle, `add-to-concept's tolerated items name their concept too: Dutch's names beagle (Decision 8); got ${show(t)}`);
});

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

test('UB25 [AC5, Decision 11]: the written rules say update-node saves a misfit when tolerated; BIBLE §10\'s Intentional Violations and the catalog\'s update-node row say so too', () => {
  for (const [from, code] of [['## 7. `element-fits-schema`', 'invalid-fields'], ['## 10. `enumerated-value-allowed`', 'value-not-allowed']]) {
    const s = sectionOf('docs/GRAPH_RULES.md', from);
    const said = s.split(/(?<=[.;])\s+/).filter((x) => /update-node/.test(x) && /\btolerate\b/.test(x));
    assert(said.length > 0 && s.includes(code), `the rulebook's ${from.slice(3)} says update-node with tolerate saves a misfit (${code}) (Decision 11); it doesn't yet`);
    assert(/dlist-watchlist\/0002/.test(s), `the rulebook's ${from.slice(3)} gives ADR dlist-watchlist/0002 among its sources (Decision 11); it doesn't yet`);
  }
  const bible = sectionOf('BIBLE.md', '### Intentional Violations');
  const bullet = bible.split('\n').find((l) => /Tolerated misfits/.test(l)) || '';
  assert(/update-node/.test(bullet) && /\btolerate\b/.test(bullet), `BIBLE §10's Tolerated misfits bullet names graph update-node --tolerate (Decision 11); got ${show(bullet)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `update-node` |')) || '';
  assert(/\btolerate\b/.test(row) && /\bbeside\b/.test(row) && /`not-own-node`/.test(row) && /dlist-watchlist\/0002/.test(row), `the catalog's update-node row gives tolerate, the sections kept beside, not-own-node and this ADR (Decision 11); got ${show(row.slice(0, 500))}`);
});

test('UB26 [AC5, Decision 12]: the ledger row this story closes is closed', () => {
  const text = fs.readFileSync(path.join(ROOT, LEDGER), 'utf8');
  assert(/^\*\*Status:\*\* DONE\b/m.test(text), `${LEDGER} is DONE; got ${show((text.match(/^\*\*Status:\*\*.*$/m) || [''])[0])}`);
  assert(/dlist-watchlist/.test((text.match(/^\*\*Done:\*\*.*$/m) || [''])[0]), `its Done line names story dlist-watchlist #2; got ${show((text.match(/^\*\*Done:\*\*.*$/m) || [''])[0])}`);
});

test('UB27 [Decision 8]: the tolerate pieces are add-to-concept\'s and update-node\'s both, from _schemas.js, so the two can\'t drift', () => {
  delete require.cache[require.resolve(SCHEMAS)];
  const Sch = require(SCHEMAS);
  assert(show(Sch.TOLERABLE) === show(['invalid-fields', 'value-not-allowed']) && Object.isFrozen(Sch.TOLERABLE), `_schemas.js exports TOLERABLE, frozen; got ${show(Sch.TOLERABLE)}`);
  assert(typeof Sch.toleratedOf === 'function' && typeof Sch.tolerateFindings === 'function', `and toleratedOf and tolerateFindings; got ${show(Object.keys(Sch))}`);
  const t = Sch.toleratedOf({ rule: RULE10, concept: 'c', code: 'value-not-allowed', field: 'bot.project', message: 'bot.project holds a value its link doesn\'t allow. Nothing changed.' });
  assert(t.rule === RULE10 && t.code === 'value-not-allowed' && t.concept === 'c' && !NOTHING_CHANGED.test(t.message) && Array.isArray(t.problems) && t.problems.length === 1 && t.problems[0].path === 'bot.project',
    `toleratedOf keeps story 1's words and adds the finding's concept; got ${show(t)}`);
  const src = fs.readFileSync(ADD_DECL, 'utf8');
  assert(!/const TOLERABLE\s*=/.test(src) && !/const toleratedOf\s*=/.test(src), 'add-to-concept no longer defines TOLERABLE or toleratedOf itself');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
