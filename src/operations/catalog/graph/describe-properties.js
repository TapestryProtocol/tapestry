'use strict';
/**
 * graph describe-properties: one node as the graph stores it, for the Explorer's Advanced, "Neo4j properties". Its five
 * facts, its labels as stored, its author on record, its tag nodes, every raw property with its Neo4j type, and Neo4j's
 * element id. Story tapestry-explorer-nodes #4; ADR tapestry-explorer-nodes/0004 Decisions 2 and 6.
 *
 * It takes no pov: it answers the one node its caller names, and tag nodes record no author, so no point of view leaves
 * anything out (the catalog's read conventions: "The node a read is about is never left out").
 *
 * Read-only: opens no write transaction and writes nothing.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { keyInput } = require('./_nodes');
const { workedOutNameFor, text } = require('./_nonWord');

const PREVIEW_MAX = 80;
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'No node of this graph has the given tapestryKey' });
const asNumber = (x) => (typeof x === 'number' ? x : x && typeof x.toNumber === 'function' ? x.toNumber() : null);

/**
 * A stored value as the answer carries it: a string, a number, a boolean, or a list of them. A temporal or spatial
 * value, which the driver's rows leave as an object, is answered as its string form.
 */
function plain(v) {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) return v.map(plain);
  if (typeof v === 'object') return String(v);
  return v;
}

/** Who the node records as its author: the assistant, the owner, another author, or none (ADR Decision 2). */
function authorOf(pubkey, isPerson) {
  const key = isPerson ? null : text(pubkey);
  if (key === null) return { as: 'none', pubkey: null };
  const lower = key.toLowerCase();
  const assistant = R.assistantKey();
  const owner = R.ownerKey();
  if (assistant !== null && lower === assistant) return { as: 'assistant', pubkey: key };
  if (owner !== null && lower === owner) return { as: 'owner', pubkey: key };
  return { as: 'another', pubkey: key };
}

const byCodeUnits = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

module.exports = {
  group: 'graph',
  name: 'describe-properties',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Describe one node as the graph stores it: labels, author on record, tag nodes, raw properties and element id',
  description: [
    'Reads one TapestryNode by its `tapestryKey` (`node`), change entries included, as the graph stores it.',
    'Returns its five facts; `labels` as Neo4j gives them; `author`, `{ as, pubkey }`, where `as` is `assistant` or `owner` when the node\'s `pubkey` is the instance\'s assistant\'s or owner\'s key (compared in lower case, both read at runtime), `another` for any other key, and `none` when it records none (a person node always answers `none`: its key is the person it stands for); `tags`, `{ total, items }`, every tag node, ordered by type and then tapestryKey, each with its first 80 characters (`preview`), its whole length and its worked-out name; `properties`, every raw property `{ name, value, type }` sorted by name, its value whole and its Neo4j type; and `neo4jId`, Neo4j\'s element id. Takes no `pov`. Read-only.',
  ].join('\n\n'),
  inputs: {
    node: keyInput("The node's tapestryKey"),
  },
  result: {
    description: 'The node as stored: its five facts, labels, author on record, tag nodes, raw properties and element id',
    schema: {
      type: 'object',
      required: ['node', 'labels', 'author', 'tags', 'properties', 'neo4jId'],
      properties: {
        node: R.NODE,
        labels: { type: 'array', items: { type: 'string' }, description: 'Its labels, as Neo4j gives them' },
        author: {
          type: 'object',
          required: ['as', 'pubkey'],
          properties: {
            as: { type: 'string', enum: ['assistant', 'owner', 'another', 'none'], description: 'Whose key the node records as its author' },
            pubkey: { type: 'string', nullable: true, description: 'The key as stored, or null for none' },
          },
        },
        tags: {
          type: 'object',
          required: ['total', 'items'],
          properties: {
            total: { type: 'integer', description: 'How many tag nodes the node has' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                required: ['tapestryKey', 'type', 'preview', 'length', 'workedOutName'],
                properties: {
                  tapestryKey: { type: 'string' },
                  type: { type: 'string', nullable: true },
                  preview: { type: 'string', nullable: true, description: 'The first 80 characters of its value, or null for no text value' },
                  length: { type: 'integer', nullable: true, description: 'The whole length of its value, or null' },
                  workedOutName: { type: 'string', nullable: true, description: 'W7, "{type} tag node of {name}"' },
                },
              },
            },
          },
        },
        properties: {
          type: 'array',
          items: {
            type: 'object',
            required: ['name', 'value', 'type'],
            properties: {
              name: { type: 'string' },
              value: { description: 'The stored value, whole: a string, a number, a boolean or a list of them; a temporal or spatial value as its string form' },
              type: { type: 'string', description: "Neo4j's valueType, such as STRING NOT NULL" },
            },
          },
        },
        neo4jId: { type: 'string', description: "Neo4j's element id. It can change; the tapestryKey does not" },
      },
    },
  },
  refusals: [UNKNOWN_NODE],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);

    const rows = await read(
      `MATCH (n:TapestryNode {tapestryKey: $key})
       RETURN ${R.nodeColumns('n')}, labels(n) AS labels,
         [k IN keys(n) | [k, n[k], valueType(n[k])]] AS properties,
         elementId(n) AS elementId, n:NostrUser AS isPerson, n.pubkey AS pubkey`,
      { key },
    );
    if (!rows.length) {
      throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names.`, { input: 'node' });
    }
    const row = rows[0];
    const node = R.nodeOf(row, R.ownKeys());

    const tagRows = await read(
      `MATCH (:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:TapestryNode)
       WITH DISTINCT t
       RETURN t.tapestryKey AS tapestryKey, t.type AS type, coalesce(t.tapestryValue, t.name) AS ownName,
         CASE WHEN valueType(t.value) STARTS WITH 'STRING' THEN substring(t.value, 0, ${PREVIEW_MAX}) ELSE null END AS preview,
         CASE WHEN valueType(t.value) STARTS WITH 'STRING' THEN size(t.value) ELSE null END AS length`,
      { key },
    );
    const items = tagRows
      .map((t) => {
        const type = text(t.type);
        return {
          tapestryKey: t.tapestryKey,
          type,
          preview: typeof t.preview === 'string' ? t.preview : null,
          length: asNumber(t.length),
          workedOutName: workedOutNameFor({ kind: 'tag-node', ownName: t.ownName, tagType: type, ownerName: node.name }),
        };
      })
      .sort((a, b) => byCodeUnits(a.type || '', b.type || '') || byCodeUnits(a.tapestryKey, b.tapestryKey));

    const properties = (Array.isArray(row.properties) ? row.properties : [])
      .map(([name, value, type]) => ({ name, value: plain(value), type }))
      .sort((a, b) => byCodeUnits(a.name, b.name));

    return {
      node,
      labels: Array.isArray(row.labels) ? row.labels : [],
      author: authorOf(row.pubkey, row.isPerson === true),
      tags: { total: items.length, items },
      properties,
      neo4jId: row.elementId,
    };
  },
};
