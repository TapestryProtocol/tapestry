'use strict';
/**
 * graph describe-non-word: one non-word node (tag node, change entry, person node, placeholder) in detail,
 * or clean classification (`word` / `outside`) when another kind of node is asked.
 * Story tapestry-explorer-nodes #2; ADR tapestry-explorer-nodes/0002 Decision 1.
 *
 * Read-only: opens no write transaction and writes nothing.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { PLACEHOLDER } = require('../../brain-rules/r1');
const { KEY_PATTERN, keyInput } = require('./_nodes');
const { conceptsOf, isReachedWord } = require('./_walk');
const { KINDS, openKind } = require('./_nodeRows');
const { headersByKey } = require('./_concepts');
const { povSummary, formatUtcDate, workedOutNameFor, text } = require('./_nonWord');

const KEY = new RegExp(KEY_PATTERN);
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'No node of this graph has the given tapestryKey' });
const nodeRow = (r) => (r ? { tapestryKey: r.tapestryKey, name: text(r.name), address: text(r.address), author: text(r.author), own: r.own === true } : null);
const asCount = (x) => (typeof x === 'number' ? x : x && typeof x.toNumber === 'function' ? x.toNumber() : Number(x) || 0);

function parseChanges(raw) {
  if (typeof raw !== 'string' || raw === '') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

module.exports = {
  group: 'graph',
  name: 'describe-non-word',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Describe a tag node, change entry, person node, or placeholder, or classify any other node as an Atom, a value node, word or outside',
  description: [
    'Reads one TapestryNode by its `tapestryKey` (`node`), including `:GraphChange` change entries.',
    'Returns its base node fields, its Explorer kind (`tag-node`, `change-entry`, `person-node`, `placeholder`, `atom`, `tapestry-value`, `word`, or `outside`), its W7 worked-out name when non-word, and kind-specific details (`tag`, `change`, `person`, `placeholder`, or `outside`). Person nodes return only the first 8 characters of `pubkey`; change entries omit `byPubkey`. Read-only.',
  ].join('\n\n'),
  inputs: {
    node: keyInput("The node's tapestryKey"),
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The node, its kind, worked-out name, pov summary, and kind-specific details when non-word',
    schema: {
      type: 'object',
      required: ['node', 'kind', 'workedOutName', 'pov'],
      properties: {
        node: R.NODE,
        kind: { type: 'string', enum: KINDS, description: 'The Explorer node kind' },
        workedOutName: { type: 'string', nullable: true, description: 'Worked-out display title for unnamed non-word nodes, else null' },
        pov: R.POV,
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);

    const rows = await read(
      `MATCH (n:TapestryNode {tapestryKey: $key})
       WITH n,
         CASE
           WHEN n:NostrEventTag THEN 'tag-node'
           WHEN n:GraphChange THEN 'change-entry'
           WHEN n:NostrUser THEN 'person-node'
           WHEN (${PLACEHOLDER}) THEN 'placeholder'
           ELSE null
         END AS rawKind
       RETURN ${R.nodeColumns('n')}, rawKind, labels(n) AS labels,
         (n:ConceptHeader OR n:ListHeader) AS isHeader,
         n.type AS tagType, n.value AS tagValue,
         n.at AS at, n.byRole AS byRole, n.operation AS operation, n.keys AS keys,
         n.changes AS changes, n.batchId AS batchId, n.batchIndex AS batchIndex, n.ruling AS ruling,
         n.pubkey AS pubkey, n.address AS rawAddress`,
      { key },
    );
    if (!rows.length) {
      throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names.`, { input: 'node' });
    }
    const row = rows[0];
    const node = nodeRow(row);
    let kind = row.rawKind;
    if (!kind) {
      const cmap = await conceptsOf(read, [key]);
      kind = openKind(isReachedWord(cmap, key), row.labels);
    }

    const out = {
      node: kind === 'person-node' ? { ...node, name: null } : node,
      kind,
      workedOutName: null,
      pov: povSummary(pov),
    };

    if (kind === 'tag-node') {
      const owners = await read(
        `MATCH (o:TapestryNode)-[:HAS_TAG]->(:TapestryNode {tapestryKey: $key})
         ${R.trust('o')}
         WHERE ${pov.everyone ? 'true' : 'counts'}
         RETURN ${R.nodeColumns('o')}
         ORDER BY coalesce(o.tapestryValue, o.name) ASC, o.tapestryKey ASC
         LIMIT 1`,
        { key, ...R.trustParams(pov) },
      );
      const owner = owners.length ? nodeRow(owners[0]) : null;
      const tagType = text(row.tagType);
      const tagValue = row.tagValue === null || row.tagValue === undefined ? null : String(row.tagValue);
      out.workedOutName = workedOutNameFor({ kind, ownName: node.name, tagType, ownerName: owner && owner.name });
      out.tag = { type: tagType, value: tagValue, belongsTo: owner };
    } else if (kind === 'change-entry') {
      const date = formatUtcDate(row.at);
      const operation = text(row.operation);
      out.workedOutName = workedOutNameFor({ kind, ownName: null, operation, at: row.at });
      const keys = Array.isArray(row.keys)
        ? [...new Set(row.keys.filter((k) => typeof k === 'string' && KEY.test(k)))]
        : [];
      out.change = {
        at: text(row.at),
        date,
        byRole: text(row.byRole),
        operation,
        keys,
        changes: parseChanges(row.changes),
        batch: text(row.batchId) ? { id: row.batchId, index: asCount(row.batchIndex) } : null,
        ruling: text(row.ruling),
      };
    } else if (kind === 'person-node') {
      const pubkeyPrefix = typeof row.pubkey === 'string' && row.pubkey.length > 0 ? row.pubkey.slice(0, 8) : null;
      out.workedOutName = workedOutNameFor({ kind, ownName: null, pubkey: row.pubkey });
      out.person = { pubkeyPrefix };
    } else if (kind === 'placeholder') {
      const headers = await read(
        `MATCH (h:TapestryNode)-[:REFERENCES]->(:TapestryNode {tapestryKey: $key})
         WHERE h:ConceptHeader OR h:ListHeader
         RETURN ${R.nodeColumns('h')}
         ORDER BY h.tapestryKey ASC
         LIMIT 1`,
        { key },
      );
      const header = headers.length ? nodeRow(headers[0]) : null;
      const address = text(row.rawAddress) || node.address;
      out.workedOutName = workedOutNameFor({ kind, ownName: node.name, headerName: header && header.name });
      out.placeholder = { address, header };
    } else if (kind === 'outside') {
      const isHeader = row.isHeader === true;
      let names = null;
      let description = null;
      if (isHeader) {
        const headers = await headersByKey(read, [key]);
        const h = headers[0];
        names = (h && h.names) || { singular: node.name, plural: null };
        description = (h && text(h.description)) || null;
      } else {
        const descRows = await read(
          `MATCH (:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag {type: 'description'})
           WHERE valueType(t.value) STARTS WITH 'STRING' AND t.value <> ''
           RETURN t.value AS value
           ORDER BY t.tapestryKey ASC
           LIMIT 1`,
          { key },
        );
        description = descRows.length ? text(descRows[0].value) : null;
      }
      out.outside = { isHeader, names, description };
    }

    return out;
  },
};
