'use strict';
/**
 * graph remove-from-concept names the sections it takes, and so does its dry run — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.md (AC4: CH428 before the take-out)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md (Decision 2)
 *   Plan:  engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md (RS1 to RS6)
 *
 * Stack-free: the real catalog over test/helpers/membershipGraph.js's seed for test/helpers/graphFake.js, as
 * test/operations/graph/remove-from-concept-dry-run.test.js runs it, with its set innerShow added (a set under show
 * beagles that holds setItem too). PAIRS dry-runs each kind of take-out and then makes it, as that suite's PAIRS does;
 * NOTHING asks for a take-out the concept doesn't reach, and the same take-out twice, with dryRun and without.
 *
 * The oracle for a take-out's `sections` is its own change entry: each `section-removed` item, { concept, field, was },
 * is the section the take-out took, whole (ADR graph-operations-first-slice/0022, test/operations/graph/
 * remove-from-concept.test.js RM2). Decision 2 builds `sections` from the same list, so each item is
 * { concept, key: field, fields: Object.keys(was) }, in the entry's order. RS1 and RS4 also read the section straight
 * from the seed, so the oracle can't drift with the code.
 *
 *   RS1  a take-out that leaves pet answers sections: one item, { concept: pet, key: 'pet', fields }, the fields the
 *        node's pet section held, in its order; an item has exactly those three keys
 *   RS2  every take-out of PAIRS answers sections as its change entry's section-removed items say; one that leaves no
 *        concept answers []; each dry run answers the same sections as its take-out
 *   RS3  already-removed answers sections [], with dryRun and without
 *   RS4  another author's node, kept beside: sections names the owner's section kept beside, with its fields
 *   RS5  the declaration: the result schema lists sections, an array of { concept, key, fields }, among its required
 *        properties; the result's description names the sections
 *   RS6  the catalog's §2 row and the CLI skill's line on remove-from-concept name the sections and their field names
 *
 * EXPECTED at Test Design: RS1 to RS4 fail at the missing `sections` in every answer; RS5 at the schema and the
 * description; RS6 at the catalog row and the skill line, which don't name the sections yet.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const M = require('../../helpers/membershipGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph remove-from-concept, the sections it takes');

const ROUTE = '/api/tapestry/graph/remove-from-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/remove-from-concept.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR concept-sets-workspace/0004';
const HAS_ELEMENT = 'HAS_ELEMENT';
const NL = String.fromCharCode(10);

const post = (id, caller, body) => ({ id, method: 'POST', url: ROUTE, caller, body });
const rm = (id, node, concept, extra = {}) => post(id, 'owner', { node, concept, ...extra });
const dry = (id, node, concept, extra = {}) => rm(id, node, concept, { ...extra, dryRun: true });

/** One harness run over a state file; { r, a }. */
function runOn(file, requests) {
  const dir = path.dirname(file);
  const r = S.runHarness({ firmwareList: M.firmwareListOf(S.readState(file)), scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir });
  return { r, a: S.answered(r) };
}

/** innerShow: a set under show beagles that holds setItem too (keys.innerShow names it), as the dry run's suite adds. */
function withInnerShow(s, keys) {
  const nodeOf = (key) => s.nodes.find((n) => n.props.tapestryKey === key);
  const inner = {
    eid: s.nextEid++,
    labels: ['ListItem', 'Set', 'TapestryNode'],
    props: { uuid: `39999:${M.TA}:inner-show-beagles`, kind: 39999, pubkey: M.TA, name: 'inner show beagles', tapestryValue: 'inner show beagles', created_at: 1763000000, tapestryKey: crypto.randomUUID() },
  };
  s.nodes.push(inner);
  s.rels.push({ eid: s.nextEid++, type: 'IS_A_SUPERSET_OF', from: nodeOf(keys.showBeagles).eid, to: inner.eid, props: {} });
  s.rels.push({ eid: s.nextEid++, type: HAS_ELEMENT, from: inner.eid, to: nodeOf(keys.setItem).eid, props: {} });
  keys.innerShow = inner.props.tapestryKey;
}

/** A fresh seed, innerShow added, in a directory of its own; { file, dir, k }. */
async function fresh({ store = false } = {}) {
  const seed = await M.seedMemberships();
  withInnerShow(seed.state, seed.keys);
  const file = seed.file(tmp('remove-from-concept-sections-'));
  const dir = path.dirname(file);
  if (store) seed.storeEntries(dir);
  return { file, dir, k: seed.keys };
}

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const changeOf = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);
/** Decision 2's sections, worked out from a take-out's own change entry. */
const fromEntry = (d) => changeOf(d, 'section-removed').map((c) => ({ concept: c.concept, key: c.field, fields: isObject(c.was) ? Object.keys(c.was) : [] }));
const sectionsOf = (d) => (d && Object.prototype.hasOwnProperty.call(d, 'sections') ? d.sections : '(no sections field)');

// ── PAIRS: each take-out dry-run first, then made (the dry run's suite's CASES) ──
const CASES = [
  // [id, node key, concept key, extra]: a set and a set below; two concepts; a shared set; a peer kept beside; a pair;
  // marks; a JSON in the store; firmware's own element kept beside.
  ['set-inner', 'setItem', 'beagle', { set: 'showBeagles' }],
  ['two-home', 'twoHome', 'pet', {}],
  ['shared-set', 'walkerBella', 'dog', { set: 'walkers' }],
  ['peer', 'peerItem', 'pet', {}],
  ['pair', 'pair', 'beagle', {}],
  ['marks', 'gadgetPet', 'gadget', {}],
  ['stored', 'storedPair', 'pet', {}],
  ['firmware-own', 'fwNumber', 'pet', {}],
];
let PAIRS = null;
function pairs() {
  if (PAIRS) return PAIRS;
  PAIRS = (async () => {
    const { file, k } = await fresh({ store: true });
    const before = S.readState(file);
    const requests = [];
    for (const [id, node, concept, extra] of CASES) {
      const x = Object.fromEntries(Object.entries(extra).map(([name, key]) => [name, k[key]]));
      requests.push(dry(`${id}-dry`, k[node], k[concept], x), rm(`${id}-real`, k[node], k[concept], x));
    }
    const { a } = runOn(file, requests);
    return { a, k, file, before };
  })();
  return PAIRS;
}
async function answer(id, outcome) {
  const x = (await pairs()).a.req(id);
  assert(x.status === 200, `${id}: answers 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body.data;
  assert(d.outcome === outcome, `${id}: outcome ${outcome}; got ${show(d.outcome)}`);
  return d;
}

// ── NOTHING: take-outs that take nothing ──
let NOTHING = null;
function nothing() {
  if (NOTHING) return NOTHING;
  NOTHING = (async () => {
    const { file, k } = await fresh();
    const { a } = runOn(file, [
      rm('first', k.adminPair, k.pet),
      rm('again', k.adminPair, k.pet),
      dry('again-dry', k.adminPair, k.pet),
      rm('never', k.twoHome, k.gadget),
      dry('never-dry', k.twoHome, k.gadget),
    ]);
    return { a, k };
  })();
  return NOTHING;
}

test('RS1 [AC4; ADR Decision 2]: a take-out that leaves pet answers sections: one item, { concept: pet, key: "pet", fields }, the fields of the node\'s pet section in their order', async () => {
  const d = await answer('two-home-real', 'removed');
  const { k, before } = await pairs();
  const was = C.json(before, k.twoHome).pet;
  assert(isObject(was), '(the seed: twoHome\'s JSON holds a pet section)');
  const want = [{ concept: k.pet, key: 'pet', fields: Object.keys(was) }];
  assert(show(sectionsOf(d)) === show(want), `RS1: twoHome out of pet answers sections ${show(want)} (${ADR} Decision 2: { concept, key, fields }, the section's field names in its order); got ${show(sectionsOf(d))}`);
  const item = Array.isArray(d.sections) ? d.sections[0] : null;
  assert(item && show(Object.keys(item).sort()) === show(['concept', 'fields', 'key']), `RS1: an item has exactly concept, key and fields; got ${show(item)}`);
  const dryD = await answer('two-home-dry', 'would-remove');
  assert(show(sectionsOf(dryD)) === show(want), `RS1: its dry run answers the same sections before anything is taken (${ADR} Decision 2); got ${show(sectionsOf(dryD))}`);
});

test('RS2 [AC4; ADR Decision 2]: every take-out answers sections as its change entry\'s section-removed items say; one that leaves no concept answers []; each dry run answers its take-out\'s sections', async () => {
  const wrong = [];
  for (const [id] of CASES) {
    const real = await answer(`${id}-real`, 'removed');
    const dryD = await answer(`${id}-dry`, 'would-remove');
    const want = fromEntry(real);
    if (!Array.isArray(real.sections)) { wrong.push(`${id}: the take-out answers no sections list; got ${show(sectionsOf(real))}`); continue; }
    if (show(real.sections) !== show(want)) wrong.push(`${id}: the take-out's sections are its entry's section-removed items, ${show(want)}; got ${show(real.sections)}`);
    if (!real.left.length && real.sections.length) wrong.push(`${id}: it leaves no concept, so it takes no section: []; got ${show(real.sections)}`);
    if (show(sectionsOf(dryD)) !== show(real.sections)) wrong.push(`${id}: the dry run answers the take-out's sections, ${show(real.sections)}; got ${show(sectionsOf(dryD))}`);
  }
  const inner = await answer('set-inner-real', 'removed');
  if (show(sectionsOf(inner)) !== show([])) wrong.push(`set-inner: a take-out from a set that keeps the node in beagle answers sections []; got ${show(sectionsOf(inner))}`);
  const marks = await answer('marks-real', 'removed');
  if (!Array.isArray(marks.sections) || !marks.sections.some((s) => s.key === 'gadget' && s.fields.includes('size'))) wrong.push(`marks: gadgetPet's gadget section, with size (its JSON field) among its fields; got ${show(sectionsOf(marks))}`);
  assert(!wrong.length, `RS2 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('RS3 [ADR Decision 2]: already-removed answers sections [], with dryRun and without', async () => {
  const { a } = await nothing();
  const first = a.req('first');
  assert(first.status === 200 && first.body.data.outcome === 'removed', `(the run: the first take-out of adminPair from pet is made; got ${first.status} ${show(first.body).slice(0, 300)})`);
  const wrong = [];
  for (const id of ['again', 'again-dry', 'never', 'never-dry']) {
    const x = a.req(id);
    if (x.status !== 200 || x.body.data.outcome !== 'already-removed') { wrong.push(`${id}: (the run: answers already-removed; got ${x.status} ${show(x.body).slice(0, 200)})`); continue; }
    if (show(sectionsOf(x.body.data)) !== show([])) wrong.push(`${id}: sections []; got ${show(sectionsOf(x.body.data))}`);
  }
  assert(!wrong.length, `RS3 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('RS4 [ADR Decision 2]: another author\'s node, kept beside, names the owner\'s section kept beside, with its fields', async () => {
  const d = await answer('peer-real', 'removed');
  const { k, before } = await pairs();
  const node = C.node(before, k.peerItem);
  const own = JSON.parse(node.props.tapestryOwnSections);
  assert(isObject(own.pet), '(the seed: peerItem keeps the owner\'s pet section beside, in tapestryOwnSections)');
  const want = [{ concept: k.pet, key: 'pet', fields: Object.keys(own.pet) }];
  assert(show(sectionsOf(d)) === show(want), `RS4: peerItem out of pet names the section kept beside, ${show(want)}; got ${show(sectionsOf(d))}`);
});

test('RS5 [ADR Decision 2]: the declaration lists sections, an array of { concept, key, fields }, among the result\'s required properties, and its description names them', () => {
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  const schema = decl.result && decl.result.schema;
  const p = schema && schema.properties && schema.properties.sections;
  const wrong = [];
  if (!p) wrong.push('result.schema.properties has no sections');
  else {
    if (p.type !== 'array') wrong.push(`sections is an array; got type ${show(p.type)}`);
    const item = p.items || {};
    if (item.type !== 'object') wrong.push(`each item is an object; got ${show(item.type)}`);
    for (const f of ['concept', 'key', 'fields']) if (!item.properties || !item.properties[f]) wrong.push(`an item declares ${f}`);
    if (show((item.required || []).slice().sort()) !== show(['concept', 'fields', 'key'])) wrong.push(`an item requires concept, key and fields; got ${show(item.required)}`);
    if (item.properties && item.properties.fields && item.properties.fields.type !== 'array') wrong.push('fields is an array');
    if (typeof p.description !== 'string' || !/section/i.test(p.description)) wrong.push('sections has a description that speaks of sections');
  }
  if (!schema || !Array.isArray(schema.required) || !schema.required.includes('sections')) wrong.push(`result.schema.required includes sections; got ${show(schema && schema.required)}`);
  const desc = decl.result && decl.result.description;
  if (typeof desc !== 'string' || !desc.includes('(`sections`)') || !/field names/i.test(desc)) wrong.push(`the result's description names "the sections taken out, or that would be, by concept, with their field names (\`sections\`)"; got ${show(desc)}`);
  assert(!wrong.length, `RS5 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('RS6 [ADR Decision 2]: the catalog\'s §2 row and the CLI skill\'s line on remove-from-concept name the sections and their field names', () => {
  const row = fs.readFileSync(CATALOG, 'utf8').split(NL).find((l) => l.startsWith('| `remove-from-concept` |'));
  const line = fs.readFileSync(SKILL, 'utf8').split(NL).find((l) => l.includes('A node out of one concept or set, the node kept'));
  const wrong = [];
  if (!row) wrong.push('the catalog has a §2 row for remove-from-concept');
  else if (!row.includes('`sections`')) wrong.push('the catalog\'s row names `sections` among what it answers');
  if (!line) wrong.push('SKILL.md has its line "A node out of one concept or set, the node kept"');
  else if (!/section/i.test(line) || !/field names/i.test(line)) wrong.push(`SKILL.md's line says both answers name the sections that go, or would, with their field names; got ${show(line)}`);
  assert(!wrong.length, `RS6 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
