'use strict';
/**
 * What R3, R5 and R6 read (story graph-operations-first-slice #61, ADR graph-operations-first-slice/0061 Decision 1), as
 * _rho.js holds what R2 and R8 read of ρ:
 *   DEPTH                       12, the sets down a class thread is read (R1's, R2's and R8's bound)
 *   handle(slug)                the address of this instance's firmware concept of that slug, or null
 *   present(read, at)           whether a TapestryNode at that address starts an IS_THE_CONCEPT_FOR link: one row at most
 *   inst(v, param)              Cypher: node v is an element of a set on the class thread of the TapestryNode at $param
 *   isSet(v)                    Cypher: node v is a set: an IS_THE_CONCEPT_FOR link ends at it, or at a node at most 12
 *                               sets above it by IS_A_SUPERSET_OF
 *   starts(type), ends(type), instancesOf(param)   a kind of item: the nodes a link of `type` starts or ends at, the
 *                               instances of the concept at $param; each { match(v), exists(v) }
 *   scan(read, kinds, page, params)        one read a kind, merged: the keys of a page, rising, each once
 *   countNoKey(read, kinds, params)        the nodes of the kinds that aren't keyed, each once: one read a kind
 *   judge(read, items, columns, params)    the judging read → { out: entries for shared keys, rows: [{ item, row }] }
 *   cannotRun(read, scope, needs)          why a rule can't run, or null
 *   whoOf(row), WHY, wholeGraph, byText
 *
 * A node is keyed when it is a TapestryNode whose tapestryKey is text other than '' and '{}', as R1 lists one; tags and
 * change entries are never listed or counted (Decision 2). The relationship types come from the graph operations'
 * rel(), so a change in how firmware names them carries over here. Opens nothing at load.
 */

const { DEPTH } = require('./_rho');
const K = require('./_keys');

const concepts = () => require('../catalog/graph/_concepts');
const reads = () => require('../reads');

const WHY = 'rules check-brain only reports.';
const wholeGraph = (scope) => !!scope && scope.kind === 'graph';
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Not a tag or a change entry, for node variable v. */
const exempt = (v) => `NOT ${v}:GraphChange AND NOT ${v}:NostrEventTag`;
/** A TapestryNode with a key that is text other than '' and '{}', for node variable v. */
const keyed = (v) => `${v}:TapestryNode AND coalesce(${v}.tapestryKey > '' AND ${v}.tapestryKey <> '{}', false)`;
/** A Cypher variable, as the fragments take one. */
const VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/;
function name(v) {
  if (!VARIABLE.test(String(v))) throw new Error(`_thread: ${JSON.stringify(v)} is not a Cypher variable name`);
  return v;
}

/** The address of this instance's firmware concept `slug`, as the graph operations find one, or null. */
const handle = (slug) => concepts().firmwareUuid(slug);

/** Whether a TapestryNode at `at` starts an IS_THE_CONCEPT_FOR link: R1's one-row read (ADR 0059 Decision 5). */
async function present(read, at) {
  const { INIT } = concepts().rel();
  const rows = await read(`MATCH (h:TapestryNode {uuid: $at})-[:${INIT}]->() RETURN h.tapestryKey AS key LIMIT 1`, { at });
  return rows.length > 0;
}

/** Cypher: v is an element of a set on the class thread of the TapestryNode at $param, 12 sets down at most. */
function inst(v, param) {
  const { INIT, PROP, TERM } = concepts().rel();
  return `EXISTS { MATCH (${name(v)})<-[:${TERM}]-()<-[:${PROP}*0..${DEPTH}]-()<-[:${INIT}]-(of_${name(param)}:TapestryNode) WHERE of_${param}.uuid = $${param} }`;
}

/** Cypher: v is a set: the end of an IS_THE_CONCEPT_FOR link, or below one by IS_A_SUPERSET_OF, 12 sets at most. */
function isSet(v) {
  const { INIT, PROP } = concepts().rel();
  return `EXISTS { MATCH (${name(v)})<-[:${PROP}*0..${DEPTH}]-()<-[:${INIT}]-() }`;
}

// ── the kinds of item ──
/** The nodes a link of `type` (a key of rel()) starts at. */
const starts = (type) => ({
  match: (v) => `MATCH (${name(v)})-[:${concepts().rel()[type]}]->()`,
  exists: (v) => `EXISTS { (${name(v)})-[:${concepts().rel()[type]}]->() }`,
});
/** The nodes a link of `type` ends at. */
const ends = (type) => ({
  match: (v) => `MATCH ()-[:${concepts().rel()[type]}]->(${name(v)})`,
  exists: (v) => `EXISTS { ()-[:${concepts().rel()[type]}]->(${name(v)}) }`,
});
/** The instances of the concept at $param: the elements of a set on its class thread, 12 sets down at most. */
const instancesOf = (param) => ({
  match: (v) => {
    const { INIT, PROP, TERM } = concepts().rel();
    return `MATCH (from_${name(param)}:TapestryNode {uuid: $${param}})-[:${INIT}]->()-[:${PROP}*0..${DEPTH}]->()-[:${TERM}]->(${name(v)})`;
  },
  exists: (v) => inst(v, param),
});

/** A kind's page of keys: the keyed nodes of the kind past `after`, rising, cut to the page. */
function pageRead(kind, page) {
  const c = K.pageClauses('a.tapestryKey', page);
  return {
    cypher: `${kind.match('a')}
     WHERE ${keyed('a')} AND ${exempt('a')} AND ${c.where}
     RETURN DISTINCT a.tapestryKey AS key${c.tail}`,
    params: c.params,
  };
}

/**
 * The keys of a page of `kinds`, rising, each once: one read a kind, each cut to the page, and the first page of all
 * of them kept (Decision 2). The test engine refuses UNION, and so the merge is here.
 */
async function scan(read, kinds, page, params = {}) {
  K.limitOf(page);
  const keys = [];
  for (const kind of kinds) {
    const { cypher, params: p } = pageRead(kind, page);
    for (const r of await read(cypher, { ...params, ...p })) keys.push(r.key);
  }
  return K.pagedKeys(keys, page).map((key) => ({ node: key }));
}

/** The nodes of `kinds` that aren't keyed, tags and change entries aside, each once: one read a kind (Decision 2). */
async function countNoKey(read, kinds, params = {}) {
  let count = 0;
  for (let i = 0; i < kinds.length; i++) {
    const earlier = kinds.slice(0, i).map((k) => ` AND NOT ${k.exists('a')}`).join('');
    const rows = await read(`${kinds[i].match('a')}
     WHERE ${exempt('a')} AND NOT (${keyed('a')})${earlier}
     RETURN count(DISTINCT a) AS count`, params);
    count += rows.length ? Number(rows[0].count) || 0 : 0;
  }
  return count;
}

/**
 * The judging read: each key's nodes, tags and change entries aside, with `columns` (Cypher over n, each `… AS name`).
 * → { out: [key-shared entries], rows: [{ item, row }] }. A key with more than one node is key-shared, unjudged; a key
 * with none gives nothing, as in R1.
 */
async function judge(read, items, columns, params = {}) {
  const keys = [...new Set(items.map((i) => i && i.node).filter((k) => typeof k === 'string' && k))];
  if (!keys.length) return { out: [], rows: [] };
  const itemOf = new Map(items.map((i) => [i.node, i]));
  const rows = await read(
    `UNWIND $keys AS key
     MATCH (n:TapestryNode {tapestryKey: key})
     WHERE ${exempt('n')}
     RETURN key, ${reads().nodeColumns('n')}, labels(n) AS labels, ${columns}`,
    { ...params, keys },
  );
  const held = new Map();
  for (const row of rows) {
    if (typeof row.key !== 'string' || !itemOf.has(row.key)) continue;
    if (!held.has(row.key)) held.set(row.key, []);
    held.get(row.key).push(row);
  }
  const out = [];
  const judged = [];
  for (const [key, all] of held) {
    if (all.length > 1) out.push({ item: itemOf.get(key), unjudged: true, code: 'key-shared' });
    else judged.push({ item: itemOf.get(key), row: { ...all[0], labels: Array.isArray(all[0].labels) ? all[0].labels : [] } });
  }
  return { out, rows: judged };
}

/** "<name>" (<address>) and its labels, or its address or key alone, for messages, as R1 writes a node. */
function whoOf(row) {
  const nm = typeof row.name === 'string' && row.name ? row.name : null;
  const where = (typeof row.address === 'string' && row.address) || row.key;
  const labels = [...row.labels].sort(byText).join(', ') || 'none';
  return `${nm ? `"${nm}" (${where})` : where}, labels ${labels},`;
}

/**
 * Why a rule can't run over `scope`, or null (Decision 6). `needs`: [{ slug, at, so }], each concept the rule reads,
 * its address (or null) and what would be misjudged without it. One read of one row at most for each.
 */
async function cannotRun(read, scope, needs = []) {
  if (!wholeGraph(scope)) return 'it judges the whole graph, so it runs only with scope graph';
  const { INIT } = concepts().rel();
  for (const { slug, at, so } of needs) {
    if (!at) return `this instance has no assistant key, or its firmware has no ${slug} concept, so that concept has no address to look up`;
    if (!(await present(read, at))) return `no concept is at ${slug}'s address on this instance, ${at}, in the graph (a TapestryNode with that uuid and a ${INIT} link), so ${so}; if its header is gone, a plain run of lifecycle seed-firmware makes it again with its links, and if only its ${INIT} link is gone, lifecycle seed-firmware --takeAll (it also rewrites every firmware node edited since) puts that back`;
  }
  return null;
}

module.exports = {
  DEPTH, WHY, wholeGraph, byText, exempt, keyed,
  handle, present, inst, isSet, starts, ends, instancesOf,
  scan, countNoKey, judge, whoOf, cannotRun,
};
