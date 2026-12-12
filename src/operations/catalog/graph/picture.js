'use strict';
/**
 * graph picture: every concept header in name order paired with its superset (or null for a lone header), its
 * own-concept enumerated properties, the solid class-thread relationships (IS_THE_CONCEPT_FOR, IS_A_SUPERSET_OF
 * between paired supersets, and direct HAS_ELEMENT from paired supersets to concept headers), and the cross-concept
 * joins (ENUMERATES into Property, ENUMERATES into JSONSchema, and nested set containment), from a point of view,
 * unpaged (story tapestry-explorer-search-tapestries #3; ADR tapestry-explorer-search-tapestries/0001 Decision 1).
 *
 * A read: it opens no write transaction, writes nothing, and signs nothing. Its point of view and node shape follow
 * src/operations/reads.js (C2 and C3). Every Cypher statement anchors its opening MATCH on ConceptHeader|ListHeader or
 * Superset so the read stays fast on multi-million-node graphs.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { nameOrder } = require('./_conceptParts');
const { rel } = require('./_concepts');

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const text = (x) => (typeof x === 'string' && x.length > 0 ? x : null);
const validKey = (k) => typeof k === 'string' && k.length > 0 && k !== '{}';

// ── Label-anchored Cypher statements (Decision 1) ──

/** 1. Every keyed concept header (ConceptHeader or ListHeader) with its trust verdict. */
const headersStatement = () => `MATCH (h:ConceptHeader|ListHeader)
     WHERE h:TapestryNode AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '' AND h.tapestryKey <> '{}'
     WITH DISTINCT h
     ${R.trust('h')}
     RETURN ${R.nodeColumns('h')}, counts`;

/** 2. Every kept superset linked from a kept concept header by class-thread initiation. */
const supersetsStatement = (T) => `MATCH (s:Superset)<-[:${T.INIT}]-(h:ConceptHeader|ListHeader)
     WHERE s:TapestryNode AND s.tapestryKey IS NOT NULL AND s.tapestryKey <> '' AND s.tapestryKey <> '{}'
       AND h.tapestryKey IN $headers
     WITH DISTINCT s, h.tapestryKey AS hKey
     ${R.trust('s', ['hKey'])}
     WHERE counts
     RETURN DISTINCT hKey, ${R.nodeColumns('s')}`;

/** 3. Every trusted class-thread propagation link reachable down from the paired supersets. */
const propagationStatement = (T) => `MATCH (s:Superset)-[:${T.PROP}*0..]->(a)
     WHERE s.tapestryKey IN $supersets
       AND a:TapestryNode AND a.tapestryKey IS NOT NULL AND a.tapestryKey <> '' AND a.tapestryKey <> '{}'
     WITH DISTINCT a
     ${R.trust('a')}
     WHERE counts
     MATCH (a)-[:${T.PROP}]->(b)
     WHERE b:TapestryNode AND b.tapestryKey IS NOT NULL AND b.tapestryKey <> '' AND b.tapestryKey <> '{}'
     WITH DISTINCT a, b
     ${R.trust('b', ['a'])}
     WHERE counts
     RETURN DISTINCT a.tapestryKey AS fromKey, coalesce(a.tapestryValue, a.name) AS fromName,
                     b.tapestryKey AS toKey, coalesce(b.tapestryValue, b.name) AS toName`;

/** 4. Direct HAS_ELEMENT links from paired supersets to kept concept headers. */
const headerElementsStatement = (T) => `MATCH (s:Superset)-[:${T.TERM}]->(h:ConceptHeader|ListHeader)
     WHERE s.tapestryKey IN $supersets AND h.tapestryKey IN $headers
     RETURN DISTINCT s.tapestryKey AS fromKey, h.tapestryKey AS toKey`;

/** 5. ENUMERATES links from paired supersets into trusted Property nodes of kept concepts. */
const propertyEnumsStatement = (T) => `MATCH (s:Superset)-[:${T.ENUM}]->(p:Property)-[:${T.MEMBER}*1..]->(pp:Property)-[:${T.PRIMARY}]->(h:ConceptHeader|ListHeader)
     WHERE s.tapestryKey IN $supersets
       AND h.tapestryKey IN $headers
       AND p:TapestryNode AND p.tapestryKey IS NOT NULL AND p.tapestryKey <> '' AND p.tapestryKey <> '{}'
     WITH DISTINCT s, p, h.tapestryKey AS targetConcept
     ${R.trust('p', ['s', 'targetConcept'])}
     WHERE counts
     RETURN DISTINCT s.tapestryKey AS fromKey, coalesce(s.tapestryValue, s.name) AS fromName,
                     p.tapestryKey AS toKey, coalesce(p.tapestryValue, p.name) AS toName,
                     targetConcept`;

/** 6. Firmware ENUMERATES links from paired supersets into trusted JSONSchema nodes of kept concepts. */
const schemaEnumsStatement = (T) => `MATCH (s:Superset)-[:${T.ENUM}]->(js:JSONSchema)-[:${T.SCHEMA}]->(h:ConceptHeader|ListHeader)
     WHERE s.tapestryKey IN $supersets
       AND h.tapestryKey IN $headers
       AND js:TapestryNode AND js.tapestryKey IS NOT NULL AND js.tapestryKey <> '' AND js.tapestryKey <> '{}'
     WITH DISTINCT s, js, h.tapestryKey AS targetConcept
     ${R.trust('js', ['s', 'targetConcept'])}
     WHERE counts
     RETURN DISTINCT s.tapestryKey AS fromKey, coalesce(s.tapestryValue, s.name) AS fromName,
                     js.tapestryKey AS toKey, coalesce(js.tapestryValue, js.name) AS toName,
                     targetConcept`;

// ── Ownership walk over class-thread propagation edges ──

/**
 * Assign each set node reached from paired supersets to its owning concept(s) by minimum depth down T.PROP without
 * passing through another concept's paired superset. Paired supersets stay owned exclusively by their own concept(s)
 * at depth 0, so propagation stops at paired superset boundaries.
 */
function computeSetOwners(supersetOwners, propRows) {
  const outgoing = new Map();
  for (const r of propRows) {
    if (!validKey(r.fromKey) || !validKey(r.toKey)) continue;
    if (!outgoing.has(r.fromKey)) outgoing.set(r.fromKey, []);
    outgoing.get(r.fromKey).push(r.toKey);
  }

  const depth = new Map();
  const owners = new Map();
  const queue = [];

  for (const [supKey, concepts] of supersetOwners) {
    depth.set(supKey, 0);
    owners.set(supKey, new Set(concepts));
    queue.push(supKey);
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const curDepth = depth.get(cur);
    const curOwners = owners.get(cur);
    const nextList = outgoing.get(cur);
    if (!nextList) continue;
    for (const nxt of nextList) {
      if (supersetOwners.has(nxt)) continue;
      const nextDepth = curDepth + 1;
      const seenDepth = depth.get(nxt);
      if (seenDepth === undefined) {
        depth.set(nxt, nextDepth);
        owners.set(nxt, new Set(curOwners));
        queue.push(nxt);
      } else if (seenDepth === nextDepth) {
        const target = owners.get(nxt);
        for (const c of curOwners) target.add(c);
      }
    }
  }

  return owners;
}

// ── Result schema ──

const NODE_REF = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string', description: "The node's tapestryKey" },
    name: { type: 'string', nullable: true, description: "The node's name; null when it has none" },
  },
};

const OWN_PROPERTY = {
  type: 'object',
  required: ['tapestryKey', 'name', 'superset'],
  properties: {
    tapestryKey: { type: 'string', description: "The property node's tapestryKey" },
    name: { type: 'string', nullable: true, description: "The property node's name; null when it has none" },
    superset: { type: 'string', description: "The paired superset's tapestryKey that enumerates this property" },
  },
};

const PAIR = {
  type: 'object',
  required: ['concept', 'superset', 'ownProperties'],
  description: 'A concept header paired with its first kept superset (or null when it has none) and its own-concept enumerated properties',
  properties: {
    concept: R.NODE,
    superset: { ...R.NODE, nullable: true, description: 'The first kept superset linked from this concept header in name order; null for a lone concept header' },
    ownProperties: {
      type: 'array',
      description: "Kept property nodes of this concept enumerated by this concept's own paired superset, in name order",
      items: OWN_PROPERTY,
    },
  },
};

const PICTURE_RELATIONSHIP = {
  type: 'object',
  required: ['type', 'from', 'to', 'fromConcept', 'toConcept'],
  description: 'A solid class-thread relationship drawn in the picture',
  properties: {
    type: { type: 'string', description: 'The relationship type name' },
    from: { type: 'string', description: 'The tapestryKey of the node the relationship runs from' },
    to: { type: 'string', description: 'The tapestryKey of the node the relationship runs to' },
    fromConcept: { type: 'string', description: 'The tapestryKey of the source concept header' },
    toConcept: { type: 'string', description: 'The tapestryKey of the target concept header' },
  },
};

const JOIN_ITEM = {
  type: 'object',
  required: ['kind', 'type', 'from', 'to', 'fromConcept', 'toConcept'],
  description: 'One underlying relationship joining two distinct concepts',
  properties: {
    kind: { type: 'string', enum: ['property', 'schema', 'set'], description: 'Whether the join runs through a property enumeration (property), a JSON Schema enumeration (schema), or nested set containment (set)' },
    type: { type: 'string', description: 'The relationship type name' },
    from: NODE_REF,
    to: NODE_REF,
    fromConcept: { type: 'string', description: 'The tapestryKey of the source concept header' },
    toConcept: { type: 'string', description: 'The tapestryKey of the target concept header' },
  },
};

const JOIN = {
  type: 'object',
  required: ['concepts', 'items'],
  description: 'An unordered pair of distinct concepts joined through a property, a JSON Schema, or a nested set',
  properties: {
    concepts: {
      type: 'array',
      minItems: 2,
      maxItems: 2,
      items: { type: 'string' },
      description: 'The two concept headers by tapestryKey, ordered by their positions in pairs',
    },
    items: {
      type: 'array',
      description: 'The underlying cross-concept relationships that form this join, sorted by kind, type, from key and to key',
      items: JOIN_ITEM,
    },
  },
};

module.exports = {
  group: 'graph',
  name: 'picture',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "The graph's concept-level picture: concept-and-superset pairs, solid class-thread relationships and cross-concept joins",
  description: [
    "Every keyed concept header of the graph in name order, paired with its superset (or null for a lone concept header), together with its own-concept enumerated properties, the solid class-thread relationships between concept pairs, and the cross-concept joins. A concept header is a TapestryNode labelled ConceptHeader or ListHeader whose tapestryKey is text other than '' and the placeholder {}. Supersets whose concept header is absent from the kept headers are omitted.",
    "Read from a point of view: the owner's by default, or `pov=everyone` for every author's claims. From the owner's point of view, a node counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF. `kept` and `leftOut` count the keyed concept headers kept and left out by `pov`.",
    "`pairs` lists each kept concept in name order (A to Z without case, then as written, then tapestryKey, unnamed headers last) with its `concept`, its first kept `superset` in name order (or null), and its `ownProperties` (kept properties of that concept enumerated by its own paired superset). `relationships` lists the solid edges sorted by type, from key and to key: IS_THE_CONCEPT_FOR inside each pair, IS_A_SUPERSET_OF directly between two distinct pairs' supersets, and direct HAS_ELEMENT from a paired superset to any kept concept header. `joins` lists each unordered pair of distinct concepts (ordered by position in `pairs`) connected by ENUMERATES into a kept Property or JSONSchema node or by nested set-in-set containment across concepts, carrying the underlying `items`.",
    'Not paged: a graph holds tens to hundreds of concepts, so one answer holds the whole concept-level picture. Every query anchors on ConceptHeader, ListHeader or Superset so the read stays fast on large graphs.',
  ].join('\n\n'),
  inputs: {
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The whole concept-level picture: `pov`, `kept`, `leftOut`, `pairs`, `relationships` and `joins`',
    schema: {
      type: 'object',
      required: ['pov', 'kept', 'leftOut', 'pairs', 'relationships', 'joins'],
      properties: {
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many keyed concept headers the point of view kept' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many keyed concept headers the point of view left out' },
        pairs: { type: 'array', items: PAIR, description: 'Every kept concept header in name order, paired with its superset and own-concept enumerated properties' },
        relationships: { type: 'array', items: PICTURE_RELATIONSHIP, description: 'Solid class-thread relationships (IS_THE_CONCEPT_FOR, IS_A_SUPERSET_OF between paired supersets, and direct HAS_ELEMENT to kept concept headers)' },
        joins: { type: 'array', items: JOIN, description: 'Cross-concept joins through Property enumerations, JSONSchema enumerations, or nested set containment' },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const povAnswer = { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored };
    const trust = R.trustParams(pov);

    // 1. Keyed concept headers
    const headerRows = await read(headersStatement(), trust);
    const seenHeaders = new Map();
    for (const row of headerRows) {
      if (!validKey(row.tapestryKey)) continue;
      const existing = seenHeaders.get(row.tapestryKey);
      if (existing) {
        if (row.counts === true) existing.counts = true;
      } else {
        seenHeaders.set(row.tapestryKey, { node: R.nodeOf(row, pov.own), counts: row.counts === true });
      }
    }
    const keptHeaders = [...seenHeaders.values()]
      .filter((entry) => entry.counts)
      .map((entry) => entry.node)
      .sort(nameOrder);
    const seen = seenHeaders.size;
    const kept = keptHeaders.length;
    const leftOut = Math.max(0, seen - kept);

    if (kept === 0) {
      return { pov: povAnswer, kept: 0, leftOut, pairs: [], relationships: [], joins: [] };
    }

    const T = rel();
    const headerKeys = keptHeaders.map((h) => h.tapestryKey);

    // 2. Paired supersets
    const supRows = await read(supersetsStatement(T), { ...trust, headers: headerKeys });
    const supersetsByHeader = new Map();
    for (const row of supRows) {
      if (!validKey(row.hKey) || !validKey(row.tapestryKey)) continue;
      if (!supersetsByHeader.has(row.hKey)) supersetsByHeader.set(row.hKey, new Map());
      const bySup = supersetsByHeader.get(row.hKey);
      if (!bySup.has(row.tapestryKey)) bySup.set(row.tapestryKey, R.nodeOf(row, pov.own));
    }

    const pairs = [];
    const pairByConcept = new Map();
    const conceptIndex = new Map();
    const supersetOwners = new Map();
    const relMap = new Map();

    const addRel = (entry) => {
      const id = `${entry.type}\u0000${entry.from}\u0000${entry.to}\u0000${entry.fromConcept}\u0000${entry.toConcept}`;
      if (!relMap.has(id)) relMap.set(id, entry);
    };

    for (let i = 0; i < keptHeaders.length; i++) {
      const concept = keptHeaders[i];
      const cands = supersetsByHeader.has(concept.tapestryKey)
        ? [...supersetsByHeader.get(concept.tapestryKey).values()].sort(nameOrder)
        : [];
      const superset = cands.length ? cands[0] : null;
      const pair = { concept, superset, ownProperties: [] };
      pairs.push(pair);
      pairByConcept.set(concept.tapestryKey, pair);
      conceptIndex.set(concept.tapestryKey, i);
      if (superset) {
        if (!supersetOwners.has(superset.tapestryKey)) supersetOwners.set(superset.tapestryKey, []);
        supersetOwners.get(superset.tapestryKey).push(concept.tapestryKey);
        addRel({
          type: T.INIT,
          from: concept.tapestryKey,
          to: superset.tapestryKey,
          fromConcept: concept.tapestryKey,
          toConcept: concept.tapestryKey,
        });
      }
    }

    const supersetKeys = [...supersetOwners.keys()];
    if (supersetKeys.length === 0) {
      return { pov: povAnswer, kept, leftOut, pairs, relationships: [], joins: [] };
    }

    // Helper for collecting deduplicated join items keyed by unordered concept pair in pairs order.
    const joinMap = new Map();
    const addJoinItem = (conceptA, conceptB, item) => {
      if (conceptA === conceptB) return;
      const idxA = conceptIndex.get(conceptA);
      const idxB = conceptIndex.get(conceptB);
      if (idxA === undefined || idxB === undefined) return;
      const first = idxA < idxB ? conceptA : conceptB;
      const second = idxA < idxB ? conceptB : conceptA;
      const pairId = `${first}\u0000${second}`;
      if (!joinMap.has(pairId)) joinMap.set(pairId, { concepts: [first, second], items: new Map() });
      const itemId = `${item.kind}\u0000${item.type}\u0000${item.from.tapestryKey}\u0000${item.to.tapestryKey}\u0000${item.fromConcept}\u0000${item.toConcept}`;
      const bucket = joinMap.get(pairId).items;
      if (!bucket.has(itemId)) bucket.set(itemId, item);
    };

    // 3. Class-thread set propagation
    const propRows = await read(propagationStatement(T), { ...trust, supersets: supersetKeys });
    const setOwners = computeSetOwners(supersetOwners, propRows);
    for (const row of propRows) {
      if (!validKey(row.fromKey) || !validKey(row.toKey)) continue;
      const fromIsSup = supersetOwners.has(row.fromKey);
      const toIsSup = supersetOwners.has(row.toKey);
      if (fromIsSup && toIsSup) {
        for (const aConcept of supersetOwners.get(row.fromKey)) {
          for (const bConcept of supersetOwners.get(row.toKey)) {
            if (aConcept !== bConcept) {
              addRel({
                type: T.PROP,
                from: row.fromKey,
                to: row.toKey,
                fromConcept: aConcept,
                toConcept: bConcept,
              });
            }
          }
        }
      } else {
        const aOwners = setOwners.get(row.fromKey);
        const bOwners = setOwners.get(row.toKey);
        if (!aOwners || !bOwners) continue;
        for (const aConcept of aOwners) {
          for (const bConcept of bOwners) {
            if (aConcept === bConcept) continue;
            addJoinItem(aConcept, bConcept, {
              kind: 'set',
              type: T.PROP,
              from: { tapestryKey: row.fromKey, name: text(row.fromName) },
              to: { tapestryKey: row.toKey, name: text(row.toName) },
              fromConcept: aConcept,
              toConcept: bConcept,
            });
          }
        }
      }
    }

    // 4. Direct HAS_ELEMENT from paired supersets to kept concept headers
    const elemRows = await read(headerElementsStatement(T), { supersets: supersetKeys, headers: headerKeys });
    for (const row of elemRows) {
      if (!validKey(row.fromKey) || !validKey(row.toKey)) continue;
      for (const fromConcept of supersetOwners.get(row.fromKey) || []) {
        addRel({
          type: T.TERM,
          from: row.fromKey,
          to: row.toKey,
          fromConcept,
          toConcept: row.toKey,
        });
      }
    }

    // 5. ENUMERATES into Property nodes
    const ownPropsByConcept = new Map();
    const propEnumRows = await read(propertyEnumsStatement(T), { ...trust, supersets: supersetKeys, headers: headerKeys });
    for (const row of propEnumRows) {
      if (!validKey(row.fromKey) || !validKey(row.toKey) || !validKey(row.targetConcept)) continue;
      for (const sourceConcept of supersetOwners.get(row.fromKey) || []) {
        if (sourceConcept === row.targetConcept) {
          if (!ownPropsByConcept.has(sourceConcept)) ownPropsByConcept.set(sourceConcept, new Map());
          const props = ownPropsByConcept.get(sourceConcept);
          if (!props.has(row.toKey)) {
            props.set(row.toKey, {
              tapestryKey: row.toKey,
              name: text(row.toName),
              superset: row.fromKey,
            });
          }
        } else {
          addJoinItem(sourceConcept, row.targetConcept, {
            kind: 'property',
            type: T.ENUM,
            from: { tapestryKey: row.fromKey, name: text(row.fromName) },
            to: { tapestryKey: row.toKey, name: text(row.toName) },
            fromConcept: sourceConcept,
            toConcept: row.targetConcept,
          });
        }
      }
    }

    for (const [conceptKey, props] of ownPropsByConcept) {
      const pair = pairByConcept.get(conceptKey);
      if (pair) pair.ownProperties = [...props.values()].sort(nameOrder);
    }

    // 6. Firmware ENUMERATES into JSONSchema nodes
    const schemaEnumRows = await read(schemaEnumsStatement(T), { ...trust, supersets: supersetKeys, headers: headerKeys });
    for (const row of schemaEnumRows) {
      if (!validKey(row.fromKey) || !validKey(row.toKey) || !validKey(row.targetConcept)) continue;
      for (const sourceConcept of supersetOwners.get(row.fromKey) || []) {
        if (sourceConcept === row.targetConcept) continue;
        addJoinItem(sourceConcept, row.targetConcept, {
          kind: 'schema',
          type: T.ENUM,
          from: { tapestryKey: row.fromKey, name: text(row.fromName) },
          to: { tapestryKey: row.toKey, name: text(row.toName) },
          fromConcept: sourceConcept,
          toConcept: row.targetConcept,
        });
      }
    }

    const relationships = [...relMap.values()].sort(
      (a, b) => byCode(a.type, b.type)
        || byCode(a.from, b.from)
        || byCode(a.to, b.to)
        || byCode(a.fromConcept, b.fromConcept)
        || byCode(a.toConcept, b.toConcept),
    );

    const joins = [...joinMap.values()]
      .sort(
        (a, b) => conceptIndex.get(a.concepts[0]) - conceptIndex.get(b.concepts[0])
          || conceptIndex.get(a.concepts[1]) - conceptIndex.get(b.concepts[1]),
      )
      .map((entry) => ({
        concepts: entry.concepts,
        items: [...entry.items.values()].sort(
          (a, b) => byCode(a.kind, b.kind)
            || byCode(a.type, b.type)
            || byCode(a.from.tapestryKey, b.from.tapestryKey)
            || byCode(a.to.tapestryKey, b.to.tapestryKey)
            || byCode(a.fromConcept, b.fromConcept)
            || byCode(a.toConcept, b.toConcept),
        ),
      }));

    return { pov: povAnswer, kept, leftOut, pairs, relationships, joins };
  },
};
