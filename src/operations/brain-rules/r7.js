'use strict';
/**
 * R7, "Every concept is validated by one intension" (story graph-operations-first-slice #62, ADR
 * graph-operations-first-slice/0062), in two parts:
 *   (a) each instance of κ, the concept-header concept, is the end of β links, IS_THE_JSON_SCHEMA_FOR, from exactly
 *       one node;
 *   (b) each node a β link starts at is an instance of ν, the validation-tool concept, and its β links end at one
 *       node.
 * Two links between the same two nodes are one, as the engine keeps a triple once. Part (b) is the firmware's engine's
 * code. Part (a) reads the sentence's "one" as exactly one, as ruled on 2026-12-09 (ADR 0062 Amendment 1), where the
 * engine's code asks for one or more.
 * An instance is an element of a set on the concept's class thread, 12 sets down at most; the engine reads no labels,
 * and neither does this rule. κ and ν are the nodes at _concepts.js's firmwareUuid('concept-header') and
 * firmwareUuid('validation-tool'); `handles()` gives their addresses, and a suite may replace it.
 *
 * It judges the whole graph. Its items are { node: <tapestryKey> }: the instances of κ and the nodes a β link starts
 * at, read a kind at a time and merged, each key once (Decision 2). For each, every part that applies:
 *   not-validated      an instance of κ that no β link ends at;
 *   validated-many     an instance of κ that β links from more than one node end at;
 *   not-an-intension   a node a β link starts at that isn't an instance of ν;
 *   validates-many     a node whose β links end at more than one node.
 * countLeftOut counts, once a check, the nodes of those kinds it can't list: no-key. Opens nothing at load.
 */

const NAME = 'r7';
const T = require('./_thread');
const S = require('./_sorts');

const KAPPA = 'concept-header';
const NU = 'validation-tool';
const concepts = () => require('../catalog/graph/_concepts');
const KINDS = () => [T.instancesOf('kappa'), T.starts('SCHEMA')];

const NO_LINK = 'no graph operation adds or takes out an IS_THE_JSON_SCHEMA_FOR link: graph add-relationship and graph remove-relationship refuse the type (reserved-type)';
/** What graph delete-node does with a node that validates the concept, whoever's the concept is (ADR 0062 Amendment 1). */
const DELETE_NODE = "graph delete-node deletes an extra one that is one of this instance's own elements, with its link, and refuses a JSON schema or another node another operation deletes (made-elsewhere), one of firmware's own nodes (firmware-node), another author's node (not-own-node), a node in no concept (not-an-element) and one other nodes are elements through (holds-elements).";
const WAY = Object.freeze({
  'not-validated': {
    firmware: `It is one of firmware's own concepts, and ${NO_LINK}. A plain run of lifecycle seed-firmware doesn't put back a link taken out since the install; lifecycle seed-firmware --takeAll (it also rewrites every firmware node edited since) does.`,
    theirs: `It is another author's concept, and ${NO_LINK}.`,
    own: `${NO_LINK[0].toUpperCase()}${NO_LINK.slice(1)}, graph create-concept makes each concept with its JSON schema linked, and graph set-schema refuses a concept with none linked (no-schema). Outside the graph operations, POST /api/normalize/skeleton with node "schema" makes a JSON schema and its link for a concept that has none linked; where a link was cut, it makes a second schema and leaves the first unlinked. graph delete-concept deletes one of this instance's own concepts once nothing depends on it, and refuses one whose JSON schema has lost its link (shared-part).`,
  },
  'validated-many': {
    firmware: `It is one of firmware's own concepts: graph remove-relationship refuses an IS_THE_JSON_SCHEMA_FOR link (reserved-type), graph delete-concept refuses a firmware concept (firmware-concept), and installing the firmware again (lifecycle seed-firmware) keeps a link added since the install. ${DELETE_NODE}`,
    theirs: `It is another author's concept: graph remove-relationship refuses an IS_THE_JSON_SCHEMA_FOR link (reserved-type), and graph delete-concept refuses a concept with a node that isn't this instance's own (not-own-node). ${DELETE_NODE}`,
    own: `graph remove-relationship refuses an IS_THE_JSON_SCHEMA_FOR link (reserved-type), and graph set-schema refuses a concept with more than one JSON schema node (no-schema). ${DELETE_NODE} graph delete-concept deletes the concept with every JSON schema that validates it, once nothing depends on it, and refuses it when a node that validates it isn't a JSON schema or validates another concept too (shared-part).`,
  },
  'not-an-intension': {
    firmware: "It is one of firmware's own nodes. graph add-to-concept puts a node in the validation tool concept, and refuses a concept's JSON schema (made-elsewhere). A plain run of lifecycle seed-firmware doesn't put back a membership taken out since the install; lifecycle seed-firmware --takeAll (it also rewrites every firmware node edited since) does.",
    theirs: "It is another author's node. graph add-to-concept puts a node in the validation tool concept once its JSON fits that concept's schema, and graph remove-relationship refuses its IS_THE_JSON_SCHEMA_FOR link (reserved-type).",
    schema: "It is a concept's JSON schema, which graph create-concept makes an element of the JSON schema concept, whose superset is below the validation tool concept's. graph add-to-concept refuses it (made-elsewhere), and graph delete-concept deletes one of this instance's own concepts with its JSON schema once nothing depends on it.",
    own: "graph add-to-concept puts it in the validation tool concept once its JSON fits that concept's schema (invalid-fields otherwise), which makes it an intension, unless it is an instance of a concept whose elements another graph operation makes, such as the JSON schema or property concept (made-elsewhere). graph remove-relationship refuses to take its IS_THE_JSON_SCHEMA_FOR link out (reserved-type).",
  },
  'validates-many': {
    firmware: "It is one of firmware's own nodes: graph remove-relationship refuses an IS_THE_JSON_SCHEMA_FOR link (reserved-type), and installing the firmware again (lifecycle seed-firmware) keeps a link added since the install.",
    theirs: "It is another author's node, and graph remove-relationship refuses an IS_THE_JSON_SCHEMA_FOR link (reserved-type): no graph operation takes the extra one out.",
    own: 'graph remove-relationship refuses an IS_THE_JSON_SCHEMA_FOR link (reserved-type), so no graph operation takes the extra one out, and graph delete-concept refuses a concept whose JSON schema validates another (shared-part).',
  },
});

const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /** The addresses of this instance's concepts for concepts and for validation tools, or null; a suite may replace it. */
  handles() {
    return { kappa: T.handle(KAPPA), nu: T.handle(NU) };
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
    if (!params.kappa || !params.nu) return [...new Map(list.map((i) => [i.node, i])).values()].map((item) => ({ item, unjudged: true, code: 'no-address' }));
    const { SCHEMA } = concepts().rel();
    const { out, rows } = await T.judge(read, list, [
      `EXISTS { ()-[:${SCHEMA}]->(n) } AS validated`,
      `[(n)-[:${SCHEMA}]->(c) | elementId(c)] AS targets`,
      `[(s)-[:${SCHEMA}]->(n) | elementId(s)] AS sources`,
    ].join(', '));
    if (!rows.length) return out;
    const sorts = await S.sortsOf(read, rows.map((r) => r.item.node), params);
    const R = require('../reads');
    const own = R.ownKeys();
    for (const { item, row } of rows) {
      const got = sorts.get(item.node);
      if (!got) continue;
      const validates = new Set(Array.isArray(row.targets) ? row.targets : []).size;
      const validatedBy = new Set(Array.isArray(row.sources) ? row.sources : []).size;
      const codes = [];
      if (got.kappa && row.validated !== true) codes.push('not-validated');
      if (got.kappa && validatedBy > 1) codes.push('validated-many');
      if (validates > 0 && !got.nu) codes.push('not-an-intension');
      if (validates > 1) codes.push('validates-many');
      if (!codes.length) continue;
      const node = R.nodeOf(row, own);
      const who = T.whoOf(row);
      for (const code of codes) {
        out.push({ item, code, message: messageOf(code, who, { ...params, validates, validatedBy, SCHEMA }), node, fix: null, choice: { why: T.WHY, wayOn: S.wayOf(WAY[code], row.labels, node) } });
      }
    }
    return out;
  },

  /** Why R7 can't run, or null: a scope that isn't the graph, or no concept for concepts or for validation tools (Decision 5). */
  async canRun(read, scope) {
    const { kappa, nu } = self.handles();
    return T.cannotRun(read, scope, [
      { slug: KAPPA, at: kappa, so: 'no concept would be judged for its intension' },
      { slug: NU, at: nu, so: 'every node that validates a concept would be a finding' },
    ]);
  },
};

function messageOf(code, who, { kappa, nu, validates, validatedBy, SCHEMA }) {
  if (code === 'not-validated') return `The node ${who} is an instance of the concept for concepts (${kappa}), and no ${SCHEMA} link ends at it, so no intension validates this concept.`;
  if (code === 'validated-many') return `The node ${who} is an instance of the concept for concepts (${kappa}), and ${SCHEMA} links from ${validatedBy} nodes end at it, so ${validatedBy} nodes validate this concept, where one intension validates a concept.`;
  if (code === 'not-an-intension') return `The node ${who} starts an ${SCHEMA} link, so it validates a concept, and no class thread of the validation tool concept (${nu}) reaches it, so it isn't an intension.`;
  return `The node ${who} starts ${SCHEMA} links to ${validates} nodes, so it validates ${validates} concepts, where an intension validates one.`;
}

module.exports = self;
