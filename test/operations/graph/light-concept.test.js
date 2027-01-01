'use strict';
/**
 * A light concept: made with three core nodes, read as whole, and filled out by its first property or schema write. Its
 * own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/141-a-light-concept.md (AC1–AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0141-a-light-concept.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/141-a-light-concept.test-plan.md
 *
 * Stack-free, over test/helpers/wordPropertyFixtures.js, as batch-create-concept.test.js is.
 *
 *   LC1 [AC1] create-concept with light makes three nodes, wired and elements as a full concept's are, and stores their JSON
 *   LC2 [AC2] describe-concept, list-core-nodes, check-concept and check-json-schemas take it as whole
 *   LC3 [AC3] an element, a link, a rename and a repeat work, and leave it light; a repeat of a full one stays full
 *   LC4 [AC4] each of the three writes fills it out: the graph is the one a full concept and the same write give
 *   LC5 [AC4] the fill's change entry and the Tapestry LMDB
 *   LC6 [AC4] a refused write leaves it light, with nothing made
 *   LC7 [AC4] an address held by another node refuses the fill
 *   LC8 [AC5] a concept with some of the five is broken, as before
 *   LC9 [AC4] a renamed light concept fills out under its new name
 *   LC10 [AC6] a batch makes light ones, and its answer says so
 *   LC11 [AC2] the audit routes' row
 *   LC12 [AC3] a relationship from a light header, and one to it
 *   LC13 [AC3] an element with fields, one that fits and one that doesn't, as in a full concept
 *   LC14 [AC3] add-to-concept, a set under it with an element, and unlink-set
 *   LC15 (ADR 0141 Amendment 1) a file's concept, whose three nodes are whole too, is described with nothing missing
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');
const FW = require('../../helpers/seedFirmwareFixtures');

const { ROOT, assert, show } = S;
const { post, get } = W;
const { test, run } = S.makeSuite('operations: a light concept (story graph-operations-first-slice #141)');
const LIGHT = require(path.join(ROOT, 'src/operations/catalog/graph/_light.js'));
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };

const THREE = ['conceptHeader', 'superset', 'jsonSchema'];
const FIVE = ['primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
const NAME = { name: 'rainy day', description: 'A day it rains.' };
const SCHEMA = { type: 'object', properties: { rainyDay: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, inches: { type: 'number' } } } } };
const WRITES = {
  'add-property': (concept) => ({ concept, name: 'inches', type: 'number' }),
  'set-schema': (concept) => ({ concept, schema: SCHEMA }),
  'align-properties': (concept) => ({ concept }),
};
const text = (state) => W.graphOf(state, { stamps: false });

/** The graph with keys and times left out: each node by its address, with its labels, name and JSON; each link by its ends. */
function shape(state) {
  const nodes = state.nodes.filter((n) => n.props.tapestryKey && n.props.uuid && !n.labels.includes('GraphChange') && !n.labels.includes('NostrEventTag'));
  const at = new Map(nodes.map((n) => [n.eid, n.props.uuid]));
  return {
    nodes: nodes.map((n) => show([n.props.uuid, [...n.labels].sort(), n.props.name, W.canon(W.jsonOf(state, n.props.tapestryKey))])).sort(),
    rels: state.rels.filter((r) => at.has(r.from) && at.has(r.to)).map((r) => show([at.get(r.from), r.type, at.get(r.to)])).sort(),
  };
}
function sameShape(id, a, b) {
  for (const part of ['nodes', 'rels']) {
    const extra = a[part].filter((x) => !b[part].includes(x));
    const missing = b[part].filter((x) => !a[part].includes(x));
    assert(!extra.length && !missing.length && a[part].length === b[part].length, `${id}: the same ${part}; only the first has ${show(extra).slice(0, 500)}, only the second ${show(missing).slice(0, 500)}`);
  }
}

const made = once(async () => {
  const where = W.start({ label: 'light-' });
  const r = W.run(where, [post('c', 'create-concept', { ...NAME, light: true })]);
  const d = r.data('c');
  return { where, r, d, key: d.concept.conceptHeader, state: r.state(), store: r.store() };
});
const full = once(async () => {
  const where = W.start({ label: 'light-full-' });
  const r = W.run(where, [post('c', 'create-concept', NAME)]);
  return { where, d: r.data('c'), key: r.data('c').concept.conceptHeader, state: r.state() };
});
const copyOf = (x, label) => W.start({ from: x.where, label });

test('LC1 [AC1]: light makes the header, superset and JSON schema node alone, as a full concept has them', async () => {
  const { d, state, store } = await made();
  const other = await full();
  assert(d.outcome === 'created' && d.concept.light === true && !d.properties.length, `LC1: created, light, no properties; got ${show(d)}`);
  assert(THREE.every((r) => typeof d.concept.nodes[r] === 'string') && FIVE.every((r) => d.concept.nodes[r] === null), `LC1: three nodes, five null; got ${show(d.concept.nodes)}`);
  assert(other.d.concept.light === false, 'LC1: a concept made without it says light false');
  assert(d.change.changes.length === 1 && d.change.changes[0].change === 'concept-created' && d.change.changes[0].count === 3, `LC1: one change, of three nodes; got ${show(d.change.changes)}`);
  const [a, b] = [shape(state), shape(other.state)];
  for (const part of ['nodes', 'rels']) assert(a[part].every((x) => b[part].includes(x)), `LC1: each of its ${part} is one a full concept has; not ${show(a[part].filter((x) => !b[part].includes(x))).slice(0, 400)}`);
  assert(b.nodes.length - a.nodes.length === 8, `LC1: and eight nodes fewer; got ${b.nodes.length - a.nodes.length}`);
  assert(d.cacheOutOfDate === false && THREE.every((r) => store[d.concept.nodes[r]]), 'LC1: each of the three has its JSON in the Tapestry LMDB');
});

test('LC2 [AC2]: the reads take it as whole', async () => {
  const m = await made();
  const r = W.run(copyOf(m, 'light-reads-'), [
    get('d', 'describe-concept', { concept: m.key }), get('l', 'list-core-nodes', { concept: m.key }), get('c', 'check-concept', { concept: m.key }),
    get('j', 'check-json-schemas', { limit: 200 }),
  ]);
  const d = r.data('d');
  assert(d.light === true && !d.problems.length && show(d.properties) === '[]' && d.treeInLine === null, `LC2: described as light, with no problem; got ${show([d.light, d.problems, d.properties])}`);
  const l = r.data('l');
  assert(l.light === true && show(l.missing) === show(FIVE) && l.total === 3, `LC2: its core nodes; got ${show([l.light, l.missing, l.total])}`);
  const c = r.data('c');
  assert(c.answer.outcome === 'passes' && c.coreNodes.expected === 3, `LC2: check-concept passes; got ${show([c.answer, c.coreNodes])}`);
  const j = r.data('j').concepts.find((x) => x.tapestryKey === m.key);
  assert(j.schemas.length === 1 && j.schemas[0].propertyTree.outcome === 'passes' && j.schemas[0].propertyTreeMatch.outcome === 'passes', `LC2: check-json-schemas passes it; got ${show(j)}`);
});

test('LC3 [AC3]: what needs no property works, and leaves it light', async () => {
  const m = await made();
  const w = copyOf(m, 'light-uses-');
  const parent = W.run(w, [post('p', 'create-concept', { name: 'day' })]).data('p').concept.conceptHeader;
  const r = W.run(w, [
    post('e', 'create-element', { concept: m.key, name: 'Tuesday' }),
    post('l', 'link-set', { set: m.key, parent }),
    post('u', 'update-concept', { concept: m.key, description: 'A wet one.' }),
    post('again', 'create-concept', { name: 'rainy day' }),
    post('other', 'create-concept', { name: 'day', light: true }),
    get('d', 'describe-concept', { concept: m.key }),
  ]);
  for (const id of ['e', 'l', 'u']) r.data(id);
  const again = r.data('again');
  assert(again.outcome === 'already-exists' && again.concept.light === true && again.change === null, `LC3: a repeat without light leaves it; got ${show(again)}`);
  const other = r.data('other');
  assert(other.outcome === 'already-exists' && other.concept.light === false && other.change === null, `LC3: nor does light change a full one; got ${show(other)}`);
  assert(r.data('d').light === true && !r.data('d').problems.length && r.data('d').elements.kept === 1, `LC3: still light, with its element; got ${show(r.data('d').problems)}`);
});

for (const [op, inputs] of Object.entries(WRITES)) {
  test(`LC4 [AC4]: ${op} fills it out, and the graph is the one a full concept gives`, async () => {
    const m = await made();
    const f = await full();
    const r = W.run(copyOf(m, `light-${op}-`), [post('w', op, inputs(m.key)), get('d', 'describe-concept', { concept: m.key }), get('c', 'check-concept', { concept: m.key }), post('again', op, inputs(m.key))]);
    const x = r.data('w');
    assert(x.filledOut === true && x.change, `LC4 ${op}: filled out, and recorded; got ${show([x.filledOut, x.change])}`);
    const d = r.data('d');
    assert(d.light === false && !d.problems.length && d.treeInLine === true, `LC4 ${op}: an ordinary concept; got ${show([d.light, d.problems, d.treeInLine])}`);
    assert(r.data('c').answer.outcome === 'passes', `LC4 ${op}: check-concept passes; got ${show(r.data('c').answer)}`);
    assert(r.data('again').filledOut === false && r.data('again').change === null, `LC4 ${op}: a repeat changes nothing; got ${show(r.data('again').change)}`);
    const g = W.run(copyOf(f, `light-full-${op}-`), [post('w', op, inputs(f.key))]);
    assert(g.data('w').filledOut === false, `LC4 ${op}: a full concept isn't filled out`);
    sameShape(`LC4 ${op}`, shape(r.state()), shape(g.state()));
  });
}

test('LC5 [AC4]: the entry names what the fill made, and the Tapestry LMDB holds it all', async () => {
  const m = await made();
  const r = W.run(copyOf(m, 'light-entry-'), [post('w', 'add-property', WRITES['add-property'](m.key)), get('d', 'describe-concept', { concept: m.key })]);
  const x = r.data('w');
  const [first, ...rest] = x.change.changes;
  const nodes = r.data('d').concept.nodes;
  assert(first.change === 'concept-filled-out' && first.concept === m.key && show([...first.nodes].sort()) === show(FIVE.map((k) => nodes[k]).sort()), `LC5: the five nodes; got ${show(first)}`);
  assert(show(rest.filter((c) => c.change === 'property-added').map((c) => c.field)) === show(['name', 'slug', 'description', 'inches']), `LC5: then the properties; got ${show(rest.map((c) => [c.change, c.field]))}`);
  assert(x.cacheOutOfDate === false && !x.cacheNotRebuilt.length, `LC5: nothing behind; got ${show(x.cacheNotRebuilt)}`);
  const store = r.store();
  const state = r.state();
  const props = r.data('d').properties.map((p) => p.property);
  for (const k of [...Object.values(nodes), ...props]) assert(store[k], `LC5: ${W.nameOf(state, k)} has an entry`);
  const listed = store[nodes.properties].data.graphContext.elements.direct.map((e) => e.tapestryKey).sort();
  assert(show(listed) === show([nodes.primaryProperty, ...props].sort()), `LC5: the Properties Set's entry lists each property; got ${listed.length}`);
});

test('LC6 [AC4]: a refused write leaves it light', async () => {
  const m = await made();
  const w = copyOf(m, 'light-refused-');
  const was = text(W.stateOf(w));
  const r = W.run(w, [post('w', 'add-property', { ...WRITES['add-property'](m.key), parent: '00000000-0000-4000-8000-0000000000ab' })]);
  assert(r.req('w').status === 409 && r.req('w').body.code === 'bad-parent', `LC6: the write's own refusal; got ${show(r.req('w').body)}`);
  assert(text(r.state()) === was && !r.puts.length, 'LC6: the graph and the Tapestry LMDB are as they were');
});

test('LC7 [AC4]: another node at an address the fill needs refuses it', async () => {
  const m = await made();
  const address = `39999:${W.TA}:rainy-day-concept-graph`;
  const w = W.start({ from: m.where, label: 'light-held-', edit: (state) => { state.nodes.push({ eid: 'held:1', labels: ['TapestryNode', 'ListItem'], props: { uuid: address, tapestryKey: '00000000-0000-4000-8000-0000000000cd', name: 'held' } }); } });
  const r = W.run(w, [post('w', 'align-properties', { concept: m.key })]);
  const x = r.req('w');
  assert(x.status === 409 && x.body.code === 'no-free-address' && x.body.error.includes(address), `LC7: got ${x.status} ${show(x.body)}`);
  assert(x.body.node && x.body.node.tapestryKey === '00000000-0000-4000-8000-0000000000cd' && x.body.error.includes('delete-node'), `LC7: naming the node there and what to do; got ${show(x.body)}`);
});

test('LC8 [AC5]: a concept with some of the five is broken, as before', async () => {
  const f = await full();
  const w = W.start({ from: f.where, label: 'light-broken-', edit: (state) => {
    const t = FW.withoutNodes(state, ['primaryProperty', 'properties'].map((k) => W.nodeByKey(state, f.d.concept.nodes[k]).props.uuid));
    state.nodes = t.nodes; state.rels = t.rels;
  } });
  const r = W.run(w, [get('d', 'describe-concept', { concept: f.key }), get('c', 'check-concept', { concept: f.key }), post('w', 'add-property', WRITES['add-property'](f.key))]);
  assert(r.data('d').light === false && r.data('d').problems.some((p) => p.code === 'missing-core-node'), `LC8: reported; got ${show(r.data('d').problems)}`);
  assert(r.data('c').answer.outcome === 'fails', `LC8: check-concept fails; got ${show(r.data('c').answer)}`);
  assert(r.req('w').status === 409 && r.req('w').body.code === 'no-primary-property', `LC8: and isn't filled out; got ${show(r.req('w').body)}`);
});

test('LC9 [AC4]: renamed while light, it is filled out under its new name', async () => {
  const rename = (key) => ({ concept: key, name: 'wet day', plural: 'wet days' });
  const states = [];
  for (const x of [await made(), await full()]) {
    const r = W.run(copyOf(x, 'light-renamed-'), [post('u', 'update-concept', rename(x.key)), post('w', 'add-property', WRITES['add-property'](x.key))]);
    r.data('u'); r.data('w');
    states.push(shape(r.state()));
  }
  sameShape('LC9', ...states);
});

test('LC10 [AC6]: a batch makes light concepts and places them', async () => {
  const w = W.start({ label: 'light-batch-' });
  const step = (name, as) => ({ op: 'create-concept', as, inputs: { name, light: true } });
  const r = W.run(w, [post('b', 'batch', { steps: [step('weather', 'a'), step('storm', 'b'), { op: 'link-set', inputs: { set: { ref: 'b' }, parent: { ref: 'a' } } }] })]);
  const d = r.data('b');
  assert(d.steps[0].data.concept.light === true && d.steps[1].data.concept.light === true && d.steps[2].data.outcome === 'linked', `LC10: got ${show(d.steps.map((s) => s.data))}`);
  const c = W.run(w, [get('c', 'check-concept', { concept: d.labels.b })]).data('c');
  assert(c.answer.outcome === 'passes', `LC10: check-concept passes; got ${show(c.answer)}`);
});

test("LC11 [AC2]: the audit routes' row is light with the first three alone", () => {
  const row = (more) => ({ superset: true, schema: true, primaryProp: false, properties: false, coreGraph: false, conceptGraph: false, ptGraph: false, ...more });
  assert(LIGHT.lightRow(row({})) === true, 'LC11: three alone');
  for (const k of ['primaryProp', 'properties', 'coreGraph', 'conceptGraph', 'ptGraph']) assert(LIGHT.lightRow(row({ [k]: true })) === false, `LC11: not with ${k}`);
  for (const k of ['superset', 'schema']) assert(LIGHT.lightRow(row({ [k]: false })) === false, `LC11: nor without ${k}`);
});

const relType = (state) => state.nodes.find((n) => n.props.uuid === `39998:${S.TA}:relationship-type`).props.tapestryKey;
const stillLight = (r, id) => assert(r.data('d').light === true && !r.data('d').problems.length, `${id}: still light, no problem; got ${show([r.data('d').light, r.data('d').problems])}`);

test('LC12 [AC3]: a relationship runs from a light header, and to one', async () => {
  const m = await made();
  const w = copyOf(m, 'light-rel-');
  const day = W.run(w, [post('p', 'create-concept', { name: 'day' })]).data('p').concept.conceptHeader;
  const r = W.run(w, [
    post('t', 'create-element', { concept: relType(W.stateOf(w)), name: 'subsumes', fields: { alias: 'SUBSUMES', description: 'a wide concept to a narrower one' } }),
    post('to', 'add-relationship', { from: day, to: m.key, type: 'SUBSUMES' }),
    post('from', 'add-relationship', { from: m.key, to: day, type: 'SUBSUMES' }),
    get('d', 'describe-concept', { concept: m.key }),
  ]);
  for (const id of ['t', 'to', 'from']) r.data(id);
  for (const [a, b] of [[day, m.key], [m.key, day]]) assert(W.relsOf(r.state(), { type: 'SUBSUMES', from: a, to: b }).length === 1, 'LC12: one each way, between the headers');
  stillLight(r, 'LC12');
});

test('LC13 [AC3]: an element with fields is made or refused as in a full concept', async () => {
  const [m, f] = [await made(), await full()];
  const answers = [m, f].map((x) => {
    const r = W.run(copyOf(x, 'light-fields-'), [
      post('ok', 'create-element', { concept: x.key, name: 'Tuesday', fields: { description: 'Wet.', inches: 2 } }),
      post('bad', 'create-element', { concept: x.key, name: 'Wednesday', fields: { description: 7 } }),
      get('d', 'describe-concept', { concept: x.key }),
    ]);
    const json = W.jsonOf(r.state(), r.data('ok').element.tapestryKey).rainyDay;
    assert(json.description === 'Wet.' && json.inches === 2, `LC13: the fields are kept; got ${show(json)}`);
    return { r, json, bad: [r.req('bad').status, r.req('bad').body.code] };
  });
  assert(answers[0].bad[0] >= 400 && show(answers[0].bad) === show(answers[1].bad) && show(answers[0].json) === show(answers[1].json), `LC13: the same for both; got ${show(answers.map((a) => [a.bad, a.json]))}`);
  stillLight(answers[0].r, 'LC13');
});

test('LC14 [AC3]: add-to-concept, a set under it, and unlink-set', async () => {
  const m = await made();
  const w = copyOf(m, 'light-sets-');
  const first = W.run(w, [
    post('p', 'create-concept', { name: 'day' }),
    post('s', 'create-set', { parent: m.d.concept.nodes.superset, name: 'wet weeks' }),
  ]);
  const day = first.data('p').concept.conceptHeader;
  const set = first.data('s');
  const setKey = (set.set || set.element || set).tapestryKey;
  const el = W.run(w, [post('e', 'create-element', { concept: day, name: 'Tuesday' })]).data('e').element.tapestryKey;
  const r = W.run(w, [
    post('a', 'add-to-concept', { node: el, concept: m.key }),
    post('in', 'create-element', { concept: m.key, name: 'Monday', set: setKey }),
    post('l', 'link-set', { set: m.key, parent: day }),
    post('u', 'unlink-set', { set: m.key, parent: day }),
    get('list', 'list-elements', { concept: m.key }),
    get('d', 'describe-concept', { concept: m.key }),
  ]);
  for (const id of ['a', 'in']) r.data(id);
  assert(r.data('l').outcome === 'linked' && r.data('u').outcome === 'unlinked', `LC14: linked, then unlinked; got ${show([r.data('l').outcome, r.data('u').outcome])}`);
  const names = r.data('list').elements.map((n) => n.name).sort();
  assert(show(names) === show(['Monday', 'Tuesday']), `LC14: its elements, one through the set; got ${show(names)}`);
  stillLight(r, 'LC14');
});

test('LC15: wholeWithThree tells a light concept, a file\'s, and a broken one apart', async () => {
  const nodes = Object.fromEntries([...THREE.map((r) => [r, `k-${r}`]), ...FIVE.map((r) => [r, null])]);
  const given = (rows) => async () => rows;
  assert(await LIGHT.wholeWithThree(given([]), nodes, 'h') === 'light', 'LC15: no top: light');
  assert(await LIGHT.wholeWithThree(given([{ key: 'k-jsonSchema', schema: true }]), nodes, 'h') === 'file', 'LC15: its JSON schema node is the top: a file\'s');
  assert(await LIGHT.wholeWithThree(given([{ key: 'other', schema: false }]), nodes, 'h') === null, 'LC15: a top that is no schema node: neither');
  assert(await LIGHT.wholeWithThree(given([]), { ...nodes, superset: null }, 'h') === null, 'LC15: one of the three gone: neither');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
