'use strict';
/**
 * graph create-atoms: a word that can be reduced gets its Atoms, value nodes and the relationships between them, and
 * nothing is stripped from it. Its own suite, run by test/operations.test.js.
 *
 *   Story: engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.md (AC1 to AC4, AC7, AC8, AC11)
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md (Decisions 1 and 2)
 *   Plan:  engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md (CA1 to CA18), which also
 *          sets the names the ADR leaves open: the answer's `atoms` and `values`, and a problem's `path`
 *
 * Stack-free: the real catalog, every statement on the Cypher engine, over test/helpers/atomsGraph.js's graph, and the
 * store in a folder of its own. So a test reads the graph the write left, and no test says how the write is worded.
 * Every scene is one graph.
 *
 *   CA1  [AC1]        one Atom for each field, joined to the word or to its object's Atom, to its property node, and to
 *                     a value node unless it is an object; none for a section, wordTypes, coreMemberOf or graphContext
 *   CA2  [AC1]        a word of two concepts gets the Atoms of both; where two concepts share a key, the property node is
 *                     that of the first in the word page's order
 *   CA3  [AC2]        two fields with one text point to one node; texts that differ in case don't
 *   CA4  [AC2]        a node that has the key already is pointed to: a value node, a word, a concept's header; it gains the
 *                     label TapestryValue and the membership, nothing else, and neither twice
 *   CA5  [AC3]        the Atoms are the nodes labelled Atom and the elements of atom; the targets of HAS_TAPESTRY_VALUE
 *                     are the nodes labelled TapestryValue and the elements of tapestry value; each once
 *   CA6  [AC4]        the word's node, tags, other relationships and entry in the store are as before, and so is every
 *                     other node but the ones that became values; no Tapestry JSON is built again
 *   CA7  [AC1]        the answer: created, the word, how many Atoms, and how many values were made and shared
 *   CA8  [AC1]        the change entry: each Atom with its field and its word, each value once, made or shared; the word's
 *                     history lists it
 *   CA9  [AC1]        a write that fails at its last statement leaves nothing
 *   CA10 [AC1]        the owner and an admin may; one signed in as neither, and one not signed in, may not
 *   CA11 [AC1]        an admin is refused when the word, or a node that would become a value, belongs to a concept the
 *                     owner protects; the owner isn't
 *   CA12 [AC1]        a dry run says what would be made, and keeps nothing
 *   CA13 [AC7]        again: already-atomized, no change entry, nothing changed; a dry run says the same
 *   CA14 [AC7]        again after an edit: it says they differ, even when the word could no longer be reduced, and
 *                     changes nothing
 *   CA15 [AC7]        Atoms another call made just before this one's lock are found: it makes none
 *   CA16 [AC8]        a word that can't be reduced is refused, not-reducible, with exactly the rows its tab says don't
 *                     pass; nothing changes
 *   CA17 [AC11]       an instance that lacks a concept, a superset or a type is refused, not-ready, naming all of what is
 *                     missing and nothing else; nothing changes
 *   CA18 [AC1, AC8]   a key no node has is unknown-node; the limit value of 1,978 bytes goes through
 *   CA20 [AC2, AC3]   a value another word's call made just before this one's locks on the two concepts is used as it is,
 *                     and isn't added to tapestry value again
 *   CA21 [AC1, AC8]   review round 1: a word of two concepts with one key, each naming a part of one object, gets its Atoms;
 *                     one whose two fields share a property node is refused, not-reducible, saying so
 *   CA22 [AC3, AC11]  a concept that lost its superset while the call waited for its lock: not-ready, and nothing is made
 *   CA24 to CA27  review round 2: a value gone and a null; a concept that sits under another; what the check passes is made;
 *                 a word with no data, and one with no JSON Schema
 *   CA19 [AC1]        the command gives the route's answer; no key is written into the code; the catalog's §2 and the CLI
 *                     skill have it
 *
 * EXPECTED before the story is built: every test FAILS, since create-atoms.js doesn't exist.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const A = require('../../helpers/atomsGraph');
const OC = require('../../helpers/operationsCatalog');
const { seedLmdb } = require('../../helpers/fieldGraph');

const { ROOT, assert, show } = S;
const { TYPES } = A;
const suite = S.makeSuite('operations: graph create-atoms');
const { run } = suite;
const DECL = path.join(ROOT, 'src/operations/catalog/graph/create-atoms.js');
const ADR = 'ADR node-reduction-verdict/0002';
const OP = (name) => `/api/tapestry/graph/${name}`;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (xs) => [...xs].sort();
const bare = ({ atom, ...row }) => row;
const make = (id, node, { caller = 'owner', ...more } = {}) => ({ id, method: 'POST', url: OP('create-atoms'), caller, body: { node, ...more } });
const read = (id, op, query) => ({ id, method: 'GET', url: `${OP(op)}?${new URLSearchParams(query)}`, caller: 'owner' });
const readiness = (id, node) => read(id, 'check-reduction-readiness', { node, pov: 'everyone' });

/** The words whose own data keeps them from being reduced, and what is wrong with each. */
const REFUSED = Object.freeze(['g-number', 'g-zero', 'g-true', 'g-false', 'g-null', 'g-empty', 'g-object', 'g-keyless', 'g-own', 'g-tag', 'g-change', 'section-text', 'loose', 'pet.owner']);
/** What an instance can lack, and what the refusal must say of each. */
const LACKS = Object.freeze({
  atom: [/\batom\b/i], 'tapestry-value': [/tapestry value/i], 'atom-superset': [/superset/i, /\batom\b/i], 'tapestry-value-superset': [/superset/i, /tapestry value/i],
  [TYPES.INTO]: [new RegExp(TYPES.INTO)], [TYPES.OF]: [new RegExp(TYPES.OF)], [TYPES.VALUE]: [new RegExp(TYPES.VALUE)],
});
const LACK_SETS = Object.freeze([...Object.keys(LACKS).map((x) => [x]), ['atom', 'tapestry-value', TYPES.INTO, TYPES.OF, TYPES.VALUE]]);

/** What stands under what in an instance where a concept of the two isn't alone: [the set above, the superset below]. */
const DRY_RUNS = Array.from({ length: 16 }, (_, i) => `dry${i}`);
const STANDS_UNDER = Object.freeze({
  atomUnder: [['word-superset', 'atom-superset']], valueUnder: [['word-kinds', 'tapestry-value-superset']], bothUnder: [['word-superset', 'atom-superset'], ['word-superset', 'tapestry-value-superset']],
  oneUnderOther: [['tapestry-value-superset', 'atom-superset']],
});

/** Each scene: the seed's options, a change to the seed before it is written, and its requests. */
const SCENES = {
  lop: { requests: (k) => [readiness('read-before', k.lop), make('make', k.lop), readiness('read', k.lop), read('history', 'history', { node: k.lop }), make('again', k.lop), make('again-dry', k.lop, { dryRun: true })] },
  shared: { before: (seed) => { seed.atomize('lop'); }, requests: (k) => [make('make', k.dutch)] },
  two: { requests: (k) => [make('twofold', k.twofold), readiness('double-read', k.double), make('double', k.double), make('long', k['g-long']), make('text', k['g-text'])] },
  fails: { before: (seed) => { seed.state.failures = { failWrite: [{ match: 'graph create-atoms', message: 'the entry could not be written' }] }; }, requests: (k) => [make('make', k.lop)] },
  callers: { requests: (k) => [make('visitor', k.lop, { caller: 'visitor' }), make('stranger', k.lop, { caller: 'stranger' }), make('admin', k.lop, { caller: 'admin' })] },
  protect: { options: { protect: ['pet'] }, requests: (k) => [make('word', k.burrow, { caller: 'admin' }), make('value', k.dutch, { caller: 'admin' })] },
  protectOwner: { options: { protect: ['pet'] }, requests: (k) => [make('owner', k.dutch), make('admin', k.lop, { caller: 'admin' })] },
  dry: { before: (seed) => { seed.atomize('lop'); }, requests: (k) => [make('dry', k.dutch, { dryRun: true })] },
  edited: {
    before: (seed) => { seed.atomize('lop'); seed.atomize('dutch'); seed.storeSet('lop', (j) => { j.rabbitBreed.origin = 'Belgium'; return j; }); seed.storeSet('dutch', (j) => { j.rabbitBreed.note = 7; return j; }); },
    requests: (k) => [readiness('dutch-read', k.dutch), make('lop', k.lop), make('dutch', k.dutch)],
  },
  race: {
    before: (seed) => {
      const late = '11111111-2222-4333-8444-555555555555';
      seed.state.failures = { meanwhile: [{ match: seed.keys.lop, add: [{ labels: ['Atom', 'TapestryNode'], props: { tapestryKey: late } }], rels: [{ from: seed.keys.lop, type: TYPES.INTO, to: late }] }] };
    },
    requests: (k) => [make('make', k.lop)],
  },
  // Another word's call commits as this one waits for each of the two headers: the Atom it made, and the value Lop.
  race2: {
    before: (seed) => {
      const [one, two] = ['11111111-2222-4333-8444-666666666666', '11111111-2222-4333-8444-777777777777'];
      const atomOf = (key) => ({ add: [{ labels: ['Atom', 'TapestryNode'], props: { tapestryKey: key } }], rels: [{ from: seed.keys.twofold, type: TYPES.INTO, to: key }, { from: seed.keys['atom-superset'], type: 'HAS_ELEMENT', to: key }] });
      const value = atomOf(two);
      value.add.push({ labels: ['TapestryValue', 'TapestryNode'], props: { tapestryKey: 'Lop' } });
      value.rels.push({ from: two, type: TYPES.VALUE, to: 'Lop' }, { from: seed.keys['tapestry-value-superset'], type: 'HAS_ELEMENT', to: 'Lop' });
      seed.state.failures = { meanwhile: [{ match: seed.keys.atom, ...atomOf(one) }, { match: seed.keys['tapestry-value'], ...value }] };
    },
    requests: (k) => [make('make', k.lop)],
  },
  // Another transaction takes away what the first look found, as this one waits for tapestry value's header.
  went: { before: (seed) => { seed.state.failures = { meanwhile: [{ match: seed.keys['tapestry-value'], gone: [seed.keys['tapestry-value-superset']] }] }; }, requests: (k) => [make('make', k.lop)] },
  twoKeys: {
    before: (seed) => {
      for (const [c, f] of [['pet', 'weight'], ['other-pet', 'length']]) {
        seed.property(`${c}.size`, 'size', 'object', [`primary:${c}`]);
        seed.property(`${c}.size.${f}`, f, 'string', [`${c}.size`]);
        seed.storeSet(`${c}-schema`, (j) => { j.jsonSchema.properties.pet.properties.size = { type: 'object', properties: { [f]: { type: 'string' } } }; return j; });
      }
      seed.edit('double', (j) => { j.pet.size = { weight: '4 lb', length: '13 in' }; });
    },
    requests: (k) => [make('make', k.double), readiness('read', k.double)],
  },
  oneNode: {
    before: (seed) => { seed.moveProperty('pet.name', 'primary:gauge'); seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet'); seed.edit('twofold', (j) => { j.pet.name = 'Thumper'; }); },
    requests: (k) => [readiness('twofold-read', k.twofold), make('twofold', k.twofold)],
  },
  // Review round 2.
  emptied: {
    before: (seed) => {
      seed.atomize('g-text');
      const five = seed.state.nodes.find((n) => n.props.tapestryKey === 'five');
      seed.state.nodes = seed.state.nodes.filter((n) => n !== five);
      seed.state.rels = seed.state.rels.filter((r) => r.from !== five.eid && r.to !== five.eid);
      seed.storeSet('g-text', (j) => { j.gauge.v = null; return j; });
    },
    requests: (k) => [make('again', k['g-text'])],
  },
  ...Object.fromEntries(Object.entries(STANDS_UNDER).map(([name, links]) => [name, { before: (seed) => { for (const [parent, id] of links) seed.link(parent, 'IS_A_SUPERSET_OF', id); }, requests: (k) => [make('make', k.lop), make('dry', k.lop, { dryRun: true })] }])),
  ladder: {
    before: (seed) => {
      let below = 'rabbitBreed.origin';
      for (let i = 0; i < 10; i++) {
        seed.property(`top${i}`, 'x', 'object', []);
        for (const side of ['a', 'b']) { seed.property(`rung${i}${side}`, 'x', 'object', [`top${i}`]); seed.link(below, 'IS_A_PROPERTY_OF', `rung${i}${side}`); }
        below = `top${i}`;
      }
    },
    requests: (k) => [readiness('read', k.lop), make('make', k.lop)],
  },
  // Ten pairs lead from box's depth up to a list inside size: more ways down than a read's steps, and the Atoms' keys, new at each
  // call, mustn't settle which are taken.
  listed: {
    before: (seed) => {
      seed.property('rabbitBreed.box', 'box', 'object', ['primary:rabbitBreed']);
      seed.property('rabbitBreed.box.depth', 'depth', 'string', ['rabbitBreed.box']);
      seed.property('rabbitBreed.size.tags', 'tags', 'array', ['rabbitBreed.size']);
      seed.storeSet('breed-schema', (j) => { const p = j.jsonSchema.properties.rabbitBreed.properties; p.box = { type: 'object', properties: { depth: { type: 'string' } } }; p.size.properties.tags = { type: 'array' }; return j; });
      let below = 'rabbitBreed.box.depth';
      for (let i = 0; i < 10; i++) {
        seed.property(`top${i}`, 'x', 'object', i === 9 ? ['rabbitBreed.size.tags'] : []);
        for (const side of ['a', 'b']) { seed.property(`rung${i}${side}`, `x${side}`, 'object', [`top${i}`]); seed.link(below, 'IS_A_PROPERTY_OF', `rung${i}${side}`); }
        below = `top${i}`;
      }
      seed.edit('lop', (j) => { j.rabbitBreed.box = { depth: '2 ft' }; });
    },
    requests: (k) => [readiness('read', k.lop), ...DRY_RUNS.map((id) => make(id, k.lop, { dryRun: true })), make('make', k.lop)],
  },
  noData: { before: (seed) => seed.storeSet('g-text', (j) => ({ graphContext: j.graphContext })), requests: (k) => [make('make', k['g-text']), make('dry', k['g-text'], { dryRun: true })] },
  noSchemas: { before: (seed) => { seed.entries.push([seed.keys['type-CITES'], { word: { slug: 'cites', name: 'cites' }, relationshipType: { alias: 'CITES' } }]); }, requests: (k) => [make('make', k['type-CITES'])] },
  refused: { requests: (k) => [...REFUSED.flatMap((id) => [readiness(`${id}-read`, k[id]), make(id, k[id])]), make('unknown', '99999999-9999-4999-8999-999999999999')] },
  ...Object.fromEntries(LACK_SETS.map((missing, i) => [`lacks${i}`, { options: { missing }, requests: (k) => [make('make', k.lop), make('dry', k.lop, { dryRun: true })] }])),
};

let ALL = null;
/** Every test waits for the scenes, which run once. */
const test = (name, fn) => suite.test(name, async () => {
  assert(fs.existsSync(DECL), `src/operations/catalog/graph/create-atoms.js does not exist yet (${ADR} Decision 1)`);
  if (!ALL) ALL = A.runScenes(SCENES);
  RAN = await ALL;
  return fn();
});
let RAN = null;
const scene = (name) => RAN.scenes[name];
const answer = (at) => RAN.req(at);
/** A call's data, answered 200 with this outcome. */
function did(at, outcome) {
  const r = answer(at);
  assert(r.status === 200 && r.body && r.body.data, `${at}: want 200; got ${r.status} ${show(r.body).slice(0, 500)}`);
  assert(r.body.data.outcome === outcome, `${at}: want the outcome ${outcome}; got ${show(r.body.data.outcome)}`);
  return r.body.data;
}
function refused(at, status, code) {
  const r = answer(at);
  assert(r.status === status && r.body && r.body.code === code, `${at}: want ${status} ${code}; got ${r.status} ${show(r.body).slice(0, 500)}`);
  assert(/Nothing changed\./.test(r.body.error), `${at}: the refusal says nothing changed; got ${show(r.body.error)}`);
  return r.body;
}

// ── what a write did to a graph ──
const graphOf = (s) => show([s.nodes, s.rels]);
function changesOf({ before, after }) {
  const was = new Map(before.nodes.map((n) => [n.eid, n]));
  const is = new Map(after.nodes.map((n) => [n.eid, n]));
  const rels = new Set(before.rels.map((r) => r.eid));
  const relsNow = new Set(after.rels.map((r) => r.eid));
  return {
    added: after.nodes.filter((n) => !was.has(n.eid)),
    gone: before.nodes.filter((n) => !is.has(n.eid)),
    changed: before.nodes.filter((n) => is.has(n.eid) && !same([sorted(n.labels), n.props], [sorted(is.get(n.eid).labels), is.get(n.eid).props])).map((n) => ({ was: n, is: is.get(n.eid) })),
    links: after.rels.filter((r) => !rels.has(r.eid)),
    cut: before.rels.filter((r) => !relsNow.has(r.eid)),
  };
}
function unchanged(name) {
  const s = scene(name);
  assert(graphOf(s.before) === graphOf(s.after), `${name}: the graph is as it was; it changed by ${show(changesOf(s)).slice(0, 500)}`);
}
/** The Atoms the graph holds for a word against the ones its data asks for. `want` may change the wanted rows. */
function atomsAre(name, id, want = (rows) => rows) {
  const { seed, after } = scene(name);
  const { atoms, odd } = A.shapeOf(after, seed, id);
  assert(odd.length === 0, `${name}, ${id}: ${odd.join('; ')}`);
  const wanted = want(A.fieldsOf(seed, id));
  assert(same(atoms.map(bare), wanted), `${name}, ${id}: its Atoms are ${show(wanted)}; got ${show(atoms.map(bare))}`);
  return atoms;
}
const keysWith = (state, type, from) => {
  const node = new Map(state.nodes.map((n) => [n.eid, n]));
  return state.rels.filter((r) => r.type === type && (!from || node.get(r.from).props.tapestryKey === from)).map((r) => node.get(r.to).props.tapestryKey);
};
const labelled = (state, label) => sorted(state.nodes.filter((n) => n.labels.includes(label)).map((n) => n.props.tapestryKey));

// ── the tests ──

test('CA1 [AC1]: lop gets one Atom for each field that has a value: ten, the object size and the object paw in it among them. Each hangs from the word or from the Atom of the object it is in, points to its property node, and to a value node unless it is an object. Nothing else gets one', () => {
  did('lop/make', 'created');
  const atoms = atomsAre('lop', 'lop');
  const at = Object.fromEntries(atoms.map((r) => [r.path, r]));
  assert(same(Object.keys(at), ['rabbitBreed.ears', 'rabbitBreed.name', 'rabbitBreed.origin', 'rabbitBreed.size', 'rabbitBreed.size.length', 'rabbitBreed.size.paw', 'rabbitBreed.size.paw.print', 'rabbitBreed.size.weight', 'word.name', 'word.slug']), `guard: lop's fields by hand; got ${show(Object.keys(at))}`);
  assert(at['rabbitBreed.size.paw.print'].parent === 'rabbitBreed.size.paw' && at['rabbitBreed.size.paw'].value === null, 'guard: print is in paw, an object');
  for (const r of atoms) assert(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r.atom), `${r.path}: an Atom's tapestryKey is a random UUID; got ${r.atom}`);
});

test('CA2 [AC1]: twofold, a word of breed and pet, gets the Atoms of both sections; double\'s two concepts share the key pet, and its Atom points to the property node of the one that comes first on the word\'s page', () => {
  did('two/twofold', 'created');
  atomsAre('two', 'twofold');
  const { seed } = scene('two');
  const first = answer('two/double-read').body.data.schemas.find((e) => e.concept.key === 'pet').concept.tapestryKey;
  const prefix = { [seed.keys.pet]: '', [seed.keys['other-pet']]: 'other-' }[first];
  assert(prefix !== undefined, 'guard: the first concept with the key pet is pet or other pet');
  did('two/double', 'created');
  atomsAre('two', 'double', (rows) => rows.map((r) => (r.path === 'pet.owner' ? { ...r, path: `${prefix}pet.owner`, property: `${prefix}pet.owner` } : r)).sort((a, b) => (a.path < b.path ? -1 : 1)));
});

test('CA3 [AC2]: lop\'s two fields that hold Lop point to one node, and its two that hold lop to another', () => {
  did('lop/make', 'created');
  const { after } = scene('lop');
  for (const [text, n] of [['Lop', 2], ['lop', 2], ['Netherlands', 1]]) {
    const held = after.nodes.filter((x) => x.props.tapestryKey === text);
    assert(held.length === 1, `one node has the key ${show(text)}; got ${held.length}`);
    const got = after.rels.filter((r) => r.type === TYPES.VALUE && r.to === held[0].eid).length;
    assert(got === n, `${n} Atoms point to ${show(text)}; got ${got}`);
    assert(same(sorted(held[0].labels), ['TapestryNode', 'TapestryValue']) && same(Object.keys(held[0].props), ['tapestryKey']), `a value node made here holds its key and two labels; got ${show(held[0])}`);
  }
});

test('CA4 [AC2]: dutch\'s values include one lop has already, the key of the word burrow and the key of pet\'s header. Each node that was there is pointed to, and gains only what it lacked: the label TapestryValue and one membership', () => {
  did('shared/make', 'created');
  const s = scene('shared');
  const { seed } = s;
  const atoms = Object.fromEntries(atomsAre('shared', 'dutch').map((r) => [r.path, r.value]));
  assert(atoms['rabbitBreed.origin'] === 'Netherlands' && atoms['rabbitBreed.ears'] === seed.keys.burrow && atoms['rabbitBreed.note'] === seed.keys.pet, 'guard: the three shared values');
  const { changed, links } = changesOf(s);
  const got = sorted(changed.map((c) => c.was.props.tapestryKey));
  assert(same(got, sorted([seed.keys.burrow, seed.keys.pet])), `only burrow and pet's header change, Netherlands being a value already; got ${show(got)}`);
  for (const { was, is } of changed) assert(same(was.props, is.props) && same(sorted([...was.labels, 'TapestryValue']), sorted(is.labels)), `${was.props.name} gains the label and nothing else; it was ${show(was)} and is ${show(is)}`);
  const value = new Map(s.after.nodes.map((n) => [n.eid, n]));
  const joined = links.filter((r) => r.type === 'HAS_ELEMENT' && value.get(r.from).props.tapestryKey === seed.keys['tapestry-value-superset']).map((r) => value.get(r.to).props.tapestryKey);
  assert(same(sorted(joined), sorted(['Dutch', 'dutch', seed.keys.burrow, seed.keys.pet])), `the four values that weren't elements of tapestry value become ones, once each, and Netherlands isn't added again; got ${show(joined)}`);
});

test('CA5 [AC3]: after each write, the nodes labelled Atom, the targets of IS_ATOMIZED_INTO and the elements of atom are the same nodes, each once; and so are the nodes labelled TapestryValue, the targets of HAS_TAPESTRY_VALUE and the elements of tapestry value', () => {
  for (const [name, at] of [['lop', 'lop/make'], ['shared', 'shared/make'], ['two', 'two/twofold'], ['protectOwner', 'protectOwner/owner']]) {
    did(at, 'created');
    const { seed, after } = scene(name);
    const atoms = labelled(after, 'Atom');
    const values = labelled(after, 'TapestryValue');
    assert(atoms.length > 0 && values.length > 0, `guard: ${name} holds Atoms and values`);
    assert(same(sorted(keysWith(after, TYPES.INTO)), atoms), `${name}: each node labelled Atom is the target of one ${TYPES.INTO}, and each target is labelled`);
    assert(same(sorted(keysWith(after, 'HAS_ELEMENT', seed.keys['atom-superset'])), atoms), `${name}: the elements of atom are the Atoms, once each`);
    assert(same(sorted(new Set(keysWith(after, TYPES.VALUE))), values), `${name}: the targets of ${TYPES.VALUE} are the nodes labelled TapestryValue`);
    assert(same(sorted(keysWith(after, 'HAS_ELEMENT', seed.keys['tapestry-value-superset'])), values), `${name}: the elements of tapestry value are those nodes, once each`);
  }
});

test('CA6 [AC4]: beside the Atoms, the values and their relationships, the write adds its change entry and nothing else. Lop\'s node, its tags and its own relationships are as before, no node or relationship goes, no entry of the store changes, and no Tapestry JSON is built again', () => {
  did('lop/make', 'created');
  const s = scene('lop');
  const { added, gone, changed, links, cut } = changesOf(s);
  const n = A.fieldsOf(s.seed, 'lop').length;
  const texts = new Set(A.fieldsOf(s.seed, 'lop').map((r) => r.value).filter((v) => v !== null)).size;
  assert(gone.length === 0 && cut.length === 0 && changed.length === 0, `nothing goes and no node that was there changes; got ${show({ gone, cut, changed }).slice(0, 500)}`);
  const kinds = added.map((x) => sorted(x.labels).join());
  assert(added.length === n + texts + 1 && kinds.filter((x) => x === 'Atom,TapestryNode').length === n && kinds.filter((x) => x === 'TapestryNode,TapestryValue').length === texts && kinds.filter((x) => x.includes('GraphChange')).length === 1, `${n} Atoms, ${texts} values and one change entry are added; got ${show(kinds)}`);
  const count = (type) => links.filter((r) => r.type === type).length;
  const got = [count(TYPES.INTO), count(TYPES.OF), count(TYPES.VALUE), count('HAS_ELEMENT'), links.length];
  assert(same(got, [n, n, n - 2, n + texts, 4 * n - 2 + texts]), `the relationships added are ${n} ${TYPES.INTO}, ${n} ${TYPES.OF}, ${n - 2} ${TYPES.VALUE}, ${n + texts} HAS_ELEMENT, and no other; got ${show(got)}`);
  assert(links.every((r) => Object.keys(r.props || {}).length === 0), 'none of them carries a property');
  const { storeBefore, storeAfter } = RAN;
  assert(storeBefore[s.seed.keys.lop], 'guard: the store held lop\'s entry before');
  assert(same(storeBefore, storeAfter), `the store is as it was; it held ${Object.keys(storeBefore).length} entries and holds ${Object.keys(storeAfter).length}`);
  assert(s.refreshed.length === 0, `no Tapestry JSON is built again; got ${show(s.refreshed)}`);
});

test('CA7 [AC1]: the answer says created, how many Atoms there are, how many values were made and how many had a node, and that they match the word', () => {
  for (const [at, atoms, made, shared] of [['lop/make', 10, 6, 0], ['shared/make', 6, 2, 3]]) {
    const d = did(at, 'created');
    assert(d.atoms === atoms && same(d.values, { made, shared }), `${at}: atoms ${atoms}, values ${show({ made, shared })}; got ${show(d.atoms)}, ${show(d.values)}`);
    assert(d.match && d.match.outcome === 'passes', `${at}: match passes; got ${show(d.match)}`);
  }
});

test('CA8 [AC1]: one change entry: an atom-created for each Atom with its field and, as from, its word; a value-node-created or value-node-shared once for each value; and lop\'s own history lists it', () => {
  const entryOf = (at) => { const c = did(at, 'created').change; assert(c && c.operation === 'graph create-atoms', `${at}: its change entry; got ${show(c).slice(0, 300)}`); return c; };
  for (const [name, id] of [['lop', 'lop'], ['shared', 'dutch']]) {
    const { changes } = entryOf(`${name}/make`);
    const { seed, before } = scene(name);
    const had = new Set(before.nodes.map((n) => n.props.tapestryKey));
    const atoms = atomsAre(name, id);
    const want = sorted([
      ...atoms.map((r) => show(['atom-created', r.atom, r.path, seed.keys[id]])),
      ...new Set(atoms.filter((r) => r.value !== null).map((r) => show([had.has(r.value) ? 'value-node-shared' : 'value-node-created', r.value]))),
    ]);
    const got = sorted(changes.map((c) => show(c.change === 'atom-created' ? [c.change, c.node, c.field, c.from] : [c.change, c.node])));
    assert(same(got, want), `${name}: the entry's changes are ${show(want)}; got ${show(got)}`);
  }
  const listed = answer('lop/history').body.data.entries.map((e) => e.id);
  assert(same(listed, [entryOf('lop/make').id]), `lop's history lists the entry; got ${show(listed)}`);
});

test('CA9 [AC1]: when the last statement of the write fails, the call fails and nothing is kept, not one Atom', () => {
  const r = answer('fails/make');
  const { log } = scene('fails').after;
  const wrote = log.filter((x) => x.call === 'tx.run' && x.kind === 'write').length;
  assert(wrote > 3 && log.some((x) => x.call === 'rollback'), `guard: the write had begun, and rolled back; got ${wrote} writing statements`);
  assert(r.status === 500, `the call fails; got ${r.status} ${show(r.body).slice(0, 300)}`);
  unchanged('fails');
});

test('CA10 [AC1]: an admin may create them; one who is signed in as neither is refused, 403, and one who isn\'t signed in, 401', () => {
  assert(answer('callers/visitor').status === 401, `a visitor: want 401; got ${answer('callers/visitor').status}`);
  assert(answer('callers/stranger').status === 403, `a stranger: want 403; got ${answer('callers/stranger').status}`);
  did('callers/admin', 'created');
  atomsAre('callers', 'lop');
});

test('CA11 [AC1]: with pet protected, an admin is refused burrow, an element of it, and dutch, whose values would change burrow and pet\'s header; nothing changes. The owner may do dutch, and the admin lop, which touches nothing of pet\'s', () => {
  for (const at of ['protect/word', 'protect/value']) {
    const r = answer(at);
    assert(r.status === 403 && r.body.code === 'protected-concept', `${at}: want 403 protected-concept; got ${r.status} ${show(r.body).slice(0, 400)}`);
    assert(same(r.body.concepts, [scene('protect').seed.keys.pet]), `${at}: it names pet; got ${show(r.body.concepts)}`);
  }
  unchanged('protect');
  did('protectOwner/owner', 'created');
  did('protectOwner/admin', 'created');
});

test('CA12 [AC1]: a dry run of dutch answers would-create with the same counts, no change entry, and the graph stays as it was, though the work was done and rolled back', () => {
  const d = did('dry/dry', 'would-create');
  assert(d.atoms === 6 && same(d.values, { made: 2, shared: 3 }) && !d.change, `atoms 6, values made 2 and shared 3, no change; got ${show({ atoms: d.atoms, values: d.values, change: d.change })}`);
  const { log } = scene('dry').after;
  assert(log.some((x) => x.call === 'begin') && log.some((x) => x.call === 'rollback') && !log.some((x) => x.call === 'commit'), `guard: its transaction began and rolled back; got ${show(log.map((x) => x.call))}`);
  unchanged('dry');
});

test('CA13 [AC7]: creating lop\'s Atoms again answers already-atomized with how many it has and that they match, records nothing and changes nothing; a dry run says the same', () => {
  did('lop/make', 'created');
  for (const at of ['lop/again', 'lop/again-dry']) {
    const d = did(at, 'already-atomized');
    assert(d.atoms === 10 && same(d.values, { made: 0, shared: 0 }) && !d.change, `${at}: atoms 10, no value made or shared, no change; got ${show({ atoms: d.atoms, values: d.values, change: d.change })}`);
    assert(d.match && d.match.outcome === 'passes', `${at}: they match; got ${show(d.match)}`);
  }
  assert(labelled(scene('lop').after, 'Atom').length === 10 && scene('lop').after.nodes.filter((n) => n.labels.includes('GraphChange')).length === 2, 'the graph holds ten Atoms and one new change entry');
});

test('CA14 [AC7]: after an edit it says so: lop\'s Atoms differ in origin. Dutch\'s note is now a number, so it could no longer be reduced, and it is still told that it has its Atoms, which differ. Nothing changes', () => {
  assert(answer('edited/dutch-read').body.data.reducible.outcome === 'fails', 'guard: dutch can\'t be reduced now');
  for (const [at, field] of [['edited/lop', 'rabbitBreed.origin'], ['edited/dutch', 'rabbitBreed.note']]) {
    const d = did(at, 'already-atomized');
    assert(d.match && d.match.outcome === 'fails' && same(d.match.differences, [{ path: field, only: null }]) && !d.change, `${at}: they differ in ${field}, and no change; got ${show({ match: d.match, change: d.change })}`);
  }
  unchanged('edited');
});

test('CA15 [AC7]: when another call makes Atoms of lop just before this one takes its lock, this one finds them: already-atomized, and it makes none', () => {
  const { after } = scene('race');
  assert(after.log.some((x) => x.call === 'meanwhile'), 'guard: the other call\'s Atom was committed first');
  const d = did('race/make', 'already-atomized');
  assert(d.atoms === 1 && !d.change, `it has the one Atom, and there is no change; got ${show({ atoms: d.atoms, change: d.change })}`);
  assert(labelled(after, 'Atom').length === 1 && labelled(after, 'TapestryValue').length === 0, 'no Atom and no value was made');
});

test('CA16 [AC8]: a word whose value is a number, true, false, a null, an empty text, an empty object, the text {}, its own key, its tag\'s or a change entry\'s; one whose section is a text; a property node; and a node that is no word: each is refused, not-reducible, with the rows its tab says don\'t pass, and nothing changes', () => {
  for (const id of REFUSED) {
    const tab = answer(`refused/${id}-read`).body.data;
    const rows = [['word', tab.word], ...Object.entries(tab.data).filter(([k]) => k !== 'nostrFacts').map(([k, r]) => [`data.${k}`, r]),
      ...tab.schemas.flatMap((e) => ['tapestryJson', 'usable', 'ownSchemas', 'nodeFits', 'propertyTree', 'propertyTreeMatch'].map((k) => [`schemas.${e.tapestryKey}.${k}`, e[k]]))];
    const want = rows.filter(([, r]) => r.outcome !== 'passes').map(([p]) => p);
    assert(want.length > 0, `${id}: its tab says it can't be reduced`);
    if (id.startsWith('g-')) assert(same(want, ['data.textValues']), `guard: ${id} fails for its value alone; got ${show(want)}`);
    const { problems } = refused(`refused/${id}`, 409, 'not-reducible');
    assert(Array.isArray(problems) && same(sorted(problems.map((p) => p.path)), sorted(want)), `${id}: its problems are ${show(want)}; got ${show(problems)}`);
    assert(problems.every((p) => typeof p.message === 'string' && p.message !== ''), `${id}: each problem says what is wrong; got ${show(problems)}`);
  }
  unchanged('refused');
});

test('CA17 [AC11]: an instance without one of the two concepts, a superset of theirs, or one of the three types, and one with none of them, is refused, not-ready: `missing` names each thing it lacks and no other, and nothing changes. A dry run is refused the same way', () => {
  LACK_SETS.forEach((lacks, i) => {
    for (const at of [`lacks${i}/make`, `lacks${i}/dry`]) {
      const { missing } = refused(at, 409, 'not-ready');
      assert(Array.isArray(missing) && missing.length === lacks.length && missing.every((m) => typeof m === 'string'), `${at}: missing names ${show(lacks)}, one text each; got ${show(missing)}`);
      for (const what of lacks) assert(missing.some((m) => LACKS[what].every((re) => re.test(m))), `${at}: one of them names ${what}; got ${show(missing)}`);
    }
    unchanged(`lacks${i}`);
  });
});

test('CA18 [AC1, AC8]: a key no node has is refused, unknown-node; a value of 1,978 bytes, the most a key can hold, gets its value node', () => {
  const r = answer('refused/unknown');
  assert(r.status === 404 && r.body.code === 'unknown-node', `want 404 unknown-node; got ${r.status} ${show(r.body).slice(0, 300)}`);
  did('two/long', 'created');
  did('two/text', 'created');
  const long = atomsAre('two', 'g-long').find((x) => x.path === 'gauge.v');
  assert(Buffer.byteLength(long.value) === 1978, 'guard: its value is 1,978 bytes');
  atomsAre('two', 'g-text');
});

test('CA20 [AC2, AC3]: another word\'s call makes the value Lop just before this one takes its locks on atom and tapestry value: lop\'s Atoms point to that node, which stays one node and one element of tapestry value', () => {
  const { seed, after } = scene('race2');
  assert(after.log.filter((x) => x.call === 'meanwhile').length === 2, 'both concepts\' headers are locked before the word\'s Atoms are made (ADR node-reduction-verdict/0002 Decision 1), so the other call commits first');
  const d = did('race2/make', 'created');
  assert(same(d.values, { made: 5, shared: 1 }), `Lop is shared and the other five are made; got ${show(d.values)}`);
  atomsAre('race2', 'lop');
  assert(after.nodes.filter((n) => n.props.tapestryKey === 'Lop').length === 1, 'one node has the key Lop');
  const values = keysWith(after, 'HAS_ELEMENT', seed.keys['tapestry-value-superset']);
  assert(values.filter((k) => k === 'Lop').length === 1, `Lop is an element of tapestry value once; got ${show(values)}`);
});

test('CA21 [AC1, AC8]: double, whose two concepts share the key pet and each name one field of the object size, gets its Atoms, and they match; twofold, two of whose fields share a property node, is refused, not-reducible, saying that they share one', () => {
  assert(did('twoKeys/make', 'created').match.outcome === 'passes', 'its Atoms match it');
  const { count, match } = answer('twoKeys/read').body.data.atoms;
  assert(count === 6 && match.outcome === 'passes', `its slug and name, owner, size and the two fields in it: six Atoms, read back the same; got ${show([count, match])}`);
  const { problems } = refused('oneNode/twofold', 409, 'not-reducible');
  const p = problems.find((x) => x.path === 'data.propertyNodes');
  assert(p && /share/.test(p.message) && !/no property node/.test(p.message) && ['pet.name', 'rabbitBreed.name'].every((f) => p.message.includes(f)), `it says which fields share a property node; got ${show(problems)}`);
  unchanged('oneNode');
});

test('CA22 [AC3, AC11]: tapestry value loses its superset while the call waits for the lock on it: not-ready, naming it, and no Atom and no value node is made', () => {
  const { after } = scene('went');
  assert(after.log.some((x) => x.call === 'meanwhile'), 'guard: the superset went first');
  const { missing } = refused('went/make', 409, 'not-ready');
  assert(same(missing.map((m) => /tapestry value/i.test(m)), [true]), `it names tapestry value's superset alone; got ${show(missing)}`);
  assert(labelled(after, 'Atom').length === 0 && labelled(after, 'TapestryValue').length === 0, 'nothing was made');
});

test('CA23 [AC8]: refusing loose, which has no Tapestry JSON, the first problem says that, and not that it doesn\'t fit its JSON Schemas', () => {
  const { problems } = refused('refused/loose', 409, 'not-reducible');
  const p = problems.find((x) => x.path === 'word');
  assert(p && /Tapestry JSON/.test(p.message) && !/fit/.test(p.message), `it says loose has no Tapestry JSON; got ${show(p)}`);
});

test('CA24 [AC6, AC7; Amendment 2, point 1]: when the value\'s node is gone and the word\'s field is a null, asking again says they differ, in that field', () => {
  const { match } = did('emptied/again', 'already-atomized');
  assert(match.outcome === 'fails' && same(match.differences, [{ path: 'gauge.v', only: null }]), `gauge.v differs; got ${show(match)}`);
  unchanged('emptied');
});

test('CA25 [AC10, AC11; Amendment 2, point 2]: an instance where atom or tapestry value sits under another set, as graph create-concept leaves them, isn\'t ready, since their elements would be words: not-ready, `missing` naming each superset that must sit under no other set, by the call and by its dry run', () => {
  for (const [name, links] of Object.entries(STANDS_UNDER)) {
    const its = links.map(([, id]) => (id === 'atom-superset' ? /\bconcept atom\b/ : /\bconcept tapestry value\b/));
    for (const at of [`${name}/make`, `${name}/dry`]) {
      const { missing } = refused(at, 409, 'not-ready');
      assert(missing.length === its.length && its.every((re, i) => re.test(missing[i]) && /under no other set/.test(missing[i])), `${at}: want one for each of ${show(its.map(String))}, saying it must sit under no other set; got ${show(missing)}`);
    }
    unchanged(name);
  }
});

test('CA26 [AC1, AC8; Amendment 2, point 4]: with ten pairs of property nodes that no concept holds over origin\'s, lop can be reduced, and its Atoms are made. So it is with ten that lead up to a list, and each of sixteen dry runs says so', () => {
  for (const s of ['ladder', 'listed']) assert(answer(`${s}/read`).body.data.reducible.outcome === 'passes', `guard: ${s}: the check passes`);
  for (const id of DRY_RUNS) did(`listed/${id}`, 'would-create');
  for (const s of ['ladder', 'listed']) {
    assert(did(`${s}/make`, 'created').match.outcome === 'passes', `${s}: and they match`);
    atomsAre(s, 'lop');
  }
});

test('CA27 [AC8; Amendment 2, point 5]: a word with no data of its own is refused, not-reducible, saying so, and a dry run too. A word whose concept has no JSON Schema is told that, and not that something couldn\'t be checked', () => {
  for (const at of ['noData/make', 'noData/dry']) {
    const { problems } = refused(at, 409, 'not-reducible');
    assert(same(problems.map((p) => p.path), ['data.textValues']) && /no data of its own/.test(problems[0].message), `${at}: one problem, that it has no data of its own; got ${show(problems)}`);
  }
  unchanged('noData');
  const p = refused('noSchemas/make', 409, 'not-reducible').problems.find((x) => x.path === 'word');
  assert(p && /no JSON Schema/.test(p.message) && !/could not check/.test(p.message), `it says the word has no JSON Schema; got ${show(p)}`);
});

test('CA19 [AC1]: the command graph create-atoms answers what the route does; the code holds no 64-character hex; the catalog\'s §2 has its row, "At a glance" counts it among the graph writes, and the CLI skill names it', async () => {
  const seed = A.seedAtoms();
  const dir = S.tmp('create-atoms-command-');
  const file = seed.file(dir);
  seedLmdb(dir, seed.entries);
  const a = S.answered(await A.harnessRun({ scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [make('route', seed.keys.lop, { dryRun: true })],
    cli: [{ id: 'cli', argv: ['graph', 'create-atoms', '--node', seed.keys.lop, '--dryRun', 'true'] }] }] }, dir));
  const cmd = a.cmd('cli');
  assert(cmd.code === 0, `the command exits 0; got ${cmd.code} ${String(cmd.stdout).slice(0, 300)} ${String(cmd.stderr).slice(-300)}`);
  const out = JSON.parse(cmd.stdout);
  const route = a.req('route').body.data;
  assert(route.outcome === 'would-create' && same(out.data || out, route), `it prints the route's answer; command ${show(out).slice(0, 300)}, route ${show(route).slice(0, 300)}`);
  for (const f of ['create-atoms.js', '_atoms.js', '_concepts.js']) {
    const at = path.join(path.dirname(DECL), f);
    assert(fs.existsSync(at) && !/[0-9a-f]{64}/i.test(S.stripComments(fs.readFileSync(at, 'utf8'))), `${f} is there and holds no 64-character hex: the assistant's key is read at run time (house rule)`);
  }
  const catalog = OC.readCatalog();
  const row = catalog.slice(catalog.indexOf('## 2.'), catalog.indexOf('## 3.')).split('\n').find((l) => l.startsWith('| `create-atoms` |')) || '';
  for (const w of ['`node`', '`dryRun', 'node-reduction-verdict/0002', `Built: \`POST ${OP('create-atoms')}\``]) assert(row.includes(w), `the catalog's §2 row for create-atoms names ${w} (${ADR} Implementation notes); got ${show(row.slice(0, 400))}`);
  const counted = OC.countedProblems(catalog, 'Graph writes', ['create-atoms']);
  assert(counted.length === 0, `"At a glance" counts create-atoms among the graph writes; ${counted.join('; ')}`);
  assert(fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8').includes('graph create-atoms'), 'the CLI skill names graph create-atoms');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
