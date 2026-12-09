'use strict';
/**
 * R3, "Every node with an instance is an instance of κ" (story graph-operations-first-slice #61, ADR
 * graph-operations-first-slice/0061). As in the firmware's engine, a node with an instance is any node an
 * IS_THE_CONCEPT_FOR link starts at whose class thread (that link, IS_A_SUPERSET_OF at most 12 sets down, then
 * HAS_ELEMENT) reaches an element, whatever its labels. κ is this instance's concept-header concept, the node at
 * _concepts.js's firmwareUuid('concept-header'); `handles()` gives its address, and a suite may replace it.
 *
 * It judges the whole graph. Its items are { node: <tapestryKey> }, the nodes an IS_THE_CONCEPT_FOR link starts at,
 * read from that link's type a page at a time (Decision 2); a key two nodes share is key-shared. For each (Decision 3):
 *   holds           its class thread reaches no element, or κ's class thread reaches it;
 *   not-a-concept   its class thread reaches an element, and κ's doesn't reach it.
 * countLeftOut counts, once a check, the nodes an IS_THE_CONCEPT_FOR link starts at that it can't list: no-key.
 * Opens nothing at load.
 */

const NAME = 'r3';
const T = require('./_thread');

const KAPPA = 'concept-header';
const concepts = () => require('../catalog/graph/_concepts');
const KINDS = () => [T.starts('INIT')];

/** The labels of a concept header, which graph create-concept makes with its place in the concept for concepts. */
const HEADER = Object.freeze(['ConceptHeader', 'ListHeader']);
const WAY = Object.freeze({
  firmware: "It is one of firmware's own nodes, which its file in the firmware defines. The install puts each of firmware's concept headers in the concept for concepts: lifecycle seed-firmware with --takeAll (it also rewrites every firmware node edited since) puts back such a membership taken out since the install, where a plain run leaves it out. No run of lifecycle seed-firmware takes out an IS_THE_CONCEPT_FOR link added since.",
  header: "graph add-to-concept refuses (made-elsewhere) to put a concept header in the concept for concepts: graph create-concept makes each header with that place. graph delete-concept deletes one of this instance's own concepts once nothing depends on it.",
  theirs: "It is another author's node, and no graph operation puts another author's concept in this instance's concept for concepts: graph add-to-concept refuses that concept (made-elsewhere), naming graph create-concept.",
  other: "It isn't a concept header, yet an IS_THE_CONCEPT_FOR link starts at it, so its elements make it a concept. graph remove-relationship refuses a class-thread link, and graph add-to-concept refuses the concept for concepts (made-elsewhere): graph create-concept makes a concept with its header, superset and place.",
});

/** The way on for a node, by the first that fits: firmware's own, another author's, a header, any other node. */
function wayOf(labels, node) {
  if (concepts().isFirmwareNode(node.address)) return WAY.firmware;
  if (!node.own) return WAY.theirs;
  if (labels.some((l) => HEADER.includes(l))) return WAY.header;
  return WAY.other;
}

const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /** The address of this instance's concept for concepts, or null; a suite may replace it. */
  handles() {
    return { kappa: T.handle(KAPPA) };
  },

  async scan(read, scope, page) {
    if (!T.wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    return T.scan(read, KINDS(), page);
  },

  /** What the scan can't list, over the graph, one read: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!T.wholeGraph(scope)) return [];
    return [{ why: 'no-key', count: await T.countNoKey(read, KINDS()) }];
  },

  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => i && typeof i.node === 'string' && i.node);
    if (!list.length) return [];
    const { kappa } = self.handles();
    if (!kappa) return [...new Map(list.map((i) => [i.node, i])).values()].map((item) => ({ item, unjudged: true, code: 'no-address' }));
    const { INIT, PROP, TERM } = concepts().rel();
    const { out, rows } = await T.judge(read, list, [
      `EXISTS { MATCH (n)-[:${INIT}]->()-[:${PROP}*0..${T.DEPTH}]->()-[:${TERM}]->() } AS hasInstance`,
      `${T.inst('n', 'kappa')} AS isConcept`,
    ].join(', '), { kappa });
    const R = require('../reads');
    const own = R.ownKeys();
    for (const { item, row } of rows) {
      if (row.hasInstance !== true || row.isConcept === true) continue;
      const node = R.nodeOf(row, own);
      out.push({
        item,
        code: 'not-a-concept',
        message: `The node ${T.whoOf(row)} starts an ${INIT} link whose class thread reaches an element, so it is a concept with an instance, and no class thread of the concept for concepts (${kappa}) reaches it (${TERM} from its superset or a set at most ${T.DEPTH} sets below), so it isn't an instance of κ.`,
        node,
        fix: null,
        choice: { why: T.WHY, wayOn: wayOf(row.labels, node) },
      });
    }
    return out;
  },

  /** Why R3 can't run, or null: a scope that isn't the graph, or no concept for concepts to read (Decision 6). */
  async canRun(read, scope) {
    return T.cannotRun(read, scope, [{ slug: KAPPA, at: self.handles().kappa, so: 'every concept with an element would be a finding' }]);
  },
};

module.exports = self;
