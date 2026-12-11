'use strict';
/**
 * The graph the operation suites of story tapestry-explorer-read #4 seed for test/helpers/graphFake.js: graph
 * list-properties, graph list-core-nodes and graph list-concept-relationships (ADR tapestry-explorer-read/0004
 * Decisions 1, 2, 3 and 10; its test plan, "The seed"). It is built by hand, as conceptPageGraph.js is, with ASCII names
 * only. Every node carries TapestryNode and a tapestryKey unless it says otherwise, and every node is the assistant's
 * (TA, test/helpers/graphOpsSuite.js's) unless it says otherwise.
 *
 * A concept is a header (ConceptHeader and ListHeader) with a names tag and a json tag that holds its oKeys. Its core
 * nodes carry the labels and the names create-concept gives them: the superset (Superset) through IS_THE_CONCEPT_FOR,
 * and each other node pointing to the header through its wiring type: the JSON Schema (JSONSchema), the primary
 * property (Property, also IS_A_PROPERTY_OF the JSON Schema), the set of properties, the property tree graph, the
 * concept graph and the core nodes graph. A property node (Property) points to its parent through IS_A_PROPERTY_OF.
 * Each JSON stands in the node's json tag.
 *
 *   dog              as the owner's instance holds it: one node in each of the eight roles. Its JSON Schema holds a
 *                    word section and a dog section, and requires dog. dog's section names slug, breed and name, and
 *                    no property node stands for them. The primary property, in create-concept's shape, reads type
 *                    object. Its core nodes graph lists its 7 relationships by slug, its concept graph lists
 *                    IS_THE_CONCEPT_FOR (also in the core nodes graph's list), and its property tree graph lists
 *                    IS_A_PROPERTY_OF. Its superset holds Rover. An ENUMERATES runs from the superset of dog breeds
 *                    into dog's JSON Schema node, and no list of dog's names it.
 *   custom nip       the new shape, in schema pieces: its primary property (requires name and slug), then name and
 *                    slug (string), description (string, with a description) and kinds (array). Its section names
 *                    those four.
 *   legacy thing     the old shape: code (string), required by its parent's JSON property.required list; meta (object)
 *                    holding note, with property.required true on itself and a description in its JSON; size, a type
 *                    tag alone; blank, with no type; either, a piece of type ['null', 'number']; described, with a
 *                    description tag alone. Its schema requires nothing at the top.
 *   place            depth and the note's order. Its primary property holds name, address (object, holding street and
 *                    city, which the low peer wrote) and tags (array). Its section, in stored order: name, phone {ext},
 *                    address {street, zip, city}, contact {email}, ghost {echo}, tags {items {label}}. A node named
 *                    phone sits under the primary property with no Property label, and the property ext sits under
 *                    phone, so ext stands for phone.ext and phone for no field (review round 1, Blocking 2). A
 *                    Property node named ghost has no key, and echo sits under it, so echo stands for ghost.echo and
 *                    ghost for no field (review round 2, Non-blocking 1).
 *   deep             a chain of 40 property nodes, d1 to d40, under the primary property: 41 rows.
 *   tangle           door sits under the primary property, which requires it, and under roof, which does not.
 *   sources          breed takes its values from the superset of the concept dog breed; color from the set colors,
 *                    which no header points to; mixed from the supersets of Zebra and of ant, and from colors.
 *   no pp            a header with a superset and a schema naming x and y, and no primary property.
 *   two pp           two primary properties.
 *   broken schema    a JSON Schema whose json tag is no JSON.
 *   no schema        every role but the JSON Schema.
 *   doubled          every role, and two concept graphs, keyed DOUBLE_KEYS: the lower key is the second one made.
 *   bare             a header alone.
 *   odd core         every role, and a node the header points to through IS_THE_CONCEPT_FOR with no Superset label.
 *                    Its core nodes graph is keyed {}. Its superset also carries the label marked.
 *   graphs           odd lists, with all eight roles and the nodes graph node one and graph node two:
 *                      its core nodes graph lists the 7 wiring relationships by slug, IS_THE_CONCEPT_FOR typed
 *                      CLASS_THREAD_INITIATION; ZZ_CUSTOM from one to two, its ends by uuid; REFERENCES from one to
 *                      two, over two edges; an entry the graph does not hold (ZZ_CUSTOM from two to one); an entry
 *                      naming the slug nowhere, missing from graph.nodes; an entry to a tag node; an entry to a node
 *                      with no key; an entry to a node keyed {};
 *                      its concept graph lists IS_THE_CONCEPT_FOR and IS_A_PROPERTY_OF (typed PROPERTY_MEMBERSHIP),
 *                      and imports gamma graph; its property tree graph lists IS_A_PROPERTY_OF;
 *                      beta graph, named in the core nodes graph's graph.nodes, and alpha graph, named in its
 *                      graph.imports, both list REFERENCES from two to one, each by its own slugs (alpha's slug one
 *                      names graph node two). beta graph imports gamma graph, which lists AUTHORS from one to two;
 *                      the read never follows it;
 *                      plain node, named in graph.nodes, whose JSON holds relationships and no graph.
 *   torn             every role, as create-concept lists them, and a property tree graph whose JSON does not parse.
 *   thread           its superset, then set A, then set B, then set C: three levels. Set B also sits directly under
 *                    the superset, so the walk reaches it twice. A set keyed {} under the superset holds set D. Each
 *                    set holds an element. Set C also holds an element by the low peer, and set A one with no key.
 *   listed thread    a superset and a concept graph. Its superset holds thread's set C, and its concept graph lists
 *                    set C's HAS_ELEMENT to the low peer's element (review round 1, Non-blocking 2). thread's figures
 *                    stay as they were: thread's walk never reaches this superset.
 *   two roles        a header and one node that is both its concept graph and its core nodes graph. That node's JSON
 *                    names delta graph in graph.nodes and in graph.imports. delta graph lists AUTHORS from graph node
 *                    one to graph node two (review round 1, Non-blocking 4).
 *   dog breed, Zebra, ant   a header and a superset each: the starts of sources' values.
 *   change entry     a keyed GraphChange node, which names no node for unknown-node.
 *
 * seedParts(opts) → { state, keys, addresses, expected, file(dir) }. keys maps each named node to its tapestryKey,
 * addresses each node to its uuid. expected holds the hand answers the suites compare with, by the seed's ids (below).
 */

const path = require('path');
const crypto = require('crypto');
const { emptyState, writeState } = require('./graphFake');
const S = require('./graphOpsSuite');
const { PEERS } = require('./elementsGraph');

/** Fixed keys for doubled's two concept graphs, so the lower key is the second one made. */
const DOUBLE_KEYS = Object.freeze({
  low: '10000000-0000-4000-8000-0000000000d4',
  high: 'f0000000-0000-4000-8000-0000000000d4',
});

/** The roles, in _concepts.js's ROLES order, with each core node's id suffix, d-tag suffix, name and wiring type. */
const CORE = [
  { role: 'superset', id: 'superset', d: 'superset', labels: ['Superset'], name: (p) => `superset for the concept of ${p}`, type: 'IS_THE_CONCEPT_FOR' },
  { role: 'jsonSchema', id: 'schema', d: 'schema', labels: ['JSONSchema'], name: (p) => `JSON schema for the concept of ${p}`, type: 'IS_THE_JSON_SCHEMA_FOR' },
  { role: 'primaryProperty', id: 'pp', d: 'primary-property', labels: ['Property'], name: (p) => `primary property for the concept of ${p}`, type: 'IS_THE_PRIMARY_PROPERTY_FOR' },
  { role: 'properties', id: 'properties', d: 'properties', labels: [], name: (p) => `the set of properties for the concept of ${p}`, type: 'IS_THE_PROPERTIES_SET_FOR' },
  { role: 'propertyTreeGraph', id: 'tree', d: 'property-tree-graph', labels: [], name: (p) => `property tree graph for the concept of ${p}`, type: 'IS_THE_PROPERTY_TREE_GRAPH_FOR' },
  { role: 'conceptGraph', id: 'concept-graph', d: 'concept-graph', labels: [], name: (p) => `concept graph for the concept of ${p}`, type: 'IS_THE_CONCEPT_GRAPH_FOR' },
  { role: 'coreNodesGraph', id: 'core-graph', d: 'core-nodes-graph', labels: [], name: (p) => `core nodes graph for the concept of ${p}`, type: 'IS_THE_CORE_GRAPH_FOR' },
];
const ALL_ROLES = CORE.map((c) => c.role);
const ROLE_ORDER = ['conceptHeader', ...ALL_ROLES];

function seedParts({ owner = S.OWNER, ta = S.TA } = {}) {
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
  const tag = (n, props) => link(n, 'HAS_TAG', add(null, ['NostrEventTag'], props));
  const json = (n, value) => tag(n, { type: 'json', value: typeof value === 'string' ? value : JSON.stringify(value) });
  const item = (id, name, { author = ta, labels = [], key } = {}) => add(id, ['NostrEvent', 'ListItem', ...labels], { kind: 39999, uuid: `39999:${author}:${id}`, name, pubkey: author }, key);
  const set = (id, name, { key, author = ta } = {}) => add(id, ['Set'], { uuid: `39999:${author}:${id}`, name, pubkey: author }, key);
  const sub = (holder, held) => link(holder, 'IS_A_SUPERSET_OF', held);
  const has = (holder, element) => link(holder, 'HAS_ELEMENT', element);
  const under = (child, parent) => link(child, 'IS_A_PROPERTY_OF', parent);

  /**
   * A concept: its header, with names and json tags, and a node in each role of `roles`, wired as create-concept
   * wires them. → { h, n: { role → node } }.
   */
  function concept(id, { name = id.replace(/-/g, ' '), plural = `${name}s`, oKey, roles = ALL_ROLES, keyOf = {}, extra = {} } = {}) {
    const h = add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${ta}:${id}`, name, pubkey: ta });
    tag(h, { type: 'names', value: name, value1: plural });
    json(h, { word: { slug: `concept-header-for-the-concept-of-${plural.replace(/ /g, '-')}`, name: `concept header for the concept of ${plural}`, wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { oNames: { singular: name, plural }, oKeys: { singular: oKey, plural: `${oKey}s` } } });
    const n = { conceptHeader: h };
    for (const c of CORE) {
      if (!roles.includes(c.role)) continue;
      const node = item(`${id}-${c.id}`, c.name(plural), { labels: [...c.labels, ...(extra[c.role] || [])], key: keyOf[c.role] });
      if (c.role === 'superset') link(h, c.type, node); else link(node, c.type, h);
      n[c.role] = node;
    }
    if (n.primaryProperty && n.jsonSchema) under(n.primaryProperty, n.jsonSchema);
    return { h, n };
  }

  // ── a property node's JSON, by hand ──
  const word = (name) => ({ slug: name.replace(/[^a-z0-9]+/gi, '-').toLowerCase(), name, wordTypes: ['word', 'property'] });
  /** The new shape: the view, then the piece in property.schema. */
  const newShape = (name, view, piece) => ({ word: word(name), property: { key: name, ...view, schema: piece } });
  /** The old shape: property facts alone, no piece. */
  const oldShape = (name, property) => ({ word: word(name), property: { name, ...property } });
  /** A primary property in create-concept's shape: no piece, type object. */
  const ppOld = (oKey) => ({ word: { slug: 'primary-property', name: 'primary property', wordTypes: ['word', 'property', 'primaryProperty'] }, property: { key: oKey, type: 'object', required: ['name', 'slug', 'description'], properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' } } } });
  const schemaJson = (jsonSchema) => ({ word: { slug: 'json-schema', name: 'json schema', wordTypes: ['word', 'jsonSchema'] }, jsonSchema: { $schema: 'https://json-schema.org/draft/2020-12/schema', ...jsonSchema } });
  /** A property node under each of `parents`. */
  const prop = (id, name, parents, { author = ta, key, labels = ['Property'], value } = {}) => {
    const n = add(id, ['NostrEvent', 'ListItem', ...labels], { kind: 39999, uuid: `39999:${author}:${id}`, name, pubkey: author }, key);
    for (const p of parents) under(n, p);
    if (value !== undefined) json(n, value);
    return n;
  };
  // ── a graph's JSON, as create-concept writes one ──
  const e = (from, type, to) => ({ nodeFrom: { slug: from }, relationshipType: { slug: type }, nodeTo: { slug: to } });
  const at = (slug, id) => ({ slug, uuid: addresses[id] });
  const graphJson = (name, graph) => ({ word: { slug: name.replace(/ /g, '-'), name, wordTypes: ['word', 'graph'] }, graph: { relationshipTypes: [], imports: [], ...graph } });

  /** The three lists create-concept writes for a concept with every role, its ends by slug and its types by alias. */
  function standardLists(id, plural, { tree = true } = {}) {
    const slug = (role) => `${role}-for-the-concept-of-${plural.replace(/ /g, '-')}`;
    const ids = Object.fromEntries([['conceptHeader', id], ...CORE.map((c) => [c.role, `${id}-${c.id}`])]);
    const all = ROLE_ORDER.map((r) => at(slug(r), ids[r]));
    json(nodes[`${id}-core-graph`], graphJson(`core nodes graph for the concept of ${plural}`, {
      nodes: all,
      relationships: [
        e(slug('conceptHeader'), 'IS_THE_CONCEPT_FOR', slug('superset')),
        ...CORE.filter((c) => c.role !== 'superset').map((c) => e(slug(c.role), c.type, slug('conceptHeader'))),
      ],
    }));
    json(nodes[`${id}-concept-graph`], graphJson(`concept graph for the concept of ${plural}`, {
      nodes: [at(slug('conceptHeader'), id), at(slug('superset'), `${id}-superset`)],
      relationships: [e(slug('conceptHeader'), 'IS_THE_CONCEPT_FOR', slug('superset'))],
      imports: [at(slug('propertyTreeGraph'), `${id}-tree`), at(slug('coreNodesGraph'), `${id}-core-graph`)],
    }));
    if (tree) {
      json(nodes[`${id}-tree`], graphJson(`property tree graph for the concept of ${plural}`, {
        nodes: [at(slug('jsonSchema'), `${id}-schema`), at(slug('primaryProperty'), `${id}-pp`), at(slug('properties'), `${id}-properties`)],
        relationships: [e(slug('primaryProperty'), 'IS_A_PROPERTY_OF', slug('jsonSchema'))],
      }));
    }
  }

  // ── dog, as the owner's instance holds it ──
  const dog = concept('dog', { oKey: 'dog' });
  json(dog.n.jsonSchema, schemaJson({
    type: 'object',
    required: ['dog'],
    properties: {
      word: { type: 'object', required: ['slug', 'name'], properties: { slug: { type: 'string' }, name: { type: 'string' }, wordTypes: { type: 'array', items: { type: 'string' } } } },
      dog: { type: 'object', properties: { slug: { type: 'string' }, breed: { type: 'string' }, name: { type: 'string' } } },
    },
  }));
  json(dog.n.primaryProperty, ppOld('dog'));
  tag(dog.n.primaryProperty, { type: 'description', value: 'the primary property for the concept of dogs' });
  standardLists('dog', 'dogs');
  has(dog.n.superset, item('rover', 'Rover'));
  const dogBreed = concept('dog-breed', { name: 'dog breed', oKey: 'dogBreed', roles: ['superset'] });
  link(dogBreed.n.superset, 'ENUMERATES', dog.n.jsonSchema);

  // ── custom nip: the new shape ──
  const cn = concept('custom-nip', { name: 'custom nip', oKey: 'customNip' });
  json(cn.n.jsonSchema, schemaJson({
    type: 'object',
    required: ['customNip'],
    properties: { customNip: { type: 'object', required: ['name', 'slug'], properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string', description: 'A short account of the NIP.' }, kinds: { type: 'array', items: { type: 'integer' } } } } },
  }));
  json(cn.n.primaryProperty, newShape('customNip', { type: 'object', required: ['name', 'slug'] }, { type: 'object', required: ['name', 'slug'], properties: {} }));
  prop('cn-name', 'name', [cn.n.primaryProperty], { value: newShape('name', { type: 'string' }, { type: 'string' }) });
  prop('cn-slug', 'slug', [cn.n.primaryProperty], { value: newShape('slug', { type: 'string' }, { type: 'string' }) });
  prop('cn-description', 'description', [cn.n.primaryProperty], { value: newShape('description', { type: 'string', description: 'A short account of the NIP.' }, { type: 'string', description: 'A short account of the NIP.' }) });
  prop('cn-kinds', 'kinds', [cn.n.primaryProperty], { value: newShape('kinds', { type: 'array' }, { type: 'array', items: { type: 'integer' } }) });

  // ── legacy thing: the old shape ──
  const lt = concept('legacy-thing', { name: 'legacy thing', oKey: 'legacyThing' });
  json(lt.n.jsonSchema, schemaJson({ type: 'object', properties: { legacyThing: { type: 'object' } } }));
  json(lt.n.primaryProperty, { word: { slug: 'primary-property', name: 'primary property', wordTypes: ['word', 'property', 'primaryProperty'] }, property: { key: 'legacyThing', type: 'object', required: ['code'] } });
  prop('lt-code', 'code', [lt.n.primaryProperty], { value: oldShape('code', { type: 'string' }) });
  const meta = prop('lt-meta', 'meta', [lt.n.primaryProperty], { value: oldShape('meta', { type: 'object' }) });
  prop('lt-note', 'note', [meta], { value: oldShape('note', { type: 'string', required: true, description: 'A note in the old shape.' }) });
  const size = prop('lt-size', 'size', [lt.n.primaryProperty]);
  tag(size, { type: 'type', value: 'integer' });
  prop('lt-blank', 'blank', [lt.n.primaryProperty]);
  prop('lt-either', 'either', [lt.n.primaryProperty], { value: newShape('either', { type: 'number' }, { type: ['null', 'number'] }) });
  const described = prop('lt-described', 'described', [lt.n.primaryProperty], { value: oldShape('described', { type: 'boolean' }) });
  tag(described, { type: 'description', value: 'Told by a tag alone.' });

  // ── place: depth and the note's order ──
  const pl = concept('place', { oKey: 'place' });
  json(pl.n.jsonSchema, schemaJson({
    type: 'object',
    required: ['place'],
    properties: {
      word: { type: 'object', properties: { slug: { type: 'string' }, title: { type: 'string' } } },
      place: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          phone: { type: 'object', properties: { ext: { type: 'string' } } },
          address: { type: 'object', required: ['city'], properties: { street: { type: 'string' }, zip: { type: 'string' }, city: { type: 'string' } } },
          contact: { type: 'object', properties: { email: { type: 'string' } } },
          ghost: { type: 'object', properties: { echo: { type: 'boolean' } } },
          tags: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' } } } },
        },
      },
    },
  }));
  json(pl.n.primaryProperty, newShape('place', { type: 'object', required: ['name'] }, { type: 'object', required: ['name'], properties: {} }));
  prop('pl-name', 'name', [pl.n.primaryProperty], { value: newShape('name', { type: 'string' }, { type: 'string' }) });
  const address = prop('pl-address', 'address', [pl.n.primaryProperty], { value: newShape('address', { type: 'object', required: ['city'] }, { type: 'object', required: ['city'], properties: {} }) });
  prop('pl-street', 'street', [address], { value: newShape('street', { type: 'string' }, { type: 'string' }) });
  prop('pl-city', 'city', [address], { author: PEERS.lo, value: newShape('city', { type: 'string' }, { type: 'string' }) });
  prop('pl-tags', 'tags', [pl.n.primaryProperty], { value: newShape('tags', { type: 'array' }, { type: 'array', items: { type: 'object', properties: { label: { type: 'string' } } } }) });
  const phone = prop('pl-phone', 'phone', [pl.n.primaryProperty], { labels: [], value: newShape('phone', { type: 'object' }, { type: 'object', properties: {} }) });
  prop('pl-ext', 'ext', [phone], { value: newShape('ext', { type: 'string' }, { type: 'string' }) });
  const ghost = prop('pl-ghost', 'ghost', [pl.n.primaryProperty], { key: null });
  prop('pl-echo', 'echo', [ghost], { value: newShape('echo', { type: 'boolean' }, { type: 'boolean' }) });

  // ── deep: 41 rows ──
  const dp = concept('deep', { oKey: 'deep' });
  json(dp.n.jsonSchema, schemaJson({ type: 'object', required: [], properties: { deep: { type: 'object', properties: { d1: { type: 'object' } } } } }));
  json(dp.n.primaryProperty, newShape('deep', { type: 'object' }, { type: 'object', properties: {} }));
  let above = dp.n.primaryProperty;
  const chain = [];
  for (let i = 1; i <= 40; i++) { above = prop(`deep-d${i}`, `d${i}`, [above]); chain.push(`deep-d${i}`); }

  // ── tangle: one property under two parents ──
  const tg = concept('tangle', { oKey: 'tangle' });
  json(tg.n.jsonSchema, schemaJson({ type: 'object', required: ['tangle'] }));
  json(tg.n.primaryProperty, newShape('tangle', { type: 'object', required: ['door'] }, { type: 'object', required: ['door'], properties: {} }));
  const roof = prop('tangle-roof', 'roof', [tg.n.primaryProperty], { value: newShape('roof', { type: 'object', required: [] }, { type: 'object', required: [], properties: {} }) });
  prop('tangle-door', 'door', [tg.n.primaryProperty, roof], { value: newShape('door', { type: 'string' }, { type: 'string' }) });

  // ── sources: where values come from ──
  const src = concept('sources', { plural: 'sources', oKey: 'sources' });
  json(src.n.jsonSchema, schemaJson({ type: 'object', required: ['sources'], properties: { sources: { type: 'object', properties: { breed: { type: 'string' }, color: { type: 'string' }, mixed: { type: 'string' } } } } }));
  json(src.n.primaryProperty, newShape('sources', { type: 'object' }, { type: 'object', properties: {} }));
  const breed = prop('src-breed', 'breed', [src.n.primaryProperty], { value: newShape('breed', { type: 'string' }, { type: 'string' }) });
  const color = prop('src-color', 'color', [src.n.primaryProperty], { value: newShape('color', { type: 'string' }, { type: 'string' }) });
  const mixed = prop('src-mixed', 'mixed', [src.n.primaryProperty], { value: newShape('mixed', { type: 'string' }, { type: 'string' }) });
  const zebra = concept('zebra', { name: 'Zebra', oKey: 'zebra', roles: ['superset'] });
  const ant = concept('ant', { oKey: 'ant', roles: ['superset'] });
  const colors = set('colors', 'colors');
  link(dogBreed.n.superset, 'ENUMERATES', breed);
  link(colors, 'ENUMERATES', color);
  link(zebra.n.superset, 'ENUMERATES', mixed);
  link(ant.n.superset, 'ENUMERATES', mixed);
  link(colors, 'ENUMERATES', mixed);

  // ── no pp, two pp, broken schema, no schema ──
  const np = concept('no-pp', { name: 'no pp', oKey: 'noPp', roles: ['superset', 'jsonSchema'] });
  json(np.n.jsonSchema, schemaJson({ type: 'object', required: ['noPp'], properties: { noPp: { type: 'object', properties: { x: { type: 'string' }, y: { type: 'string' } } } } }));
  const tp = concept('two-pp', { name: 'two pp', oKey: 'twoPp' });
  json(tp.n.jsonSchema, schemaJson({ type: 'object', required: ['twoPp'] }));
  json(tp.n.primaryProperty, ppOld('twoPp'));
  const pp2 = prop('two-pp-pp2', 'another primary property for the concept of two pps', [tp.n.jsonSchema], { value: ppOld('twoPp') });
  link(pp2, 'IS_THE_PRIMARY_PROPERTY_FOR', tp.h);
  const bs = concept('broken-schema', { name: 'broken schema', oKey: 'brokenSchema' });
  json(bs.n.jsonSchema, '{"jsonSchema": {"type": "object", "required": [');
  json(bs.n.primaryProperty, ppOld('brokenSchema'));
  const ns = concept('no-schema', { name: 'no schema', oKey: 'noSchema', roles: ALL_ROLES.filter((r) => r !== 'jsonSchema') });
  json(ns.n.primaryProperty, ppOld('noSchema'));

  // ── core node cases ──
  const db = concept('doubled', { oKey: 'doubled', keyOf: { conceptGraph: DOUBLE_KEYS.high } });
  const cg2 = item('doubled-concept-graph-2', 'second concept graph for the concept of doubleds', { key: DOUBLE_KEYS.low });
  link(cg2, 'IS_THE_CONCEPT_GRAPH_FOR', db.h);
  json(db.n.primaryProperty, ppOld('doubled'));
  concept('bare', { oKey: 'bare', roles: [] });
  const oc = concept('odd-core', { name: 'odd core', oKey: 'oddCore', keyOf: { coreNodesGraph: '{}' }, extra: { superset: ['marked'] } });
  link(oc.h, 'IS_THE_CONCEPT_FOR', item('odd-core-not-superset', 'not a superset for the concept of odd cores'));
  json(oc.n.primaryProperty, ppOld('oddCore'));

  // ── graphs: odd lists ──
  const gr = concept('graphs', { name: 'graphs', plural: 'graphs', oKey: 'graphs' });
  json(gr.n.jsonSchema, schemaJson({ type: 'object', required: [] }));
  json(gr.n.primaryProperty, ppOld('graphs'));
  const one = item('graph-node-one', 'graph node one');
  const two = item('graph-node-two', 'graph node two');
  link(one, 'ZZ_CUSTOM', two);
  link(one, 'REFERENCES', two);
  link(one, 'REFERENCES', two);
  link(two, 'REFERENCES', one);
  link(one, 'AUTHORS', two);
  const tagNode = add('graphs-tag', ['NostrEventTag'], { uuid: `tag:${ta}:graphs-tag`, type: 'z', value: 'graphs' });
  link(one, 'HAS_TAG', tagNode);
  const keyless = item('graphs-keyless', 'keyless node', { key: null });
  link(two, 'ZZ_CUSTOM', keyless);
  const brace = item('graphs-brace', 'brace node', { key: '{}' });
  link(two, 'ZZ_CUSTOM', brace);
  const alpha = item('alpha-graph', 'alpha graph');
  const beta = item('beta-graph', 'beta graph');
  const gamma = item('gamma-graph', 'gamma graph');
  const plain = item('plain-node', 'plain node');
  json(gr.n.coreNodesGraph, graphJson('core nodes graph for the concept of graphs', {
    nodes: [
      at('header', 'graphs'), at('superset', 'graphs-superset'), at('schema', 'graphs-schema'), at('pp', 'graphs-pp'),
      at('props', 'graphs-properties'), at('tree', 'graphs-tree'), at('cg', 'graphs-concept-graph'), at('core', 'graphs-core-graph'),
      at('one', 'graph-node-one'), at('two', 'graph-node-two'), at('tag', 'graphs-tag'), { slug: 'keyless', uuid: keyless.props.uuid },
      { slug: 'brace', uuid: brace.props.uuid }, at('beta', 'beta-graph'), at('plain', 'plain-node'),
    ],
    relationships: [
      e('header', 'CLASS_THREAD_INITIATION', 'superset'),
      e('schema', 'IS_THE_JSON_SCHEMA_FOR', 'header'),
      e('pp', 'IS_THE_PRIMARY_PROPERTY_FOR', 'header'),
      e('props', 'IS_THE_PROPERTIES_SET_FOR', 'header'),
      e('tree', 'IS_THE_PROPERTY_TREE_GRAPH_FOR', 'header'),
      e('core', 'IS_THE_CORE_GRAPH_FOR', 'header'),
      e('cg', 'IS_THE_CONCEPT_GRAPH_FOR', 'header'),
      { nodeFrom: { uuid: addresses['graph-node-one'] }, relationshipType: { slug: 'ZZ_CUSTOM' }, nodeTo: { uuid: addresses['graph-node-two'] } },
      e('one', 'REFERENCES', 'two'),
      e('two', 'ZZ_CUSTOM', 'one'),
      e('nowhere', 'ZZ_CUSTOM', 'two'),
      e('one', 'HAS_TAG', 'tag'),
      e('two', 'ZZ_CUSTOM', 'keyless'),
      e('two', 'ZZ_CUSTOM', 'brace'),
    ],
    imports: [at('alpha', 'alpha-graph')],
  }));
  json(gr.n.conceptGraph, graphJson('concept graph for the concept of graphs', {
    nodes: [at('h', 'graphs'), at('s', 'graphs-superset'), at('p', 'graphs-pp'), at('j', 'graphs-schema')],
    relationships: [e('h', 'IS_THE_CONCEPT_FOR', 's'), e('p', 'PROPERTY_MEMBERSHIP', 'j')],
    imports: [at('gamma', 'gamma-graph')],
  }));
  json(gr.n.propertyTreeGraph, graphJson('property tree graph for the concept of graphs', {
    nodes: [at('jj', 'graphs-schema'), at('pp', 'graphs-pp')],
    relationships: [e('pp', 'IS_A_PROPERTY_OF', 'jj')],
  }));
  json(alpha, graphJson('alpha graph', { nodes: [at('one', 'graph-node-two'), at('two', 'graph-node-one')], relationships: [e('one', 'REFERENCES', 'two')] }));
  json(beta, graphJson('beta graph', { nodes: [at('one', 'graph-node-one'), at('two', 'graph-node-two')], relationships: [e('two', 'REFERENCES', 'one')], imports: [at('gamma', 'gamma-graph')] }));
  json(gamma, graphJson('gamma graph', { nodes: [at('a', 'graph-node-one'), at('b', 'graph-node-two')], relationships: [e('a', 'AUTHORS', 'b')] }));
  json(plain, { word: { slug: 'plain-node', name: 'plain node', wordTypes: ['word'] }, relationships: [{ nodeFrom: { uuid: addresses['graph-node-one'] }, relationshipType: { slug: 'AUTHORS' }, nodeTo: { uuid: addresses['graph-node-two'] } }] });

  // ── torn: a property tree graph whose JSON does not parse ──
  const tn = concept('torn', { oKey: 'torn' });
  json(tn.n.jsonSchema, schemaJson({ type: 'object', required: ['torn'] }));
  json(tn.n.primaryProperty, ppOld('torn'));
  standardLists('torn', 'torns', { tree: false });
  json(tn.n.propertyTreeGraph, '{"graph": {"nodes": [');

  // ── thread: the class thread to three levels ──
  const th = concept('thread', { oKey: 'thread', roles: ['superset'] });
  const sA = set('thread-set-a', 'set A');
  const sB = set('thread-set-b', 'set B');
  const sC = set('thread-set-c', 'set C');
  const sBrace = set('thread-brace-set', 'brace set', { key: '{}' });
  const sD = set('thread-set-d', 'set D');
  sub(th.n.superset, sA);
  sub(sA, sB);
  sub(sB, sC);
  sub(th.n.superset, sB);
  sub(th.n.superset, sBrace);
  sub(sBrace, sD);
  has(th.n.superset, item('thread-top-element', 'top element'));
  has(sA, item('thread-element-a', 'element A'));
  has(sA, item('thread-keyless-element', 'keyless element', { key: null }));
  has(sB, item('thread-element-b', 'element B'));
  has(sC, item('thread-element-c', 'element C'));
  has(sC, item('thread-low-element', 'low element', { author: PEERS.lo }));
  has(sBrace, item('thread-brace-element', 'brace element'));
  has(sD, item('thread-element-d', 'element D'));

  // ── listed thread: a listed HAS_ELEMENT to an element the owner leaves out (review round 1, Non-blocking 2) ──
  const lth = concept('listed-thread', { name: 'listed thread', oKey: 'listedThread', roles: ['superset', 'conceptGraph'] });
  sub(lth.n.superset, sC);
  json(lth.n.conceptGraph, graphJson('concept graph for the concept of listed threads', {
    nodes: [at('c', 'thread-set-c'), at('low', 'thread-low-element')],
    relationships: [e('c', 'HAS_ELEMENT', 'low')],
  }));

  // ── two roles: one node in two roles, and a further graph named twice (review round 1, Non-blocking 4) ──
  const tr = concept('two-roles', { name: 'two roles', plural: 'two roles', oKey: 'twoRoles', roles: ['conceptGraph'] });
  link(tr.n.conceptGraph, 'IS_THE_CORE_GRAPH_FOR', tr.h);
  const delta = item('delta-graph', 'delta graph');
  json(delta, graphJson('delta graph', { nodes: [at('a', 'graph-node-one'), at('b', 'graph-node-two')], relationships: [e('a', 'AUTHORS', 'b')] }));
  json(tr.n.conceptGraph, graphJson('concept graph for the concept of two roles', { nodes: [at('delta', 'delta-graph')], relationships: [], imports: [at('delta', 'delta-graph')] }));

  add('change-entry', ['GraphChange'], { at: '2026-01-01T00:00:00.000Z', byRole: 'owner', byPubkey: owner, operation: 'graph add-relationship', keys: [], changes: '[]' });

  // the web of trust's scores, as conceptListGraph.js gives them
  const user = (pubkey, influence) => add(null, ['NostrUser'], { pubkey, influence });
  user(PEERS.hi, 0.2);
  user(PEERS.lo, 0.01);
  user(owner, 1);

  // ── the hand answers ──
  /** A node as an answer names one: { tapestryKey, name }, a key of {} or none read as null. */
  const ref = (id) => ({ tapestryKey: keys[id] === undefined || keys[id] === '{}' ? null : keys[id], name: nodes[id].props.name === undefined ? null : nodes[id].props.name });
  const row = (over) => ({ primary: false, parents: [], type: null, required: false, description: null, valuesFrom: [], ...over });
  const pp = (id, over) => row({ primary: true, parents: [ref(`${id}-schema`)], type: 'object', ...over });
  const from = (start, conceptId) => ({ start: ref(start), concept: conceptId ? ref(conceptId) : null });
  const graphRef = (role, id) => ({ role, ...ref(id) });
  const rel = (type, a, b, listedBy, classThread) => ({ type, from: ref(a), to: ref(b), listedBy, classThread });
  /** The 7 wiring rows of a concept whose core nodes graph lists them, IS_THE_CONCEPT_FOR also in its concept graph. */
  const wiringRows = (id) => [
    rel('IS_THE_CONCEPT_FOR', id, `${id}-superset`, [graphRef('conceptGraph', `${id}-concept-graph`), graphRef('coreNodesGraph', `${id}-core-graph`)], true),
    ...CORE.filter((c) => c.role !== 'superset').map((c) => rel(c.type, `${id}-${c.id}`, id, [graphRef('coreNodesGraph', `${id}-core-graph`)], false)),
  ];
  const elementRow = (holder, element) => rel('HAS_ELEMENT', holder, element, [], true);
  const subRow = (holder, held) => rel('IS_A_SUPERSET_OF', holder, held, [], true);
  const coreRow = (role, id, labels) => ({ role, id, labels });
  const firmwareLabels = {
    conceptHeader: ['ConceptHeader', 'ListHeader', 'NostrEvent', 'TapestryNode'],
    superset: ['ListItem', 'NostrEvent', 'Superset', 'TapestryNode'],
    jsonSchema: ['JSONSchema', 'ListItem', 'NostrEvent', 'TapestryNode'],
    primaryProperty: ['ListItem', 'NostrEvent', 'Property', 'TapestryNode'],
    properties: ['ListItem', 'NostrEvent', 'TapestryNode'],
    propertyTreeGraph: ['ListItem', 'NostrEvent', 'TapestryNode'],
    conceptGraph: ['ListItem', 'NostrEvent', 'TapestryNode'],
    coreNodesGraph: ['ListItem', 'NostrEvent', 'TapestryNode'],
  };
  const idOfRole = (id, role) => (role === 'conceptHeader' ? id : `${id}-${CORE.find((c) => c.role === role).id}`);
  const coreRowsOf = (id, roles = ROLE_ORDER) => roles.map((r) => coreRow(r, idOfRole(id, r), firmwareLabels[r]));

  const expected = {
    /**
     * list-properties, from everyone, by concept id: each row by the seed's id, with primary, parents, type, required,
     * description and valuesFrom (null where a suite checks only that it is a row); and schemaFields.
     */
    properties: {
      dog: {
        rows: { 'dog-pp': pp('dog', { required: true, description: 'the primary property for the concept of dogs' }) },
        schemaFields: { read: true, withNoNode: ['slug', 'breed', 'name'] },
      },
      'custom-nip': {
        rows: {
          'custom-nip-pp': pp('custom-nip', { required: true }),
          'cn-name': row({ parents: [ref('custom-nip-pp')], type: 'string', required: true }),
          'cn-slug': row({ parents: [ref('custom-nip-pp')], type: 'string', required: true }),
          'cn-description': row({ parents: [ref('custom-nip-pp')], type: 'string', required: false, description: 'A short account of the NIP.' }),
          'cn-kinds': row({ parents: [ref('custom-nip-pp')], type: 'array', required: false }),
        },
        schemaFields: { read: true, withNoNode: [] },
      },
      'legacy-thing': {
        rows: {
          'legacy-thing-pp': pp('legacy-thing', { required: false }),
          'lt-code': row({ parents: [ref('legacy-thing-pp')], type: 'string', required: true }),
          'lt-meta': row({ parents: [ref('legacy-thing-pp')], type: 'object', required: false }),
          'lt-note': row({ parents: [ref('lt-meta')], type: 'string', required: true, description: 'A note in the old shape.' }),
          'lt-size': row({ parents: [ref('legacy-thing-pp')], type: 'integer', required: false }),
          'lt-blank': row({ parents: [ref('legacy-thing-pp')], type: null, required: false }),
          'lt-either': row({ parents: [ref('legacy-thing-pp')], type: 'number', required: false }),
          'lt-described': row({ parents: [ref('legacy-thing-pp')], type: 'boolean', required: false, description: 'Told by a tag alone.' }),
        },
        schemaFields: { read: true, withNoNode: [] },
      },
      place: {
        rows: {
          'place-pp': pp('place', { required: true }),
          'pl-name': row({ parents: [ref('place-pp')], type: 'string', required: true }),
          'pl-address': row({ parents: [ref('place-pp')], type: 'object', required: false }),
          'pl-street': row({ parents: [ref('pl-address')], type: 'string', required: false }),
          'pl-city': row({ parents: [ref('pl-address')], type: 'string', required: true }),
          'pl-tags': row({ parents: [ref('place-pp')], type: 'array', required: false }),
          'pl-echo': row({ parents: [{ tapestryKey: null, name: 'ghost' }], type: 'boolean', required: false }),
          'pl-ext': row({ parents: [ref('pl-phone')], type: 'string', required: false }),
        },
        schemaFields: { read: true, withNoNode: ['phone', 'address.zip', 'contact', 'contact.email', 'ghost'] },
      },
      deep: {
        rows: Object.fromEntries([['deep-pp', pp('deep', { required: false })], ...chain.map((id, i) => [id, row({ parents: [ref(i === 0 ? 'deep-pp' : chain[i - 1])] })])]),
        schemaFields: { read: true, withNoNode: [] },
      },
      tangle: {
        rows: {
          'tangle-pp': pp('tangle', { required: true }),
          'tangle-roof': row({ parents: [ref('tangle-pp')], type: 'object', required: false }),
          'tangle-door': row({ parents: [ref('tangle-pp'), ref('tangle-roof')], type: 'string', required: true }),
        },
        schemaFields: { read: true, withNoNode: [] },
      },
      sources: {
        rows: {
          'sources-pp': pp('sources', { required: true }),
          'src-breed': row({ parents: [ref('sources-pp')], type: 'string', valuesFrom: [from('dog-breed-superset', 'dog-breed')] }),
          'src-color': row({ parents: [ref('sources-pp')], type: 'string', valuesFrom: [from('colors', null)] }),
          'src-mixed': row({ parents: [ref('sources-pp')], type: 'string', valuesFrom: [from('ant-superset', 'ant'), from('zebra-superset', 'zebra'), from('colors', null)] }),
        },
        schemaFields: { read: true, withNoNode: [] },
      },
      'no-pp': { rows: {}, schemaFields: { read: true, withNoNode: ['x', 'y'] } },
      'two-pp': {
        rows: { 'two-pp-pp': pp('two-pp', { required: true }), 'two-pp-pp2': pp('two-pp', { required: true }) },
        schemaFields: { read: true, withNoNode: [] },
      },
      'broken-schema': { rows: { 'broken-schema-pp': pp('broken-schema', { required: null }) }, schemaFields: { read: false, withNoNode: [] } },
      'no-schema': { rows: { 'no-schema-pp': row({ primary: true, parents: [], type: 'object', required: null }) }, schemaFields: { read: false, withNoNode: [] } },
      doubled: { rows: { 'doubled-pp': null } },
      'odd-core': { rows: { 'odd-core-pp': null } },
      graphs: { rows: { 'graphs-pp': null } },
      torn: { rows: { 'torn-pp': null } },
      thread: { rows: {} },
      'listed-thread': { rows: {} },
      'two-roles': { rows: {} },
      bare: { rows: {} },
      'dog-breed': { rows: {} },
      zebra: { rows: {} },
      ant: { rows: {} },
    },
    /** list-core-nodes, by concept id: rows in role order (doubled's two concept graphs by key), labels sorted; missing. */
    coreNodes: {
      dog: { rows: coreRowsOf('dog'), missing: [] },
      doubled: {
        rows: [...coreRowsOf('doubled').slice(0, 6), coreRow('conceptGraph', 'doubled-concept-graph-2', firmwareLabels.conceptGraph), coreRow('conceptGraph', 'doubled-concept-graph', firmwareLabels.conceptGraph), coreRow('coreNodesGraph', 'doubled-core-graph', firmwareLabels.coreNodesGraph)],
        missing: [],
      },
      'no-schema': { rows: coreRowsOf('no-schema', ROLE_ORDER.filter((r) => r !== 'jsonSchema')), missing: ['jsonSchema'] },
      bare: { rows: coreRowsOf('bare', ['conceptHeader']), missing: ALL_ROLES },
      'odd-core': {
        rows: [
          coreRow('conceptHeader', 'odd-core', firmwareLabels.conceptHeader),
          coreRow('superset', 'odd-core-superset', ['ListItem', 'marked', 'NostrEvent', 'Superset', 'TapestryNode']),
          ...coreRowsOf('odd-core', ['jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph']),
        ],
        missing: ['coreNodesGraph'],
      },
      // One node in two roles: a row in each (review round 1, Non-blocking 4).
      'two-roles': {
        rows: [
          coreRow('conceptHeader', 'two-roles', firmwareLabels.conceptHeader),
          coreRow('conceptGraph', 'two-roles-concept-graph', firmwareLabels.conceptGraph),
          coreRow('coreNodesGraph', 'two-roles-concept-graph', firmwareLabels.coreNodesGraph),
        ],
        missing: ['superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph'],
      },
    },
    /**
     * list-concept-relationships, by concept id: every row, in no order (a suite sorts by type, then each end's key),
     * from everyone; thread also from the owner, with leftOut for each.
     */
    relationships: {
      dog: [
        ...wiringRows('dog'),
        rel('IS_A_PROPERTY_OF', 'dog-pp', 'dog-schema', [graphRef('propertyTreeGraph', 'dog-tree')], false),
        elementRow('dog-superset', 'rover'),
      ],
      graphs: [
        ...wiringRows('graphs'),
        rel('IS_A_PROPERTY_OF', 'graphs-pp', 'graphs-schema', [graphRef('conceptGraph', 'graphs-concept-graph'), graphRef('propertyTreeGraph', 'graphs-tree')], false),
        rel('REFERENCES', 'graph-node-one', 'graph-node-two', [graphRef('coreNodesGraph', 'graphs-core-graph')], false),
        rel('REFERENCES', 'graph-node-two', 'graph-node-one', [graphRef(null, 'alpha-graph'), graphRef(null, 'beta-graph')], false),
        rel('ZZ_CUSTOM', 'graph-node-one', 'graph-node-two', [graphRef('coreNodesGraph', 'graphs-core-graph')], false),
      ],
      torn: wiringRows('torn'),
      thread: {
        everyone: [
          rel('IS_THE_CONCEPT_FOR', 'thread', 'thread-superset', [], true),
          subRow('thread-superset', 'thread-set-a'),
          subRow('thread-set-a', 'thread-set-b'),
          subRow('thread-set-b', 'thread-set-c'),
          subRow('thread-superset', 'thread-set-b'),
          elementRow('thread-superset', 'thread-top-element'),
          elementRow('thread-set-a', 'thread-element-a'),
          elementRow('thread-set-b', 'thread-element-b'),
          elementRow('thread-set-c', 'thread-element-c'),
          elementRow('thread-set-c', 'thread-low-element'),
          elementRow('thread-set-d', 'thread-element-d'),
        ],
        leftOut: { everyone: 0, owner: 1 },
        ownerLeavesOut: ['thread-low-element'],
      },
      /**
       * listed thread: its concept graph lists set C's HAS_ELEMENT to the low peer's element. From everyone the class
       * thread runs along it. From the owner it still stands, listed, with classThread false, and leftOut skips it (the
       * story's Deviations; review round 1, Non-blocking 2).
       */
      'listed-thread': {
        everyone: [
          rel('IS_THE_CONCEPT_FOR', 'listed-thread', 'listed-thread-superset', [], true),
          subRow('listed-thread-superset', 'thread-set-c'),
          elementRow('thread-set-c', 'thread-element-c'),
          rel('HAS_ELEMENT', 'thread-set-c', 'thread-low-element', [graphRef('conceptGraph', 'listed-thread-concept-graph')], true),
        ],
        owner: [
          rel('IS_THE_CONCEPT_FOR', 'listed-thread', 'listed-thread-superset', [], true),
          subRow('listed-thread-superset', 'thread-set-c'),
          elementRow('thread-set-c', 'thread-element-c'),
          rel('HAS_ELEMENT', 'thread-set-c', 'thread-low-element', [graphRef('conceptGraph', 'listed-thread-concept-graph')], false),
        ],
        leftOut: { everyone: 0, owner: 0 },
      },
      /** two roles: delta graph, named twice by the one graph, lists AUTHORS once (review round 1, Non-blocking 4). */
      'two-roles': [rel('AUTHORS', 'graph-node-one', 'graph-node-two', [graphRef(null, 'delta-graph')], false)],
    },
  };

  return {
    state: s,
    keys,
    addresses,
    expected,
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
  };
}

module.exports = { seedParts, DOUBLE_KEYS, ROLE_ORDER };
