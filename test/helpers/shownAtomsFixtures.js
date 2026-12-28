'use strict';
/**
 * Concepts with words in them, for an element's atomization on a concept's "Graphical View" (story concept-graphical-view
 * #2; ADR concept-graphical-view/0002). The rows are as graph list-core-nodes, list-sets, list-set-links, list-elements and
 * list-properties give them, and the answers as graph describe-atoms does. All of it is made up.
 *
 *   key(n)       the n-th tapestryKey
 *   dog()        a small concept's reads: a header, four fields, two sets, and the elements
 *                  ROVER  can be reduced, and has no Atoms: three proposed here and three in *word*
 *                  FIDO   *dog* is its one concept, and its four Atoms are made
 *                  REX    has no Atoms and can't be reduced
 *                  HOUND  a concept's header that is an element of *dog*
 *                  ATOM, VALUE   elements that are no words, marked so by list-elements
 *                  and thirty more in the set *good dogs*
 *   answerFor(word, { made, reducible, matches })   graph describe-atoms' answer for one of the words
 *   madeUp({ elements, sets, fields, deep })        a concept of any size: { reads, words, answerFor(key) }. `deep` of its
 *                fields are objects with three fields each. Every fourth field has no Atom, and two share a value.
 *   graphReads(reads, concept)   the reads as buildConceptGraph takes them
 */

const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ref = (n, name) => ({ tapestryKey: key(n), name });
const word = (n, name) => Object.freeze({ key: key(n), name });
const DOG = word(1, 'dog');
const WORD = word(900, 'word');
const ROVER = word(20, 'Rover');
const FIDO = word(21, 'Fido');
const REX = word(22, 'Rex');
const ATOM = word(23, "an Atom of Rover's");
const VALUE = word(24, 'a value of Rover');
const HOUND = word(25, 'hound');
const FIELDS = [['breed', 5], ['name', 6], ['slug', 7], ['age', 8]];
const LONG = 'A long story about where this dog was found. '.repeat(40).trim();

function dog() {
  const core = [['conceptHeader', 1, 'dog'], ['superset', 2, 'superset for dogs'], ['jsonSchema', 3, 'JSON schema for dogs'], ['primaryProperty', 4, 'primary property for dog']];
  const inSuperset = { sets: [ref(2, 'superset for dogs')] };
  return {
    coreNodes: core.map(([role, n, name]) => ({ role, ...ref(n, name) })),
    sets: [
      { ...ref(2, 'superset for dogs'), superset: true, inside: [], elements: 6 },
      { ...ref(10, 'good dogs'), superset: false, inside: [ref(2, 'superset for dogs')], elements: 30 },
      { ...ref(11, 'puppies'), superset: false, inside: [ref(10, 'good dogs')], elements: 0 },
    ],
    links: [],
    elements: [
      ...[ROVER, FIDO, REX].map((w) => ({ tapestryKey: w.key, name: w.name, ...inSuperset })),
      { tapestryKey: ATOM.key, name: ATOM.name, kind: 'atom', ...inSuperset },
      { tapestryKey: VALUE.key, name: VALUE.name, kind: 'tapestry-value', ...inSuperset },
      { tapestryKey: HOUND.key, name: HOUND.name, address: `39998:${'ab'.repeat(32)}:hound`, ...inSuperset },
      ...Array.from({ length: 30 }, (_, i) => ({ ...ref(100 + i, `good dog ${String(i).padStart(2, '0')}`), sets: [ref(10, 'good dogs')] })),
    ],
    properties: [
      { ...ref(4, 'primary property for dog'), primary: true, parents: [ref(3, 'JSON schema for dogs')], valuesFrom: [], type: 'object', required: true },
      ...FIELDS.map(([name, n]) => ({ ...ref(n, name), primary: false, parents: [ref(4, 'primary property for dog')], valuesFrom: [], type: 'string', required: false })),
    ],
  };
}

const place = (path, property, more) => ({ path, property, up: null, object: false, atom: null, proposed: false, value: null, differs: false, why: null, ...more });
/** One concept's places of a word: `data` holds the filled fields, `at` numbers its Atoms from there. */
function placesOf(section, fields, data, made, at) {
  return fields.map(([name, n], i) => {
    if (data[name] === undefined) return place(`${section}.${name}`, key(n), { why: 'not-filled' });
    return place(`${section}.${name}`, key(n), { value: data[name], ...(made ? { atom: key(at + i) } : { proposed: true }) });
  });
}
const DATA = {
  [ROVER.key]: { breed: 'beagle', name: 'Rover', slug: 'rover' },
  [FIDO.key]: { breed: LONG, name: 'Fido', slug: 'fido', age: '3' },
  [REX.key]: { name: 'Rex', slug: 'rex' },
  [HOUND.key]: { name: 'hound', slug: 'hound' },
};
const WORD_FIELDS = [['name', 905], ['slug', 906], ['title', 907], ['description', 908]];
function answerFor(w, { made = w === FIDO, reducible = w === REX ? 'fails' : 'passes', matches = made ? 'passes' : null } = {}) {
  const base = 2000 + 20 * [ROVER, FIDO, REX, HOUND].indexOf(w);
  const counted = (places) => places.filter((p) => p.atom).length;
  const dogs = placesOf('dog', FIELDS, DATA[w.key], made, base);
  const slug = DATA[w.key].slug;
  const words = placesOf('word', WORD_FIELDS, { name: `dog: ${w.name}`, slug: `dog--${slug}`, title: `Dog: ${w.name}` }, made, base + 10);
  const concepts = [
    { tapestryKey: DOG.key, name: DOG.name, tree: 'whole', atoms: counted(dogs), places: dogs, sets: [{ ...ref(2, 'superset for dogs'), superset: true, inside: [], holds: true }] },
    { tapestryKey: WORD.key, name: WORD.name, tree: 'whole', atoms: counted(words), places: words, sets: [{ ...ref(901, 'superset for words'), superset: true, inside: [], holds: true }] },
  ].slice(0, w === FIDO ? 1 : 2);
  return {
    node: w.key, pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, state: made ? 'made' : 'proposed', reducible,
    count: concepts.reduce((n, c) => n + c.atoms, 0), unplaced: 0, matches, concepts,
  };
}

function madeUp({ elements, sets = 0, fields, deep = 0 }) {
  const S = 10000; const E = 20000; const P = 30000;
  const setRows = Array.from({ length: sets }, (_, i) => ({ ...ref(S + i, `set ${i}`), superset: false, inside: [i < 9 ? ref(2, 'superset') : ref(S + Math.floor((i - 9) / 4), 'a set')], elements: 0 }));
  const row = (i) => {
    const holders = sets ? [S + ((i * 7) % sets), ...(i % 9 === 0 ? [S + ((i * 5 + 1) % sets)] : [])] : [2];
    return { ...ref(E + i, `element ${String(i).padStart(3, '0')}`), ...(i % 11 === 5 ? { address: `39998:${'cd'.repeat(32)}:e${i}` } : {}), sets: [...new Set(holders)].map((n) => ref(n, 'a set')) };
  };
  const top = Array.from({ length: fields }, (_, i) => ({ path: `thing.f${String(i).padStart(2, '0')}`, n: P + i, up: null, object: i < deep }));
  const inner = top.filter((f) => f.object).flatMap((f, i) => [0, 1, 2].map((j) => ({ path: `${f.path}.g${j}`, n: P + 1000 + i * 3 + j, up: f.path, object: false })));
  const all = [...top, ...inner].sort((a, b) => (a.path < b.path ? -1 : 1));
  const numberOf = new Map(all.map((f) => [f.path, f.n]));
  const reads = {
    coreNodes: [['conceptHeader', 1, 'thing'], ['superset', 2, 'superset for things'], ['jsonSchema', 3, 'JSON schema for things'], ['primaryProperty', 4, 'primary property for thing']].map(([role, n, name]) => ({ role, ...ref(n, name) })),
    sets: [{ ...ref(2, 'superset for things'), superset: true, inside: [ref(990, 'superset for words')], elements: 0 }, ...setRows],
    links: setRows.filter((_, i) => i % 6 === 2).map((s) => ({ tapestryKey: s.tapestryKey, kind: 'superset', supersetOf: [ref(991, 'another concept')] })),
    elements: Array.from({ length: elements }, (_, i) => row(i)),
    properties: [
      { ...ref(4, 'primary property for thing'), primary: true, parents: [ref(3, 'JSON schema for things')], valuesFrom: [] },
      ...all.map((f, i) => ({ ...ref(f.n, f.path.split('.').pop()), primary: false, parents: [f.up ? ref(numberOf.get(f.up), 'an object') : ref(4, 'primary property for thing')], valuesFrom: i === 1 ? [{ start: ref(980, 'superset for colors'), concept: ref(981, 'color') }] : [] })),
    ],
  };
  const answer = (k, made = true) => {
    const at = 50000 + reads.elements.findIndex((e) => e.tapestryKey === k) * 100;
    const places = all.map((f, i) => {
      if (f.object) return place(f.path, key(f.n), { object: true, ...(made ? { atom: key(at + i) } : { proposed: true }) });
      const row = { ...place(f.path, key(f.n)), up: f.up };
      if (i % 4 === 3) return { ...row, why: 'not-filled' };
      return { ...row, value: i % 7 === 2 ? 'one value for two' : `value of ${f.path}`, ...(made ? { atom: key(at + i) } : { proposed: true }) };
    });
    // A field of the data that the property tree has no node for.
    places.push({ ...place('thing.extra', null, { why: 'no-property' }) });
    const atoms = places.filter((p) => p.atom).length;
    return { node: k, pov: { name: 'everyone' }, state: made ? 'made' : 'proposed', reducible: 'passes', count: atoms, unplaced: 0, matches: made ? 'passes' : null, concepts: [{ tapestryKey: key(1), name: 'thing', tree: 'whole', atoms, sets: [], places }] };
  };
  return { reads, words: reads.elements.map((e) => ({ key: e.tapestryKey, name: e.name })), answerFor: answer };
}

const graphReads = (reads, concept) => ({ conceptKey: concept.key, conceptName: concept.name, coreNodes: reads.coreNodes, sets: reads.sets, links: reads.links, elements: reads.elements, properties: reads.properties, supplies: [], suppliesTotal: 0 });

module.exports = { key, ref, DOG, WORD, ROVER, FIDO, REX, HOUND, ATOM, VALUE, LONG, dog, answerFor, madeUp, graphReads };
