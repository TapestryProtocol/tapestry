'use strict';
/**
 * graph describe-relationship — one Neo4j relationship named by (type, from, to), with its own properties, worked-out
 * endpoint names, superset/schema concept links (for RT1/RT2), and `from.place` for the trail's rule (f) (story
 * tapestry-explorer-connections #7; ADR tapestry-explorer-connections/0003 Decision 1).
 *
 * A read: opens no write transaction, signs nothing, and writes nothing. Anchors every query on TapestryNode
 * tapestryKey indexes and excludes GraphChange nodes.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { PLACEHOLDER } = require('../../brain-rules/r1');
const { WORDS } = require('../../../lib/explorerWords');
const { rel } = require('./_concepts');
const { keyInput, typeInput } = require('./_nodes');
const { placementGraph } = require('./_conceptParts');
const { wordOf, placeOf } = require('./_word');

const { W7 } = WORDS;
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const isText = (x) => `(valueType(${x}) STARTS WITH 'STRING' AND ${x} <> '')`;

const UNKNOWN_NODE = Object.freeze({
  code: 'unknown-node',
  status: 404,
  when: 'A from or to that names no node of the graph (a change entry is not one); the refusal names which',
});

const UNKNOWN_RELATIONSHIP = Object.freeze({
  code: 'unknown-relationship',
  status: 404,
  when: 'No relationship of `type` runs from `from` to `to`',
});

function formOf(i, slots, params) {
  const pieces = String(W7[i]).split(/\{([^{}]+)\}/);
  const terms = [];
  pieces.forEach((piece, j) => {
    if (j % 2 === 1) terms.push(`(${slots[piece]})`);
    else if (piece !== '') { params[`w${i}_${j}`] = piece; terms.push(`$w${i}_${j}`); }
  });
  return terms.length ? terms.join(' + ') : "''";
}

function workedOf(params) {
  const json = formOf(0, { name: 'owner' }, params);
  const tag = formOf(1, { type: 'n.type', name: 'owner' }, params);
  const person = formOf(3, { '8 characters': 'substring(n.pubkey, 0, 8)' }, params);
  const placeholder = formOf(4, { name: 'named' }, params);
  return `CASE
       WHEN name IS NOT NULL THEN null
       WHEN isTag AND owner IS NOT NULL THEN CASE WHEN n.type = 'json' THEN ${json} WHEN ${isText('n.type')} THEN ${tag} END
       WHEN isPerson AND valueType(n.pubkey) STARTS WITH 'STRING' THEN CASE WHEN size(n.pubkey) >= 8 THEN ${person} END
       WHEN isPlaceholder AND named IS NOT NULL THEN ${placeholder}
     END`;
}

function endStatement(params) {
  const ownName = 'coalesce(o.tapestryValue, o.name)';
  const refName = 'coalesce(ref.tapestryValue, ref.name)';
  return `MATCH (n:TapestryNode {tapestryKey: $key})
     WHERE NOT n:GraphChange
     WITH n, coalesce(n.tapestryValue, n.name) AS stored,
       (n:NostrEventTag) AS isTag,
       (n:NostrUser) AS isPerson,
       (${PLACEHOLDER}) AS isPlaceholder
     WITH n, isTag, isPerson, isPlaceholder,
       CASE WHEN isPerson THEN null WHEN ${isText('stored')} THEN stored END AS name
     OPTIONAL MATCH (o)-[:HAS_TAG]->(n)
     WITH n, isTag, isPerson, isPlaceholder, name, min(CASE WHEN ${isText(ownName)} THEN ${ownName} END) AS owner
     OPTIONAL MATCH (ref)-[:REFERENCES]->(n)
     WITH n, isTag, isPerson, isPlaceholder, name, owner, min(CASE WHEN ${isText(refName)} THEN ${refName} END) AS named
     WITH n, name AS cleanName, ${workedOf(params)} AS worked
     RETURN ${R.nodeColumns('n')}, cleanName, worked AS workedOutName, labels(n) AS labels`;
}

function normVal(v) {
  if (v && typeof v === 'object' && typeof v.toNumber === 'function') return v.toNumber();
  if (Array.isArray(v)) return v.map(normVal);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort(byCode).map((k) => [k, normVal(v[k])]));
  }
  return v;
}

const CONCEPT_REF = {
  type: 'object',
  nullable: true,
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string' },
    name: { type: 'string', nullable: true },
  },
};

const ENDPOINT = {
  type: 'object',
  required: [...R.NODE.required, 'workedOutName', 'labels', 'concept'],
  properties: {
    ...R.NODE.properties,
    workedOutName: { type: 'string', nullable: true },
    labels: { type: 'array', items: { type: 'string' } },
    concept: CONCEPT_REF,
  },
};

module.exports = {
  group: 'graph',
  name: 'describe-relationship',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'One typed Neo4j relationship with its endpoints, own values, endpoint concept roles, and from-node placement',
  description: [
    'Reads one Neo4j relationship named by its relationship `type` (letters, digits and underscores, starting with a letter) and the tapestryKeys `from` and `to`.',
    'Returns the relationship type, normalized own relationship properties, worked-out names and concept links for each end, and where `from` sits (`place`) for the Explorer trail.',
  ].join('\n\n'),
  inputs: {
    type: typeInput('The relationship type as stored in the graph (e.g. HAS_ELEMENT)'),
    from: keyInput('The tapestryKey of the node the relationship runs from'),
    to: keyInput('The tapestryKey of the node it runs to'),
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The relationship type, pov, endpoints `from` and `to`, and normalized `properties` of the relationship',
    schema: {
      type: 'object',
      required: ['type', 'pov', 'from', 'to', 'properties'],
      properties: {
        type: { type: 'string', description: 'The stored relationship type' },
        pov: R.POV,
        from: {
          ...ENDPOINT,
          required: [...ENDPOINT.required, 'place'],
          properties: {
            ...ENDPOINT.properties,
            place: {
              type: 'object',
              nullable: true,
              required: ['as', 'concept'],
              properties: { as: { type: 'string' }, concept: CONCEPT_REF },
            },
          },
        },
        to: ENDPOINT,
        properties: { type: 'object', description: 'Own properties recorded directly on the relationship, sorted by key' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, UNKNOWN_RELATIONSHIP, R.UNKNOWN_POV],

  async run(inputs) {
    const { type, from, to } = inputs;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);

    const endParamsFrom = { key: from };
    const endParamsTo = { key: to };
    const [fromRows, toRows] = await Promise.all([
      read(endStatement(endParamsFrom), endParamsFrom),
      read(endStatement(endParamsTo), endParamsTo),
    ]);
    if (!fromRows.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${from}, which from names.`, { input: 'from' });
    if (!toRows.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${to}, which to names.`, { input: 'to' });

    const edgeRows = await read(
      `MATCH (a:TapestryNode {tapestryKey: $from})-[r:\`${type}\`]->(b:TapestryNode {tapestryKey: $to})
       WHERE NOT a:GraphChange AND NOT b:GraphChange
       RETURN elementId(r) AS rid, [k IN keys(r) | [k, r[k]]] AS props
       ORDER BY rid
       LIMIT 1`,
      { from, to },
    );
    if (!edgeRows.length) {
      throw refusal(UNKNOWN_RELATIONSHIP.code, `No ${type} relationship runs from ${from} to ${to}.`);
    }

    const pairs = (Array.isArray(edgeRows[0].props) ? edgeRows[0].props : [])
      .filter((p) => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string')
      .sort(([a], [b]) => byCode(a, b))
      .map(([k, v]) => [k, normVal(v)]);
    const properties = Object.fromEntries(pairs);

    const W = rel();
    const [fromConceptRows, toConceptRows, fromWord] = await Promise.all([
      read(
        `MATCH (h)-[:\`${W.INIT}\`]->(s:TapestryNode {tapestryKey: $key})
         WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
         RETURN h.tapestryKey AS tapestryKey, coalesce(h.tapestryValue, h.name) AS name
         ORDER BY tapestryKey LIMIT 1`,
        { key: from },
      ),
      read(
        `MATCH (s:TapestryNode {tapestryKey: $key})-[:\`${W.SCHEMA}\`]->(h)
         WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
         RETURN h.tapestryKey AS tapestryKey, coalesce(h.tapestryValue, h.name) AS name
         ORDER BY tapestryKey LIMIT 1`,
        { key: to },
      ),
      wordOf(read, from, {}),
    ]);
    const fromPlace = await placeOf(read, from, {
      node: fromWord.node,
      concepts: fromWord.concepts,
      graph: () => placementGraph(read),
    });

    const formatEnd = (row, conceptRow) => ({
      ...R.nodeOf(row, pov.own),
      name: text(row.cleanName),
      workedOutName: text(row.workedOutName),
      labels: Array.isArray(row.labels) ? [...row.labels].sort(byCode) : [],
      concept: conceptRow ? { tapestryKey: conceptRow.tapestryKey, name: text(conceptRow.name) } : null,
    });

    return {
      type,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      from: {
        ...formatEnd(fromRows[0], fromConceptRows[0] || null),
        place: fromPlace || null,
      },
      to: formatEnd(toRows[0], toConceptRows[0] || null),
      properties,
    };
  },
};
