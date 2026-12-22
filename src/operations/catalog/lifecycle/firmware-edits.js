'use strict';
/**
 * lifecycle firmware-edits — what was changed in firmware's own nodes and memberships, which the next firmware install
 * would undo, for one node or the whole graph (story firmware-safety-switch #4, ADR firmware-safety-switch/0004 § 3a and
 * Implementation notes "Server"; Amendment 1 item 1).
 *
 * A read for the owner alone. It wraps story 1's read of the edits (_edits.js readFirmwareEdits), asking for each
 * relationship end's name, `from`'s concept and wouldAdd; with `node`, it asks for every item and keeps that node's own
 * item and the relationships into it. Edited-ness is worked out when the owner asks, from the change entries and
 * seed-firmware's plan, and never stored. It writes nothing and takes no lock.
 *
 * It requires nothing when it loads (ADR graph-operations-foundation/0001 Decision 10).
 */

const FIRST = 20;
const MAX_FIRST = 500;

const KEY = { type: 'string', description: "The node's tapestryKey" };
const ADDRESS = { type: 'string', description: "The node's address" };
const NAME = { type: 'string', nullable: true, description: "The node's name" };
const END = (description, more = {}) => ({ type: 'object', description, properties: { address: ADDRESS, tapestryKey: KEY, name: NAME, ...more } });
const CONCEPT = {
  type: 'object',
  nullable: true,
  description: 'The concept whose class thread holds the node as one of its sets or as its superset, or null; never the concept set, which holds every set as an element',
  properties: { tapestryKey: { type: 'string', description: "Its header's tapestryKey" }, name: { type: 'string', nullable: true, description: "Its header's name" } },
};
const LAST = {
  type: 'object',
  description: 'The latest change entry that named it',
  properties: {
    at: { type: 'string', description: 'When' },
    by: { type: 'object', description: 'Who: their role, and their pubkey, null for the instance itself', properties: { role: { type: 'string', nullable: true }, pubkey: { type: 'string', nullable: true } } },
    operation: { type: 'string', description: 'The graph operation that made it' },
    entry: { type: 'string', description: "The entry's tapestryKey, which graph history finds" },
  },
};
const ITEM = {
  type: 'object',
  required: ['kind', 'differs', 'last'],
  description: 'One changed node or relationship',
  properties: {
    kind: { type: 'string', enum: ['node', 'relationship'], description: 'node, or relationship' },
    address: ADDRESS,
    tapestryKey: KEY,
    name: NAME,
    type: { type: 'string', description: "For a relationship, its type, as seed-firmware's answer gives it, such as HAS_ELEMENT" },
    from: END('For a relationship, the node it runs from', { concept: CONCEPT }),
    to: END('For a relationship, the node it runs to'),
    differs: {
      description: 'For a node, the parts that differ from what was installed: name, json, or tags:<type>. For a relationship, missing (taken out) or properties',
      oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'string', enum: ['missing', 'properties'] }],
    },
    last: LAST,
  },
};
const count = (description) => ({ type: 'integer', minimum: 0, description });

module.exports = {
  group: 'lifecycle',
  name: 'firmware-edits',
  kind: 'read',
  // The owner's alone, as seed-firmware, which takes these back, is (ADR firmware-safety-switch/0004 § 3a).
  access: 'owner-only',
  summary: "What was changed in firmware's own nodes and memberships, which the next firmware install would undo: for one node, or the whole graph",
  description: [
    "Lists each of firmware's own nodes and relationships that was changed here, which the next firmware install would undo unless it is kept: a node or relationship that lifecycle seed-firmware's plan keeps, and that a graph operation's change entry names. A difference no change entry names, such as one an older install left, isn't listed. It reads the graph and writes nothing. Only the owner can call it.",
    "With `node`, a node's tapestryKey or address, it lists that node's own item, if it is listed, then every relationship into it, and `more` is 0; a node firmware doesn't name lists nothing. Without `node`, it lists the whole graph's: the first `first` items (20 when left out), nodes by address, then relationships by type and ends.",
    "A node item is { kind, address, tapestryKey, name, differs, last }, its differs the parts that differ: name, json, or tags:<type>. A relationship item is { kind, type, from, to, differs, last }, its differs missing (taken out) or properties. Its from and to each give the node's address, tapestryKey and name, and from also its concept, { tapestryKey, name } of the concept whose class thread holds it as one of its sets or as its superset, or null. Its last is the latest change entry that named it, { at, by, operation, entry }.",
    "`wouldAdd` is how many of firmware's nodes the same plan would add: the firmware nodes the graph lacks, such as ones deleted here, which any seed-firmware run puts back. It is the same with `node` or without. lifecycle seed-firmware takes a node back with `take`, and a relationship with `takeRelationships`.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', minLength: 1, maxLength: 200 }, required: false, description: "A node's tapestryKey or address: list only its own item and the relationships into it, every one. Left out, the whole graph's" },
    first: { schema: { type: 'integer', minimum: 0, maximum: MAX_FIRST }, required: false, description: `Without node, how many items to list, up to ${MAX_FIRST}; ${FIRST} when left out` },
  },
  result: {
    description: "{ count, nodes, relationships, first, more, wouldAdd }: how many items there are, of each kind, the items listed (`first`), how many more there are, and how many of firmware's nodes a seed-firmware run would add",
    schema: {
      type: 'object',
      required: ['count', 'nodes', 'relationships', 'first', 'more', 'wouldAdd'],
      properties: {
        count: count('How many items there are: nodes and relationships'),
        nodes: count('How many of them are nodes'),
        relationships: count('How many of them are relationships'),
        first: { type: 'array', items: ITEM, description: 'The items listed: nodes by address, then relationships by type, from and to' },
        more: count('How many more there are than first lists; 0 with node'),
        wouldAdd: count("How many of firmware's nodes a seed-firmware run would add: the firmware nodes the graph lacks, such as ones deleted here; the same with node or without"),
      },
    },
  },
  refusals: [],

  async run(inputs) {
    const { readFirmwareEdits } = require('./_edits');
    const node = typeof inputs.node === 'string' && inputs.node ? inputs.node : null;
    if (!node) return readFirmwareEdits(null, { first: inputs.first, detail: true });
    // One node: every item, then its own and those into it (ADR firmware-safety-switch/0004 Implementation notes).
    const all = await readFirmwareEdits(null, { every: true, detail: true });
    const names = (x) => !!x && (x.tapestryKey === node || x.address === node);
    const own = all.first.filter((x) => x.kind === 'node' && names(x));
    const into = all.first.filter((x) => x.kind === 'relationship' && names(x.to));
    return { count: own.length + into.length, nodes: own.length, relationships: into.length, first: [...own, ...into], more: 0, wouldAdd: all.wouldAdd };
  },
};
