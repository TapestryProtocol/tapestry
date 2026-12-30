'use strict';
/**
 * graph list-node-relationships: a node's incoming and outgoing relationships (excluding HAS_TAG and AUTHORS),
 * summarized by type across both directions and paged independently per direction with deterministic ordering and
 * neighbor classification for the Explorer word Relationships tab (tapestry-explorer-connections #5; ADR
 * tapestry-explorer-connections/0002 Decision 1).
 *
 * A read: opens no write transaction, signs nothing, and writes nothing. Anchors every query on
 * `TapestryNode {tapestryKey: $key}` and classifies ONLY the distinct neighbor keys on the returned pages (at most
 * `2 * limit` nodes), so high-degree nodes (e.g. Supersets with many HAS_ELEMENT links) stay bounded.
 *
 * Statements run by one call:
 *   S1       node lookup (excluding GraphChange) -> 404 unknown-node when absent
 *   S2       distinct HAS_TAG target count (`tagCount`) and incoming AUTHORS presence (`hasAuthor`)
 *   S3a/S3b  per-direction type counts from POV (self-loops counted once under out only)
 *   S4a/S4b  when matched > 0: deterministically sorted, clamped slice for that direction's page
 *   S5       bounded neighbor classification for at most `2 * limit` page neighbors (12 word kinds + 4 non-word kinds)
 */

const graph = require('../../graph');
const L = require('../../../lib/primaryPropertyLink');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { KEY_PATTERN, TYPE_PATTERN, keyInput } = require('./_nodes');
const { asCount, conceptsOf, isReachedWord, types } = require('./_walk');
const { openKind } = require('./_nodeRows');
const { firmwareUuid } = require('./_concepts');
const { PLACEHOLDER } = require('../../brain-rules/r1');
const { WORDS } = require('../../../lib/explorerWords');
const installedFirmware = require('../../../lib/installedFirmware');

const { W7 } = WORDS;

const UNKNOWN_NODE = Object.freeze({
  code: 'unknown-node',
  status: 404,
  when: 'A node that names no node of the graph (a change entry is not one); the refusal names node',
});

const HEADER_LABELS = ['ConceptHeader', 'ListHeader'];
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const typeOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);
const isText = (x) => `(valueType(${x}) STARTS WITH 'STRING' AND ${x} <> '')`;

/**
 * W7's form `i` as a Cypher expression with parameters added to `params`.
 */
function formOf(i, slots, params) {
  const pieces = String(W7[i]).split(/\{([^{}]+)\}/);
  const terms = [];
  pieces.forEach((piece, j) => {
    if (j % 2 === 1) {
      if (!Object.prototype.hasOwnProperty.call(slots, piece)) {
        throw new Error(`graph list-node-relationships: W7 form ${i + 1} has unmapped slot {${piece}}`);
      }
      terms.push(`(${slots[piece]})`);
    } else if (piece !== '') {
      params[`w${i}_${j}`] = piece;
      terms.push(`$w${i}_${j}`);
    }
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
       WHEN NOT isTag AND NOT isPerson AND NOT isPlaceholder AND n:TapestryValue THEN n.tapestryKey
     END`;
}

function edgeMatch(direction) {
  const rel = direction === 'out' ? '-[r]->(n)' : '<-[r]-(n)';
  const loopGuard = direction === 'out' ? '' : ' AND n.tapestryKey <> $key';
  return `MATCH (x:TapestryNode {tapestryKey: $key})${rel}
     WHERE NOT n:GraphChange AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'
       AND type(r) <> 'HAS_TAG' AND type(r) <> 'AUTHORS'${loopGuard}`;
}

function countTypesStatement(direction) {
  return `${edgeMatch(direction)}
     ${R.trust('n', ['r'])}
     WHERE counts
     RETURN type(r) AS type, count(r) AS count`;
}

function pageStatement(direction, limit, params) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error(`graph list-node-relationships: limit must be an integer >= 1; got ${JSON.stringify(limit)}`);
  }
  const ownName = 'coalesce(o.tapestryValue, o.name)';
  const refName = 'coalesce(ref.tapestryValue, ref.name)';
  return `${edgeMatch(direction)}
       AND ($types IS NULL OR type(r) IN $types)
     ${R.trust('n', ['r'])}
     WHERE counts
     WITH r, n, coalesce(n.tapestryValue, n.name) AS stored,
       (n:NostrEventTag) AS isTag,
       (n:NostrUser) AS isPerson,
       (${PLACEHOLDER}) AS isPlaceholder
     WITH r, n, isTag, isPerson, isPlaceholder,
       CASE WHEN isPerson THEN null WHEN ${isText('stored')} THEN stored END AS name
     OPTIONAL MATCH (o)-[:HAS_TAG]->(n)
     WITH r, n, isTag, isPerson, isPlaceholder, name, min(CASE WHEN ${isText(ownName)} THEN ${ownName} END) AS owner
     OPTIONAL MATCH (ref)-[:REFERENCES]->(n)
     WITH r, n, isTag, isPerson, isPlaceholder, name, owner, min(CASE WHEN ${isText(refName)} THEN ${refName} END) AS named
     WITH r, n, isPlaceholder, name, ${workedOf(params)} AS worked
     WITH type(r) AS type, elementId(r) AS rid, n, isPlaceholder, name, worked,
       coalesce(name, worked, '') AS shown,
       CASE WHEN name IS NOT NULL THEN 0 WHEN worked IS NOT NULL THEN 1 ELSE 2 END AS grp
     ORDER BY type ASC, grp ASC, toLower(shown) ASC, shown ASC, n.tapestryKey ASC, rid ASC
     WITH collect({
       type: type,
       rid: rid,
       tapestryKey: n.tapestryKey,
       name: name,
       workedOutName: worked,
       address: n.uuid,
       author: n.pubkey,
       labels: labels(n),
       isPlaceholder: isPlaceholder
     }) AS held
     WITH held, size(held) AS matched, toInteger($offset) AS asked
     WITH held, matched, CASE WHEN matched = 0 THEN 0 WHEN asked >= matched THEN ${limit} * ((matched - 1) / ${limit}) ELSE asked END AS pageStart
     RETURN matched, pageStart, held[pageStart..pageStart + ${limit}] AS page`;
}

function wiringStatement(W) {
  return `UNWIND $wordKeys AS k
     MATCH (m:TapestryNode {tapestryKey: k})
     RETURN m.tapestryKey AS key, labels(m) AS labels,
       EXISTS { MATCH (h)-[:${W.INIT}]->(m) WHERE h:ConceptHeader OR h:ListHeader } AS hasSupersetWire,
       EXISTS { MATCH (m)-[:${W.SCHEMA}]->(h) WHERE h:ConceptHeader OR h:ListHeader } AS hasSchemaWire,
       EXISTS { MATCH ${L.up('m', 'h', W)} WHERE h:ConceptHeader OR h:ListHeader } AS hasPrimaryWire,
       EXISTS { MATCH (m)-[:${W.PROPERTIES}]->(h) WHERE h:ConceptHeader OR h:ListHeader } AS hasPropsWire,
       EXISTS { MATCH (m)-[:${W.TREE}]->(h) WHERE h:ConceptHeader OR h:ListHeader } AS hasTreeWire,
       EXISTS { MATCH (m)-[:${W.GRAPH}]->(h) WHERE h:ConceptHeader OR h:ListHeader } AS hasConceptGraphWire,
       EXISTS { MATCH (m)-[:${W.CORE}]->(h) WHERE h:ConceptHeader OR h:ListHeader } AS hasCoreGraphWire`;
}

async function classifyNeighbors(read, rows, T) {
  const byKey = new Map();
  const candidates = [];
  const labelsOf = new Map();
  for (const r of rows) {
    const key = r.tapestryKey;
    if (byKey.has(key)) continue;
    const labels = Array.isArray(r.labels) ? r.labels : [];
    if (labels.includes('NostrEventTag')) byKey.set(key, { kind: 'tag-node', isWord: false });
    else if (labels.includes('NostrUser')) byKey.set(key, { kind: 'person-node', isWord: false });
    else if (r.isPlaceholder) byKey.set(key, { kind: 'placeholder', isWord: false });
    else candidates.push(key);
    labelsOf.set(key, labels);
  }
  if (!candidates.length) return byKey;

  const reached = await conceptsOf(read, candidates, T);
  const wordKeys = [];
  for (const key of candidates) {
    if (!isReachedWord(reached, key)) byKey.set(key, { kind: openKind(false, labelsOf.get(key)), isWord: false });
    else wordKeys.push(key);
  }
  if (!wordKeys.length) return byKey;

  const tapUuid = firmwareUuid('tapestry');
  let tapKey = null;
  if (tapUuid) {
    const tapRows = await read(
      `MATCH (h:TapestryNode {uuid: $uuid})
       WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
       RETURN h.tapestryKey AS key LIMIT 1`,
      { uuid: tapUuid },
    );
    tapKey = tapRows.length ? tapRows[0].key : null;
  }

  const W = installedFirmware.rel();
  const wireRows = await read(wiringStatement(W), { wordKeys });
  const wireByKey = new Map(wireRows.map((w) => [w.key, w]));

  for (const key of wordKeys) {
    const w = wireByKey.get(key) || {};
    const labels = Array.isArray(w.labels) ? w.labels : [];
    const concepts = reached.get(key) || [];
    let kind = 'word';
    if (HEADER_LABELS.some((l) => labels.includes(l))) kind = 'concept-header';
    else if (labels.includes('Superset') || w.hasSupersetWire) kind = 'superset';
    else if (labels.includes('JSONSchema') || w.hasSchemaWire) kind = 'json-schema';
    else if (w.hasPrimaryWire) kind = 'primary-property';
    else if (w.hasPropsWire) kind = 'set-of-properties';
    else if (w.hasTreeWire) kind = 'property-tree-graph';
    else if (w.hasConceptGraphWire) kind = 'concept-graph';
    else if (w.hasCoreGraphWire) kind = 'core-nodes-graph';
    else if (labels.includes('Set')) kind = 'set';
    else if (labels.includes('Property')) kind = 'property';
    else if (tapKey && concepts.some((c) => c.tapestryKey === tapKey)) kind = 'tapestry';
    byKey.set(key, { kind, isWord: true });
  }
  return byKey;
}

const KINDS = [
  'concept-header', 'superset', 'json-schema', 'primary-property', 'set-of-properties',
  'property-tree-graph', 'concept-graph', 'core-nodes-graph', 'set', 'property', 'tapestry', 'word',
  'placeholder', 'person-node', 'atom', 'tapestry-value', 'outside', 'tag-node',
];

const NEIGHBOR = {
  type: 'object',
  required: [...R.NODE.required, 'workedOutName', 'kind', 'isWord'],
  properties: {
    ...R.NODE.properties,
    workedOutName: { type: 'string', nullable: true, description: 'Worked-out display name when unnamed, else null' },
    kind: { type: 'string', enum: KINDS, description: 'Specific Explorer role or non-word kind' },
    isWord: { type: 'boolean', description: 'True when reached by a concept class thread' },
  },
};

const ROW = {
  type: 'object',
  required: ['type', 'direction', 'from', 'to', 'node'],
  properties: {
    type: { type: 'string' },
    direction: { type: 'string', enum: ['out', 'in'] },
    from: { type: 'string' },
    to: { type: 'string' },
    node: NEIGHBOR,
  },
};

const BUCKET = {
  type: 'object',
  required: ['total', 'matched', 'offset', 'relationships'],
  properties: {
    total: { type: 'integer', minimum: 0 },
    matched: { type: 'integer', minimum: 0 },
    offset: { type: 'integer', minimum: 0 },
    relationships: { type: 'array', items: ROW },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-node-relationships',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A node's incoming and outgoing relationships apart from HAS_TAG and AUTHORS, paged per direction with neighbor classification",
  description: [
    'Reads outgoing and incoming relationships for one node (`node`, its tapestryKey) from a point of view (`pov`), excluding `HAS_TAG` and `AUTHORS` edges from the tables while counting distinct `HAS_TAG` tag nodes (`tagCount`) and incoming `AUTHORS` presence (`hasAuthor`). Self-loops appear once under `out` only.',
    'Returns combined type totals (`types`) and independently server-paged `out` and `in` buckets ordered deterministically by relationship type, shown name (own name, worked-out `W7` name or, for a value node, its `tapestryKey`, which is the value, unnamed), `tapestryKey`, and `elementId`. Only the neighbors on the returned pages (at most `2 * limit`) are classified, each with `isWord` and its `kind` in the Explorer: for a word, the part of a concept it is, tapestry or word; for any other node placeholder, person-node, `atom`, `tapestry-value`, outside or tag-node.',
  ].join('\n\n'),
  inputs: {
    node: keyInput("The node's tapestryKey: list incoming and outgoing relationships apart from HAS_TAG and AUTHORS"),
    types: {
      schema: { type: 'array', items: { type: 'string', pattern: TYPE_PATTERN }, maxItems: 200 },
      description: 'Optional list of relationship types to keep in the paged rows; omitted lists every type',
    },
    outOffset: {
      schema: { type: 'integer', minimum: 0, default: 0 },
      description: 'Zero-based offset into outgoing matched rows; clamps to the last page when past the end',
    },
    inOffset: {
      schema: { type: 'integer', minimum: 0, default: 0 },
      description: 'Zero-based offset into incoming matched rows; clamps to the last page when past the end',
    },
    limit: {
      schema: { type: 'integer', minimum: 1, maximum: 200, default: 25 },
      description: 'Maximum rows per direction page (1 to 200, default 25)',
    },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'Node summary, POV, combined type counts, tagCount, hasAuthor, and independently paged out/in buckets with neighbor classification',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'types', 'tagCount', 'hasAuthor', 'out', 'in'],
      properties: {
        node: R.NODE,
        pov: R.POV,
        types: {
          type: 'array',
          items: {
            type: 'object',
            required: ['type', 'count', 'out', 'in'],
            properties: {
              type: { type: 'string' },
              count: { type: 'integer', minimum: 0 },
              out: { type: 'integer', minimum: 0 },
              in: { type: 'integer', minimum: 0 },
            },
          },
        },
        tagCount: { type: 'integer', minimum: 0 },
        hasAuthor: { type: 'boolean' },
        out: BUCKET,
        in: BUCKET,
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const key = inputs.node;
    const limit = inputs.limit;
    const outOffsetAsked = inputs.outOffset || 0;
    const inOffsetAsked = inputs.inOffset || 0;
    const typesFilter = Array.isArray(inputs.types) && inputs.types.length > 0 ? [...new Set(inputs.types)] : null;
    const read = (cypher, params) => graph.read(cypher, params);

    const pov = await R.resolvePov(read, inputs.pov);
    const trustParams = R.trustParams(pov);

    // S1: node lookup
    const found = await read(
      `MATCH (n:TapestryNode {tapestryKey: $key})
       WHERE NOT n:GraphChange
       RETURN ${R.nodeColumns('n')}`,
      { key },
    );
    if (!found.length) {
      throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}.`, { input: 'node' });
    }
    const node = R.nodeOf(found[0], pov.own);

    // S2: tagCount and hasAuthor
    const metaRows = await read(
      `MATCH (x:TapestryNode {tapestryKey: $key})
       OPTIONAL MATCH (x)-[:HAS_TAG]->(t:NostrEventTag)
       RETURN count(DISTINCT t) AS tagCount, EXISTS { MATCH ()-[:AUTHORS]->(x) } AS hasAuthor`,
      { key },
    );
    const tagCount = metaRows.length ? asCount(metaRows[0].tagCount) : 0;
    const hasAuthor = metaRows.length ? Boolean(metaRows[0].hasAuthor) : false;

    // S3: combined type counts per direction
    const [outTypeRows, inTypeRows] = await Promise.all([
      read(countTypesStatement('out'), { key, ...trustParams }),
      read(countTypesStatement('in'), { key, ...trustParams }),
    ]);

    const typeMap = new Map();
    let outTotal = 0;
    let inTotal = 0;
    for (const r of outTypeRows) {
      const c = asCount(r.count);
      outTotal += c;
      typeMap.set(r.type, { type: r.type, count: c, out: c, in: 0 });
    }
    for (const r of inTypeRows) {
      const c = asCount(r.count);
      inTotal += c;
      const cur = typeMap.get(r.type) || { type: r.type, count: 0, out: 0, in: 0 };
      cur.in = c;
      cur.count = cur.out + c;
      typeMap.set(r.type, cur);
    }
    const summaryTypes = [...typeMap.values()].sort((a, b) => typeOrder(a.type, b.type));
    const chosenSet = typesFilter ? new Set(typesFilter) : null;
    const outMatchedEst = summaryTypes.reduce((sum, t) => sum + (!chosenSet || chosenSet.has(t.type) ? t.out : 0), 0);
    const inMatchedEst = summaryTypes.reduce((sum, t) => sum + (!chosenSet || chosenSet.has(t.type) ? t.in : 0), 0);

    // S4: page each direction when matched > 0
    const runPage = async (direction, matchedEst, offsetAsked) => {
      if (matchedEst === 0) return { matched: 0, offset: 0, rows: [] };
      const params = { key, types: typesFilter, offset: offsetAsked, ...trustParams };
      const rows = await read(pageStatement(direction, limit, params), params);
      if (!rows.length) return { matched: 0, offset: 0, rows: [] };
      return {
        matched: asCount(rows[0].matched),
        offset: asCount(rows[0].pageStart),
        rows: Array.isArray(rows[0].page) ? rows[0].page : [],
      };
    };

    const [outPage, inPage] = await Promise.all([
      runPage('out', outMatchedEst, outOffsetAsked),
      runPage('in', inMatchedEst, inOffsetAsked),
    ]);

    // S5: bounded neighbor classification for at most 2 * limit page neighbors
    const T = types();
    const kinds = await classifyNeighbors(read, [...outPage.rows, ...inPage.rows], T);

    const buildRows = (direction, rawRows) => rawRows.map((r) => {
      const cls = kinds.get(r.tapestryKey) || { kind: 'outside', isWord: false };
      return {
        type: r.type,
        direction,
        from: direction === 'out' ? key : r.tapestryKey,
        to: direction === 'out' ? r.tapestryKey : key,
        node: {
          ...R.nodeOf(r, pov.own),
          workedOutName: typeof r.workedOutName === 'string' && r.workedOutName !== '' ? r.workedOutName : null,
          kind: cls.kind,
          isWord: cls.isWord,
        },
      };
    });

    return {
      node,
      pov,
      types: summaryTypes,
      tagCount,
      hasAuthor,
      out: {
        total: outTotal,
        matched: outPage.matched,
        offset: outPage.offset,
        relationships: buildRows('out', outPage.rows),
      },
      in: {
        total: inTotal,
        matched: inPage.matched,
        offset: inPage.offset,
        relationships: buildRows('in', inPage.rows),
      },
    };
  },
};
