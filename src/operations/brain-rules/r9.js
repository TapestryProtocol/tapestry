'use strict';
/**
 * R9, "Every set is an instance of τ" (story graph-operations-first-slice #62, ADR graph-operations-first-slice/0062).
 * τ is this instance's set concept, the node at _concepts.js's firmwareUuid('set'); `handles()` gives its address, and
 * a suite may replace it. The firmware's engine runs R9 only when the graph holds τ, and so does this rule: with no
 * TapestryNode at τ's address, canRun answers the gate, no-set-concept, which rules check-brain puts in notRun
 * (Decision 5). A set is a node an IS_THE_CONCEPT_FOR link ends at, or one at most 12 sets below such a node by
 * IS_A_SUPERSET_OF; an instance of τ is an element of a set on τ's class thread, 12 sets down at most. The engine reads
 * no labels, and neither does this rule.
 *
 * It judges the whole graph. Its items are { node: <tapestryKey> }: the nodes an IS_THE_CONCEPT_FOR or an
 * IS_A_SUPERSET_OF link ends at, read a kind at a time and merged, each key once (Decision 2). One that is a set and no
 * instance of τ is not-in-set-concept; one that isn't a set holds here, as its parent is R6's finding. countLeftOut
 * counts, once a check, the nodes of those kinds it can't list: no-key. Opens nothing at load.
 */

const NAME = 'r9';
const T = require('./_thread');
const S = require('./_sorts');

const TAU = 'set';
const KINDS = () => [T.ends('INIT'), T.ends('PROP')];

const WAY = Object.freeze({
  firmware: "It is one of firmware's own sets. graph add-to-concept refuses the set concept (made-elsewhere). A plain run of lifecycle seed-firmware doesn't put back a membership taken out since the install; lifecycle seed-firmware --takeAll (it also rewrites every firmware node edited since) does.",
  theirs: "It is another author's set: graph add-to-concept refuses the set concept (made-elsewhere), naming graph create-set, and no graph operation puts another author's set there.",
  set: "graph add-to-concept refuses to put a set in the set concept (made-elsewhere): graph create-set makes each set with its place there, and graph create-concept each superset. graph delete-set deletes one of this instance's own sets once nothing is in it.",
  own: "It is a set by its class-thread links alone. graph add-to-concept refuses the set concept (made-elsewhere). graph remove-relationship refuses the class-thread link that makes it a set, and graph unlink-set refuses a node that isn't a set by its labels and address (not-a-set).",
});

const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /** The address of this instance's set concept, or null; a suite may replace it. */
  handles() {
    return { tau: T.handle(TAU) };
  },

  async scan(read, scope, page) {
    if (!T.wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    return T.scan(read, KINDS(), page);
  },

  /** What the scan can't list, over the graph, one read a kind: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!T.wholeGraph(scope)) return [];
    return [{ why: 'no-key', count: await T.countNoKey(read, KINDS()) }];
  },

  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => i && typeof i.node === 'string' && i.node);
    if (!list.length) return [];
    const params = self.handles();
    if (!params.tau) return [...new Map(list.map((i) => [i.node, i])).values()].map((item) => ({ item, unjudged: true, code: 'no-address' }));
    const { out, rows } = await T.judge(read, list, 'elementId(n) AS id');
    if (!rows.length) return out;
    const sorts = await S.sortsOf(read, rows.map((r) => r.item.node), params, { set: true });
    const R = require('../reads');
    const own = R.ownKeys();
    const { INIT } = require('../catalog/graph/_concepts').rel();
    for (const { item, row } of rows) {
      const got = sorts.get(item.node);
      if (!got || !got.isSet || got.tau) continue;
      const node = R.nodeOf(row, own);
      out.push({
        item,
        code: 'not-in-set-concept',
        message: `The node ${T.whoOf(row)} is a set, the end of an ${INIT} link or at most ${T.DEPTH} sets below one, and no class thread of the set concept (${params.tau}) reaches it, so it isn't an instance of τ.`,
        node,
        fix: null,
        choice: { why: T.WHY, wayOn: S.wayOf(WAY, row.labels, node) },
      });
    }
    return out;
  },

  /**
   * Why R9 can't run, or null (Decision 5): a scope that isn't the graph, or no address for τ; with no TapestryNode at
   * τ's address, the engine's gate, { why: 'no-set-concept', reason }; with one there that starts no
   * IS_THE_CONCEPT_FOR link, every set would be a finding. One read of one row at most, then T.cannotRun's.
   */
  async canRun(read, scope) {
    const { tau } = self.handles();
    const need = [{ slug: TAU, at: tau, so: 'every set would be a finding' }];
    if (!T.wholeGraph(scope) || !tau) return T.cannotRun(read, scope, need);
    const held = await read('MATCH (h:TapestryNode {uuid: $at}) RETURN h.tapestryKey AS key LIMIT 1', { at: tau });
    if (!held.length) return { why: 'no-set-concept', reason: `the graph holds no set concept at ${tau} (a TapestryNode with that uuid), and the firmware's engine runs R9 only when it does` };
    return T.cannotRun(read, scope, need);
  },
};

module.exports = self;
