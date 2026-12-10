'use strict';
/**
 * The walks from a concept to its sets and to its properties, and the statements that count them (ADR
 * tapestry-explorer-read/0001 Decision 1, "One source for the walks"). _walk.js keeps the walk to a concept's elements;
 * this module keeps the other two. graph list-concepts builds its counts on them, and a later Sets or Properties table
 * pages over the same walks, so the table and the count can't drift.
 *
 *   setsWalk(T)            the walk from a concept header to `s`: its superset, then every node the class thread's
 *                          propagation reaches from it, to any depth, the superset included. T is _walk.js's types().
 *                          Its parameter is $key, the header's tapestryKey
 *   propertiesWalk(rels)   the walk from a concept header to `p`: its primary property, then every node labelled
 *                          Property that reaches it through property membership, to any depth, the primary property
 *                          included. rels is _concepts.js's rel(). Its parameter is $key. The walk runs toward the
 *                          primary property, so it never passes the JSON schema above it
 *   countParts(read, key)  both walks counted → { sets, properties }
 *   placementGraph(read)   the structure "Sits under" reads, in two statements over the class threads alone, never
 *                          over elements (ADR tapestry-explorer-read/0002 Decision 2) → { headers, links, wordKey }:
 *                          each keyed concept header with its supersets, each class thread propagation at a superset or
 *                          above one as { from, to } (opaque ids, from the node that holds to the node held), and the
 *                          concept word's tapestryKey
 *   placementOf(key, graph)  pure: where the concept keyed `key` sits, as { reading, chain } (Decision 2's rule)
 *
 * A walk goes through every superset or primary property a concept has, and the count takes each node once. Sets and
 * properties are structure: they count whoever wrote them. A node with no tapestryKey or the placeholder '{}' counts for
 * nothing, as _walk.js's count leaves one out. Each walk uses *0.. and keeps distinct end nodes, so a loop ends it.
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const { types, asCount } = require('./_walk');
const { rel, firmwareUuid } = require('./_concepts');

/** The walk to `s`, a concept's sets, its superset among them. Nothing comes from input. */
function setsWalk(T) {
  return `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->(s)`;
}

/** The walk to `p`, a concept's property nodes, its primary property among them. Nothing comes from input. */
function propertiesWalk(rels) {
  return `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)<-[:${rels.PRIMARY}]-(:Property)<-[:${rels.MEMBER}*0..]-(p:Property)`;
}

/** Each keyed node at the end of `walk`, ending at `v`, once: how many there are. */
const countOf = (walk, v) => `${walk}
       WITH DISTINCT ${v}
       WHERE ${v}.tapestryKey IS NOT NULL AND ${v}.tapestryKey <> '{}'
       RETURN count(${v}) AS n`;

/** The concept header keyed `key`: how many sets and how many property nodes it has. */
async function countParts(read, key) {
  const sets = await read(countOf(setsWalk(types()), 's'), { key });
  const properties = await read(countOf(propertiesWalk(rel()), 'p'), { key });
  return {
    sets: sets.length ? asCount(sets[0].n) : 0,
    properties: properties.length ? asCount(properties[0].n) : 0,
  };
}

// ── "Sits under": the placement read (ADR tapestry-explorer-read/0002 Decision 2) ──────────────────────────────────

/** Every keyed concept header, by any author, with its name, its address and its supersets. Nothing comes from input. */
const headersStatement = (T) => `MATCH (h:TapestryNode)
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
     OPTIONAL MATCH (h)-[:${T.INIT}]->(s:Superset)
     RETURN h.tapestryKey AS tapestryKey, coalesce(h.tapestryValue, h.name) AS name, h.uuid AS uuid, collect(DISTINCT elementId(s)) AS supersets`;

/**
 * Every class thread propagation at a superset or above one: walking up from each superset, each node reached once,
 * then each link that ends there, as the node that holds and the node it holds. Nothing comes from input.
 */
const linksStatement = (T) => `MATCH (:Superset)<-[:${T.PROP}*0..]-(x)
     WITH DISTINCT x
     MATCH (a)-[:${T.PROP}]->(x)
     RETURN DISTINCT elementId(a) AS from, elementId(x) AS to`;

/** The structure placementOf reads: { headers: [{ tapestryKey, name, supersets }], links: [{ from, to }], wordKey }. */
async function placementGraph(read) {
  const T = types();
  const rows = await read(headersStatement(T), {});
  const links = await read(linksStatement(T), {});
  const word = firmwareUuid('word');
  let wordKey = null;
  const headers = rows.map((r) => {
    const name = typeof r.name === 'string' && r.name !== '' ? r.name : null;
    if (wordKey === null && word && r.uuid === word) wordKey = r.tapestryKey;
    return { tapestryKey: r.tapestryKey, name, supersets: (r.supersets || []).filter((x) => x !== null && x !== undefined) };
  });
  return { headers, links: links.map((l) => ({ from: l.from, to: l.to })), wordKey };
}

/** Names from A to Z without case, then as written, then by tapestryKey; a header with no name last. */
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
function nameOrder(a, b) {
  if (a.name === null || b.name === null) return (a.name === null) - (b.name === null) || byCode(a.tapestryKey, b.tapestryKey);
  return byCode(a.name.toLowerCase(), b.name.toLowerCase()) || byCode(a.name, b.name) || byCode(a.tapestryKey, b.tapestryKey);
}

/** The graph's indexes, built once per graph: each header by key, each superset's headers, each node's holders. */
const INDEXES = new WeakMap();
function indexesOf(graph) {
  if (INDEXES.has(graph)) return INDEXES.get(graph);
  const byKey = new Map();
  const owners = new Map();
  const holders = new Map();
  for (const h of graph.headers || []) {
    byKey.set(h.tapestryKey, h);
    for (const s of h.supersets || []) { if (!owners.has(s)) owners.set(s, []); owners.get(s).push(h); }
  }
  for (const l of graph.links || []) { if (!holders.has(l.to)) holders.set(l.to, []); holders.get(l.to).push(l.from); }
  const parents = new Map();
  /**
   * The concepts a header sits under, in name order: from each of its supersets up the class threads, the headers of
   * the first supersets met on each way. A set, or the superset of a header with no key, is passed through. A concept
   * is never its own parent.
   */
  function parentsOf(h) {
    if (parents.has(h.tapestryKey)) return parents.get(h.tapestryKey);
    const found = new Map();
    const seen = new Set(h.supersets);
    const stack = [...h.supersets];
    while (stack.length) {
      const x = stack.pop();
      for (const y of holders.get(x) || []) {
        if (seen.has(y)) continue;
        seen.add(y);
        if (owners.has(y)) { for (const p of owners.get(y)) if (p.tapestryKey !== h.tapestryKey) found.set(p.tapestryKey, p); } else stack.push(y);
      }
    }
    const list = [...found.values()].sort(nameOrder);
    parents.set(h.tapestryKey, list);
    return list;
  }
  const ix = { byKey, parentsOf };
  INDEXES.set(graph, ix);
  return ix;
}

/**
 * Where the concept keyed `key` sits (Decision 2). With no superset it reads no-superset; the concept word reads
 * is-word. Otherwise the walk goes up one level at a time, each concept's parents in name order, and never reaches a
 * concept twice. The first time it reaches the word, the chain to the word wins: reaches-word. If it never does, the
 * chain goes to the first concept reached that sits under no concept, or, where every concept reached sits under
 * another (only loops), to the last concept reached: outside. A concept under no concept at all reads under-none.
 * Each step of the chain is { tapestryKey, name }, nearest first.
 */
function placementOf(key, graph) {
  const { byKey, parentsOf } = indexesOf(graph);
  const start = byKey.get(key);
  if (!start || !start.supersets || !start.supersets.length) return { reading: 'no-superset', chain: [] };
  if (graph.wordKey && key === graph.wordKey) return { reading: 'is-word', chain: [] };
  if (!parentsOf(start).length) return { reading: 'under-none', chain: [] };
  const before = new Map([[key, null]]);
  const chainTo = (k) => {
    const out = [];
    for (let x = k; x !== key; x = before.get(x)) { const h = byKey.get(x); out.unshift({ tapestryKey: h.tapestryKey, name: h.name }); }
    return out;
  };
  let level = [start];
  let top = null;
  let last = null;
  while (level.length) {
    const next = [];
    for (const c of level) {
      for (const p of parentsOf(c)) {
        if (before.has(p.tapestryKey)) continue;
        before.set(p.tapestryKey, c.tapestryKey);
        last = p.tapestryKey;
        if (graph.wordKey && p.tapestryKey === graph.wordKey) return { reading: 'reaches-word', chain: chainTo(p.tapestryKey) };
        if (top === null && !parentsOf(p).length) top = p.tapestryKey;
        next.push(p);
      }
    }
    level = next;
  }
  return { reading: 'outside', chain: chainTo(top !== null ? top : last) };
}

module.exports = { setsWalk, propertiesWalk, countParts, placementGraph, placementOf };
