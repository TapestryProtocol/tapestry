'use strict';
/**
 * graph find-relationship-record — find the word that records a relationship by matching its type, `from` node,
 * and `to` node across tag nodes (`nodeFrom`, `nodeTo`, `relationshipType`) or `relationship` JSON documents (D44;
 * story tapestry-explorer-connections #7; ADR tapestry-explorer-connections/0003 Decision 1).
 *
 * A read: opens no write transaction, signs nothing, and writes nothing.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const installedFirmware = require('../../../lib/installedFirmware');
const { keyInput, typeInput } = require('./_nodes');
const { firmwareUuid } = require('./_concepts');
const { nameOrder, setsWalk } = require('./_conceptParts');
const { conceptsOf, types } = require('./_walk');
const { storedJsonOf } = require('./_word');

const UNKNOWN_NODE = Object.freeze({
  code: 'unknown-node',
  status: 404,
  when: 'A from or to that names no node of the graph (a change entry is not one); the refusal names which',
});

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function typeIdentifiers(type) {
  const out = new Set([type]);
  const rt = installedFirmware.relationshipTypes ? installedFirmware.relationshipTypes() : {};
  for (const [slug, data] of Object.entries(rt || {})) {
    const alias = data && data.relationshipType && data.relationshipType.alias;
    if (alias === type) out.add(slug);
  }
  const kernelTypes = (installedFirmware.KERNEL && installedFirmware.KERNEL.types) || [];
  for (const t of kernelTypes) {
    if (t.alias === type) out.add(t.slug);
  }
  return [...out];
}

function recordMatchesJson(doc, fromIds, toIds, typeIds) {
  if (!isObject(doc) || !isObject(doc.relationship)) return false;
  const r = doc.relationship;
  return typeof r.nodeFrom === 'string' && fromIds.includes(r.nodeFrom)
    && typeof r.nodeTo === 'string' && toIds.includes(r.nodeTo)
    && typeof r.relationshipType === 'string' && typeIds.includes(r.relationshipType);
}

function parseJson(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

module.exports = {
  group: 'graph',
  name: 'find-relationship-record',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The word that records a relationship, matched by type and the two endpoint nodes',
  description: [
    'Finds a word in the graph that names the same relationship `type` and the same `from` and `to` nodes (`D44`).',
    'Matches words carrying `nodeFrom`, `nodeTo`, and `relationshipType` tags (matching either tapestryKey or nostr address, and either the stored relationship alias or its firmware slug), or an element of the relationship concept whose JSON names them. Returns null when no such word exists.',
  ].join('\n\n'),
  inputs: {
    type: typeInput('The relationship type as stored in the graph'),
    from: keyInput('The tapestryKey of the node the relationship runs from'),
    to: keyInput('The tapestryKey of the node it runs to'),
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The relationship type, endpoint keys, point of view, and matching word as `record` (null when none)',
    schema: {
      type: 'object',
      required: ['type', 'from', 'to', 'pov', 'record'],
      properties: {
        type: { type: 'string' },
        from: { type: 'string' },
        to: { type: 'string' },
        pov: R.POV,
        record: { ...R.NODE, nullable: true, description: 'The recording word ordered by name, or null when absent' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const { type, from, to } = inputs;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);

    const [fromRows, toRows] = await Promise.all([
      read('MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN n.tapestryKey AS key, n.uuid AS uuid LIMIT 1', { key: from }),
      read('MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN n.tapestryKey AS key, n.uuid AS uuid LIMIT 1', { key: to }),
    ]);
    if (!fromRows.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${from}, which from names.`, { input: 'from' });
    if (!toRows.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${to}, which to names.`, { input: 'to' });

    const fromIds = [from, ...(text(fromRows[0].uuid) ? [fromRows[0].uuid] : [])];
    const toIds = [to, ...(text(toRows[0].uuid) ? [toRows[0].uuid] : [])];
    const typeIds = typeIdentifiers(type);
    const T = types();

    // S2: tag-node match (finds records holding zero JSON document)
    const tagged = await read(
      `MATCH (w:TapestryNode)-[:HAS_TAG]->(tf:NostrEventTag {type: 'nodeFrom'})
       WHERE NOT w:GraphChange AND w.tapestryKey IS NOT NULL AND w.tapestryKey <> '{}'
         AND tf.value IN $fromIds
       MATCH (w)-[:HAS_TAG]->(tt:NostrEventTag {type: 'nodeTo'})
       WHERE tt.value IN $toIds
       MATCH (w)-[:HAS_TAG]->(tr:NostrEventTag {type: 'relationshipType'})
       WHERE tr.value IN $typeIds
       RETURN DISTINCT ${R.nodeColumns('w')}`,
      { fromIds, toIds, typeIds },
    );

    const matches = [];
    if (tagged.length) {
      const reached = await conceptsOf(read, tagged.map((r) => r.tapestryKey), T);
      for (const row of tagged) {
        const cs = reached.get(row.tapestryKey);
        if (cs && cs.length > 0) matches.push(row);
      }
    }

    // S3: fallback over relationship-concept elements holding JSON (LMDB or json tag)
    if (!matches.length) {
      const relUuid = firmwareUuid('relationship');
      const hdrRows = relUuid
        ? await read(
          `MATCH (h:TapestryNode {uuid: $uuid})
           WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
           RETURN h.tapestryKey AS key LIMIT 1`,
          { uuid: relUuid },
        )
        : await read(
          `MATCH (h:TapestryNode)
           WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
             AND coalesce(h.tapestryValue, h.name) = 'relationship'
           RETURN h.tapestryKey AS key LIMIT 1`,
          {},
        );
      if (hdrRows.length) {
        const elements = await read(
          `${setsWalk(T)}
           WITH DISTINCT s
           MATCH (s)-[:${T.TERM}]->(w:TapestryNode)
           WHERE NOT w:GraphChange AND w.tapestryKey IS NOT NULL AND w.tapestryKey <> '{}'
           OPTIONAL MATCH (w)-[:HAS_TAG]->(jt:NostrEventTag {type: 'json'})
           RETURN DISTINCT ${R.nodeColumns('w')}, jt.value AS json`,
          { key: hdrRows[0].key },
        );
        const byKey = new Map();
        for (const el of elements) {
          if (!byKey.has(el.tapestryKey)) byKey.set(el.tapestryKey, { row: el, tags: [] });
          if (typeof el.json === 'string' && el.json) byKey.get(el.tapestryKey).tags.push(el.json);
        }
        for (const [k, entry] of byKey) {
          const stored = storedJsonOf(k);
          let matched = stored && stored.json && recordMatchesJson(stored.json, fromIds, toIds, typeIds);
          if (!matched) {
            for (const raw of entry.tags) {
              if (recordMatchesJson(parseJson(raw), fromIds, toIds, typeIds)) { matched = true; break; }
            }
          }
          if (matched) matches.push(entry.row);
        }
      }
    }

    matches.sort(nameOrder);
    return {
      type,
      from,
      to,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      record: matches.length ? R.nodeOf(matches[0], pov.own) : null,
    };
  },
};
