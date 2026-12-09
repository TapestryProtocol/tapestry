'use strict';
/**
 * R6, "Every ε and π triple starts at a set" (story graph-operations-first-slice #61, ADR
 * graph-operations-first-slice/0061). As in the firmware's engine, a set is a node an IS_THE_CONCEPT_FOR link ends at,
 * or one below such a node by IS_A_SUPERSET_OF, here 12 sets at most, whatever its labels; each node a HAS_ELEMENT (ε)
 * or IS_A_SUPERSET_OF (π) link starts at must be one. It needs no concept.
 *
 * It judges the whole graph. Its items are { node: <tapestryKey> }, the nodes an ε or π link starts at, each once,
 * a page at a time (Decision 2). For each (Decision 3): holds when it is a set; else not-a-set, its message giving how
 * many links of each type start at it. A key two nodes share is key-shared; countLeftOut counts, once a check, the
 * nodes it can't list: no-key.
 *
 * Its ε links are as many as the graph's elements, so the scan and the count each first read three sizes (Decision 5):
 * the ε and π links in the graph, from the count store, and the sum of each type's links out of every set, from the
 * sets' degrees. When the sums are the counts, every link starts at a set, and the items are read down from the sets
 * (FROM_SETS); else from the links (FROM_LINKS). Both list the same keys when every link starts at a set. Opens
 * nothing at load.
 */

const NAME = 'r6';
const T = require('./_thread');

const concepts = () => require('../catalog/graph/_concepts');

/** The labels of a superset and a set, which graph link-set puts under another. */
const SETS = Object.freeze(['Superset', 'Set']);
const WAY = Object.freeze({
  firmware: "It is one of firmware's own nodes, which its file in the firmware defines. If the IS_THE_CONCEPT_FOR or IS_A_SUPERSET_OF link that makes it a set was taken out since the install, a plain run of lifecycle seed-firmware puts it back only when the node at its other end is gone too, and makes that node again; lifecycle seed-firmware with --takeAll (it also rewrites every firmware node edited since) puts it back either way. No run of lifecycle seed-firmware takes out a HAS_ELEMENT or IS_A_SUPERSET_OF link added since that starts at it.",
  theirs: "It is another author's node: graph remove-relationship refuses a class-thread link, and graph delete-node leaves another author's node as its author wrote it.",
  set: "graph link-set puts it under a superset or set of a concept, which makes it a set; for another author's node it adds this instance's link and leaves the node as its author wrote it. graph delete-set deletes one of this instance's own sets once nothing is in it.",
  own: "No graph operation takes its links out: graph remove-relationship refuses a class-thread link, and graph delete-node refuses a node other nodes are elements through (holds-elements).",
});

/**
 * The way on for a finding's node, by the first that fits: firmware's own, a set as link-set takes one (whoever wrote
 * it: link-set adds this instance's link and leaves the node as written), another author's, its own.
 */
function wayOf(labels, node) {
  if (concepts().isFirmwareNode(node.address)) return WAY.firmware;
  if (node.address && labels.some((l) => SETS.includes(l))) return WAY.set;
  if (!node.own) return WAY.theirs;
  return WAY.own;
}

/** The kinds of item read from the links: the nodes an ε link starts at, and those a π link does. */
const FROM_LINKS = () => [T.starts('TERM'), T.starts('PROP')];

/** The one kind read down from the sets: each set, once, that starts an ε or π link (Decision 5). */
function FROM_SETS() {
  const { INIT, PROP, TERM } = concepts().rel();
  const match = (v) => `MATCH ()-[:${INIT}]->()-[:${PROP}*0..${T.DEPTH}]->(${v})
     WITH DISTINCT ${v}
     WHERE EXISTS { (${v})-[:${TERM}]->() } OR EXISTS { (${v})-[:${PROP}]->() }
     WITH ${v}`;
  return [{ match, exists: () => { throw new Error('FROM_SETS is one kind, never an earlier one'); } }];
}

/** The three size reads: the ε and π links, then the sum of each out of every set, each set once. */
function sizeReads() {
  const { INIT, PROP, TERM } = concepts().rel();
  return {
    elements: `MATCH ()-[r:${TERM}]->() RETURN count(r) AS count`,
    subsets: `MATCH ()-[r:${PROP}]->() RETURN count(r) AS count`,
    fromSets: `MATCH ()-[:${INIT}]->()-[:${PROP}*0..${T.DEPTH}]->(s)
     WITH DISTINCT s
     RETURN sum(COUNT { (s)-[:${TERM}]->() }) AS elements, sum(COUNT { (s)-[:${PROP}]->() }) AS subsets`,
  };
}

const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /**
   * The read the scan and the count use on this graph now: 'sets' when every ε and π link starts at a set, else
   * 'links' (Decision 5). Three reads, none of an element.
   */
  async readFrom(read) {
    const q = sizeReads();
    const count = async (cypher) => { const rows = await read(cypher, {}); return rows.length ? Number(rows[0].count) || 0 : 0; };
    const elements = await count(q.elements);
    const subsets = await count(q.subsets);
    const rows = await read(q.fromSets, {});
    const sums = rows.length ? rows[0] : {};
    return (Number(sums.elements) || 0) === elements && (Number(sums.subsets) || 0) === subsets ? 'sets' : 'links';
  },

  /** The kinds of item for `from`, 'sets' or 'links'. */
  kinds(from) {
    if (from === 'sets') return FROM_SETS();
    if (from === 'links') return FROM_LINKS();
    throw new Error(`${NAME}: no read from ${JSON.stringify(from)}`);
  },

  async scan(read, scope, page) {
    if (!T.wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    return T.scan(read, self.kinds(await self.readFrom(read)), page);
  },

  /** What the scan can't list, over the graph: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!T.wholeGraph(scope)) return [];
    return [{ why: 'no-key', count: await T.countNoKey(read, self.kinds(await self.readFrom(read))) }];
  },

  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => i && typeof i.node === 'string' && i.node);
    if (!list.length) return [];
    const { INIT, PROP, TERM } = concepts().rel();
    const { out, rows } = await T.judge(read, list, [
      `${T.isSet('n')} AS isSet`,
      `COUNT { (n)-[:${TERM}]->() } AS elements`,
      `COUNT { (n)-[:${PROP}]->() } AS subsets`,
    ].join(', '));
    const R = require('../reads');
    const own = R.ownKeys();
    for (const { item, row } of rows) {
      if (row.isSet === true) continue;
      const node = R.nodeOf(row, own);
      const links = (n, type) => `${Number(n) || 0} ${type} ${Number(n) === 1 ? 'link' : 'links'}`;
      out.push({
        item,
        code: 'not-a-set',
        message: `The node ${T.whoOf(row)} starts ${links(row.elements, TERM)} and ${links(row.subsets, PROP)}, and it isn't a set: no ${INIT} link ends at it or at a set at most ${T.DEPTH} sets above it.`,
        node,
        fix: null,
        choice: { why: T.WHY, wayOn: wayOf(row.labels, node) },
      });
    }
    return out;
  },

  /** Why R6 can't run, or null: only a scope that isn't the graph; it needs no concept. */
  async canRun(read, scope) {
    return T.cannotRun(read, scope, []);
  },
};

module.exports = self;
