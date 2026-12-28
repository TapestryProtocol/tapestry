'use strict';
/**
 * rules check-wire: the whole graph's broken ends under the firmware's rules R1 to R11, as the check wire judges them at
 * the end of every write (src/operations/checkwire/, ADR fibercode-v2/0001). The findings screen reads it.
 */

const graph = require('../../graph');
const CW = require('../../checkwire');

const END = Object.freeze({
  type: 'object',
  required: ['rule', 'says', 'tapestryKey', 'name', 'inGraph'],
  properties: {
    rule: { type: 'string', description: 'The rule, r1 to r11' },
    says: { type: 'string', nullable: true, description: 'What the rule asks, in plain words' },
    tapestryKey: { type: 'string', nullable: true, description: 'The node that breaks it; null for a link type no node declares' },
    name: { type: 'string', nullable: true, description: "The node's name, or the link type's" },
    inGraph: { type: 'boolean', description: 'Whether tapestryKey names a node of the graph' },
  },
});

module.exports = {
  group: 'rules',
  name: 'check-wire',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "The graph's broken ends under the firmware's rules R1 to R11, and whether a write that adds one is refused",
  description: "Judges the whole graph by the firmware's rules R1 to R11, with the same evaluator that judges every graph write, and lists each broken end in `brokenEnds`: the rule, what it asks, and the node that breaks it. `tight` is true when there is none. `missing` names any node the rules need that the graph lacks; then nothing could be judged and `tight` is false. `rules` gives each rule and what it asks. `mode` is the CHECK_WIRE setting: enforce refuses a write that adds a broken end, report logs it, off checks nothing. It reads only: it changes nothing and records nothing. Rules about values inside a node's JSON aren't among these; `graph list-misfits` judges those.",
  inputs: {},
  result: {
    description: 'Whether the graph is tight, and each broken end',
    schema: {
      type: 'object',
      required: ['tight', 'mode', 'nodes', 'triples', 'missing', 'brokenEnds', 'rules'],
      properties: {
        tight: { type: 'boolean', description: 'Whether every rule holds' },
        mode: { type: 'string', enum: ['off', 'report', 'enforce'], description: 'What a write that adds a broken end meets' },
        nodes: { type: 'integer', description: 'How many nodes were judged' },
        triples: { type: 'integer', description: 'How many links were judged' },
        missing: { type: 'array', items: { type: 'string' }, description: "The rules' names that no single node in the graph answers to; empty when the rules could be judged" },
        brokenEnds: { type: 'array', items: END, description: 'Each broken end, by rule, then node' },
        rules: { type: 'array', description: 'The eleven rules, in order', items: { type: 'object', required: ['rule', 'says'], properties: { rule: { type: 'string', description: 'r1 to r11' }, says: { type: 'string', description: 'What it asks' } } } },
      },
    },
  },
  refusals: [],

  async run() {
    const found = await CW.survey((cypher, params) => graph.read(cypher, params));
    return {
      tight: !found.missing.length && !found.brokenEnds.length,
      mode: CW.mode(),
      ...found,
      rules: Object.entries(CW.SAYS).map(([rule, says]) => ({ rule, says })),
    };
  },
};
