'use strict';
/**
 * Tapestry membership and list parsing for Explorer tapestry reads (`describe-tapestry` and `search-explorer`; and
 * `concept-integration`, which reads the tapestry's own list alone, through `readTapestryMembers`).
 * Reads Neo4j and resolved JSON tags only; opens no write transaction and writes nothing (D3).
 *
 * A tapestry holds (`inBy` precedence `'tapestry-list' > 'concept-graph' > 'class-thread'`):
 *   1. `'tapestry-list'`: kept non-placeholder nodes named in the tapestry's `graph.nodes` list.
 *   2. `'concept-graph'`: each member concept's core roles, property tree, and `graph.nodes` listed in its
 *      `conceptGraph`, `coreNodesGraph`, `propertyTreeGraph`, and any further graph named in `coreNodesGraph`.
 *   3. `'class-thread'`: each member concept's superset/sets and elements walked to any depth through its class thread,
 *      with no tag node.
 */

const R = require('../../reads');
const { refusal } = require('../../refusal');
const { types, pageOf, conceptsOf, isReachedWord, asCount } = require('./_walk');
const { rel } = require('./_concepts');
const { setsWalk, propertiesWalk, coreRoles, nameOrder } = require('./_conceptParts');
const { jsonOf, listed, isBarePlaceholder } = require('../export/_scope');

const CHUNK = 200;
const GRAPH_ROLES = Object.freeze(['conceptGraph', 'coreNodesGraph', 'propertyTreeGraph']);
const HEADER_LABELS = Object.freeze(['ConceptHeader', 'ListHeader']);
const PRECEDENCE = Object.freeze({ 'tapestry-list': 0, 'concept-graph': 1, 'class-thread': 2 });

const UNKNOWN_TAPESTRY = Object.freeze({
  code: 'unknown-node',
  status: 404,
  when: 'A tapestry that names no node of the graph (a change entry is not one)',
});

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const isKeyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const isPlaceholderRow = (r) => isBarePlaceholder(r);

const DESCRIPTIONS = `MATCH (n:TapestryNode)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE n.tapestryKey IN $keys AND t.type = 'description'
     RETURN n.tapestryKey AS key, t.value AS value`;

const RESOLVE_BY_UUID = `UNWIND $uuids AS u
     MATCH (n:TapestryNode {uuid: u})
     WHERE NOT n:NostrEventTag AND NOT n:GraphChange
       AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'
     ${R.trust('n', ['u'])}
     WHERE counts
     RETURN u AS uuid, n.tapestryKey AS tapestryKey, labels(n) AS labels, n.created_at AS created_at,
            n.name AS name, n.tapestryValue AS tapestryValue, n.content AS content,
            COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount`;

const NAMED_GRAPHS = `MATCH (n:TapestryNode)
     WHERE n.uuid IN $uuids AND NOT n:NostrEventTag AND NOT n:GraphChange
       AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'
     RETURN DISTINCT n.tapestryKey AS tapestryKey`;

const HELD_REL = `UNWIND $entries AS e
     MATCH (a:TapestryNode {uuid: e.fromAddress})-[r]->(b:TapestryNode {uuid: e.toAddress})
     WHERE type(r) = e.type
       AND NOT a:NostrEventTag AND NOT a:GraphChange AND NOT b:NostrEventTag AND NOT b:GraphChange
       AND a.tapestryKey IS NOT NULL AND a.tapestryKey <> '{}' AND b.tapestryKey IS NOT NULL AND b.tapestryKey <> '{}'
     RETURN DISTINCT a.tapestryKey AS fromKey, b.tapestryKey AS toKey, e.type AS type`;

function typeOf(slug) {
  const { relName } = require('../../../lib/installedFirmware');
  try { return relName(slug); } catch { return slug; }
}

/** A graph's listed relationship entries `{ type, fromAddress, toAddress }`, resolving `slug` within `graph.nodes`. */
function relEntriesOf(json) {
  const g = isObject(json) && isObject(json.graph) ? json.graph : null;
  if (!g || !Array.isArray(g.relationships)) return [];
  const bySlug = new Map();
  for (const n of Array.isArray(g.nodes) ? g.nodes : []) {
    if (isObject(n) && typeof n.slug === 'string' && text(n.uuid) && !bySlug.has(n.slug)) bySlug.set(n.slug, n.uuid);
  }
  const at = (end) => (!isObject(end) ? null : text(end.uuid) || (typeof end.slug === 'string' ? bySlug.get(end.slug) || null : null));
  const out = [];
  for (const x of g.relationships) {
    if (!isObject(x)) continue;
    const slug = isObject(x.relationshipType) ? text(x.relationshipType.slug) : null;
    const fromAddress = at(x.nodeFrom);
    const toAddress = at(x.nodeTo);
    if (slug && fromAddress && toAddress) out.push({ type: typeOf(slug), fromAddress, toAddress });
  }
  return out;
}

/** Pick the smallest description tag value per key, as `list-nodes.js` does. */
async function descriptionTagsOf(read, keys) {
  const described = new Map();
  if (!keys.length) return described;
  for (const r of await read(DESCRIPTIONS, { keys })) {
    const v = text(r.value);
    if (v !== null && typeof r.key === 'string' && (!described.has(r.key) || v < described.get(r.key))) {
      described.set(r.key, v);
    }
  }
  return described;
}

/** Resolve all keyed nodes in `setsWalk(T)` and `propertiesWalk(rels, 'p')` for a member concept. */
async function conceptStructuralKeys(read, T, rels, conceptKey) {
  const setRows = await read(
    `${setsWalk(T)}
     WITH DISTINCT s
     WHERE s.tapestryKey IS NOT NULL AND s.tapestryKey <> '{}' AND NOT s:NostrEventTag AND NOT s:GraphChange
     RETURN s.tapestryKey AS tapestryKey`,
    { key: conceptKey },
  );
  const propRows = await read(
    `${propertiesWalk(rels, 'p')}
     WITH DISTINCT p
     WHERE p.tapestryKey IS NOT NULL AND p.tapestryKey <> '{}' AND NOT p:NostrEventTag AND NOT p:GraphChange
     RETURN p.tapestryKey AS tapestryKey`,
    { key: conceptKey },
  );
  return {
    sets: setRows.map((r) => r.tapestryKey).filter(isKeyed),
    properties: propRows.map((r) => r.tapestryKey).filter(isKeyed),
  };
}

/** Walk a concept header's class thread elements via `_walk.js`'s `pageOf`. */
async function conceptElementKeys(read, T, trust, conceptKey) {
  const walk = { fromConcept: true, direct: false };
  const params = { key: conceptKey, ...trust };
  const out = [];
  for (let from = null; ;) {
    const rows = await read(pageOf(T, walk, CHUNK), { ...params, after: from });
    for (const r of rows) if (isKeyed(r.tapestryKey)) out.push(r.tapestryKey);
    if (rows.length < CHUNK) break;
    from = rows[rows.length - 1].tapestryKey;
  }
  return out;
}

function addInBy(inByMap, key, source) {
  if (!isKeyed(key)) return;
  const prev = inByMap.get(key);
  if (prev === undefined || PRECEDENCE[source] < PRECEDENCE[prev]) {
    inByMap.set(key, source);
  }
}

/**
 * A tapestry's own list under `pov` (ADR tapestry-explorer-concept-headers-only/0001 Decision 3): the first part of
 * `readTapestryScope`, and all that `graph concept-integration` reads of a tapestry. It walks no element of a member
 * concept, and refuses `UNKNOWN_TAPESTRY` for a key that names no node (or only a placeholder).
 * - `tapRow`: the tapestry node's row (`R.nodeColumns`, `labels`, `created_at`)
 * - `tapJson`: its stored JSON, or null
 * - `listedEntries`: `[{ uuid, slug }]` its `graph.nodes` lists, each uuid once
 * - `memberHeaderKeys`, `memberHeaderSet`: kept concept headers listed in the tapestry's own `graph.nodes`
 * - `missing`: `[{ slug, uuid }]` listed in `graph.nodes` but absent from Neo4j (or unkept/placeholder)
 * - `inByMap`: `Map<tapestryKey, 'tapestry-list'>`, each kept listed node
 */
async function readTapestryMembers(read, tapestryKey, pov) {
  const tapRows = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})
     WHERE NOT n:GraphChange AND NOT n:NostrEventTag
     RETURN ${R.nodeColumns('n')}, labels(n) AS labels, n.created_at AS created_at,
            n.name AS rawName, n.tapestryValue AS tapestryValue, n.content AS content,
            COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount`,
    { key: tapestryKey },
  );
  if (!tapRows.length || isPlaceholderRow({
    labels: tapRows[0].labels,
    created_at: tapRows[0].created_at,
    name: tapRows[0].rawName,
    tapestryValue: tapRows[0].tapestryValue,
    content: tapRows[0].content,
    tagCount: tapRows[0].tagCount,
  })) {
    throw refusal(UNKNOWN_TAPESTRY.code, `No node of this graph has the tapestryKey ${tapestryKey}, which tapestry names.`, { input: 'tapestry' });
  }
  const tapRow = tapRows[0];
  const trust = R.trustParams(pov);

  const stored = await jsonOf(read, [tapestryKey]);
  const tapJson = stored.get(tapestryKey) || null;

  const inByMap = new Map();
  const memberHeaderKeys = [];
  const memberHeaderSet = new Set();
  const missing = [];

  // 1. Tapestry's own graph.nodes -> 'tapestry-list' + member headers + missing entries.
  const rawNodes = isObject(tapJson) && isObject(tapJson.graph) && Array.isArray(tapJson.graph.nodes)
    ? tapJson.graph.nodes
    : [];
  const listedEntries = [];
  const seenUuids = new Set();
  for (const entry of rawNodes) {
    if (typeof entry === 'string' && text(entry)) {
      if (!seenUuids.has(entry)) {
        seenUuids.add(entry);
        listedEntries.push({ uuid: entry, slug: entry });
      }
    } else if (isObject(entry)) {
      const uuid = text(entry.uuid);
      const slug = text(entry.slug) || uuid;
      if (uuid && !seenUuids.has(uuid)) {
        seenUuids.add(uuid);
        listedEntries.push({ uuid, slug });
      } else if (!uuid && slug) {
        missing.push({ slug, uuid: null });
      }
    }
  }

  const resolvedByUuid = new Map();
  if (listedEntries.length) {
    const uuids = listedEntries.map((e) => e.uuid);
    for (const r of await read(RESOLVE_BY_UUID, { uuids, ...trust })) {
      if (typeof r.uuid === 'string' && isKeyed(r.tapestryKey) && !isPlaceholderRow(r) && !resolvedByUuid.has(r.uuid)) {
        resolvedByUuid.set(r.uuid, r);
      }
    }
  }
  for (const entry of listedEntries) {
    const hit = resolvedByUuid.get(entry.uuid);
    if (!hit) {
      missing.push({ slug: entry.slug || entry.uuid, uuid: entry.uuid });
      continue;
    }
    addInBy(inByMap, hit.tapestryKey, 'tapestry-list');
    const labels = Array.isArray(hit.labels) ? hit.labels : [];
    if (labels.some((l) => HEADER_LABELS.includes(l)) && !memberHeaderSet.has(hit.tapestryKey)) {
      memberHeaderSet.add(hit.tapestryKey);
      memberHeaderKeys.push(hit.tapestryKey);
    }
  }

  return { tapRow, tapJson, listedEntries, memberHeaderKeys, memberHeaderSet, missing, inByMap };
}

/**
 * Resolve a tapestry node's full read scope under `pov`:
 * - `tapestry`: shaped node + `description`
 * - `memberHeaderKeys`: kept concept headers listed in the tapestry's own `graph.nodes`
 * - `missing`: `[{ slug, uuid }]` listed in `graph.nodes` but absent from Neo4j (or unkept/placeholder)
 * - `inByMap`: `Map<tapestryKey, 'tapestry-list' | 'concept-graph' | 'class-thread'>`
 * - `listedRelSet`: `Set<string>` (`JSON.stringify([type, fromKey, toKey])`) from the tapestry's own `graph.relationships`
 */
async function readTapestryScope(read, tapestryKey, pov) {
  // 1. The tapestry's node, its stored JSON and its own graph.nodes -> 'tapestry-list' + member headers + missing.
  const { tapRow, tapJson, memberHeaderKeys, memberHeaderSet, missing, inByMap } = await readTapestryMembers(read, tapestryKey, pov);
  const trust = R.trustParams(pov);
  const T = types();
  const rels = rel();

  const descMap = await descriptionTagsOf(read, [tapestryKey]);
  const tapDescription = descMap.get(tapestryKey)
    || (isObject(tapJson) && text(tapJson.description))
    || null;

  const tapestry = {
    ...R.nodeOf(tapRow, pov.own),
    description: tapDescription,
  };

  // 2. Each member concept's core roles, own graphs (including coreNodesGraph refs), property tree, sets, and elements.
  for (const hk of memberHeaderKeys) {
    const core = await coreRoles(read, hk);
    for (const row of core.rows) addInBy(inByMap, row.tapestryKey, 'concept-graph');

    const roleGraphKeys = core.rows.filter((r) => GRAPH_ROLES.includes(r.role)).map((r) => r.tapestryKey);
    const coreGraphKeys = core.rows.filter((r) => r.role === 'coreNodesGraph').map((r) => r.tapestryKey);
    const ownGraphStored = await jsonOf(read, roleGraphKeys);
    const namedUuids = new Set();

    for (const gk of roleGraphKeys) {
      const j = ownGraphStored.get(gk);
      if (j && isObject(j.graph)) {
        for (const u of listed(j.graph.nodes)) namedUuids.add(u);
        if (coreGraphKeys.includes(gk)) {
          for (const u of listed(j.graph.imports)) namedUuids.add(u);
        }
      }
    }

    // Further graphs referenced in coreNodesGraph (exact parity with list-concept-relationships.js).
    const furtherUuids = new Set();
    for (const cgKey of coreGraphKeys) {
      const j = ownGraphStored.get(cgKey);
      if (j && isObject(j.graph)) {
        for (const u of [...listed(j.graph.nodes), ...listed(j.graph.imports)]) furtherUuids.add(u);
      }
    }
    if (furtherUuids.size) {
      const furtherKeys = (await read(NAMED_GRAPHS, { uuids: [...furtherUuids] }))
        .map((r) => r.tapestryKey)
        .filter((k) => isKeyed(k) && !ownGraphStored.has(k));
      if (furtherKeys.length) {
        const furtherStored = await jsonOf(read, furtherKeys);
        for (const [fk, fj] of furtherStored) {
          if (isObject(fj) && isObject(fj.graph)) {
            for (const u of listed(fj.graph.nodes)) namedUuids.add(u);
          }
        }
      }
    }

    if (namedUuids.size) {
      for (const r of await read(RESOLVE_BY_UUID, { uuids: [...namedUuids], ...trust })) {
        if (isKeyed(r.tapestryKey) && !isPlaceholderRow(r)) {
          addInBy(inByMap, r.tapestryKey, 'concept-graph');
        }
      }
    }

    const structural = await conceptStructuralKeys(read, T, rels, hk);
    for (const pk of structural.properties) addInBy(inByMap, pk, 'concept-graph');
    for (const sk of structural.sets) addInBy(inByMap, sk, 'class-thread');

    const elKeys = await conceptElementKeys(read, T, trust, hk);
    for (const ek of elKeys) addInBy(inByMap, ek, 'class-thread');
  }

  // 3. Tapestry's own listed relationships -> Set of JSON.stringify([type, fromKey, toKey]) for X187.
  const listedRelSet = new Set();
  const relEntries = relEntriesOf(tapJson);
  if (relEntries.length) {
    for (const r of await read(HELD_REL, { entries: relEntries })) {
      if (isKeyed(r.fromKey) && isKeyed(r.toKey) && typeof r.type === 'string') {
        listedRelSet.add(JSON.stringify([r.type, r.fromKey, r.toKey]));
      }
    }
  }

  return {
    tapestry,
    memberHeaderKeys,
    memberHeaderSet,
    missing,
    inByMap,
    listedRelSet,
  };
}

module.exports = {
  UNKNOWN_TAPESTRY,
  HEADER_LABELS,
  descriptionTagsOf,
  readTapestryMembers,
  readTapestryScope,
  nameOrder,
  byCode,
  text,
  asCount,
  conceptsOf,
  isReachedWord,
};
