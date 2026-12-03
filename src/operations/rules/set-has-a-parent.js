'use strict';
/**
 * set-has-a-parent: every set is directly under at least one superset or set, so some class thread reaches it and its
 * elements (story graph-operations-first-slice #28, AC5 and AC7; ADR graph-operations-first-slice/0028 Decision 4). A
 * superset is exempt: its concept's header holds it in its class thread. Its entry in the rules document is
 * docs/GRAPH_RULES.md.
 *
 * Its items are { set, without? }:
 *   - as graph unlink-set's guard, `without` is the parent about to be left. The item is judged only when a link from
 *     `without` to the set is there, so taking out a link that isn't there is a repeat, not a refusal;
 *   - as a check (rules check, A10.31, and unlink-set's re-check after its write), `without` is left out.
 * No finding for a key that names no node, or for a node that isn't a set (a superset, an element, a concept header).
 * Otherwise the set's parents are read, and only a superset or a set other than `without` counts: an element an old
 * route put above a set doesn't. With none, the finding is last-parent. A node with no address, such as one of the
 * trust pipeline's card sets, is neither judged as a set nor counted as a parent (_sets.js's kindOf; ADR 0028
 * Amendment 3).
 *
 * rules check runs it (story graph-operations-first-slice #53, ADR graph-operations-first-slice/0053 Decision 6):
 *   - scan(read, scope, page) lists the sets a check over a scope judges, each { set }: over the graph, every set; over
 *     a concept, the sets of its class thread and the sets among the nodes its class thread reaches; over a node, the
 *     node when it is a set. It lists; it never judges;
 *   - subjectOf(item) says an item is about its set, a node;
 *   - more than one item is judged with two reads, one of the sets and one of their parents. One item is read as
 *     before, so the guard's reads are what they were;
 *   - a finding from a check carries fix: null and a choice, { why, wayOn }, as rules check answers one.
 */

const S = require('../catalog/graph/_sets');

const NAME = 'set-has-a-parent';

/** A set, as _sets.js's kindOf has one: labelled Set and not Superset, with an address; never a change entry. */
const IS_SET = (v) => `${v}:Set AND ${v}:TapestryNode AND NOT ${v}:Superset AND NOT ${v}:GraphChange AND ${v}.uuid IS NOT NULL AND ${v}.uuid <> ''`;

const CHOICE = Object.freeze({
  why: 'Which superset or set it belongs under is for the owner to say: nothing in the graph picks a parent for it',
  wayOn: 'Link it under a superset or a set with graph link-set, or delete it once it is empty with graph delete-set.',
});

// ── scan (ADR graph-operations-first-slice/0053 Decision 6) ──
async function scan(read, scope, page) {
  const { pagedKeys, pageClauses } = require('./index');
  const { INIT, PROP, TERM } = S.aliases();
  const keysOf = (rows) => rows.map((r) => r.key).filter((k) => typeof k === 'string' && k);
  let keys = [];
  if (!scope || scope.kind === 'graph') {
    // The whole graph is read a page at a time, in key order; a concept's or a node's sets are few, and cut below.
    const { where, tail, params } = pageClauses('s.tapestryKey', page);
    keys = keysOf(await read(`MATCH (s:Set) WHERE ${IS_SET('s')} AND ${where} RETURN s.tapestryKey AS key${tail}`, params));
  } else if (scope.kind === 'concept') {
    const params = { key: scope.key };
    keys = [
      // The sets of its class thread.
      ...keysOf(await read(
        `MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(:Superset)-[:${PROP}*1..]->(s)
         WHERE ${IS_SET('s')}
         RETURN DISTINCT s.tapestryKey AS key`,
        params,
      )),
      // The sets among the nodes its class thread reaches.
      ...keysOf(await read(
        `MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(s)
         WHERE ${IS_SET('s')}
         RETURN DISTINCT s.tapestryKey AS key`,
        params,
      )),
    ];
  } else if (scope.kind === 'node' && typeof scope.key === 'string' && scope.key) {
    keys = keysOf(await read(`MATCH (s:TapestryNode {tapestryKey: $key}) WHERE ${IS_SET('s')} RETURN s.tapestryKey AS key`, { key: scope.key }));
  }
  return pagedKeys(keys, page).map((set) => ({ set }));
}

/** One item, judged from its node and its parents → a finding, or null. */
function judge(item, node, parents) {
  const without = typeof item.without === 'string' ? item.without : null;
  if (!node || S.kindOf(node) !== 'set') return null;
  const left = without ? parents.find((p) => p.parent === without) : null;
  if (without && !left) return null;
  if (parents.some((p) => p.parent !== without && S.kindOf(p) !== 'other')) return null;
  if (without) {
    return {
      item,
      code: 'last-parent',
      message: `${S.describe(node)} is under no superset or set other than ${S.describe(left)}, so taking it out from under that parent would leave it under none, and no class thread would reach it or its elements. Link it under another parent first (graph link-set), or delete it once it is empty (graph delete-set, A10.17).`,
    };
  }
  return {
    item,
    code: 'last-parent',
    message: `${S.describe(node)} is under no superset or set, so no class thread reaches it or its elements. Link it under one with graph link-set, or delete it once it is empty (graph delete-set, A10.17).`,
    fix: null,
    choice: { ...CHOICE },
  };
}

module.exports = {
  name: NAME,
  summary: "Every set is directly under at least one superset or set; a superset is exempt, since its concept's header holds it in its class thread.",
  refuses: true,
  refusals: [
    { code: 'last-parent', status: 409, when: 'Taking the link out would leave the set under no superset or set, so no class thread would reach it or its elements' },
  ],
  scan,
  subjectOf: (item) => ({ kind: 'node', key: item && item.set }),

  async violations(items, read) {
    const list = (items || []).filter((item) => item && typeof item.set === 'string');
    const out = [];
    if (list.length > 1) {
      // As a check over many sets: the sets in one read, and their parents in one more.
      const nodes = await S.nodesOf(read, list.map((item) => item.set));
      const sets = [...nodes.values()].filter((n) => S.kindOf(n) === 'set').map((n) => n.key);
      const parentsOf = new Map();
      for (const p of await S.parentsOf(read, sets)) {
        if (!parentsOf.has(p.child)) parentsOf.set(p.child, []);
        parentsOf.get(p.child).push(p);
      }
      for (const item of list) {
        const found = judge(item, nodes.get(item.set) || null, parentsOf.get(item.set) || []);
        if (found) out.push(found);
      }
      return out;
    }
    for (const item of list) {
      const node = await S.nodeOf(read, item.set);
      if (!node || S.kindOf(node) !== 'set') continue;
      const found = judge(item, node, await S.parentsOf(read, [item.set]));
      if (found) out.push(found);
    }
    return out;
  },
};
