'use strict';
/**
 * graph lookup-nodes: batched key lookup returning existence, stored name, W7 workedOutName, and Explorer kind
 * for up to 100 distinct tapestryKeys (e.g. a change entry's Nodes it touched list).
 * Story tapestry-explorer-nodes #2; ADR tapestry-explorer-nodes/0002 Decision 2.
 *
 * Read-only: opens no write transaction and writes nothing.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { PLACEHOLDER } = require('../../brain-rules/r1');
const { KEY_PATTERN } = require('./_nodes');
const { conceptsOf, isReachedWord } = require('./_walk');
const { openKind } = require('./_nodeRows');
const { povSummary, workedOutNameFor, text } = require('./_nonWord');

module.exports = {
  group: 'graph',
  name: 'lookup-nodes',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Resolve existence, display names, worked-out names, and kinds for a batch of tapestryKeys',
  description: [
    'Looks up 1 to 100 `tapestryKey` values in a single read, deduplicating repeated keys while keeping first-seen order.',
    'Returns `pov` and `nodes`; each entry in `nodes` holds `tapestryKey`, `exists` (false when missing or a `:GraphChange` entry, or filtered out by `pov`), `name`, `workedOutName`, and `kind`. Read-only.',
  ].join('\n\n'),
  inputs: {
    nodes: {
      schema: { type: 'array', minItems: 1, maxItems: 100, items: { type: 'string', pattern: KEY_PATTERN } },
      required: true,
      description: 'Array of 1 to 100 tapestryKeys to look up',
    },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The point of view and ordered array of resolved node summaries',
    schema: {
      type: 'object',
      required: ['pov', 'nodes'],
      properties: {
        pov: R.POV,
        nodes: {
          type: 'array',
          items: {
            type: 'object',
            required: ['tapestryKey', 'exists', 'name', 'workedOutName', 'kind'],
            properties: {
              tapestryKey: { type: 'string', description: 'The requested tapestryKey' },
              exists: { type: 'boolean', description: 'Whether a visible non-change node with this key exists' },
              name: { type: 'string', nullable: true, description: 'Stored name when present and non-person' },
              workedOutName: { type: 'string', nullable: true, description: 'Worked-out name for unnamed non-word nodes' },
              kind: { type: 'string', nullable: true, description: 'Explorer kind, or null when missing' },
            },
          },
        },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const keys = [...new Set(inputs.nodes)];
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);

    const rows = await read(
      `UNWIND $keys AS targetKey
       OPTIONAL MATCH (n:TapestryNode {tapestryKey: targetKey})
       WHERE NOT n:GraphChange
       WITH targetKey, n,
         CASE
           WHEN n IS NULL THEN null
           WHEN n:NostrEventTag THEN 'tag-node'
           WHEN n:NostrUser THEN 'person-node'
           WHEN (${PLACEHOLDER}) THEN 'placeholder'
           ELSE null
         END AS rawKind,
         CASE
           WHEN n IS NULL THEN null
           WHEN n:NostrUser THEN null
           WHEN valueType(coalesce(n.tapestryValue, n.name)) STARTS WITH 'STRING'
             AND coalesce(n.tapestryValue, n.name) <> ''
             THEN coalesce(n.tapestryValue, n.name)
           ELSE null
         END AS storedName
       OPTIONAL MATCH (o:TapestryNode)-[:HAS_TAG]->(n)
       WITH targetKey, n, rawKind, storedName,
         min(CASE WHEN valueType(coalesce(o.tapestryValue, o.name)) STARTS WITH 'STRING' AND coalesce(o.tapestryValue, o.name) <> '' THEN coalesce(o.tapestryValue, o.name) END) AS ownerName
       OPTIONAL MATCH (h:TapestryNode)-[:REFERENCES]->(n)
       WITH targetKey, n, rawKind, storedName, ownerName,
         min(CASE WHEN (h:ConceptHeader OR h:ListHeader) AND valueType(coalesce(h.tapestryValue, h.name)) STARTS WITH 'STRING' AND coalesce(h.tapestryValue, h.name) <> '' THEN coalesce(h.tapestryValue, h.name) END) AS headerName
       ${R.trust('n', ['targetKey', 'rawKind', 'storedName', 'ownerName', 'headerName'])}
       RETURN targetKey, (n IS NOT NULL) AS found, counts, rawKind, storedName,
         n.type AS tagType, n.pubkey AS pubkey, ownerName, headerName, labels(n) AS labels`,
      { keys, ...R.trustParams(pov) },
    );

    const byKey = new Map();
    for (const r of rows) {
      if (typeof r.targetKey !== 'string') continue;
      const visible = r.found === true && (pov.everyone || r.counts === true);
      const prev = byKey.get(r.targetKey);
      if (prev) {
        prev.visible = prev.visible || visible;
        continue;
      }
      byKey.set(r.targetKey, {
        visible,
        rawKind: r.rawKind,
        labels: r.labels,
        name: text(r.storedName),
        tagType: text(r.tagType),
        pubkey: r.pubkey,
        ownerName: text(r.ownerName),
        headerName: text(r.headerName),
      });
    }

    const needConcepts = [];
    for (const k of keys) {
      const info = byKey.get(k);
      if (info && info.visible && !info.rawKind) needConcepts.push(k);
    }
    const conceptMap = needConcepts.length ? await conceptsOf(read, needConcepts) : new Map();

    const nodes = keys.map((k) => {
      const info = byKey.get(k);
      if (!info || !info.visible) {
        return { tapestryKey: k, exists: false, name: null, workedOutName: null, kind: null };
      }
      const kind = info.rawKind || openKind(isReachedWord(conceptMap, k), info.labels);
      const workedOutName = workedOutNameFor({
        kind,
        ownName: info.name,
        tagType: info.tagType,
        ownerName: info.ownerName,
        pubkey: info.pubkey,
        headerName: info.headerName,
      });
      return {
        tapestryKey: k,
        exists: true,
        name: info.name,
        workedOutName,
        kind,
      };
    });

    return { pov: povSummary(pov), nodes };
  },
};
