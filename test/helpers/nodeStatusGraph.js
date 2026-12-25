'use strict';
/**
 * The seed of the whole graph's Node Status (story graph-health-overview #2; ADR graph-health-overview/0002): a small graph
 * built by hand, with one node for each thing the two reads must tell apart, and the Tapestry LMDB entries behind it. Every
 * node is the assistant's, carries TapestryNode and has a tapestryKey, unless said otherwise.
 *
 * Concepts, each a header and a superset. word's superset holds animal's, which holds dog's; the rest stand apart. word's
 * superset also has every core node as an element, so each is a word.
 *   animal, dog     a JSON Schema that wants animal.name, and one that wants dog.breed
 *   cat             its two copies differ: the Tapestry LMDB's wants cat.lives, the json tag's wants nothing
 *   gone            its JSON Schema is in the json tag alone; broken: the Tapestry LMDB's can't be used, the json tag's can
 *   pair            two JSON Schemas, one that wants pair, one that wants pair.second
 *   relationship    a JSON Schema that wants relationship
 *   atom            a JSON Schema that wants atom, which no Atom is checked against, since an Atom is no word
 *   word, bare, tapestry-value     none
 *
 * VALIDATION is each word's answer by hand: [outcome, causes, concepts].
 *
 * Not words: three Atoms and a value node, which their own concepts reach; a person, a tag and a placeholder that dog's
 * superset holds; and the orphans, ORPHANS by hand: the tags, two change entries, a person, three score cards (one with
 * both labels), a set, a node with no name, and a placeholder rex refers to.
 * rex has two Atoms; one of them has an Atom under it, and is no word.
 *
 * seedStatus({ keyProblems, sharedLabelled, pad }) → { state, keys, addresses, entries, file(dir) }
 *   keyProblems     adds KEYED, by hand: five nodes with no usable tapestryKey (a word with none, a word and a tag keyed
 *                   {}, a tag keyed '' that a set holds, a person with none), and two keys on more than one node (a word's and a tag's;
 *                   three words'), where only one of the nodes carries TapestryNode, as the uniqueness rule allows
 *   sharedLabelled  adds a third such key, on two words that both carry TapestryNode: only where there is no such rule
 *   pad: { tags | orphans | keyless: n }   adds n tags, n nodes that belong to nothing, or n tags with no tapestryKey
 */

const path = require('path');
const crypto = require('crypto');
const S = require('./graphOpsSuite');
const { emptyState, writeState } = require('./graphFake');

const wants = (...at) => at.reduceRight((inner, key) => ({ type: 'object', required: [key], properties: { [key]: inner } }), {});
const CONCEPTS = ['word', 'animal', 'dog', 'cat', 'gone', 'broken', 'pair', 'relationship', 'bare', 'atom', 'tapestry-value'];
/** [node, concept, the json tag's JSON Schema, the Tapestry LMDB's or null] */
const SCHEMAS = [
  ['animal-schema', 'animal', wants('animal', 'name'), wants('animal', 'name')],
  ['dog-schema', 'dog', wants('dog', 'breed'), wants('dog', 'breed')],
  ['cat-schema', 'cat', { type: 'object' }, wants('cat', 'lives')],
  ['gone-schema', 'gone', { type: 'object' }, null],
  ['broken-schema', 'broken', { type: 'object' }, { type: 'nonsense' }],
  ['pair-schema-a', 'pair', wants('pair'), wants('pair')],
  ['pair-schema-b', 'pair', wants('pair', 'second'), wants('pair', 'second')],
  ['relationship-schema', 'relationship', wants('relationship'), wants('relationship')],
  ['atom-schema', 'atom', wants('atom'), wants('atom')],
];
/** [word, the concepts whose supersets hold it, its Tapestry JSON (undefined: no entry)] */
const WORDS = [
  ['rex', ['dog'], { animal: { name: 'Rex' }, dog: { breed: 'collie' } }],
  ['misfit', ['dog'], { word: {} }],
  ['half', ['dog'], { animal: { name: 'Half' } }],
  ['blank', ['dog'], undefined],
  ['garbled', ['dog'], 'not an object'],
  ['tom', ['cat'], { cat: {} }],
  ['lost', ['gone'], { gone: {} }],
  ['both', ['dog', 'gone'], { animal: { name: 'Both' } }],
  ['cracked', ['broken'], { broken: {} }],
  ['neither', ['broken', 'gone'], undefined],
  ['twofold', ['pair'], { pair: {} }],
  ['loose', ['bare'], undefined],
  ['record', ['relationship'], undefined],
  ['tagged-record', ['relationship'], undefined],
  ['nameless', ['bare'], undefined],
];
const VALIDATION = Object.freeze({
  rex: ['passes', [], []],
  misfit: ['fails', ['does-not-fit'], ['dog', 'animal']],
  half: ['fails', ['does-not-fit'], ['dog']],
  blank: ['fails', ['no-json'], []],
  garbled: ['unchecked', ['unreadable-json'], []],
  tom: ['fails', ['does-not-fit'], ['cat']],
  lost: ['unchecked', ['schema'], ['gone']],
  both: ['fails', ['does-not-fit'], ['dog']],
  cracked: ['unchecked', ['schema'], ['broken']],
  neither: ['unchecked', ['schema'], ['broken', 'gone']],
  twofold: ['fails', ['does-not-fit'], ['pair']],
  loose: [null, [], []],
  record: ['unchecked', ['no-document'], []],
  'tagged-record': ['fails', ['no-json'], []],
  nameless: [null, [], []],
});
const CORE = CONCEPTS.flatMap((c) => [c, `${c}-superset`]).concat(SCHEMAS.map(([id]) => id));
/** Eleven tags: the nine JSON Schemas' json tags, tagged-record's, and one on nothing. */
const ORPHANS = Object.freeze({ total: 20, tags: 11, changes: 2, people: 1, cards: 3, others: 3 });
const LISTED_ORPHANS = ['lonely-set', 'no-name', 'placeholder'];
const KEYED = Object.freeze({
  keys: { outcome: 'fails', missing: 5, shared: 2, sharers: 5 },
  // What the added nodes add: orphans that are tags or people, and words.
  tags: 2, people: 1, words: 6,
  rows: { 'keyless-word': ['word', 'missing'], 'braces-word': ['word', 'missing'], 'braces-tag': ['tag-node', 'missing'], 'empty-tag': ['tag-node', 'missing'], 'keyless-person': ['person-node', 'missing'], 'twin-word': ['word', 'shared', 2], 'twin-tag': ['tag-node', 'shared', 2], 'triple-1': ['word', 'shared', 3], 'triple-2': ['word', 'shared', 3], 'triple-3': ['word', 'shared', 3] },
});

function seedStatus({ keyProblems = false, sharedLabelled = false, pad = {} } = {}) {
  const s = emptyState();
  if (!s.nextEid) s.nextEid = 1;
  const keys = {};
  const addresses = {};
  const node = {};
  const add = (id, labels, props = {}, { key = crypto.randomUUID(), tapestry = true } = {}) => {
    const n = { eid: s.nextEid++, labels: [...labels, ...(tapestry ? ['TapestryNode'] : [])], props: { ...props, ...(key === null ? {} : { tapestryKey: key }) } };
    s.nodes.push(n);
    if (id) { node[id] = n; keys[id] = key; addresses[id] = props.uuid || null; }
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const event = (id, labels, name = id, opts = {}) => add(id, ['NostrEvent', 'ListItem', ...labels], { kind: 39999, uuid: `39999:${S.TA}:${id}`, pubkey: S.TA, created_at: 1765000000, ...(name ? { name } : {}) }, opts);
  const jsonTag = (n, value) => link(n, 'HAS_TAG', add(null, ['NostrEventTag'], { type: 'json', value: JSON.stringify(value) }));
  const holds = (concept, n) => link(node[`${concept}-superset`], 'HAS_ELEMENT', n);

  for (const c of CONCEPTS) {
    add(c, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${S.TA}:${c}`, pubkey: S.TA, created_at: 1765000000, name: c.replace('-', ' ') });
    event(`${c}-superset`, ['Superset']);
    link(node[c], 'IS_THE_CONCEPT_FOR', node[`${c}-superset`]);
  }
  link(node['word-superset'], 'IS_A_SUPERSET_OF', node['animal-superset']);
  link(node['animal-superset'], 'IS_A_SUPERSET_OF', node['dog-superset']);
  const entries = [];
  for (const [id, c, tagged, stored] of SCHEMAS) {
    const n = event(id, ['JSONSchema']);
    link(n, 'IS_THE_JSON_SCHEMA_FOR', node[c]);
    jsonTag(n, { jsonSchema: tagged });
    if (stored) entries.push([keys[id], { jsonSchema: stored }]);
  }
  for (const id of CORE) holds('word', node[id]);
  for (const [id, concepts, json] of WORDS) {
    const n = event(id, [], id === 'nameless' ? null : id);
    for (const c of concepts) holds(c, n);
    if (json !== undefined) entries.push([keys[id], json]);
  }
  jsonTag(node['tagged-record'], { relationship: {} });

  for (const id of ['atom-1', 'atom-2', 'atom-3']) holds('atom', add(id, ['Atom']));
  holds('tapestry-value', add('value', ['TapestryValue'], {}, { key: 'collie' }));
  for (const [from, to] of [['rex', 'atom-1'], ['rex', 'atom-2'], ['atom-1', 'atom-3']]) link(node[from], 'IS_ATOMIZED_INTO', node[to]);
  holds('dog', add('person-in', ['NostrUser'], { pubkey: 'a1'.repeat(32) }));
  holds('dog', add('tag-in', ['NostrEventTag'], { type: 'p', value: 'x' }));
  holds('dog', add('placeholder-in', ['NostrEvent'], { uuid: `39999:${S.TA}:placeholder-in` }));
  link(node.rex, 'REFERENCES', node['placeholder-in']);

  add('tag-out', ['NostrEventTag'], { type: 'd', value: 'y' });
  for (const id of ['change-1', 'change-2']) add(id, ['GraphChange'], { operation: 'graph add-node', at: '2026-12-01T00:00:00Z' });
  add('person-out', ['NostrUser'], { pubkey: 'b2'.repeat(32) });
  add('card-1', ['NostrUserWotMetricsCard']);
  add('card-2', ['SetOfNostrUserWotMetricsCards']);
  add('card-3', ['NostrUserWotMetricsCard', 'SetOfNostrUserWotMetricsCards']);
  event('lonely-set', ['Set'], 'a lonely set');
  event('no-name', [], null);
  add('placeholder', ['NostrEvent'], { uuid: `39999:${S.TA}:placeholder` });
  link(node.rex, 'REFERENCES', node.placeholder);

  if (keyProblems) {
    const other = { tapestry: false };
    holds('bare', event('keyless-word', [], 'keyless-word', { key: null }));
    holds('bare', event('braces-word', [], 'braces-word', { key: '{}' }));
    add('braces-tag', ['NostrEventTag'], { type: 'd', value: 'braces-tag' }, { key: '{}', ...other });
    holds('bare', add('empty-tag', ['NostrEventTag'], { type: 'd', value: 'empty-tag' }, { key: '' }));
    add('keyless-person', ['NostrUser'], { pubkey: 'c3'.repeat(32) }, { key: null, ...other });
    const [two, three] = [crypto.randomUUID(), crypto.randomUUID()];
    holds('dog', event('twin-word', [], 'twin-word', { key: two }));
    add('twin-tag', ['NostrEventTag'], { type: 'd', value: 'twin-tag' }, { key: two, ...other });
    [1, 2, 3].forEach((i) => holds('bare', event(`triple-${i}`, [], `triple-${i}`, { key: three, tapestry: i === 1 })));
  }
  if (sharedLabelled) {
    const key = crypto.randomUUID();
    for (const i of [1, 2]) holds('bare', event(`same-${i}`, [], `same-${i}`, { key }));
  }
  for (let i = 0; i < (pad.tags || 0); i++) add(null, ['NostrEventTag'], { type: 'd', value: `${i}` }, { key: `pad-${i}` });
  for (let i = 0; i < (pad.orphans || 0); i++) add(null, ['ListItem'], { name: `pad ${i}` }, { key: `pad-${i}` });
  for (let i = 0; i < (pad.keyless || 0); i++) add(null, ['NostrEventTag'], { type: 'd', value: `${i}` }, { key: null });
  return { state: s, keys, addresses, entries, file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; } };
}

/** Every node a class thread reaches in `state`, walked apart from the code → a Set of eids. */
function reachedIn(state) {
  const out = (eid, type) => state.rels.filter((r) => r.from === eid && r.type === type).map((r) => r.to);
  const sets = new Set(state.nodes.filter((n) => n.labels.includes('ConceptHeader')).flatMap((n) => out(n.eid, 'IS_THE_CONCEPT_FOR')));
  for (const set of sets) out(set, 'IS_A_SUPERSET_OF').forEach((x) => sets.add(x));
  return new Set([...sets].flatMap((set) => out(set, 'HAS_ELEMENT')));
}

module.exports = { seedStatus, reachedIn, CONCEPTS, WORD_IDS: [...CORE, ...WORDS.map(([id]) => id)], VALIDATION, ORPHANS, LISTED_ORPHANS, KEYED };
