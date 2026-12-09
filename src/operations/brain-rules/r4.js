'use strict';
/**
 * R4, "No node is of two sorts" (story graph-operations-first-slice #62, ADR graph-operations-first-slice/0062). The
 * firmware's engine has four sorts: the instances of κ (concepts), the instances of ρ (relationship types), the sets,
 * and the instances of ν (intensions). An instance is an element of a set on the concept's class thread, 12 sets down
 * at most; a set is a node an IS_THE_CONCEPT_FOR link ends at, or one at most 12 sets below such a node. The engine
 * reads no labels, and neither does this rule. κ, ρ and ν are the nodes at _concepts.js's
 * firmwareUuid('concept-header'), firmwareUuid('relationship-type') and firmwareUuid('validation-tool'); `handles()`
 * gives their addresses, and a suite may replace it.
 *
 * It judges the whole graph. Its items are { node: <tapestryKey> }: the instances of κ, of ρ and of ν, read a kind at
 * a time and merged, each key once. Every pair of sorts holds one of the three, so a node of two sorts is among them
 * (Decision 2). A node of two sorts or more is two-sorts, its message naming each in the engine's order. countLeftOut
 * counts, once a check, the nodes of those kinds it can't list: no-key. Opens nothing at load.
 */

const NAME = 'r4';
const T = require('./_thread');
const S = require('./_sorts');

const KAPPA = 'concept-header';
const RHO = 'relationship-type';
const NU = 'validation-tool';
const KINDS = () => [T.instancesOf('kappa'), T.instancesOf('rho'), T.instancesOf('nu')];

const WAY = Object.freeze({
  firmware: "It is one of firmware's own nodes. graph remove-from-concept takes it out of the relationship type or validation tool concept where it was put since the install, and refuses a membership firmware's definition makes (firmware-membership). Installing the firmware again (lifecycle seed-firmware) keeps a membership added since.",
  theirs: "It is another author's node. graph remove-from-concept takes it out of the relationship type or validation tool concept where this instance put it, and refuses a membership its author's letter claims (author-claim), which the next import would make again.",
  header: "It is a concept header. graph remove-from-concept takes it out of the relationship type or validation tool concept, and refuses to take it out of the concept for concepts (made-elsewhere), which it leaves only when graph delete-concept deletes its concept. A class-thread link that makes it a set stays: graph remove-relationship refuses one, and graph unlink-set refuses a node that isn't a set by its labels and address (not-a-set).",
  made: "It is a concept's JSON schema, superset, set or property, which another graph operation makes with its wiring: graph add-to-concept and graph remove-from-concept refuse it (made-elsewhere). graph delete-concept deletes one of this instance's own concepts with its parts, and graph delete-set one of its own sets, once nothing depends on it.",
  own: "graph remove-from-concept takes it out of the relationship type or validation tool concept, unless it is an instance of a concept whose elements another graph operation makes, such as the JSON schema or property concept (made-elsewhere). It refuses to leave it in no concept but word, or to take it out of the concept for concepts (made-elsewhere). A class-thread link that makes it a set stays: graph remove-relationship refuses one, and graph unlink-set refuses a node that isn't a set by its labels and address (not-a-set).",
});

const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /** The addresses of this instance's concepts for concepts, relationship types and validation tools, or null; a suite may replace it. */
  handles() {
    return { kappa: T.handle(KAPPA), rho: T.handle(RHO), nu: T.handle(NU) };
  },

  async scan(read, scope, page) {
    if (!T.wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    return T.scan(read, KINDS(), page, self.handles());
  },

  /** What the scan can't list, over the graph, one read a kind: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!T.wholeGraph(scope)) return [];
    return [{ why: 'no-key', count: await T.countNoKey(read, KINDS(), self.handles()) }];
  },

  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => i && typeof i.node === 'string' && i.node);
    if (!list.length) return [];
    const params = self.handles();
    if (!params.kappa || !params.rho || !params.nu) return [...new Map(list.map((i) => [i.node, i])).values()].map((item) => ({ item, unjudged: true, code: 'no-address' }));
    const { out, rows } = await T.judge(read, list, 'elementId(n) AS id');
    if (!rows.length) return out;
    const sorts = await S.sortsOf(read, rows.map((r) => r.item.node), params, { set: true });
    const R = require('../reads');
    const own = R.ownKeys();
    const { INIT } = require('../catalog/graph/_concepts').rel();
    for (const { item, row } of rows) {
      const got = sorts.get(item.node);
      if (!got) continue;
      const of = S.SORTS.filter((s) => (s.param ? got[s.param] : got.isSet));
      if (of.length < 2) continue;
      const node = R.nodeOf(row, own);
      const says = of.map((s) => sortOf(s.name, params, INIT));
      out.push({
        item,
        code: 'two-sorts',
        message: `The node ${T.whoOf(row)} is of ${of.length} sorts, where a node is of one at most: ${says.slice(0, -1).join('; ')} and ${says[says.length - 1]}.`,
        node,
        fix: null,
        choice: { why: T.WHY, wayOn: S.wayOf(WAY, row.labels, node) },
      });
    }
    return out;
  },

  /** Why R4 can't run, or null: a scope that isn't the graph, or no concept for concepts, relationship types or validation tools (Decision 5). */
  async canRun(read, scope) {
    const { kappa, rho, nu } = self.handles();
    return T.cannotRun(read, scope, [
      { slug: KAPPA, at: kappa, so: 'no node would be of the sort concept' },
      { slug: RHO, at: rho, so: 'no node would be of the sort relationship type' },
      { slug: NU, at: nu, so: 'no node would be of the sort intension' },
    ]);
  },
};

/** A sort, as a message gives it. */
function sortOf(name, { kappa, rho, nu }, INIT) {
  if (name === 'concept') return `a concept, an instance of the concept for concepts (${kappa})`;
  if (name === 'relationship type') return `a relationship type, an instance of the relationship type concept (${rho})`;
  if (name === 'set') return `a set, the end of an ${INIT} link or at most ${T.DEPTH} sets below one`;
  return `an intension, an instance of the validation tool concept (${nu})`;
}

module.exports = self;
