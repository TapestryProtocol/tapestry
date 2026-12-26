'use strict';
/**
 * graph check-reduction-states: which of up to 100 words are reduced, can be, or can't be yet, and what is in the way
 * (story graph-node-reduction #1; ADR graph-node-reduction/0001 Decisions 1 to 3). The Explorer's Node Reduction reads it,
 * 100 words at a time. A read: it opens no write transaction and writes nothing, the store included.
 *
 * The rules are _readiness.js's, so a word's answer here is the one graph check-reduction-readiness gives for it. What they
 * read comes from _readinessFacts.js, in shared statements, twelve at most, with a few more for each word that
 * has Atoms.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { readinessOf } = require('./_readiness');
const { factsFor } = require('./_readinessFacts');
const { stateOf, REASONS } = require('./_reductionState');

const MAX_NODES = 100;
const NOTHING = { state: null, part: null, atoms: null, reasons: [] };

module.exports = {
  group: 'graph',
  name: 'check-reduction-states',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Which of up to 100 words are reduced, can be, or can\'t be yet, and what is in the way',
  description: [
    'Say where each word `nodes` names (1 to 100 tapestryKeys, one value each) stands on being reduced. The rules are those of `graph check-reduction-readiness`, which gives every row of one word.',
    "`entries` holds one entry for each key asked, once, in the order first asked: { node, state, part, atoms, reasons }. `state` is reduced when the word has Atoms; else part when it is part of a concept's own structure, such as a set or a property; else ready when it can be reduced; else not-ready; and null when no word labelled TapestryNode has the key.",
    '`part` says which part of a concept it is. `atoms` says how many Atoms a reduced word has, and whether they still say what it says: `current` is false when they differ from its data, or the JSON rebuilt from them fails one of its JSON Schemas, and null when that could not be checked.',
    '`reasons` holds each reason a word is not ready, with up to three of the fields or concepts behind it, and how many more there are.',
    "Read from a point of view, the owner's by default or `pov=everyone`. The point of view decides nothing here, and the answer says which it read from. No paging. It changes nothing.",
  ].join('\n\n'),
  inputs: {
    nodes: {
      schema: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 1000 }, minItems: 1, maxItems: MAX_NODES },
      required: true,
      description: `The tapestryKeys of the words to check, 1 to ${MAX_NODES}, one value for each (nodes=<key>&nodes=<key>, or --nodes <key> --nodes <key>)`,
    },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The point of view, and an entry for each key asked (`entries`)',
    schema: {
      type: 'object',
      required: ['pov', 'entries'],
      properties: {
        pov: R.POV,
        entries: {
          type: 'array', description: 'One for each key asked, in the order first asked, each key once',
          items: {
            type: 'object', required: ['node', 'state', 'part', 'atoms', 'reasons'],
            properties: {
              node: { type: 'string', description: 'The tapestryKey asked' },
              state: { type: 'string', nullable: true, enum: ['reduced', 'part', 'ready', 'not-ready', null], description: "Where it stands; null when the key is no word's" },
              part: { type: 'string', nullable: true, description: 'For part, which part of a concept it is' },
              atoms: {
                type: 'object', nullable: true, required: ['count', 'current'], description: 'For reduced, its Atoms',
                properties: { count: { type: 'integer', description: 'How many it has' }, current: { type: 'boolean', nullable: true, description: 'Whether they still say what the word says; null when that could not be checked' } },
              },
              reasons: {
                type: 'array', description: 'For not-ready, what is in the way',
                items: {
                  type: 'object', required: ['reason', 'names', 'more'],
                  properties: {
                    reason: { type: 'string', enum: [...REASONS], description: 'What is in the way' },
                    names: { type: 'array', maxItems: 3, items: { type: 'string', nullable: true }, description: 'The fields or concepts behind it, three at most; null for a concept with no name' },
                    more: { type: 'integer', description: 'How many more there are' },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const keys = [...new Set(inputs.nodes)];
    const facts = await factsFor(read, keys);
    const entries = [];
    for (const node of keys) entries.push({ node, ...(facts.words.has(node) ? stateOf(await readinessOf(read, node, facts)) : NOTHING) });
    return { pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored }, entries };
  },
};
