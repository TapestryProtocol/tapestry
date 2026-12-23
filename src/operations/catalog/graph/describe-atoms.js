'use strict';
/**
 * graph describe-atoms: a word's Atoms, or those it would get, at their places in the property tree of each concept it
 * belongs to (catalog §1; story node-reduction-verdict #3; ADR node-reduction-verdict/0003 Decisions 1 to 3). The word
 * page's tab "Graphical View" draws it. A read: it opens no write transaction and writes nothing.
 *
 * It runs readinessOf, which graph create-atoms runs too, and _atomPlaces.js arranges what that worked out. So an Atom it
 * says is proposed is one that write would make.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { UNKNOWN_NODE } = require('./_word');
const { readinessOf } = require('./_readiness');
const { WHY, placesFor, setsAbove } = require('./_atomPlaces');

const OUTCOME = ['passes', 'fails', 'unchecked'];
const KEY = (description) => ({ type: 'string', description });
const COUNT = (description) => ({ type: 'integer', minimum: 0, description });
const NAME = { type: 'string', nullable: true, description: 'Its name; null when it has none' };

module.exports = {
  group: 'graph',
  name: 'describe-atoms',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A word's Atoms, or those it would get, at their places in the property tree of each concept it belongs to, with their values, and why each other property has none",
  description: [
    "Describe the Atoms of a word (`node`, its tapestryKey), concept by concept. `state` is `made` when it has Atoms, `count` of them, and `proposed` when it has none: the answer then gives the Atoms it would get. For a word that can be reduced (`reducible` is `passes`) those are the ones `graph create-atoms` makes. A word that can't be reduced has the ones it could have. Beside Atoms that are made nothing is proposed.",
    "`concepts` holds each concept the word belongs to, most specific first. Its `places` have a row for each property node under the concept's primary property, then one for each field the word has in that concept's section with no property node there, with `property` null. A row gives the field's `path`, from its section's key and joined with dots, `up`, the path of the object it is in, and either the Atom's tapestryKey as `atom`, or `proposed` true, or `why` it has neither. `value` is the whole text of its value node, for either; an object has none. `differs` is true when the Atom doesn't hold what the word's own data does.",
    "`why` is the first of these that holds: `no-property`, the field has no property node here; `rebuilt`, the graph rebuilds it, so it is no data of the word's own; `not-filled`, the word has no such field; `list`, it is a list, or inside one; `no-value`, its value can be no value node, being empty, no text, over 1,978 bytes, or a key no value may take; `no-atom`, for anything else, such as a field added since its Atoms were made, a field whose Atom belongs to another concept with the same key, or any field of a word whose Tapestry JSON is missing or can't be read.",
    "An Atom belongs to a concept when the concept's property tree holds its property node. `atoms` counts those, and `unplaced` the word's Atoms that belong to none of its concepts. `tree` is `whole`, `none` when the concept has no primary property, or `too-large` when its tree has over 1,000 places, which gives no `places`. What is inside its lists doesn't count there, and is left out when it would take the rows over 1,000. `sets` are the sets on the way from the concept's superset down to the word, each once, with those of them it is `inside`; `holds` marks the ones that hold the word directly.",
    "`matches` says whether the Atoms still give the word's own data, as `graph check-reduction-readiness` checks it; null with none. Read from a point of view, the owner's by default or `pov=everyone`: the point of view decides nothing here, and the answer says which it read from. No paging. Changes nothing.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A word's tapestryKey: describe its Atoms" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The word, the point of view, whether its Atoms are made or proposed, and for each of its concepts the sets on the way to it and the places in its property tree',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'state', 'reducible', 'count', 'unplaced', 'matches', 'concepts'],
      properties: {
        node: KEY('The tapestryKey asked'),
        pov: R.POV,
        state: { type: 'string', enum: ['made', 'proposed'], description: 'made: it has Atoms; proposed: it has none, and these are the ones it would get' },
        reducible: { type: 'string', enum: OUTCOME, description: 'Whether the word can be reduced, as graph check-reduction-readiness answers it' },
        count: COUNT('How many Atoms it has'),
        unplaced: COUNT('How many of them belong to none of its concepts'),
        matches: { type: 'string', nullable: true, enum: [...OUTCOME, null], description: "Whether its Atoms still give the word's own data; null with none" },
        concepts: {
          type: 'array',
          description: 'Each concept it belongs to, most specific first',
          items: {
            type: 'object',
            required: ['tapestryKey', 'name', 'tree', 'atoms', 'sets', 'places'],
            properties: {
              tapestryKey: KEY("The concept header's tapestryKey"),
              name: NAME,
              tree: { type: 'string', enum: ['whole', 'none', 'too-large'], description: 'Its property tree: whole; none: it has no primary property; too-large: over 1,000 places, so none is given' },
              atoms: COUNT("How many of the word's Atoms belong to it"),
              sets: {
                type: 'array',
                description: "The sets on the way from its superset down to the word, its superset first, then by name",
                items: {
                  type: 'object',
                  required: ['tapestryKey', 'name', 'superset', 'inside', 'holds'],
                  properties: {
                    tapestryKey: KEY("The set's tapestryKey"),
                    name: NAME,
                    superset: { type: 'boolean', description: "Whether it is a concept's superset, this one's or another's" },
                    inside: { type: 'array', items: { type: 'string' }, description: 'The tapestryKeys of the sets listed here that it is directly inside' },
                    holds: { type: 'boolean', description: 'Whether it holds the word directly' },
                  },
                },
              },
              places: {
                type: 'array',
                description: 'A row for each property node of its tree, an object before those in it, then one for each field with none',
                items: {
                  type: 'object',
                  required: ['path', 'property', 'up', 'object', 'atom', 'proposed', 'value', 'differs', 'why'],
                  properties: {
                    path: { type: 'string', nullable: true, description: "The field, from its section's key, joined with dots; null when the property node doesn't say its field" },
                    property: { type: 'string', nullable: true, description: "Its property node's tapestryKey; null when it has none" },
                    up: { type: 'string', nullable: true, description: 'The path of the object it is in; null directly in the section' },
                    object: { type: 'boolean', description: 'Whether the field holds an object' },
                    atom: { type: 'string', nullable: true, description: "Its Atom's tapestryKey; null when it has none" },
                    proposed: { type: 'boolean', description: 'Whether this is an Atom the word would get' },
                    value: { type: 'string', nullable: true, description: "The text of the Atom's value node, whole; null for an object and with no Atom" },
                    differs: { type: 'boolean', description: "Whether the Atom doesn't hold what the word's own data does" },
                    why: { type: 'string', nullable: true, enum: [...WHY, null], description: 'Why it has no Atom, made or proposed: the first that holds; null when it has one' },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const { reducible, atoms, plan } = await readinessOf(read, inputs.node);
    const { concepts, unplaced } = placesFor(plan, atoms.match);
    const setsOf = await setsAbove(read, inputs.node);
    return {
      node: inputs.node,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      state: atoms.count ? 'made' : 'proposed',
      reducible: reducible.outcome,
      count: atoms.count,
      unplaced,
      matches: atoms.match ? atoms.match.outcome : null,
      concepts: concepts.map(({ places, ...c }) => ({ ...c, sets: setsOf(c.tapestryKey), places })),
    };
  },
};
