'use strict';
/**
 * graph describe-atoms: for each concept a word belongs to, every property with the word's Atom for it, the Atom it would
 * get, or why there is none. The word page's tab "Graphical View" draws it. Run by test/operations.test.js.
 *
 *   Story: engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.md (AC2, AC4 to AC8)
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0003-one-read-places-a-words-atoms.md (Decisions 1 to 3)
 *   Plan:  engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.test-plan.md (DA1 to DA19)
 *
 * Stack-free: every statement runs on the Cypher engine, over test/helpers/atomsGraph.js's graph. A scene is one graph
 * with one change. `holland` gives that graph a word shaped like Holland Lop: six fields in one concept, three in *word*,
 * and a *word* property tree that also has description, wordTypes and coreMemberOf.
 *
 *   DA1   [AC2, AC4]  a word with Atoms: each concept has the Atoms of its own tree, at their fields, with their values
 *   DA2   [AC2]  the Holland Lop shape: nine Atoms, six for one concept and three for the other
 *   DA3   [AC2]  the concepts come in the order of "Seen from"
 *   DA4   [AC2]  two concepts with one key: an Atom is in the one whose tree holds its property node, and in no other
 *   DA5   [AC2]  a property node in two concepts' trees: its Atom is in both, each at its own place
 *   DA6   [AC5]  a word with none: each field that could have an Atom has a proposed one
 *   DA7   [AC5]  what is proposed is what create-atoms then makes: the same fields, property nodes and values
 *   DA8   [AC5]  a word that can't be reduced still gets the ones it could have
 *   DA9   [AC5]  an instance with none of what Atoms need still proposes them
 *   DA10  [AC6]  each reason a property has no Atom, and the first that holds is the one given
 *   DA11  [AC6]  what is inside a list, or inside an object that isn't filled, takes that one's reason
 *   DA12  [AC6]  a field with no property node comes last, with no property
 *   DA13  [AC7]  after an edit: the Atoms as they are, differs on the ones that do, nothing proposed
 *   DA14  [AC7]  Atoms that say no field are counted, and are in no concept
 *   DA15  [AC3]  the sets on the way from each concept's superset to the word, each once, and no other set
 *   DA16  [AC8]  a concept with no property tree, or one too large, says so
 *   DA17  [AC8]  it is a read: no transaction, the graph and the store as before; who may call it; unknown-node
 *   DA19  [AC6]  two property nodes for one field, and one that doesn't say its field
 *   DA20 to DA23   found in review: data that can't be read, a property under two nodes for one field, a dot in a name,
 *                  and a long list
 *   DA18  the command, the catalog's row and count, the CLI skill, and the two older answers unchanged
 *
 * EXPECTED before the story is built: every test FAILS, since the operation doesn't exist.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const A = require('../../helpers/atomsGraph');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, assert, show } = S;
const suite = S.makeSuite('operations: graph describe-atoms');
const { run } = suite;
const DECL = path.join(ROOT, 'src/operations/catalog/graph/describe-atoms.js');
const ADR = 'ADR node-reduction-verdict/0003';
const OP = (name) => `/api/tapestry/graph/${name}`;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byPath = (a, b) => (String(a.path) < String(b.path) ? -1 : String(a.path) > String(b.path) ? 1 : 0);
const get = (id, op, node, caller = 'owner') => ({ id, method: 'GET', url: `${OP(op)}?${new URLSearchParams({ node, pov: 'everyone' })}`, caller });
const describe = (id, node, caller) => get(id, 'describe-atoms', node, caller);
const make = (id, node) => ({ id, method: 'POST', url: OP('create-atoms'), caller: 'owner', body: { node } });
const reads = (...ids) => (keys) => ids.map((id) => describe(id, keys[id]));
const cut = (seed, id, type) => { seed.state.rels = seed.state.rels.filter((r) => !(r.type === type && r.from === seed.nodes[id].eid)); };

/** The three further properties *word*'s tree has on a real instance. */
const wordTree = (seed) => {
  seed.property('word.description', 'description', 'string', ['primary:word']);
  seed.property('word.wordTypes', 'wordTypes', 'array', ['primary:word']);
  seed.property('word.coreMemberOf', 'coreMemberOf', 'array', ['primary:word']);
};
/** Lop, shaped as Holland Lop is: six fields of its own concept, all texts, and slug, name and title in `word`. */
const LOP = { name: 'Holland Lop', origin: 'holland-lop', ears: 'The Holland Lop in our rabbit breeds', note: 'tapestry:f7acfc0b', bTag: '39999:81b2ba84', bTagType: 'pointer' };
const holland = (seed) => {
  wordTree(seed);
  for (const f of ['bTag', 'bTagType']) seed.property(`rabbitBreed.${f}`, f, 'string', ['primary:rabbitBreed']);
  seed.edit('lop', (j) => { j.rabbitBreed = { ...LOP }; j.word = { ...j.word, slug: 'breed--holland-lop', name: 'breed: Holland Lop', title: 'Breed: Holland Lop' }; });
};
/** Another tree than its JSON Schema's is no matter here: only the word's data and the trees decide the places. */
const SCENES = {
  whole: { before: (seed) => { for (const id of ['lop', 'dutch', 'twofold']) seed.atomize(id); }, requests: (k) => [...reads('lop', 'dutch', 'twofold')(k), get('lop-order', 'list-validation-nodes', k.lop), get('twofold-order', 'list-validation-nodes', k.twofold)] },
  holland: { before: (seed) => { holland(seed); seed.atomize('lop'); }, requests: reads('lop') },
  hollandPlan: { before: holland, requests: reads('lop') },
  twoKeys: {
    before: (seed) => {
      for (const [c, f] of [['pet', 'weight'], ['other-pet', 'length']]) {
        seed.property(`${c}.size`, 'size', 'object', [`primary:${c}`]);
        seed.property(`${c}.size.${f}`, f, 'string', [`${c}.size`]);
        seed.storeSet(`${c}-schema`, (j) => { j.jsonSchema.properties.pet.properties.size = { type: 'object', properties: { [f]: { type: 'string' } } }; return j; });
      }
      seed.edit('double', (j) => { j.pet.size = { weight: '4 lb', length: '13 in' }; });
    },
    requests: (k) => [describe('plan', k.double), make('make', k.double), describe('made', k.double)],
  },
  inBoth: { before: (seed) => { seed.moveProperty('pet.name', 'primary:gauge'); seed.link('rabbitBreed.name', 'IS_A_PROPERTY_OF', 'primary:pet'); seed.atomize('twofold'); }, requests: reads('twofold') },
  plan: { requests: reads('lop', 'burrow', 'g-number', 'g-text', 'g-zero', 'g-empty', 'g-own', 'g-tag', 'g-change', 'g-long', 'section-text', 'loose') },
  ...Object.fromEntries(['lop', 'dutch', 'twofold', 'double', 'g-long'].map((id) => [`then-${id}`, { requests: (k) => [describe('plan', k[id]), make('make', k[id]), describe('made', k[id])] }])),
  // 990 letters of two bytes each: 1,980 bytes, two over what a value node's key can hold.
  tooLong: { before: (seed) => seed.edit('g-text', (j) => { j.gauge.v = 'é'.repeat(990); }), requests: reads('g-text') },
  bare: { options: { missing: ['atom', 'tapestry-value', ...Object.values(A.TYPES)] }, requests: reads('lop') },
  // Origin is a list, ears a number, note is taken, and size isn't there. The tree has a list with a property inside it.
  reasons: {
    before: (seed) => {
      wordTree(seed);
      seed.property('rabbitBreed.tags', 'tags', 'array', ['primary:rabbitBreed']);
      seed.property('rabbitBreed.tags.label', 'label', 'string', ['rabbitBreed.tags']);
      seed.edit('lop', (j) => { Object.assign(j.rabbitBreed, { origin: ['a', 'b'], ears: 5, note: seed.keys.lop, tags: [{ label: 'x' }] }); delete j.rabbitBreed.size; });
    },
    requests: reads('lop'),
  },
  noNode: { before: (seed) => { cut(seed, 'rabbitBreed.origin', 'IS_A_PROPERTY_OF'); cut(seed, 'rabbitBreed.size', 'IS_A_PROPERTY_OF'); }, requests: reads('lop') },
  edited: {
    before: (seed) => {
      seed.atomize('lop');
      seed.storeSet('lop', (j) => { j.rabbitBreed.origin = 'Belgium'; j.rabbitBreed.note = 'a new one'; delete j.rabbitBreed.ears; j.rabbitBreed.size.paw = 'flat'; return j; });
    },
    requests: reads('lop'),
  },
  unplaced: { before: (seed) => { seed.atomize('lop'); cut(seed, 'rabbitBreed.origin', 'IS_A_PROPERTY_OF'); }, requests: reads('lop') },
  // Origin's node belongs to gauge now, a concept lop isn't in.
  elsewhere: { before: (seed) => { seed.atomize('lop'); seed.moveProperty('rabbitBreed.origin', 'primary:gauge'); }, requests: reads('lop') },
  // A second node for origin, and one that doesn't say which field it stands for.
  twins: {
    before: (seed) => {
      seed.property('rabbitBreed.origin-too', 'origin', 'string', ['primary:rabbitBreed']);
      seed.property('rabbitBreed.mute', 'x', 'string', ['primary:rabbitBreed']);
      seed.storeSet('rabbitBreed.mute', () => ({ property: {} }));
    },
    requests: reads('lop'),
  },
  noJson: { before: (seed) => { seed.atomize('lop'); seed.entries.splice(seed.entries.findIndex(([k]) => k === seed.keys.lop), 1); }, requests: reads('lop') },
  // Lop is in the superset, in dwarfs, under lops, and in a set under both lops and lagomorphs. Giants and what is in it don't hold it.
  sets: {
    before: (seed) => {
      seed.set('lops', ['breed-superset']);
      seed.set('lagomorphs', ['breed-superset']);
      seed.set('dwarfs', ['lops']);
      seed.set('pets-too', ['lops', 'lagomorphs']);
      seed.set('giants', ['breed-superset']);
      seed.set('very-large', ['giants']);
      seed.link('dwarfs', 'HAS_ELEMENT', 'lop');
      seed.link('pets-too', 'HAS_ELEMENT', 'lop');
      seed.link('very-large', 'HAS_ELEMENT', 'dutch');
      // A circle of sets must not keep it going.
      seed.link('dwarfs', 'IS_A_SUPERSET_OF', 'lops');
    },
    requests: reads('lop'),
  },
  noTree: { before: (seed) => { cut(seed, 'primary:pet', 'IS_THE_PRIMARY_PROPERTY_FOR'); seed.atomize('burrow'); }, requests: reads('burrow') },
  tooLarge: {
    // Eleven pairs, each under both of the pair above: 4,094 places, over what a tree is followed for.
    before: (seed) => {
      let level = ['primary:rabbitBreed'];
      for (let i = 0; i < 11; i++) { for (const side of 'lr') seed.property(`deep${i}${side}`, `d${i}${side}`, 'object', level); level = [`deep${i}l`, `deep${i}r`]; }
    },
    requests: reads('lop'),
  },
  unread: { before: (seed) => { seed.entries.splice(seed.entries.findIndex(([k]) => k === seed.keys.lop), 1); }, requests: reads('lop') },
  // A second node for size, with length's node under both.
  shared: { before: (seed) => { seed.property('size-too', 'size', 'object', ['primary:rabbitBreed']); seed.link('rabbitBreed.size.length', 'IS_A_PROPERTY_OF', 'size-too'); }, requests: (k) => [describe('plan', k.lop), make('make', k.lop), describe('made', k.lop)] },
  // A field named as the one inside another is written.
  dotted: { before: (seed) => seed.edit('lop', (j) => { j.rabbitBreed['size.length'] = 'a text'; }), requests: reads('lop') },
  // The checks don't go into a list, so what is inside one can't make the tree too large.
  longList: {
    before: (seed) => { seed.property('rabbitBreed.tags', 'tags', 'array', ['primary:rabbitBreed']); for (let i = 0; i < 1001; i++) seed.property(`tag${i}`, `t${i}`, 'string', ['rabbitBreed.tags']); },
    requests: reads('lop'),
  },
  callers: { requests: (k) => [describe('owner', k.lop), describe('admin', k.lop, 'admin'), describe('visitor', k.lop, 'visitor'), describe('stranger', k.lop, 'stranger'), describe('unknown', '99999999-9999-4999-8999-999999999999'), get('readiness', 'check-reduction-readiness', k.lop)] },
};

let ALL = null;
let RAN = null;
/** Every test waits for the scenes, which run once. */
const test = (name, fn) => suite.test(name, async () => {
  assert(fs.existsSync(DECL), `src/operations/catalog/graph/describe-atoms.js does not exist yet (${ADR} Decision 1)`);
  if (!ALL) ALL = A.runScenes(SCENES);
  RAN = await ALL;
  return fn();
});
const seedOf = (at) => RAN.scenes[at.split('/')[0]].seed;
function ok(at) {
  const r = RAN.req(at);
  assert(r.status === 200 && r.body && r.body.data, `${at}: want 200; got ${r.status} ${show(r.body).slice(0, 500)}`);
  return r.body.data;
}
/** One concept's part of an answer, by the seed's id of the concept. */
function seen(at, id) {
  const c = ok(at).concepts.find((x) => x.tapestryKey === seedOf(at).keys[id]);
  assert(c, `${at}: the concept ${id} is there; got ${show(ok(at).concepts.map((x) => x.name))}`);
  return c;
}
const idOf = (at, key) => { const hit = Object.entries(seedOf(at).keys).find(([, k]) => k === key); return hit ? hit[0] : key; };
/** Its places with an Atom, made or proposed, in path order, each property by the seed's id. */
const placed = (at, id, proposed) => seen(at, id).places.filter((p) => (proposed ? p.proposed : p.atom)).map((p) => ({ path: p.path, up: p.up, property: idOf(at, p.property), value: p.value })).sort(byPath);
/** The same rows from the word's own data, for one section. */
const wanted = (at, id, section, more = (r) => r) => A.fieldsOf(seedOf(at), id).filter((r) => r.path.startsWith(`${section}.`)).map((r) => more({ path: r.path, up: r.parent, property: r.property, value: r.value }));
const placeAt = (at, id, p) => {
  const rows = seen(at, id).places.filter((x) => x.path === p);
  assert(rows.length === 1, `${at}, ${id}: one place for ${p}; got ${rows.length} of ${show(seen(at, id).places.map((x) => x.path))}`);
  return rows[0];
};
const whyOf = (at, id, p) => { const r = placeAt(at, id, p); assert(r.atom === null && r.proposed === false && r.value === null, `${at}: ${p} has no Atom, none proposed and no value; got ${show(r)}`); return r.why; };

// ── Atoms that are there ──

test('DA1 [AC2, AC4]: lop has its Atoms: state made, how many, and that they match. Seen from breed it has the eight of rabbitBreed, objects in objects among them, and from word the two of word; each row has the Atom\'s key, its property node, its whole value, and nothing proposed', () => {
  const d = ok('whole/lop');
  const { seed, before } = RAN.scenes.whole;
  assert(d.node === seed.keys.lop && d.state === 'made' && d.count === 10 && d.unplaced === 0 && d.matches === 'passes' && d.reducible === 'passes', `the top of the answer; got ${show({ ...d, concepts: undefined })}`);
  for (const [id, section, n] of [['breed', 'rabbitBreed', 8], ['word', 'word', 2]]) {
    const want = wanted('whole/lop', 'lop', section);
    assert(want.length === n, `guard: ${n} fields in ${section}`);
    assert(same(placed('whole/lop', id), want), `${id}: want ${show(want)}; got ${show(placed('whole/lop', id))}`);
    const c = seen('whole/lop', id);
    assert(c.atoms === n && c.tree === 'whole', `${id}: atoms ${n}, tree whole; got ${show([c.atoms, c.tree])}`);
  }
  const { atoms } = A.shapeOf(before, seed, 'lop');
  const got = d.concepts.flatMap((c) => c.places.filter((p) => p.atom).map((p) => [p.path, p.atom, p.object, p.differs, p.proposed, p.why])).sort();
  assert(same(got, atoms.map((a) => [a.path, a.atom, a.value === null, false, false, null]).sort()), `each Atom by its own key; got ${show(got)}`);
});

test('DA2 [AC2]: a word shaped as Holland Lop is has nine Atoms: six belong to its own concept, three to word. Of word\'s other properties, description is not filled, and wordTypes and coreMemberOf come from the graph', () => {
  const at = 'holland/lop';
  assert(ok(at).count === 9 && same(ok(at).concepts.map((c) => c.atoms).sort(), [3, 6]), `nine, as six and three; got ${show([ok(at).count, ok(at).concepts.map((c) => [c.name, c.atoms])])}`);
  assert(seen(at, 'breed').atoms === 6 && seen(at, 'word').atoms === 3, 'six in breed, three in word');
  const word = seen(at, 'word').places;
  assert(word.length === 6 && same(['description', 'wordTypes', 'coreMemberOf'].map((f) => whyOf(at, 'word', `word.${f}`)), ['not-filled', 'rebuilt', 'rebuilt']), `the three with none; got ${show(word.map((p) => [p.path, p.why]))}`);
  // The same shape before its Atoms are made: the same six and three, proposed.
  assert(placed('hollandPlan/lop', 'breed', true).length === 6 && placed('hollandPlan/lop', 'word', true).length === 3, 'and six and three are proposed for it before');
});

test('DA3 [AC2]: the concepts are the word\'s, in the order the word page\'s "Seen from" lists them', () => {
  for (const id of ['lop', 'twofold']) {
    const want = ok(`whole/${id}-order`).concepts.map((c) => [c.tapestryKey, c.name]);
    assert(want.length > 1, `guard: ${id} has several concepts`);
    assert(same(ok(`whole/${id}`).concepts.map((c) => [c.tapestryKey, c.name]), want), `${id}: want ${show(want)}; got ${show(ok(`whole/${id}`).concepts.map((c) => c.name))}`);
  }
});

test('DA4 [AC2]: double is in two concepts with the key pet, and each names one field of size. Its owner and its size go to the first concept in the order alone, and each length and weight to the concept whose tree has it. No Atom is in both, and every one is in one', () => {
  for (const at of ['twoKeys/plan', 'twoKeys/made']) {
    const proposed = at.endsWith('plan');
    const its = ok(at).concepts.map((c) => ({ id: idOf(at, c.tapestryKey), paths: c.places.filter((p) => p.atom || p.proposed).map((p) => p.path).sort() }));
    const [first, second] = its.filter((c) => ['pet', 'other-pet'].includes(c.id));
    const field = { pet: 'weight', 'other-pet': 'length' };
    assert(same(first.paths, ['pet.owner', 'pet.size', `pet.size.${field[first.id]}`].sort()), `${at}: the first, ${first.id}, has owner, size and its field; got ${show(first.paths)}`);
    assert(same(second.paths, [`pet.size.${field[second.id]}`]), `${at}: the second, ${second.id}, has its own field alone; got ${show(second.paths)}`);
    if (!proposed) assert(ok(at).concepts.reduce((n, c) => n + c.atoms, 0) === ok(at).count, `each of its ${ok(at).count} Atoms is in one concept; got ${show(ok(at).concepts.map((c) => c.atoms))}`);
    // In the second concept, owner and size have a property node and no Atom of theirs.
    const none = ok(at).concepts.find((c) => idOf(at, c.tapestryKey) === second.id).places.filter((p) => ['pet.owner', 'pet.size'].includes(p.path));
    assert(!ok(at).concepts.some((c) => c.places.some((p) => p.why === 'no-property')), `${at}: a field with a property node in the other concept isn't said to have none`);
    assert(none.length === 2 && none.every((p) => p.why === 'no-atom' && !p.atom && !p.proposed), `${at}: the second says no-atom for the two; got ${show(none)}`);
  }
});

test('DA5 [AC2]: breed\'s node for name stands in pet\'s tree too. Twofold\'s Atom for its breed\'s name is in breed, at its field; pet has the same property node, at pet.name, which twofold doesn\'t fill', () => {
  const at = 'inBoth/twofold';
  const mine = placeAt(at, 'breed', 'rabbitBreed.name');
  const other = placeAt(at, 'pet', 'pet.name');
  assert(mine.property === other.property && mine.atom, 'guard: one property node, in both trees');
  assert(other.atom === null && other.why === 'not-filled', `pet's place is not filled; got ${show(other)}`);
});

// ── Atoms it would get ──

test('DA6 [AC5]: with no Atoms the state is proposed, the count 0 and matches null. Each field of lop has a proposed Atom with its property node and its whole value; no row has an Atom, and none differs', () => {
  const at = 'plan/lop';
  const d = ok(at);
  assert(d.state === 'proposed' && d.count === 0 && d.unplaced === 0 && d.matches === null && d.reducible === 'passes', `the top of the answer; got ${show({ ...d, concepts: undefined })}`);
  for (const [id, section] of [['breed', 'rabbitBreed'], ['word', 'word']]) assert(same(placed(at, id, true), wanted(at, 'lop', section)), `${id}: want ${show(wanted(at, 'lop', section))}; got ${show(placed(at, id, true))}`);
  const rows = d.concepts.flatMap((c) => c.places);
  assert(rows.length > 10 && rows.every((p) => p.atom === null && p.differs === false) && d.concepts.every((c) => c.atoms === 0), 'nothing is made, and nothing differs');
});

test('DA7 [AC5]: what is proposed for a word that can be reduced is what "Create its Atoms" makes: over one graph, the read before, the write and the read after give the same fields, property nodes, objects and values', () => {
  for (const id of ['lop', 'dutch', 'twofold', 'double', 'g-long']) {
    const at = `then-${id}`;
    const [plan, made] = [ok(`${at}/plan`), ok(`${at}/made`)];
    assert(RAN.req(`${at}/make`).body.data.outcome === 'created', `guard: ${id} gets its Atoms`);
    const rows = (d, has) => d.concepts.map((c) => [c.tapestryKey, c.places.filter(has).map((p) => [p.path, p.up, p.property, p.object, p.value]).sort()]);
    const [before, after] = [rows(plan, (p) => p.proposed), rows(made, (p) => p.atom)];
    assert(after.some(([, r]) => r.length) && same(before, after), `${id}: proposed ${show(before)}; made ${show(after)}`);
    const { atoms } = A.shapeOf(RAN.scenes[at].after, RAN.scenes[at].seed, id);
    assert(new Set(made.concepts.flatMap((c) => c.places.filter((p) => p.atom).map((p) => p.atom))).size === atoms.length && made.count === atoms.length, `${id}: every Atom in the graph is in the answer`);
    // Nothing else moves: the rows with none say the same before and after, but for the field an Atom now has.
    const none = (d) => d.concepts.map((c) => c.places.filter((p) => p.why).map((p) => [p.path, p.why]).sort());
    assert(same(none(plan), none(made)), `${id}: the places with none are the same; ${show(none(plan))} then ${show(none(made))}`);
  }
});

test('DA8 [AC5]: g-number can\'t be reduced, its one field being a number. It still has proposed Atoms for word\'s two fields, and its answer says it fails', () => {
  const at = 'plan/g-number';
  assert(ok(at).reducible === 'fails' && ok(at).state === 'proposed', `fails, proposed; got ${show([ok(at).reducible, ok(at).state])}`);
  assert(same(placed(at, 'word', true).map((p) => p.path), ['word.name', 'word.slug']), `word's two; got ${show(placed(at, 'word', true))}`);
  assert(whyOf(at, 'gauge', 'gauge.v') === 'no-value', 'and its number can be no value node');
});

test('DA9 [AC5]: on an instance with neither concept and none of the three relationship types, lop\'s Atoms are proposed all the same', () => {
  assert(same(placed('bare/lop', 'breed', true), wanted('bare/lop', 'lop', 'rabbitBreed')) && ok('bare/lop').state === 'proposed', `as on any other; got ${show(placed('bare/lop', 'breed', true))}`);
});

// ── places with none ──

test('DA10 [AC6]: a list says list; a number, 0, an empty text, a text of 1,980 bytes and the key of the word, of its tag and of a change entry say no-value, and one of 1,978 bytes has its Atom; what the word doesn\'t have says not-filled; wordTypes and coreMemberOf say rebuilt, lists though they are', () => {
  const at = 'reasons/lop';
  const want = { 'rabbitBreed.origin': 'list', 'rabbitBreed.ears': 'no-value', 'rabbitBreed.note': 'no-value', 'rabbitBreed.size': 'not-filled', 'rabbitBreed.tags': 'list' };
  for (const [p, why] of Object.entries(want)) assert(whyOf(at, 'breed', p) === why, `${p}: want ${why}; got ${placeAt(at, 'breed', p).why}`);
  for (const p of ['wordTypes', 'coreMemberOf']) assert(whyOf(at, 'word', `word.${p}`) === 'rebuilt', `word.${p} is from the graph; got ${placeAt(at, 'word', `word.${p}`).why}`);
  assert(placeAt(at, 'breed', 'rabbitBreed.name').proposed, 'and a text beside them is proposed');
  for (const id of ['g-number', 'g-zero', 'g-empty', 'g-own', 'g-tag', 'g-change']) assert(whyOf(`plan/${id}`, 'gauge', 'gauge.v') === 'no-value', `${id}: no-value; got ${placeAt(`plan/${id}`, 'gauge', 'gauge.v').why}`);
  assert(whyOf('tooLong/g-text', 'gauge', 'gauge.v') === 'no-value', 'a text of 1,980 bytes can be no value node, though it is 990 letters');
  const long = placeAt('plan/g-long', 'gauge', 'gauge.v');
  assert(long.proposed && long.value.length === 1978, `the longest value is whole; got ${show(long).slice(0, 120)}`);
});

test('DA11 [AC6]: every property node of the tree has a row, each once. What is inside an object the word doesn\'t have says not-filled, at every depth, and what is inside a list says list', () => {
  const at = 'reasons/lop';
  for (const p of ['size.length', 'size.weight', 'size.paw', 'size.paw.print']) assert(whyOf(at, 'breed', `rabbitBreed.${p}`) === 'not-filled', `${p}; got ${placeAt(at, 'breed', `rabbitBreed.${p}`).why}`);
  const inside = placeAt(at, 'breed', 'rabbitBreed.tags.label');
  assert(inside.why === 'list' && inside.up === 'rabbitBreed.tags', `the label in tags; got ${show(inside)}`);
  const its = seen(at, 'breed').places.map((p) => idOf(at, p.property)).sort();
  const want = Object.keys(seedOf(at).keys).filter((k) => k.startsWith('rabbitBreed.')).sort();
  assert(same(its, want), `one row for each property node; want ${show(want)}; got ${show(its)}`);
});

test('DA12 [AC6]: a field with no property node in the concept\'s tree comes after those that have one, in this concept alone, with property null and why no-property; what is inside it isn\'t named', () => {
  const at = 'noNode/lop';
  const { places } = seen(at, 'breed');
  const none = places.filter((p) => p.why === 'no-property');
  assert(same(none.map((p) => [p.path, p.property, p.up, p.atom, p.proposed, p.value]).sort(), [['rabbitBreed.origin', null, null, null, false, null], ['rabbitBreed.size', null, null, null, false, null]]), `origin and size; got ${show(none)}`);
  assert(same(places.slice(-2).map((p) => p.why), ['no-property', 'no-property']), `they come last; got ${show(places.map((p) => [p.path, p.why]))}`);
  assert(!seen(at, 'word').places.some((p) => p.why === 'no-property'), 'and word says nothing of them');
});

test('DA19 [AC6]: of two property nodes for one field, the one the write would use has the proposed Atom, and the other says no-atom. A property node that doesn\'t say its field has a row with path null, and says no-atom', () => {
  const at = 'twins/lop';
  const rows = seen(at, 'breed').places;
  const origin = rows.filter((p) => p.path === 'rabbitBreed.origin');
  const first = [seedOf(at).keys['rabbitBreed.origin'], seedOf(at).keys['rabbitBreed.origin-too']].sort()[0];
  assert(origin.length === 2 && same(origin.filter((p) => p.proposed).map((p) => p.property), [first]) && same(origin.filter((p) => !p.proposed).map((p) => p.why), ['no-atom']), `origin's two; got ${show(origin)}`);
  const mute = rows.find((p) => idOf(at, p.property) === 'rabbitBreed.mute');
  assert(mute && mute.path === null && mute.why === 'no-atom' && !mute.proposed, `the one that says nothing; got ${show(mute)}`);
});

// ── Atoms that no longer match ──

test('DA13 [AC7]: after an edit the Atoms are as they were: the one with another value, the one whose field is gone and the object that is a text now have differs; the rest don\'t. A field added since says no-atom. Nothing is proposed, and matches fails', () => {
  const at = 'edited/lop';
  const d = ok(at);
  assert(d.state === 'made' && d.matches === 'fails' && d.count === 10, `made, fails, ten; got ${show([d.state, d.matches, d.count])}`);
  const rows = seen(at, 'breed').places;
  assert(!d.concepts.some((c) => c.places.some((p) => p.proposed)), 'nothing is proposed beside them');
  const differs = rows.filter((p) => p.differs).map((p) => p.path).sort();
  assert(same(differs, ['rabbitBreed.ears', 'rabbitBreed.origin', 'rabbitBreed.size.paw', 'rabbitBreed.size.paw.print']), `the four that differ; got ${show(differs)}`);
  assert(placeAt(at, 'breed', 'rabbitBreed.origin').value === 'Netherlands' && placeAt(at, 'breed', 'rabbitBreed.ears').value === 'lop', 'each with the value its Atom holds');
  assert(whyOf(at, 'breed', 'rabbitBreed.note') === 'no-atom', 'note was added since');
});

test('DA14 [AC7]: an Atom whose property node stands in no tree, or only in the tree of a concept the word isn\'t in, is counted in unplaced and in no concept, and its field says it has no property node. With the word\'s Tapestry JSON gone, its Atoms are still there, and matches is unchecked', () => {
  for (const at of ['unplaced/lop', 'elsewhere/lop']) {
    const d = ok(at);
    assert(d.count === 10 && d.unplaced === 1 && d.matches === 'fails', `${at}: ten, one unplaced; got ${show([d.count, d.unplaced, d.matches])}`);
    assert(d.concepts.reduce((n, c) => n + c.atoms, 0) === 9, `${at}: nine are in a concept`);
    assert(whyOf(at, 'breed', 'rabbitBreed.origin') === 'no-property', `${at}: and origin has no property node`);
  }
  const gone = ok('noJson/lop');
  assert(gone.state === 'made' && gone.matches === 'unchecked' && gone.concepts.reduce((n, c) => n + c.atoms, 0) === 10, `with no Tapestry JSON; got ${show([gone.state, gone.matches, gone.concepts.map((c) => c.atoms)])}`);
});

// ── the frame, and what it can't draw ──

test('DA15 [AC3]: seen from breed, the sets are its superset, lops, lagomorphs, dwarfs and pets-too, each once with the ones here it is inside, and holds on those that hold lop directly; giants and very-large, which don\'t lead to it, are out. Seen from word, they start at word\'s superset', () => {
  const at = 'sets/lop';
  const rows = (id) => seen(at, id).sets.map((s) => [idOf(at, s.tapestryKey), s.superset, s.inside.map((k) => idOf(at, k)).sort(), s.holds]).sort();
  const want = [
    ['breed-superset', true, [], true], ['dwarfs', false, ['lops'], true], ['lagomorphs', false, ['breed-superset'], false],
    ['lops', false, ['breed-superset', 'dwarfs'], false], ['pets-too', false, ['lagomorphs', 'lops'], true],
  ];
  assert(same(rows('breed'), want), `breed: want ${show(want)}; got ${show(rows('breed'))}`);
  const word = rows('word');
  assert(same(word.map(([id]) => id), ['breed-superset', 'dwarfs', 'lagomorphs', 'lops', 'pets-too', 'word-kinds', 'word-superset']), `word: got ${show(word.map(([id]) => id))}`);
  assert(same(word.find(([id]) => id === 'breed-superset'), ['breed-superset', true, ['word-kinds'], true]) && same(word.find(([id]) => id === 'word-superset'), ['word-superset', true, [], false]), `and how they stand; got ${show(word)}`);
  assert(seen(at, 'breed').sets.every((s) => typeof s.name === 'string' && s.name !== ''), 'each has its name');
});

test('DA16 [AC8]: a concept with no primary property has the tree none and no Atoms, and the word\'s fields of its section have no property node. A tree in more places than the check follows is too-large, with no places, and the word\'s other concept is whole', () => {
  const none = seen('noTree/burrow', 'pet');
  assert(none.tree === 'none' && none.atoms === 0 && !none.places.some((p) => p.property), `pet: none; got ${show([none.tree, none.atoms, none.places])}`);
  assert(ok('noTree/burrow').unplaced === 2 && seen('noTree/burrow', 'word').tree === 'whole', 'its two Atoms there say no field, and word is whole');
  const large = seen('tooLarge/lop', 'breed');
  assert(large.tree === 'too-large' && large.places.length === 0 && large.atoms === 0, `breed: too-large; got ${show([large.tree, large.places.length])}`);
  assert(seen('tooLarge/lop', 'word').tree === 'whole' && placed('tooLarge/lop', 'word', true).length === 2, 'and word is drawn');
});

test('DA20 [AC6; found in review]: with the word\'s Tapestry JSON missing and no Atoms, no place says not-filled, since the word\'s own data couldn\'t be read: each says no-atom, but for the fields the graph rebuilds', () => {
  const d = ok('unread/lop');
  assert(d.state === 'proposed' && d.reducible !== 'passes', show([d.state, d.reducible]));
  const why = [...new Set(d.concepts.flatMap((c) => c.places).map((p) => p.why))];
  assert(same(why, ['no-atom']), `got ${show(why)}`);
});

test('DA21 [AC4; found in review]: an Atom has one row and counts once, also when its property node stands under two nodes for the object it is in', () => {
  const rows = (at) => seen(at, 'breed').places.filter((p) => p.path === 'rabbitBreed.size.length' && (p.atom || p.proposed));
  assert(rows('shared/plan').length === 1, `proposed once; got ${show(rows('shared/plan'))}`);
  assert(rows('shared/made').length === 1, `made once; got ${show(rows('shared/made'))}`);
  const d = ok('shared/made');
  assert(d.count === d.concepts.reduce((n, c) => n + c.atoms, 0) && d.unplaced === 0, `and the counts add up; got ${show([d.count, d.concepts.map((c) => c.atoms)])}`);
});

test('DA22 [AC6; found in review]: a field with a dot in its name and no property node is named, also when the same text is the path of a field inside another', () => {
  const rows = seen('dotted/lop', 'breed').places.filter((p) => p.path === 'rabbitBreed.size.length');
  assert(same(rows.map((p) => [p.up, p.why]), [['rabbitBreed.size', null], [null, 'no-property']]), `got ${show(rows)}`);
});

test('DA23 [AC8; found in review]: property nodes inside a list don\'t make a tree too large: over 1,000 of them are left out, and the rest is whole', () => {
  const c = seen('longList/lop', 'breed');
  assert(c.tree === 'whole' && c.places.filter((p) => p.proposed).length === 8, `whole, with its eight; got ${show([c.tree, c.places.length])}`);
  assert(whyOf('longList/lop', 'breed', 'rabbitBreed.tags') === 'not-filled' && c.places.length < 1000, `and the list has its place; got ${c.places.length}`);
});

test('DA17 [AC8]: it is a read: it opens no transaction, and leaves the graph and the store as they were. The owner and an admin may call it, a visitor and a stranger may not, and a key no node has is unknown-node. A node in no concept answers with no concepts', () => {
  const { scenes, storeBefore, storeAfter } = RAN;
  for (const [name, { before, after, requests }] of Object.entries(scenes)) {
    if (requests.some((q) => q.method === 'POST')) continue;
    assert(show([before.nodes, before.rels]) === show([after.nodes, after.rels]), `${name}: the graph is as it was`);
    assert(after.log.some((x) => x.call === 'read') && !after.log.some((x) => x.call === 'begin'), `${name}: it reads, and opens no transaction`);
  }
  assert(same(storeBefore, storeAfter), 'the store is as it was');
  assert(same(ok('callers/owner').concepts, ok('callers/admin').concepts), 'an admin reads what the owner does');
  assert(ok('callers/owner').pov && ok('callers/owner').pov.name === 'everyone', 'and it says the point of view');
  for (const [id, status] of [['visitor', 401], ['stranger', 403]]) assert(RAN.req(`callers/${id}`).status === status, `a ${id} is refused, ${status}; got ${RAN.req(`callers/${id}`).status}`);
  const unknown = RAN.req('callers/unknown');
  assert(unknown.status === 404 && unknown.body.code === 'unknown-node', `unknown-node; got ${unknown.status} ${show(unknown.body)}`);
  assert(same(ok('plan/loose').concepts, []) && ok('plan/loose').count === 0, 'loose is in no concept');
});

test('DA18: the catalog\'s §1 has its row, "At a glance" counts it among the graph reads, and the CLI skill names it. graph check-reduction-readiness answers the members it had, and no more', () => {
  const problems = OC.countedProblems(OC.readCatalog(), 'Graph reads', ['describe-atoms']);
  assert(problems.length === 0, `the catalog: ${show(problems)}`);
  assert(fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8').includes('graph describe-atoms'), 'the CLI skill names graph describe-atoms');
  assert(same(Object.keys(ok('callers/readiness')).sort(), ['atoms', 'data', 'json', 'node', 'pov', 'reducible', 'schemas', 'word']), `the readiness answer keeps its members; got ${show(Object.keys(ok('callers/readiness')).sort())}`);
  assert(!/[0-9a-f]{64}/.test(fs.readFileSync(DECL, 'utf8')), 'the code holds no 64-character hex');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
