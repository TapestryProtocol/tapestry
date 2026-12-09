'use strict';
/**
 * R5, "Every concept has exactly one superset" (story graph-operations-first-slice #61, ADR
 * graph-operations-first-slice/0061). The firmware's engine reads it in three parts, and so does this rule:
 *   (a) each instance of κ, the concept-header concept, has exactly one IS_THE_CONCEPT_FOR target;
 *   (b) each node an IS_THE_CONCEPT_FOR link ends at is an instance of σ, the superset concept;
 *   (c) each instance of σ is a set: the end of an IS_THE_CONCEPT_FOR link, or below one by IS_A_SUPERSET_OF.
 * An instance is an element of a set on the concept's class thread, 12 sets down at most; the engine reads no labels,
 * and neither does this rule. κ and σ are the nodes at _concepts.js's firmwareUuid('concept-header') and
 * firmwareUuid('superset'); `handles()` gives their addresses, and a suite may replace it.
 *
 * It judges the whole graph. Its items are { node: <tapestryKey> }: the instances of κ, the nodes an
 * IS_THE_CONCEPT_FOR link ends at, and the instances of σ, read a kind at a time and merged, each key once
 * (Decision 2). For each, every part that applies (Decision 3):
 *   no-superset                        an instance of κ with no IS_THE_CONCEPT_FOR target;
 *   many-supersets                     an instance of κ with more than one (two links to one node are one, as the
 *                                      engine keeps a triple once);
 *   superset-not-in-superset-concept   an IS_THE_CONCEPT_FOR target that isn't an instance of σ;
 *   not-a-set                          an instance of σ that isn't a set.
 * countLeftOut counts, once a check, the nodes of those kinds it can't list: no-key. Opens nothing at load.
 */

const NAME = 'r5';
const T = require('./_thread');

const KAPPA = 'concept-header';
const SIGMA = 'superset';
const concepts = () => require('../catalog/graph/_concepts');
const KINDS = () => [T.instancesOf('kappa'), T.ends('INIT'), T.instancesOf('sigma')];

/** The labels of a superset and a set, which graph link-set puts under another. */
const SETS = Object.freeze(['Superset', 'Set']);
const THEIRS = "It is another author's node: graph remove-relationship refuses a class-thread link, and no graph operation changes another author's concept or superset.";
const WAY = Object.freeze({
  'no-superset': {
    firmware: "It is one of firmware's own concepts, which its file in the firmware defines. If its IS_THE_CONCEPT_FOR link was taken out since the install, lifecycle seed-firmware with --takeAll (it also rewrites every firmware node edited since) puts it back, where a plain run leaves it out; if its superset is gone, a plain run makes it again with its links. No run of lifecycle seed-firmware takes it out of the concept for concepts if it was put there since.",
    own: "A concept with no superset has no class thread to hold an element: graph add-to-concept refuses it (no-superset), no graph operation gives an existing concept one, and graph delete-concept refuses it too (no-superset). That refusal names POST /api/normalize/skeleton, which makes a concept its superset. graph create-concept makes a concept with its superset.",
  },
  'many-supersets': {
    firmware: "It is one of firmware's own concepts, which its file in the firmware defines with one superset. No run of lifecycle seed-firmware takes out an IS_THE_CONCEPT_FOR link added since the install, with --takeAll or without, and graph remove-relationship refuses a class-thread link.",
    own: "graph remove-relationship refuses a class-thread link, so no graph operation takes the second IS_THE_CONCEPT_FOR link out. graph delete-concept deletes one of this instance's own concepts once nothing depends on it, and graph create-concept makes one with a single superset.",
  },
  'superset-not-in-superset-concept': {
    firmware: "It is one of firmware's own supersets. graph add-to-concept refuses to put a superset in the superset concept (made-elsewhere). If its membership there was taken out since the install, lifecycle seed-firmware with --takeAll (it also rewrites every firmware node edited since) puts it back, where a plain run leaves it out. No run of lifecycle seed-firmware takes out an IS_THE_CONCEPT_FOR link added since that ends at it. A fresh install of firmware v1.0.0 leaves some of firmware's own supersets out of the superset concept (ledger row 2026-12-08-install-leaves-supersets-outside-sigma), and no run of lifecycle seed-firmware puts those there: for them, the way on is a change to the install.",
    own: "graph add-to-concept refuses to put a superset in the superset concept (made-elsewhere): graph create-concept makes each superset with that place. graph delete-concept deletes one of this instance's own concepts, with its superset, once nothing depends on it.",
  },
  'not-a-set': {
    firmware: "It is one of firmware's own nodes, which its file in the firmware defines. If the IS_THE_CONCEPT_FOR or IS_A_SUPERSET_OF link that makes it a set was taken out since the install, a plain run of lifecycle seed-firmware puts it back only when the node at its other end is gone too, and makes that node again; lifecycle seed-firmware with --takeAll (it also rewrites every firmware node edited since) puts it back either way. No run of lifecycle seed-firmware takes it out of the superset concept if it was put there since.",
    set: "graph link-set puts it under a superset or set of a concept, which makes it a set; for another author's node it adds this instance's link and leaves the node as its author wrote it. graph delete-set deletes one of this instance's own sets once nothing is in it.",
    own: "No graph operation takes it out of the superset concept or makes it a set: graph remove-from-concept refuses it (made-elsewhere), since the superset concept's class thread reaches it, and graph link-set takes only a set or a superset with an address.",
  },
});

/**
 * The way on for a finding's node, by the first that fits: firmware's own, a set or superset as graph link-set takes
 * one (its label and an address, whoever wrote it: link-set adds this instance's link and leaves the node as written),
 * another author's, the instance's own.
 */
function wayOf(code, labels, node) {
  const way = WAY[code];
  if (concepts().isFirmwareNode(node.address)) return way.firmware;
  if (code === 'not-a-set' && node.address && labels.some((l) => SETS.includes(l))) return way.set;
  if (!node.own) return THEIRS;
  return way.own;
}

const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /** The addresses of this instance's concepts for concepts and for supersets, or null; a suite may replace it. */
  handles() {
    return { kappa: T.handle(KAPPA), sigma: T.handle(SIGMA) };
  },

  async scan(read, scope, page) {
    if (!T.wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    const { kappa, sigma } = self.handles();
    return T.scan(read, KINDS(), page, { kappa, sigma });
  },

  /** What the scan can't list, over the graph, one read a kind: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!T.wholeGraph(scope)) return [];
    const { kappa, sigma } = self.handles();
    return [{ why: 'no-key', count: await T.countNoKey(read, KINDS(), { kappa, sigma }) }];
  },

  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => i && typeof i.node === 'string' && i.node);
    if (!list.length) return [];
    const { kappa, sigma } = self.handles();
    if (!kappa || !sigma) return [...new Map(list.map((i) => [i.node, i])).values()].map((item) => ({ item, unjudged: true, code: 'no-address' }));
    const { INIT } = concepts().rel();
    const { out, rows } = await T.judge(read, list, [
      `${T.inst('n', 'kappa')} AS isConcept`,
      `[(n)-[:${INIT}]->(s) | elementId(s)] AS targets`,
      `EXISTS { ()-[:${INIT}]->(n) } AS isSuperset`,
      `${T.inst('n', 'sigma')} AS inSigma`,
      `${T.isSet('n')} AS isSet`,
    ].join(', '), { kappa, sigma });
    const R = require('../reads');
    const own = R.ownKeys();
    for (const { item, row } of rows) {
      const supersets = new Set(Array.isArray(row.targets) ? row.targets : []).size;
      const codes = [];
      if (row.isConcept === true && supersets === 0) codes.push('no-superset');
      if (row.isConcept === true && supersets > 1) codes.push('many-supersets');
      if (row.isSuperset === true && row.inSigma !== true) codes.push('superset-not-in-superset-concept');
      if (row.inSigma === true && row.isSet !== true) codes.push('not-a-set');
      if (!codes.length) continue;
      const node = R.nodeOf(row, own);
      const who = T.whoOf(row);
      for (const code of codes) {
        out.push({ item, code, message: messageOf(code, who, { kappa, sigma, supersets, INIT }), node, fix: null, choice: { why: T.WHY, wayOn: wayOf(code, row.labels, node) } });
      }
    }
    return out;
  },

  /** Why R5 can't run, or null: a scope that isn't the graph, or no concept for concepts or for supersets (Decision 6). */
  async canRun(read, scope) {
    const { kappa, sigma } = self.handles();
    return T.cannotRun(read, scope, [
      { slug: KAPPA, at: kappa, so: "no concept would be judged for its supersets" },
      { slug: SIGMA, at: sigma, so: 'every superset would be a finding' },
    ]);
  },
};

function messageOf(code, who, { kappa, sigma, supersets, INIT }) {
  const concept = `an instance of the concept for concepts (${kappa})`;
  if (code === 'no-superset') return `The node ${who} is ${concept}, and no ${INIT} link starts at it, so this concept has no superset.`;
  if (code === 'many-supersets') return `The node ${who} is ${concept}, and its ${INIT} links end at ${supersets} nodes, so this concept has ${supersets} supersets where it has one.`;
  if (code === 'superset-not-in-superset-concept') return `The node ${who} is the end of an ${INIT} link, so it is a superset, and no class thread of the superset concept (${sigma}) reaches it, so it isn't an instance of σ.`;
  return `The node ${who} is an instance of the superset concept (${sigma}), and it isn't a set: no ${INIT} link ends at it or at a set at most ${T.DEPTH} sets above it.`;
}

module.exports = self;
