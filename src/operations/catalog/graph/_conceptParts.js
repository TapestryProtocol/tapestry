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
 *   propertiesWalk(rels, end)  the walk from a concept header to `p`: its primary property, then every node labelled
 *                          Property that reaches it through property membership, to any depth, the primary property
 *                          included. rels is _concepts.js's rel(). Its parameter is $key. The walk runs toward the
 *                          primary property, so it never passes the JSON schema above it. `end` is the walk's last
 *                          node, `p:Property` unless a caller asks for `p`, every node on the way whatever its labels
 *                          (graph list-properties' schemaFields; review round 1 of story tapestry-explorer-read #4)
 *   propertiesWalkOf(rels, end)  the same walk from many concept headers at once. Its parameter is $keys, their
 *                          tapestryKeys (ADR graph-health-audit/0001 Decision 2)
 *   countParts(read, key)  both walks counted → { sets, properties }
 *   placementGraph(read)   the structure "Sits under" reads, in two statements over the class threads alone, never
 *                          over elements (ADR tapestry-explorer-read/0002 Decision 2) → { headers, links, wordKey }:
 *                          each keyed concept header with its supersets, each class thread propagation at a superset or
 *                          above one as { from, to, holder, held } (from and to opaque ids, from the node that holds to
 *                          the node held; holder and held each that node's { tapestryKey, name }, ADR
 *                          tapestry-explorer-read/0003 Decision 1), and the concept word's tapestryKey
 *   placementOf(key, graph)  pure: where the concept keyed `key` sits, as { reading, chain, steps } (ADR 0002 Decision
 *                          2's rule for the chain; ADR 0003 Decision 1's for the steps)
 *   conceptOrder(keys, graph)  pure: one word's concepts in B11's order, most specific first, each once (ADR
 *                          tapestry-explorer-read/0005 Decision 1); graph list-validation-nodes reads it
 *   conceptNode(read, key)  the node a `concept` input names, refused as graph list-elements refuses it: unknown-node
 *                          for a key no node has (a change entry aside), not-a-concept for a node that is no concept
 *                          header, each in list-elements' words (ADR tapestry-explorer-read/0003 Decisions 1 and 3)
 *   nameOrder(a, b)        names from A to Z without case, then as written, then by tapestryKey; a node with no name last;
 *                          graph check-node and list-node-concepts order by it too (_word.js)
 *   coreRoles(read, key)   every keyed node in each of the concept's eight roles, with its labels, in three statements
 *                          → { rows, missing }: each row { role, ...R.nodeColumns' facts, labels }, in ROLES order, then
 *                          by tapestryKey, its labels from A to Z without case, then as written; missing, the roles no
 *                          keyed node holds, in ROLES order. A role held twice gives two rows (ADR
 *                          tapestry-explorer-read/0004 Decision 2). graph list-core-nodes and graph
 *                          list-concept-relationships read it; _concepts.js's rolesOf keeps one node a role for its
 *                          callers
 *
 * A walk goes through every superset or primary property a concept has, and the count takes each node once. Sets and
 * properties are structure: they count whoever wrote them. A node with no tapestryKey or the placeholder '{}' counts for
 * nothing, as _walk.js's count leaves one out. Each walk uses *0.. and keeps distinct end nodes, so a loop ends it.
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const { types, asCount } = require('./_walk');
const L = require('../../../lib/primaryPropertyLink');
const { rel, firmwareUuid, holdsNoWords, ROLES } = require('./_concepts');
const { refusal } = require('../../refusal');
const R = require('../../reads');
const { topOf, isTop } = require('./_tops');

// graph list-elements' two refusals of a concept, which graph list-concepts and graph list-sets give in its words.
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A concept that names no node of the graph (a change entry is not one)' });
const NOT_A_CONCEPT = Object.freeze({ code: 'not-a-concept', status: 409, when: "A concept that isn't a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in)" });

/** The node keyed `key`, as a concept: refused unknown-node or not-a-concept, in graph list-elements' words. */
async function conceptNode(read, key) {
  const found = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})
     WHERE NOT n:GraphChange
     RETURN n.tapestryKey AS key, n:ConceptHeader OR n:ListHeader AS isHeader, n:Superset AS isSuperset, n:Set AS isSet,
            n.uuid IS NOT NULL AS hasAddress`,
    { key },
  );
  if (!found.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which concept names.`, { input: 'concept' });
  const node = found[0];
  if (!node.isHeader) {
    const setKind = node.hasAddress ? (node.isSuperset ? 'a superset' : node.isSet ? 'a set' : null) : null;
    throw refusal(NOT_A_CONCEPT.code, setKind
      ? `${key} is ${setKind}, not a concept header: pass it as set to list its elements.`
      : `${key} is not a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in), so it has no elements to list.`, { input: 'concept' });
  }
  return node;
}

/** The walk to `s`, a concept's sets, its superset among them. Nothing comes from input. */
function setsWalk(T) {
  return `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->(s)`;
}

const WALK_ENDS = new Set(['p:Property', 'p']);

/** The walk to `p` from the headers `from` matches as `h`. */
function walkToProperties(from, rels, end) {
  if (!WALK_ENDS.has(end)) throw new Error(`propertiesWalk: the end must be p:Property or p; got ${JSON.stringify(end)}`);
  return `${from}
     MATCH ${topOf(rels, 'h', 'top')}
     WHERE ${isTop(rels, 'h', 'top')}
     MATCH (top)<-[:${rels.MEMBER}*0..]-(${end})`;
}

/** The walk to `p`, a concept's property nodes, its primary property among them. Nothing comes from input. */
const propertiesWalk = (rels, end = 'p:Property') => walkToProperties(`MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader`, rels, end);

/** The same walk from each of the headers keyed in $keys. */
const propertiesWalkOf = (rels, end = 'p:Property') => walkToProperties(`MATCH (h:TapestryNode)
     WHERE h.tapestryKey IN $keys AND (h:ConceptHeader OR h:ListHeader)`, rels, end);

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
     RETURN DISTINCT elementId(a) AS from, elementId(x) AS to,
            a.tapestryKey AS fromKey, coalesce(a.tapestryValue, a.name) AS fromName,
            x.tapestryKey AS toKey, coalesce(x.tapestryValue, x.name) AS toName`;

/** A node of a step, { tapestryKey, name }: a key of {} or none, and a name of '' or none, read as null. */
const refOf = (key, name) => ({
  tapestryKey: typeof key === 'string' && key !== '' && key !== '{}' ? key : null,
  name: typeof name === 'string' && name !== '' ? name : null,
});

/**
 * The structure placementOf reads: { headers: [{ tapestryKey, name, supersets }], links: [{ from, to, holder, held }],
 * wordKey }. Each link names its two nodes' keys and names, which the steps of ADR 0003 Decision 1 answer.
 */
async function placementGraph(read) {
  const T = types();
  const rows = await read(headersStatement(T), {});
  const links = await read(linksStatement(T), {});
  const word = firmwareUuid('word');
  let wordKey = null;
  const headers = rows.map((r) => {
    const name = typeof r.name === 'string' && r.name !== '' ? r.name : null;
    if (wordKey === null && word && r.uuid === word) wordKey = r.tapestryKey;
    return { tapestryKey: r.tapestryKey, name, aside: holdsNoWords(r.uuid), supersets: (r.supersets || []).filter((x) => x !== null && x !== undefined) };
  });
  return {
    headers,
    links: links.map((l) => ({ from: l.from, to: l.to, holder: refOf(l.fromKey, l.fromName), held: refOf(l.toKey, l.toName) })),
    wordKey,
  };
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
  const refs = new Map();
  for (const l of graph.links || []) {
    if (!holders.has(l.to)) holders.set(l.to, []);
    holders.get(l.to).push(l.from);
    if (l.holder && !refs.has(l.from)) refs.set(l.from, l.holder);
    if (l.held && !refs.has(l.to)) refs.set(l.to, l.held);
  }
  /** A node of a step by its id: its { tapestryKey, name }, or nulls where the graph names neither. */
  const refAt = (id) => refs.get(id) || { tapestryKey: null, name: null };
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
  /**
   * Whether a way up the class threads from `x` reaches a superset of `to` and passes no other concept's superset: the
   * parent relation parentsOf walks, from one node.
   */
  function reaches(x, to) {
    const seen = new Set();
    const stack = [x];
    while (stack.length) {
      const y = stack.pop();
      if (seen.has(y)) continue;
      seen.add(y);
      if (owners.has(y)) { if (owners.get(y).some((p) => p.tapestryKey === to.tapestryKey)) return true; continue; }
      for (const z of holders.get(y) || []) stack.push(z);
    }
    return false;
  }
  /**
   * The step from concept `from` to its parent `to` (ADR 0003 Decision 1): a superset of `from` and the node that holds
   * it directly on a way up to a superset of `to` that passes no other concept's superset. With several, the superset
   * first, then the holder, each by name from A to Z without case, then as written, then by tapestryKey.
   */
  function stepOf(from, to) {
    const order = (a, b) => nameOrder({ name: a.name, tapestryKey: a.tapestryKey || '' }, { name: b.name, tapestryKey: b.tapestryKey || '' });
    const found = [];
    for (const s of from.supersets || []) {
      for (const x of holders.get(s) || []) if (reaches(x, to)) found.push({ superset: refAt(s), set: refAt(x), ids: `${s} ${x}` });
    }
    found.sort((a, b) => order(a.superset, b.superset) || order(a.set, b.set) || byCode(a.ids, b.ids));
    return found.length ? { superset: found[0].superset, set: found[0].set } : { superset: { tapestryKey: null, name: null }, set: { tapestryKey: null, name: null } };
  }
  const ix = { byKey, parentsOf, stepOf };
  INDEXES.set(graph, ix);
  return ix;
}

/**
 * Where the concept keyed `key` sits (Decision 2). With no superset it reads no-superset; the concept word reads
 * is-word. Otherwise the walk goes up one level at a time, each concept's parents in name order, and never reaches a
 * concept twice. The first time it reaches the word, the chain to the word wins: reaches-word. If it never does, the
 * chain goes to the first concept reached that sits under no concept, or, where every concept reached sits under
 * another (only loops), to the last concept reached: outside. A concept under no concept at all reads under-none.
 * Each step of the chain is { tapestryKey, name }, nearest first. `steps` has a step for each, in the same order: the
 * superset and the set it passes through, { superset, set } (ADR tapestry-explorer-read/0003 Decision 1).
 */
function placementOf(key, graph) {
  const { byKey, parentsOf, stepOf } = indexesOf(graph);
  const start = byKey.get(key);
  if (!start || !start.supersets || !start.supersets.length) return { reading: 'no-superset', chain: [], steps: [] };
  if (graph.wordKey && key === graph.wordKey) return { reading: 'is-word', chain: [], steps: [] };
  if (!parentsOf(start).length) return { reading: 'under-none', chain: [], steps: [] };
  const before = new Map([[key, null]]);
  const chainTo = (k) => {
    const path = [];
    for (let x = k; x !== key; x = before.get(x)) path.unshift(byKey.get(x));
    const steps = path.map((h, i) => stepOf(i === 0 ? start : path[i - 1], h));
    return { chain: path.map((h) => ({ tapestryKey: h.tapestryKey, name: h.name })), steps };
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
        if (graph.wordKey && p.tapestryKey === graph.wordKey) return { reading: 'reaches-word', ...chainTo(p.tapestryKey) };
        if (top === null && !parentsOf(p).length) top = p.tapestryKey;
        next.push(p);
      }
    }
    level = next;
  }
  return { reading: 'outside', ...chainTo(top !== null ? top : last) };
}

/**
 * B11's order of one word's concepts, keyed `keys` (ADR tapestry-explorer-read/0005 Decision 1), pure, over
 * placementGraph's structure → the keys, each once. A concept's `above` is every concept it sits under, the parents
 * placementOf reads closed over themselves with a set of those seen, so a loop ends it. A chain's head is a concept of
 * the word under which no other concept of the word sits; the heads go by name. Each head gives its chain: the head,
 * then each concept of the word above it, the one with the most concepts of the word above it first, then by name. A
 * concept already placed is not placed again. A concept no chain places, as in a loop where each sits under the other,
 * comes last, the same way: each still unplaced, by name, heads a chain of its own. After all of them come atom and
 * tapestry value, which say nothing of what the node is (ADR node-reduction-verdict/0002 Decision 6).
 */
function conceptOrder(keys, graph) {
  const { byKey, parentsOf } = indexesOf(graph);
  const mine = [...new Set(keys)];
  const ofWord = new Set(mine);
  const ref = (k) => {
    const h = byKey.get(k);
    return { tapestryKey: k, name: h && typeof h.name === 'string' && h.name !== '' ? h.name : null };
  };
  const byName = (a, b) => nameOrder(ref(a), ref(b));
  const aboveOf = new Map();
  const above = (k) => {
    if (aboveOf.has(k)) return aboveOf.get(k);
    const seen = new Set([k]);
    const stack = [k];
    while (stack.length) {
      const h = byKey.get(stack.pop());
      if (!h) continue;
      for (const p of parentsOf(h)) if (!seen.has(p.tapestryKey)) { seen.add(p.tapestryKey); stack.push(p.tapestryKey); }
    }
    seen.delete(k);
    aboveOf.set(k, seen);
    return seen;
  };
  const aboveCount = (k) => [...above(k)].filter((x) => ofWord.has(x)).length;
  const placed = new Set();
  const out = [];
  const chain = (head) => {
    const rest = [...above(head)].filter((k) => ofWord.has(k) && !placed.has(k)).sort((a, b) => aboveCount(b) - aboveCount(a) || byName(a, b));
    for (const k of [head, ...rest]) if (!placed.has(k)) { placed.add(k); out.push(k); }
  };
  const heads = mine.filter((c) => !mine.some((o) => o !== c && above(o).has(c))).sort(byName);
  for (const h of heads) chain(h);
  for (const k of [...mine].sort(byName)) if (!placed.has(k)) chain(k);
  const aside = (k) => !!byKey.get(k) && byKey.get(k).aside === true;
  return [...out.filter((k) => !aside(k)), ...out.filter(aside)];
}

// ── The core nodes: every node in each role (ADR tapestry-explorer-read/0004 Decision 2) ──────────────────────────────

/** Each wiring type, with the role of a node that points to the header through it (_concepts.js's rolesOf). */
const wiringRoles = (rels) => ({
  [rels.SCHEMA]: 'jsonSchema', [rels.PRIMARY]: 'primaryProperty', [rels.PROPERTIES]: 'properties',
  [rels.TREE]: 'propertyTreeGraph', [rels.CORE]: 'coreNodesGraph', [rels.GRAPH]: 'conceptGraph',
});

/** The header itself, with its labels. Its parameter is $key. */
const headerStatement = () => `MATCH (n:TapestryNode {tapestryKey: $key})
     WHERE n:ConceptHeader OR n:ListHeader
     RETURN ${R.nodeColumns('n')}, labels(n) AS labels`;

/** Each node labelled Superset that the header points to through the class thread's initiation, with its labels. */
const supersetsStatement = (rels) => `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${rels.INIT}]->(n:Superset)
     RETURN DISTINCT ${R.nodeColumns('n')}, labels(n) AS labels`;

/** Each node that points to the header through a wiring type, or to its JSON Schema node as its primary property, with that type and its labels. */
const wiredStatement = (rels) => `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH ${L.coreDown(Object.keys(wiringRoles(rels)), { c: 'n' }, rels)}
     WHERE ${L.isCore({}, rels)}
     RETURN DISTINCT type(r) AS type, ${R.nodeColumns('n')}, labels(n) AS labels`;

/** Labels from A to Z without case, then as written. */
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';

/**
 * Every keyed node in each of the concept's eight roles, read from the header keyed `key` → { rows, missing }. Each
 * row is { role, tapestryKey, name, address, author, labels }: R.nodeOf takes it. A node in two roles gives a row in
 * each. A node with no key, or the key {}, gives none.
 */
async function coreRoles(read, key) {
  const rels = rel();
  const byType = wiringRoles(rels);
  const found = [];
  for (const r of await read(headerStatement(), { key })) found.push(['conceptHeader', r]);
  for (const r of await read(supersetsStatement(rels), { key })) found.push(['superset', r]);
  for (const r of await read(wiredStatement(rels), { key })) if (byType[r.type]) found.push([byType[r.type], r]);
  const seen = new Set();
  const rows = [];
  for (const [role, r] of found) {
    if (!keyed(r.tapestryKey) || seen.has(`${role} ${r.tapestryKey}`)) continue;
    seen.add(`${role} ${r.tapestryKey}`);
    const labels = (Array.isArray(r.labels) ? r.labels.filter((l) => typeof l === 'string') : []).sort(labelOrder);
    rows.push({ role, tapestryKey: r.tapestryKey, name: r.name, address: r.address, author: r.author, labels });
  }
  rows.sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || byCode(a.tapestryKey, b.tapestryKey));
  return { rows, missing: ROLES.filter((role) => !rows.some((r) => r.role === role)) };
}

module.exports = { setsWalk, propertiesWalk, propertiesWalkOf, countParts, placementGraph, placementOf, conceptOrder, conceptNode, coreRoles, wiringRoles, nameOrder, UNKNOWN_NODE, NOT_A_CONCEPT };
