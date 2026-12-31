'use strict';
/**
 * The older write routes, for a concept with no event behind it (story graph-operations-first-slice #142).
 *
 * POST /api/normalize/create-property, /api/normalize/create-element and /api/property/generate-json-schema sign an event
 * for what they make, and find a concept by its header's event. A concept made by graph create-concept has none, so they
 * said "not found", or hung a signed property under one and left its schema behind. For such a concept each now hands the
 * work to the operation that took its place, which signs nothing and keeps the schema in line. A concept with an event
 * goes on as before.
 *
 *   findEventless({ concept, parentUuid, taPubkey })  → null when the route goes on as before: no header of that name, or
 *                        one with an event. Else { header: { uuid, key, name }, parent }, `parent` the tapestryKey of the
 *                        property to go under, or null for the top level; or { error }, when the name is several headers'
 *   createProperty, createElement, generateJsonSchema(req, res, found)
 *                        the three routes' answers, in the shape each always had
 */

const { runCypher } = require('../../lib/neo4j-driver');
const link = require('../../lib/primaryPropertyLink');

const HEADER = 'h.uuid AS uuid, h.tapestryKey AS key, h.name AS name, h.pubkey AS author, \'NostrEvent\' IN labels(h) AS lettered';
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

async function findEventless({ concept, parentUuid, taPubkey }) {
  if (parentUuid) {
    const rows = await runCypher(`
      MATCH (p:Property {uuid: $parentUuid})
      MATCH ${link.toSchema('p', 'js:JSONSchema', '0..')}-[:${link.NAMES.SCHEMA}]->(h:ListHeader|ClassThreadHeader|ConceptHeader)
      RETURN DISTINCT ${HEADER}, p.tapestryKey AS parent, EXISTS { MATCH ${link.up('p', 'h')} } AS top
    `, { parentUuid });
    if (!rows.length || rows.some((r) => r.lettered || !r.key || !r.parent)) return null;
    if (rows.length > 1) return { error: `That property is in ${rows.length} concepts (${rows.map((r) => r.uuid).join(', ')}), so it doesn't say which one is meant. Nothing changed.` };
    return { header: rows[0], parent: rows[0].top ? null : rows[0].parent };
  }
  const rows = await runCypher(`
    MATCH (h:ListHeader|ClassThreadHeader|ConceptHeader) WHERE h.name = $concept
    RETURN DISTINCT ${HEADER} ORDER BY uuid
  `, { concept });
  if (!rows.length || rows.some((r) => r.lettered)) return null;
  const own = rows.filter((r) => r.author === taPubkey);
  const of = own.length ? own : rows;
  if (of.length > 1) return { error: `Concept "${concept}" is the name of ${of.length} concepts (${of.map((r) => r.uuid).join(', ')}), so it doesn't say which one is meant. Nothing changed.` };
  return of[0].key ? { header: of[0], parent: null } : null;
}

/** Run `graph <name>` as whoever is asking. → its data, or null once the refusal is answered. */
async function operate(req, res, name, inputs) {
  const { findOperation, callOperation, runAfterAnswer } = require('../../operations');
  const { callerOf, gate } = require('../../operations/http');
  const op = findOperation('graph', name);
  const caller = callerOf(req);
  const refused = gate(op.access, caller);
  if (refused) { res.status(refused.status).json(refused.body); return null; }
  const { status, body, after } = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
  await runAfterAnswer(after, op);
  if (body.success) return body.data;
  res.status(status).json(body);
  return null;
}

async function createProperty(req, res, { header, parent }) {
  const { name, type, description, required, parentUuid } = req.body;
  const data = await operate(req, res, 'add-property', {
    concept: header.key, name: name.trim(), type: type || 'string', required: required === true,
    ...(description && description.trim() ? { description: description.trim() } : {}),
    ...(parent ? { parent } : {}),
  });
  if (!data) return undefined;
  const p = data.property;
  if (data.outcome !== 'added') return res.json({ success: false, error: `Property "${p.field}" already exists on "${header.name}" (uuid: ${p.address})` });
  return res.json({
    success: true,
    message: `Property "${p.field}" added to "${header.name}", and its JSON Schema updated. Nothing was signed.`,
    property: { name: p.field, uuid: p.address, type: p.type, targetUuid: parentUuid || header.uuid, targetName: header.name },
  });
}

/** The element's fields from the JSON a caller of the older route gives: the concept's own section, less what was left blank. */
function fieldsOf(json) {
  const given = typeof json === 'string' ? JSON.parse(json) : json;
  if (!isObject(given)) return {};
  const sections = Object.entries(given).filter(([k]) => k !== 'word');
  const fields = sections.length === 1 && isObject(sections[0][1]) ? sections[0][1] : Object.fromEntries(sections);
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== '' && v !== null));
}

async function createElement(req, res, { header }) {
  const { name, json, dTag, nonce, random } = req.body;
  if (dTag || nonce || random) return res.status(400).json({ success: false, error: `Concept "${header.name}" has no event behind it, so its elements' addresses come from their names: leave out dTag, nonce and random. Nothing changed.` });
  let fields;
  try { fields = fieldsOf(json); } catch { return res.status(400).json({ success: false, error: "The element's json isn't JSON. Nothing changed." }); }
  const data = await operate(req, res, 'create-element', { concept: header.key, name: name.trim(), ...(Object.keys(fields).length ? { fields } : {}) });
  if (!data) return undefined;
  const e = data.element;
  if (data.outcome !== 'created') return res.json({ success: false, error: `Element "${e.name}" already exists in this concept (uuid: ${e.address})` });
  return res.json({
    success: true,
    message: `Element "${e.name}" created in "${header.name}". Nothing was signed.`,
    element: { name: e.name, uuid: e.address, concept: header.name },
  });
}

/**
 * The schema of such a concept is written with each of its properties, so there is nothing to generate. A property that
 * only the tree holds is one the older create-property hung there. graph align-properties, which goes by the schema, would
 * delete it, so this names it and changes nothing.
 */
async function generateJsonSchema(req, res, { header }) {
  const seen = await operate(req, res, 'describe-concept', { concept: header.key });
  if (!seen) return undefined;
  const props = seen.properties || [];
  if (!props.length) return res.json({ success: false, error: `Concept "${header.name}" has no properties in its property tree.` });
  const doc = seen.schema && seen.schema.document;
  if (seen.treeInLine === false) {
    const section = isObject(doc) && isObject(doc.properties) ? Object.values(doc.properties)[0] : null;
    const inSchema = (path) => path.reduce((s, k) => (isObject(s) && isObject(s.properties) ? s.properties[k] : undefined), section) !== undefined;
    const lost = props.filter((p) => !inSchema(p.path)).map((p) => p.path.join('.'));
    return res.json({
      success: false,
      error: lost.length
        ? `The JSON Schema of "${header.name}" lacks ${lost.join(', ')}, which its property tree has. Add ${lost.length === 1 ? 'it' : 'each'} again as a new property, and the schema will hold it. Nothing changed.`
        : `The property tree of "${header.name}" and its JSON Schema differ. The next property added or changed brings the tree in line with the schema. Nothing changed.`,
    });
  }
  return res.json({ success: true, message: `The JSON Schema of "${header.name}" already matches its ${props.length} properties.`, schema: doc, warnings: [], saved: false });
}

module.exports = { findEventless, createProperty, createElement, generateJsonSchema };
