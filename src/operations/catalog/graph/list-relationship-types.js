'use strict';
/**
 * graph list-relationship-types: the relationship types graph add-relationship and remove-relationship take, each with
 * the element of the relationship type concept that declares it, and the types the rule relationship-type-allowed
 * reserves (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008 Decision 1). A word's Relationships tab
 * reads it to show "Move" and "Remove" only on the rows the operations take, and to offer the types a new relationship
 * may have.
 *
 * A read: it opens no write transaction and writes nothing. It asks the rule's own question through the rule module's
 * exports (declarations, reservedTypes, conceptHandle), so a type it lists meets no violation of the rule and a type it
 * reserves meets reserved-type. A declared alias the two operations' `type` input refuses (its pattern, TYPE_PATTERN,
 * which _nodes.js holds) is in neither list, since they refuse it as invalid-input before the rule runs. Like the rule, it reads every element of the concept's class thread, whoever wrote it,
 * so it takes no point of view. It is not paged: a graph declares tens of types.
 */

const graph = require('../../graph');
const R = require('../../reads');
const rule = require('../../rules/relationship-type-allowed');
// The pattern the two operations' `type` input takes, so a type listed here is one they accept as input.
const { TYPE_PATTERN } = require('./_nodes');

const TYPE = new RegExp(TYPE_PATTERN);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const lower = (s) => (typeof s === 'string' ? s.toLowerCase() : '');

const NAMES = `MATCH (e:TapestryNode)
     WHERE e.tapestryKey IN $keys
     RETURN ${R.nodeColumns('e')}`;

module.exports = {
  group: 'graph',
  name: 'list-relationship-types',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The relationship types graph add-relationship and remove-relationship take, each with the element that declares it, and the types reserved for other operations',
  description: [
    "The relationship types graph add-relationship and remove-relationship take: each type an element of this instance's relationship type concept declares with `alias` in its json, apart from the reserved ones and any alias their `type` input refuses (it takes a letter, then up to 63 letters, digits and underscores). `types` holds one entry for each such element, `{ type, element: { tapestryKey, name } }`, from A to Z by the element's name without case, then by type, then by key. Two elements that declare one type are two entries.",
    '`reserved` holds every type the two operations refuse as reserved-type, from A to Z: the types the installed firmware declares and the ones the instance\'s own code writes, which other operations and the nostr import make with the checks they need. A declared alias outside that form is in neither list: the two operations refuse it as invalid-input. Any other type in neither list is one the graph does not declare, which they refuse as undeclared-type.',
    "`concept` names the relationship type concept: its header's tapestryKey (null when it has none), its address, and `found`, false when the graph holds no such concept, so it declares no types. Every element of the concept's class thread counts, whoever wrote it, as the two operations judge them, so there is no point of view. Not paged: a graph declares tens of types. To declare one, make an element of the concept with graph create-element and `alias` in its fields.",
  ].join('\n\n'),
  inputs: {},
  result: {
    description: 'The relationship type concept, the types the two operations take with the elements that declare them, and the types reserved for other operations',
    schema: {
      type: 'object',
      required: ['concept', 'types', 'reserved'],
      properties: {
        concept: {
          type: 'object',
          required: ['tapestryKey', 'address', 'found'],
          properties: {
            tapestryKey: { type: 'string', nullable: true, description: "Its header's tapestryKey; null when it has none" },
            address: { type: 'string', nullable: true, description: "Its header's address, 39998:<assistant>:relationship-type; null when the instance has no assistant key" },
            found: { type: 'boolean', description: 'Whether the graph holds the concept' },
          },
        },
        types: {
          type: 'array',
          description: 'One entry for each element that declares a type the two operations take, by the element\'s name without case, then type, then key',
          items: {
            type: 'object',
            required: ['type', 'element'],
            properties: {
              type: { type: 'string', description: 'The relationship type, as the element\'s alias gives it' },
              element: {
                type: 'object',
                required: ['tapestryKey', 'name'],
                properties: {
                  tapestryKey: { type: 'string', nullable: true, description: "The declaring element's tapestryKey; null when it has none" },
                  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property' },
                },
              },
            },
          },
        },
        reserved: { type: 'array', items: { type: 'string' }, description: 'Every type the two operations refuse as reserved-type, from A to Z' },
      },
    },
  },
  refusals: [],

  async run() {
    const read = (cypher, params) => graph.read(cypher, params);
    const handle = rule.conceptHandle();
    const reserved = rule.reservedTypes();
    const taken = new Set(reserved);
    const d = await rule.declarations(read, handle);
    const declared = d.elements.filter((e) => typeof e.alias === 'string' && TYPE.test(e.alias) && !taken.has(e.alias));
    const keys = [...new Set(declared.map((e) => e.key).filter((k) => typeof k === 'string' && k))];
    const names = new Map();
    if (keys.length) {
      for (const row of await read(NAMES, { keys })) names.set(row.tapestryKey, R.nodeOf(row, []).name);
    }
    const types = declared
      .map((e) => ({ type: e.alias, element: { tapestryKey: typeof e.key === 'string' && e.key ? e.key : null, name: names.has(e.key) ? names.get(e.key) : null } }))
      .sort((a, b) => byCode(lower(a.element.name), lower(b.element.name)) || byCode(a.type, b.type) || byCode(a.element.tapestryKey || '', b.element.tapestryKey || ''));
    return {
      concept: { tapestryKey: d.key, address: handle || null, found: d.found },
      types,
      reserved,
    };
  },
};
