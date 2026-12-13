'use strict';
/**
 * The graph the operation suite of story tapestry-explorer-read #7 seeds for test/helpers/graphFake.js (and
 * test/helpers/cypherGraphFake.js), and the Tapestry LMDB entries a run puts first: graph check-elements (ADR
 * tapestry-explorer-read/0007 Decisions 1 and 2; its test plan, "The seed"). It is story 5's seedWord() (wordGraph.js),
 * the same graph, store entries and hand answers, with two concepts and three words added, outside word's class thread.
 * Built by hand as wordGraph.js is, ASCII names only; every node added carries TapestryNode and a tapestryKey and is the
 * assistant's (TA, test/helpers/graphOpsSuite.js's).
 *
 *   ontology   a concept whose header carries the key `ontology` (oKeys.singular). Its JSON Schema asks word.wordTypes
 *              to contain "frame".
 *   frame      a concept whose header carries the key `frame`. Its JSON Schema requires frame.title.
 *   lattice    directly in ontology's superset and in frame's. Its Tapestry JSON holds frame.title and the word types
 *              ['word', 'ontology']: it fails ontology's JSON Schema with a contains finding that wants "frame", and
 *              passes frame's. So the word page's first reason for ontology is RS7's second form.
 *   scaffold   in both supersets, its Tapestry JSON with the same word types and a frame section with no title: it fails
 *              frame's too (a required finding at frame naming title), so RS7's first form.
 *   stray      in ontology's superset alone, with the same word types: frame is no concept of it, so RS7's first form,
 *              and its check-node answer holds no check of frame.
 *
 * Each of the three has a build date (wordGraph.js's BUILT_AT) and a store entry.
 *
 * seedMarks() → seedWord()'s shape ({ state, keys, addresses, names, expected, entries, tapestryJson, file(dir),
 * storeIn(dir), spoil(dir, ids) }), its keys, addresses, names, entries and tapestryJson holding the added nodes too
 * (ids ontology, ontology-superset, ontology-schema, frame, frame-superset, frame-schema, lattice, scaffold, stray).
 * expected.checks is seedWord()'s, unchanged. expected.marks holds the hand answers of the three added words, by id, in
 * expected.checks' shape: { built, builtAt, json, checks }, each check as graph check-node gives it, by concept name then
 * schema name, every finding in ajv's order with _schemas.js's words. Each was judged with ajv 8 ({ allErrors: true,
 * strict: false }) apart from the suites, as story 5's hand answers were.
 *
 * schemaConcepts(state) and elementsOf(state, key) walk a state apart from the code: the concept headers a keyed JSON
 * Schema node points to, and the elements a header's class thread reaches. check-elements.test.js's CE12 asks for every
 * element of every such concept, and holds the walk beside graph list-elements' answer in the same run.
 */

const crypto = require('crypto');
const S = require('./graphOpsSuite');
const { seedWord, BUILT_AT, BUILT_ISO } = require('./wordGraph');

/** ontology's JSON Schema: word.wordTypes must contain "frame". */
const ONTOLOGY_SCHEMA = Object.freeze({
  type: 'object',
  required: ['word'],
  properties: {
    word: { type: 'object', required: ['wordTypes'], properties: { wordTypes: { type: 'array', contains: { const: 'frame' } } } },
  },
});

/** frame's JSON Schema: frame.title is required. */
const FRAME_SCHEMA = Object.freeze({
  type: 'object',
  required: ['frame'],
  properties: { frame: { type: 'object', required: ['title'], properties: { title: { type: 'string' } } } },
});

/** The word types each added word's Tapestry JSON holds. */
const WORD_TYPES = Object.freeze(['word', 'ontology']);

function seedMarks({ owner = S.OWNER, ta = S.TA } = {}) {
  const seed = seedWord({ owner, ta });
  const s = seed.state;
  const { keys, addresses, names } = seed;

  const add = (id, labels, props) => {
    const k = crypto.randomUUID();
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { ...props, tapestryKey: k } };
    s.nodes.push(n);
    keys[id] = k;
    if (n.props.uuid) addresses[id] = n.props.uuid;
    names[id] = n.props.tapestryValue || n.props.name || null;
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const tag = (n, props) => {
    const t = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { ...props, tapestryKey: crypto.randomUUID() } };
    s.nodes.push(t);
    link(n, 'HAS_TAG', t);
  };
  const json = (n, value) => tag(n, { type: 'json', value: JSON.stringify(value) });
  const has = (holder, element) => link(holder, 'HAS_ELEMENT', element);

  /** A concept, as wordGraph.js's concept() makes one: header with names and json tags, superset, JSON Schema node. */
  function concept(id, { plural, oKey, schema }) {
    const name = id;
    const h = add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${ta}:${id}`, name, pubkey: ta });
    tag(h, { type: 'names', value: name, value1: plural });
    json(h, {
      word: { slug: `concept-header-for-the-concept-of-${plural}`, name: `concept header for the concept of ${plural}`, wordTypes: ['word', 'conceptHeader'] },
      conceptHeader: { oNames: { singular: name, plural }, oKeys: { singular: oKey, plural: `${oKey}s` } },
    });
    const sup = add(`${id}-superset`, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${ta}:${id}-superset`, name: `superset for the concept of ${plural}`, pubkey: ta });
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    const js = add(`${id}-schema`, ['NostrEvent', 'ListItem', 'JSONSchema'], { kind: 39999, uuid: `39999:${ta}:${id}-schema`, name: `JSON schema for the concept of ${plural}`, pubkey: ta });
    link(js, 'IS_THE_JSON_SCHEMA_FOR', h);
    json(js, {
      word: { slug: `json-schema-for-the-concept-of-${plural}`, name: `JSON schema for the concept of ${plural}`, wordTypes: ['word', 'jsonSchema'] },
      jsonSchema: { $schema: 'https://json-schema.org/draft/2020-12/schema', ...JSON.parse(JSON.stringify(schema)) },
    });
    return { h, sup };
  }
  const item = (id, name) => add(id, ['NostrEvent', 'ListItem'], { kind: 39999, uuid: `39999:${ta}:${id}`, name, pubkey: ta, tapestryJsonUpdatedAt: BUILT_AT });

  // ── the two concepts, each outside word's class thread ──
  const ontology = concept('ontology', { plural: 'ontologies', oKey: 'ontology', schema: ONTOLOGY_SCHEMA });
  const frame = concept('frame', { plural: 'frames', oKey: 'frame', schema: FRAME_SCHEMA });

  // ── the three words ──
  const lattice = item('lattice', 'lattice');
  has(ontology.sup, lattice);
  has(frame.sup, lattice);
  const scaffold = item('scaffold', 'scaffold');
  has(ontology.sup, scaffold);
  has(frame.sup, scaffold);
  has(ontology.sup, item('stray', 'stray'));

  // ── their store entries ──
  const w = (slug) => ({ slug, name: slug, wordTypes: [...WORD_TYPES] });
  const added = {
    lattice: { word: w('lattice'), frame: { title: 'lattice' } },
    scaffold: { word: w('scaffold'), frame: { note: 'no title yet' } },
    stray: { word: w('stray') },
  };
  for (const [id, data] of Object.entries(added)) {
    seed.tapestryJson[id] = data;
    seed.entries.push([keys[id], data]);
  }

  // ── the hand answers ──
  const ref = (id) => ({ tapestryKey: keys[id], name: names[id] });
  const conceptOf = (id, key) => ({ tapestryKey: keys[id], name: names[id], key });
  const check = (schemaId, conceptId, key, outcome, findings = [], olderWordSchema = false) => ({ schema: ref(schemaId), concept: conceptOf(conceptId, key), outcome, cause: null, problem: null, olderWordSchema, findings });
  const CONTAINS = '#/properties/word/properties/wordTypes/contains';
  /** ontology's check of a word whose word types are WORD_TYPES: each item's const finding, then the contains finding. */
  const ontologyFails = () => check('ontology-schema', 'ontology', 'ontology', 'fails', [
    ...WORD_TYPES.map((t, i) => ({ keyword: 'const', path: `word.wordTypes.${i}`, schemaPath: `${CONTAINS}/const`, params: { allowedValue: 'frame' }, words: `\`word.wordTypes.${i}\` must be equal to constant`, holds: t })),
    { keyword: 'contains', path: 'word.wordTypes', schemaPath: CONTAINS, params: { minContains: 1 }, words: '`word.wordTypes` must contain at least 1 valid item(s)', holds: [...WORD_TYPES], wants: 'frame' },
  ]);
  const held = (checks) => ({ built: true, builtAt: BUILT_ISO, json: 'held', checks });
  seed.expected.marks = {
    lattice: held([check('frame-schema', 'frame', 'frame', 'passes'), ontologyFails()]),
    scaffold: held([
      check('frame-schema', 'frame', 'frame', 'fails', [{ keyword: 'required', path: 'frame', schemaPath: '#/properties/frame/required', params: { missingProperty: 'title' }, words: '`frame.title` is required' }]),
      ontologyFails(),
    ]),
    stray: held([ontologyFails()]),
  };
  return seed;
}

/**
 * The keys of the concept headers of `state` that a keyed JSONSchema node points to through IS_THE_JSON_SCHEMA_FOR (a
 * key other than '{}'), each once, in the state's order: the concepts graph check-elements checks against.
 */
function schemaConcepts(state) {
  const byEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const keyed = (n) => n && typeof n.props.tapestryKey === 'string' && n.props.tapestryKey !== '' && n.props.tapestryKey !== '{}';
  const out = [];
  for (const r of state.rels) {
    if (r.type !== 'IS_THE_JSON_SCHEMA_FOR') continue;
    const js = byEid.get(r.from);
    const h = byEid.get(r.to);
    if (!keyed(js) || !js.labels.includes('JSONSchema') || !keyed(h) || !h.labels.includes('ConceptHeader')) continue;
    if (!out.includes(h.props.tapestryKey)) out.push(h.props.tapestryKey);
  }
  return out;
}

/**
 * The keys of the elements the class thread of the header keyed `key` reaches in `state`, each once, in the state's
 * order: its supersets (IS_THE_CONCEPT_FOR to a Superset), every set IS_A_SUPERSET_OF reaches from them, to any depth,
 * then HAS_ELEMENT to a keyed node (a key other than '{}') that is no change entry. Worked out apart from the code, so a
 * suite can hold it beside graph list-elements' answer.
 */
function elementsOf(state, key) {
  const byEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const header = state.nodes.find((n) => n.props.tapestryKey === key);
  if (!header) return [];
  const out = (eid, type) => state.rels.filter((r) => r.from === eid && r.type === type).map((r) => r.to);
  const seen = new Set(out(header.eid, 'IS_THE_CONCEPT_FOR').filter((eid) => byEid.get(eid).labels.includes('Superset')));
  const queue = [...seen];
  while (queue.length) {
    for (const next of out(queue.shift(), 'IS_A_SUPERSET_OF')) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  }
  const held = new Set([...seen].flatMap((eid) => out(eid, 'HAS_ELEMENT')));
  return state.nodes
    .filter((n) => held.has(n.eid) && typeof n.props.tapestryKey === 'string' && n.props.tapestryKey !== '' && n.props.tapestryKey !== '{}' && !n.labels.includes('GraphChange'))
    .map((n) => n.props.tapestryKey);
}

module.exports = { seedMarks, schemaConcepts, elementsOf, ONTOLOGY_SCHEMA, FRAME_SCHEMA, WORD_TYPES };
