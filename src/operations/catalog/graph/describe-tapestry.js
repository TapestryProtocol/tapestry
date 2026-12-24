'use strict';
/**
 * graph describe-tapestry: a tapestry's details, its member concepts, every node it holds with `inBy` provenance
 * (`tapestry-list`, `concept-graph`, `class-thread`), missing listed entries, stored label summary, and its scoped
 * picture (catalog §1; story tapestry-explorer-search-tapestries #4; ADR tapestry-explorer-search-tapestries/0005
 * Decision 1). A read: opens no write transaction and writes nothing (`D3`).
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { types, countElements } = require('./_walk');
const { headersByKey } = require('./_concepts');
const { countParts, placementGraph, placementOf, conceptOrder } = require('./_conceptParts');
const { PLACEHOLDER } = require('../../brain-rules/r1');
const { WORDS, MONTHS, fill } = require('../../../lib/explorerWords');
const pictureOp = require('./picture');
const {
  UNKNOWN_TAPESTRY,
  HEADER_LABELS,
  descriptionTagsOf,
  readTapestryScope,
  nameOrder,
  byCode,
  text,
  conceptsOf,
  isReachedWord,
} = require('./_tapestry');

const { W7 } = WORDS;
const { KINDS, openKind } = require('./_nodeRows');
const FROM_FACTS = KINDS.slice(0, 4);
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);

function formatUtcDate(at) {
  if (typeof at !== 'string' || at.length < 16) return null;
  const monthIdx = Number.parseInt(at.slice(5, 7), 10) - 1;
  const month = MONTHS[monthIdx];
  const day = Number.parseInt(at.slice(8, 10), 10);
  if (!month || !Number.isFinite(day)) return null;
  return `${day} ${month} ${at.slice(0, 4)}, ${at.slice(11, 16)} UTC`;
}

function workedNameOf(kind, name, { operation, at, author, named }) {
  if (name !== null) return null;
  if (kind === 'change-entry' && typeof operation === 'string' && operation !== '') {
    const date = formatUtcDate(at);
    if (date) return fill(W7[2], { operation, date });
  }
  if (kind === 'person-node' && typeof author === 'string' && author.length >= 8) {
    return fill(W7[3], { '8 characters': author.slice(0, 8) });
  }
  if (kind === 'placeholder' && typeof named === 'string' && named !== '') {
    return fill(W7[4], { name: named });
  }
  return null;
}

function nodeSortOrder(a, b) {
  const grp = (row) => (row.name !== null ? 0 : row.workedOutName !== null ? 1 : 2);
  const ga = grp(a);
  const gb = grp(b);
  if (ga !== gb) return ga - gb;
  const shownA = a.name !== null ? a.name : (a.workedOutName || '');
  const shownB = b.name !== null ? b.name : (b.workedOutName || '');
  const k1a = a.name === null && a.workedOutName !== null && a.kind === 'change-entry'
    ? (a._operation || '').toLowerCase()
    : shownA.toLowerCase();
  const k1b = b.name === null && b.workedOutName !== null && b.kind === 'change-entry'
    ? (b._operation || '').toLowerCase()
    : shownB.toLowerCase();
  const k2a = a.name === null && a.workedOutName !== null && a.kind === 'change-entry'
    ? (a._operation || '')
    : shownA;
  const k2b = b.name === null && b.workedOutName !== null && b.kind === 'change-entry'
    ? (b._operation || '')
    : shownB;
  return byCode(k1a, k1b)
    || byCode(k2a, k2b)
    || byCode(a._at || '', b._at || '')
    || byCode(a.tapestryKey, b.tapestryKey);
}

const REF = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string' },
    name: { type: 'string', nullable: true },
  },
};

const TAPESTRY_CONCEPT = {
  type: 'object',
  required: [...R.NODE.required, 'names', 'hasSuperset', 'description', 'counts', 'placement'],
  properties: {
    ...R.NODE.properties,
    names: {
      type: 'object',
      required: ['singular', 'plural'],
      properties: {
        singular: { type: 'string', nullable: true },
        plural: { type: 'string', nullable: true },
      },
    },
    hasSuperset: { type: 'boolean' },
    description: { type: 'string', nullable: true },
    counts: {
      type: 'object',
      required: ['sets', 'properties', 'elements', 'leftOut'],
      properties: {
        sets: { type: 'integer', minimum: 0 },
        properties: { type: 'integer', minimum: 0 },
        elements: { type: 'integer', minimum: 0 },
        leftOut: { type: 'integer', minimum: 0 },
      },
    },
    placement: {
      type: 'object',
      required: ['reading', 'chain', 'steps'],
      properties: {
        reading: { type: 'string' },
        chain: { type: 'array', items: REF },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            required: ['superset', 'set'],
            properties: { superset: REF, set: REF },
          },
        },
      },
    },
  },
};

const TAPESTRY_NODE_ROW = {
  type: 'object',
  required: [...R.NODE.required, 'labels', 'kind', 'workedOutName', 'concepts', 'description', 'inBy'],
  properties: {
    ...R.NODE.properties,
    labels: { type: 'array', items: { type: 'string' } },
    kind: { type: 'string', enum: KINDS },
    workedOutName: { type: 'string', nullable: true },
    concepts: { type: 'array', items: REF },
    description: { type: 'string', nullable: true },
    inBy: { type: 'string', enum: ['tapestry-list', 'concept-graph', 'class-thread'] },
  },
};

module.exports = {
  group: 'graph',
  name: 'describe-tapestry',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Describe a tapestry: its header, member concepts, held nodes with `inBy` provenance, missing listed entries, stored labels, and scoped concept picture',
  description: [
    'Reads a single tapestry by `tapestry` (`tapestryKey`) under `pov` (`everyone` or `owner`) without writing anything.',
    'Resolves the tapestry node (`tapestry`) and everything the tapestry holds: the nodes its own list names (`tapestry-list`), each member concept\'s core roles, property tree, and owned graphs including further graphs named in `coreNodesGraph` (`concept-graph`), and each member concept\'s class thread to any depth (`class-thread`), excluding tag nodes and change entries.',
    '`concepts` lists only kept concept headers directly listed by the tapestry\'s own `graph.nodes`, with `names`, `hasSuperset`, `description`, `counts`, and `placement` matching `graph list-concepts` (plus top-level `word` and `wordKey` for linking the concept word).',
    '`nodes` lists every held node in name order with its labels, kind, worked-out name, B11-ordered `concepts`, description, and `inBy` provenance; `missing` lists `{ slug, uuid }` entries from the tapestry\'s list that this graph does not hold; `labels` summarises `{ label, count }` across held nodes; `picture` filters `graph picture` to the tapestry\'s member concepts and marks each join item with `inTapestry` (`X187`) from the tapestry\'s own `graph.relationships`.',
  ].join('\n\n'),
  inputs: {
    tapestry: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "The tapestry node's tapestryKey" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'Tapestry metadata, member concepts, held nodes, missing listed nodes, label counts, and scoped concept picture',
    schema: {
      type: 'object',
      required: ['pov', 'tapestry', 'word', 'wordKey', 'concepts', 'nodes', 'missing', 'labels', 'picture'],
      properties: {
        pov: R.POV,
        tapestry: {
          type: 'object',
          required: [...R.NODE.required, 'description'],
          properties: {
            ...R.NODE.properties,
            description: { type: 'string', nullable: true },
          },
        },
        word: { type: 'string', nullable: true },
        wordKey: { type: 'string', nullable: true },
        concepts: { type: 'array', items: TAPESTRY_CONCEPT },
        nodes: { type: 'array', items: TAPESTRY_NODE_ROW },
        missing: {
          type: 'array',
          items: {
            type: 'object',
            required: ['slug', 'uuid'],
            properties: {
              slug: { type: 'string', nullable: true },
              uuid: { type: 'string', nullable: true },
            },
          },
        },
        labels: {
          type: 'array',
          items: {
            type: 'object',
            required: ['label', 'count'],
            properties: {
              label: { type: 'string' },
              count: { type: 'integer', minimum: 1 },
            },
          },
        },
        picture: pictureOp.result.schema,
      },
    },
  },
  refusals: [UNKNOWN_TAPESTRY, R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const trust = R.trustParams(pov);
    const T = types();
    const scope = await readTapestryScope(read, inputs.tapestry, pov);

    const placed = await placementGraph(read);
    const wordKey = placed.wordKey || null;

    // 1. Member concepts (strictly concept headers named in the tapestry's own graph.nodes).
    const concepts = [];
    if (scope.memberHeaderKeys.length) {
      const headerRows = await read(
        `UNWIND $keys AS k
         MATCH (h:TapestryNode {tapestryKey: k})
         WHERE h:ConceptHeader OR h:ListHeader
         RETURN ${R.nodeColumns('h')},
                EXISTS { MATCH (h)-[:${T.INIT}]->(:Superset) } AS hasSuperset`,
        { keys: scope.memberHeaderKeys },
      );
      const describedHeaders = new Map((await headersByKey(read, scope.memberHeaderKeys)).map((h) => [h.key, h]));
      for (const row of headerRows) {
        const h = describedHeaders.get(row.tapestryKey);
        const parts = await countParts(read, row.tapestryKey);
        const els = await countElements(read, T, { fromConcept: true, direct: false }, { key: row.tapestryKey, ...trust });
        const c = R.nodeOf(row, pov.own);
        c.names = { singular: text(h && h.names.singular), plural: text(h && h.names.plural) };
        c.hasSuperset = row.hasSuperset === true;
        c.description = text(h && h.description);
        c.counts = {
          sets: parts.sets,
          properties: parts.properties,
          elements: els.kept,
          leftOut: Math.max(0, els.seen - els.kept),
        };
        c.placement = placementOf(row.tapestryKey, placed);
        concepts.push(c);
      }
      concepts.sort(nameOrder);
    }

    // 2. Held nodes in the tapestry (`inByMap`), sorted like `graph list-nodes`.
    const heldKeys = [...scope.inByMap.keys()];
    const rawNodeRows = heldKeys.length
      ? await read(
        `UNWIND $keys AS k
         MATCH (n:TapestryNode {tapestryKey: k})
         WHERE NOT n:NostrEventTag AND NOT n:GraphChange
         OPTIONAL MATCH (r)-[:REFERENCES]->(n)
         WITH n, coalesce(n.tapestryValue, n.name) AS stored,
           min(CASE WHEN valueType(coalesce(r.tapestryValue, r.name)) STARTS WITH 'STRING' AND coalesce(r.tapestryValue, r.name) <> '' THEN coalesce(r.tapestryValue, r.name) END) AS named,
           CASE WHEN n:GraphChange THEN 'change-entry' WHEN n:NostrUser THEN 'person-node' WHEN ${PLACEHOLDER} THEN 'placeholder' END AS factKind,
           labels(n) AS labels
         RETURN ${R.nodeColumns('n')}, labels, factKind,
           CASE WHEN factKind = 'person-node' THEN null WHEN valueType(stored) STARTS WITH 'STRING' AND stored <> '' THEN stored END AS cleanName,
           n.operation AS operation, n.at AS at, named`,
        { keys: heldKeys },
      )
      : [];

    const dedupedRows = [];
    const seenNodeKeys = new Set();
    for (const r of rawNodeRows) {
      if (typeof r.tapestryKey === 'string' && !seenNodeKeys.has(r.tapestryKey)) {
        seenNodeKeys.add(r.tapestryKey);
        dedupedRows.push(r);
      }
    }

    const openKeys = dedupedRows.filter((r) => !FROM_FACTS.includes(r.factKind)).map((r) => r.tapestryKey);
    const reachedConcepts = openKeys.length ? await conceptsOf(read, openKeys, T) : new Map();

    const describedNodes = await descriptionTagsOf(read, dedupedRows.map((r) => r.tapestryKey));
    const missingHeaderDesc = dedupedRows
      .filter((r) => !describedNodes.has(r.tapestryKey) && (r.labels || []).some((l) => HEADER_LABELS.includes(l)))
      .map((r) => r.tapestryKey);
    if (missingHeaderDesc.length) {
      for (const h of await headersByKey(read, missingHeaderDesc)) {
        const v = text(h.description);
        if (v !== null && !describedNodes.has(h.key)) describedNodes.set(h.key, v);
      }
    }

    const labelCounts = new Map();
    const sortableNodes = dedupedRows.map((r) => {
      const base = R.nodeOf({ ...r, name: r.cleanName }, pov.own);
      const sortedLabels = (Array.isArray(r.labels) ? r.labels.filter((l) => typeof l === 'string') : []).sort(labelOrder);
      for (const lbl of sortedLabels) {
        labelCounts.set(lbl, (labelCounts.get(lbl) || 0) + 1);
      }
      const isFact = FROM_FACTS.includes(r.factKind);
      let rowConcepts = [];
      const isWord = !isFact && isReachedWord(reachedConcepts, r.tapestryKey);
      if (isWord) {
        const list = reachedConcepts.get(r.tapestryKey) || [];
        const byKey = new Map(list.map((c) => [c.tapestryKey, { tapestryKey: c.tapestryKey, name: c.name }]));
        rowConcepts = list.length > 1 ? conceptOrder([...byKey.keys()], placed).map((k) => byKey.get(k)) : [...byKey.values()];
      }
      const kind = isFact ? r.factKind : openKind(isWord, r.labels);
      const workedOutName = isFact
        ? workedNameOf(kind, base.name, { operation: r.operation, at: r.at, author: base.author, named: r.named })
        // A value node's key is the value, as in graph list-nodes.
        : (base.name === null && sortedLabels.includes('TapestryValue') ? base.tapestryKey : null);
      return {
        ...base,
        labels: sortedLabels,
        kind,
        workedOutName,
        concepts: rowConcepts,
        description: describedNodes.get(r.tapestryKey) || null,
        inBy: scope.inByMap.get(r.tapestryKey) || 'class-thread',
        _operation: text(r.operation),
        _at: text(r.at),
      };
    });
    sortableNodes.sort(nodeSortOrder);
    const nodes = sortableNodes.map(({ _operation, _at, ...rest }) => rest);
    const labels = [...labelCounts.entries()]
      .sort((a, b) => labelOrder(a[0], b[0]))
      .map(([label, count]) => ({ label, count }));

    // 3. Picture: run `picture.js` under `pov`, then filter to `memberHeaderSet` + annotate `inTapestry`.
    const wholePic = await pictureOp.run({ pov: inputs.pov });
    const memberSet = scope.memberHeaderSet;
    const keptPairs = (wholePic.pairs || []).filter((p) => p && p.concept && memberSet.has(p.concept.tapestryKey));
    const leftOutConcepts = (wholePic.pairs || []).length - keptPairs.length;
    const keptRelationships = (wholePic.relationships || []).filter(
      (relRow) => memberSet.has(relRow.fromConcept) && memberSet.has(relRow.toConcept),
    );
    const keptJoins = (wholePic.joins || [])
      .filter((j) => Array.isArray(j.concepts) && j.concepts.length === 2 && memberSet.has(j.concepts[0]) && memberSet.has(j.concepts[1]))
      .map((j) => ({
        concepts: j.concepts,
        items: (j.items || []).map((item) => ({
          ...item,
          inTapestry: scope.listedRelSet.has(JSON.stringify([
            item.type,
            item.from && item.from.tapestryKey,
            item.to && item.to.tapestryKey,
          ])),
        })),
      }));

    const picture = {
      pov: wholePic.pov,
      kept: keptPairs.length,
      leftOut: wholePic.leftOut + Math.max(0, leftOutConcepts),
      pairs: keptPairs,
      relationships: keptRelationships,
      joins: keptJoins,
    };

    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      tapestry: scope.tapestry,
      word: wordKey,
      wordKey,
      concepts,
      nodes,
      missing: scope.missing,
      labels,
      picture,
    };
  },
};
