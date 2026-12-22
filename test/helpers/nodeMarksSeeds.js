'use strict';
/**
 * The seeds of story tapestry-explorer-validation #1's operation suites: graph list-words, graph check-nodes and graph
 * list-nodes' `words` input (ADR tapestry-explorer-validation/0001 Decisions 1 to 3; its test plan, "The seeds"). Each
 * is an earlier story's seed, unchanged in its own helper, with nodes added to its state here, in the suite's run, so
 * the earlier suites keep their graphs. Every node added carries TapestryNode and a fixed key, nodesTableGraph.js's
 * keyOf of an id that starts "validation ", so the order by key is the same on every run.
 *
 *   marksAsWords()    test/helpers/marksGraph.js's seedMarks(), with its store entries, and:
 *                       - created_at on every node labelled NostrEvent. wordGraph.js writes none, and with none R1's
 *                         placeholder test (src/operations/brain-rules/r1.js's PLACEHOLDER, which list-nodes' kind
 *                         test runs) calls every such node a placeholder, so the seed would hold no word at all. Every
 *                         node made from a signed record carries created_at on an instance;
 *                       - 'person-reached': a NostrUser that animal's superset holds through HAS_ELEMENT, so a concept's
 *                         class thread reaches it: a person node, no word (list-nodes' Decision 2; B20);
 *                       - 'placeholder': a NostrEvent with no created_at that dog's header points to through REFERENCES,
 *                         R1's first form: a placeholder, no word.
 *                     → seedMarks()'s shape, keys and names holding the two added ids.
 *   addWord(seed, id, { name, labels, author, holder })  a word added to a Nodes seed (nodesTableGraph.js's seedNodes()):
 *                     a list item with created_at, its uuid and pubkey `author`'s (the assistant's by default), and the
 *                     extra `labels`, held through HAS_ELEMENT by the set the seed keys as `holder` ('dog-superset' by
 *                     default, so dog, animal and word reach it). No name when `name` is null. → its key.
 *   ORDER_WORDS       the words CN11 adds to the Nodes seed for the name and label orders, [id, name, labels]: Zebra
 *                     and zebra (equal lowercased), Apple and two named apple (equal as written, so tapestryKey decides),
 *                     two with no name, and one that carries the label ScoreCard.
 *   addOrderWords(seed)       adds ORDER_WORDS. → their ids.
 *   addPeerWord(seed)         adds 'peer-word', "peer word", by PEERS.nouser, an author with no NostrUser node, whom the
 *                             owner's point of view leaves out, as it leaves out the seed's "their note". → its key.
 *   addBulkWords(seed, n)     adds n words, "bulk word 1" to "bulk word <n>", to dog's superset. → their keys.
 *   addKinds(seed, n)         story 2: adds n concepts to a marks seed (marksAsWords()), "kind 1" to "kind <n>", each outside
 *                             word's class thread with a JSON Schema of its own, which requires the title of its section
 *                             (kind1.title), and with two words, each with a build date and a store entry:
 *                             'kind-<i>-fits', whose section has a title, and 'kind-<i>-lacks', whose section has a note
 *                             and no title. → their ids.
 *   addReferredKind(seed)     story 2: adds one more such concept, "referred", whose JSON Schema node's json tag is an
 *                             LMDB reference (lmdb:<key>) to a store entry, with 'referred-fits' and 'referred-lacks'.
 *                             → { id, reference }, the store's key.
 *   kindSchema(section, field)   the json tag's object of such a concept: its section requires `field`.
 *   withoutElements(seed)     takes out every HAS_ELEMENT, so no concept's class thread reaches any node: no word.
 *   keyedRows(state)          the keys of every node the reads list as a row: labelled TapestryNode, its tapestryKey
 *                             text other than '' and '{}'.
 *   elementTargets(state)     the keys of every keyed node some set holds through HAS_ELEMENT, no change entry among
 *                             them: a superset of the words, worked out apart from the code, for which a suite sends the
 *                             word page's reads.
 */

const S = require('./graphOpsSuite');
const { BUILT_AT } = require('./wordGraph');
const { seedMarks } = require('./marksGraph');
const { keyOf } = require('./nodesTableGraph');
const { PEERS } = require('./elementsGraph');

const CREATED = 1765000000;
const fixedKey = (id) => keyOf(`validation ${id}`);
const nodeOf = (state, key) => state.nodes.find((n) => n.props.tapestryKey === key) || null;
const link = (state, from, type, to) => { state.rels.push({ eid: state.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };

function marksAsWords() {
  const seed = seedMarks();
  const s = seed.state;
  for (const n of s.nodes) if (n.labels.includes('NostrEvent') && n.props.created_at === undefined) n.props.created_at = CREATED;
  const add = (id, labels, props) => {
    const key = fixedKey(id);
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { ...props, tapestryKey: key } };
    s.nodes.push(n);
    seed.keys[id] = key;
    seed.names[id] = props.name || null;
    if (props.uuid) seed.addresses[id] = props.uuid;
    return n;
  };
  const animalSuperset = nodeOf(s, seed.keys['animal-superset']);
  const dogHeader = nodeOf(s, seed.keys.dog);
  if (!animalSuperset || !dogHeader) throw new Error('nodeMarksSeeds.js: the marks seed has no animal superset or dog header to hang the added nodes on');
  link(s, animalSuperset, 'HAS_ELEMENT', add('person-reached', ['NostrUser'], { pubkey: PEERS.hi, influence: 0.2 }));
  // Added after created_at was given out, so it keeps none: R1's first form.
  link(s, dogHeader, 'REFERENCES', add('placeholder', ['NostrEvent'], { uuid: `39998:${PEERS.hi}:validation-placeholder` }));
  return seed;
}

function addWord(seed, id, { name = null, labels = [], author = S.TA, holder = 'dog-superset' } = {}) {
  const s = seed.state;
  const set = nodeOf(s, seed.keys[holder]);
  if (!set) throw new Error(`nodeMarksSeeds.js: the seed keys no ${holder} to hold ${id}`);
  const key = fixedKey(id);
  const props = { kind: 39999, uuid: `39999:${author}:validation-${id}`, pubkey: author, created_at: CREATED, tapestryKey: key };
  if (name !== null) props.name = name;
  const n = { eid: s.nextEid++, labels: ['NostrEvent', 'ListItem', ...labels, 'TapestryNode'], props };
  s.nodes.push(n);
  link(s, set, 'HAS_ELEMENT', n);
  seed.keys[id] = key;
  return key;
}

const ORDER_WORDS = Object.freeze([
  ['order-zebra-upper', 'Zebra', []],
  ['order-zebra-lower', 'zebra', []],
  ['order-apple-upper', 'Apple', []],
  ['order-apple-a', 'apple', []],
  ['order-apple-b', 'apple', []],
  ['order-nameless-a', null, []],
  ['order-nameless-b', null, []],
  ['order-scorecard', 'mango', ['ScoreCard']],
]);

function addOrderWords(seed) {
  for (const [id, name, labels] of ORDER_WORDS) addWord(seed, id, { name, labels });
  return ORDER_WORDS.map(([id]) => id);
}

function addPeerWord(seed) {
  return addWord(seed, 'peer-word', { name: 'peer word', author: PEERS.nouser });
}

function addBulkWords(seed, n) {
  return Array.from({ length: n }, (_, i) => addWord(seed, `bulk-word-${i + 1}`, { name: `bulk word ${i + 1}` }));
}

/** A kind's JSON Schema node's JSON: `section` is required, and in it `field`. */
const kindSchema = (section, field) => ({
  word: { slug: `json-schema-for-the-concept-of-${section}s`, name: `JSON schema for the concept of ${section}s`, wordTypes: ['word', 'jsonSchema'] },
  jsonSchema: { type: 'object', required: [section], properties: { [section]: { type: 'object', required: [field], properties: { title: { type: 'string' }, note: { type: 'string' } } } } },
});

/** One concept of addKinds and addReferredKind: its header, superset and JSON Schema node, `tagValue` its json tag, and its two words. */
function addKind(seed, id, section, tagValue) {
  const s = seed.state;
  const add = (nodeId, labels, props) => {
    const key = fixedKey(nodeId);
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { ...props, tapestryKey: key } };
    s.nodes.push(n);
    if (labels[0] !== 'NostrEventTag') { seed.keys[nodeId] = key; seed.names[nodeId] = props.name; seed.addresses[nodeId] = props.uuid; }
    return n;
  };
  const event = (nodeId, kind, labels, name, more = {}) => add(nodeId, ['NostrEvent', ...labels], { kind, uuid: `${kind}:${S.TA}:validation-${nodeId}`, name, pubkey: S.TA, created_at: CREATED, ...more });
  const tag = (n, nodeId, props) => link(s, n, 'HAS_TAG', add(nodeId, ['NostrEventTag'], props));
  const h = event(id, 39998, ['ListHeader', 'ConceptHeader'], section);
  tag(h, `${id}-names`, { type: 'names', value: section, value1: `${section}s` });
  tag(h, `${id}-json`, { type: 'json', value: JSON.stringify({ conceptHeader: { oNames: { singular: section, plural: `${section}s` }, oKeys: { singular: section, plural: `${section}s` } } }) });
  const sup = event(`${id}-superset`, 39999, ['ListItem', 'Superset'], `superset for the concept of ${section}s`);
  link(s, h, 'IS_THE_CONCEPT_FOR', sup);
  const js = event(`${id}-schema`, 39999, ['ListItem', 'JSONSchema'], `JSON schema for the concept of ${section}s`);
  link(s, js, 'IS_THE_JSON_SCHEMA_FOR', h);
  tag(js, `${id}-schema-json`, { type: 'json', value: tagValue });
  for (const [end, held] of [['fits', { title: 'a title' }], ['lacks', { note: 'no title' }]]) {
    const wordId = `${id}-${end}`;
    link(s, sup, 'HAS_ELEMENT', event(wordId, 39999, ['ListItem'], `${section} ${end}`, { tapestryJsonUpdatedAt: BUILT_AT }));
    const data = { word: { slug: wordId, name: `${section} ${end}` }, [section]: held };
    seed.tapestryJson[wordId] = data;
    seed.entries.push([seed.keys[wordId], data]);
  }
  return id;
}

function addKinds(seed, n) {
  return Array.from({ length: n }, (_, i) => addKind(seed, `kind-${i + 1}`, `kind${i + 1}`, JSON.stringify(kindSchema(`kind${i + 1}`, 'title'))));
}

function addReferredKind(seed) {
  const reference = fixedKey('referred schema entry');
  addKind(seed, 'referred', 'referred', `lmdb:${reference}`);
  seed.entries.push([reference, kindSchema('referred', 'title')]);
  return { id: 'referred', reference };
}

function withoutElements(seed) {
  seed.state.rels = seed.state.rels.filter((r) => r.type !== 'HAS_ELEMENT');
  return seed;
}

const keyed = (n) => n.labels.includes('TapestryNode') && typeof n.props.tapestryKey === 'string' && n.props.tapestryKey !== '' && n.props.tapestryKey !== '{}';

function keyedRows(state) {
  return state.nodes.filter(keyed).map((n) => n.props.tapestryKey);
}

function elementTargets(state) {
  const held = new Set(state.rels.filter((r) => r.type === 'HAS_ELEMENT').map((r) => r.to));
  return state.nodes.filter((n) => held.has(n.eid) && keyed(n) && !n.labels.includes('GraphChange')).map((n) => n.props.tapestryKey);
}

module.exports = { CREATED, marksAsWords, addWord, ORDER_WORDS, addOrderWords, addPeerWord, addBulkWords, addKinds, addReferredKind, kindSchema, withoutElements, keyedRows, elementTargets };
