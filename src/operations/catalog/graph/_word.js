'use strict';
/**
 * One node, a word, and what the reads of its page share (story tapestry-explorer-read #5; ADR
 * tapestry-explorer-read/0005 Decision 1): graph list-validation-nodes, graph check-node and graph list-node-concepts,
 * and graph list-node-fields (story tapestry-explorer-read #6; ADR tapestry-explorer-read/0006 Decisions 1 to 3).
 *
 *   UNKNOWN_NODE        the refusal of a `node` that names no node of the graph, a change entry aside (404), in
 *                       graph list-elements' words
 *   wordOf(read, key, { keys, schemas, json })  the node keyed `key`, its concepts and their JSON Schema nodes →
 *                       { node, concepts, schemaNodes }, or the refusal unknown-node:
 *                         node         the node's facts (R.nodeColumns), `builtAt`, its tapestryJsonUpdatedAt as stored,
 *                                      `header`, whether it is labelled ConceptHeader or ListHeader, and `labels`
 *                         concepts     each concept W1 reaches, { tapestryKey, name, key, sets }, by name (nameOrder):
 *                                      name its header's tapestryValue, else its name; key its header's oKey with
 *                                      `keys` (_concepts.js's headersByKey), else null; sets the sets of its class thread
 *                                      that hold the node directly, its own superset first, then by name (_walk.js's
 *                                      setsByElement)
 *                         schemaNodes  with `schemas`, one for each keyed node labelled JSONSchema that points to one of
 *                                      those headers through the JSON schema's wiring type, { tapestryKey, name,
 *                                      concept }, concept the header's tapestryKey; with `json`, each also carries
 *                                      `json`, its json tag's value (null with none). Unordered: each read orders them
 *   schemaNodesOf(read, headerKeys)  each keyed node labelled JSONSchema that points to one of the headers keyed in
 *                       `headerKeys` through the JSON schema's wiring type, with its json tag → [{ tapestryKey, name,
 *                       concept, json }], concept the header's tapestryKey, json the tag's value (null with none), each
 *                       pair of node and header once, unordered. wordOf reads its schemaNodes through it, and graph
 *                       check-elements the JSON Schema nodes of the concepts it checks against (ADR
 *                       tapestry-explorer-read/0007 Decision 1)
 *   nameOrder(a, b)     _conceptParts.js's: names from A to Z without case, then as written, then by tapestryKey; a
 *                       node with no name last
 *   schemaOrder(a, b)   items that carry { schema, concept }, as a check or a schema row does: by concept name (nameOrder
 *                       without the key), then schema name and tapestryKey (nameOrder), then the concept's tapestryKey
 *   fieldsNamed(schema, key)  the fields a JSON Schema names in the section `key`: the keys of
 *                       schema.properties[key].properties in the JSON Schema's order, when each of the three is an
 *                       object, else []; null for a null key. It follows no $ref and no allOf, as describe-concept's
 *                       "declared" doesn't (ADR 0006 Decision 2)
 *   placeOf(read, key, { node, concepts, graph })  where the node keyed `key` sits, for the trail's rule (f) (story
 *                       tapestry-explorer-connections #1; ADR tapestry-explorer-connections/0001 Decision 3) →
 *                       { as, concept: { tapestryKey, name } }, or null. `node` is wordOf's, `concepts` the read's
 *                       concepts in B11's order, `graph` a function that gives _conceptParts.js's placementGraph, called
 *                       only when a row gives a concept. The first row that gives a concept holds:
 *                         1. the node is a header: conceptHeader, the node itself
 *                         2. it points to a header through a wiring type (_conceptParts.js's wiringRoles): that role
 *                         3. it is labelled Superset or Set: superset or set, the concepts _elements.js's
 *                            conceptsReaching gives
 *                         4. it is labelled Property: property, the concepts _properties.js's conceptsOfProperty gives,
 *                            starting from the TapestryNode index (seek; Amendment 1)
 *                         5. W1 reaches it: element, the first of `concepts`
 *                       Of several concepts, the first in B11's order (conceptOrder over the graph); of several roles
 *                       of that concept, the first in wiringRoles' order. The name is the header's, from the graph
 *   storedJsonOf(key)   _schemas.js's tapestryJsonOf of the node, save that an entry the store can't decode reads as
 *                       one whose data isn't an object, { problem }, so its word alone reads unreadable; a store that
 *                       can't open, or whose raw read of the entry fails too (an LMDB fault), still fails the read
 *                       (ADR 0005 Decision 3, Amendment 1)
 *
 * W1, the walk, is one statement from the node up, as graph search's and graph list-elements' walks go: the node, no
 * change entry; each node that holds it directly through the class thread's termination; up the class thread's
 * propagation, to any depth, to a superset; and the header that points to that superset through the initiation. Each
 * row is a concept and a set that holds the node directly on its thread, taken once, with whether that set is the
 * concept's own superset. A concept is one W1 reaches, so a concept always has at least one set. A header with no key,
 * or the key {}, is no concept here. The point of view decides nothing: concepts, sets and schema nodes are structure.
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');
const L = require('../../../lib/primaryPropertyLink');
const { refusal } = require('../../refusal');
const { types, setsByElement } = require('./_walk');
const { rel, headersByKey, holdsNoWords } = require('./_concepts');
const { nameOrder, conceptOrder, wiringRoles } = require('./_conceptParts');
const { tapestryJsonOf } = require('./_schemas');

const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A node that names no node of the graph (a change entry is not one)' });

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** The node keyed $key, no change entry: its facts, its build date as stored, and whether it is a header. */
const nodeStatement = () => `MATCH (n:TapestryNode {tapestryKey: $key})
     WHERE NOT n:GraphChange
     RETURN ${R.nodeColumns('n')}, n.tapestryJsonUpdatedAt AS builtAt, (n:ConceptHeader OR n:ListHeader) AS header,
            labels(n) AS labels`;

/** W1: each concept that reaches the node keyed $key, with each set that holds it directly on that concept's thread. */
const walkStatement = (T) => `MATCH (e:TapestryNode {tapestryKey: $key})
     WHERE NOT e:GraphChange
     MATCH (e)<-[:${T.TERM}]-(s)<-[:${T.PROP}*0..]-(:Superset)<-[:${T.INIT}]-(h)
     WHERE h:ConceptHeader OR h:ListHeader
     WITH DISTINCT h, s
     RETURN h.tapestryKey AS concept, coalesce(h.tapestryValue, h.name) AS conceptName, h.uuid AS conceptUuid,
            elementId(s) AS id, s.tapestryKey AS tapestryKey, coalesce(s.tapestryValue, s.name) AS name,
            EXISTS { MATCH (h)-[:${T.INIT}]->(s) } AS listed`;

/** Each keyed node labelled JSONSchema that points to a header keyed in $keys through `type`, with its json tag's value. */
const schemasStatement = (type) => `MATCH (h:TapestryNode)
     WHERE h.tapestryKey IN $keys AND (h:ConceptHeader OR h:ListHeader)
     MATCH (h)<-[:${type}]-(js:JSONSchema)
     WHERE js.tapestryKey IS NOT NULL AND js.tapestryKey <> '{}'
     OPTIONAL MATCH (js)-[:HAS_TAG]->(jt:NostrEventTag {type: 'json'})
     RETURN h.tapestryKey AS concept, js.tapestryKey AS tapestryKey, coalesce(js.tapestryValue, js.name) AS name, jt.value AS json`;

/** The JSON Schema nodes of the headers keyed in `headerKeys`, each with its json tag (see above). */
async function schemaNodesOf(read, headerKeys) {
  if (!headerKeys.length) return [];
  const out = [];
  const seen = new Map();
  for (const r of await read(schemasStatement(rel().SCHEMA), { keys: headerKeys })) {
    if (!keyed(r.tapestryKey)) continue;
    const id = JSON.stringify([r.concept, r.tapestryKey]);
    if (!seen.has(id)) {
      seen.set(id, { tapestryKey: r.tapestryKey, name: text(r.name), concept: r.concept, json: null });
      out.push(seen.get(id));
    }
    const s = seen.get(id);
    if (s.json === null && r.json !== null && r.json !== undefined) s.json = r.json;
  }
  return out;
}

/** The node keyed `key`, its concepts and, when asked, their keys and JSON Schema nodes (see above). */
async function wordOf(read, key, { keys = false, schemas = false, json = false } = {}) {
  const found = await read(nodeStatement(), { key });
  if (!found.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names.`, { input: 'node' });
  const node = found[0];

  const rows = (await read(walkStatement(types()), { key })).filter((r) => keyed(r.concept));
  const names = new Map();
  const uuids = new Map();
  for (const r of rows) {
    if (!names.has(r.concept)) names.set(r.concept, text(r.conceptName));
    if (!uuids.has(r.concept) && text(r.conceptUuid)) uuids.set(r.concept, text(r.conceptUuid));
  }
  const sets = setsByElement(rows.map((r) => ({ element: r.concept, id: r.id, tapestryKey: r.tapestryKey, name: r.name, listed: r.listed })));
  const conceptKeys = [...names.keys()];

  const oKeys = new Map();
  if (keys && conceptKeys.length) {
    for (const h of await headersByKey(read, conceptKeys)) if (text(h.oKey)) oKeys.set(h.key, h.oKey);
  }
  const concepts = conceptKeys
    .map((k) => ({ tapestryKey: k, name: names.get(k), uuid: uuids.get(k) || null, key: oKeys.get(k) || null, sets: sets.get(k) || [] }))
    // atom and tapestry value last (ADR node-reduction-verdict/0002 Decision 6).
    .sort((a, b) => (holdsNoWords(a.uuid) - holdsNoWords(b.uuid)) || nameOrder(a, b));

  const schemaNodes = schemas && conceptKeys.length
    ? (await schemaNodesOf(read, conceptKeys)).map((s) => (json ? s : { tapestryKey: s.tapestryKey, name: s.name, concept: s.concept }))
    : [];
  return { node, concepts, schemaNodes };
}

/** Each header the node keyed $key points to through a wiring type, with that type: partOfPart's statement in graph describe-node. */
const wiredStatement = (types) => `MATCH ${L.coreUp(types, { c: 'n:TapestryNode {tapestryKey: $key}' })}
     WHERE (h:ConceptHeader OR h:ListHeader) AND ${L.isCore()}
     RETURN DISTINCT type(r) AS type, h.tapestryKey AS concept`;

/** Where the node keyed `key` sits (see above). */
async function placeOf(read, key, { node, concepts, graph }) {
  const labels = Array.isArray(node && node.labels) ? node.labels : [];
  if (node && node.header) return { as: 'conceptHeader', concept: { tapestryKey: key, name: text(node.name) } };
  let placement = null;
  const ofGraph = async () => placement || (placement = await graph());
  const first = async (as, keys) => {
    const g = await ofGraph();
    const k = keys.length > 1 ? conceptOrder(keys, g)[0] : keys[0];
    const h = g.headers.find((x) => x.tapestryKey === k);
    return { as, concept: { tapestryKey: k, name: h ? text(h.name) : null } };
  };

  const byType = wiringRoles(rel());
  const order = Object.values(byType);
  const wired = (await read(wiredStatement(Object.keys(byType)), { key })).filter((r) => keyed(r.concept) && byType[r.type]);
  if (wired.length) {
    const p = await first(null, [...new Set(wired.map((r) => r.concept))]);
    const roles = wired.filter((r) => r.concept === p.concept.tapestryKey).map((r) => byType[r.type]);
    return { ...p, as: order.find((role) => roles.includes(role)) };
  }
  const kind = labels.includes('Superset') ? 'superset' : labels.includes('Set') ? 'set' : null;
  if (kind) {
    const { conceptsReaching } = require('./_elements');
    // A header with no key, or the key {}, is no concept here, as in row 2 (Amendment 2, item 6).
    const keys = [...new Set((await conceptsReaching(read, key)).map((c) => c.concept).filter(keyed))];
    if (keys.length) return first(kind, keys);
  }
  if (labels.includes('Property')) {
    const { conceptsOfProperty } = require('./_properties');
    // wordOf found the node as a TapestryNode, so the walk starts from that label's index (Amendment 1).
    const keys = (await conceptsOfProperty(read, key, { seek: true })).filter(keyed);
    if (keys.length) return first('property', keys);
  }
  if (concepts.length) return { as: 'element', concept: { tapestryKey: concepts[0].tapestryKey, name: concepts[0].name } };
  return null;
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Checks by concept name, then schema name, then schema tapestryKey, then concept tapestryKey. */
const schemaOrder = (a, b) => nameOrder({ name: a.concept.name, tapestryKey: '' }, { name: b.concept.name, tapestryKey: '' })
  || nameOrder(a.schema, b.schema) || byCode(a.concept.tapestryKey, b.concept.tapestryKey);

/** The fields a JSON Schema names in the section `key` (see above). */
function fieldsNamed(schema, key) {
  if (key === null || key === undefined) return null;
  const section = isObject(schema) && isObject(schema.properties) ? schema.properties[key] : null;
  return isObject(section) && isObject(section.properties) ? Object.keys(section.properties) : [];
}

/**
 * The node's Tapestry JSON (see above). The store opens first, outside the catch. When the entry's read throws, its raw
 * bytes are read again with lmdb's getBinary: a fault of the store itself throws there too and fails the read; bytes
 * that read mean only their decoding failed.
 */
function storedJsonOf(key) {
  const db = require('../../../lib/tapestry-store').getDb();
  try {
    return tapestryJsonOf(key);
  } catch (err) {
    db.getBinary(key);
    return { problem: `its tapestryJson can't be decoded: ${err && err.message}` };
  }
}

function isRelationshipRecord(concepts) {
  if (!Array.isArray(concepts) || !concepts.length) return false;
  const relUuid = require('./_concepts').firmwareUuid('relationship');
  if (relUuid) return concepts.some((c) => c && (c.uuid === relUuid || c.tapestryKey === relUuid));
  return concepts.some((c) => c && (c.key === 'relationship' || c.name === 'relationship'));
}

function isTapestry(concepts) {
  if (!Array.isArray(concepts) || !concepts.length) return false;
  const tapUuid = require('./_concepts').firmwareUuid('tapestry');
  if (tapUuid) return concepts.some((c) => c && (c.uuid === tapUuid || c.tapestryKey === tapUuid));
  return concepts.some((c) => c && (c.key === 'tapestry' || c.name === 'tapestry'));
}

/** With the Tapestry JSON held, its members named word, conceptHeader or one of the concepts' keys, as stored; else {}. */
function sectionsOf(stored, concepts) {
  if (!stored || !stored.json) return {};
  const names = new Set(['word', 'conceptHeader', ...concepts.map((c) => c.key).filter((k) => k !== null)]);
  return Object.fromEntries(Object.keys(stored.json).filter((k) => names.has(k)).map((k) => [k, stored.json[k]]));
}

module.exports = { UNKNOWN_NODE, wordOf, schemaNodesOf, placeOf, nameOrder, schemaOrder, fieldsNamed, storedJsonOf, isRelationshipRecord, isTapestry, sectionsOf };
