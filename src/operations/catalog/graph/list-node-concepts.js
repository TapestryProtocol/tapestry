'use strict';
/**
 * graph list-node-concepts: the concepts a node belongs to, each with its key and the sets of its class thread that hold
 * the node directly, and the node's word types from its Tapestry JSON (catalog §1; story tapestry-explorer-read #5; ADR
 * tapestry-explorer-read/0005 Decision 4). The Explorer's word page reads it for its card "Which concepts it belongs
 * to". A read: it opens no write transaction, and writes nothing, to the graph or to the store.
 *
 * Its concepts and their sets come from _word.js's walk up from the node, each concept's sets in graph list-elements'
 * order (_walk.js's setsByElement), and each concept's key from _concepts.js's headersByKey. Its word types come from
 * the Tapestry JSON the Tapestry LMDB holds for it (_word.js's storedJsonOf: an entry the store can't decode gives none).
 *
 * `takesMemberships` says whether graph add-to-concept and graph remove-from-concept take the node as their node, by
 * _memberships.js's memberRefusal over lookedAfterElsewhere's hit: the one definition their theNode refuses by (story
 * tapestry-explorer-change #19; ADR tapestry-explorer-change/0019 Decision 2).
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
// The walk up from a node, its refusal of a node no node has, and the store's entry (ADR 0005 Decision 1).
const { wordOf, storedJsonOf, UNKNOWN_NODE } = require('./_word');
const N = require('./_nodes');
const { uncounted } = require('./_elements');
const { lookedAfterElsewhere, memberRefusal } = require('./_memberships');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** The Tapestry JSON's word.wordTypes: a list as stored, a string as a list of one, else null. */
function wordTypesOf(stored) {
  const word = stored && isObject(stored.json) && isObject(stored.json.word) ? stored.json.word : null;
  const types = word ? word.wordTypes : undefined;
  if (Array.isArray(types)) return types;
  return typeof types === 'string' ? [types] : null;
}

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};

/** Whether add-to-concept and remove-from-concept take the node as their node (ADR 0019 Decision 2). */
async function takesMemberships(read, key) {
  const facts = await N.whoseNode(read, key);
  if (!facts) return false;
  const { hit } = memberRefusal(facts, null) ? { hit: null } : await lookedAfterElsewhere(read, facts);
  return memberRefusal(facts, hit) === null;
}

module.exports = {
  group: 'graph',
  name: 'list-node-concepts',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The concepts a node belongs to, each with its key and the sets that hold it directly, and its word types',
  description: [
    "`concepts` lists the concepts of a node (`node`, its tapestryKey): each concept header whose class thread reaches it, by name from A to Z without case, then as written, then by tapestryKey, each as { tapestryKey, name, key, counts, sets }. `counts` is false for word, graphContext, atom and tapestry value, which don't count when graph remove-from-concept looks for a node's last concept, and takes no node out of; it is true for any other. `key` is the header's key, oKeys.singular, else its singular name's: the key a word type names. `sets` lists each set of the concept's class thread that holds the node directly, as { tapestryKey, name }: the concept's own superset first, then by name, as `graph list-elements` orders an element's sets. A set keyed {} or with no key answers a null tapestryKey.",
    "`wordTypes` is the word.wordTypes of the Tapestry JSON the Tapestry LMDB holds for the node: a list as stored, a single string as a list of one, else null. Null covers a node with no Tapestry JSON, one whose Tapestry JSON can't be read, and one with no word types.",
    "`takesMemberships` is true when `graph add-to-concept` and `graph remove-from-concept` take the node as their node, a concept header included, and false when they refuse it as their node: a tag (`tag-node`), or a node another operation looks after (`made-elsewhere`: a core node, a JSON schema, a property, a set or a superset, or a graph rule). Always present.",
    "A node no concept reaches answers no concept. Read from a point of view, the owner's by default or `pov=everyone`: concepts and sets are structure, so the point of view decides nothing, and the answer says which it read from. No paging. Changes nothing, the store included.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A node's tapestryKey: list the concepts it belongs to" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The node, the point of view, its concepts by name with their keys and the sets that hold it, and its word types',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'concepts', 'wordTypes', 'takesMemberships'],
      properties: {
        node: { type: 'string', description: 'The tapestryKey asked' },
        pov: R.POV,
        concepts: {
          type: 'array',
          description: 'Each concept whose class thread reaches the node, by name, then tapestryKey',
          items: {
            type: 'object',
            required: ['tapestryKey', 'name', 'key', 'counts', 'sets'],
            properties: {
              ...REF,
              key: { type: 'string', nullable: true, description: "Its header's key, oKeys.singular, else its singular name's; null when it has none" },
              counts: { type: 'boolean', description: "Whether it counts among the node's own concepts: false for word, graphContext, atom and tapestry value, which graph remove-from-concept takes no node out of" },
              sets: {
                type: 'array',
                description: "Each set of its class thread that holds the node directly: its own superset first, then by name",
                items: {
                  type: 'object',
                  required: ['tapestryKey', 'name'],
                  properties: {
                    tapestryKey: { type: 'string', nullable: true, description: "The set's tapestryKey; null when it has none or the placeholder {}" },
                    name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
                  },
                },
              },
            },
          },
        },
        wordTypes: { type: 'array', nullable: true, items: {}, description: "The Tapestry JSON's word.wordTypes: a list as stored, a string as a list of one; null with none" },
        takesMemberships: { type: 'boolean', description: 'Whether graph add-to-concept and graph remove-from-concept take the node as their node: false for a tag (tag-node) or a node another operation looks after (made-elsewhere), true otherwise, a concept header included' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const word = await wordOf(read, key, { keys: true });
    return {
      node: key,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      concepts: word.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key, counts: !uncounted({ oKey: c.key, uuid: c.uuid }), sets: c.sets })),
      wordTypes: wordTypesOf(storedJsonOf(key)),
      takesMemberships: await takesMemberships(read, key),
    };
  },
};
