'use strict';
/**
 * What graph check-reduction-readiness gains with a word's Atoms: a sixth row about its data, `data.textValues`, and
 * `atoms`, how many it has and whether the JSON rebuilt from them is the word's own. Run by test/operations.test.js.
 *
 *   Story: engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.md (AC5, AC6, AC8)
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md (Decisions 3 and 4)
 *   Plan:  engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md (RA1 to RA17)
 *
 * Stack-free: every statement on the Cypher engine, over test/helpers/atomsGraph.js's graph, whose Atoms are laid out by
 * hand (seed.atomize), so this suite doesn't need graph create-atoms. Each case is one graph with one change.
 *
 *   RA1  [AC5]  a word with no Atoms: count 0, match and fits null
 *   RA2  [AC5]  Atoms as they were made: how many, match passes, and fits passes over each of the word's JSON Schemas
 *   RA3  [AC5]  `atoms` isn't counted in reducible; the answer keeps every member it had
 *   RA4  [AC5]  fits puts back what the graph rebuilds: a JSON Schema that asks for graphContext and word.wordTypes fits
 *   RA5  [AC5]  fits fails when the rebuilt JSON doesn't fit though the word does, and could not be checked when a JSON
 *               Schema can't be used
 *   RA6  [AC6]  the word edited: another value, a field added, a field gone, each named with where it is
 *   RA7  [AC6]  a field that was an object is a text now, or the other way round
 *   RA8  [AC6]  a value node gone, or an Atom gone
 *   RA9  [AC6]  a property node gone, cut from its tree, or moved: its Atoms don't say their field; nor does an Atom
 *               with none, which is said to differ though every field matches
 *   RA10 [AC6]  a property node that stands for another field now: the old field is only in the word, the new only in
 *               its Atoms
 *   RA11 [AC6]  Atoms that go round in a circle: the read ends, each Atom counted once
 *   RA12 [AC6]  a word with Atoms whose Tapestry JSON is gone: match and fits could not be checked
 *   RA13 [AC8]  textValues, value by value: what can be a value node passes, and each thing that can't is named
 *   RA14 [AC8]  textValues with both causes, not-text first, each field under its own; lists and what they hold not named
 *   RA15 [AC8]  textValues is counted: six rows and six for each JSON Schema; with no Tapestry JSON it is blocked
 *   RA16 [AC5]  it is a read: no transaction, the graph and the store as before
 *
 *   RA17 [AC5]  one property node under two objects, and one in two concepts' trees: each Atom is read at the place the
 *               word has it
 *
 * Review round 1 (Amendment 1):
 *   RA18 to RA20  two concepts with one key; fields that share a property node; an Atom under a text's
 *   RA21 [AC6]  concepts the word isn't in don't say where its Atoms stand
 *   RA22 to RA27  review round 2: a value gone and a null; other concepts' trees; several places for one Atom; many ways up;
 *                 a word with no data of its own
 *
 * EXPECTED before the story is built: every test FAILS, since the answer has neither member, but RA16's, which fails on
 * its guard for the same reason.
 */

const S = require('../../helpers/graphOpsSuite');
const A = require('../../helpers/atomsGraph');

const { assert, show } = S;
const { TYPES } = A;
const suite = S.makeSuite('operations: graph check-reduction-readiness, a word\'s Atoms');
const { run } = suite;
const ADR = 'ADR node-reduction-verdict/0002';
const ROUTE = '/api/tapestry/graph/check-reduction-readiness';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const only = (p, where) => ({ path: p, only: where });

/** Changes to a seed's graph, by hand: they are what an edit elsewhere leaves. */
const eidOf = (seed, id) => seed.nodes[id].eid;
const cut = (seed, from, type) => { seed.state.rels = seed.state.rels.filter((r) => !(r.type === type && r.from === from)); };
const remove = (seed, eid) => { seed.state.nodes = seed.state.nodes.filter((n) => n.eid !== eid); seed.state.rels = seed.state.rels.filter((r) => r.from !== eid && r.to !== eid); };
const lopIs = (fn) => (seed) => { seed.atomize('lop'); seed.storeSet('lop', (j) => { fn(j.rabbitBreed, j, seed); return j; }); };
const graphIs = (fn) => (seed) => { seed.atomize('lop'); fn(seed); };
/** `rungs` pairs of property nodes that no concept holds, one above the other, with the node `id` under the lowest. More `sides` make more of each pair. */
const ladder = (seed, id, rungs, sides = ['a', 'b']) => {
  let below = id;
  for (let i = 0; i < rungs; i++) {
    seed.property(`top${i}`, 'x', 'object', []);
    for (const side of sides) { seed.property(`rung${i}${side}`, `x${side}`, 'object', [`top${i}`]); seed.link(below, 'IS_A_PROPERTY_OF', `rung${i}${side}`); }
    below = `top${i}`;
  }
};
/**
 * Gives a node a tapestryKey that sorts before any other's (0), or after (f), and its entry in the store with it. The scenes
 * share one store, so `n` tells two scenes' property nodes apart.
 */
const firstKey = (seed, id, d, n = 0) => {
  const key = `${d.repeat(8)}-000${n}-4000-8000-000000000000`;
  for (const e of seed.entries) if (e[0] === seed.keys[id]) e[0] = key;
  seed.keys[id] = key;
  seed.nodes[id].props.tapestryKey = key;
};
/** breed's JSON Schema, in the store, changed. */
const schemaIs = (fn, more = {}) => (seed) => { seed.atomize('lop', more.row); seed.storeSet('breed-schema', (j) => { fn(j.jsonSchema, j); return j; }); };

const LENGTHS = [['13 in', '5 in'], ['1', '2'], ['3', '4'], ['5', '6']];
const TEXTS = ['twofold', 'Thumper', 'Clover', 'Hazel'];
const CASES = {
  none: () => {},
  whole: (seed) => { for (const id of ['lop', 'dutch', 'twofold', 'g-long']) seed.atomize(id); },
  putBack: (seed) => {
    seed.atomize('lop');
    seed.storeSet('breed-schema', (j) => { j.jsonSchema.required = ['graphContext', 'word', 'cameFrom', 'installed']; return j; });
    seed.storeSet('word-schema', (j) => { j.jsonSchema.properties.word.required = ['wordTypes', 'coreMemberOf']; return j; });
  },
  misfit: schemaIs((js) => { js.properties.rabbitBreed.properties.origin.enum = ['Netherlands']; }, { row: (r) => (r.path === 'rabbitBreed.origin' ? { ...r, value: 'Belgium' } : r) }),
  unusable: schemaIs((js) => { js.properties.rabbitBreed.type = 'no such type'; }),
  value: lopIs((b) => { b.origin = 'Belgium'; b.size.paw.print = 'narrow'; }),
  added: lopIs((b) => { b.note = 'a new one'; }),
  dropped: lopIs((b) => { delete b.ears; }),
  flat: lopIs((b) => { b.size = 'big'; }),
  deep: lopIs((b) => { b.ears = { length: 'long' }; }),
  noValue: graphIs((seed) => remove(seed, seed.state.nodes.find((n) => n.props.tapestryKey === '13 in').eid)),
  noAtom: graphIs((seed) => remove(seed, eidOf(seed, 'lop:rabbitBreed.origin'))),
  noProperty: graphIs((seed) => remove(seed, eidOf(seed, 'rabbitBreed.origin'))),
  loose: graphIs((seed) => cut(seed, eidOf(seed, 'rabbitBreed.origin'), 'IS_A_PROPERTY_OF')),
  moved: graphIs((seed) => { cut(seed, eidOf(seed, 'rabbitBreed.size.length'), 'IS_A_PROPERTY_OF'); seed.link('rabbitBreed.size.length', 'IS_A_PROPERTY_OF', 'primary:rabbitBreed'); }),
  // A second property node for size takes length: its place reads as before, under a node that is not size's Atom's.
  twin: graphIs((seed) => {
    const a = seed.atomize('lop', () => null);
    const p = seed.nodes['rabbitBreed.note'];
    seed.storeSet('rabbitBreed.note', (j) => { j.property.key = 'size'; return j; });
    cut(seed, eidOf(seed, 'rabbitBreed.size.length'), 'IS_A_PROPERTY_OF');
    seed.link('rabbitBreed.size.length', 'IS_A_PROPERTY_OF', 'rabbitBreed.note');
    assert(a.length === 0 && p, 'guard: note has a property node, and lop no note');
  }),
  stray: graphIs((seed) => {
    const { state } = seed;
    state.nodes.push({ eid: state.nextEid, labels: ['Atom', 'TapestryNode'], props: { tapestryKey: 'aaaaaaaa-2222-4333-8444-555555555555' } });
    state.rels.push({ eid: state.nextEid + 1, type: TYPES.INTO, from: eidOf(seed, 'lop'), to: state.nextEid, props: {} });
    state.nextEid += 2;
  }),
  // ears is an object too, whose length has size's length's property node. Its Atom's key puts size's length's first.
  shared: (seed) => {
    const ears = { length: 'long' };
    seed.data.lop.rabbitBreed.ears = ears;
    seed.storeSet('lop', (j) => { j.rabbitBreed.ears = ears; return j; });
    seed.link('rabbitBreed.size.length', 'IS_A_PROPERTY_OF', 'rabbitBreed.ears');
    seed.atomize('lop', (r) => (r.path === 'rabbitBreed.ears.length' ? { ...r, property: 'rabbitBreed.size.length' } : r));
    seed.nodes['lop:rabbitBreed.size.length'].props.tapestryKey = '00000000-0000-4000-8000-000000000000';
  },
  twoTrees: graphIs((seed) => seed.link('rabbitBreed.origin', 'IS_A_PROPERTY_OF', 'primary:pet')),
  renamed: graphIs((seed) => seed.storeSet('rabbitBreed.origin', (j) => { j.property.key = 'homeland'; return j; })),
  // Review round 1. Pet and other pet share the key pet, and each names one field of size.
  twoKeys: (seed) => {
    for (const [c, f] of [['pet', 'weight'], ['other-pet', 'length']]) {
      seed.property(`${c}.size`, 'size', 'object', [`primary:${c}`]);
      seed.property(`${c}.size.${f}`, f, 'string', [`${c}.size`]);
      seed.storeSet(`${c}-schema`, (j) => { j.jsonSchema.properties.pet.properties.size = { type: 'object', properties: { [f]: { type: 'string' } } }; return j; });
    }
    seed.edit('double', (j) => { j.pet.size = { weight: '4 lb', length: '13 in' }; });
  },
  // Breed's node for name stands for pet's name too: alone, and beside pet's own.
  oneNode: (seed) => { seed.moveProperty('pet.name', 'primary:gauge'); seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet'); seed.edit('twofold', (j) => { j.pet.name = 'Thumper'; }); },
  oneOfTwo: (seed) => { seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet'); seed.edit('twofold', (j) => { j.pet.name = 'Thumper'; }); },
  twoLevels: (seed) => { seed.link('rabbitBreed.size.weight', 'IS_A_PROPERTY_OF', 'primary:rabbitBreed'); seed.edit('lop', (j) => { j.rabbitBreed.weight = '9 lb'; }); },
  noneAndShared: (seed) => { seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet'); seed.edit('twofold', (j) => { j.pet.name = 'Thumper'; j.pet.toy = 'ball'; }); },
  // Origin's node moves under an object inside ears, whose Atom holds a text.
  // Two concepts twofold isn't in, one with each of its keys, use its two names' property nodes the other way round.
  ...Object.fromEntries([['crossed', '0'], ['crossedToo', 'f']].map(([name, d]) => [name, (seed) => {
    seed.rekey('gauge', 'rabbitBreed');
    seed.link('pet.name', 'IS_A_PROPERTY_OF', 'primary:gauge');
    seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:other-pet');
    seed.edit('twofold', (j) => { j.pet.name = 'Thumper'; });
    seed.atomize('twofold');
    seed.nodes['twofold:pet.name'].props.tapestryKey = `${d}0000000-0000-4000-8000-000000000000`;
  }])),
  sunk: graphIs((seed) => { seed.property('rabbitBreed.ears.kind', 'kind', 'object', ['rabbitBreed.ears']); seed.moveProperty('rabbitBreed.origin', 'rabbitBreed.ears.kind'); }),
  // Review round 2. The value's node goes, and the word's field is a null, as its JSON Schema allows.
  emptied: (seed) => { seed.atomize('g-text'); remove(seed, seed.state.nodes.find((n) => n.props.tapestryKey === 'five').eid); seed.storeSet('g-text', (j) => { j.gauge.v = null; return j; }); },
  // Origin's node also sits under pairs of property nodes no concept holds: two ways up at each. Breed's own is read first, or last.
  ...Object.fromEntries([['ladder', '0'], ['ladderToo', 'f']].map(([name, d]) => [name, (seed) => { ladder(seed, 'rabbitBreed.origin', 10); firstKey(seed, 'primary:rabbitBreed', d, 7); seed.atomize('lop'); }])),
  // Breed's node for name stands for pet's name too, and twofold has no name in pet.
  oneOfItsOwn: (seed) => { seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet'); seed.atomize('twofold'); },
  // Then pet has a name too, with a node of its own that can stand nowhere else, and the same text. The text settles which
  // of the two Atoms is placed first, so there are several.
  ...Object.fromEntries(TEXTS.map((text, i) => [`choice${i}`, (seed) => {
    seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.edit('twofold', (j) => { j.rabbitBreed.name = text; j.pet.name = text; });
    seed.atomize('twofold');
  }])),
  // Size is an object in breed and a text in pet, and either node can stand in both. The text is edited after.
  ...Object.fromEntries(TEXTS.map((text, i) => [`mixed${i}`, (seed) => {
    seed.property('pet.size', 'size', 'string', ['primary:pet', 'primary:rabbitBreed']);
    seed.link('rabbitBreed.size', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.edit('twofold', (j) => { j.rabbitBreed.size = { length: '13 in' }; j.pet.size = text; });
    seed.atomize('twofold');
    seed.storeSet('twofold', (j) => { j.pet.size = 'edited'; return j; });
  }])),
  // Each of the two nodes can stand in both places, and only the values tell. Either Atom is read first.
  ...Object.fromEntries([['either', '0'], ['eitherToo', 'f']].map(([name, d]) => [name, (seed) => {
    seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.link('pet.name', 'IS_A_PROPERTY_OF', 'primary:rabbitBreed');
    seed.edit('twofold', (j) => { j.pet.name = 'Thumper'; });
    seed.atomize('twofold');
    firstKey(seed, 'twofold:pet.name', d);
  }])),
  // The same two nodes, and both names edited after, so no value tells. Breed's JSON Schema allows one of the old names alone.
  ...Object.fromEntries([['edited', '0'], ['editedToo', 'f']].map(([name, d]) => [name, (seed) => {
    seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.link('pet.name', 'IS_A_PROPERTY_OF', 'primary:rabbitBreed');
    seed.edit('twofold', (j) => { j.pet.name = 'Thumper'; });
    seed.atomize('twofold');
    firstKey(seed, 'twofold:pet.name', d);
    seed.storeSet('twofold', (j) => { j.rabbitBreed.name = 'new'; j.pet.name = 'newer'; return j; });
    seed.storeSet('breed-schema', (j) => { j.jsonSchema.properties.rabbitBreed.properties.name.enum = ['Thumper', 'new']; return j; });
  }])),
  // The same two nodes, and one of the two names edited after, on either side: the other still holds its own. The names settle
  // which of the two Atoms is placed first, so there are several.
  ...Object.fromEntries([['editBreed', 'rabbitBreed'], ['editPet', 'pet']].flatMap(([name, section]) => LENGTHS.map((_, i) => [`${name}${i}`, (seed) => {
    seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.link('pet.name', 'IS_A_PROPERTY_OF', 'primary:rabbitBreed');
    seed.edit('twofold', (j) => { j.rabbitBreed.name = `Bun ${i}`; j.pet.name = `Thumper ${i}`; });
    seed.atomize('twofold');
    seed.storeSet('twofold', (j) => { j[section].name = 'edited'; return j; });
  }]))),
  // Size is an object in breed and in pet, and either node can stand in both: what is inside tells. The lengths settle which
  // of the two Atoms is placed first, so there are several.
  ...Object.fromEntries(LENGTHS.map(([a, b], i) => [`objects${i}`, (seed) => {
    seed.property('pet.size', 'size', 'object', ['primary:pet', 'primary:rabbitBreed']);
    seed.property('pet.size.length', 'length', 'string', ['pet.size']);
    seed.link('rabbitBreed.size', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.edit('twofold', (j) => { j.rabbitBreed.size = { length: a }; j.pet.size = { length: b }; });
    seed.atomize('twofold');
  }])),
  // Two fields in each, and one of the two is edited in both: no Atom holds all of either size, but each more of its own.
  ...Object.fromEntries(LENGTHS.map(([a, b], i) => [`halves${i}`, (seed) => {
    seed.property('pet.size', 'size', 'object', ['primary:pet', 'primary:rabbitBreed']);
    seed.property('pet.size.length', 'length', 'string', ['pet.size']);
    seed.property('pet.size.weight', 'weight', 'string', ['pet.size']);
    seed.link('rabbitBreed.size', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.edit('twofold', (j) => { j.rabbitBreed.size = { length: a, weight: '4 lb' }; j.pet.size = { length: b, weight: '2 lb' }; });
    seed.atomize('twofold');
    seed.storeSet('twofold', (j) => { j.rabbitBreed.size.weight = 'heavier'; j.pet.size.weight = 'lighter'; return j; });
  }])),
  // Then both lengths are edited, so no value tells which is which. Breed's JSON Schema allows one of the old lengths alone.
  ...Object.fromEntries([['objectsEdited', '0'], ['objectsEditedToo', 'f']].map(([name, d]) => [name, (seed) => {
    seed.property('pet.size', 'size', 'object', ['primary:pet', 'primary:rabbitBreed']);
    seed.property('pet.size.length', 'length', 'string', ['pet.size']);
    seed.link('rabbitBreed.size', 'IS_A_PROPERTY_OF', 'primary:pet');
    seed.edit('twofold', (j) => { j.rabbitBreed.size = { length: '1' }; j.pet.size = { length: '2' }; });
    seed.atomize('twofold');
    firstKey(seed, 'twofold:pet.size', d);
    seed.storeSet('twofold', (j) => { j.rabbitBreed.size.length = 'new'; j.pet.size.length = 'newer'; return j; });
    seed.storeSet('breed-schema', (j) => { j.jsonSchema.properties.rabbitBreed.properties.size.properties.length.enum = ['1', 'new']; return j; });
  }])),
  // Nine pairs lead from size's length up to a list of breed's, which the check doesn't look under: more places than the read
  // follows for a field the word doesn't have. The list is met first, or last.
  ...Object.fromEntries([['listed', '0'], ['listedToo', 'f']].map(([name, d]) => [name, (seed) => {
    seed.property('rabbitBreed.tags', 'tags', 'array', ['primary:rabbitBreed']);
    seed.storeSet('breed-schema', (j) => { j.jsonSchema.properties.rabbitBreed.properties.tags = { type: 'array' }; return j; });
    ladder(seed, 'rabbitBreed.size.length', 9);
    seed.link('top8', 'IS_A_PROPERTY_OF', 'rabbitBreed.tags');
    firstKey(seed, 'rabbitBreed.tags', d, 9);
    seed.atomize('lop');
  }])),
  // A box has a lid, and the lid a box, a text. Since then the inner box's node stands beside the outer one's too, over the
  // lid: two ways lead to the lid, and on one of them the inner box has been met already.
  ...Object.fromEntries([['around', '0'], ['aroundToo', 'f']].map(([name, d]) => [name, (seed) => {
    seed.property('rabbitBreed.box', 'box', 'object', ['primary:rabbitBreed']);
    seed.property('rabbitBreed.box.lid', 'lid', 'object', ['rabbitBreed.box']);
    seed.property('rabbitBreed.box.lid.box', 'box', 'string', ['rabbitBreed.box.lid']);
    seed.edit('lop', (j) => { j.rabbitBreed.box = { lid: { box: 'oak' } }; });
    seed.atomize('lop');
    firstKey(seed, 'rabbitBreed.box.lid.box', d, 8);
    seed.link('rabbitBreed.box.lid.box', 'IS_A_PROPERTY_OF', 'primary:rabbitBreed');
    seed.link('rabbitBreed.box.lid', 'IS_A_PROPERTY_OF', 'rabbitBreed.box.lid.box');
  }])),
  // Origin's node belongs to gauge now, a concept lop isn't in.
  elsewhere: graphIs((seed) => seed.moveProperty('rabbitBreed.origin', 'primary:gauge')),
  // Origin's node is under groups of four nodes alone, with more ways up than any read could follow.
  endless: graphIs((seed) => { cut(seed, eidOf(seed, 'rabbitBreed.origin'), 'IS_A_PROPERTY_OF'); ladder(seed, 'rabbitBreed.origin', 16, [...'abcd']); }),
  deepest: (seed) => {
    const at = Array.from({ length: 24 }, (_, i) => `d${i}`);
    at.forEach((name, i) => seed.property(['rabbitBreed', ...at.slice(0, i + 1)].join('.'), name, i === 23 ? 'string' : 'object', [i ? ['rabbitBreed', ...at.slice(0, i)].join('.') : 'primary:rabbitBreed']));
    seed.edit('lop', (j) => { j.rabbitBreed.d0 = at.slice(1).reduceRight((inner, name) => ({ [name]: inner }), 'deep'); });
    seed.atomize('lop');
  },
  // One property node, x, stands at 128 places of breed's tree, within what the check takes, though the ways up from it are
  // thousands of steps: twenty nodes one under another, then seven pairs, each under both nodes of the pair above. Lop has
  // it at one place, which is read first, or last.
  ...Object.fromEntries([['wide', '0'], ['wideToo', 'f']].map(([name, d]) => [name, (seed) => {
    const names = [...Array(20).fill('c'), ...Array(7).fill('l')];
    let level = ['primary:rabbitBreed'];
    let its = 'rabbitBreed'; // the word's own way down: a property node's id is its field's path
    names.forEach((name, i) => {
      its = `${its}.${name}`;
      seed.property(its, name, 'object', level);
      if (name === 'l') { seed.property(`r${i}`, 'r', 'object', level); firstKey(seed, its, d, i % 10); }
      level = name === 'l' ? [its, `r${i}`] : [its];
    });
    seed.property(`${its}.x`, 'x', 'string', level);
    seed.edit('lop', (j) => { j.rabbitBreed.c = names.slice(1).reduceRight((inner, k) => ({ [k]: inner }), { x: 'far down' }); });
    seed.atomize('lop');
  }])),
  noData: (seed) => seed.storeSet('g-text', (j) => ({ graphContext: j.graphContext })),
  noDataButWord: (seed) => seed.storeSet('g-text', (j) => ({ graphContext: j.graphContext, word: { wordTypes: ['word', 'gauge'], coreMemberOf: [] } })),
  // A `word` that holds only word types beside a section with data: no field of its own. One that is an empty object is a field.
  onlyTypes: (seed) => { seed.edit('lop', (j) => { delete j.word; }); seed.atomize('lop'); seed.storeSet('lop', (j) => ({ ...j, word: { wordTypes: ['word', 'rabbitBreed'], coreMemberOf: [] } })); },
  emptyWord: (seed) => seed.storeSet('g-text', (j) => ({ ...j, word: {} })),
  circle: graphIs((seed) => seed.link('lop:rabbitBreed.size.paw', TYPES.INTO, 'lop:rabbitBreed.size')),
  noJson: (seed) => { seed.atomize('lop'); seed.entries.splice(seed.entries.findIndex(([k]) => k === seed.keys.lop), 1); },
  both: (seed) => seed.storeSet('lop', (j) => { Object.assign(j.rabbitBreed, { ears: 5, origin: '', note: seed.keys.lop, name: ['a', 5, ''] }); return j; }),
};
const READS = Object.fromEntries(Object.keys(CASES).map((c) => [c, ['lop']]));
READS.whole = ['lop', 'dutch', 'twofold', 'g-long', 'burrow'];
READS.twoKeys = ['double'];
READS.oneNode = ['twofold', 'lop'];
READS.crossed = ['twofold'];
READS.crossedToo = ['twofold'];
READS.oneOfTwo = ['twofold'];
READS.noneAndShared = ['twofold'];
for (const name of ['oneOfItsOwn', 'either', 'eitherToo', 'edited', 'editedToo', 'objectsEdited', 'objectsEditedToo', ...TEXTS.flatMap((_, i) => [`choice${i}`, `mixed${i}`]), ...LENGTHS.flatMap((_, i) => [`objects${i}`, `halves${i}`, `editBreed${i}`, `editPet${i}`])]) READS[name] = ['twofold'];
READS.emptied = ['g-text'];
READS.noData = ['g-text'];
READS.noDataButWord = ['g-text'];
READS.emptyWord = ['g-text'];
READS.none = ['lop', 'burrow', 'loose', 'section-text', ...A.GAUGES.map(([id]) => id)];

let ALL = null;
let RAN = null;
/** Every test waits for the cases, which run once. */
const test = (name, fn) => suite.test(name, async () => {
  if (!ALL) {
    ALL = A.runScenes(Object.fromEntries(Object.entries(CASES).map(([name, before]) => [name, {
      before,
      requests: (keys) => READS[name].map((id) => ({ id, method: 'GET', url: `${ROUTE}?${new URLSearchParams({ node: keys[id], pov: 'everyone' })}`, caller: 'owner' })),
    }])));
  }
  RAN = await ALL;
  return fn();
});
function ok(at) {
  const r = RAN.req(at);
  assert(r.status === 200 && r.body && r.body.data, `guard: ${at} answers 200; got ${r.status} ${show(r.body).slice(0, 500)}`);
  return r.body.data;
}
function atoms(at) {
  const d = ok(at);
  assert(d.atoms && 'count' in d.atoms && 'match' in d.atoms && 'fits' in d.atoms, `${at}: the answer has \`atoms\`, { count, match, fits } (${ADR} Decision 4); it has ${show(Object.keys(d))}`);
  return d.atoms;
}
function matchIs(at, want) {
  const { match } = atoms(at);
  const full = { outcome: 'fails', cause: 'differs', unplaced: 0, differences: [], ...want };
  assert(match && same({ outcome: match.outcome, cause: match.cause, unplaced: match.unplaced, differences: match.differences }, full), `${at}: match is ${show(full)}; got ${show(match)}`);
}
const PASSES = { outcome: 'passes', cause: null, unplaced: 0, differences: [] };
function textValues(at) {
  const t = ok(at).data.textValues;
  assert(t && Array.isArray(t.causes), `${at}: the answer has data.textValues, { outcome, causes } (${ADR} Decision 4); data has ${show(Object.keys(ok(at).data))}`);
  return { outcome: t.outcome, causes: t.causes.map((c) => ({ cause: c.cause, fields: c.fields })) };
}

// ── its Atoms ──

test('RA1 [AC5]: a word with no Atoms, one that can be reduced (lop) and one that can\'t (g-number), has count 0, and match and fits null', () => {
  for (const id of ['lop', 'g-number']) assert(same(atoms(`none/${id}`), { count: 0, match: null, fits: null }), `${id}: want count 0, match and fits null; got ${show(atoms(`none/${id}`))}`);
  assert(atoms('whole/burrow').count === 0, 'burrow, a value of dutch\'s Atoms and an element of pet, has no Atoms of its own');
});

test('RA2 [AC5]: with its Atoms as they were made, the count is the number of its fields, an object counted with those in it; the JSON rebuilt from them matches; and it fits each of the word\'s JSON Schemas, two for lop and three for twofold', () => {
  const { seed } = RAN.scenes.whole;
  for (const id of ['lop', 'dutch', 'twofold', 'g-long']) {
    const x = atoms(`whole/${id}`);
    assert(x.count === A.fieldsOf(seed, id).length, `${id}: count ${A.fieldsOf(seed, id).length}; got ${x.count}`);
    matchIs(`whole/${id}`, PASSES);
    const total = ok(`whole/${id}`).schemas.length;
    assert(total === (id === 'twofold' ? 3 : 2), `guard: ${id} has its JSON Schemas; got ${total}`);
    const { checks, ...fits } = x.fits;
    assert(same(fits, { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total }) && checks.length === total, `${id}: fits passes over ${total}; got ${show(x.fits).slice(0, 400)}`);
    assert(checks.every((c) => c.outcome === 'passes' && c.schema && c.concept), `${id}: each check names its JSON Schema and concept, as the word page's do; got ${show(checks).slice(0, 400)}`);
  }
});

test('RA3 [AC5]: its Atoms don\'t count toward the answer at the top: lop, edited, still can be reduced, 0 of 18, though its Atoms differ. Every member the answer had is still there', () => {
  assert(atoms('value/lop').match.outcome === 'fails', 'guard: they differ');
  assert(same(ok('value/lop').reducible, { outcome: 'passes', notPassing: 0, total: 18 }), `reducible is passes, 0 of 18; got ${show(ok('value/lop').reducible)}`);
  const lacking = ['node', 'pov', 'json', 'reducible', 'word', 'data', 'schemas'].filter((k) => !(k in ok('value/lop')));
  assert(lacking.length === 0, `the answer lacks ${show(lacking)}`);
});

test('RA4 [AC5]: when a JSON Schema asks for graphContext, cameFrom, installed, word.wordTypes or word.coreMemberOf, the rebuilt JSON still fits: they are put back from the word\'s Tapestry JSON', () => {
  assert(ok('putBack/lop').reducible.outcome === 'passes', `guard: lop itself fits; got ${show(ok('putBack/lop').word)}`);
  const { fits } = atoms('putBack/lop');
  assert(fits.outcome === 'passes' && fits.failing === 0, `fits passes; got ${show(fits).slice(0, 500)}`);
  matchIs('putBack/lop', PASSES);
});

test('RA5 [AC5]: an Atom that holds Belgium where the JSON Schema allows Netherlands only: the word fits it, and the rebuilt JSON doesn\'t, 1 of 2. With a JSON Schema that can\'t be used, 1 of 2 could not be checked', () => {
  assert(ok('misfit/lop').word.outcome === 'passes', 'guard: lop itself fits');
  for (const [at, want] of [['misfit/lop', { outcome: 'fails', cause: 'schemas', failing: 1, unchecked: 0, total: 2 }], ['unusable/lop', { outcome: 'unchecked', cause: 'schemas', failing: 0, unchecked: 1, total: 2 }]]) {
    const { checks, ...fits } = atoms(at).fits;
    assert(same(fits, want), `${at}: fits is ${show(want)}; got ${show(fits)}`);
  }
  const bad = atoms('misfit/lop').fits.checks.filter((c) => c.outcome === 'fails');
  assert(bad.length === 1 && bad[0].findings.some((f) => f.path === 'rabbitBreed.origin'), `the failing check names rabbitBreed.origin; got ${show(bad).slice(0, 400)}`);
});

test('RA6 [AC6]: after an edit of the word, each field that differs is named, in path order: one with another value, one in an object two levels down; one the word has now and its Atoms don\'t; one they have and the word doesn\'t', () => {
  matchIs('value/lop', { differences: [only('rabbitBreed.origin', null), only('rabbitBreed.size.paw.print', null)] });
  matchIs('added/lop', { differences: [only('rabbitBreed.note', 'word')] });
  matchIs('dropped/lop', { differences: [only('rabbitBreed.ears', 'atoms')] });
});

test('RA7 [AC6]: size, an object with four fields in it, is a text now: it is named as different, and the fields it had as only in its Atoms. Ears, a text, is an object now: it is named as different, and the field in it as only in this node', () => {
  matchIs('flat/lop', { differences: [only('rabbitBreed.size', null), ...['length', 'paw', 'paw.print', 'weight'].map((f) => only(`rabbitBreed.size.${f}`, 'atoms'))] });
  matchIs('deep/lop', { differences: [only('rabbitBreed.ears', null), only('rabbitBreed.ears.length', 'word')] });
});

test('RA8 [AC6]: a value node that is gone leaves its Atom with no value, so the field differs; an Atom that is gone leaves its field only in this node', () => {
  matchIs('noValue/lop', { differences: [only('rabbitBreed.size.length', null)] });
  matchIs('noAtom/lop', { differences: [only('rabbitBreed.origin', 'word')] });
  assert(atoms('noAtom/lop').count === 9, `nine Atoms are left; got ${atoms('noAtom/lop').count}`);
});

test('RA9 [AC6]: an Atom whose property node is deleted, or no longer reaches the primary property, or has no place inside the object of the Atom above it, doesn\'t say its field: it is counted in unplaced, and its field is only in this node', () => {
  for (const [name, field] of [['noProperty', 'rabbitBreed.origin'], ['loose', 'rabbitBreed.origin'], ['moved', 'rabbitBreed.size.length']]) {
    matchIs(`${name}/lop`, { unplaced: 1, differences: [only(field, 'word')] });
    assert(atoms(`${name}/lop`).count === 10, `${name}: the Atom is still counted; got ${atoms(`${name}/lop`).count}`);
  }
});

test('RA9b [AC6; Amendment 1, point 1]: when size\'s length moves under another property node for size, its place is still inside size, so it matches. An Atom with no property node is unplaced, and though every field matches, the word and its Atoms differ', () => {
  matchIs('twin/lop', PASSES);
  matchIs('stray/lop', { unplaced: 1, differences: [] });
});

test('RA17 [AC5]: a property node that stands under both size and ears, and one in the property trees of both breed and pet: each Atom is read at the place the word has it, and all match', () => {
  assert(atoms('shared/lop').count === 11, `guard: eleven Atoms, ears an object; got ${atoms('shared/lop').count}`);
  matchIs('shared/lop', PASSES);
  matchIs('twoTrees/lop', PASSES);
});

test('RA10 [AC6]: a property node that says it stands for homeland now, not origin: origin is only in this node and homeland only in its Atoms', () => {
  matchIs('renamed/lop', { differences: [only('rabbitBreed.homeland', 'atoms'), only('rabbitBreed.origin', 'word')] });
});

test('RA11 [AC6]: Atoms joined in a circle: the read ends, and counts each once', () => {
  assert(atoms('circle/lop').count === 10, `ten Atoms; got ${atoms('circle/lop').count}`);
});

test('RA12 [AC6]: a word with Atoms and no Tapestry JSON: they are counted, and match and fits could not be checked', () => {
  const x = atoms('noJson/lop');
  assert(x.count === 10 && [x.match, x.fits].every((r) => r.outcome === 'unchecked' && r.cause === 'blocked'), `count 10, both could not be checked, cause blocked; got ${show(x).slice(0, 400)}`);
  assert(same(x.match.differences, []), `no field is said to differ; got ${show(x.match.differences)}`);
});

// ── review round 1: the check and the write go by one rule ──

test('RA18 [AC8; Amendment 1, point 1]: double\'s two concepts share the key pet, and each names one field of the object size: it can be reduced', () => {
  const d = ok('twoKeys/double');
  assert(d.reducible.outcome === 'passes' && d.data.propertyNodes.outcome === 'passes', `double can be reduced; got ${show([d.reducible, d.data.propertyNodes])}`);
});

test('RA19 [AC8; Amendment 1, point 2]: one property node for two of the word\'s fields: "Every field has a property node" fails, cause shared, and names both, whether they are in two sections or at two levels, and when one of them has a node of its own beside it. A word with one of the two fields passes. A field with no node comes first', () => {
  const row = (at) => { const { outcome, cause, fields } = ok(at).data.propertyNodes; return { outcome, cause, fields }; };
  const shared = (...fields) => ({ outcome: 'fails', cause: 'shared', fields });
  for (const [at, want] of [
    ['oneNode/twofold', shared('pet.name', 'rabbitBreed.name')], ['twoLevels/lop', shared('rabbitBreed.size.weight', 'rabbitBreed.weight')],
    ['oneOfTwo/twofold', shared('pet.name', 'rabbitBreed.name')], ['oneNode/lop', { outcome: 'passes', cause: null, fields: [] }],
    ['noneAndShared/twofold', { outcome: 'fails', cause: 'no-node', fields: ['pet.toy'] }],
  ]) assert(same(row(at), want), `${at}: want ${show(want)}; got ${show(row(at))}`);
  assert(ok('oneNode/twofold').reducible.outcome === 'fails', 'so the word can\'t be reduced');
});

test('RA20 [AC6; Amendment 1, point 1]: after origin\'s property node moves under an object inside ears, whose Atom holds a text, the read answers: origin\'s Atom doesn\'t say its field, and origin is only in this node', () => {
  matchIs('sunk/lop', { unplaced: 1, differences: [only('rabbitBreed.origin', 'word')] });
});

test('RA21 [AC6; Amendment 1, point 1]: a word\'s own concepts say where its Atoms stand: where two concepts it isn\'t in use its property nodes the other way round, its Atoms match it, whichever is read first', () => {
  for (const s of ['crossed', 'crossedToo']) {
    const { propertyNodes } = ok(`${s}/twofold`).data;
    assert(propertyNodes.outcome === 'passes', `guard: no two of its fields share a property node; got ${show(propertyNodes)}`);
    matchIs(`${s}/twofold`, { outcome: 'passes', cause: null });
  }
});

// ── review round 2 ──

test('RA22 [AC6; Amendment 2, point 1]: when a value\'s node is gone and the word\'s field is a null, they still differ: the Atom holds nothing, and no JSON rebuilt from it has the null', () => {
  matchIs('emptied/g-text', { differences: [only('gauge.v', null)] });
});

test('RA23 [AC8; Amendment 2, point 4]: other trees over a property node don\'t hide where the word\'s own concept puts it: with ten pairs of nodes over origin\'s, or 128 places in breed\'s own tree for one node, or nine pairs up to a list, which the check doesn\'t look under, the word can be reduced and its Atoms match, whichever way is read first', () => {
  for (const s of ['ladder', 'ladderToo', 'wide', 'wideToo', 'listed', 'listedToo']) {
    assert(ok(`${s}/lop`).data.propertyNodes.outcome === 'passes', `guard: ${s}: every field has a property node; got ${show(ok(`${s}/lop`).data.propertyNodes)}`);
    matchIs(`${s}/lop`, PASSES);
  }
});

test('RA24 [AC6; Amendment 2, point 4]: an Atom that can stand in several places goes where the word has a field; where another Atom can stand there alone, it leaves that place; and where only the values tell, it goes to its own value, an object\'s Atom to the object that holds most of what is in it, so a field that was edited is the only one that differs. Where nothing tells, the answer is the same whichever Atom is read first', () => {
  for (const s of ['oneOfItsOwn', ...TEXTS.map((_, i) => `choice${i}`), 'either', 'eitherToo']) matchIs(`${s}/twofold`, PASSES);
  TEXTS.forEach((_, i) => matchIs(`mixed${i}/twofold`, { differences: [only('pet.size', null)] }));
  LENGTHS.forEach((_, i) => matchIs(`objects${i}/twofold`, PASSES));
  LENGTHS.forEach((_, i) => matchIs(`halves${i}/twofold`, { differences: [only('pet.size.weight', null), only('rabbitBreed.size.weight', null)] }));
  LENGTHS.forEach((_, i) => {
    matchIs(`editBreed${i}/twofold`, { differences: [only('rabbitBreed.name', null)] });
    matchIs(`editPet${i}/twofold`, { differences: [only('pet.name', null)] });
  });
  matchIs('edited/twofold', { differences: [only('pet.name', null), only('rabbitBreed.name', null)] });
  for (const pair of [['edited', 'editedToo'], ['objectsEdited', 'objectsEditedToo']]) {
    const [a, b] = pair.map((s) => { const { match, fits } = atoms(`${s}/twofold`); return { match, fits: fits.outcome, checks: fits.checks.map((c) => [c.concept.name, c.outcome, c.cause]) }; });
    assert(same(a, b), `${pair[0]}: the same answer, whichever Atom's key sorts first; got ${show(a)} and ${show(b)}`);
  }
});

test('RA25 [AC6]: a property node that belongs to another concept now, one lop isn\'t in: its Atom says a field there, which is only in its Atoms', () => {
  matchIs('elsewhere/lop', { differences: [only('gauge.origin', 'atoms'), only('rabbitBreed.origin', 'word')] });
});

test('RA26 [AC6]: the read ends however many ways lead up from a property node, and it goes as deep as a property tree may: a field 25 levels down matches. It goes around a circle of property nodes as far as the word\'s own data does', () => {
  matchIs('endless/lop', { unplaced: 1, differences: [only('rabbitBreed.origin', 'word')] });
  matchIs('deepest/lop', PASSES);
  for (const s of ['around', 'aroundToo']) matchIs(`${s}/lop`, PASSES);
});

test('RA27 [AC8; Amendment 2, point 5]: a word whose Tapestry JSON holds only what the graph rebuilds, its word types among it, has no data to make Atoms of: "Every value can be a value node" fails, cause no-data, with no field to name, so it can\'t be reduced. Beside other data, a word section with only word types is no field, and the word can be reduced; an empty one is a field, not-text', () => {
  for (const at of ['noData/g-text', 'noDataButWord/g-text']) {
    const t = textValues(at);
    assert(same(t, { outcome: 'fails', causes: [{ cause: 'no-data', fields: [] }] }), `${at}: fails, no-data; got ${show(t)}`);
    assert(ok(at).reducible.outcome === 'fails', `${at}: so it can't be reduced; got ${show(ok(at).reducible)}`);
  }
  assert(textValues('onlyTypes/lop').outcome === 'passes' && ok('onlyTypes/lop').reducible.outcome === 'passes', `onlyTypes: it can be reduced; got ${show(ok('onlyTypes/lop').reducible)}`);
  matchIs('onlyTypes/lop', PASSES);
  assert(same(textValues('emptyWord/g-text'), { outcome: 'fails', causes: [{ cause: 'not-text', fields: ['word'] }] }), `emptyWord: fails, not-text, word; got ${show(textValues('emptyWord/g-text'))}`);
});

// ── the sixth row about its data ──

test('RA13 [AC8]: a text passes, one of 1,978 bytes too. A number, 0, true, false, a null, an empty text, an empty object, the text {} and a section that is a text fail, cause not-text. The word\'s own key, its tag\'s and a change entry\'s fail, cause taken-key. Each names its field', () => {
  const NOT = ['g-number', 'g-zero', 'g-true', 'g-false', 'g-null', 'g-empty', 'g-object', 'g-keyless'];
  const TAKEN = ['g-own', 'g-tag', 'g-change'];
  for (const [id] of A.GAUGES) {
    const cause = NOT.includes(id) ? 'not-text' : TAKEN.includes(id) ? 'taken-key' : null;
    const want = cause ? { outcome: 'fails', causes: [{ cause, fields: ['gauge.v'] }] } : { outcome: 'passes', causes: [] };
    assert(same(textValues(`none/${id}`), want), `${id}: want ${show(want)}; got ${show(textValues(`none/${id}`))}`);
  }
  assert(same(textValues('none/section-text'), { outcome: 'fails', causes: [{ cause: 'not-text', fields: ['rabbitBreed'] }] }), `a section that is a text is named by its key; got ${show(textValues('none/section-text'))}`);
});

test('RA14 [AC8]: a word that fails for both reasons gives both, not-text first, each with its fields in path order; a field that is a list, and what the list holds, is noLists\' to name', () => {
  const want = { outcome: 'fails', causes: [{ cause: 'not-text', fields: ['rabbitBreed.ears', 'rabbitBreed.origin'] }, { cause: 'taken-key', fields: ['rabbitBreed.note'] }] };
  assert(same(ok('both/lop').data.noLists.fields, ['rabbitBreed.name']), 'guard: name is the list');
  assert(same(textValues('both/lop'), want), `want ${show(want)}; got ${show(textValues('both/lop'))}`);
});

test('RA15 [AC8]: the row counts: lop passes 0 of 18, with two JSON Schemas; g-number fails 1 of 18, for this row alone; loose, with no Tapestry JSON, could not be checked for it, cause blocked, and names no field', () => {
  textValues('none/lop');
  assert(same(ok('none/lop').reducible, { outcome: 'passes', notPassing: 0, total: 18 }), `lop: passes, 0 of 18; got ${show(ok('none/lop').reducible)}`);
  assert(same(ok('none/g-number').reducible, { outcome: 'fails', notPassing: 1, total: 18 }), `g-number: fails, 1 of 18; got ${show(ok('none/g-number').reducible)}`);
  assert(same(textValues('none/loose'), { outcome: 'unchecked', causes: [{ cause: 'blocked', fields: [] }] }), `loose: blocked; got ${show(textValues('none/loose'))}`);
  const { data, word, reducible } = ok('none/loose');
  const rows = [word, ...['structure', 'propertyNodes', 'noLists', 'keyLengths', 'textValues'].map((k) => data[k])];
  assert(reducible.total === 6 && reducible.notPassing === rows.filter((r) => r.outcome !== 'passes').length, `loose: six rows, those that don't pass counted; got ${show(reducible)}`);
});

test('RA16 [AC5]: it is a read: with Atoms to rebuild it opens no transaction, and the graph and the store are as they were', () => {
  const { scenes, storeBefore, storeAfter } = RAN;
  for (const at of ['whole/lop', 'value/lop', 'circle/lop']) assert(atoms(at).count > 0, `guard: ${at} has Atoms to rebuild`);
  for (const [name, { before, after }] of Object.entries(scenes)) {
    assert(show([before.nodes, before.rels]) === show([after.nodes, after.rels]), `${name}: the graph is as it was`);
    assert(after.log.some((x) => x.call === 'read') && !after.log.some((x) => x.call === 'begin'), `${name}: it reads, and opens no transaction`);
  }
  assert(same(storeBefore, storeAfter), 'the store is as it was');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
