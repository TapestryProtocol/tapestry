'use strict';
/**
 * graph list-core-nodes: the nodes in each of a concept's eight roles, each with its labels, and the roles no keyed node
 * holds (catalog §1; story tapestry-explorer-read #4; ADR tapestry-explorer-read/0004 Decision 2). A read: it opens no
 * write transaction and writes nothing. Its paging and its point of view are the read conventions of
 * src/operations/reads.js, and a row is R.NODE with its role and its labels.
 *
 * Its rows come from _conceptParts.js's coreRoles: the header, each superset, and each node wired to the header, every
 * one in its role. A role held twice gives two rows, and a role no keyed node holds stands in `missing`. Core nodes are
 * structure: the point of view decides nothing, and the answer says which it read from.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { ROLES } = require('./_concepts');
// The core roles' read, and graph list-elements' two refusals of a concept (ADR 0004 Decision 2).
const { lightOf } = require('./_light');
const { coreRoles, conceptNode, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');

const READ = 'graph list-core-nodes';
const KEY = new RegExp(KEY_PATTERN);

/** A cursor's position: the last row's role, as its place in ROLES, and its tapestryKey. */
const isPosition = (p) => Array.isArray(p) && p.length === 2 && Number.isInteger(p[0]) && p[0] >= 0 && p[0] < ROLES.length
  && typeof p[1] === 'string' && KEY.test(p[1]);

/** Whether a row comes after a position: a later role, or the same role and a later tapestryKey. */
function isAfter(row, [role, key]) {
  const at = ROLES.indexOf(row.role);
  return at > role || (at === role && row.tapestryKey > key);
}

const CORE_NODE = {
  type: 'object',
  required: ['role', ...R.NODE.required, 'labels'],
  description: 'A node in one of the concept\'s roles: its role, the node, answered (C3), and its labels',
  properties: {
    role: { type: 'string', enum: [...ROLES], description: 'Its role: conceptHeader, superset, jsonSchema, primaryProperty, properties, propertyTreeGraph, conceptGraph or coreNodesGraph' },
    ...R.NODE.properties,
    labels: { type: 'array', items: { type: 'string' }, description: 'Every label the node carries, from A to Z without case, then as written' },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-core-nodes',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "The nodes in each of a concept's eight roles, with their labels, and the roles no node holds",
  description: [
    "The core nodes of a concept (`concept`, its header's tapestryKey): the header itself; each node labelled Superset the header points to through the class thread's initiation; and each node that points to the header through a wiring type (JSON schema, primary property, set of properties, property tree graph, concept graph, core nodes graph), in that type's role. A role held twice gives two rows. A node with no tapestryKey, or the placeholder {}, gives none. Core nodes are structure: they count whoever wrote them.",
    "`coreNodes` holds the page, each row as { role, tapestryKey, name, address, author, own, labels }. `labels` lists every label the node carries, from A to Z without case, then as written. `missing` lists the roles no keyed node holds, in role order, on every page. `light` is true for a light concept (graph create-concept's `light`), which has its header, its superset and its JSON schema node alone: the five in `missing` are then no fault, and its first property or schema write makes them.",
    "Read from a point of view, the owner's by default or `pov=everyone`. The point of view decides nothing here, and the answer says which it read from.",
    "Up to `limit` rows a page, by role (conceptHeader, superset, jsonSchema, primaryProperty, properties, propertyTreeGraph, conceptGraph, coreNodesGraph), then by tapestryKey; `total` counts every row. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `concept` and the `pov` that gave it.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A concept header's tapestryKey: list its core nodes" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: "A page of the concept's core nodes by role, then tapestryKey, the concept, the point of view, how many rows there are in all, the roles no node holds, and the cursor for the next page (null on the last)",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'total', 'missing', 'light', 'coreNodes', 'cursor'],
      properties: {
        concept: { type: 'string', description: 'The concept header listed' },
        pov: R.POV,
        total: { type: 'integer', minimum: 0, description: 'How many rows there are, across the whole list' },
        missing: { type: 'array', items: { type: 'string', enum: [...ROLES] }, description: 'The roles no keyed node holds, in role order' },
        light: { type: 'boolean', description: 'Whether it is a light concept, whose missing roles are no fault' },
        coreNodes: { type: 'array', items: CORE_NODE, description: 'This page of the core nodes, by role, then tapestryKey' },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const concept = inputs.concept;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-core-nodes' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([concept, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, isPosition) : null;
    await conceptNode(read, concept);

    const { rows, missing } = await coreRoles(read, concept);
    const nodes = Object.fromEntries(ROLES.map((role) => [role, (rows.find((r) => r.role === role) || {}).tapestryKey || null]));
    const light = await lightOf(read, nodes, concept);
    const rest = after ? rows.filter((r) => isAfter(r, after)) : rows;
    const page = R.pageOf(rest, limit, (last) => R.encodeCursor(READ, scope, [ROLES.indexOf(last.role), last.tapestryKey]));
    return {
      concept,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      total: rows.length,
      missing,
      light,
      coreNodes: page.items.map((r) => ({ role: r.role, ...R.nodeOf(r, pov.own), labels: r.labels })),
      cursor: page.cursor,
    };
  },
};
