'use strict';
/**
 * The graph the operation suites of story tapestry-explorer-read #5 seed for test/helpers/graphFake.js, and the
 * Tapestry LMDB entries a run puts first: graph list-validation-nodes, graph check-node and graph list-node-concepts
 * (ADR tapestry-explorer-read/0005 Decisions 1 to 4 and 9; its test plan, "The seed"). It is built by hand, as
 * conceptPartsGraph.js is, with ASCII names only. Every node carries TapestryNode and a tapestryKey unless it says
 * otherwise, and every node is the assistant's (TA, test/helpers/graphOpsSuite.js's).
 *
 * The class thread's types are firmware's: IS_THE_CONCEPT_FOR from a header to its superset, IS_A_SUPERSET_OF from a set
 * to a set, HAS_ELEMENT from a set to an element, and IS_THE_JSON_SCHEMA_FOR from a JSON Schema node to its header. A
 * concept is a header (ConceptHeader and ListHeader) with a names tag and a json tag holding its oKeys, a superset, and a
 * JSON Schema node (JSONSchema) whose json tag holds { word, jsonSchema }. word's header is at word's firmware address,
 * 39998:<TA>:word. "Under" means the concept's superset sits in a set below the other concept's superset.
 *
 *   word             word's superset holds the set "word kinds", which holds the supersets of animal, concept header,
 *                    relationship and tapestry. Its JSON Schema is the old install's: word.wordTypes' items must be one
 *                    of 47 listed types (WORD_TYPES, in that order), and 47 "if, then" pairs, one for each listed type
 *                    in A to Z order, say: if the word types contain X, word.wordTypes must be const X.
 *   spot             irish setter under dog under animal under word: irish setter's superset sits in "dogs by breed",
 *                    a set of dog; dog's second superset sits in "animals by kind", a set of animal. Spot is directly in
 *                    irish setter's superset. Its Tapestry JSON passes animal's, dog's and word's, and fails irish
 *                    setter's: the field irishSetter.coat is missing. It holds no word types, so word's pairs ask nothing.
 *   rover            dog's first superset holds Rover and sits under nothing, so Rover is an element of dog alone (the
 *                    owner's check figure). dog has two supersets so that Spot's chain and Rover's figure both hold in one
 *                    graph. Rover's Tapestry JSON passes dog's and holds the word types word, dog and goldenRetriever.
 *   dog header       dog's own header, directly in concept header's superset, so an element of concept header and word.
 *                    Its Tapestry JSON's word types are word and conceptHeader: it passes concept header's, and fails
 *                    word's on two pairs, conceptHeader's then word's, each a const finding holding the list.
 *   built gone       "tapestry protocol": graph under tapestry under word, directly in graph's superset, with a build
 *                    date (BUILT_AT, in seconds) and no store entry. ms date, text date and zero date sit beside it with
 *                    the date in milliseconds, as a string and as 0; never built with no date; hollow with a date and an
 *                    entry whose data is null. None has a Tapestry JSON.
 *   record           "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays", directly in
 *                    relationship's superset. Its Tapestry JSON has no section relationship (required at the top) and the
 *                    word types [word] (word's pair for word).
 *   newcomer         directly in word's superset. Its word types are [irishSetter], which word's list lacks: one enum
 *                    finding at word.wordTypes.0, the stale list judge().check sets aside for word and check-node doesn't.
 *   twin             pair has two JSON Schema nodes, named A and B, B with the lower tapestryKey (PAIR_KEYS). A requires
 *                    pair; B requires pair and graphContext. Twin's Tapestry JSON has pair and no graphContext.
 *   broken held, broken bare   each an element of three concepts whose JSON Schema the Explorer can't use: tagless
 *                    schema (its schema node has no json tag), torn schema (its json tag is no JSON) and wrong schema
 *                    (its schema doesn't compile). broken held has a Tapestry JSON; broken bare has none and no date.
 *   garbled          directly in dog's first superset; its store entry's data is a string.
 *   checker          validation tool's JSON Schema asks word.wordTypes to contain "validationTool"; Checker's word types
 *                    are word and tool.
 *   mutt             kennel's JSON Schema allows kennel.breed one of 47 breeds (BREEDS); Mutt's is "poodle".
 *   relic            closed form's JSON Schema takes word, closedForm and graphContext and nothing else at the top; Relic's
 *                    Tapestry JSON holds cameFrom, as the install record writes it, and the node carries cameFrom too.
 *   squeaky          toy's superset holds the sets balls, chew toys, loose toys (keyed {}) and spare toys (no key), and
 *                    Squeaky is directly in all five. Its word types hold a number: ['word', 'toy', 7].
 *   chicken          hen's and egg's supersets each hold the other: a loop. Chicken is directly in hen's superset. Its
 *                    word types are the string "hen".
 *   plain            an element of box and crate. Box has a JSON Schema node, a node that points to box's header through
 *                    IS_THE_JSON_SCHEMA_FOR with no JSONSchema label, and a JSONSchema node keyed {}. Crate has no JSON
 *                    Schema node, and its header's tapestryValue, crate, differs from its name.
 *   outside          orphan set, a set no concept reaches; tag node, a keyed NostrEventTag on it; change entry, a keyed
 *                    GraphChange.
 *
 * seedWord() → { state, keys, addresses, names, expected, entries, file(dir), storeIn(dir), spoil(dir, ids) }. keys maps
 * each named node to its tapestryKey, addresses each to its uuid, names each to its name as an answer gives it. entries
 * are the store's [tapestryKey, data] pairs; storeIn(dir) puts them into <dir>/lmdb, the store a child of
 * graphOpsSuite.js's childEnv(dir) opens. spoil(dir, ids) then puts over each named node's entry bytes the store can't
 * decode (UNDECODABLE; review round 1 of story 5, Non-blocking 3). expected holds the hand answers, by the seed's ids
 * (below).
 */

const path = require('path');
const crypto = require('crypto');
const { emptyState, writeState } = require('./graphFake');
const S = require('./graphOpsSuite');

/** A build date, 16 Nov 2026 at 09:08 UTC, in Unix seconds, as the derive step writes tapestryJsonUpdatedAt. */
const BUILT_AT = Date.UTC(2026, 10, 16, 9, 8) / 1000;
/** The same date as check-node answers it, an ISO 8601 string (the suites compare it by Date.parse). */
const BUILT_ISO = new Date(BUILT_AT * 1000).toISOString();

/** pair's two JSON Schema nodes: B, second by name, has the lower key. */
const PAIR_KEYS = Object.freeze({
  low: '10000000-0000-4000-8000-0000000000e5',
  high: 'f0000000-0000-4000-8000-0000000000e5',
});

/** word's old allowed list of word types: 47, as the owner's instance holds (story 5, Planning evidence). */
const WORD_TYPES = Object.freeze([
  'word', 'conceptHeader', 'superset', 'set', 'property', 'jsonSchema', 'relationship', 'relationshipType', 'graph',
  'tapestry', 'animal', 'dog', 'list', 'listHeader', 'listItem', 'nostrUser', 'nostrRelay', 'nostrEvent', 'image',
  'person', 'organization', 'place', 'event', 'book', 'article', 'note', 'tag', 'topic', 'language', 'country', 'city',
  'color', 'shape', 'number', 'unit', 'currency', 'website', 'software', 'license', 'project', 'task', 'question',
  'answer', 'claim', 'source', 'quote', 'glossaryEntry',
]);

/** kennel's allowed breeds: 47, poodle not among them. */
const BREEDS = Object.freeze([
  'affenpinscher', 'akita', 'basenji', 'beagle', 'bloodhound', 'borzoi', 'boxer', 'briard', 'bulldog', 'chihuahua',
  'chowChow', 'collie', 'corgi', 'dachshund', 'dalmatian', 'dingo', 'greyhound', 'harrier', 'havanese', 'husky',
  'keeshond', 'komondor', 'kuvasz', 'labrador', 'leonberger', 'lowchen', 'malamute', 'maltese', 'mastiff', 'newfoundland',
  'otterhound', 'papillon', 'pekingese', 'pointer', 'pug', 'puli', 'rottweiler', 'saluki', 'samoyed', 'schipperke',
  'shiba', 'sloughi', 'spaniel', 'terrier', 'vizsla', 'weimaraner', 'whippet',
]);

/** word's old JSON Schema: the allowed list, and a pair for each listed type, the pairs in A to Z order. */
function oldWordSchema() {
  const pair = (t) => ({
    if: { properties: { word: { properties: { wordTypes: { contains: { const: t } } } } } },
    then: { properties: { word: { properties: { wordTypes: { const: t } } } } },
  });
  return {
    type: 'object',
    required: ['word'],
    properties: {
      word: {
        type: 'object',
        required: ['slug', 'name'],
        properties: { slug: { type: 'string' }, name: { type: 'string' }, wordTypes: { type: 'array', items: { enum: [...WORD_TYPES] } } },
      },
    },
    allOf: [...WORD_TYPES].sort().map(pair),
  };
}

function seedWord({ owner = S.OWNER, ta = S.TA } = {}) {
  const s = emptyState();
  const keys = {};
  const addresses = {};
  const nodes = {};

  const add = (id, labels, props, key) => {
    const p = { ...props };
    const k = key === undefined ? crypto.randomUUID() : key;
    if (k !== null) p.tapestryKey = k;
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: p };
    s.nodes.push(n);
    if (id) {
      nodes[id] = n;
      if (k !== null) keys[id] = k;
      if (p.uuid) addresses[id] = p.uuid;
    }
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const tag = (n, props, id = null) => link(n, 'HAS_TAG', add(id, ['NostrEventTag'], props));
  const json = (n, value) => tag(n, { type: 'json', value: typeof value === 'string' ? value : JSON.stringify(value) });
  const sub = (holder, held) => link(holder, 'IS_A_SUPERSET_OF', held);
  const has = (holder, element) => link(holder, 'HAS_ELEMENT', element);
  const set = (id, name, { key } = {}) => add(id, ['NostrEvent', 'ListItem', 'Set'], { kind: 39999, uuid: `39999:${ta}:${id}`, name, pubkey: ta }, key);
  /** An element: a list item, with its build date when it has one. */
  const item = (id, name, { built, labels = [] } = {}) => add(id, ['NostrEvent', 'ListItem', ...labels], {
    kind: 39999, uuid: `39999:${ta}:${id}`, name, pubkey: ta, ...(built === undefined ? {} : { tapestryJsonUpdatedAt: built }),
  });
  /** A JSON Schema node's json tag, as create-concept writes one. */
  const schemaJson = (plural, jsonSchema) => ({
    word: { slug: `json-schema-for-the-concept-of-${plural.replace(/ /g, '-')}`, name: `JSON schema for the concept of ${plural}`, wordTypes: ['word', 'jsonSchema'] },
    jsonSchema: { $schema: 'https://json-schema.org/draft/2020-12/schema', ...jsonSchema },
  });

  /**
   * A concept: its header with names and json tags, its superset, and its JSON Schema node with `schema` in its json
   * tag (an object for a jsonSchema section, a string as the tag's value, null for a node with no json tag, undefined
   * for no node). → { h, sup }.
   */
  function concept(id, { name = id.replace(/-/g, ' '), plural = `${name}s`, oKey, schema, tapestryValue, headerName } = {}) {
    const h = add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], {
      kind: 39998, uuid: `39998:${ta}:${id}`, name: headerName || name, pubkey: ta, ...(tapestryValue ? { tapestryValue } : {}),
    });
    tag(h, { type: 'names', value: name, value1: plural });
    json(h, {
      word: { slug: `concept-header-for-the-concept-of-${plural.replace(/ /g, '-')}`, name: `concept header for the concept of ${plural}`, wordTypes: ['word', 'conceptHeader'] },
      conceptHeader: { oNames: { singular: name, plural }, oKeys: { singular: oKey, plural: `${oKey}s` } },
    });
    const sup = add(`${id}-superset`, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${ta}:${id}-superset`, name: `superset for the concept of ${plural}`, pubkey: ta });
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    if (schema !== undefined) {
      const js = add(`${id}-schema`, ['NostrEvent', 'ListItem', 'JSONSchema'], { kind: 39999, uuid: `39999:${ta}:${id}-schema`, name: `JSON schema for the concept of ${plural}`, pubkey: ta });
      link(js, 'IS_THE_JSON_SCHEMA_FOR', h);
      if (schema !== null) json(js, typeof schema === 'string' ? schema : schemaJson(plural, schema));
    }
    return { h, sup };
  }

  // ── word, and the concepts under it ──
  const word = concept('word', { oKey: 'word', schema: oldWordSchema() });
  const kinds = set('word-kinds', 'word kinds');
  sub(word.sup, kinds);
  const animal = concept('animal', { oKey: 'animal', schema: { type: 'object', required: ['animal'], properties: { animal: { type: 'object' } } } });
  sub(kinds, animal.sup);
  const conceptHeader = concept('concept-header', { oKey: 'conceptHeader', schema: { type: 'object', required: ['conceptHeader'], properties: { conceptHeader: { type: 'object', required: ['oKeys'] } } } });
  sub(kinds, conceptHeader.sup);
  const relationship = concept('relationship', { oKey: 'relationship', schema: { type: 'object', required: ['relationship'], properties: { relationship: { type: 'object' } } } });
  sub(kinds, relationship.sup);
  const tapestry = concept('tapestry', { plural: 'tapestries', oKey: 'tapestry', schema: { type: 'object', properties: { tapestry: { type: 'object' } } } });
  sub(kinds, tapestry.sup);
  const graph = concept('graph', { oKey: 'graph', schema: { type: 'object', properties: { graph: { type: 'object' } } } });
  const tapestryKinds = set('tapestry-kinds', 'tapestries by kind');
  sub(tapestry.sup, tapestryKinds);
  sub(tapestryKinds, graph.sup);

  // ── spot's chain, and dog's two supersets ──
  const dog = concept('dog', { oKey: 'dog', schema: { type: 'object', required: ['dog'], properties: { dog: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, breed: { type: 'string' } } } } } });
  const dogBreeds = add('dog-superset-breeds', ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${ta}:dog-superset-breeds`, name: 'superset for the concept of dogs, by breed', pubkey: ta });
  link(dog.h, 'IS_THE_CONCEPT_FOR', dogBreeds);
  const animalKinds = set('animal-kinds', 'animals by kind');
  sub(animal.sup, animalKinds);
  sub(animalKinds, dogBreeds);
  const irishSetter = concept('irish-setter', { name: 'irish setter', oKey: 'irishSetter', schema: { type: 'object', required: ['irishSetter'], properties: { irishSetter: { type: 'object', required: ['coat'], properties: { coat: { type: 'string' } } } } } });
  const byBreed = set('dogs-by-breed', 'dogs by breed');
  sub(dogBreeds, byBreed);
  sub(byBreed, irishSetter.sup);

  // ── the elements of those concepts ──
  has(irishSetter.sup, item('spot', 'Spot', { built: BUILT_AT }));
  has(dog.sup, item('rover', 'Rover', { built: BUILT_AT }));
  has(dog.sup, item('garbled', 'Garbled', { built: BUILT_AT }));
  dog.h.props.tapestryJsonUpdatedAt = BUILT_AT;
  nodes['dog-header'] = dog.h;
  keys['dog-header'] = keys.dog;
  addresses['dog-header'] = addresses.dog;
  has(conceptHeader.sup, dog.h);
  has(graph.sup, item('built-gone', 'tapestry protocol', { built: BUILT_AT }));
  has(graph.sup, item('never-built', 'never built'));
  has(graph.sup, item('hollow', 'hollow', { built: BUILT_AT }));
  has(graph.sup, item('ms-date', 'ms date', { built: BUILT_AT * 1000 }));
  has(graph.sup, item('text-date', 'text date', { built: '2026-11-16' }));
  has(graph.sup, item('zero-date', 'zero date', { built: 0 }));
  has(relationship.sup, item('record', 'superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays', { built: BUILT_AT }));
  has(word.sup, item('newcomer', 'newcomer', { built: BUILT_AT }));

  // ── two schemas ──
  const pair = concept('pair', { oKey: 'pair' });
  const pairA = add('pair-schema-a', ['NostrEvent', 'ListItem', 'JSONSchema'], { kind: 39999, uuid: `39999:${ta}:pair-schema-a`, name: 'JSON schema A for the concept of pairs', pubkey: ta }, PAIR_KEYS.high);
  json(pairA, schemaJson('pairs', { type: 'object', required: ['pair'], properties: { pair: { type: 'object' } } }));
  link(pairA, 'IS_THE_JSON_SCHEMA_FOR', pair.h);
  const pairB = add('pair-schema-b', ['NostrEvent', 'ListItem', 'JSONSchema'], { kind: 39999, uuid: `39999:${ta}:pair-schema-b`, name: 'JSON schema B for the concept of pairs', pubkey: ta }, PAIR_KEYS.low);
  json(pairB, schemaJson('pairs', { type: 'object', required: ['pair', 'graphContext'], properties: { pair: { type: 'object' }, graphContext: { type: 'object' } } }));
  link(pairB, 'IS_THE_JSON_SCHEMA_FOR', pair.h);
  has(pair.sup, item('twin', 'twin', { built: BUILT_AT }));

  // ── broken schemas ──
  const tagless = concept('tagless-schema', { oKey: 'taglessSchema', schema: null });
  const torn = concept('torn-schema', { oKey: 'tornSchema', schema: '{"jsonSchema": {"type": "object", "required": [' });
  const wrong = concept('wrong-schema', { oKey: 'wrongSchema', schema: { type: 'nonsense' } });
  const brokenHeld = item('broken-held', 'broken held', { built: BUILT_AT });
  const brokenBare = item('broken-bare', 'broken bare');
  for (const c of [tagless, torn, wrong]) { has(c.sup, brokenHeld); has(c.sup, brokenBare); }

  // ── contains, a long enum, the install record's sections ──
  const tool = concept('validation-tool', { name: 'validation tool', oKey: 'validationTool', schema: {
    type: 'object', required: ['word'],
    properties: { word: { type: 'object', required: ['slug', 'wordTypes'], properties: { slug: { type: 'string' }, wordTypes: { type: 'array', contains: { const: 'validationTool' } } } } },
  } });
  has(tool.sup, item('checker', 'checker', { built: BUILT_AT }));
  const kennel = concept('kennel', { oKey: 'kennel', schema: { type: 'object', required: ['kennel'], properties: { kennel: { type: 'object', properties: { breed: { enum: [...BREEDS] } } } } } });
  has(kennel.sup, item('mutt', 'mutt', { built: BUILT_AT }));
  const closed = concept('closed-form', { name: 'closed form', oKey: 'closedForm', schema: {
    type: 'object', properties: { word: { type: 'object' }, closedForm: { type: 'object' }, graphContext: { type: 'object' } }, additionalProperties: false,
  } });
  const relic = item('relic', 'relic', { built: BUILT_AT });
  // the install record as lifecycle seed-firmware writes it on the node, which judge() sets aside when told to
  relic.props.cameFrom = JSON.stringify({ firmware: 'v1.0.0', path: 'concepts/closed-form/relic.json' });
  has(closed.sup, relic);

  // ── sets ──
  const toy = concept('toy', { oKey: 'toy', schema: { type: 'object', required: ['toy'], properties: { toy: { type: 'object' } } } });
  const balls = set('balls', 'balls');
  const chew = set('chew-toys', 'chew toys');
  const loose = set('loose-toys', 'loose toys', { key: '{}' });
  const spare = set('spare-toys', 'spare toys', { key: null });
  const squeaky = item('squeaky', 'squeaky', { built: BUILT_AT });
  for (const x of [balls, chew, loose, spare]) { sub(toy.sup, x); has(x, squeaky); }
  has(toy.sup, squeaky);

  // ── a loop ──
  const hen = concept('hen', { oKey: 'hen', schema: { type: 'object', properties: { hen: { type: 'object' } } } });
  const egg = concept('egg', { oKey: 'egg', schema: { type: 'object', properties: { egg: { type: 'object' } } } });
  sub(hen.sup, egg.sup);
  sub(egg.sup, hen.sup);
  has(hen.sup, item('chicken', 'chicken', { built: BUILT_AT }));

  // ── what is no row ──
  const box = concept('box', { plural: 'boxes', oKey: 'box', schema: { type: 'object', properties: { box: { type: 'object' } } } });
  const notes = add('box-notes', ['NostrEvent', 'ListItem'], { kind: 39999, uuid: `39999:${ta}:box-notes`, name: 'notes on the JSON schema for boxes', pubkey: ta });
  json(notes, schemaJson('boxes', { type: 'object', required: ['nothing'] }));
  link(notes, 'IS_THE_JSON_SCHEMA_FOR', box.h);
  const braced = add('box-braced-schema', ['NostrEvent', 'ListItem', 'JSONSchema'], { kind: 39999, uuid: `39999:${ta}:box-braced-schema`, name: 'a JSON schema for boxes keyed {}', pubkey: ta }, '{}');
  json(braced, schemaJson('boxes', { type: 'object', required: ['nothing'] }));
  link(braced, 'IS_THE_JSON_SCHEMA_FOR', box.h);
  const crate = concept('crate', { oKey: 'crate', tapestryValue: 'crate', headerName: 'crate (its old name)' });
  const plain = item('plain', 'plain');
  has(box.sup, plain);
  has(crate.sup, plain);

  // ── outside every concept ──
  const orphan = set('orphan-set', 'orphan set');
  tag(orphan, { type: 'z', value: 'orphans' }, 'tag-node');
  add('change-entry', ['GraphChange'], { at: '2026-01-01T00:00:00.000Z', byRole: 'owner', byPubkey: owner, operation: 'graph add-relationship', keys: [], changes: '[]' });

  // the owner's score, as conceptPartsGraph.js gives it
  add(null, ['NostrUser'], { pubkey: owner, influence: 1 });

  // ── the store's entries: each element's Tapestry JSON, by its key ──
  const w = (slug, name, wordTypes) => ({ slug, name, ...(wordTypes === undefined ? {} : { wordTypes }) });
  const tapestryJson = {
    spot: { word: w('spot', 'Spot'), animal: { name: 'Spot' }, dog: { name: 'Spot' }, irishSetter: { name: 'Spot' } },
    rover: { word: w('dog--rover', 'Rover', ['word', 'dog', 'goldenRetriever']), dog: { name: 'Rover', breed: 'goldenRetriever' } },
    'dog-header': {
      word: w('concept-header-for-the-concept-of-dogs', 'concept header for the concept of dogs', ['word', 'conceptHeader']),
      conceptHeader: { oNames: { singular: 'dog', plural: 'dogs' }, oKeys: { singular: 'dog', plural: 'dogs' } },
    },
    record: { word: w('superset-for-the-concept-of-nostr-relays-is-a-superset-of-paid-nostr-relays', 'superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays', ['word']) },
    newcomer: { word: w('newcomer', 'newcomer', ['irishSetter']) },
    twin: { word: w('twin', 'twin'), pair: { name: 'twin' } },
    'broken-held': { word: w('broken-held', 'broken held') },
    checker: { word: w('checker', 'checker', ['word', 'tool']) },
    mutt: { word: w('mutt', 'mutt'), kennel: { breed: 'poodle' } },
    relic: { word: w('relic', 'relic'), closedForm: { name: 'relic' }, cameFrom: { firmware: 'v1.0.0', path: 'concepts/closed-form/relic.json' } },
    squeaky: { word: w('squeaky', 'squeaky', ['word', 'toy', 7]), toy: { name: 'squeaky' } },
    chicken: { word: w('chicken', 'chicken', 'hen') },
  };
  const entries = [
    ...Object.entries(tapestryJson).map(([id, data]) => [keys[id], data]),
    [keys.garbled, 'a string, not a Tapestry JSON'],
    [keys.hollow, null],
  ];

  // ── the hand answers ──
  const names = Object.fromEntries(Object.keys(keys).map((id) => [id, nodes[id] ? (nodes[id].props.tapestryValue || nodes[id].props.name || null) : null]));
  /** A row of list-validation-nodes: its JSON Schema node, and its concept. */
  const row = (schemaId, conceptId) => ({ tapestryKey: keys[schemaId], name: names[schemaId], concept: keys[conceptId] });
  const ref = (id) => ({ tapestryKey: keys[id], name: names[id] });
  const OKEYS = {
    word: 'word', animal: 'animal', dog: 'dog', 'irish-setter': 'irishSetter', 'concept-header': 'conceptHeader', relationship: 'relationship',
    tapestry: 'tapestry', graph: 'graph', pair: 'pair', 'tagless-schema': 'taglessSchema', 'torn-schema': 'tornSchema', 'wrong-schema': 'wrongSchema',
    'validation-tool': 'validationTool', kennel: 'kennel', 'closed-form': 'closedForm', toy: 'toy', hen: 'hen', egg: 'egg', box: 'box', crate: 'crate',
  };
  const conceptOf = (id) => ({ tapestryKey: keys[id], name: names[id], key: OKEYS[id] });
  /** A check of check-node, as the plan fixes it. */
  const check = (schemaId, conceptId, outcome, { cause = null, findings = [], problem = null, olderWordSchema = false } = {}) => ({ schema: ref(schemaId), concept: conceptOf(conceptId), outcome, cause, problem, findings, olderWordSchema });
  const noJson = (schemaId, conceptId) => check(schemaId, conceptId, 'fails', { cause: 'no-json' });
  /** A check the Explorer can't use the schema of: problem is a string, whose words _schemas.js gives. */
  const unusable = (schemaId, conceptId) => check(schemaId, conceptId, 'unchecked', { cause: 'schema', problem: 'a string' });
  const wordPairPath = (t) => `#/allOf/${[...WORD_TYPES].sort().indexOf(t)}`;
  /** word's pair for type t, failed: the then's const finding, then the if finding, as ajv gives them. */
  const pairFindings = (t, holds) => [
    { keyword: 'const', path: 'word.wordTypes', schemaPath: `${wordPairPath(t)}/then/properties/word/properties/wordTypes/const`, params: { allowedValue: t }, words: '`word.wordTypes` must be equal to constant', holds },
    { keyword: 'if', path: '', schemaPath: `${wordPairPath(t)}/if`, params: { failingKeyword: 'then' }, words: "the element's JSON must match \"then\" schema" },
  ];
  const graphThree = (fail) => [fail('graph-schema', 'graph'), fail('tapestry-schema', 'tapestry'), fail('word-schema', 'word')];
  const broken = () => [unusable('tagless-schema-schema', 'tagless-schema'), unusable('torn-schema-schema', 'torn-schema'), unusable('wrong-schema-schema', 'wrong-schema')];

  const expected = {
    /** list-validation-nodes, by node id: concepts in B11's order, and each row { tapestryKey, name, concept } in order. */
    validationNodes: {
      spot: { concepts: ['irish-setter', 'dog', 'animal', 'word'], rows: [row('irish-setter-schema', 'irish-setter'), row('dog-schema', 'dog'), row('animal-schema', 'animal'), row('word-schema', 'word')] },
      rover: { concepts: ['dog'], rows: [row('dog-schema', 'dog')] },
      'dog-header': { concepts: ['concept-header', 'word'], rows: [row('concept-header-schema', 'concept-header'), row('word-schema', 'word')] },
      'built-gone': { concepts: ['graph', 'tapestry', 'word'], rows: [row('graph-schema', 'graph'), row('tapestry-schema', 'tapestry'), row('word-schema', 'word')] },
      record: { concepts: ['relationship', 'word'], rows: [row('relationship-schema', 'relationship'), row('word-schema', 'word')] },
      twin: { concepts: ['pair'], rows: [row('pair-schema-a', 'pair'), row('pair-schema-b', 'pair')] },
      'broken-held': { concepts: ['tagless-schema', 'torn-schema', 'wrong-schema'], rows: [row('tagless-schema-schema', 'tagless-schema'), row('torn-schema-schema', 'torn-schema'), row('wrong-schema-schema', 'wrong-schema')] },
      chicken: { concepts: ['egg', 'hen'], rows: [row('egg-schema', 'egg'), row('hen-schema', 'hen')] },
      plain: { concepts: ['box', 'crate'], rows: [row('box-schema', 'box')] },
      squeaky: { concepts: ['toy'], rows: [row('toy-schema', 'toy')] },
      'orphan-set': { concepts: [], rows: [] },
      'tag-node': { concepts: [], rows: [] },
    },
    /**
     * check-node, by node id: built, builtAt (an ISO 8601 string, or null), json, and each check in order, its
     * findings as ajv gives them ({ allErrors: true, strict: false }), each with problemOf's words. A check whose
     * problem is 'a string' has a problem the suite checks is a nonempty string.
     */
    checks: {
      rover: { built: true, builtAt: BUILT_ISO, json: 'held', checks: [check('dog-schema', 'dog', 'passes')] },
      spot: {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('animal-schema', 'animal', 'passes'),
          check('dog-schema', 'dog', 'passes'),
          check('irish-setter-schema', 'irish-setter', 'fails', { findings: [{ keyword: 'required', path: 'irishSetter', schemaPath: '#/properties/irishSetter/required', params: { missingProperty: 'coat' }, words: '`irishSetter.coat` is required' }] }),
          check('word-schema', 'word', 'passes'),
        ],
      },
      'dog-header': {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('concept-header-schema', 'concept-header', 'passes'),
          check('word-schema', 'word', 'fails', { olderWordSchema: true, findings: [...pairFindings('conceptHeader', ['word', 'conceptHeader']), ...pairFindings('word', ['word', 'conceptHeader'])] }),
        ],
      },
      'built-gone': { built: true, builtAt: BUILT_ISO, json: 'missing', checks: graphThree(noJson) },
      'never-built': { built: false, builtAt: null, json: 'missing', checks: graphThree(noJson) },
      hollow: { built: true, builtAt: BUILT_ISO, json: 'missing', checks: graphThree(noJson) },
      'ms-date': { built: true, builtAt: BUILT_ISO, json: 'missing', checks: graphThree(noJson) },
      'text-date': { built: true, builtAt: null, json: 'missing', checks: graphThree(noJson) },
      'zero-date': { built: true, builtAt: null, json: 'missing', checks: graphThree(noJson) },
      record: {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('relationship-schema', 'relationship', 'fails', { findings: [{ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'relationship' }, words: '`relationship` is required' }] }),
          check('word-schema', 'word', 'fails', { olderWordSchema: true, findings: pairFindings('word', ['word']) }),
        ],
      },
      newcomer: {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('word-schema', 'word', 'fails', { olderWordSchema: true, findings: [{ keyword: 'enum', path: 'word.wordTypes.0', schemaPath: '#/properties/word/properties/wordTypes/items/enum', params: { allowedValues: [...WORD_TYPES] }, words: `\`word.wordTypes.0\` must be one of ${WORD_TYPES.join(', ')}`, holds: 'irishSetter' }] }),
        ],
      },
      twin: {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('pair-schema-a', 'pair', 'passes'),
          check('pair-schema-b', 'pair', 'fails', { findings: [{ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'graphContext' }, words: '`graphContext` is required' }] }),
        ],
      },
      'broken-held': { built: true, builtAt: BUILT_ISO, json: 'held', checks: broken() },
      'broken-bare': { built: false, builtAt: null, json: 'missing', checks: broken() },
      garbled: { built: true, builtAt: BUILT_ISO, json: 'unreadable', checks: [check('dog-schema', 'dog', 'unchecked', { cause: 'unreadable-json' })] },
      checker: {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('validation-tool-schema', 'validation-tool', 'fails', { findings: [
            { keyword: 'const', path: 'word.wordTypes.0', schemaPath: '#/properties/word/properties/wordTypes/contains/const', params: { allowedValue: 'validationTool' }, words: '`word.wordTypes.0` must be equal to constant', holds: 'word' },
            { keyword: 'const', path: 'word.wordTypes.1', schemaPath: '#/properties/word/properties/wordTypes/contains/const', params: { allowedValue: 'validationTool' }, words: '`word.wordTypes.1` must be equal to constant', holds: 'tool' },
            { keyword: 'contains', path: 'word.wordTypes', schemaPath: '#/properties/word/properties/wordTypes/contains', params: { minContains: 1 }, words: '`word.wordTypes` must contain at least 1 valid item(s)', holds: ['word', 'tool'], wants: 'validationTool' },
          ] }),
        ],
      },
      mutt: {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('kennel-schema', 'kennel', 'fails', { findings: [{ keyword: 'enum', path: 'kennel.breed', schemaPath: '#/properties/kennel/properties/breed/enum', params: { allowedValues: [...BREEDS] }, words: `\`kennel.breed\` must be one of ${BREEDS.join(', ')}`, holds: 'poodle' }] }),
        ],
      },
      relic: {
        built: true, builtAt: BUILT_ISO, json: 'held', checks: [
          check('closed-form-schema', 'closed-form', 'fails', { findings: [{ keyword: 'additionalProperties', path: '', schemaPath: '#/additionalProperties', params: { additionalProperty: 'cameFrom' }, words: "`cameFrom` isn't a field the schema takes" }] }),
        ],
      },
      squeaky: { built: true, builtAt: BUILT_ISO, json: 'held', checks: [check('toy-schema', 'toy', 'passes')] },
      chicken: { built: true, builtAt: BUILT_ISO, json: 'held', checks: [check('egg-schema', 'egg', 'passes'), check('hen-schema', 'hen', 'passes')] },
      'orphan-set': { built: false, builtAt: null, json: 'missing', checks: [] },
      'tag-node': { built: false, builtAt: null, json: 'missing', checks: [] },
    },
    /**
     * list-node-concepts, by node id: each concept { tapestryKey, name, key, sets } by name, its sets by the seed's ids
     * (a set keyed {} or with no key reads a null tapestryKey); and wordTypes.
     */
    nodeConcepts: {
      rover: { concepts: [['dog', ['dog-superset']]], wordTypes: ['word', 'dog', 'goldenRetriever'] },
      'dog-header': { concepts: [['concept-header', ['concept-header-superset']], ['word', ['concept-header-superset']]], wordTypes: ['word', 'conceptHeader'] },
      spot: { concepts: [['animal', ['irish-setter-superset']], ['dog', ['irish-setter-superset']], ['irish-setter', ['irish-setter-superset']], ['word', ['irish-setter-superset']]], wordTypes: null },
      squeaky: { concepts: [['toy', ['toy-superset', 'balls', 'chew-toys', 'loose-toys', 'spare-toys']]], wordTypes: ['word', 'toy', 7] },
      chicken: { concepts: [['egg', ['hen-superset']], ['hen', ['hen-superset']]], wordTypes: ['hen'] },
      'never-built': { concepts: [['graph', ['graph-superset']], ['tapestry', ['graph-superset']], ['word', ['graph-superset']]], wordTypes: null },
      garbled: { concepts: [['dog', ['dog-superset']]], wordTypes: null },
      plain: { concepts: [['box', ['box-superset']], ['crate', ['crate-superset']]], wordTypes: null },
      'orphan-set': { concepts: [], wordTypes: null },
      'tag-node': { concepts: [], wordTypes: null },
    },
  };

  /** A set, as an answer names it: its key, null for {} or none, and its name. */
  const setRef = (id) => ({ tapestryKey: keys[id] === undefined || keys[id] === '{}' ? null : keys[id], name: nodes[id].props.name });
  expected.nodeConceptsAnswer = (id) => {
    const want = expected.nodeConcepts[id];
    return { concepts: want.concepts.map(([c, sets]) => ({ ...conceptOf(c), counts: !['word', 'graphContext'].includes(conceptOf(c).key), sets: sets.map(setRef) })), wordTypes: want.wordTypes };
  };

  return {
    state: s,
    keys,
    addresses,
    names,
    expected,
    entries,
    tapestryJson,
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
    /** Put the store's entries into <dir>/lmdb, as a child of childEnv(dir) opens it. */
    storeIn(dir) { require('./fieldGraph').seedLmdb(dir, entries); },
    /** Put over each named node's entry in <dir>/lmdb bytes the store can't decode (UNDECODABLE, below). */
    spoil(dir, ids) { putUndecodable(dir, ids.map((id) => keys[id])); },
  };
}

/**
 * Bytes the store's own encoding can't decode: the start of a MessagePack array of five items, with none of them. The
 * store opens its LMDB with lmdb-js's default encoding, MessagePack (src/lib/tapestry-store.js, OPTIONS), and its get of
 * such an entry throws "Unexpected end of MessagePack data" (lmdb 3.5.2, msgpackr 1.11.9; checked 2026-12-11). A suite
 * that puts one checks that get throws for it before it counts on it.
 */
const UNDECODABLE = Object.freeze([0xdc, 0x00, 0x05]);

/**
 * Put UNDECODABLE under each key of the store in <dir>/lmdb, the store a child of childEnv(dir) opens: through a handle
 * on the same path with the store's own options and the encoding 'binary', so the bytes go in as they are. Review round
 * 1 of story tapestry-explorer-read #5, Non-blocking 3: one entry the store can't decode is one word's Tapestry JSON the
 * Explorer can't read, not a read that fails.
 */
function putUndecodable(dir, keys) {
  const { spawnSync } = require('child_process');
  const script = `
    const { open } = require('lmdb');
    const { OPTIONS } = require(${JSON.stringify(path.join(S.ROOT, 'src/lib/tapestry-store.js'))});
    const db = open({ path: process.env.TAPESTRY_LMDB_PATH, ...OPTIONS, encoding: 'binary' });
    for (const k of ${JSON.stringify(keys)}) db.putSync(k, Buffer.from(${JSON.stringify(UNDECODABLE)}));
    db.close();
    process.stdout.write('SPOILED');`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: S.ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  if (!String(r.stdout).includes('SPOILED')) throw new Error(`the undecodable entries weren't put: ${(r.stderr || '').slice(-400)}`);
}

module.exports = { seedWord, BUILT_AT, BUILT_ISO, PAIR_KEYS, WORD_TYPES, BREEDS, oldWordSchema, UNDECODABLE, putUndecodable };
