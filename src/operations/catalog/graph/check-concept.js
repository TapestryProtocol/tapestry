'use strict';
/**
 * graph check-concept: whether one concept is put together properly, in one answer: its eight core nodes, its orphans,
 * and its JSON Schemas against their property trees (catalog §1; story concept-health-audit #1; ADR
 * concept-health-audit/0001). A read: it opens no write transaction and writes nothing, the store included. What it
 * judges is _conceptHealth.js's.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { ROLES } = require('./_concepts');
const { conceptNode, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');
const { healthOf } = require('./_conceptHealth');

const OUTCOME = { type: 'string', enum: ['passes', 'fails', 'unchecked'], description: 'passes, fails, or unchecked when it could not be checked' };
const causeOf = (values, description) => ({ type: 'string', nullable: true, enum: [...values, null], description });
const COUNT = (description) => ({ type: 'integer', minimum: 0, description });
const NAME = { type: 'string', nullable: true, description: 'Its name; null with none' };
const TYPE = { description: 'The type: a name, a list of names, or null for none' };

const SCHEMA = {
  type: 'object',
  required: ['tapestryKey', 'name', 'tapestryJson', 'usable', 'propertyTree', 'propertyTreeMatch', 'jsonTag'],
  description: "One JSON Schema node of the concept, with the four rows graph check-reduction-readiness gives it for a word",
  properties: {
    tapestryKey: { type: 'string', description: "The JSON Schema node's tapestryKey" },
    name: NAME,
    tapestryJson: {
      type: 'object', required: ['outcome', 'cause'], description: 'The Tapestry LMDB holds its Tapestry JSON',
      properties: { outcome: OUTCOME, cause: causeOf(['missing', 'unreadable'], "missing: there is none; unreadable: it can't be read; null when it passes") },
    },
    usable: {
      type: 'object', required: ['outcome', 'cause', 'problem'], description: 'Its jsonSchema member is a usable JSON Schema',
      properties: {
        outcome: OUTCOME,
        cause: causeOf(['no-section', 'no-compile', 'blocked'], "no-section: no jsonSchema member that is an object; no-compile: it doesn't compile; blocked: tapestryJson fails; null when it passes"),
        problem: { type: 'string', nullable: true, description: "With cause no-compile, why it can't be used; else null" },
      },
    },
    propertyTree: {
      type: 'object', required: ['outcome', 'cause', 'primaryProperties'], description: "One primary property of the concept is joined to it through IS_A_PROPERTY_OF or IS_THE_PRIMARY_PROPERTY_FOR, or the concept is a firmware v2 file's or a light one, which has none",
      properties: {
        outcome: OUTCOME,
        cause: causeOf(['none', 'several'], 'none: no primary property is joined to it; several: more than one is; null when it passes'),
        primaryProperties: { type: 'array', items: { type: 'string' }, description: "The tapestryKeys of those joined to it, in order; empty where it passes for a file's concept or a light one" },
      },
    },
    propertyTreeMatch: {
      type: 'object', required: ['outcome', 'cause', 'blockedBy', 'unreadable', 'differences'],
      description: "The property tree and the JSON Schema's section for the concept hold the same fields, of the same types",
      properties: {
        outcome: OUTCOME,
        cause: causeOf(['no-section', 'differs', 'blocked', 'unreadable', 'too-large'], "no-section: the JSON Schema has no section under the concept's key; differs: from its differences; blocked: an earlier row stops it; unreadable: a property node doesn't say which field it stands for; too-large: the property tree has over 1,000 fields; null when it passes"),
        blockedBy: { type: 'string', nullable: true, enum: ['tapestryJson', 'usable', 'propertyTree', null], description: "The first of the other three rows that doesn't pass; null when it runs" },
        unreadable: COUNT("With cause unreadable, how many of its property nodes don't say which field they stand for; else 0"),
        differences: {
          type: 'array', description: 'Each field that differs, in path order; empty unless cause is differs',
          items: {
            type: 'object', required: ['path', 'only', 'schemaType', 'treeType'],
            properties: {
              path: { type: 'string', description: "The field, from the concept's key, joined with dots" },
              only: { type: 'string', nullable: true, enum: ['schema', 'tree', null], description: 'schema: only in the JSON Schema; tree: only in the property tree; null: in both, with another type' },
              schemaType: TYPE,
              treeType: TYPE,
            },
          },
        },
      },
    },
    jsonTag: { type: 'string', nullable: true, enum: ['same', 'differs', 'none', 'unreadable', null], description: "What the graph's json tag node holds beside the JSON Schema judged here: the same (keys in any order, $schema left out), another, no JSON Schema, or something that can't be read; null when the Tapestry LMDB's can't be used. It decides nothing" },
  },
};

module.exports = {
  group: 'graph',
  name: 'check-concept',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Whether a concept is put together properly: its core nodes, its orphans, and its JSON Schemas against their property trees',
  description: [
    "Check one concept (`concept`, its header's tapestryKey) in three ways. `answer`, { outcome, notPassing, total }, adds them up: it fails when any check fails, else could not be checked when any could not be, and else passes. `concept` answers { tapestryKey, name, key, byAssistant }: `key` is its concept key, and `byAssistant` says whether this instance's assistant is its author.",
    "`coreNodes` passes when each of the eight roles `graph list-core-nodes` lists has a node. It fails with cause `missing`, and `missing` lists the roles that no node with a tapestryKey holds. A role held twice is no fault. A concept that a firmware v2 file brought has three of them, its header, its superset and its JSON Schema node: only those are asked of it, and `expected` says how many. So has a light concept (graph create-concept's `light`), until its first property or schema write makes the other five.",
    "`orphans` judges each core node, set and property node of the concept, once: `judged` says how many. It passes when each is an element of some concept, through a class thread of any depth, and fails with cause `no-concept`. `count` is how many are in none, and `nodes` lists the first 200 by name, each with what it is, `as`: its role, `set` or `property`. `wordAlone` counts the nodes that are elements of the concept word and no other, which pass here though the graph rules report them; it is null when the instance has no concept word.",
    "`propertyTree` has an entry in `schemas` for each JSON Schema node of the concept, with four rows, `tapestryJson`, `usable`, `propertyTree` and `propertyTreeMatch`, each as `graph check-reduction-readiness` gives it for a word of the concept, whether or not the concept has elements. Every value comes from the Tapestry LMDB. A concept should have one JSON Schema node, so the check fails with cause `several-schemas` when it has more. Else it fails with cause `schemas` when a `propertyTree` or a `propertyTreeMatch` fails. Else it could not be checked with cause `schemas` when one of those could not be, or with cause `no-schema-node` when the concept has no JSON Schema node. `jsonTag` says whether the graph's json tag node holds the same JSON Schema, and decides nothing. A concept from a firmware v2 file has no primary property: its JSON Schema node is the top of its property tree, and name, slug and description, which a file gives no node, are not compared.",
    "Read from a point of view, the owner's by default or `pov=everyone`. The point of view decides nothing here, and the answer says which it read from. No paging. It changes nothing, and keeps no result.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A concept header's tapestryKey: check this concept" },
    pov: R.POV_INPUT,
  },
  result: {
    description: "The concept, the point of view, the answer, and the three checks behind it",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'answer', 'coreNodes', 'orphans', 'propertyTree'],
      properties: {
        concept: {
          type: 'object', required: ['tapestryKey', 'name', 'key', 'byAssistant'], description: 'The concept checked',
          properties: {
            tapestryKey: { type: 'string', description: "Its header's tapestryKey" },
            name: NAME,
            key: { type: 'string', nullable: true, description: 'Its concept key, the name of its section in a JSON Schema; null with none' },
            byAssistant: { type: 'boolean', description: "Whether this instance's assistant is its author" },
          },
        },
        pov: R.POV,
        answer: {
          type: 'object', required: ['outcome', 'notPassing', 'total'], description: 'The three checks added up',
          properties: { outcome: OUTCOME, notPassing: COUNT('How many fail or could not be checked'), total: COUNT('How many checks there are') },
        },
        coreNodes: {
          type: 'object', required: ['outcome', 'cause', 'missing'], description: "Each of its eight roles has a node, or each of the three that a firmware v2 file gives a concept, and a light one has",
          properties: {
            outcome: OUTCOME,
            cause: causeOf(['missing'], 'missing: a role has none; null when it passes'),
            missing: { type: 'array', items: { type: 'string', enum: [...ROLES] }, description: 'The roles no keyed node holds, in role order' },
            expected: COUNT("How many roles a concept from a firmware v2 file has: its header, superset and JSON Schema node; or a light one, the same three; left out for every other concept"),
          },
        },
        orphans: {
          type: 'object', required: ['outcome', 'cause', 'judged', 'count', 'nodes', 'wordAlone'], description: 'Each core node, set and property node is an element of some concept',
          properties: {
            outcome: OUTCOME,
            cause: causeOf(['no-concept'], 'no-concept: one is an element of none; null when it passes'),
            judged: COUNT('How many nodes were judged'),
            count: COUNT('How many are elements of no concept'),
            nodes: {
              type: 'array', description: "Those nodes, the first 200 by name",
              items: { type: 'object', required: [...R.NODE.required, 'as'], properties: { ...R.NODE.properties, as: { type: 'string', enum: [...ROLES, 'set', 'property'], description: 'What it is in the concept: its role, or set, or property' } } },
            },
            wordAlone: { ...COUNT('How many are elements of the concept word and no other; null when the instance has no concept word'), nullable: true },
          },
        },
        propertyTree: {
          type: 'object', required: ['outcome', 'cause', 'changeRefused', 'schemas'], description: 'Each of its JSON Schemas has a property tree that matches it',
          properties: {
            outcome: OUTCOME,
            cause: causeOf(['no-schema-node', 'several-schemas', 'schemas'], 'no-schema-node: it has no JSON Schema node; several-schemas: it has more than one, whatever their rows say; schemas: from the rows of its schemas; null when it passes'),
            changeRefused: { type: 'string', nullable: true, enum: ['no-schema', 'no-primary-property', 'unreadable-schema', 'not-wrapped', 'tangled-tree', null], description: "When fields differ in a concept this instance's assistant made, why no change to its properties would be taken, as graph update-property refuses one, firmware's lock aside; null when one would mend them, or there is nothing to mend that way" },
            schemas: { type: 'array', items: SCHEMA, description: 'One for each JSON Schema node, by name, then tapestryKey' },
          },
        },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    await conceptNode(read, inputs.concept);
    const { concept, ...checks } = await healthOf(read, inputs.concept, pov.own);
    return { concept, pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored }, ...checks };
  },
};
