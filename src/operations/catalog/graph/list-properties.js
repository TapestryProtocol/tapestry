'use strict';
/**
 * graph list-properties: a concept's property nodes, each with its type, whether it is required, its parents and the
 * concepts its values come from, and the fields its JSON Schema names with no property node (catalog §1; story
 * tapestry-explorer-read #4; ADR tapestry-explorer-read/0004 Decision 1). A read: it opens no write transaction and
 * writes nothing. Its paging and its point of view are the read conventions of src/operations/reads.js, and a row is
 * R.NODE with six facts more.
 *
 * Its rows are every keyed node _conceptParts.js's propertiesWalk reaches from the concept's header, once: the walk and
 * the filter graph list-concepts counts `counts.properties` with, so the two can't drift (D7). A property is structure
 * and counts whoever wrote it. The point of view decides nothing here, and the answer says which it read from.
 *
 * A row's type, required flag and description come from the node's JSON as _properties.js and describe-concept.js read
 * one: its `property.schema` piece in the new shape, its `property` block in the old one, then its tags.
 */

const graph = require('../../graph');
const L = require('../../../lib/primaryPropertyLink');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { asCount } = require('./_walk');
const K = require('./_concepts');
const { viewType, typeOfRec } = require('./_properties');
const { schemaOf } = require('./_schemas');
// The walk counts.properties counts, and graph list-elements' two refusals of a concept (ADR 0004 Decision 1).
const { propertiesWalk, conceptNode, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');
const { SAID } = require('./_tops');

const READ = 'graph list-properties';
const KEY = new RegExp(KEY_PATTERN);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The rows: each keyed node the properties walk reaches, once. Its parameter is $key, the header's tapestryKey. */
const rowsOf = (rels) => `${propertiesWalk(rels)}
     WITH DISTINCT h, p
     WHERE p.tapestryKey IS NOT NULL AND p.tapestryKey <> '{}'`;

/** The count statement: how many rows there are, across the whole list. */
const countOf = (rels) => `${rowsOf(rels)}
     RETURN count(p) AS n`;

/**
 * The page statement: up to `limit` rows after $after (null for the first page), in tapestryKey order, each with its
 * field name and whether it is a primary property of this header. The text holds `limit`, a checked whole number.
 */
function pageOf(rels, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-properties' page: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${rowsOf(rels)}
       AND ($after IS NULL OR p.tapestryKey > $after)
     RETURN ${R.nodeColumns('p')}, p.name AS field, EXISTS { MATCH ${L.up('p', 'h', rels)} } AS primary
     ORDER BY tapestryKey
     LIMIT ${limit}`;
}

/**
 * Each row of the page keyed in $keys: each node it points to directly through property membership, with its json tag.
 * Not named parentsOf, which the loops sweep reads as _sets.js's class-thread walk (ADR 0004 Amendment 1).
 */
const parentsRead = (rels) => `MATCH (p:TapestryNode)
     WHERE p.tapestryKey IN $keys
     MATCH (p)-[:${rels.MEMBER}]->(up)
     OPTIONAL MATCH (up)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN DISTINCT p.tapestryKey AS key, elementId(up) AS id, up.tapestryKey AS tapestryKey,
            coalesce(up.tapestryValue, up.name) AS name, t.value AS json`;

/** Each row of the page keyed in $keys: each node that points to it through ENUMERATES, with the header of its concept. */
const sourcesOf = (rels) => `MATCH (p:TapestryNode)
     WHERE p.tapestryKey IN $keys
     MATCH (p)<-[:${rels.ENUM}]-(s)
     OPTIONAL MATCH (s)<-[:${rels.INIT}]-(h)
     WHERE h:ConceptHeader OR h:ListHeader
     RETURN DISTINCT p.tapestryKey AS key, elementId(s) AS id, s.tapestryKey AS startKey, coalesce(s.tapestryValue, s.name) AS startName,
            elementId(h) AS conceptId, h.tapestryKey AS conceptKey, coalesce(h.tapestryValue, h.name) AS conceptName`;

/** Each node a row of the page keyed in $keys points to through IS_THE_PRIMARY_PROPERTY_FOR: a header, a JSON Schema node, or both. */
const primaryForRead = (rels) => `MATCH (p:TapestryNode)
     WHERE p.tapestryKey IN $keys
     MATCH ${L.direct('p', 'x', rels)}
     RETURN DISTINCT p.tapestryKey AS key, elementId(x) AS id, x.tapestryKey AS tapestryKey, coalesce(x.tapestryValue, x.name) AS name`;

/** Each row of the page keyed in $keys: its json, type and description tags. */
const TAGS = `MATCH (p:TapestryNode)
     WHERE p.tapestryKey IN $keys
     MATCH (p)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type IN ['json', 'type', 'description']
     RETURN p.tapestryKey AS key, t.type AS type, t.value AS value`;

/**
 * Every node under a primary property through property membership, keyed or not and whatever its labels, with its field
 * name, whether it is a property node, whether it is primary, and each node it sits under. A path runs through any of
 * them; only a keyed property node stands for a field.
 */
const walkOf = (rels) => `${propertiesWalk(rels, 'p')}
     WITH DISTINCT h, p
     OPTIONAL MATCH (p)-[:${rels.MEMBER}]->(up)
     RETURN elementId(p) AS id, p.tapestryKey AS tapestryKey, p.name AS field, p:Property AS property,
            EXISTS { MATCH ${L.up('p', 'h', rels)} } AS primary, EXISTS { MATCH (p)-[:${rels.SCHEMA}]->(h) } AS schema, elementId(up) AS up`;

/** A node an answer names, { tapestryKey, name }: a key of {} or none, and a name of '' or none, read as null. */
const refOf = (key, name) => ({ tapestryKey: keyed(key) ? key : null, name: text(name) });

/** Nodes by name from A to Z without case, then as written, then by tapestryKey; a node with no name last. */
function nameOrder(a, b) {
  if (a.name === null || b.name === null) return ((a.name === null) - (b.name === null)) || byCode(a.tapestryKey || '', b.tapestryKey || '') || byCode(a.id, b.id);
  return byCode(a.name.toLowerCase(), b.name.toLowerCase()) || byCode(a.name, b.name) || byCode(a.tapestryKey || '', b.tapestryKey || '') || byCode(a.id, b.id);
}

/** Sources by their concept's name, a start with no concept last, then by the start's tapestryKey. */
function sourceOrder(a, b) {
  if (a.concept === null || b.concept === null) return ((a.concept === null) - (b.concept === null)) || byCode(a.start.tapestryKey || '', b.start.tapestryKey || '') || byCode(a.id, b.id);
  return nameOrder({ ...a.concept, id: '' }, { ...b.concept, id: '' }) || byCode(a.start.tapestryKey || '', b.start.tapestryKey || '') || byCode(a.id, b.id);
}

/** A node's `property` block and its piece, from its JSON: { prop, piece }, each null when it has none. */
function blocksOf(json) {
  const prop = isObject(json) && isObject(json.property) ? json.property : null;
  return { prop, piece: prop && isObject(prop.schema) ? prop.schema : null };
}

/** Whether a parent's JSON requires the field: its piece's required list, else its property block's required list. */
function parentRequires(json, field, oKey) {
  const top = isObject(json) && isObject(json.jsonSchema) && isObject(json.jsonSchema.properties) ? json.jsonSchema.properties[oKey] : null;
  if (isObject(top)) return Array.isArray(top.required) && top.required.includes(field);
  const { prop, piece } = blocksOf(json);
  if (piece && Array.isArray(piece.required) && piece.required.includes(field)) return true;
  return !!(prop && Array.isArray(prop.required) && prop.required.includes(field));
}

/**
 * The fields of the concept's own section, `properties[oKey]`, that no keyed node of the walk stands for, as paths
 * joined with dots, each parent before what sits under it, in the order the stored schema holds them. A list's item
 * fields stay out. A field has a node when a keyed property node of the walk carries its path: the names from just
 * under a primary property down to it, through property membership, with no label asked of the nodes between.
 */
function fieldsWithNoNode(schema, oKey, walk) {
  const section = isObject(schema) && isObject(schema.properties) && typeof oKey === 'string' && has(schema.properties, oKey) ? schema.properties[oKey] : null;
  if (!isObject(section)) return [];
  const nodes = new Map();
  for (const r of walk) {
    if (r.id === null || r.id === undefined) continue;
    if (!nodes.has(r.id)) nodes.set(r.id, { field: typeof r.field === 'string' ? r.field : null, stands: keyed(r.tapestryKey) && r.property === true, primary: r.primary === true || r.schema === true, ups: new Set() });
    if (r.up !== null && r.up !== undefined) nodes.get(r.id).ups.add(r.up);
  }
  const underSchema = walk.some((r) => r.schema === true); // its own fields have no node there (_tops.js)
  const kids = new Map();
  for (const [id, n] of nodes) {
    for (const up of n.ups) {
      if (!nodes.has(up)) continue;
      if (!kids.has(up)) kids.set(up, []);
      kids.get(up).push(id);
    }
  }
  const out = [];
  const visit = (def, path, at) => {
    if (!isObject(def) || !isObject(def.properties)) return;
    for (const [field, child] of Object.entries(def.properties)) {
      const next = new Set();
      for (const id of at) for (const k of kids.get(id) || []) if (nodes.get(k).field === field) next.add(k);
      const here = [...path, field];
      if (![...next].some((k) => nodes.get(k).stands) && !(underSchema && !path.length && SAID.includes(field))) out.push(here.join('.'));
      visit(child, here, next);
    }
  };
  visit(section, [], new Set([...nodes].filter(([, n]) => n.primary).map(([id]) => id)));
  return out;
}

const REF = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string', nullable: true, description: "The node's tapestryKey; null when it has none or the placeholder {}" },
    name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
  },
};

const PROPERTY = {
  type: 'object',
  required: [...R.NODE.required, 'primary', 'parents', 'type', 'required', 'description', 'valuesFrom'],
  description: 'A property node of the concept: the node, answered (C3), with its place, its type, whether it is required, its description and where its values come from',
  properties: {
    ...R.NODE.properties,
    primary: { type: 'boolean', description: "Whether it points through IS_THE_PRIMARY_PROPERTY_FOR to the concept's header or to its JSON Schema node: a primary property" },
    parents: { type: 'array', items: REF, description: 'Each node it points to directly through IS_A_PROPERTY_OF, once, by name; for a primary property whose IS_THE_PRIMARY_PROPERTY_FOR runs to the header, the JSON Schema node' },
    primaryFor: { type: 'array', items: REF, description: 'On a primary property alone: each node it points to directly through IS_THE_PRIMARY_PROPERTY_FOR, once, by name: the concept header, or its JSON Schema node, or both' },
    type: { type: 'string', nullable: true, description: "The stored JSON type: its piece's, else its JSON's property.type, else its type tag; a list's first type other than null; null when it holds none" },
    required: { type: 'boolean', nullable: true, description: "Whether it is required. A primary property is when the concept's JSON Schema lists the concept's key in its top-level required, and reads null when that schema can't be read. Another node is when a parent's piece or property.required list holds its name, or its own JSON's property.required is true" },
    description: { type: 'string', nullable: true, description: "Its piece's description, else its JSON's property.description, else its description tag; null when it has none" },
    valuesFrom: {
      type: 'array',
      description: "Each node that points to it through ENUMERATES, once, with the concept whose superset it is: by the concept's name, a start with no concept last, then by the start's tapestryKey",
      items: {
        type: 'object',
        required: ['start', 'concept'],
        properties: {
          start: REF,
          concept: { ...REF, nullable: true, description: "The header that points to the start through IS_THE_CONCEPT_FOR; null when none does, as for a set" },
        },
      },
    },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-properties',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A concept's property nodes, each with its type, whether it is required, its parents and where its values come from",
  description: [
    "The property nodes of a concept (`concept`, its header's tapestryKey): its primary property, then every node labelled Property that reaches it through IS_A_PROPERTY_OF, to any depth, once, with a tapestryKey other than the placeholder {}. A file's concept with no primary property has those that reach its JSON Schema node. The rows are the properties graph list-concepts counts in `counts.properties`. A property is structure: it counts whoever wrote it.",
    "`properties` holds the page, each as { tapestryKey, name, address, author, own, primary, parents, type, required, description, valuesFrom }. `primary` is true for a node that points through IS_THE_PRIMARY_PROPERTY_FOR to this header, or to its JSON Schema node; such a row also has `primaryFor`, the nodes that link runs to, given as `parents` gives its own. `parents` lists each node it points to directly through IS_A_PROPERTY_OF, as { tapestryKey, name }, by name from A to Z without case, then as written, then by tapestryKey. `type` is the stored JSON type, or null. `required` is true or false, and null for a primary property whose concept's JSON Schema can't be read. `description` is a string or null. `valuesFrom` lists each node that points to it through ENUMERATES, as { start, concept }, `concept` null for a start no concept header points to.",
    "`schemaFields` is { read, withNoNode } on every page. `read` says whether the concept's JSON Schema could be read. `withNoNode` lists the fields of the concept's own section (its schema's properties under the concept's key) that no property node stands for, to any depth, as paths joined with dots, in the order the schema holds them. A list's item fields stay out.",
    "Read from a point of view, the owner's by default or `pov=everyone`. The point of view decides nothing here, and the answer says which it read from.",
    "Up to `limit` rows a page in tapestryKey order; `total` counts every row across the whole list. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `concept` and the `pov` that gave it.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A concept header's tapestryKey: list its property nodes" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: "A page of the concept's property nodes in tapestryKey order, the concept, the point of view, how many there are in all, the schema's fields with no property node, and the cursor for the next page (null on the last)",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'total', 'properties', 'schemaFields', 'cursor'],
      properties: {
        concept: { type: 'string', description: 'The concept header listed' },
        pov: R.POV,
        total: { type: 'integer', minimum: 0, description: 'How many property nodes there are, across the whole list' },
        properties: { type: 'array', items: PROPERTY, description: 'This page of the property nodes, in tapestryKey order' },
        schemaFields: {
          type: 'object',
          required: ['read', 'withNoNode'],
          description: "The fields the concept's JSON Schema names with no property node, the same on every page",
          properties: {
            read: { type: 'boolean', description: "Whether the concept's JSON Schema could be read" },
            withNoNode: { type: 'array', items: { type: 'string' }, description: "The fields of the concept's own section with no property node, as paths joined with dots, in the schema's order" },
          },
        },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const concept = inputs.concept;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-properties' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([concept, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, (p) => typeof p === 'string' && KEY.test(p)) : null;
    await conceptNode(read, concept);

    const rels = K.rel();
    const total = await read(countOf(rels), { key: concept });
    const rows = await read(pageOf(rels, limit + 1), { key: concept, after });
    const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
    const keys = page.items.map((r) => r.tapestryKey);
    const parents = new Map(keys.map((k) => [k, new Map()]));
    const primaryFor = new Map(keys.map((k) => [k, new Map()]));
    const sources = new Map(keys.map((k) => [k, new Map()]));
    const tags = new Map(keys.map((k) => [k, []]));
    if (keys.length) {
      for (const r of await read(parentsRead(rels), { keys })) {
        const held = parents.get(r.key);
        if (held && !held.has(r.id)) held.set(r.id, { id: String(r.id), ...refOf(r.tapestryKey, r.name), json: K.readJson(r.json) });
      }
      const primaries = page.items.filter((r) => r.primary === true).map((r) => r.tapestryKey);
      if (primaries.length) for (const r of await read(primaryForRead(rels), { keys: primaries })) primaryFor.get(r.key).set(r.id, { id: String(r.id), ...refOf(r.tapestryKey, r.name) });
      for (const r of await read(sourcesOf(rels), { keys })) {
        const held = sources.get(r.key);
        if (!held) continue;
        if (!held.has(r.id)) held.set(r.id, { id: String(r.id), start: refOf(r.startKey, r.startName), concepts: new Map() });
        if (r.conceptId !== null && r.conceptId !== undefined) held.get(r.id).concepts.set(r.conceptId, { id: String(r.conceptId), ...refOf(r.conceptKey, r.conceptName) });
      }
      for (const r of await read(TAGS, { keys })) if (tags.has(r.key)) tags.get(r.key).push({ type: r.type, value: r.value });
    }

    // The concept's JSON Schema: what a primary property's required flag reads, and the fields with no property node.
    const [header] = await K.headersByKey(read, [concept]);
    const oKey = header ? header.oKey : null;
    const schema = await schemaOf(read, concept);
    const walk = await read(walkOf(rels), { key: concept });
    const schemaFields = { read: !!schema.schema, withNoNode: schema.schema ? fieldsWithNoNode(schema.schema, oKey, walk) : [] };

    const properties = page.items.map((r) => {
      const own = tags.get(r.tapestryKey);
      const jsonTag = own.find((t) => t.type === 'json');
      const json = jsonTag ? K.readJson(jsonTag.value) : null;
      const { prop, piece } = blocksOf(json);
      const ups = [...parents.get(r.tapestryKey).values()].sort(nameOrder);
      const field = typeof r.field === 'string' ? r.field : '';
      const primary = r.primary === true;
      let required;
      if (primary) required = schema.schema ? Array.isArray(schema.schema.required) && schema.schema.required.includes(oKey) : null;
      else required = ups.some((up) => parentRequires(up.json, field, oKey)) || (!!prop && prop.required === true);
      const descTag = own.find((t) => t.type === 'description');
      const description = (piece && text(piece.description)) || (prop && text(prop.description)) || (descTag && text(descTag.value)) || null;
      const valuesFrom = [...sources.get(r.tapestryKey).values()]
        .map((s) => ({ id: s.id, start: s.start, concept: [...s.concepts.values()].sort(nameOrder)[0] || null }))
        .sort(sourceOrder)
        .map((s) => ({ start: s.start, concept: s.concept ? { tapestryKey: s.concept.tapestryKey, name: s.concept.name } : null }));
      return {
        ...R.nodeOf(r, pov.own),
        primary,
        parents: ups.map((up) => ({ tapestryKey: up.tapestryKey, name: up.name })),
        ...(primary ? { primaryFor: [...primaryFor.get(r.tapestryKey).values()].sort(nameOrder).map((x) => ({ tapestryKey: x.tapestryKey, name: x.name })) } : {}),
        type: viewType({ type: typeOfRec({ piece, json, tags: own }) }),
        required,
        description,
        valuesFrom,
      };
    });
    return {
      concept,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      total: total.length ? asCount(total[0].n) : 0,
      properties,
      schemaFields,
      cursor: page.cursor,
    };
  },
};
