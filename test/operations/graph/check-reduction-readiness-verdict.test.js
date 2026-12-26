'use strict';
/**
 * graph check-reduction-readiness, the rows story node-reduction-verdict #1 adds: the answer at the top (`reducible`),
 * the word's own data (`data`), and the two property tree rows of each JSON Schema (`propertyTree`,
 * `propertyTreeMatch`). Step 1's rows, its refusals and its command stay with check-reduction-readiness.test.js.
 *
 *   Story: engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.md
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0001-can-this-word-be-reduced.md (Decisions 1 to 5,
 *          Amendments 1 and 2)
 *   Plan:  engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.test-plan.md (RV1-RV24)
 *
 * Stack-free: the graph is test/helpers/graphFake.js's, the store an LMDB in a temporary folder. The seed is this
 * suite's own (seedVerdict below). Every json tag and every property node's Neo4j name in it is stale on purpose, so a
 * row that reads a value from the graph instead of from Tapestry JSON gives another answer than the hand answer.
 *
 *   RV1  [AC1, AC5]  rex, whose every row passes: reducible passes, 0 of 18; each new row passes with cause null
 *   RV2  [AC1]       fails, unchecked and passes: hand counts for six words
 *   RV3  [AC1]       for every answer, total and notPassing are the rows', nostrFacts left out of both, and outcome is
 *                    fails before unchecked before passes
 *   RV4  [AC2.1]     structure: each of a concept's ten parts fails, cause part, naming it and its concept; an element
 *                    and a node outside every concept pass; it is judged with no Tapestry JSON
 *   RV5  [AC2.2]     propertyNodes: each field with no node, nested ones at their own place, an unplaced object once,
 *                    a section of no concept whole; a concept with no JSON Schema node still gives its tree
 *   RV6  [AC2.3]     noLists: each list, inside objects too, and nothing inside a list
 *   RV7  [AC2.4]     keyLengths: 1,978 bytes pass, 1,979 fail, bytes and not characters
 *   RV8  [AC2]       what is left out: word types, core membership, graphContext and the install record
 *   RV9  [AC2, AC2.5] with no readable Tapestry JSON rows 2 to 4 are blocked; nostrFacts is always unchecked
 *   RV10 [AC3]       propertyTree: one joined primary property passes; none; several; judged for each JSON Schema node
 *   RV11 [AC4]       propertyTreeMatch: each difference with both types; both empty; one set of types in two orders; no
 *                    type on both sides; the three forms of a field's name; a second node for one field
 *   RV12 [AC4]       propertyTreeMatch: no section; blocked by the first of tapestryJson, usable and propertyTree
 *   RV13 [Decision 4] a loop ends; a node that is no Property or has no key is no field; property nodes with no
 *                    readable Tapestry JSON
 *   RV14 [AC6]       the answer's shape, the declared result, the null and empty fields; it only reads, the store
 *                    included; the catalog's row cites the ADR
 *
 * Review round 1 (Amendment 2):
 *   RV15 [AC2.1]     structure: a superset, set, property or JSON Schema that no concept holds fails too, whether or not
 *                    it is an element; a property hung on a JSON Schema node alone; the first label counts
 *   RV16 [AC2.2]     propertyNodes: a section whose concept has no primary property is named whole, whatever it holds
 *   RV17 [AC4]       propertyTreeMatch: nothing below a list is compared, whichever side calls it one, and a node there
 *                    that can't be read stops nothing
 *   RV18 [Decision 4] the walk's 32 levels: a field at the 32nd has its node, one at the 33rd has none, on both rows
 *   RV19 [AC2.2]     two concepts with one key: a field may have its node in either's tree, at every level
 *   RV20 [Decision 4] a Property whose tapestryKey is {} is no field
 *   RV21 [Decision 4] a tree of over 1,000 places: both rows could not be checked, cause too-large; 1,000 is judged
 *   RV22 [Decision 3, 4] hundreds of thousands of fields, or thousands of levels, get an answer (the rules alone)
 *
 * Review round 2 (Amendment 2, points 2 and 3 as corrected):
 *   RV23 [AC2.2, AC4] a field that may be an object or a list is no list: the nodes under it stand for the object's
 *                    fields, so they are compared and found
 *
 * Review round 3 (Amendment 2, points 2 and 4):
 *   RV24 [AC2.2]     two trees, or two sections, of which one or both can't be checked, in both orders: a field found in
 *                    the other tree passes, and a property node that can't be read counts once for the word
 *
 * Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decision 4) adds a sixth row about the word's own data,
 * textValues, so every total is one more. dog's height and weight are texts now, so that every row of rex still passes,
 * and crate has no section for box, since an empty one fails the new row.
 *   RV25 [#2, AC8]   textValues: fido's one number; a section that is a text, a number, null or an empty object, named
 *                    by its key; a section that is a list is noLists'; with no readable Tapestry JSON, blocked
 *
 * EXPECTED NOW (before story #2's implementation): RV1, RV2, RV3, RV14, RV23 and RV25 FAIL: the answer has no textValues.
 *
 * EXPECTED NOW for round 3's test (before its fix): RV24 FAILS. So do RV21 and RV22, whose direct calls give the ids of
 * the nodes that can't be read, as a Set, where a tree gave their number.
 *
 * EXPECTED before round 2's fixes, for its tests: RV19 and RV23 FAIL. So do RV21 and RV22, whose direct calls give
 * dataRows a list of trees, one for each concept with the section's key.
 *
 * EXPECTED before round 1's fixes, for its tests: RV15, RV16, RV17, RV21 and RV22 FAIL. RV18, RV19 and RV20 PASS:
 * the code already does as they say, and no test held it to that.
 *
 * EXPECTED NOW (pre-implementation): RV1 to RV14 FAIL. The answer has no `reducible`, `data`, `propertyTree` or
 * `propertyTreeMatch`. Each test first runs its guards on today's answer (the seed's words answer 200, with the
 * entries the hand answers name), so a red here is the missing members and not the seed.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const { seedLmdb } = require('../../helpers/fieldGraph');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-reduction-readiness, can this word be reduced');

const NAME = 'check-reduction-readiness';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const VN_ROUTE = '/api/tapestry/graph/list-validation-nodes';
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const RULES = path.join(ROOT, 'src/operations/catalog/graph/_reduction.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR node-reduction-verdict/0001';
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const keysOf = (x) => (x && typeof x === 'object' ? Object.keys(x).sort() : null);

/** The longest key Neo4j's index and the store take (the story's figure), in bytes. */
const LIMIT = 1978;
const E_ACUTE = String.fromCodePoint(233); // two bytes in UTF-8

const DATA_ROWS = ['structure', 'propertyNodes', 'noLists', 'keyLengths'];
/** Story #2's row, which gives its causes as a list: { outcome, causes: [{ cause, fields }] }. It is counted as they are. */
const TEXTS = 'textValues';
const SCHEMA_ROWS = ['tapestryJson', 'usable', 'ownSchemas', 'nodeFits', 'propertyTree', 'propertyTreeMatch'];
const OUTCOMES = ['passes', 'fails', 'unchecked'];
const KEYS = {
  reducible: ['notPassing', 'outcome', 'total'],
  data: ['keyLengths', 'noLists', 'nostrFacts', 'propertyNodes', 'structure', TEXTS],
  [TEXTS]: ['causes', 'outcome'],
  cause: ['cause', 'fields'],
  structure: ['as', 'cause', 'concept', 'outcome'],
  propertyNodes: ['cause', 'fields', 'outcome', 'unreadable'],
  noLists: ['cause', 'fields', 'outcome'],
  keyLengths: ['cause', 'fields', 'outcome'],
  propertyTree: ['cause', 'outcome', 'primaryProperties'],
  propertyTreeMatch: ['blockedBy', 'cause', 'differences', 'outcome', 'unreadable'],
  difference: ['only', 'path', 'schemaType', 'treeType'],
};

// ── the seed ────────────────────────────────────────────────────────────────────────────────────────────────────────

const STR = { type: 'string' };
const NUM = { type: 'number' };
const obj = (properties) => ({ type: 'object', ...(properties ? { properties } : {}) });
/** The two nodes that stand for pair.left, the string one first in tapestryKey order. */
const LEFT = { low: '10000000-0000-4000-8000-00000000000a', high: 'f0000000-0000-4000-8000-00000000000a' };

/** Review round 1's structural nodes that no concept holds: the id, its labels, the concepts it is an element of. */
const STRAYS = [
  ['stray-superset', ['Superset'], ['word']], ['stray-set', ['Set'], ['word']], ['stray-property', ['Property'], ['word']], ['stray-schema', ['JSONSchema'], ['word']],
  ['loose-set', ['Set'], []], ['both', ['Set', 'Superset'], ['word']], ['hung', ['Property'], ['word']],
];
/** Words whose concept has no primary property, each with what its section holds. */
const DEN = [['den-text', 'warm'], ['den-number', 7], ['den-null', null], ['den-empty', {}], ['den-list', ['a']], ['den-field', { name: 'Holt' }]];
/** One level more than the walk goes. */
const DEEP = 33;

/**
 * The seed. word's superset holds the set "word kinds", which holds the supersets of every other concept but
 * json schema, so an element of any of them is an element of word too: each has word's JSON Schema among its entries.
 *
 *   dog      its JSON Schema and its property tree match. rex: every row passes. fido: the data rows fail. bare: no
 *            Tapestry JSON. garbled: a string in its place. dog has all ten kinds of part (RV4)
 *   box      a section with no fields and a tree with none. Its JSON Schema node is no element of json schema, so "It
 *            fits its own JSON Schemas" could not be checked for want of any: the only row of crate's that doesn't pass
 *   plant    seven differences (fern)
 *   pair     two property nodes for one field (twin)
 *   horse    two JSON Schema nodes, A and B; its primary property is joined to A alone (colt)
 *   zoo      an element of cat (a primary property joined to no JSON Schema), fish (no primary property), bird (two,
 *            both joined), torn (its JSON Schema node has no Tapestry JSON), wrong (its JSON Schema doesn't compile),
 *            lone (no jsonSchema member, and no primary property), cloud (no section for cloud) and mist (its section
 *            is true, not an object)
 *   ring     a property tree with a loop, a node under it that is no Property, and a Property with no key (band)
 *   fog      two property nodes with no readable Tapestry JSON (haze, clear-day, murk)
 *   tool     no JSON Schema node, and a property tree (hammer)
 *   loner    an element of nothing
 * and, for review round 1:
 *   stray-*  one structural node of each kind, an element of word that no concept holds as a part; loose-set is an
 *            element of nothing, both is labelled Set and Superset, and hung sits under word's JSON Schema node alone
 *   den      a header with a key, no JSON Schema node and no primary property (den-text to den-field)
 *   hen      lists: eggs, whose item's field has a property node, and one that can't be read; nest, a list in the
 *            JSON Schema alone; perch, a list in the property tree alone; wings, a list or nothing (henny)
 *   well     a chain of 33 fields, each inside the one before (bucket)
 *   ox, ox-2 two concepts with the key ox: horn's node is in one tree and tail's in the other (bull)
 *   yak, yak-2 two concepts with the key yak, whose trees both hold horn, with left under one and right under the other
 *            (calf)
 *   emu, emu-2 two concepts with the key emu, whose trees share blur, a node with no readable Tapestry JSON; wing is in
 *            one of them (chick)
 *   urn, jar a field that may be an object or a list. urn's tree and JSON Schema differ inside it (vase); jar's match,
 *            and pot holds an object there
 *   hive     a Property whose tapestryKey is {} (bee)
 *   tower    ten levels of two nodes, each under both of the level above: 21 nodes, 2,046 places (brick, mortar)
 */
function seedVerdict() {
  const s = emptyState();
  const keys = {};
  const names = {};
  const entries = [];
  const add = (id, labels, props, key = crypto.randomUUID()) => {
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { ...props, ...(key === null ? {} : { tapestryKey: key }) } };
    s.nodes.push(n);
    if (id) { keys[id] = key; names[id] = props.name || null; }
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const tag = (n, props) => link(n, 'HAS_TAG', add(null, ['NostrEventTag'], props));
  const json = (n, value) => tag(n, { type: 'json', value: JSON.stringify(value) });
  const store = (id, data) => entries.push([keys[id], data]);
  const listItem = (id, name, labels = [], key = undefined) => add(id, ['NostrEvent', 'ListItem', ...labels], { kind: 39999, uuid: `39999:${TA}:${id}`, name, pubkey: TA }, key);

  /** A concept: its header, superset, and JSON Schema node. `schema` is its Tapestry JSON's jsonSchema; its json tag is stale. */
  function concept(id, { oKey = id, schema, schemaId = `${id}-schema` } = {}) {
    const name = id.replace(/-/g, ' ');
    const h = add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${TA}:${id}`, name, pubkey: TA });
    tag(h, { type: 'names', value: name, value1: `${name}s` });
    json(h, { word: { slug: `concept-header-${id}`, name: `concept header ${name}`, wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { oNames: { singular: name, plural: `${name}s` }, oKeys: { singular: oKey, plural: `${oKey}s` } } });
    const sup = listItem(`${id}-superset`, `superset for the concept of ${name}s`, ['Superset']);
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    const c = { id, oKey, h, sup, js: null };
    if (schema !== undefined) c.js = schemaNode(c, schemaId, schema);
    return c;
  }
  function schemaNode(c, id, schema) {
    const js = listItem(id, `JSON schema ${id}`, ['JSONSchema']);
    link(js, 'IS_THE_JSON_SCHEMA_FOR', c.h);
    json(js, { word: { slug: id, name: id }, jsonSchema: { type: 'object', properties: { [c.oKey]: obj({ stale: STR }) } } });
    if (schema !== null) store(id, schema);
    return js;
  }
  const holding = (section, oKey) => ({ word: { slug: `json-schema-${oKey}`, name: `JSON schema ${oKey}` }, jsonSchema: { type: 'object', properties: { [oKey]: section } } });

  /** A primary property of `c`, joined to each JSON Schema node given. */
  function primary(c, joined, id = `${c.id}-pp`) {
    const pp = listItem(id, `primary property ${id}`, ['Property']);
    json(pp, { property: { key: 'stale', type: 'string' } });
    store(id, { word: { slug: id, name: id }, property: { key: c.oKey, type: 'object', schema: { type: 'object' } } });
    link(pp, 'IS_THE_PRIMARY_PROPERTY_FOR', c.h);
    for (const js of joined) link(pp, 'IS_A_PROPERTY_OF', js);
    return pp;
  }
  /**
   * A property node for `field` under `parent`. Its Neo4j name and its json tag are stale. `form` is where its Tapestry
   * JSON has the field's name: 'key' (property.key, with a type of its own in property.schema), 'name' (property.name)
   * or 'word' (word.name, with no property section, so no type).
   */
  function field(parent, id, name, type, { form = 'key', key, stored = undefined } = {}) {
    const p = listItem(id, `stale name of ${name}`, ['Property'], key);
    json(p, { word: { name: 'stale' }, property: { key: 'stale', type: 'stale', schema: { type: 'stale' } } });
    link(p, 'IS_A_PROPERTY_OF', parent);
    if (stored !== undefined) { if (stored !== null) store(id, stored); return p; }
    const word = { slug: id, name: form === 'word' ? name : `property ${name}` };
    if (form === 'word') store(id, { word });
    else if (form === 'name') store(id, { word, property: { name, type } });
    else store(id, { word, property: { key: name, name: 'not this one', type: 'not this one', schema: { type } } });
    return p;
  }

  const word = concept('word', { schema: holding(obj({ slug: STR, name: STR, title: STR }), 'word') });
  const kinds = listItem('word-kinds', 'word kinds', ['Set']);
  link(word.sup, 'IS_A_SUPERSET_OF', kinds);
  const under = (c) => { link(kinds, 'IS_A_SUPERSET_OF', c.sup); return c; };
  const wordPp = primary(word, [word.js]);
  field(wordPp, 'word.slug', 'slug', 'string');
  field(wordPp, 'word.name', 'name', 'string', { form: 'name' });
  field(wordPp, 'word.title', 'title', 'string');

  // ── dog, and its ten parts ──
  const dogSection = obj({
    name: STR, breed: STR, size: obj({ height: STR, weight: STR }), tags: { type: 'array', items: obj({ label: STR, note: STR }) }, bio: STR, motto: STR, story: STR,
  });
  const dog = under(concept('dog', { schema: holding(dogSection, 'dog') }));
  const dogPp = primary(dog, [dog.js]);
  for (const f of ['name', 'breed', 'bio', 'motto', 'story']) field(dogPp, `dog.${f}`, f, 'string');
  const size = field(dogPp, 'dog.size', 'size', 'object');
  field(size, 'dog.size.height', 'height', 'string');
  field(size, 'dog.size.weight', 'weight', 'string');
  field(dogPp, 'dog.tags', 'tags', 'array');
  const byBreed = listItem('dogs-by-breed', 'dogs by breed', ['Set']);
  link(dog.sup, 'IS_A_SUPERSET_OF', byBreed);
  for (const [id, type] of [['dog-properties', 'IS_THE_PROPERTIES_SET_FOR'], ['dog-tree', 'IS_THE_PROPERTY_TREE_GRAPH_FOR'], ['dog-concept-graph', 'IS_THE_CONCEPT_GRAPH_FOR'], ['dog-core', 'IS_THE_CORE_GRAPH_FOR']]) {
    link(listItem(id, id.replace(/-/g, ' ')), type, dog.h);
  }

  // ── the concepts whose trees differ, or are not there ──
  const box = under(concept('box', { schema: holding(obj(), 'box') }));
  primary(box, [box.js]);

  const plant = under(concept('plant', { schema: holding(obj({
    leaf: STR, root: obj({ depth: NUM, width: NUM }), height: NUM, flag: { type: 'boolean' }, any: {}, mixed: { type: ['string', 'null'] }, stem: obj({ core: STR }),
  }), 'plant') }));
  const plantPp = primary(plant, [plant.js]);
  field(plantPp, 'plant.leaf', 'leaf', 'string');
  const root = field(plantPp, 'plant.root', 'root', 'object');
  field(root, 'plant.root.depth', 'depth', 'number');
  field(root, 'plant.root.girth', 'girth', 'number');
  field(plantPp, 'plant.height', 'height', 'string');
  field(plantPp, 'plant.petal', 'petal', 'string');
  field(plantPp, 'plant.any', 'any', null, { form: 'word' });
  field(plantPp, 'plant.mixed', 'mixed', ['null', 'string']);

  const pair = under(concept('pair', { schema: holding(obj({ left: STR }), 'pair') }));
  const pairPp = primary(pair, [pair.js]);
  field(pairPp, 'pair.left-high', 'left', 'number', { key: LEFT.high });
  field(pairPp, 'pair.left-low', 'left', 'string', { key: LEFT.low });

  const horse = under(concept('horse', { schema: holding(obj({ gait: STR }), 'horse'), schemaId: 'horse-schema-a' }));
  schemaNode(horse, 'horse-schema-b', holding(obj({ gait: STR }), 'horse'));
  field(primary(horse, [horse.js]), 'horse.gait', 'gait', 'string');

  const cat = under(concept('cat', { schema: holding(obj(), 'cat') }));
  primary(cat, []);
  const fish = under(concept('fish', { schema: holding(obj(), 'fish') }));
  const bird = under(concept('bird', { schema: holding(obj(), 'bird') }));
  primary(bird, [bird.js]);
  primary(bird, [bird.js], 'bird-pp-2');
  const torn = under(concept('torn', { schema: null }));
  primary(torn, [torn.js]);
  const wrong = under(concept('wrong', { schema: { word: { slug: 'wrong' }, jsonSchema: { type: 'nonsense', properties: { wrong: obj() } } } }));
  primary(wrong, [wrong.js]);
  const lone = under(concept('lone', { schema: { word: { slug: 'lone' } } }));
  const cloud = under(concept('cloud', { schema: { word: { slug: 'cloud' }, jsonSchema: { type: 'object', properties: { other: obj() } } } }));
  primary(cloud, [cloud.js]);
  const mist = under(concept('mist', { schema: holding(true, 'mist') }));
  primary(mist, [mist.js]);

  const ring = under(concept('ring', { schema: holding(obj({ a: obj({ b: obj() }) }), 'ring') }));
  const ringPp = primary(ring, [ring.js]);
  const a = field(ringPp, 'ring.a', 'a', 'object');
  const b = field(a, 'ring.a.b', 'b', 'object');
  link(a, 'IS_A_PROPERTY_OF', b);
  const ghost = listItem('ring-ghost', 'ghost');
  store('ring-ghost', { word: { name: 'ghost' }, property: { key: 'ghost', type: 'string' } });
  link(ghost, 'IS_A_PROPERTY_OF', ringPp);
  link(add(null, ['NostrEvent', 'ListItem', 'Property'], { kind: 39999, uuid: `39999:${TA}:ring-unkeyed`, name: 'unkeyed', pubkey: TA }, null), 'IS_A_PROPERTY_OF', ringPp);

  const fog = under(concept('fog', { schema: holding(obj({ clear: STR, murky: STR }), 'fog') }));
  const fogPp = primary(fog, [fog.js]);
  field(fogPp, 'fog.clear', 'clear', 'string');
  field(fogPp, 'fog.murky', 'murky', 'string', { stored: null });
  field(fogPp, 'fog.dim', 'dim', 'string', { stored: 'a string, not a Tapestry JSON' });

  const tool = under(concept('tool'));
  field(primary(tool, []), 'tool.grip', 'grip', 'string');

  // ── json schema: every JSON Schema node but box's is its element ──
  const jsonSchema = concept('json-schema', { oKey: 'jsonSchema', schema: { word: { slug: 'json-schema' }, jsonSchema: { type: 'object', required: ['jsonSchema'] } } });
  for (const c of [word, dog, plant, pair, horse, cat, fish, bird, torn, wrong, lone, cloud, mist, ring, fog]) link(jsonSchema.sup, 'HAS_ELEMENT', c.js);

  // ── review round 1 ──
  under(concept('den'));

  const hen = under(concept('hen', { schema: holding(obj({
    colour: STR, eggs: { type: 'array', items: obj({ size: STR }) }, nest: { type: 'array', items: obj({ straw: STR }) }, perch: obj({ height: NUM }), wings: { type: ['array', 'null'], items: obj({ span: NUM }) },
  }), 'hen') }));
  const henPp = primary(hen, [hen.js]);
  field(henPp, 'hen.colour', 'colour', 'string');
  const eggs = field(henPp, 'hen.eggs', 'eggs', 'array');
  field(eggs, 'hen.eggs.size', 'size', 'string');
  field(eggs, 'hen.eggs.dark', 'dark', 'string', { stored: null });
  field(field(henPp, 'hen.nest', 'nest', 'object'), 'hen.nest.twig', 'twig', 'string');
  field(field(henPp, 'hen.perch', 'perch', 'array'), 'hen.perch.wood', 'wood', 'string');
  field(field(henPp, 'hen.wings', 'wings', ['null', 'array']), 'hen.wings.feather', 'feather', 'string');

  let deepest = obj();
  for (let i = DEEP; i > 1; i--) deepest = obj({ [`l${i}`]: deepest });
  const well = under(concept('well', { schema: holding(obj({ l1: deepest }), 'well') }));
  let above = primary(well, [well.js]);
  for (let i = 1; i <= DEEP; i++) above = field(above, `well.l${i}`, `l${i}`, 'object');

  const ox = under(concept('ox', { schema: holding(obj({ horn: STR }), 'ox') }));
  field(primary(ox, [ox.js]), 'ox.horn', 'horn', 'string');
  const ox2 = under(concept('ox-2', { oKey: 'ox', schema: holding(obj({ tail: STR }), 'ox') }));
  field(primary(ox2, [ox2.js]), 'ox-2.tail', 'tail', 'string');

  const yakOf = (id, side) => {
    const c = under(concept(id, { oKey: 'yak', schema: holding(obj({ horn: obj({ [side]: STR }) }), 'yak') }));
    field(field(primary(c, [c.js]), `${id}.horn`, 'horn', 'object'), `${id}.horn.${side}`, side, 'string');
    return c;
  };
  const yak = yakOf('yak', 'left');
  const yak2 = yakOf('yak-2', 'right');

  const emu = under(concept('emu', { schema: holding(obj({ blur: STR }), 'emu') }));
  const emu2 = under(concept('emu-2', { oKey: 'emu', schema: holding(obj({ blur: STR }), 'emu') }));
  const blur = field(primary(emu, [emu.js]), 'emu.blur', 'blur', 'string', { stored: null });
  const emu2Pp = primary(emu2, [emu2.js]);
  link(blur, 'IS_A_PROPERTY_OF', emu2Pp);
  field(emu2Pp, 'emu-2.wing', 'wing', 'string');

  const EITHER = ['object', 'array'];
  const urn = under(concept('urn', { schema: holding(obj({ extra: { type: EITHER, properties: { a: STR, b: STR }, items: STR } }), 'urn') }));
  field(field(primary(urn, [urn.js]), 'urn.extra', 'extra', EITHER), 'urn.extra.a', 'a', 'number');
  const jar = under(concept('jar', { schema: holding(obj({ extra: { type: EITHER, properties: { a: STR }, items: STR } }), 'jar') }));
  field(field(primary(jar, [jar.js]), 'jar.extra', 'extra', EITHER), 'jar.extra.a', 'a', 'string');

  const hive = under(concept('hive', { schema: holding(obj(), 'hive') }));
  field(primary(hive, [hive.js]), 'hive.comb', 'comb', 'string', { key: '{}' });

  const tower = under(concept('tower', { schema: holding(obj(), 'tower') }));
  let floor = [primary(tower, [tower.js])];
  for (let i = 1; i <= 10; i++) {
    const next = ['a', 'b'].map((side) => field(floor[0], `tower.${side}${i}`, `${side}${i}`, 'object'));
    for (const other of floor.slice(1)) for (const n of next) link(n, 'IS_A_PROPERTY_OF', other);
    floor = next;
  }
  for (const c of [hen, well, ox, ox2, yak, yak2, emu, emu2, urn, jar, hive, tower]) link(jsonSchema.sup, 'HAS_ELEMENT', c.js);

  // ── the words ──
  const w = (id, extra = {}) => ({ slug: id, name: id, ...extra });
  const put = (id, concepts, data) => {
    const n = listItem(id, id);
    json(n, { word: { slug: id, name: id }, stale: { list: ['a list no row may read'] } });
    for (const c of concepts) link(c.sup, 'HAS_ELEMENT', n);
    if (data !== undefined) store(id, data);
  };
  put('rex', [dog], {
    word: w('rex', { title: 'Rex', wordTypes: ['word', 'dog'], coreMemberOf: [{ slug: 'x'.repeat(LIMIT + 1) }] }),
    dog: { name: 'Rex', breed: 'collie', size: { height: '50 cm', weight: '20 kg' }, motto: 'm'.repeat(LIMIT) },
    graphContext: { identifiers: { tapestryKey: 'k' }, parentJsonSchemas: ['one', 'x'.repeat(LIMIT + 1)] },
    cameFrom: { firmware: 'v1.0.0', notes: ['x'.repeat(LIMIT + 1)] },
    installed: { at: ['a list'], files: 3, note: '' },
  });
  put('fido', [dog], {
    word: w('fido'),
    dog: {
      name: 'Fido', nickname: 'Fi', size: { height: '40 cm', depth: { front: 1 } }, tags: [{ label: 'a', note: 'n'.repeat(LIMIT + 1), extras: ['z'] }],
      owner: { name: 'Ann', phones: ['1', '2'] }, bio: E_ACUTE.repeat(LIMIT / 2 + 1), motto: 'm'.repeat(LIMIT), story: 's'.repeat(LIMIT + 1),
    },
    gadget: { serials: ['q'] },
  });
  put('bare', [dog]);
  put('garbled', [dog], 'a string, not a Tapestry JSON');
  put('crate', [box], { word: w('crate') });
  put('fern', [plant], { word: w('fern'), plant: { leaf: 'green', petal: 'white' } });
  put('twin', [pair], { word: w('twin'), pair: { left: 'l' } });
  put('colt', [horse], { word: w('colt'), horse: { gait: 'trot' } });
  put('zoo', [cat, fish, bird, torn, wrong, lone, cloud, mist], { word: w('zoo') });
  put('band', [ring], { word: w('band'), ring: { a: { b: {} } } });
  put('haze', [fog], { word: w('haze'), fog: { clear: 'c', murky: 'm' } });
  put('clear-day', [fog], { word: w('clear-day'), fog: { clear: 'c' } });
  put('murk', [fog], { word: w('murk'), fog: { murky: 'm' }, gadget: {} });
  put('hammer', [tool], { word: w('hammer'), tool: { grip: 'oak', weight: 1 } });
  put('loner', [], { word: w('loner') });
  for (const [id, labels, concepts] of STRAYS) {
    const n = listItem(id, id, labels);
    for (const c of concepts) link({ word }[c].sup, 'HAS_ELEMENT', n);
    store(id, { word: w(id) });
    if (id === 'hung') link(n, 'IS_A_PROPERTY_OF', word.js);
  }
  const den = { sup: s.nodes.find((n) => n.props.tapestryKey === keys['den-superset']) };
  for (const [id, value] of DEN) put(id, [den], { word: w(id), den: value });
  put('henny', [hen], { word: w('henny'), hen: { colour: 'red' } });
  let bucket = {};
  for (let i = DEEP; i >= 1; i--) bucket = { [`l${i}`]: bucket };
  put('bucket', [well], { word: w('bucket'), well: bucket });
  put('bull', [ox, ox2], { word: w('bull'), ox: { horn: 'h', tail: 't', hoof: 'f' } });
  put('calf', [yak, yak2], { word: w('calf'), yak: { horn: { left: 'l', right: 'r', tip: 't' } } });
  put('chick', [emu, emu2], { word: w('chick'), emu: { wing: 'w', claw: 'c' } });
  put('vase', [urn], { word: w('vase'), urn: {} });
  put('pot', [jar], { word: w('pot'), jar: { extra: { a: 'x' } } });
  put('bee', [hive], { word: w('bee'), hive: { comb: 'c' } });
  put('brick', [tower], { word: w('brick'), tower: { a1: {} } });
  put('mortar', [tower], { word: w('mortar'), tower: {} });

  add(null, ['NostrUser'], { pubkey: OWNER, influence: 1 });
  return { state: s, keys, names, entries, file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; } };
}

const WORDS = ['rex', 'fido', 'bare', 'garbled', 'crate', 'fern', 'twin', 'colt', 'zoo', 'band', 'haze', 'clear-day', 'murk', 'hammer', 'loner',
  ...STRAYS.map(([id]) => id), ...DEN.map(([id]) => id), 'henny', 'bucket', 'bull', 'calf', 'chick', 'vase', 'pot', 'bee', 'brick', 'mortar'];
/** A concept's ten parts, by the seed's ids, each with the word placeOf gives it. */
const PARTS = [
  ['dog', 'conceptHeader'], ['dog-superset', 'superset'], ['dogs-by-breed', 'set'], ['dog-schema', 'jsonSchema'], ['dog-pp', 'primaryProperty'],
  ['dog.size.height', 'property'], ['dog-properties', 'properties'], ['dog-tree', 'propertyTreeGraph'], ['dog-concept-graph', 'conceptGraph'], ['dog-core', 'coreNodesGraph'],
];
/** The JSON Schema nodes of each word's entries, by the seed's ids, word's aside. */
const ENTRIES = {
  rex: ['dog-schema'], crate: ['box-schema'], fern: ['plant-schema'], twin: ['pair-schema'], colt: ['horse-schema-a', 'horse-schema-b'], band: ['ring-schema'], haze: ['fog-schema'],
  henny: ['hen-schema'], bucket: ['well-schema'], bull: ['ox-2-schema', 'ox-schema'], calf: ['yak-2-schema', 'yak-schema'], chick: ['emu-2-schema', 'emu-schema'], vase: ['urn-schema'], pot: ['jar-schema'], bee: ['hive-schema'], brick: ['tower-schema'], 'den-text': [],
  zoo: ['bird-schema', 'cat-schema', 'cloud-schema', 'fish-schema', 'lone-schema', 'mist-schema', 'torn-schema', 'wrong-schema'], hammer: [],
};

// ── the run, once ───────────────────────────────────────────────────────────────────────────────────────────────────

function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const out = {};
    for (const key of store.listKeys(10000)) out[key] = store.get(key);
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedVerdict();
  const dir = tmp(`${NAME}-verdict-`);
  const file = seed.file(dir);
  seedLmdb(dir, seed.entries);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const get = (id, key, route = ROUTE) => ({ id, method: 'GET', url: `${route}?${new URLSearchParams({ node: key, pov: 'everyone' })}`, caller: 'owner' });
  const a = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests: [
    ...WORDS.map((id) => get(id, seed.keys[id])),
    ...PARTS.map(([id]) => get(`part-${id}`, seed.keys[id])),
    ...PARTS.map(([id]) => get(`place-${id}`, seed.keys[id], VN_ROUTE)),
  ] }] }, { dir }));
  MAIN = { a, seed, file, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}

/** An answer, with the members this story adds. `at` names the test. */
function ok(id) {
  const { a, seed } = main();
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `guard: ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body.data;
  if (ENTRIES[id]) {
    const idOf = (k) => Object.keys(seed.keys).find((n) => seed.keys[n] === k);
    const got = d.schemas.map((e) => idOf(e.tapestryKey)).filter((n) => n !== 'word-schema').sort();
    assert(same(got, ENTRIES[id]), `guard: ${id}'s entries, word's aside, are ${show(ENTRIES[id])}; got ${show(got)}`);
    assert(d.schemas.some((e) => e.tapestryKey === seed.keys['word-schema']), `guard: ${id} is a word too, so word's JSON Schema is among its entries`);
  }
  assert(d.reducible && d.data, `${id}: the answer has \`reducible\` and \`data\` (${ADR} Decision 1); it has ${show(Object.keys(d))}`);
  for (const e of d.schemas) assert(e.propertyTree && e.propertyTreeMatch, `${id}: each entry has \`propertyTree\` and \`propertyTreeMatch\` (${ADR} Decision 1); it has ${show(Object.keys(e))}`);
  return d;
}
const entryOf = (d, id) => {
  const e = d.schemas.find((x) => x.tapestryKey === main().seed.keys[id]);
  assert(e, `guard: the answer has an entry for ${id}`);
  return e;
};
function rowIs(row, want, label) {
  const got = Object.fromEntries(Object.keys(want).map((k) => [k, row && row[k]]));
  assert(same(got, want), `${label}: want ${show(want)}; got ${show(row)}`);
}
const verdictIs = (d, [outcome, notPassing, total], label) => rowIs(d.reducible, { outcome, notPassing, total }, `${label}: reducible (${ADR} Decision 2; story AC1)`);
/** Story #2's row, whose causes are a list. */
const textsAre = (d, want, label) => assert(same(d.data[TEXTS], want), `${label}: data.${TEXTS} (ADR node-reduction-verdict/0002 Decision 4): want ${show(want)}; got ${show(d.data[TEXTS])}`);
const diff = (p, only, schemaType, treeType) => ({ path: p, only, schemaType, treeType });

// ── the tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('RV1 [AC1, AC5]: rex, whose every row passes: reducible passes with 0 of 18 not passing (the first row, five data rows, and six for each of its two JSON Schemas); every new row passes with cause null, read from Tapestry JSON though every json tag and property name in the graph is stale', () => {
  const d = ok('rex');
  verdictIs(d, ['passes', 0, 18], 'rex');
  textsAre(d, { outcome: 'passes', causes: [] }, 'rex');
  for (const r of DATA_ROWS) rowIs(d.data[r], { outcome: 'passes', cause: null }, `rex: data.${r} (${ADR} Decision 3)`);
  for (const e of d.schemas) for (const r of ['propertyTree', 'propertyTreeMatch']) rowIs(e[r], { outcome: 'passes', cause: null }, `rex, ${e.name}: ${r} (${ADR} Decision 4)`);
});

test('RV2 [AC1]: the counts by hand: fido fails, 4 of 18; crate could not be checked, 1 of 18, since a row that could not be checked is no pass; garbled could not be checked, 7 of 18, with no row that fails; bare fails, 7 of 18; loner, with no JSON Schema, fails, 2 of 6', () => {
  for (const [id, want] of [['fido', ['fails', 4, 18]], ['crate', ['unchecked', 1, 18]], ['garbled', ['unchecked', 7, 18]], ['bare', ['fails', 7, 18]], ['loner', ['fails', 2, 6]], ['rex', ['passes', 0, 18]]]) {
    verdictIs(ok(id), want, id);
  }
});

test('RV3 [AC1]: in every answer, total is the first row, the five counted data rows and six rows for each JSON Schema; notPassing is how many of those don\'t pass; the nostr facts row is in neither; the outcome is fails when any row fails, else could not be checked when any could not be, else passes', () => {
  const wrong = [];
  const seen = new Set();
  for (const id of [...WORDS, ...PARTS.map(([p]) => `part-${p}`)]) {
    const d = ok(id);
    const rows = [d.word, ...[...DATA_ROWS, TEXTS].map((r) => d.data[r]), ...d.schemas.flatMap((e) => SCHEMA_ROWS.map((r) => e[r]))];
    const outs = rows.map((r) => r && r.outcome);
    if (!outs.every((o) => OUTCOMES.includes(o))) wrong.push(`${id}: every row has an outcome of ${show(OUTCOMES)}; got ${show(outs)}`);
    const want = { outcome: outs.includes('fails') ? 'fails' : outs.includes('unchecked') ? 'unchecked' : 'passes', notPassing: outs.filter((o) => o !== 'passes').length, total: 6 + 6 * d.schemas.length };
    seen.add(want.outcome);
    if (!same(d.reducible, want)) wrong.push(`${id}: its rows give ${show(want)}; reducible is ${show(d.reducible)}`);
  }
  assert(seen.size === 3, `guard: the seed's answers hold all three outcomes; got ${show([...seen])}`);
  assert(wrong.length === 0, `RV3: ${wrong.join('; ')} (${ADR} Decision 2)`);
});

test('RV4 [AC2, row 1]: structure fails with cause part for each of a concept\'s ten parts (header, superset, set, JSON Schema, primary property, property, set of properties, and its three graphs), naming the part and its concept as list-validation-nodes\' place does; a plain element and a node outside every concept pass; it needs no Tapestry JSON', () => {
  const { a, seed } = main();
  for (const [id, as] of PARTS) {
    const place = a.req(`place-${id}`).body.data.place;
    const want = { as, concept: { tapestryKey: seed.keys.dog, name: 'dog' } };
    assert(same(place, want), `guard: list-validation-nodes places ${id} as ${show(want)}; got ${show(place)}`);
    rowIs(ok(`part-${id}`).data.structure, { outcome: 'fails', cause: 'part', ...want }, `${id}: data.structure (${ADR} Decision 3; story AC2, row 1)`);
  }
  for (const id of ['rex', 'loner', 'bare', 'garbled']) rowIs(ok(id).data.structure, { outcome: 'passes', cause: null }, `${id}: data.structure`);
});

test('RV5 [AC2, row 2]: propertyNodes fails with cause no-node, naming each field with no property node at its own place, by path (dog.nickname, dog.size.depth), an object that has none once and not its fields (dog.owner), and a section that is no concept\'s key whole (gadget); a concept with no JSON Schema node still gives its property tree (hammer: tool.weight, not tool.grip); an element of nothing names word', () => {
  rowIs(ok('fido').data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['dog.nickname', 'dog.owner', 'dog.size.depth', 'gadget'] }, `fido: data.propertyNodes (${ADR} Decision 3)`);
  rowIs(ok('hammer').data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['tool.weight'] }, `hammer: data.propertyNodes (${ADR} Decision 4, "For each of the word's concepts")`);
  rowIs(ok('loner').data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['word'] }, 'loner: data.propertyNodes');
  rowIs(ok('fern').data.propertyNodes, { outcome: 'passes', cause: null }, 'fern: data.propertyNodes: plant.petal has a property node, though its JSON Schema has no such field');
});

test('RV6 [AC2, row 3]: noLists fails with cause lists, naming each list, inside an object too, whether or not the field has a property node (dog.owner.phones, dog.tags, gadget.serials), and nothing that a list holds', () => {
  rowIs(ok('fido').data.noLists, { outcome: 'fails', cause: 'lists', fields: ['dog.owner.phones', 'dog.tags', 'gadget.serials'] }, `fido: data.noLists (${ADR} Decision 3)`);
  rowIs(ok('fern').data.noLists, { outcome: 'passes', cause: null }, 'fern: data.noLists');
});

test('RV7 [AC2, row 4]: keyLengths fails with cause too-long, naming each text over 1,978 bytes in UTF-8: 1,979 one-byte characters (dog.story) and 990 two-byte ones (dog.bio), but not 1,978 (dog.motto), nor a long text inside a list', () => {
  assert(Buffer.byteLength(E_ACUTE.repeat(LIMIT / 2 + 1)) === LIMIT + 2, 'guard: dog.bio is 990 characters and 1,980 bytes');
  rowIs(ok('fido').data.keyLengths, { outcome: 'fails', cause: 'too-long', fields: ['dog.bio', 'dog.story'] }, `fido: data.keyLengths (${ADR} Decision 3)`);
  rowIs(ok('rex').data.keyLengths, { outcome: 'passes', cause: null }, 'rex: data.keyLengths: dog.motto is 1,978 bytes, the most that fits');
});

test('RV25 [#2, AC8]: textValues fails, cause not-text, for fido\'s one number, inside an object that has no property node; for a section that is a text, a number, null or an empty object, named by its key; not for a section or a field that is a list, which noLists names; with no readable Tapestry JSON it could not be checked, cause blocked', () => {
  const not = (...fields) => ({ outcome: 'fails', causes: [{ cause: 'not-text', fields }] });
  const passes = { outcome: 'passes', causes: [] };
  const blocked = { outcome: 'unchecked', causes: [{ cause: 'blocked', fields: [] }] };
  for (const [id, want] of [['fido', not('dog.size.depth.front')], ['hammer', not('tool.weight')], ['vase', not('urn')], ['den-text', not('den')], ['den-number', not('den')], ['den-null', not('den')], ['den-empty', not('den')],
    ['den-list', passes], ['den-field', passes], ['crate', passes], ['loner', passes], ['bare', blocked], ['garbled', blocked]]) textsAre(ok(id), want, id);
});

test('RV8 [AC2]: what the graph can rebuild and the install record are no part of the word\'s data: rex\'s word.wordTypes, word.coreMemberOf, graphContext, cameFrom and installed hold lists, long texts and fields with no property node, and no row names them', () => {
  const { seed } = main();
  const rex = seed.entries.find(([k]) => k === seed.keys.rex)[1];
  assert(Array.isArray(rex.word.wordTypes) && Array.isArray(rex.word.coreMemberOf) && rex.graphContext && rex.cameFrom && rex.installed, 'guard: rex holds all five');
  const d = ok('rex');
  for (const r of ['propertyNodes', 'noLists', 'keyLengths']) rowIs(d.data[r], { outcome: 'passes', cause: null, fields: [] }, `rex: data.${r} (${ADR} Decision 3; story AC2)`);
});

test('RV9 [AC2]: with no Tapestry JSON (bare), or one that can\'t be read (garbled), rows 2 to 4 could not be checked, cause blocked, and name no field, while structure is still judged; the nostr facts row is could not be checked, cause not-worked-out, for every word', () => {
  for (const id of ['bare', 'garbled']) {
    const d = ok(id);
    for (const r of ['propertyNodes', 'noLists', 'keyLengths']) rowIs(d.data[r], { outcome: 'unchecked', cause: 'blocked', fields: [] }, `${id}: data.${r} (${ADR} Decision 3)`);
  }
  for (const id of WORDS) assert(same(ok(id).data.nostrFacts, { outcome: 'unchecked', cause: 'not-worked-out' }), `${id}: data.nostrFacts is the placeholder (${ADR} Decision 1; story AC2, row 5); got ${show(ok(id).data.nostrFacts)}`);
});

test('RV10 [AC3]: propertyTree passes when the concept has one primary property joined to this JSON Schema node, and names it; it fails, cause none, when none is (cat\'s is joined to nothing, fish has none), and cause several when more are (bird), naming them; a concept\'s two JSON Schema nodes are judged apart (horse: A passes, B has none); it is judged with no usable JSON Schema too (torn, wrong)', () => {
  const { seed } = main();
  const k = seed.keys;
  const zoo = ok('zoo');
  const colt = ok('colt');
  const is = (d, id, want) => {
    const row = entryOf(d, id).propertyTree;
    rowIs({ ...row, primaryProperties: [...(row.primaryProperties || [])].sort() }, { ...want, primaryProperties: want.primaryProperties.slice().sort() }, `${id}: propertyTree (${ADR} Decision 4; story AC3)`);
  };
  is(colt, 'horse-schema-a', { outcome: 'passes', cause: null, primaryProperties: [k['horse-pp']] });
  is(colt, 'horse-schema-b', { outcome: 'fails', cause: 'none', primaryProperties: [] });
  is(zoo, 'cat-schema', { outcome: 'fails', cause: 'none', primaryProperties: [] });
  is(zoo, 'fish-schema', { outcome: 'fails', cause: 'none', primaryProperties: [] });
  is(zoo, 'bird-schema', { outcome: 'fails', cause: 'several', primaryProperties: [k['bird-pp'], k['bird-pp-2']] });
  is(zoo, 'torn-schema', { outcome: 'passes', cause: null, primaryProperties: [k['torn-pp']] });
  is(zoo, 'wrong-schema', { outcome: 'passes', cause: null, primaryProperties: [k['wrong-pp']] });
});

test('RV11 [AC4]: propertyTreeMatch: fern\'s plant fails, cause differs, naming each field once by path with both types: only in the JSON Schema (an unplaced object and the field inside it), only in the property tree, or of another type; a type named in another order, and no type on both sides, match; box, with no fields on either side, passes; what a list holds isn\'t compared (dog.tags); of twin\'s two nodes for one field the first by tapestryKey stands for it and the other is only in the tree', () => {
  rowIs(entryOf(ok('fern'), 'plant-schema').propertyTreeMatch, { outcome: 'fails', cause: 'differs', blockedBy: null, unreadable: 0, differences: [
    diff('plant.flag', 'schema', 'boolean', null),
    diff('plant.height', null, 'number', 'string'),
    diff('plant.petal', 'tree', null, 'string'),
    diff('plant.root.girth', 'tree', null, 'number'),
    diff('plant.root.width', 'schema', 'number', null),
    diff('plant.stem', 'schema', 'object', null),
    diff('plant.stem.core', 'schema', 'string', null),
  ] }, `plant: propertyTreeMatch (${ADR} Decision 4)`);
  rowIs(entryOf(ok('crate'), 'box-schema').propertyTreeMatch, { outcome: 'passes', cause: null, differences: [] }, 'box: propertyTreeMatch, both sides empty');
  rowIs(entryOf(ok('rex'), 'dog-schema').propertyTreeMatch, { outcome: 'passes', cause: null, differences: [] }, 'dog: propertyTreeMatch, whose tags hold objects its property tree has no nodes for');
  rowIs(entryOf(ok('twin'), 'pair-schema').propertyTreeMatch, { outcome: 'fails', cause: 'differs', differences: [diff('pair.left', 'tree', null, 'number')] }, 'pair: propertyTreeMatch, two nodes for left');
});

test('RV12 [AC4]: propertyTreeMatch fails, cause no-section, when the JSON Schema has no section for its own concept (cloud), or one that is no object (mist); it could not be checked, cause blocked, naming the first that doesn\'t pass of tapestryJson (torn), usable (wrong, and lone, which has no property tree either) and propertyTree (cat, fish, bird)', () => {
  const zoo = ok('zoo');
  for (const id of ['cloud-schema', 'mist-schema']) rowIs(entryOf(zoo, id).propertyTreeMatch, { outcome: 'fails', cause: 'no-section', blockedBy: null, differences: [] }, `${id}: propertyTreeMatch (${ADR} Decision 4)`);
  for (const [id, by] of [['torn-schema', 'tapestryJson'], ['wrong-schema', 'usable'], ['lone-schema', 'usable'], ['cat-schema', 'propertyTree'], ['fish-schema', 'propertyTree'], ['bird-schema', 'propertyTree']]) {
    rowIs(entryOf(zoo, id).propertyTreeMatch, { outcome: 'unchecked', cause: 'blocked', blockedBy: by, differences: [] }, `${id}: propertyTreeMatch (${ADR} Decision 4; story AC4)`);
  }
});

test('RV13 [Decision 4, Amendment 1]: ring\'s tree has a loop, and the read ends and matches; a node under it that is no Property, or has no tapestryKey, is no field; fog has two property nodes with no readable Tapestry JSON, so its match could not be checked, cause unreadable, 2; haze, one of whose fields has no node that can be read, reads the same on its own row; clear-day, whose field has its node, passes; murk, with a field that surely has none, fails and names that one alone', () => {
  rowIs(entryOf(ok('band'), 'ring-schema').propertyTreeMatch, { outcome: 'passes', cause: null, differences: [] }, `ring: propertyTreeMatch (${ADR} Decision 4, "Loops")`);
  rowIs(ok('band').data.propertyNodes, { outcome: 'passes', cause: null }, 'band: data.propertyNodes');
  rowIs(entryOf(ok('haze'), 'fog-schema').propertyTreeMatch, { outcome: 'unchecked', cause: 'unreadable', blockedBy: null, unreadable: 2, differences: [] }, 'fog: propertyTreeMatch');
  rowIs(ok('haze').data.propertyNodes, { outcome: 'unchecked', cause: 'unreadable', unreadable: 2, fields: [] }, 'haze: data.propertyNodes');
  rowIs(ok('clear-day').data.propertyNodes, { outcome: 'passes', cause: null }, 'clear-day: data.propertyNodes');
  rowIs(ok('murk').data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['gadget'] }, 'murk: data.propertyNodes');
});

test('RV15 [AC2, row 1; Amendment 2, point 1]: a superset, set, property or JSON Schema that no concept holds as a part fails structure too, cause part, naming its kind and no concept: as an element of word, as an element of nothing (loose-set), or hung on a JSON Schema node alone (hung); a node labelled Set and Superset is a superset', () => {
  for (const [id, as] of [['stray-superset', 'superset'], ['stray-set', 'set'], ['stray-property', 'property'], ['stray-schema', 'jsonSchema'], ['loose-set', 'set'], ['both', 'superset'], ['hung', 'property']]) {
    const d = ok(id);
    rowIs(d.data.structure, { outcome: 'fails', cause: 'part', as, concept: null }, `${id}: data.structure (${ADR} Amendment 2, point 1; story AC2, row 1)`);
    assert(d.reducible.outcome === 'fails', `${id}: so it can't be reduced; got ${show(d.reducible)}`);
  }
});

test('RV16 [AC2, row 2; Amendment 2, point 2]: when a section\'s concept has no primary property, the section has no property node: propertyNodes fails, cause no-node, naming it whole, whether it holds a text, a number, null, a list, no field or one', () => {
  for (const [id] of DEN) rowIs(ok(id).data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['den'], unreadable: 0 }, `${id}: data.propertyNodes (${ADR} Amendment 2, point 2)`);
  rowIs(ok('vase').data.propertyNodes, { outcome: 'passes', cause: null }, 'vase: urn has a primary property, so an empty section passes');
});

test('RV17 [AC4; Amendment 2, point 3]: propertyTreeMatch compares nothing below a list: hen\'s eggs and wings are lists on both sides, one of them among other types, and the nodes under them are no difference; nest is a list in the JSON Schema alone and perch in the property tree alone, so each differs in type and nothing inside it is named; the node under eggs that can\'t be read stops nothing', () => {
  rowIs(entryOf(ok('henny'), 'hen-schema').propertyTreeMatch, { outcome: 'fails', cause: 'differs', blockedBy: null, unreadable: 0, differences: [
    diff('hen.nest', null, 'array', 'object'),
    diff('hen.perch', null, 'object', 'array'),
  ] }, `hen: propertyTreeMatch (${ADR} Amendment 2, point 3; story AC4, "The fields inside a list's items are not compared")`);
});

test('RV23 [AC2, row 2, AC4; Amendment 2, point 3]: a field whose type names an object and a list is no list, since the nodes under it stand for the object\'s fields: urn\'s extra differs in both fields inside it, so a plain urn can\'t be reduced; jar\'s match, and the field of pot\'s object has its property node, so pot can be', () => {
  rowIs(entryOf(ok('vase'), 'urn-schema').propertyTreeMatch, { outcome: 'fails', cause: 'differs', differences: [
    diff('urn.extra.a', null, 'string', 'number'),
    diff('urn.extra.b', 'schema', 'string', null),
  ] }, `urn: propertyTreeMatch (${ADR} Amendment 2, point 3)`);
  verdictIs(ok('vase'), ['fails', 2, 18], 'vase, whose empty section fails textValues too');
  rowIs(entryOf(ok('pot'), 'jar-schema').propertyTreeMatch, { outcome: 'passes', cause: null, differences: [] }, 'jar: propertyTreeMatch');
  rowIs(ok('pot').data.propertyNodes, { outcome: 'passes', cause: null, fields: [] }, 'pot: data.propertyNodes');
  verdictIs(ok('pot'), ['passes', 0, 18], 'pot');
});

test('RV18 [Decision 4]: the walk down a property tree goes 32 levels: of well\'s 33 fields, each inside the one before, the 33rd has no property node, on both rows, and the 32 above it have theirs', () => {
  const last = ['well', ...Array.from({ length: DEEP }, (_, i) => `l${i + 1}`)].join('.');
  rowIs(ok('bucket').data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: [last] }, `bucket: data.propertyNodes (${ADR} Decision 4, "Loops")`);
  rowIs(entryOf(ok('bucket'), 'well-schema').propertyTreeMatch, { outcome: 'fails', cause: 'differs', differences: [diff(last, 'schema', 'object', null)] }, 'well: propertyTreeMatch');
});

test('RV19 [AC2, row 2; Amendment 2, point 2]: when two of a word\'s concepts have one key, a field may have its node in either one\'s property tree: of bull\'s three, horn is in ox\'s, tail in ox 2\'s, and hoof in neither; so too inside an object both trees hold: of calf\'s horn, left is in one, right in the other, and tip in neither; each JSON Schema is still matched with its own concept\'s tree', () => {
  const d = ok('bull');
  rowIs(d.data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['ox.hoof'] }, `bull: data.propertyNodes (${ADR} Amendment 2, point 2)`);
  rowIs(ok('calf').data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['yak.horn.tip'] }, `calf: data.propertyNodes, inside an object of both trees (${ADR} Amendment 2, point 2)`);
  for (const id of ['yak-schema', 'yak-2-schema']) rowIs(entryOf(ok('calf'), id).propertyTreeMatch, { outcome: 'passes', cause: null, differences: [] }, `${id}: propertyTreeMatch`);
  for (const id of ['ox-schema', 'ox-2-schema']) rowIs(entryOf(d, id).propertyTreeMatch, { outcome: 'passes', cause: null, differences: [] }, `${id}: propertyTreeMatch`);
});

test('RV20 [Decision 4]: a Property whose tapestryKey is {} has no key, so it stands for no field: hive\'s comb has no property node, and is no difference', () => {
  rowIs(ok('bee').data.propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['hive.comb'] }, `bee: data.propertyNodes (${ADR} Decision 4, "Which nodes")`);
  rowIs(entryOf(ok('bee'), 'hive-schema').propertyTreeMatch, { outcome: 'passes', cause: null, differences: [] }, 'hive: propertyTreeMatch');
});

/** _reduction.js, the rules with no graph and no store: a tree of `rows`, whose nodes' Tapestry JSON names the field their key does. */
const rules = () => require(RULES);
const row = (id, up, extra = {}) => ({ id, tapestryKey: id, property: true, primary: false, up, upKey: null, concept: 'c', ...extra });
const treeOver = (rows, asked = []) => rules().forestOf(rows, (k) => { asked.push(k); return { json: { word: { name: k }, property: { key: k, type: 'object' } } }; }).fieldsUnder(['pp']);
const matchOf = (tree, properties = {}) => rules().matchRow({ blockedBy: null, jsonSchema: { properties: { c: { type: 'object', properties } } }, key: 'c', tree: () => tree });

test('RV21 [Decision 4; Amendment 2, point 4]: tower\'s 21 property nodes stand in 2,046 places, since each sits under both of the level above, so its match could not be checked, cause too-large; brick, with a field to look for, reads the same on its own row, and mortar, with none, passes; a tree of 1,000 places is judged and one of 1,001 is not; and the walk itself stops there', () => {
  rowIs(entryOf(ok('brick'), 'tower-schema').propertyTreeMatch, { outcome: 'unchecked', cause: 'too-large', blockedBy: null, unreadable: 0, differences: [] }, `tower: propertyTreeMatch (${ADR} Amendment 2, point 4)`);
  rowIs(ok('brick').data.propertyNodes, { outcome: 'unchecked', cause: 'too-large', fields: [], unreadable: 0 }, 'brick: data.propertyNodes');
  rowIs(ok('mortar').data.propertyNodes, { outcome: 'passes', cause: null }, 'mortar: data.propertyNodes');
  const flat = (n) => treeOver(Array.from({ length: n }, (_, i) => row(`f${i}`, 'pp')));
  const judged = matchOf(flat(1000));
  assert(judged.cause === 'differs' && judged.differences.length === 1000, `1,000 fields are judged; got ${show({ ...judged, differences: judged.differences.length })}`);
  rowIs(matchOf(flat(1001)), { outcome: 'unchecked', cause: 'too-large', differences: [] }, '1,001 fields');
  const both = (tree) => rules().dataRows({ c: { missing: 1 }, d: { missing: 1 } }, (section) => [section === 'c' ? tree : { fields: new Map(), others: [], unreadable: new Set(['x']) }]).propertyNodes;
  rowIs(both(flat(1001)), { outcome: 'unchecked', cause: 'unreadable', unreadable: 1 }, 'a section that is too large and one with an unreadable node: unreadable names the row');
  rowIs(rules().dataRows({ c: { missing: 1 }, e: 1 }, (section) => (section === 'c' ? [flat(1001)] : [])).propertyNodes, { outcome: 'fails', cause: 'no-node', fields: ['e'] }, 'a field that surely has no node beats a tree that is too large');
  // Sixteen levels of two are 131,070 places: the walk itself stops at the limit, so it doesn't go through them all.
  const levels = [];
  for (let i = 0; i < 16; i++) for (const side of ['a', 'b']) for (const up of i ? [`a${i - 1}`, `b${i - 1}`] : ['pp']) levels.push(row(`${side}${i}`, up));
  const asked = [];
  rowIs(matchOf(treeOver(levels, asked)), { outcome: 'unchecked', cause: 'too-large' }, 'sixteen levels of two');
  assert(asked.length === 1000, `the walk looks at 1,000 places and stops; it looked at ${asked.length}`);
});

test('RV24 [AC2, row 2; Amendment 2, points 2 and 4]: chick\'s two concepts have one key, and both trees hold the one node that can\'t be read, so it counts once; of two trees, in either order, a field found in one passes though the other can\'t be checked, and a field in neither could not be checked; two sections count each such node once, whichever comes first', () => {
  rowIs(ok('chick').data.propertyNodes, { outcome: 'unchecked', cause: 'unreadable', unreadable: 1, fields: [] }, `chick: data.propertyNodes (${ADR} Amendment 2, point 2)`);
  for (const id of ['emu-schema', 'emu-2-schema']) rowIs(entryOf(ok('chick'), id).propertyTreeMatch, { outcome: 'unchecked', cause: 'unreadable', unreadable: 1 }, `${id}: propertyTreeMatch`);
  const tree = (name, more) => ({ fields: new Map(name ? [[name, { type: 'string', fields: new Map(), others: [] }]] : []), others: [], unreadable: new Set(), tooLarge: false, ...more });
  const dim = (...ids) => tree(null, { unreadable: new Set(ids) });
  const large = tree(null, { tooLarge: true });
  const nodesOf = (json, trees) => rules().dataRows(json, (section) => trees[section]).propertyNodes;
  for (const [label, other, want] of [['one that can\'t be read', dim('x'), { cause: 'unreadable', unreadable: 1 }], ['one that is too large', large, { cause: 'too-large', unreadable: 0 }]]) {
    for (const [order, trees] of [['first', [other, tree('a')]], ['last', [tree('a'), other]]]) {
      rowIs(nodesOf({ c: { a: 1 } }, { c: trees }), { outcome: 'passes', cause: null, unreadable: 0 }, `a field with a node, beside ${label}, ${order}`);
      rowIs(nodesOf({ c: { b: 1 } }, { c: trees }), { outcome: 'unchecked', fields: [], ...want }, `a field with none, beside ${label}, ${order}`);
    }
  }
  const two = (c, d) => nodesOf({ c: { b: 1 }, d: { b: 1 } }, { c: [c], d: [d] });
  rowIs(two(dim('x'), dim('x')), { cause: 'unreadable', unreadable: 1 }, 'one node in two sections\' trees');
  rowIs(two(dim('x', 'y'), dim('y', 'z')), { cause: 'unreadable', unreadable: 3 }, 'three nodes, one of them in both sections\' trees');
  rowIs(two(dim('x'), large), { cause: 'unreadable', unreadable: 1 }, 'a section with a node that can\'t be read, then one that is too large');
  rowIs(two(large, dim('x')), { cause: 'unreadable', unreadable: 1 }, 'the same two, the other way round');
  rowIs(two(large, tree('b')), { cause: 'too-large', unreadable: 0 }, 'a section that is too large, then one whose field has its node');
});

test('RV22 [Decisions 3 and 4; Amendment 2, point 6]: size alone never makes the rules throw: a word with 200,000 fields, lists and long texts; a value nested 6,000 deep; a JSON Schema\'s section with 250,000 fields; one nested 3,000 deep', () => {
  const none = { fields: new Map(), others: [], unreadable: new Set() };
  const wide = (n, value) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`f${i}`, value]));
  const says = (label, fn) => { let r; try { r = fn(); } catch (e) { r = `it throws ${e.name}: ${e.message}`; } assert(r === true, `${label} (${ADR} Amendment 2, point 6); got ${show(r)}`); };
  const n = 200000;
  says('a word with 200,000 fields names each', () => { const got = rules().dataRows({ c: wide(n, 'x') }, () => [none]).propertyNodes.fields.length; return got === n || got; });
  says('200,000 lists are named', () => { const got = rules().dataRows({ c: wide(n, []) }, () => [none]).noLists.fields.length; return got === n || got; });
  says('200,000 long texts are named', () => { const got = rules().dataRows({ c: wide(n, 'x'.repeat(LIMIT + 1)) }, () => [none]).keyLengths.fields.length; return got === n || got; });
  says('a list at the end of 6,000 levels is named', () => { let v = ['x']; for (let i = 0; i < 6000; i++) v = { a: v }; const got = rules().dataRows({ c: v }, () => [none]).noLists; return (got.fields.length === 1 && got.fields[0].length === 1 + 2 * 6000) || got.fields.length; });
  says('6,000 levels whose nodes are there are followed down', () => { let v = {}; let tree = { type: 'object', tapestryKey: 'end', fields: new Map(), others: [] }; for (let i = 0; i < 6000; i++) { v = { a: v }; tree = { type: 'object', tapestryKey: `n${i}`, fields: new Map([['a', tree]]), others: [] }; } const got = rules().dataRows({ c: v }, () => [{ ...tree, unreadable: new Set() }]).propertyNodes; return got.outcome === 'passes' || got; });
  says('a section with 250,000 fields differs in each', () => { const got = matchOf(none, wide(250000, { type: 'string' })).differences.length; return got === 250000 || got; });
  says('a section nested 3,000 deep differs at each level', () => { let def = {}; for (let i = 0; i < 3000; i++) def = { type: 'object', properties: { a: def } }; const got = matchOf(none, { a: def }).differences.length; return got === 3001 || got; });
});

test('RV14 [AC6]: the members are Decision 1\'s, a pass has cause null, blockedBy is set only when blocked, and a list or a count that has nothing to say is empty or 0; every answer validates against the declared result, which describes the new members; the read opens no write transaction, signs nothing, and leaves the graph and the store as they were; the catalog\'s row cites the ADR', () => {
  const { a, file, seed, before, after, storeBefore, storeAfter } = main();
  assert(file && Object.keys(storeBefore).length === seed.entries.length, `guard: the store holds the seed's ${seed.entries.length} entries; got ${Object.keys(storeBefore).length}`);
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-verdict-result-`)) });
  const schema = (JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null') || {}).schema;
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const wrong = [];
  const shape = (at, row, want) => { if (!same(keysOf(row), want)) wrong.push(`${at} has ${show(want)}; got ${show(keysOf(row))}`); };
  for (const id of [...WORDS, ...PARTS.map(([p]) => `part-${p}`)]) {
    const d = ok(id);
    shape(`${id}: reducible`, d.reducible, KEYS.reducible);
    shape(`${id}: data`, d.data, KEYS.data);
    for (const r of [...DATA_ROWS, TEXTS]) shape(`${id}: data.${r}`, d.data[r], KEYS[r]);
    const texts = d.data[TEXTS] || {};
    for (const c of texts.causes || []) shape(`${id}: a cause of data.${TEXTS}`, c, KEYS.cause);
    if ((texts.outcome === 'passes') !== same(texts.causes, [])) wrong.push(`${id}: data.${TEXTS} has no cause when it passes, and only then; got ${show(texts)}`);
    for (const r of ['propertyNodes', 'noLists', 'keyLengths']) if (d.data[r].outcome !== 'fails' && !same(d.data[r].fields, [])) wrong.push(`${id}: data.${r} names no field unless it fails; got ${show(d.data[r])}`);
    if (d.data.propertyNodes.cause !== 'unreadable' && d.data.propertyNodes.unreadable !== 0) wrong.push(`${id}: data.propertyNodes.unreadable is 0 unless that is its cause; got ${show(d.data.propertyNodes)}`);
    for (const e of d.schemas) {
      shape(`${id}, ${e.name}: propertyTree`, e.propertyTree, KEYS.propertyTree);
      const m = e.propertyTreeMatch;
      shape(`${id}, ${e.name}: propertyTreeMatch`, m, KEYS.propertyTreeMatch);
      for (const x of m.differences || []) shape(`${id}, ${e.name}: a difference`, x, KEYS.difference);
      if ((m.cause === 'blocked') !== (m.blockedBy !== null)) wrong.push(`${id}, ${e.name}: blockedBy is set only when blocked; got ${show(m)}`);
      if (m.cause !== 'unreadable' && m.unreadable !== 0) wrong.push(`${id}, ${e.name}: unreadable is 0 unless that is its cause; got ${show(m)}`);
    }
    for (const r of [d.data.structure, d.data.propertyNodes, d.data.noLists, d.data.keyLengths, ...d.schemas.flatMap((e) => [e.propertyTree, e.propertyTreeMatch])]) {
      if ((r.outcome === 'passes') !== (r.cause === null)) wrong.push(`${id}: a row has cause null when it passes, and only then; got ${show(r)}`);
    }
    if (!valid(d)) wrong.push(`${id} doesn't validate against the declared result: ${show(valid.errors).slice(0, 300)}`);
  }
  const props = (schema && schema.properties) || {};
  if (!props.reducible || !props.data || !['reducible', 'data'].every((x) => (schema.required || []).includes(x))) wrong.push(`the declared result describes and requires reducible and data; it requires ${show(schema && schema.required)}`);
  const entry = (props.schemas && props.schemas.items) || {};
  if (!['propertyTree', 'propertyTreeMatch'].every((x) => (entry.required || []).includes(x))) wrong.push(`the declared entry requires propertyTree and propertyTreeMatch; it requires ${show(entry.required)}`);
  assert(wrong.length === 0, `RV14: ${wrong.slice(0, 8).join('; ')} (${ADR} Decision 1, Amendment 1)`);

  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `it opens no write transaction; the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  assert(show({ nodes: after.nodes, rels: after.rels }) === show({ nodes: before.nodes, rels: before.rels }), 'the graph is as it was');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(same(storeAfter, storeBefore), 'the store is as it was (story AC6)');
  const row = fs.readFileSync(CATALOG, 'utf8').split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  assert(row.includes('node-reduction-verdict/0001'), `the catalog's ${NAME} row cites ${ADR} (its Implementation notes); got ${show(row.slice(-300))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run, seedVerdict };
