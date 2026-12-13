'use strict';
/**
 * graph list-graphs: every kind of graph this instance holds with its count, and every kept tapestry sorted in name
 * order (catalog §1; story tapestry-explorer-search-tapestries #2; ADR tapestry-explorer-search-tapestries/0004
 * Decision 1). A read: opens no write transaction and writes nothing.
 *
 * Counts follow the owner's call 17 / D8 filing:
 *   - `tapestry`: kept keyed elements of firmware concept `tapestry`
 *   - `brain`: kept keyed elements of firmware concept `brain` (0 when absent)
 *   - `conceptGraph`: kept keyed elements of `concept-graph` union nodes wired via IS_THE_CONCEPT_GRAPH_FOR to a
 *     concept header
 *   - `other`: kept keyed elements of `graph`, `property-tree-graph`, `core-nodes-graph` union nodes wired via
 *     IS_THE_PROPERTY_TREE_GRAPH_FOR or IS_THE_CORE_GRAPH_FOR to a concept header
 * Each key counts once across the four kinds (`tapestry` -> `brain` -> `conceptGraph` -> `other`).
 */

const graph = require('../../graph');
const R = require('../../reads');
const { types, pageOf } = require('./_walk');
const { rel, firmwareUuid } = require('./_concepts');
const { nameOrder } = require('./_conceptParts');

const CHUNK = 200;

function headerForSlug(read, slug) {
  const uuid = firmwareUuid(slug);
  if (!uuid) return Promise.resolve([]);
  return read(
    `MATCH (h:TapestryNode {uuid: $uuid})
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
     RETURN h.tapestryKey AS key
     ORDER BY key
     LIMIT 1`,
    { uuid },
  );
}

async function conceptElements(read, T, trust, slug) {
  const header = await headerForSlug(read, slug);
  if (!header.length) return [];
  const walk = { fromConcept: true, direct: false };
  const params = { key: header[0].key, ...trust };
  const all = [];
  for (let from = null; ;) {
    const rows = await read(pageOf(T, walk, CHUNK), { ...params, after: from });
    all.push(...rows);
    if (rows.length < CHUNK) break;
    from = rows[rows.length - 1].tapestryKey;
  }
  return all;
}

async function wiredGraphs(read, relType, trust) {
  if (!relType) return [];
  return read(
    `MATCH (g:TapestryNode)-[:${relType}]->(h:TapestryNode)
     WHERE (h:ConceptHeader OR h:ListHeader)
       AND g.tapestryKey IS NOT NULL AND g.tapestryKey <> '{}' AND NOT g:GraphChange
     WITH DISTINCT g
     ${R.trust('g')}
     WHERE counts
     RETURN g.tapestryKey AS tapestryKey`,
    trust,
  );
}

function addKeys(target, rows, excludeSets) {
  for (const r of rows) {
    const key = r && r.tapestryKey;
    if (typeof key !== 'string' || !key || key === '{}') continue;
    if (excludeSets.some((s) => s.has(key))) continue;
    target.add(key);
  }
}

module.exports = {
  group: 'graph',
  name: 'list-graphs',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Every kind of graph this instance holds with its count, and every kept tapestry in name order",
  description: [
    "Counts every kind of graph the instance holds and lists kept tapestries in name order for the Explorer's graph picker. Read-only: opens no write transaction and changes nothing.",
    "Counts follow call 17 / D8 filing from the requested `pov` (`owner` by default, or `everyone`): `counts.tapestry` counts kept elements of `tapestry`; `counts.brain` counts kept elements of `brain` (0 when absent); `counts.conceptGraph` counts kept concept graphs (`concept-graph` elements plus nodes wired via `IS_THE_CONCEPT_GRAPH_FOR`); `counts.other` counts kept graphs under `graph`, `property-tree-graph`, and `core-nodes-graph` plus nodes wired via `IS_THE_PROPERTY_TREE_GRAPH_FOR` or `IS_THE_CORE_GRAPH_FOR`. Each keyed node counts once across kinds.",
    "`tapestries` holds every kept tapestry sorted in name order (case-insensitive name, exact name, then `tapestryKey`, with unnamed nodes last), each shaped as `{ tapestryKey, name, address, author, own }`.",
  ].join('\n\n'),
  inputs: {
    pov: R.POV_INPUT,
  },
  result: {
    description: 'Counts for each graph kind and all kept tapestries sorted by name',
    schema: {
      type: 'object',
      required: ['pov', 'counts', 'tapestries'],
      properties: {
        pov: R.POV,
        counts: {
          type: 'object',
          required: ['tapestry', 'brain', 'conceptGraph', 'other'],
          properties: {
            tapestry: { type: 'integer', minimum: 0 },
            brain: { type: 'integer', minimum: 0 },
            conceptGraph: { type: 'integer', minimum: 0 },
            other: { type: 'integer', minimum: 0 },
          },
        },
        tapestries: {
          type: 'array',
          items: R.NODE,
          description: 'Every kept tapestry in name order (case-insensitive, then exact name, then tapestryKey, unnamed last)',
        },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const trust = R.trustParams(pov);
    const T = types();
    const rels = rel();

    const tapRows = await conceptElements(read, T, trust, 'tapestry');
    const seenTapestries = new Map();
    for (const r of tapRows) {
      if (typeof r.tapestryKey === 'string' && r.tapestryKey && !seenTapestries.has(r.tapestryKey)) {
        seenTapestries.set(r.tapestryKey, R.nodeOf(r, pov.own));
      }
    }
    const tapestries = [...seenTapestries.values()].sort(nameOrder);
    const tapestryKeys = new Set(tapestries.map((t) => t.tapestryKey));

    const brainRows = await conceptElements(read, T, trust, 'brain');
    const brainKeys = new Set();
    addKeys(brainKeys, brainRows, [tapestryKeys]);

    const [cgElRows, cgWireRows] = await Promise.all([
      conceptElements(read, T, trust, 'concept-graph'),
      wiredGraphs(read, rels.GRAPH, trust),
    ]);
    const conceptGraphKeys = new Set();
    addKeys(conceptGraphKeys, cgElRows, [tapestryKeys, brainKeys]);
    addKeys(conceptGraphKeys, cgWireRows, [tapestryKeys, brainKeys]);

    const [gElRows, ptElRows, cnElRows, ptWireRows, cnWireRows] = await Promise.all([
      conceptElements(read, T, trust, 'graph'),
      conceptElements(read, T, trust, 'property-tree-graph'),
      conceptElements(read, T, trust, 'core-nodes-graph'),
      wiredGraphs(read, rels.TREE, trust),
      wiredGraphs(read, rels.CORE, trust),
    ]);
    const otherKeys = new Set();
    for (const rows of [gElRows, ptElRows, cnElRows, ptWireRows, cnWireRows]) {
      addKeys(otherKeys, rows, [tapestryKeys, brainKeys, conceptGraphKeys]);
    }

    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      counts: {
        tapestry: tapestries.length,
        brain: brainKeys.size,
        conceptGraph: conceptGraphKeys.size,
        other: otherKeys.size,
      },
      tapestries,
    };
  },
};
