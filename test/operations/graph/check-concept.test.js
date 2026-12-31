'use strict';
/**
 * graph check-concept: whether one concept is put together properly. One read answers its three checks (its eight core
 * nodes, its orphans, and its JSON Schemas against their property trees) and the overall answer.
 *
 *   Story: engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.md
 *   ADR:   engineering-team/decisions/concept-health-audit/0001-one-read-checks-a-concept.md (Decisions 1 to 3, Amendment 1)
 *   Plan:  engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.test-plan.md (HC1-HC14)
 *
 * Stack-free: the graph is test/helpers/graphFake.js's, the store an LMDB in a temporary folder. The seed is this suite's
 * own (seedHealth below). Every property node's Neo4j name in it is stale on purpose, and so is every JSON Schema's json
 * tag but where a test is about the tag.
 *
 *   HC1  [AC2 to AC5] dog, a sound concept: every check passes, 0 of 3; thirteen nodes judged, each once
 *   HC2  [AC2]       the overall answer: fails before unchecked before passes, notPassing counts both; recounted for every
 *                    concept of the seed
 *   HC3  [AC1]       two concepts with one name: each is judged by its own nodes; byAssistant says whose each is; a
 *                    concept with no name answers null
 *   HC4  [AC3]       coreNodes: the roles no keyed node holds, in role order; a node keyed {} holds none; a role held twice
 *                    is no fault
 *   HC5  [AC4]       orphans: a superset, a set below it, the primary property and a property below it, by name, each as
 *                    what it is; an element of the concept is not judged
 *   HC6  [AC4]       what is no orphan: a node 14 sets down in some concept's class thread, and one that only the concept
 *                    atom holds; what is not judged: a node with no tapestryKey or the placeholder {}; loops end
 *   HC7  [AC4]       wordAlone counts the nodes that word alone holds; the check still passes
 *   HC8  [AC4]       620 orphans: every one counted, the first 200 by name listed
 *   HC9  [AC5]       propertyTree: passes; fails for a field that differs, no section, no primary property, several; for
 *                    two JSON Schemas, one fault is enough
 *   HC10 [AC5]       could not be checked: no JSON Schema node; no Tapestry JSON, one with no jsonSchema, one that doesn't
 *                    compile, property nodes that name no field; a fault that is certain wins over it
 *   HC11 [AC5]       the same four rows as check-reduction-readiness gives a word of the concept, for every JSON Schema of
 *                    the seed that has a word; a concept with no element is judged the same way
 *   HC12 [AC5]       jsonTag: same (keys in any order, $schema left out, through an LMDB reference too), differs, none,
 *                    unreadable, null; it never changes an outcome
 *   HC13             refusals: no concept, an unknown key, a node that is no concept header, a name, an unknown pov; 401 and 403;
 *                    an admin reads what the owner reads; the point of view decides nothing
 *   HC14 [AC7]       it only reads, the store included; its answers validate against the declared result; the command
 *                    prints the route's body; the catalog has its row; no 64-character hex in its files
 *
 *   HC16 [graph-health-audit #1, AC4] more than one JSON Schema node is a fault, whatever each holds: cause several-schemas
 *
 * Story graph-health-audit #1 (ADR graph-health-audit/0001 Decision 3) adds HC16 and the concepts pair and topless to the
 * seed, and changes HC9's cause for horse and HC10's for mixed to several-schemas. HC9, HC10, HC14 and HC16 FAIL until
 * _conceptHealth.js gives that cause. The seed is exported for that story's suite, check-json-schemas.test.js.
 *
 * EXPECTED NOW (pre-implementation): HC1 to HC14 FAIL. There is no operation graph check-concept, so its route answers
 * 404. Each test first runs the guards on the seed that today's reads can answer (list-core-nodes, list-sets,
 * list-properties, check-reduction-readiness), so a red here is the missing operation and not the seed.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/operationsCatalog');
const { emptyState, writeState } = require('../../helpers/graphFake');
const { seedLmdb } = require('../../helpers/fieldGraph');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-concept');

const NAME = 'check-concept';
const at = (op) => `/api/tapestry/graph/${op}`;
const DIR = path.join(ROOT, 'src/operations/catalog/graph');
const DECL = path.join(DIR, `${NAME}.js`);
const RULES = path.join(DIR, '_conceptHealth.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR concept-health-audit/0001';
/** Another author, whose concept shares its name with one of this instance's. */
const OTHER = 'ab'.repeat(32);
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const keysOf = (x) => (x && typeof x === 'object' ? Object.keys(x).sort() : null);

const OUTCOMES = ['passes', 'fails', 'unchecked'];
const FOUR = ['tapestryJson', 'usable', 'propertyTree', 'propertyTreeMatch'];
const KEYS = {
  answer: ['answer', 'concept', 'coreNodes', 'orphans', 'pov', 'propertyTree'],
  concept: ['byAssistant', 'key', 'name', 'tapestryKey'],
  rollUp: ['notPassing', 'outcome', 'total'],
  coreNodes: ['cause', 'missing', 'outcome'],
  orphans: ['cause', 'count', 'judged', 'nodes', 'outcome', 'wordAlone'],
  node: ['address', 'as', 'author', 'name', 'own', 'tapestryKey'],
  propertyTree: ['cause', 'changeRefused', 'outcome', 'schemas'],
  schema: ['jsonTag', 'name', 'propertyTree', 'propertyTreeMatch', 'tapestryJson', 'tapestryKey', 'usable'],
};
const ALL_ROLES = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
/** How many of a list the read gives (Decision 2). */
const LISTED = 200;
const MANY = 620;
/** The deepest of a chain of sets; rule R1 stops at 12. */
const DEEP = 14;

// ── the seed ────────────────────────────────────────────────────────────────────────────────────────────────────────

const STR = { type: 'string' };
const NUM = { type: 'number' };
const obj = (properties) => ({ type: 'object', ...(properties ? { properties } : {}) });
const holding = (section, key) => ({ word: { slug: `json-schema-${key}`, name: `JSON schema ${key}` }, jsonSchema: { type: 'object', properties: { [key]: section } } });

/**
 * The seed. word is the concept word at firmware's address, and part is a plain concept whose elements are the
 * structural nodes that are no orphans, in place of firmware's concept header, superset, set, property and the rest.
 *
 *   dog       sound: eight core nodes, two sets one inside the other, a field with a field inside; rex is its element
 *   lamb      as dog, with no element
 *   bare      a header and a superset: six roles with no node, and no JSON Schema node
 *   half      its core nodes graph is keyed {}, and it has two concept graphs
 *   cat       its superset, a set, its primary property and one property are elements of nothing
 *   fox       two sets that word alone holds, a set 14 sets down in deep's class thread, a set that the concept atom
 *             alone holds, two sets that link to each other, one of them an element of word and of part, a set with no key and one keyed {}
 *   deep      a chain of 14 sets
 *   swarm     620 sets that are elements of nothing
 *   twin, twin-2  two concepts named "twin". twin-2, another author's, lacks a role and has an orphan
 *   nameless  a header with no name
 *   plant     a field in each only, and one whose type differs (fern)
 *   cloud     a JSON Schema with no section for cloud; cow no primary property; bird two
 *   horse     two JSON Schema nodes, A and B; its primary property is joined to A alone (colt)
 *   torn      no Tapestry JSON for its JSON Schema node; wrong's doesn't compile; lone's has no jsonSchema
 *   fog       a property node that names no field (haze)
 *   mixed     two JSON Schema nodes: A has no Tapestry JSON and B's differs (mix)
 *   pair      two JSON Schema nodes that both match, one primary property joined to both
 *   topless   a header with no superset, whose JSON Schema matches
 *   listy     a header labelled ListHeader alone, with a JSON Schema; and two concept headers with no usable key, one
 *             with no tapestryKey and one keyed {}
 *   loose     as plant, its JSON Schema with a second top-level property; vague's differs in a field with no type; knot's
 *             has a property under two others
 *   tag-*     a json tag that says the same in another order and with $schema; through an LMDB reference; none; no
 *             jsonSchema in it; one that doesn't parse
 */
function seedHealth() {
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
  const store = (id, data) => entries.push([keys[id], data]);
  const item = (id, name, labels = [], { key = undefined, author = TA } = {}) => add(id, ['NostrEvent', 'ListItem', ...labels], { kind: 39999, uuid: `39999:${author}:${id}`, name, pubkey: author }, key);

  function header(id, { oKey = id, name = id.replace(/-/g, ' '), author = TA } = {}) {
    const h = add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${author}:${id}`, ...(name === null ? {} : { name }), pubkey: author });
    if (name !== null) tag(h, { type: 'names', value: name, value1: `${name}s` });
    tag(h, { type: 'json', value: JSON.stringify({ word: { slug: `concept-header-${id}`, name: `concept header ${name}`, wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { oNames: { singular: name, plural: `${name}s` }, oKeys: { singular: oKey, plural: `${oKey}s` } } }) });
    const sup = item(`${id}-superset`, `superset for the concept of ${name}s`, ['Superset'], { author });
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    return { id, oKey, author, h, sup, js: null, pp: null };
  }
  const word = header('word');
  const part = header('part');
  const atom = header('atom');
  /** Each node an element of part: a structural node with its concept. */
  const placed = (...nodes) => { for (const n of nodes) link(part.sup, 'HAS_ELEMENT', n); };
  placed(word.h, word.sup, part.h, part.sup, atom.h, atom.sup);

  /** A JSON Schema node of `c`. `schema` is its Tapestry JSON, null for none. `raw` is its json tag's value: stale unless given, null for no tag. */
  function schemaNode(c, id, schema, raw = undefined) {
    const js = item(id, `JSON schema ${id}`, ['JSONSchema'], { author: c.author });
    link(js, 'IS_THE_JSON_SCHEMA_FOR', c.h);
    const value = raw === undefined ? JSON.stringify(holding(obj({ stale: STR }), c.oKey)) : raw;
    if (value !== null) tag(js, { type: 'json', value });
    if (schema !== null) store(id, schema);
    placed(js);
    return js;
  }
  function primary(c, joined, id = `${c.id}-pp`, inConcept = true) {
    const pp = item(id, `primary property ${id}`, ['Property'], { author: c.author });
    store(id, { word: { slug: id, name: id }, property: { key: c.oKey, type: 'object', schema: { type: 'object' } } });
    link(pp, 'IS_THE_PRIMARY_PROPERTY_FOR', c.h);
    for (const js of joined) link(pp, 'IS_A_PROPERTY_OF', js);
    if (inConcept) placed(pp);
    return pp;
  }
  function field(parent, id, name, type, { stored = undefined, inConcept = true } = {}) {
    const p = item(id, `field ${id}`, ['Property']);
    link(p, 'IS_A_PROPERTY_OF', parent);
    if (stored !== null) store(id, { word: { slug: id, name: `property ${name}` }, property: { key: name, type, schema: { type } } });
    if (inConcept) placed(p);
    return p;
  }
  function set(above, id, { key = undefined, inConcept = true, author = TA } = {}) {
    const n = item(id, `set ${id}`, ['Set'], { key, author });
    link(above, 'IS_A_SUPERSET_OF', n);
    if (inConcept) placed(n);
    return n;
  }
  const graphs = (c, ids = ['properties', 'tree', 'concept-graph', 'core']) => {
    const TYPE = { properties: 'IS_THE_PROPERTIES_SET_FOR', tree: 'IS_THE_PROPERTY_TREE_GRAPH_FOR', 'concept-graph': 'IS_THE_CONCEPT_GRAPH_FOR', core: 'IS_THE_CORE_GRAPH_FOR' };
    for (const g of ids) { const n = item(`${c.id}-${g}`, `${c.id} ${g}`, [], { author: c.author }); link(n, TYPE[g], c.h); placed(n); }
  };
  /** A concept with its eight core nodes, every one an element of part, whose JSON Schema and tree match: one field, `name`. */
  function sound(id, o = {}) {
    const c = header(id, o);
    placed(c.h, c.sup);
    c.js = schemaNode(c, `${id}-schema`, holding(obj({ name: STR }), c.oKey));
    c.pp = primary(c, [c.js]);
    field(c.pp, `${id}.name`, 'name', 'string');
    graphs(c);
    return c;
  }
  /** A concept whose JSON Schema and property tree are the caller's; its header and superset are elements of part. */
  function shell(id, o = {}) { const c = header(id, o); placed(c.h, c.sup); return c; }
  const element = (id, c) => { const n = item(id, id); link(c.sup, 'HAS_ELEMENT', n); store(id, { word: { slug: id, name: id }, [c.oKey]: {} }); return n; };

  const dogSchema = holding(obj({ name: STR, size: obj({ height: NUM }) }), 'dog');
  const dogLike = (id) => {
    const c = shell(id);
    const own = JSON.parse(JSON.stringify(dogSchema).replace(/dog/g, id));
    c.js = schemaNode(c, `${id}-schema`, own, JSON.stringify(own));
    c.pp = primary(c, [c.js]);
    field(c.pp, `${id}.name`, 'name', 'string');
    field(field(c.pp, `${id}.size`, 'size', 'object'), `${id}.size.height`, 'height', 'number');
    graphs(c);
    set(set(c.sup, `${id}s-by-breed`), `${id}s-by-breed-small`);
    return c;
  };
  const dog = dogLike('dog');
  element('rex', dog);
  dogLike('lamb');

  shell('bare');

  const half = shell('half');
  half.js = schemaNode(half, 'half-schema', holding(obj(), 'half'));
  primary(half, [half.js]);
  graphs(half, ['properties', 'tree', 'concept-graph']);
  const second = item('half-concept-graph-2', 'half concept graph 2');
  link(second, 'IS_THE_CONCEPT_GRAPH_FOR', half.h);
  placed(second);
  link(item('half-core', 'half core', [], { key: '{}' }), 'IS_THE_CORE_GRAPH_FOR', half.h);

  const cat = header('cat');
  placed(cat.h);
  cat.js = schemaNode(cat, 'cat-schema', holding(obj({ name: STR }), 'cat'));
  cat.pp = primary(cat, [cat.js], 'cat-pp', false);
  field(cat.pp, 'cat.name', 'name', 'string', { inConcept: false });
  graphs(cat);
  set(cat.sup, 'cats-indoors', { inConcept: false });
  set(cat.sup, 'cats-outdoors');
  element('tom', cat);

  const deep = shell('deep');
  let floor = deep.sup;
  for (let i = 1; i <= DEEP; i++) floor = set(floor, `deep-${i}`);

  const fox = sound('fox');
  for (const id of ['foxes-a', 'foxes-b']) link(word.sup, 'HAS_ELEMENT', set(fox.sup, id, { inConcept: false }));
  link(floor, 'HAS_ELEMENT', set(fox.sup, 'foxes-deep', { inConcept: false }));
  link(atom.sup, 'HAS_ELEMENT', set(fox.sup, 'foxes-atom', { inConcept: false }));
  const loop = set(fox.sup, 'foxes-loop');
  link(word.sup, 'HAS_ELEMENT', loop);
  link(set(loop, 'foxes-loop-2'), 'IS_A_SUPERSET_OF', loop);
  set(fox.sup, 'foxes-unkeyed', { key: null, inConcept: false });
  set(fox.sup, 'foxes-placeholder', { key: '{}', inConcept: false });

  const swarm = sound('swarm');
  for (let i = 1; i <= MANY; i++) set(swarm.sup, `swarm-${String(i).padStart(3, '0')}`, { inConcept: false });

  sound('twin');
  const twin2 = header('twin-2', { oKey: 'twin', name: 'twin', author: OTHER });
  placed(twin2.h, twin2.sup);
  twin2.js = schemaNode(twin2, 'twin-2-schema', holding(obj({ name: STR }), 'twin'));
  field(primary(twin2, [twin2.js]), 'twin-2.name', 'name', 'string');
  graphs(twin2, ['properties', 'tree', 'concept-graph']);
  set(twin2.sup, 'twins-2-lost', { inConcept: false, author: OTHER });

  sound('nameless', { name: null });

  const plant = shell('plant');
  plant.js = schemaNode(plant, 'plant-schema', holding(obj({ leaf: STR, root: STR, height: NUM }), 'plant'));
  const plantPp = primary(plant, [plant.js]);
  field(plantPp, 'plant.leaf', 'leaf', 'string');
  field(plantPp, 'plant.height', 'height', 'string');
  field(plantPp, 'plant.petal', 'petal', 'string');
  element('fern', plant);

  const cloud = shell('cloud');
  cloud.js = schemaNode(cloud, 'cloud-schema', holding(obj(), 'other'));
  primary(cloud, [cloud.js]);
  element('puff', cloud);
  const cow = shell('cow');
  cow.js = schemaNode(cow, 'cow-schema', holding(obj(), 'cow'));
  graphs(cow, ['concept-graph']); // one of the five a light concept lacks (light-concept.test.js), so it is a broken one
  element('daisy', cow);
  const bird = shell('bird');
  bird.js = schemaNode(bird, 'bird-schema', holding(obj(), 'bird'));
  primary(bird, [bird.js]);
  primary(bird, [bird.js], 'bird-pp-2');
  element('wren', bird);

  const horse = shell('horse');
  const horseA = schemaNode(horse, 'horse-schema-a', holding(obj({ gait: STR }), 'horse'));
  schemaNode(horse, 'horse-schema-b', holding(obj({ gait: STR }), 'horse'));
  field(primary(horse, [horseA]), 'horse.gait', 'gait', 'string');
  element('colt', horse);

  const torn = shell('torn');
  torn.js = schemaNode(torn, 'torn-schema', null);
  primary(torn, [torn.js]);
  element('scrap', torn);
  const wrong = shell('wrong');
  wrong.js = schemaNode(wrong, 'wrong-schema', { word: { slug: 'wrong' }, jsonSchema: { type: 'nonsense', properties: { wrong: obj() } } });
  primary(wrong, [wrong.js]);
  element('slip', wrong);
  const lone = shell('lone');
  lone.js = schemaNode(lone, 'lone-schema', { word: { slug: 'lone' } });
  primary(lone, [lone.js]);
  element('hermit', lone);
  const fog = shell('fog');
  fog.js = schemaNode(fog, 'fog-schema', holding(obj({ clear: STR }), 'fog'));
  const fogPp = primary(fog, [fog.js]);
  field(fogPp, 'fog.clear', 'clear', 'string');
  field(fogPp, 'fog.dim', 'dim', 'string', { stored: null });
  element('haze', fog);

  const mixed = shell('mixed');
  const mixedA = schemaNode(mixed, 'mixed-schema-a', null);
  const mixedB = schemaNode(mixed, 'mixed-schema-b', holding(obj({ one: STR }), 'mixed'));
  primary(mixed, [mixedA, mixedB]);
  element('mix', mixed);

  const pair = shell('pair');
  const pairA = schemaNode(pair, 'pair-schema-a', holding(obj({ one: STR }), 'pair'));
  const pairB = schemaNode(pair, 'pair-schema-b', holding(obj({ one: STR }), 'pair'));
  field(primary(pair, [pairA, pairB]), 'pair.one', 'one', 'string');

  /** A header alone, with no superset, and its JSON Schema, which matches. */
  const alone = (id, labels, key = undefined) => {
    const h = add(id, ['NostrEvent', 'ListHeader', ...labels], { kind: 39998, uuid: `39998:${TA}:${id}`, name: id, pubkey: TA }, key);
    tag(h, { type: 'json', value: JSON.stringify({ word: { slug: `concept-header-${id}`, name: `concept header ${id}` }, conceptHeader: { oNames: { singular: id, plural: `${id}s` }, oKeys: { singular: id, plural: `${id}s` } } }) });
    const c = { id, oKey: id, author: TA, h };
    field(primary(c, [schemaNode(c, `${id}-schema`, holding(obj({ name: STR }), id))]), `${id}.name`, 'name', 'string');
  };
  alone('topless', ['ConceptHeader']);
  alone('listy', []);
  add('unkeyed', ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${TA}:unkeyed`, name: 'unkeyed', pubkey: TA }, null);
  add('placeholder', ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${TA}:placeholder`, name: 'placeholder', pubkey: TA }, '{}');

  const differing = (id, doc) => {
    const c = shell(id);
    c.js = schemaNode(c, `${id}-schema`, doc, JSON.stringify(doc));
    c.pp = primary(c, [c.js]);
    return field(c.pp, `${id}.name`, 'name', 'string');
  };
  const loose = holding(obj({ name: STR, age: NUM }), 'loose');
  loose.jsonSchema.properties.word = obj({ slug: STR });
  differing('loose', loose);
  differing('vague', holding(obj({ name: { enum: ['a', 'b'] } }), 'vague'));
  const knot = differing('knot', holding(obj({ name: STR, age: NUM }), 'knot'));
  const under = field(knot, 'knot.name.deep', 'deep', 'string');
  link(under, 'IS_A_PROPERTY_OF', s.nodes.find((n) => n.props.tapestryKey === keys['knot-pp']));

  const tagged = (id, rawOf) => {
    const c = shell(id);
    c.js = schemaNode(c, `${id}-schema`, holding(obj({ name: STR }), id), rawOf(id));
    field(primary(c, [c.js]), `${id}.name`, 'name', 'string');
    return c;
  };
  tagged('tag-same', (id) => JSON.stringify({ jsonSchema: { properties: { [id]: { properties: { name: STR }, type: 'object' } }, $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object' }, word: { name: 'another name' } }));
  entries.push(['tag-ref-json', JSON.stringify(holding(obj({ name: STR }), 'tag-ref'))]);
  tagged('tag-ref', () => 'lmdb:tag-ref-json');
  tagged('tag-none', () => null);
  tagged('tag-empty', () => JSON.stringify({ word: { slug: 'no schema in it' } }));
  tagged('tag-broken', () => '{"jsonSchema": {');

  add(null, ['NostrUser'], { pubkey: OWNER, influence: 1 });
  return { state: s, keys, names, entries, file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; } };
}

const CONCEPTS = ['dog', 'lamb', 'bare', 'half', 'cat', 'deep', 'fox', 'swarm', 'twin', 'twin-2', 'nameless', 'plant', 'cloud', 'cow', 'bird', 'horse', 'torn', 'wrong', 'lone', 'fog', 'mixed', 'pair', 'loose', 'vague', 'knot',
  'tag-same', 'tag-ref', 'tag-none', 'tag-empty', 'tag-broken'];
/** A word of each concept that has one, whose Node reduction gives the rows this read must give too. */
const WORDS = { dog: 'rex', cat: 'tom', plant: 'fern', cloud: 'puff', cow: 'daisy', bird: 'wren', horse: 'colt', torn: 'scrap', wrong: 'slip', lone: 'hermit', fog: 'haze', mixed: 'mix' };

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
  const seed = seedHealth();
  const k = seed.keys;
  const dir = tmp(`${NAME}-`);
  const file = seed.file(dir);
  seedLmdb(dir, seed.entries);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const get = (id, op, query, caller = 'owner') => ({ id, method: 'GET', url: `${at(op)}?${new URLSearchParams(query)}`, caller });
  const everyone = { pov: 'everyone' };
  const a = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests: [
    ...CONCEPTS.map((id) => get(id, NAME, { concept: k[id], ...everyone })),
    get('dog-owner', NAME, { concept: k.dog }),
    get('cat-admin', NAME, { concept: k.cat, ...everyone }, 'admin'),
    get('stranger', NAME, { concept: k.dog, ...everyone }, 'stranger'),
    get('visitor', NAME, { concept: k.dog, ...everyone }, null),
    get('missing', NAME, everyone),
    get('unknown', NAME, { concept: crypto.randomUUID(), ...everyone }),
    get('superset', NAME, { concept: k['dog-superset'], ...everyone }),
    get('element', NAME, { concept: k.rex, ...everyone }),
    get('by-name', NAME, { concept: 'dog', ...everyone }),
    get('pov-admin', NAME, { concept: k.dog, pov: S.ADMIN }),
    // The guards: what today's reads say of the seed.
    ...['dog', 'bare', 'half'].map((id) => get(`core-${id}`, 'list-core-nodes', { concept: k[id], ...everyone, limit: 200 })),
    ...['dog', 'cat', 'fox', 'swarm'].map((id) => get(`sets-${id}`, 'list-sets', { concept: k[id], ...everyone, limit: 1 })),
    get('properties-dog', 'list-properties', { concept: k.dog, ...everyone, limit: 200 }),
    ...Object.entries(WORDS).map(([id, w]) => get(`word-${id}`, 'check-reduction-readiness', { node: k[w], ...everyone })),
  ], cli: [
    { id: 'cli-dog', argv: ['graph', NAME, '--concept', k.dog, '--pov', 'everyone'] },
    { id: 'cli-unknown', argv: ['graph', NAME, '--concept', k['dog-superset'], '--pov', 'everyone'] },
  ] }] }, { dir }));
  MAIN = { a, seed, k, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}

/** Today's answer of another read: the guard that the seed is what the hand answers say. */
function guard(id) {
  const x = main().a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `guard: ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 500)}`);
  return x.body.data;
}
function ok(id) {
  const x = main().a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true && x.body.data, `${id}: graph ${NAME} answers 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data;
}
function rowIs(row, want, label) {
  const got = Object.fromEntries(Object.keys(want).map((key) => [key, row && row[key]]));
  assert(same(got, want), `${label}: want ${show(want)}; got ${show(row).slice(0, 900)}`);
}
const PASSES = { outcome: 'passes', cause: null };
const answerIs = (id, [outcome, notPassing]) => assert(same(ok(id).answer, { outcome, notPassing, total: 3 }), `${id}: answer (${ADR} Decision 1; story AC2): want ${show({ outcome, notPassing, total: 3 })}; got ${show(ok(id).answer)}`);
const schemaOf = (id, schema) => {
  const e = ok(id).propertyTree.schemas.find((x) => x.tapestryKey === main().k[schema]);
  assert(e, `${id}: propertyTree.schemas has an entry for ${schema}; got ${show(ok(id).propertyTree.schemas.map((x) => x.name))}`);
  return e;
};
function refused(id, status, code, input) {
  const x = main().a.req(id);
  assert(x.status === status && x.body && x.body.success === false && x.body.code === code, `${id} is refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  if (input) assert(x.body.input === input, `${id}'s refusal names the input ${input}; got ${show(x.body)}`);
}

// ── the tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('HC1 [AC2 to AC5]: dog, put together properly, passes every check: no role missing; its eight core nodes, two sets and three properties judged, each once though the superset is a set too and the primary property a property; its JSON Schema and tree match; the answer is 0 of 3', () => {
  assert(guard('core-dog').total === 8 && same(guard('core-dog').missing, []), 'guard: dog has eight core nodes');
  assert(guard('properties-dog').properties.length === 4, `guard: dog has a primary property and three more; got ${guard('properties-dog').properties.length}`);
  const d = ok('dog');
  answerIs('dog', ['passes', 0]);
  rowIs(d.concept, { tapestryKey: main().k.dog, name: 'dog', key: 'dog', byAssistant: true }, `dog: concept (${ADR} Decision 1)`);
  rowIs(d.coreNodes, { ...PASSES, missing: [] }, 'dog: coreNodes');
  rowIs(d.orphans, { ...PASSES, judged: 13, count: 0, nodes: [], wordAlone: 0 }, `dog: orphans (${ADR} Decision 2, "once by tapestryKey")`);
  rowIs(d.propertyTree, PASSES, 'dog: propertyTree');
  for (const r of FOUR) rowIs(schemaOf('dog', 'dog-schema')[r], PASSES, `dog: its JSON Schema's ${r}`);
});

test('HC2 [AC2]: the answer fails when any check fails, else could not be checked when any could not be, else passes, and notPassing counts both: cat fails 1 of 3, bare fails 2 (a role with no node, and no JSON Schema to check), and torn, plant and twin-2 by hand; for every concept it is what its three checks add up to', () => {
  assert(guard('core-bare').missing.length === 6, 'guard: bare has two core nodes');
  for (const [id, want] of [['dog', ['passes', 0]], ['cat', ['fails', 1]], ['bare', ['fails', 2]], ['fox', ['passes', 0]], ['torn', ['fails', 2]], ['plant', ['fails', 2]], ['twin-2', ['fails', 2]]]) answerIs(id, want);
  const wrong = [];
  for (const id of CONCEPTS) {
    const d = ok(id);
    const outs = [d.coreNodes.outcome, d.orphans.outcome, d.propertyTree.outcome];
    if (!outs.every((o) => OUTCOMES.includes(o))) wrong.push(`${id}: outcomes ${show(outs)}`);
    const want = { outcome: outs.includes('fails') ? 'fails' : outs.includes('unchecked') ? 'unchecked' : 'passes', notPassing: outs.filter((o) => o !== 'passes').length, total: 3 };
    if (!same(d.answer, want)) wrong.push(`${id}: its checks give ${show(want)}; answer is ${show(d.answer)}`);
  }
  assert(wrong.length === 0, `HC2: ${wrong.join('; ')}`);
});

test('HC3 [AC1]: two concepts named "twin" are told apart by tapestryKey: this instance\'s passes, and the other author\'s lacks a role and has an orphan; byAssistant is true for the first and false for the second; a concept with no name answers name null', () => {
  const [one, two] = [ok('twin'), ok('twin-2')];
  const { k } = main();
  rowIs(one.concept, { tapestryKey: k.twin, name: 'twin', key: 'twin', byAssistant: true }, 'twin: concept');
  rowIs(two.concept, { tapestryKey: k['twin-2'], name: 'twin', key: 'twin', byAssistant: false }, 'twin-2: concept');
  answerIs('twin', ['passes', 0]);
  assert(same(two.coreNodes.missing, ['coreNodesGraph']), `twin-2: its own missing role; got ${show(two.coreNodes)}`);
  assert(same(two.orphans.nodes.map((n) => n.tapestryKey), [k['twins-2-lost']]), `twin-2: its own orphan; got ${show(two.orphans.nodes)}`);
  assert(ok('nameless').concept.name === null, `nameless: name is null; got ${show(ok('nameless').concept)}`);
});

test('HC4 [AC3]: coreNodes fails with cause missing and names each role no keyed node holds, in role order, as list-core-nodes does: six for bare; the core nodes graph for half, whose one is keyed {}; a role that two nodes hold is no fault', () => {
  rowIs(ok('bare').coreNodes, { outcome: 'fails', cause: 'missing', missing: ALL_ROLES.slice(2) }, 'bare: coreNodes');
  const core = guard('core-half');
  assert(core.coreNodes.filter((r) => r.role === 'conceptGraph').length === 2 && same(core.missing, ['coreNodesGraph']), 'guard: half has two concept graphs, and list-core-nodes misses its core nodes graph');
  rowIs(ok('half').coreNodes, { outcome: 'fails', cause: 'missing', missing: core.missing }, 'half: coreNodes');
});

test('HC5 [AC4]: orphans fails with cause no-concept and lists each core node, set and property that is an element of no concept, by name, with what it is: cat\'s superset, primary property, field and one of its two sets; a superset counts once, as a superset, and a primary property once, as one; an element of cat is not judged', () => {
  const { k } = main();
  assert(guard('sets-cat').total === 3, `guard: list-sets gives cat its superset and two sets; got ${guard('sets-cat').total}`);
  const o = ok('cat').orphans;
  rowIs(o, { outcome: 'fails', cause: 'no-concept', judged: 11, count: 4, wordAlone: 0 }, 'cat: orphans');
  const want = [['cat.name', 'property'], ['cat-pp', 'primaryProperty'], ['cats-indoors', 'set'], ['cat-superset', 'superset']];
  assert(same(o.nodes.map((n) => [n.tapestryKey, n.as]), want.map(([id, as]) => [k[id], as])), `cat: orphans.nodes: want ${show(want)}, by name; got ${show(o.nodes.map((n) => [n.name, n.as]))}`);
  assert(o.nodes[2].name === 'set cats-indoors' && o.nodes[2].author === TA && o.nodes[2].address === `39999:${TA}:cats-indoors`, `cat: a row is the node as every read gives one; got ${show(o.nodes[2])}`);
});

test('HC6 [AC4]: fox passes: a set that is an element of a set 14 sets down in another concept is an element of that concept, and so is one that the concept atom alone holds; a set with no tapestryKey and one keyed {} are not judged; two sets that hold each other end the walk', () => {
  assert(guard('sets-fox').total === 7, `guard: list-sets gives fox its superset and six sets with a key; got ${guard('sets-fox').total}`);
  rowIs(ok('fox').orphans, { ...PASSES, judged: 15, count: 0, nodes: [] }, 'fox: orphans (eight core nodes, one more property, six more sets)');
  rowIs(ok('deep').orphans, { ...PASSES, judged: 2 + DEEP, count: 0 }, 'deep: orphans');
});

test('HC7 [AC4]: wordAlone counts the nodes that are elements of the concept word and of no other, two for fox, whose third in word is in part too, and the check passes with them', () => {
  rowIs(ok('fox').orphans, { outcome: 'passes', wordAlone: 2 }, `fox: orphans.wordAlone (${ADR} Decision 2)`);
  for (const id of ['dog', 'cat', 'swarm']) assert(ok(id).orphans.wordAlone === 0, `${id}: none; got ${ok(id).orphans.wordAlone}`);
});

test(`HC8 [AC4]: swarm's ${MANY} sets that no concept holds are all judged and counted, and the first ${LISTED} by name are listed`, () => {
  assert(guard('sets-swarm').total === MANY + 1, `guard: list-sets gives swarm ${MANY + 1} sets; got ${guard('sets-swarm').total}`);
  const o = ok('swarm').orphans;
  rowIs(o, { outcome: 'fails', cause: 'no-concept', judged: 9 + MANY, count: MANY }, 'swarm: orphans');
  const want = Array.from({ length: LISTED }, (_, i) => `set swarm-${String(i + 1).padStart(3, '0')}`);
  assert(same(o.nodes.map((n) => n.name), want), `swarm: the first ${LISTED} by name; got ${o.nodes.length}, ${show(o.nodes.slice(0, 3).map((n) => n.name))}`);
});

test('HC9 [AC5]: propertyTree fails with cause schemas for a JSON Schema whose fields differ from its tree (plant: each difference with both types), that has no section for its concept (cloud), no primary property (cow) or two (bird); horse\'s first JSON Schema passes and its second has no primary property, and horse fails with cause several-schemas', () => {
  for (const id of ['plant', 'cloud', 'cow', 'bird']) rowIs(ok(id).propertyTree, { outcome: 'fails', cause: 'schemas' }, `${id}: propertyTree`);
  rowIs(ok('horse').propertyTree, { outcome: 'fails', cause: 'several-schemas' }, 'horse: propertyTree (ADR graph-health-audit/0001 Decision 3)');
  rowIs(schemaOf('plant', 'plant-schema').propertyTreeMatch, { outcome: 'fails', cause: 'differs' }, 'plant: propertyTreeMatch');
  const diffs = schemaOf('plant', 'plant-schema').propertyTreeMatch.differences;
  const want = [{ path: 'plant.height', only: null, schemaType: 'number', treeType: 'string' }, { path: 'plant.petal', only: 'tree', schemaType: null, treeType: 'string' }, { path: 'plant.root', only: 'schema', schemaType: 'string', treeType: null }];
  assert(same(diffs, want), `plant: differences: want ${show(want)}; got ${show(diffs)}`);
  rowIs(schemaOf('cloud', 'cloud-schema').propertyTreeMatch, { outcome: 'fails', cause: 'no-section' }, 'cloud: propertyTreeMatch');
  rowIs(schemaOf('cow', 'cow-schema').propertyTree, { outcome: 'fails', cause: 'none' }, 'cow: propertyTree row');
  rowIs(schemaOf('bird', 'bird-schema').propertyTree, { outcome: 'fails', cause: 'several' }, 'bird: propertyTree row');
  assert(ok('horse').propertyTree.schemas.length === 2, 'horse: an entry for each JSON Schema node');
  for (const r of FOUR) rowIs(schemaOf('horse', 'horse-schema-a')[r], PASSES, `horse, A: ${r}`);
  rowIs(schemaOf('horse', 'horse-schema-b').propertyTree, { outcome: 'fails', cause: 'none' }, 'horse, B: propertyTree row');
});

test('HC10 [AC5]: propertyTree could not be checked for a concept with no JSON Schema node (bare, cause no-schema-node), and with cause schemas when a JSON Schema has no Tapestry JSON (torn), no jsonSchema in it (lone) or one that doesn\'t compile (wrong), or a property node names no field (fog); mixed, with one JSON Schema like torn\'s and one whose fields differ, fails for having two', () => {
  rowIs(ok('bare').propertyTree, { outcome: 'unchecked', cause: 'no-schema-node', schemas: [] }, 'bare: propertyTree');
  for (const id of ['torn', 'lone', 'wrong', 'fog']) rowIs(ok(id).propertyTree, { outcome: 'unchecked', cause: 'schemas' }, `${id}: propertyTree (${ADR} Decision 3)`);
  rowIs(schemaOf('torn', 'torn-schema').tapestryJson, { outcome: 'fails', cause: 'missing' }, 'torn: tapestryJson');
  rowIs(schemaOf('lone', 'lone-schema').usable, { outcome: 'fails', cause: 'no-section' }, 'lone: usable');
  rowIs(schemaOf('wrong', 'wrong-schema').usable, { outcome: 'fails', cause: 'no-compile' }, 'wrong: usable');
  rowIs(schemaOf('fog', 'fog-schema').propertyTreeMatch, { outcome: 'unchecked', cause: 'unreadable', unreadable: 1 }, 'fog: propertyTreeMatch');
  rowIs(ok('mixed').propertyTree, { outcome: 'fails', cause: 'several-schemas' }, 'mixed: two JSON Schemas win over what either holds (ADR graph-health-audit/0001 Decision 3)');
});

test('HC11 [AC5]: for every concept of the seed that has a word, each JSON Schema\'s four rows are the ones graph check-reduction-readiness gives that word, member for member; lamb, which has no element, passes as dog does', () => {
  const wrong = [];
  let compared = 0;
  for (const [id, w] of Object.entries(WORDS)) {
    const theirs = guard(`word-${id}`).schemas.filter((e) => e.concept.tapestryKey === main().k[id]);
    assert(theirs.length > 0, `guard: check-reduction-readiness gives ${w} a JSON Schema of ${id}`);
    const mine = ok(id).propertyTree.schemas;
    if (!same(mine.map((e) => e.tapestryKey), theirs.map((e) => e.tapestryKey))) { wrong.push(`${id}: the JSON Schemas ${show(theirs.map((e) => e.name))}, in that order; got ${show(mine.map((e) => e.name))}`); continue; }
    theirs.forEach((e, i) => {
      for (const r of FOUR) { compared++; if (!same(mine[i][r], e[r])) wrong.push(`${id}, ${e.name}: ${r}: ${show(e[r])}; got ${show(mine[i][r])}`); }
    });
  }
  assert(wrong.length === 0, `HC11: ${wrong.join('; ')} (${ADR} Decision 3)`);
  assert(compared === 56, `guard: 14 JSON Schemas of 4 rows compared; got ${compared}`);
  answerIs('lamb', ['passes', 0]);
  for (const r of FOUR) rowIs(schemaOf('lamb', 'lamb-schema')[r], PASSES, `lamb: ${r}`);
});

test('HC12 [AC5]: jsonTag says whether the json tag node holds the same JSON Schema as the Tapestry LMDB: same with the keys in another order, $schema added and the rest of the JSON different, and through an LMDB reference; differs; none with no tag, or no jsonSchema in it; unreadable when it doesn\'t parse; null when the Tapestry LMDB\'s can\'t be used; the check\'s outcome never follows it', () => {
  for (const [id, want] of [['dog', 'same'], ['tag-same', 'same'], ['tag-ref', 'same'], ['twin', 'differs'], ['tag-none', 'none'], ['tag-empty', 'none'], ['tag-broken', 'unreadable'], ['torn', null], ['lone', null], ['wrong', null]]) {
    const e = schemaOf(id, `${id}-schema`);
    assert(e.jsonTag === want, `${id}: jsonTag is ${show(want)} (${ADR} Decision 3); got ${show(e.jsonTag)}`);
    if (want !== null) rowIs(ok(id).propertyTree, PASSES, `${id}: propertyTree passes whatever the json tag holds`);
  }
});

test('HC15 [AC6; Amendment 2]: changeRefused says why no change to a property would be taken where fields differ in a concept of this instance: two JSON Schema nodes (mixed), a second top-level property (loose), a field with no type (vague), a property under two others (knot); null where one would mend them (plant), and where nothing differs', () => {
  for (const [id, want] of [['plant', null], ['mixed', 'no-schema'], ['loose', 'not-wrapped'], ['vague', 'unreadable-schema'], ['knot', 'tangled-tree'], ['dog', null], ['cloud', null], ['bare', null], ['twin-2', null]]) {
    assert(ok(id).propertyTree.changeRefused === want, `${id}: changeRefused is ${show(want)} (${ADR} Amendment 2); got ${show(ok(id).propertyTree.changeRefused)}`);
  }
  for (const [id, schema] of [['mixed', 'mixed-schema-b'], ['loose', 'loose-schema'], ['vague', 'vague-schema'], ['knot', 'knot-schema']]) assert(schemaOf(id, schema).propertyTreeMatch.cause === 'differs', `guard: ${id}'s fields differ; got ${show(schemaOf(id, schema).propertyTreeMatch)}`);
});

test('HC16 [graph-health-audit #1, AC4]: a concept with two JSON Schema nodes fails propertyTree with cause several-schemas though both match (pair), and its answer counts it; each JSON Schema keeps its own four passing rows; with one, the cause is never several-schemas', () => {
  rowIs(ok('pair').propertyTree, { outcome: 'fails', cause: 'several-schemas' }, 'pair: propertyTree (ADR graph-health-audit/0001 Decision 3)');
  const { coreNodes, orphans, answer } = ok('pair');
  assert(orphans.outcome === 'passes' && coreNodes.outcome === 'fails' && answer.outcome === 'fails' && answer.notPassing === 2, `pair: its answer counts the tree beside its missing core nodes; got ${show(answer)}`);
  for (const s of ['pair-schema-a', 'pair-schema-b']) for (const r of FOUR) rowIs(schemaOf('pair', s)[r], PASSES, `pair, ${s}: ${r}`);
  const wrong = CONCEPTS.filter((id) => (ok(id).propertyTree.cause === 'several-schemas') !== (ok(id).propertyTree.schemas.length > 1));
  assert(wrong.length === 0, `the cause stands for more than one JSON Schema, and only then; not so for ${wrong.join(', ')}`);
});

test('HC13: no concept is refused missing-input; an unknown key unknown-node; a superset and an element not-a-concept; a name invalid-input, since a concept is named by its tapestryKey; an unknown point of view unknown-pov; a visitor gets 401 and a stranger 403; an admin reads what the owner reads; the point of view changes nothing but pov', () => {
  refused('missing', 400, 'missing-input', 'concept');
  refused('unknown', 404, 'unknown-node', 'concept');
  refused('superset', 409, 'not-a-concept', 'concept');
  refused('element', 409, 'not-a-concept', 'concept');
  refused('by-name', 400, 'invalid-input', 'concept');
  refused('pov-admin', 400, 'unknown-pov', 'pov');
  const { a } = main();
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok('cat-admin'), ok('cat')), 'an admin reads what the owner reads');
  const { pov, ...rest } = ok('dog-owner');
  const { pov: everyone, ...other } = ok('dog');
  assert(pov.name === 'owner' && everyone.name === 'everyone' && same(rest, other), `the owner's point of view gives the same checks; got ${show(pov)}`);
});

test('HC14 [AC7]: every answer has Decision 1\'s members and validates against the declared result; a check has cause null when it passes, and only then; the read opens no write transaction and leaves the graph and the store as they were; the command prints the route\'s body and exits 1 on a refusal; the catalog has its row; its files hold no 64-character hex', () => {
  ok('dog');
  assert(fs.existsSync(DECL) && fs.existsSync(RULES), `${path.relative(ROOT, DECL)} and ${path.relative(ROOT, RULES)} exist (${ADR} Implementation notes)`);
  const child = spawnSync(process.execPath, ['-e', `const d = require(${JSON.stringify(DECL)}); process.stdout.write('RESULT:' + JSON.stringify({ kind: d.kind, access: d.access, schema: d.result.schema }))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const decl = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null') || {};
  assert(decl.kind === 'read' && decl.access === 'owner-and-admins', `it is a read for the owner and admins; got ${show([decl.kind, decl.access])}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(decl.schema);
  const wrong = [];
  const shape = (label, x, want) => { if (!same(keysOf(x), want)) wrong.push(`${label} has ${show(want)}; got ${show(keysOf(x))}`); };
  for (const id of [...CONCEPTS, 'dog-owner']) {
    const d = ok(id);
    shape(id, d, KEYS.answer);
    shape(`${id}: concept`, d.concept, KEYS.concept);
    shape(`${id}: answer`, d.answer, KEYS.rollUp);
    shape(`${id}: coreNodes`, d.coreNodes, KEYS.coreNodes);
    shape(`${id}: orphans`, d.orphans, KEYS.orphans);
    for (const n of d.orphans.nodes.slice(0, 5)) shape(`${id}: an orphan`, n, KEYS.node);
    shape(`${id}: propertyTree`, d.propertyTree, KEYS.propertyTree);
    for (const e of d.propertyTree.schemas) shape(`${id}: ${e.name}`, e, KEYS.schema);
    for (const r of ['coreNodes', 'orphans', 'propertyTree']) if ((d[r].outcome === 'passes') !== (d[r].cause === null)) wrong.push(`${id}: ${r} has cause null when it passes, and only then; got ${show([d[r].outcome, d[r].cause])}`);
    if (!valid(d)) wrong.push(`${id} doesn't validate against the declared result: ${show(valid.errors).slice(0, 300)}`);
  }
  assert(wrong.length === 0, `HC14: ${wrong.slice(0, 8).join('; ')}`);

  const { a, before, after, storeBefore, storeAfter, seed } = main();
  assert(Object.keys(storeBefore).length === seed.entries.length, `guard: the store holds the seed's ${seed.entries.length} entries; got ${Object.keys(storeBefore).length}`);
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `it opens no write transaction; the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 3))}`);
  assert(show([after.nodes, after.rels]) === show([before.nodes, before.rels]) && same(storeBefore, storeAfter), 'the graph and the store are as they were');

  const run1 = a.cmd('cli-dog');
  assert(run1.code === 0 && same(JSON.parse(run1.stdout), a.req('dog').body), `graph ${NAME} prints the route's body; got ${show(run1).slice(0, 400)}`);
  assert(a.cmd('cli-unknown').code === 1, 'and exits 1 on a refusal');

  const problems = C.countedProblems(fs.readFileSync(CATALOG, 'utf8'), 'Graph reads', [NAME]);
  assert(problems.length === 0, `the catalog's §1 has its row and "At a glance" its name; got ${show(problems)}`);
  for (const f of [DECL, RULES]) assert(!/[0-9a-f]{64}/i.test(fs.readFileSync(f, 'utf8')), `${path.basename(f)} holds no 64-character hex`);
});

module.exports = { run, seedHealth, CONCEPTS };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
