'use strict';
/**
 * Answers for the word page's tab "Graphical View" (story node-reduction-verdict #3; ADR node-reduction-verdict/0003), as
 * graph describe-atoms, list-core-nodes and list-properties give them, for the picture's own suites.
 *
 * The word is a stand-in shaped like Holland Lop on david.tapestry.ninja, by the fields its session listed on 2026-12-23:
 * nine Atoms, six in *external source* and three in *word*, whose tree has three more properties. Its values are made up
 * where the real ones weren't listed.
 *
 *   key(n)            the n-th tapestryKey, and ATOM(path) an Atom's
 *   LOP, SOURCE, WORD the word, and the two concepts, each { key, name }
 *   holland()         graph describe-atoms' answer: its Atoms made
 *   proposed(answer)  the same word before they are: each Atom a proposed one
 *   change(answer, concept, path, more)  the answer with one place changed
 *   core(concept), tree(concept)         list-core-nodes' coreNodes and list-properties' properties for it
 *   nested()          { word, concept, answer, coreNodes, properties }: objects three deep, two values shared, each reason a
 *                     place is empty, two sets that hold the word, and a field with no property node
 */

const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LOP = Object.freeze({ key: key(1), name: 'Holland Lop, from 81b2ba84' });
const SOURCE = Object.freeze({ key: key(10), name: 'external source' });
const WORD = Object.freeze({ key: key(20), name: 'word' });
const PROPERTY = new Map();
const ATOMS = new Map();
const numbered = (map, from) => (path) => { if (!map.has(path)) map.set(path, key(from + map.size)); return map.get(path); };
const PROP = numbered(PROPERTY, 100);
const ATOM = numbered(ATOMS, 500);

const DATA = Object.freeze({
  externalSource: {
    name: 'Holland Lop, from 81b2ba84', slug: 'holland-lop-from-81b2ba84',
    description: "The Holland Lop in our rabbit breeds is our own element, adopted from this author's item on a watched list.",
    sourceType: 'tapestry:f7acfc0b-45f0-493f-95dd-646a192926c3', bTag: `39999:${'81b2ba84'.repeat(8)}:holland-lop`, bTagType: 'pointer',
  },
  word: { slug: 'external-source--holland-lop-from-81b2ba84', name: 'external source: Holland Lop, from 81b2ba84', title: 'External Source: Holland Lop, from 81b2ba84' },
});
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const place = (path, more) => ({ path, property: PROP(path), up: path.split('.').length > 2 ? path.slice(0, path.lastIndexOf('.')) : null, object: false, atom: null, proposed: false, value: null, differs: false, why: null, ...more });
const made = (path, value) => place(path, { atom: ATOM(path), value });
const setRow = (n, name, { superset = false, inside = [], holds = false } = {}) => ({ tapestryKey: key(n), name, superset, inside: inside.map(key), holds });
const copy = (x) => JSON.parse(JSON.stringify(x));

function holland() {
  const rows = (section) => Object.entries(DATA[section]).map(([k, v]) => made(`${section}.${k}`, v));
  return copy({
    node: LOP.key, pov: { name: 'everyone', observer: null, cutoff: null, scored: null },
    state: 'made', reducible: 'passes', count: 9, unplaced: 0, matches: 'passes',
    concepts: [
      { tapestryKey: SOURCE.key, name: SOURCE.name, tree: 'whole', atoms: 6, sets: [setRow(11, 'superset for the concept of external sources', { superset: true, holds: true })], places: rows('externalSource').sort((a, b) => byCode(a.path, b.path)) },
      {
        tapestryKey: WORD.key, name: WORD.name, tree: 'whole', atoms: 3,
        sets: [setRow(21, 'superset for the concept of words', { superset: true }), setRow(11, 'superset for the concept of external sources', { superset: true, inside: [21], holds: true })],
        places: [...rows('word'), place('word.description', { why: 'not-filled' }), place('word.wordTypes', { why: 'rebuilt' }), place('word.coreMemberOf', { why: 'rebuilt' })].sort((a, b) => byCode(a.path, b.path)),
      },
    ],
  });
}
function proposed(answer) {
  const out = copy(answer);
  Object.assign(out, { state: 'proposed', count: 0, unplaced: 0, matches: null });
  for (const c of out.concepts) { c.atoms = 0; for (const p of c.places) if (p.atom) Object.assign(p, { atom: null, proposed: true }); }
  return out;
}
function change(answer, concept, path, more) {
  const out = copy(answer);
  Object.assign(out.concepts.find((c) => c.tapestryKey === concept.key).places.find((p) => p.path === path), more);
  return out;
}

const coreOf = (n, name) => [
  { role: 'conceptHeader', tapestryKey: key(n), name },
  { role: 'superset', tapestryKey: key(n + 1), name: `superset for the concept of ${name}s` },
  { role: 'jsonSchema', tapestryKey: key(n + 2), name: `JSON schema for the concept of ${name}s` },
  { role: 'primaryProperty', tapestryKey: key(n + 3), name: `primary property for the concept of ${name}s` },
];
const core = (concept) => coreOf(concept === SOURCE ? 10 : 20, concept.name);
function propertiesOf(n, name, places) {
  const up = (p) => (p.up ? { tapestryKey: PROP(p.up), name: p.up.split('.').pop() } : { tapestryKey: key(n + 3), name: `primary property for the concept of ${name}s` });
  return [
    { tapestryKey: key(n + 3), name: `primary property for the concept of ${name}s`, primary: true, parents: [{ tapestryKey: key(n + 2), name: `JSON schema for the concept of ${name}s` }], valuesFrom: [], type: 'object', required: true },
    ...places.filter((p) => p.property).map((p) => ({ tapestryKey: p.property, name: p.path.split('.').pop(), primary: false, parents: [up(p)], valuesFrom: [], type: p.object ? 'object' : 'string', required: false })),
  ];
}
const tree = (concept) => propertiesOf(concept === SOURCE ? 10 : 20, concept.name, holland().concepts.find((c) => c.tapestryKey === concept.key).places);

function nested() {
  const B = Object.freeze({ key: key(30), name: 'breed' });
  const p = (path, more) => place(`breed.${path}`, more);
  const m = (path, value) => made(`breed.${path}`, value);
  const o = (path) => place(`breed.${path}`, { atom: ATOM(`breed.${path}`), object: true });
  const places = [
    m('ears', 'lop'), m('name', 'Lop'), o('size'), m('size.length', '13 in'), o('size.paw'), m('size.paw.print', 'wide / flat'), o('size.tail'), m('size.tail.kind', 'lop'), m('size.weight', '4 lb'),
    p('origin', { why: 'not-filled' }), p('home', { why: 'not-filled', object: true }), p('home.town', { why: 'not-filled' }), p('tags', { why: 'list' }), p('age', { why: 'no-value' }), p('note', { why: 'no-atom' }),
    { ...p('extra', { why: 'no-property' }), property: null }, { ...p('size.width', { why: 'no-property' }), property: null },
  ].sort((a, b) => (a.property === null) - (b.property === null) || byCode(a.path, b.path));
  const word = { key: key(2), name: 'Lop' };
  const answer = copy({
    node: word.key, pov: { name: 'everyone' }, state: 'made', reducible: 'fails', count: 9, unplaced: 0, matches: 'fails',
    concepts: [{
      tapestryKey: B.key, name: B.name, tree: 'whole', atoms: 9, places,
      sets: [setRow(31, 'superset for the concept of breeds', { superset: true }), setRow(41, 'long-eared breeds', { inside: [31] }), setRow(42, 'dwarf breeds', { inside: [41], holds: true }), setRow(43, 'pet breeds', { inside: [31, 41], holds: true })],
    }],
  });
  return { word, concept: B, answer, coreNodes: coreOf(30, 'breed'), properties: propertiesOf(30, 'breed', places) };
}

module.exports = { key, ATOM, PROP, LOP, SOURCE, WORD, DATA, holland, proposed, change, core, tree, nested };
