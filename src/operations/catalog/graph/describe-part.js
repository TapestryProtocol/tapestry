'use strict';
/**
 * graph describe-part: role-specific details for one part of a concept (superset, set, primary property, property,
 * JSON Schema node, concept graph, core nodes graph, property tree graph) when opened as a word.
 * Story tapestry-explorer-connections #6; ADR tapestry-explorer-connections/0007 Decision 1.
 *
 * Read-only: opens no write transaction and writes nothing.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { types, countElements, asCount } = require('./_walk');
const K = require('./_concepts');
const L = require('../../../lib/primaryPropertyLink');
const { placementGraph, conceptOrder, propertiesWalk } = require('./_conceptParts');
const { viewType, typeOfRec } = require('./_properties');
const { schemaOf, readSchema } = require('./_schemas');
const { wordOf, placeOf, nameOrder, UNKNOWN_NODE } = require('./_word');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const SET_ROLES = new Set(['superset', 'set']);
const PROP_ROLES = new Set(['primaryProperty', 'property']);
const GRAPH_ROLES = new Set(['conceptGraph', 'coreNodesGraph', 'propertyTreeGraph']);

function blocksOf(json) {
  const prop = isObject(json) && isObject(json.property) ? json.property : null;
  return { prop, piece: prop && isObject(prop.schema) ? prop.schema : null };
}

function parentRequires(json, field) {
  const { prop, piece } = blocksOf(json);
  if (piece && Array.isArray(piece.required) && propRequired(piece, field)) return true;
  return !!(prop && Array.isArray(prop.required) && prop.required.includes(field));
}

function propRequired(obj, field) {
  return Array.isArray(obj.required) && obj.required.includes(field);
}

function refOrder(a, b) {
  return nameOrder({ name: a.name, tapestryKey: a.tapestryKey || '' }, { name: b.name, tapestryKey: b.tapestryKey || '' });
}

function listOrderedRefs(rows) {
  const byKey = new Map();
  for (const r of rows) {
    if (!keyed(r.tapestryKey) || byKey.has(r.tapestryKey)) continue;
    byKey.set(r.tapestryKey, { tapestryKey: r.tapestryKey, name: text(r.name) });
  }
  return [...byKey.values()].sort(refOrder);
}

async function setDetails(read, key, pov) {
  const T = types();
  const upRows = await read(
    `MATCH (p:TapestryNode)-[:${T.PROP}]->(:TapestryNode {tapestryKey: $key})
     WHERE p.tapestryKey IS NOT NULL AND p.tapestryKey <> '{}'
     RETURN DISTINCT p.tapestryKey AS tapestryKey, coalesce(p.tapestryValue, p.name) AS name`,
    { key },
  );
  const downRows = await read(
    `MATCH (:TapestryNode {tapestryKey: $key})-[:${T.PROP}]->(c:TapestryNode)
     WHERE c.tapestryKey IS NOT NULL AND c.tapestryKey <> '{}'
     RETURN DISTINCT c.tapestryKey AS tapestryKey, coalesce(c.tapestryValue, c.name) AS name`,
    { key },
  );
  const trust = R.trustParams(pov);
  const totalRes = await countElements(read, T, { fromConcept: false, direct: false }, { key, ...trust });
  const directRes = await countElements(read, T, { fromConcept: false, direct: true }, { key, ...trust });
  return {
    parents: listOrderedRefs(upRows),
    children: listOrderedRefs(downRows),
    indirectCount: Math.max(0, totalRes.kept - directRes.kept),
  };
}

async function conceptOrderedElements(read, T, headerKey, pov) {
  const rows = await read(
    `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->()-[:${T.TERM}]->(e:TapestryNode)
     WITH DISTINCT e
     WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
     ${R.trust('e')}
     WHERE ${pov.everyone ? 'true' : 'counts'}
     RETURN e.tapestryKey AS tapestryKey, coalesce(e.tapestryValue, e.name) AS name`,
    { key: headerKey, ...R.trustParams(pov) },
  );
  return listOrderedRefs(rows);
}

async function propertyDetails(read, key, conceptKey, isPrimary, pov) {
  const rels = K.rel();
  const T = types();
  const ownTags = await read(
    `MATCH (p:TapestryNode {tapestryKey: $key})
     OPTIONAL MATCH (p)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type IN ['json', 'type', 'description']
     RETURN p.name AS fieldName, p.uuid AS uuid, t.type AS tagType, t.value AS tagValue`,
    { key },
  );
  const row0 = ownTags[0] || {};
  const tags = ownTags.filter((r) => text(r.tagType)).map((r) => ({ type: r.tagType, value: r.tagValue }));
  const jsonTag = tags.find((t) => t.type === 'json');
  const json = jsonTag ? K.readJson(jsonTag.value) : null;
  const { prop, piece } = blocksOf(json);

  const parentRows = await read(
    // A primary property's JSON Schema node is above it by either type (ADR graph-operations-first-slice/0139).
    `MATCH ${L.toSchema('p:TapestryNode {tapestryKey: $key}', 'up:TapestryNode', 1, rels)}
     WHERE up:JSONSchema OR EXISTS { MATCH (p)-[:${rels.MEMBER}]->(up) }
     OPTIONAL MATCH (up)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN DISTINCT up.tapestryKey AS tapestryKey, coalesce(up.tapestryValue, up.name) AS name, t.value AS json`,
    { key },
  );
  const parents = [];
  const seenP = new Set();
  const parentJsons = [];
  for (const r of parentRows) {
    if (keyed(r.tapestryKey) && !seenP.has(r.tapestryKey)) {
      seenP.add(r.tapestryKey);
      parents.push({ tapestryKey: r.tapestryKey, name: text(r.name) });
    }
    if (r.json) parentJsons.push(K.readJson(r.json));
  }
  parents.sort(refOrder);

  const fieldName = text(row0.fieldName) || (prop && text(prop.key)) || null;
  let required = false;
  if (isPrimary && conceptKey) {
    const [header] = await K.headersByKey(read, [conceptKey]);
    const oKey = header ? header.oKey : null;
    const schema = await schemaOf(read, conceptKey);
    required = schema.schema ? propRequired(schema.schema, oKey) : null;
  } else if (fieldName) {
    required = parentJsons.some((upJson) => parentRequires(upJson, fieldName)) || (!!prop && prop.required === true);
  } else {
    required = !!(prop && prop.required === true);
  }
  const descTag = tags.find((t) => t.type === 'description');
  const title = (piece && text(piece.title)) || (prop && text(prop.title)) || null;
  const description = (piece && text(piece.description)) || (prop && text(prop.description)) || (descTag && text(descTag.value)) || null;
  const type = viewType({ type: typeOfRec({ piece, json, tags }) });

  const enumRows = await read(
    `MATCH (s:TapestryNode)-[e:${rels.ENUM}]->(:TapestryNode {tapestryKey: $key})
     OPTIONAL MATCH (s)<-[:${T.INIT}]-(h)
     WHERE h:ConceptHeader OR h:ListHeader
     RETURN DISTINCT s.tapestryKey AS startKey, coalesce(s.tapestryValue, s.name) AS startName, s:Superset AS isSuperset,
            h.tapestryKey AS conceptKey, coalesce(h.tapestryValue, h.name) AS conceptName`,
    { key },
  );
  const enumerates = [];
  const seenE = new Set();
  for (const r of enumRows) {
    if (!keyed(r.startKey)) continue;
    const id = `${r.startKey}\0${r.conceptKey || ''}`;
    if (seenE.has(id)) continue;
    seenE.add(id);
    let totalElements = 0;
    let elements = [];
    if (keyed(r.conceptKey)) {
      const allEl = await conceptOrderedElements(read, T, r.conceptKey, pov);
      totalElements = allEl.length;
      elements = allEl.slice(0, 12);
    }
    enumerates.push({
      relationship: { type: rels.ENUM, from: r.startKey, to: key },
      start: { tapestryKey: r.startKey, name: text(r.startName), isSuperset: r.isSuperset === true },
      concept: keyed(r.conceptKey) ? { tapestryKey: r.conceptKey, name: text(r.conceptName) } : null,
      totalElements,
      elements,
    });
  }
  enumerates.sort((a, b) => {
    const ac = a.concept ? a.concept.name || '' : '\uffff';
    const bc = b.concept ? b.concept.name || '' : '\uffff';
    return byCode(ac.toLowerCase(), bc.toLowerCase()) || byCode(a.start.tapestryKey, b.start.tapestryKey);
  });

  return { fieldName, type, required, title, description, parents, enumerates };
}

function collectEnums(def, out = []) {
  if (!isObject(def)) return out;
  if (Array.isArray(def.enum)) {
    for (const v of def.enum) if (v !== null && v !== undefined) out.push(String(v));
  }
  if (isObject(def.items)) collectEnums(def.items, out);
  if (isObject(def.properties)) for (const child of Object.values(def.properties)) collectEnums(child, out);
  return out;
}

async function schemaDetails(read, key, conceptKey, pov) {
  const rels = K.rel();
  const T = types();
  const tagRows = await read(
    `MATCH (:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN t.value AS value ORDER BY t.tapestryKey ASC LIMIT 1`,
    { key },
  );
  const parsed = tagRows.length && text(tagRows[0].value) ? readSchema(tagRows[0].value, key).schema : null;
  let oKey = null;
  if (conceptKey) {
    const [header] = await K.headersByKey(read, [conceptKey]);
    oKey = header ? header.oKey : null;
  }
  if (!oKey && isObject(parsed) && isObject(parsed.properties)) {
    const keys = Object.keys(parsed.properties);
    if (keys.length === 1) oKey = keys[0];
  }
  const section = isObject(parsed) && isObject(parsed.properties) && oKey && isObject(parsed.properties[oKey])
    ? parsed.properties[oKey]
    : null;

  const walkRows = conceptKey
    ? await read(`${propertiesWalk(rels, 'p')}
         WITH DISTINCT p
         WHERE p:Property AND p.tapestryKey IS NOT NULL AND p.tapestryKey <> '{}'
         RETURN p.tapestryKey AS tapestryKey, coalesce(p.tapestryValue, p.name) AS name, p.name AS field`, { key: conceptKey })
    : [];
  const propByName = new Map();
  for (const r of walkRows) {
    const fn = text(r.field);
    if (fn && keyed(r.tapestryKey) && !propByName.has(fn)) {
      propByName.set(fn, { tapestryKey: r.tapestryKey, name: text(r.name) || fn });
    }
  }

  const fields = [];
  const reqNames = [];
  const optNames = [];
  if (section && isObject(section.properties)) {
    const reqSet = new Set(Array.isArray(section.required) ? section.required : []);
    for (const [fname, fdef] of Object.entries(section.properties)) {
      const isReq = reqSet.has(fname) || (isObject(fdef) && fdef.required === true);
      if (isReq) reqNames.push(fname);
      else optNames.push(fname);
      const rawType = isObject(fdef) ? fdef.type : null;
      const type = viewType({ type: Array.isArray(rawType) ? rawType.find((t) => t !== 'null') || null : text(rawType) });
      fields.push({ name: fname, type, required: isReq, property: propByName.get(fname) || null });
    }
  }

  const elementsRes = conceptKey
    ? await countElements(read, T, { fromConcept: true, direct: false }, { key: conceptKey, ...R.trustParams(pov) })
    : { kept: 0 };

  const fixedValues = section ? [...new Set(collectEnums(section))] : [];
  const enumRows = await read(
    `MATCH (sup:Superset)-[:${rels.ENUM}]->(:TapestryNode {tapestryKey: $key})
     MATCH (sup)<-[:${T.INIT}]-(h)
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
     RETURN DISTINCT h.tapestryKey AS tapestryKey, coalesce(h.tapestryValue, h.name) AS name`,
    { key },
  );
  const enumerations = [];
  for (const src of listOrderedRefs(enumRows)) {
    const els = await conceptOrderedElements(read, T, src.tapestryKey, pov);
    enumerations.push({ sourceConcept: src, fixedValues, elementsCount: els.length, elements: els });
  }

  return {
    conceptKey: oKey,
    elementsCount: elementsRes.kept,
    summary: section && oKey ? { conceptKey: oKey, required: reqNames, optional: optNames } : null,
    fields,
    enumerations,
  };
}

async function graphDetails(read, key) {
  const rows = await read(
    `MATCH (:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN t.value AS value ORDER BY t.tapestryKey ASC LIMIT 1`,
    { key },
  );
  const parsed = rows.length && text(rows[0].value) ? K.readJson(rows[0].value) : null;
  const g = isObject(parsed) && isObject(parsed.graph) ? parsed.graph : null;
  return {
    nodes: g && Array.isArray(g.nodes) ? g.nodes.length : 0,
    relationships: g && Array.isArray(g.relationships) ? g.relationships.length : 0,
  };
}

module.exports = {
  group: 'graph',
  name: 'describe-part',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Role-specific details for one concept part (set, superset, property, JSON Schema node, or graph node)',
  description: [
    'Reads role-specific structure for one concept part named by `node` (its tapestryKey): sets/supersets (`set` with `parents`, `children`, `indirectCount`), properties (`property` with `fieldName`, `type`, `required`, `title`, `description`, `parents`, `enumerates`), JSON Schema nodes (`schema` with `conceptKey`, `elementsCount`, `summary`, `fields`, `enumerations`), and graph nodes (`graph` with node and relationship counts). Read-only.',
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "The part node's tapestryKey" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The node, its pov summary, its role and parent concept, and role-specific part details',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'role', 'concept'],
      properties: {
        node: R.NODE,
        pov: R.POV,
        role: { type: 'string', nullable: true, description: 'The part role from placeOf, or null when unplaced' },
        concept: {
          type: 'object',
          nullable: true,
          required: ['tapestryKey', 'name'],
          properties: {
            tapestryKey: { type: 'string' },
            name: { type: 'string', nullable: true },
          },
        },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const word = await wordOf(read, key, { schemas: false });
    const byKey = new Map(word.concepts.map((c) => [c.tapestryKey, c]));
    let placement = null;
    const graph0 = async () => placement || (placement = await placementGraph(read));
    const order = byKey.size ? conceptOrder([...byKey.keys()], await graph0()) : [];
    const concepts = order.map((k) => ({ tapestryKey: k, name: byKey.get(k).name }));
    const place = await placeOf(read, key, { node: word.node, concepts, graph: graph0 });

    const role = place ? place.as : null;
    const concept = place ? place.concept : null;
    const out = {
      node: R.nodeOf(word.node, pov.own),
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      role,
      concept,
    };

    if (SET_ROLES.has(role)) out.set = await setDetails(read, key, pov);
    else if (PROP_ROLES.has(role)) out.property = await propertyDetails(read, key, concept && concept.tapestryKey, role === 'primaryProperty', pov);
    else if (role === 'jsonSchema') out.schema = await schemaDetails(read, key, concept && concept.tapestryKey, pov);
    else if (GRAPH_ROLES.has(role)) out.graph = await graphDetails(read, key);

    return out;
  },
};
