'use strict';
/**
 * The concepts a firmware v2 file brings, for the Health Audit (ADR fibercode-v2/0001, Amendment 1). A warp or a weft gives
 * a concept three of the eight core nodes: its header, its superset and its JSON schema node. It has no primary property,
 * since that is the app's own, and its fields hang from its JSON schema node. A concept made here has all eight, so one
 * without is broken, and none of this holds for it.
 *
 *   FILE_ROLES                 those three roles
 *   fileConceptsOf(read, keys) → { schemas, rows, fromFile, retired }, of the concept headers keyed `keys`: schemas, a Map from each
 *                              such JSON schema node's tapestryKey to its elementId; rows, the property nodes under them, as
 *                              _reduction.js's forestOf takes them; fromFile, a Set of the tapestryKeys of those property
 *                              nodes that a file brought; retired, a Set of those a newer version of the file retired. On
 *                              firmware v1 all four are empty, and nothing is read
 *   compared({ jsonSchema, key, tree, fromFile, retired, storedOf }) → { jsonSchema, tree }, less what no file can make match: name,
 *                              slug and description, which stand in every concept's JSON Schema and have no node in a
 *                              file, and a file's field that the file gives no schema or has retired, which the JSON Schema
 *                              doesn't name
 */

const { rel } = require('./_concepts');
const L = require('../../../lib/primaryPropertyLink');

const FILE_ROLES = Object.freeze(['conceptHeader', 'superset', 'jsonSchema']);
const SAID = Object.freeze(['name', 'slug', 'description']);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ofFile = (v) => `(${v}.weft IS NOT NULL OR ${v}.warp IS NOT NULL)`;

const statement = (R) => `MATCH (h:TapestryNode)<-[:${R.SCHEMA}]-(s:JSONSchema)
     WHERE h.tapestryKey IN $keys AND ${ofFile('s')} AND NOT EXISTS { MATCH ${L.down('h', ':Property', R)} }
     OPTIONAL MATCH (s)<-[:${R.MEMBER}*1..]-(p:Property)
     WITH DISTINCT h, s, p
     OPTIONAL MATCH (p)-[:${R.MEMBER}]->(up)
     RETURN h.tapestryKey AS concept, s.tapestryKey AS schema, elementId(s) AS schemaId, elementId(p) AS id,
            p.tapestryKey AS tapestryKey, ${ofFile('p')} AS fromFile, p.retired IS NOT NULL AS retired, elementId(up) AS up, up.tapestryKey AS upKey`;

async function fileConceptsOf(read, keys) {
  const found = { schemas: new Map(), rows: [], fromFile: new Set(), retired: new Set() };
  if (!keys.length || !require('../../../lib/installedFirmware').isV2()) return found;
  for (const r of await read(statement(rel()), { keys })) {
    found.schemas.set(r.schema, r.schemaId);
    if (!r.id) continue;
    found.rows.push({ concept: r.concept, id: r.id, tapestryKey: r.tapestryKey, property: true, primary: false, up: r.up, upKey: r.upKey });
    if (r.fromFile) found.fromFile.add(r.tapestryKey);
    if (r.fromFile && r.retired) found.retired.add(r.tapestryKey);
  }
  return found;
}

/** Whether a property node's Tapestry JSON gives its field a schema. */
const hasSchema = ({ json }) => isObject(json) && isObject(json.property) && isObject(json.property.schema);

function compared({ jsonSchema, key, tree, fromFile, retired, storedOf }) {
  const section = isObject(jsonSchema.properties) && has(jsonSchema.properties, key) ? jsonSchema.properties[key] : null;
  if (!isObject(section)) return { jsonSchema, tree };
  const named = isObject(section.properties) ? section.properties : {};
  const properties = Object.fromEntries(Object.entries(named).filter(([name]) => !SAID.includes(name) || tree.fields.has(name)));
  const counts = ([name, field]) => has(named, name) || !fromFile.has(field.tapestryKey) || (!retired.has(field.tapestryKey) && hasSchema(storedOf(field.tapestryKey)));
  return {
    jsonSchema: { ...jsonSchema, properties: { ...jsonSchema.properties, [key]: { ...section, properties } } },
    tree: { ...tree, fields: new Map([...tree.fields].filter(counts)) },
  };
}

module.exports = { FILE_ROLES, fileConceptsOf, compared };
