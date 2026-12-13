'use strict';
/**
 * graph list-node-fields: for one node, the sections of its Tapestry JSON the Explorer's fields card can show and, for
 * each JSON Schema node of its concepts, the fields it names in its concept's section (catalog §1; story
 * tapestry-explorer-read #6; ADR tapestry-explorer-read/0006 Decisions 1 to 3; the owner's D61). The Explorer's word page
 * reads it for its fields card. A read: it opens no write transaction, and writes nothing, to the graph or to the store.
 *
 * Its node, concepts and JSON Schema nodes come from _word.js's walk up from the node, as check-node reads them, and its
 * Tapestry JSON from _word.js's storedJsonOf: held, missing or unreadable as check-node answers it. A JSON Schema is read
 * as check-node reads it (_schemas.js's readSchema, then its compile); one it can't use names no field (null).
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { readSchema, validatorOf } = require('./_schemas');
// The walk up from a node, its refusal of a node no node has, the order of the schemas, the fields a JSON Schema names,
// and the store's entry (ADR 0006 Decisions 1 to 3).
const { wordOf, schemaOrder, fieldsNamed, storedJsonOf, UNKNOWN_NODE } = require('./_word');

/** The fields a JSON Schema node names in its concept's section, or null when the concept has no key or check-node can't use the JSON Schema. */
function fieldsOf(s, concept) {
  const label = `${concept.name ? `"${concept.name}"` : concept.tapestryKey}'s JSON schema node (${s.tapestryKey})`;
  const read = readSchema(s.json, label);
  if (read.problem || validatorOf(read.schema).problem) return null;
  return fieldsNamed(read.schema, concept.key);
}

/** With the Tapestry JSON held, its members named word, conceptHeader or one of the concepts' keys, as stored; else {}. */
function sectionsOf(stored, concepts) {
  if (!stored.json) return {};
  const names = new Set(['word', 'conceptHeader', ...concepts.map((c) => c.key).filter((k) => k !== null)]);
  return Object.fromEntries(Object.keys(stored.json).filter((k) => names.has(k)).map((k) => [k, stored.json[k]]));
}

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};

const CONCEPT = {
  type: 'object',
  required: ['tapestryKey', 'name', 'key'],
  properties: { ...REF, key: { type: 'string', nullable: true, description: "Its header's key, oKeys.singular, else its singular name's; null when it has none" } },
};

module.exports = {
  group: 'graph',
  name: 'list-node-fields',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A node's sections of its Tapestry JSON (word, conceptHeader and its concepts' keys), and the fields each JSON Schema node of its concepts names",
  description: [
    "For a node (`node`, its tapestryKey): `header` says whether it is labelled ConceptHeader or ListHeader. `json` says what the Tapestry LMDB holds for it, as `graph check-node` answers it: `held`, `missing` (no entry, or one with no data) or `unreadable` (data that isn't an object, or an entry the store can't decode). `concepts` lists its concepts as `graph list-node-concepts` does, by name, each as { tapestryKey, name, key }, without their sets.",
    "`sections` holds, when the Tapestry JSON is held, each of its top-level sections named word, conceptHeader or one of the concepts' keys, as stored. A section it lacks is absent, and nothing else is there. With no Tapestry JSON, or one that can't be read, it is {}.",
    "`schemas` holds one for each JSON Schema node of its concepts, those `graph list-validation-nodes` lists, as { schema, concept, fields }, in `graph check-node`'s order: by concept name, then schema name, then the schema's tapestryKey. `fields` are the fields the JSON Schema names in its concept's section: the keys of its properties[key].properties, in its order, or none when its section names none that way. It follows no $ref and no allOf, as `graph describe-concept` doesn't. `fields` is null when the concept has no key, or when the JSON Schema can't be used (its json tag can't be read as the derive step reads it, or it doesn't compile).",
    "Read from a point of view, the owner's by default or `pov=everyone`: the point of view decides nothing here, and the answer says which it read from. No paging. Changes nothing, the store included.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A node's tapestryKey: list the sections of its Tapestry JSON and the fields its concepts' JSON Schemas name" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The node, the point of view, whether it is a header, what the store holds for it, its concepts, the sections of its Tapestry JSON and each JSON Schema node with the fields it names',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'header', 'json', 'concepts', 'sections', 'schemas'],
      properties: {
        node: { type: 'string', description: 'The tapestryKey asked' },
        pov: R.POV,
        header: { type: 'boolean', description: 'Whether the node is labelled ConceptHeader or ListHeader' },
        json: { type: 'string', enum: ['held', 'missing', 'unreadable'], description: "What the store holds for the node: held, missing (no entry, or one with no data), or unreadable (data that isn't an object, or an entry the store can't decode)" },
        concepts: { type: 'array', items: CONCEPT, description: 'Each concept whose class thread reaches the node, by name, then tapestryKey' },
        sections: { type: 'object', description: "With json held, the Tapestry JSON's top-level sections named word, conceptHeader or one of the concepts' keys, as stored; else {}" },
        schemas: {
          type: 'array',
          description: 'One for each JSON Schema node of its concepts: by concept name, then schema name, then tapestryKey',
          items: {
            type: 'object',
            required: ['schema', 'concept', 'fields'],
            properties: {
              schema: { type: 'object', required: ['tapestryKey', 'name'], properties: { ...REF }, description: 'The JSON Schema node' },
              concept: { ...CONCEPT, description: 'The concept it is the JSON Schema of' },
              fields: { type: 'array', nullable: true, items: { type: 'string' }, description: "The fields it names in the concept's section, in its order; null when the concept has no key or the JSON Schema can't be used" },
            },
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
    const word = await wordOf(read, key, { keys: true, schemas: true, json: true });
    const concepts = word.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key }));
    const byKey = new Map(concepts.map((c) => [c.tapestryKey, c]));
    const stored = storedJsonOf(key);
    return {
      node: key,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      header: word.node.header === true,
      json: stored.json ? 'held' : stored.missing ? 'missing' : 'unreadable',
      concepts,
      sections: sectionsOf(stored, concepts),
      schemas: word.schemaNodes.map((s) => {
        const concept = byKey.get(s.concept);
        return { schema: { tapestryKey: s.tapestryKey, name: s.name }, concept, fields: fieldsOf(s, concept) };
      }).sort(schemaOrder),
    };
  },
};
