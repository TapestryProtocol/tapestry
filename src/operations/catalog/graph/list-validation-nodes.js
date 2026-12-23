'use strict';
/**
 * graph list-validation-nodes: a node's concepts in B11's order, most specific first, and each JSON Schema node from
 * which a validation thread runs to it (catalog §1; story tapestry-explorer-read #5; ADR tapestry-explorer-read/0005
 * Decision 2). The Explorer's word page reads it. A read: it opens no write transaction and writes nothing.
 *
 * Its concepts come from _word.js's walk up from the node, and their order from _conceptParts.js's conceptOrder over
 * placementGraph, read once a call. A JSON Schema node is a row for each concept it points to through the JSON schema's
 * wiring type, so a concept with two gives two rows. No paging: a node reached by many concepts answers them all. The
 * point of view decides nothing, and the answer says which it read from.
 *
 * `place`, where the node sits, is _word.js's placeOf (story tapestry-explorer-connections #1; ADR
 * tapestry-explorer-connections/0001 Decision 3): the Explorer's trail builds rule (f)'s steps from it. The placement
 * graph is read once a call, and only when a concept needs ordering or naming.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { placementGraph, conceptOrder } = require('./_conceptParts');
// The walk up from a node, its refusal of a node no node has, and the order by name (ADR 0005 Decision 1).
const { holdsNoWords } = require('./_concepts');
const { wordOf, placeOf, nameOrder, isRelationshipRecord, isTapestry, UNKNOWN_NODE } = require('./_word');

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};

module.exports = {
  group: 'graph',
  name: 'list-validation-nodes',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A node's concepts, most specific first, each JSON Schema node that is expected to validate it, and where it sits",
  description: [
    "The concepts of a node (`node`, its tapestryKey): each concept header whose class thread reaches it, through its superset and the sets below it. They come in B11's order: the concepts under which no other of them sits go by name, each followed by the others above it, the one with the most of them above it first, then by name, each concept once; a concept only a loop places comes last, the same way.",
    "`validationNodes` lists each keyed node labelled JSONSchema that points to one of those concepts' headers through IS_THE_JSON_SCHEMA_FOR, as { tapestryKey, name, concept }, `concept` the header's tapestryKey: by its concept's place in `concepts`, then by name from A to Z without case, then as written, a node with no name last, then by tapestryKey. A concept with two JSON Schema nodes gives two rows; a concept with none gives none.",
    "`place` says where the node sits, as { as, concept: { tapestryKey, name } }, or null. The first of these that gives a concept holds: the node is a concept header (`as` conceptHeader, the concept itself); it points to a header through a wiring type (`as` jsonSchema, primaryProperty, properties, propertyTreeGraph, coreNodesGraph or conceptGraph, that header); it is labelled Superset or Set (`as` superset or set, a concept whose class thread reaches it); it is labelled Property (`as` property, a concept whose tree holds it); a concept reaches it as an element (`as` element, the first of `concepts`). Of several concepts, the first in B11's order; of several wiring types to that concept, the first in the order above. A node in none of these, a tag node or a set no concept reaches, has null. The Explorer's trail reads it (ADR tapestry-explorer-connections/0001 Decision 3).",
    "`node` is the node asked, as the Conventions answer one. A node no concept reaches answers no concept and no row. Read from a point of view, the owner's by default or `pov=everyone`: concepts and their JSON Schema nodes are structure, so the point of view decides nothing, and the answer says which it read from. No paging. Changes nothing.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A node's tapestryKey: list its concepts and their JSON Schema nodes" },
    pov: R.POV_INPUT,
  },
  result: {
    description: "The node, the point of view, its concepts in B11's order, each JSON Schema node of those concepts, and where it sits",
    schema: {
      type: 'object',
      required: ['node', 'pov', 'isWord', 'concepts', 'validationNodes', 'place', 'relationshipRecord', 'tapestry'],
      properties: {
        node: R.NODE,
        pov: R.POV,
        isWord: { type: 'boolean', description: 'Whether the node is a word: some concept other than atom and tapestry value reaches it' },
        concepts: {
          type: 'array',
          description: "Each concept whose class thread reaches the node, in B11's order, most specific first",
          items: { type: 'object', required: ['tapestryKey', 'name'], properties: { ...REF } },
        },
        validationNodes: {
          type: 'array',
          description: "Each JSON Schema node of those concepts: by its concept's place in concepts, then by name, then by tapestryKey",
          items: {
            type: 'object',
            required: ['tapestryKey', 'name', 'concept'],
            properties: { ...REF, concept: { type: 'string', description: "The tapestryKey of the concept header it points to" } },
          },
        },
        relationshipRecord: {
          type: 'boolean',
          description: 'True when the node is an element of the relationship concept',
        },
        tapestry: {
          type: 'boolean',
          description: 'True when the node is an element of the tapestry concept',
        },
        place: {
          type: 'object',
          nullable: true,
          description: 'Where the node sits: its role and the concept it sits in, or null for a node that sits in none',
          required: ['as', 'concept'],
          properties: {
            as: { type: 'string', enum: ['conceptHeader', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'coreNodesGraph', 'conceptGraph', 'superset', 'set', 'property', 'element'], description: 'Its role: a concept header, a core node by its wiring type, a superset, a set, a property, or an element' },
            concept: { type: 'object', required: ['tapestryKey', 'name'], properties: { ...REF } },
          },
        },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const word = await wordOf(read, inputs.node, { schemas: true });
    const byKey = new Map(word.concepts.map((c) => [c.tapestryKey, c]));
    let placement = null;
    const graph0 = async () => placement || (placement = await placementGraph(read));
    const order = byKey.size ? conceptOrder([...byKey.keys()], await graph0()) : [];
    const at = new Map(order.map((k, i) => [k, i]));
    const concepts = order.map((k) => ({ tapestryKey: k, name: byKey.get(k).name }));
    const place = await placeOf(read, inputs.node, { node: word.node, concepts, graph: () => graph0() });
    return {
      node: R.nodeOf(word.node, pov.own),
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      isWord: word.concepts.some((c) => !holdsNoWords(c.uuid)),
      concepts,
      validationNodes: word.schemaNodes
        .map((s) => ({ tapestryKey: s.tapestryKey, name: s.name, concept: s.concept }))
        .sort((a, b) => at.get(a.concept) - at.get(b.concept) || nameOrder(a, b)),
      place,
      relationshipRecord: isRelationshipRecord(word.concepts),
      tapestry: isTapestry(word.concepts),
    };
  },
};
