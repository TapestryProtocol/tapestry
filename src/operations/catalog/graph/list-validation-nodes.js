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
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { placementGraph, conceptOrder } = require('./_conceptParts');
// The walk up from a node, its refusal of a node no node has, and the order by name (ADR 0005 Decision 1).
const { wordOf, nameOrder, UNKNOWN_NODE } = require('./_word');

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};

module.exports = {
  group: 'graph',
  name: 'list-validation-nodes',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A node's concepts, most specific first, and each JSON Schema node that is expected to validate it",
  description: [
    "The concepts of a node (`node`, its tapestryKey): each concept header whose class thread reaches it, through its superset and the sets below it. They come in B11's order: the concepts under which no other of them sits go by name, each followed by the others above it, the one with the most of them above it first, then by name, each concept once; a concept only a loop places comes last, the same way.",
    "`validationNodes` lists each keyed node labelled JSONSchema that points to one of those concepts' headers through IS_THE_JSON_SCHEMA_FOR, as { tapestryKey, name, concept }, `concept` the header's tapestryKey: by its concept's place in `concepts`, then by name from A to Z without case, then as written, a node with no name last, then by tapestryKey. A concept with two JSON Schema nodes gives two rows; a concept with none gives none.",
    "`node` is the node asked, as the Conventions answer one. A node no concept reaches answers no concept and no row. Read from a point of view, the owner's by default or `pov=everyone`: concepts and their JSON Schema nodes are structure, so the point of view decides nothing, and the answer says which it read from. No paging. Changes nothing.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A node's tapestryKey: list its concepts and their JSON Schema nodes" },
    pov: R.POV_INPUT,
  },
  result: {
    description: "The node, the point of view, its concepts in B11's order and each JSON Schema node of those concepts",
    schema: {
      type: 'object',
      required: ['node', 'pov', 'concepts', 'validationNodes'],
      properties: {
        node: R.NODE,
        pov: R.POV,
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
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const word = await wordOf(read, inputs.node, { schemas: true });
    const byKey = new Map(word.concepts.map((c) => [c.tapestryKey, c]));
    const order = byKey.size ? conceptOrder([...byKey.keys()], await placementGraph(read)) : [];
    const place = new Map(order.map((k, i) => [k, i]));
    return {
      node: R.nodeOf(word.node, pov.own),
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      concepts: order.map((k) => ({ tapestryKey: k, name: byKey.get(k).name })),
      validationNodes: word.schemaNodes
        .map((s) => ({ tapestryKey: s.tapestryKey, name: s.name, concept: s.concept }))
        .sort((a, b) => place.get(a.concept) - place.get(b.concept) || nameOrder(a, b)),
    };
  },
};
