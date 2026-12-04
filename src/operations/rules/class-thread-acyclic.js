'use strict';
/**
 * class-thread-acyclic: no set or superset is below itself, so following class-thread links down from any node never
 * comes back to it (story graph-operations-first-slice #28, AC3 and AC7; ADR graph-operations-first-slice/0028
 * Decision 3). Its entry in the rules document is docs/GRAPH_RULES.md.
 *
 * Its items are { set, parent }: a link about to be made (graph link-set's guard, and its re-check after the write) or
 * one that is there (rules check, A10.31). For each:
 *   - an item whose set or parent names no node, whose set isn't a set or a superset, or whose parent isn't a superset
 *     or a set, isn't this rule's to judge: no finding, and the declaration refuses it. A node with no address, such as
 *     one of the trust pipeline's card sets, is neither (_sets.js's kindOf; ADR 0028 Amendment 3);
 *   - a parent that is the set itself is a cycle;
 *   - otherwise the class thread above the parent is walked, one level per read (_sets.js's ancestors). When the set
 *     is in it, the link is on a cycle, and the finding names the chain from the set down to the parent: at most
 *     twelve nodes, then how many more.
 * Walking up from the parent never uses the link itself, so the guard and the check are one definition. The walk
 * follows class-thread links only, so the class thread anomaly (BIBLE §10, rule 9), an element, breaks nothing.
 *
 * The check (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 8). Its scan lists
 * each class-thread link between two sets or supersets that have an address, once, and it is whole. Over the graph,
 * every such link; over a concept, the links under its superset; over a node, the links into it and out of it. More
 * than one item is judged together: the ends in one read, then the class thread above every parent, a level at a time
 * (_sets.js's above), and a link is on a loop when its two ends fall in one strongly connected group of that walk
 * (loopsOf). One item is judged as the guard judges it. Guard and check items have one shape, so every finding carries
 * details { from, type, to }, no fix and the way on; the write path reads only its code and message. Past 20,000
 * links, in any scope, the scan lists one, counted in notJudged as too-many-to-compare (Decision 9). A node's two reads,
 * the links into it and out of it, are counted together, and a set under itself, in both, is listed once.
 */

const S = require('../catalog/graph/_sets');

const NAME = 'class-thread-acyclic';
const MAX_NAMED = 12;
const WHY = 'Which link of a loop to take out is the owner\'s choice, so rules repair plans nothing for it';
const WAY_ON = 'Take one link of the chain out with graph unlink-set.';

/** A set or superset that has an address, as a Cypher condition on `v` (_sets.js's kindOf). */
const KINDED = (v) => `(${v}:Set OR ${v}:Superset) AND ${v}.uuid IS NOT NULL AND ${v}.uuid <> ''`;

/** The items a check over `scope` judges: { set, parent } for each class-thread link between two sets or supersets that have an address. */
async function scan(read, scope) {
  const { WHOLE_LIMIT, ceilingOf } = require('./index');
  const { INIT, PROP } = S.aliases();
  // Each link once: a set under itself is among a node's parents and among its sets. The columns aren't named set: the
  // fake graph reads a bare SET as a write.
  const once = (rows) => {
    const seen = new Set();
    return rows.filter((r) => typeof r.parentKey === 'string' && r.parentKey && typeof r.setKey === 'string' && r.setKey)
      .filter((r) => { const k = `${r.parentKey} ${r.setKey}`; if (seen.has(k)) return false; seen.add(k); return true; });
  };
  const links = (rows) => once(rows).map((r) => ({ set: r.setKey, parent: r.parentKey }));
  const TAIL = `ORDER BY parentKey, setKey LIMIT ${WHOLE_LIMIT + 1}`;
  if (!scope || scope.kind === 'graph') {
    return ceilingOf(await read(
      `MATCH (p:TapestryNode)-[:${PROP}]->(s:TapestryNode)
       WHERE ${KINDED('p')} AND ${KINDED('s')}
       RETURN DISTINCT p.tapestryKey AS parentKey, s.tapestryKey AS setKey
       ${TAIL}`,
      {},
    ), links);
  }
  if (typeof scope.key !== 'string' || !scope.key) return [];
  if (scope.kind === 'concept') {
    return ceilingOf(await read(
      `MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(:Superset)-[:${PROP}*0..]->(p:TapestryNode)-[:${PROP}]->(s:TapestryNode)
       WHERE ${KINDED('p')} AND ${KINDED('s')}
       RETURN DISTINCT p.tapestryKey AS parentKey, s.tapestryKey AS setKey
       ${TAIL}`,
      { key: scope.key },
    ), links);
  }
  // A node: the links into it, then the links out of it, each read to the ceiling, and the two counted together.
  const into = await read(
    `MATCH (p:TapestryNode)-[:${PROP}]->(n:TapestryNode {tapestryKey: $key})
     WHERE ${KINDED('n')} AND ${KINDED('p')}
     RETURN DISTINCT p.tapestryKey AS parentKey, n.tapestryKey AS setKey
     ${TAIL}`,
    { key: scope.key },
  );
  const outOf = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})-[:${PROP}]->(s:TapestryNode)
     WHERE ${KINDED('n')} AND ${KINDED('s')}
     RETURN DISTINCT n.tapestryKey AS parentKey, s.tapestryKey AS setKey
     ${TAIL}`,
    { key: scope.key },
  );
  return ceilingOf(once([...into, ...outOf]), links);
}

/** A finding about the link from `parentNode` to `setNode` on a loop, whose chain from the set down to the parent is `path`. */
function cycle(item, setNode, parentNode, path, nodes) {
  const { PROP } = S.aliases();
  const named = path.slice(0, MAX_NAMED).map((k) => S.describe(nodes.get(k) || { key: k }));
  const more = path.length - named.length;
  return {
    item,
    code: 'cycle',
    message: `${S.describe(setNode)} under ${S.describe(parentNode)} makes a cycle in the class thread: ${S.describe(parentNode)} is already below ${S.describe(setNode)}, through ${named.join(' → ')}${more > 0 ? `, and ${more} more` : ''}. A set or superset can't be below itself. Take a link on that chain out with graph unlink-set, or choose another parent.`,
    details: { from: item.parent, type: PROP, to: item.set },
    fix: null,
    choice: { why: WHY, wayOn: WAY_ON },
  };
}

/** A set under itself. */
function selfLoop(item, setNode) {
  const { PROP } = S.aliases();
  return {
    item,
    code: 'cycle',
    message: `${S.describe(setNode)} under itself makes a cycle in the class thread: a set or superset can't be its own subset. Choose another parent.`,
    details: { from: item.parent, type: PROP, to: item.set },
    fix: null,
    choice: { why: WHY, wayOn: WAY_ON },
  };
}

/**
 * More than one link, judged together: the ends in one read, the thread above every parent, then the loops in one pass.
 * The links are ones the graph holds, as a check lists them: a link's own edge is in the walk, so its two ends share a
 * group exactly when the set is above the parent. The guard judges one link, which may not be made yet, on its own;
 * every guard caller passes one. Links not yet made, passed together, would miss a loop they close.
 */
async function together(items, read) {
  const linked = items.filter((item) => item && typeof item.set === 'string' && typeof item.parent === 'string');
  const nodes = await S.nodesOf(read, linked.flatMap((item) => [item.set, item.parent]));
  const kept = linked.filter((item) => nodes.has(item.set) && nodes.has(item.parent) && S.kindOf(nodes.get(item.set)) !== 'other' && S.kindOf(nodes.get(item.parent)) !== 'other');
  const up = await S.above(read, [...new Set(kept.map((item) => item.parent))], { nodes });
  const groups = S.loopsOf(up);
  const out = [];
  for (const item of kept) {
    const setNode = nodes.get(item.set);
    if (item.set === item.parent) { out.push(selfLoop(item, setNode)); continue; }
    const g = groups.get(item.set);
    if (g === undefined || g !== groups.get(item.parent)) continue;
    out.push(cycle(item, setNode, nodes.get(item.parent), S.chain(up, item.parent, item.set).reverse(), nodes));
  }
  return out;
}

module.exports = {
  name: NAME,
  summary: 'No set or superset is below itself: following class-thread links down from any node never comes back to it.',
  refuses: true,
  refusals: [
    { code: 'cycle', status: 409, when: 'The parent is the set itself, or already below it in the class thread, so the link would make a set its own subset' },
  ],

  scan,
  whole: true,
  subjectOf: (item) => ({ kind: 'link', key: [item.parent, S.aliases().PROP, item.set] }),

  async violations(items, read) {
    const { isPastCeiling, pastCeiling } = require('./index');
    const all = (items || []).filter((item) => !isPastCeiling(item));
    const out = (items || []).filter(isPastCeiling).map((item) => pastCeiling(NAME, item));
    if (all.length > 1) return [...out, ...await together(all, read)];
    for (const item of all) {
      const set = item && item.set;
      const parent = item && item.parent;
      if (typeof set !== 'string' || typeof parent !== 'string') continue;
      const setNode = await S.nodeOf(read, set);
      const parentNode = setNode ? await S.nodeOf(read, parent) : null;
      if (!setNode || !parentNode || S.kindOf(setNode) === 'other' || S.kindOf(parentNode) === 'other') continue;
      if (set === parent) {
        out.push(selfLoop(item, setNode));
        continue;
      }
      const nodes = new Map([[set, setNode], [parent, parentNode]]);
      const up = await S.ancestors(read, parent, { nodes });
      if (!S.isAbove(up, set)) continue;
      out.push(cycle(item, setNode, parentNode, S.chain(up, parent, set).reverse(), nodes));
    }
    return out;
  },
};
