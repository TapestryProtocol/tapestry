'use strict';
/**
 * R1, "Every node is an instance of some node" (story graph-operations-first-slice #59, ADR
 * graph-operations-first-slice/0059). A concept reaches a node when a path runs from it by IS_THE_CONCEPT_FOR, down
 * IS_A_SUPERSET_OF at most 12 times (R2's and R8's bound, _rho.js's DEPTH), then by HAS_ELEMENT to the node. As in the
 * firmware's engine the concept is any node with that first link, whatever its labels, and so is the node it reaches.
 *
 * It judges the whole graph. Its items are { node: <tapestryKey> }, the walk's default subject, read from the key's index
 * a page at a time (Decision 2): each key that is text, not '' and not '{}', of a TapestryNode but tags and change
 * entries, which it neither lists nor counts, and the kinds below, which it counts. A key two nodes share is listed
 * once and left unjudged, key-shared. For each (Decision 1):
 *   holds        some concept other than word reaches it;
 *   only-word    word alone reaches it: the stricter reading, since word's class thread reaches nearly every element
 *                through the other concepts' supersets under its own;
 *   no-concept   nothing reaches it, the kernel's sentence.
 * Word is the node at _concepts.js's firmwareUuid('word'); `handle()` gives it, or null, and a suite may replace it. With
 * no address, or no concept at it in the graph, R1 can't run (Decision 5).
 *
 * countLeftOut(read, scope) counts what the scan leaves out, by the first kind a node fits (Decision 3): no-key, a
 * person node, a placeholder, the trust pipeline's card sets and cards. The walk adds the counts when R1 ends, once a
 * check. Opens nothing at load.
 */

const NAME = 'r1';
const { DEPTH } = require('./_rho');
const { isBarePlaceholder, barePlaceholderCypher } = require('../catalog/export/_scope');

/** What a node is, in Cypher, for node variable n. Tags and change entries are neither judged nor counted. */
const EXEMPT = 'NOT n:GraphChange AND NOT n:NostrEventTag';
const KEYED = "n:TapestryNode AND coalesce(n.tapestryKey > '' AND n.tapestryKey <> '{}', false)";
const PERSON = 'n:NostrUser';
/**
 * A node with no letter: a bare NostrEvent placeholder (shared barePlaceholderCypher), or a node seed-firmware made
 * for a b tag's claim (Context 4), whose address is text other than ''. leftOutOf reads an address the same way.
 */
const PLACEHOLDER = `(${barePlaceholderCypher('n')} OR (n.created_at IS NULL AND coalesce(n.uuid > '', false) AND size(labels(n)) = 1))`;
const TRUST = '(n:SetOfNostrUserWotMetricsCards OR n:NostrUserWotMetricsCard)';
const NOT_LEFT_OUT = `${EXEMPT} AND NOT ${PERSON} AND NOT ${PLACEHOLDER} AND NOT ${TRUST}`;

/** Each kind R1 counts and doesn't judge, in the order a node is put in the first it fits, and its read. */
const LEFT_OUT = Object.freeze([
  ['no-key', `MATCH (n) WHERE ${EXEMPT} AND NOT (${KEYED}) RETURN count(n) AS count`],
  ['person-node', `MATCH (n:TapestryNode:NostrUser) WHERE n.tapestryKey > '' AND n.tapestryKey <> '{}' AND ${EXEMPT} RETURN count(n) AS count`],
  ['placeholder', `MATCH (n:TapestryNode) WHERE n.tapestryKey > '' AND n.tapestryKey <> '{}' AND ${EXEMPT} AND NOT ${PERSON} AND ${PLACEHOLDER} RETURN count(n) AS count`],
  ['trust-pipeline-node', `MATCH (n:TapestryNode) WHERE n.tapestryKey > '' AND n.tapestryKey <> '{}' AND ${EXEMPT} AND NOT ${PERSON} AND NOT ${PLACEHOLDER} AND ${TRUST} RETURN count(n) AS count`],
]);

/** The same kinds from a node's labels and row fields, using the shared isBarePlaceholder test. */
function leftOutOf(labels, row) {
  if (labels.includes('NostrUser')) return 'person-node';
  const noLetter = row.noLetter === true;
  if (isBarePlaceholder({
    labels,
    created_at: noLetter ? null : 1,
    name: row.rawName,
    tapestryValue: row.tapestryValue,
    content: row.content,
    tagCount: row.tagCount,
  }) || (noLetter && typeof row.address === 'string' && row.address !== '' && labels.length === 1)) return 'placeholder';
  if (labels.includes('SetOfNostrUserWotMetricsCards') || labels.includes('NostrUserWotMetricsCard')) return 'trust-pipeline-node';
  return null;
}

// ── the way on (Decision 4) ──
const WHY = "rules check-brain only reports. Which concept a node belongs to, or whether it stays, is the owner's to say.";
/** The labels of a concept's header and the nodes graph create-concept, create-set and add-property make with it. */
const STRUCTURE = Object.freeze(['ConceptHeader', 'ListHeader', 'Superset', 'Set', 'JSONSchema', 'Property']);
const WAY = Object.freeze({
  structure: "graph add-to-concept refuses (made-elsewhere) to put a concept header, superset, set, JSON schema or property in the concept for its kind: graph create-concept, create-set and add-property make each with that wiring. If it is one of firmware's nodes, lifecycle seed-firmware with --takeAll (it also rewrites every firmware node edited since) puts back a membership firmware makes that was taken out since the install, where a plain run leaves it out.",
  firmware: "It is one of firmware's own nodes, which its file in the firmware defines: graph delete-node refuses it (firmware-node), and it changes only through the firmware. lifecycle seed-firmware with --takeAll (it also rewrites every firmware node edited since) puts back a membership firmware makes that was taken out since the install, where a plain run leaves it out.",
  theirs: "It is another author's node: graph delete-node leaves it as its author wrote it. Add it to one of this instance's concepts (graph add-to-concept).",
  onlyWord: 'Add it to a concept other than word (graph add-to-concept), or delete it (graph delete-node).',
  none: "Add it to a concept (graph add-to-concept). graph delete-node refuses a node no concept's class thread reaches at any depth (not-an-element).",
});

/** The way on for a finding's node, by the first that fits: structural, firmware's own, another author's, this instance's. */
function wayOf(labels, own, code, address) {
  if (labels.some((l) => STRUCTURE.includes(l))) return WAY.structure;
  if (concepts().isFirmwareNode(address)) return WAY.firmware;
  if (!own) return WAY.theirs;
  return code === 'only-word' ? WAY.onlyWord : WAY.none;
}

const wholeGraph = (scope) => !!scope && scope.kind === 'graph';
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const concepts = () => require('../catalog/graph/_concepts');

/** The read of a page of nodes: each node's columns, labels, whether it has a letter, and what reaches it. */
function judgeRead() {
  const R = require('../reads');
  const { INIT, PROP, TERM } = concepts().rel();
  const thread = (where) => `EXISTS { MATCH (n)<-[:${TERM}]-()<-[:${PROP}*0..${DEPTH}]-()<-[:${INIT}]-(h) WHERE ${where} }`;
  return `UNWIND $keys AS key
     MATCH (n:TapestryNode {tapestryKey: key})
     WHERE ${EXEMPT}
     WITH key, n, ${thread('NOT coalesce(h.uuid = $word, false)')} AS other
     RETURN key, ${R.nodeColumns('n')}, labels(n) AS labels, n.created_at IS NULL AS noLetter,
       n.name AS rawName, n.tapestryValue AS tapestryValue, n.content AS content,
       COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount, other,
       CASE WHEN other THEN false ELSE ${thread('h.uuid = $word')} END AS word`;
}

/** "<name>" (<address>) and its labels, or its address or key alone, for messages. */
function whoOf(row) {
  const name = typeof row.name === 'string' && row.name ? row.name : null;
  const where = (typeof row.address === 'string' && row.address) || row.key;
  const labels = [...row.labels].sort(byText).join(', ') || 'none';
  return `${name ? `"${name}" (${where})` : where}, labels ${labels},`;
}

const self = {
  name: NAME,
  // The placeholder test, for graph list-nodes' kind (ADR tapestry-explorer-nodes/0001 Decision 2): one test, so the
  // Nodes table and check-brain count the same placeholders. The rule registry reads no other property of a rule.
  PLACEHOLDER,
  // The nodes R1 judges, in Cypher for node variable n: the check wire takes the same ones (ADR check-wire/0001).
  JUDGED: `${KEYED} AND ${NOT_LEFT_OUT}`,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /** The address of this instance's word concept, or null; a suite may replace it. */
  handle() {
    return concepts().firmwareUuid('word');
  },

  async scan(read, scope, page) {
    if (!wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    const limit = page === undefined || page === null ? null : page.limit;
    if (limit !== null && (!Number.isInteger(limit) || limit < 1)) throw new Error(`a scan's page must be { after, limit, inclusive }, the limit a whole number from 1; got ${JSON.stringify(page)}`);
    const after = page && typeof page.after === 'string' ? page.after : null;
    const op = after !== null && page.inclusive === true ? '>=' : '>';
    // Straight from the key's index: the filter comes before the LIMIT, and keys are random, so a read passes about
    // a page's worth of nodes for each share of them it judges (Decision 2). DISTINCT: a key two nodes share is one item.
    const rows = await read(
      `MATCH (n:TapestryNode)
       WHERE n.tapestryKey ${op} $after AND n.tapestryKey <> '{}' AND ${NOT_LEFT_OUT}
       RETURN DISTINCT n.tapestryKey AS key ORDER BY key${limit === null ? '' : ` LIMIT ${limit}`}`,
      { after: after === null ? '' : after },
    );
    return rows.filter((r) => typeof r.key === 'string' && r.key).map((r) => ({ node: r.key }));
  },

  /** What the scan leaves out, counted over the graph, four reads: [{ why, count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!wholeGraph(scope)) return [];
    const out = [];
    for (const [why, cypher] of LEFT_OUT) {
      const rows = await read(cypher, {});
      out.push({ why, count: rows.length ? Number(rows[0].count) || 0 : 0 });
    }
    return out;
  },

  async violations(items, read) {
    const keys = [...new Set(items.map((i) => i && i.node).filter((k) => typeof k === 'string' && k))];
    if (!keys.length) return [];
    const itemOf = new Map(items.map((i) => [i.node, i]));
    const word = self.handle();
    if (!word) return keys.map((k) => ({ item: itemOf.get(k), unjudged: true, code: 'no-address' }));
    const R = require('../reads');
    const own = R.ownKeys();
    const rows = await read(judgeRead(), { keys, word });
    // A key's rows: one node, or more when nodes share it.
    const held = new Map();
    for (const row of rows) {
      if (typeof row.key !== 'string' || !itemOf.has(row.key)) continue;
      if (!held.has(row.key)) held.set(row.key, []);
      held.get(row.key).push(row);
    }
    const out = [];
    for (const [key, all] of held) {
      const item = itemOf.get(key);
      // Nodes that share a key aren't judged: which one the key names is R0's to say once it lists shared keys.
      if (all.length > 1) { out.push({ item, unjudged: true, code: 'key-shared' }); continue; }
      const row = all[0];
      const labels = Array.isArray(row.labels) ? row.labels : [];
      const kind = leftOutOf(labels, row);
      if (kind) { out.push({ item, unjudged: true, code: kind }); continue; }
      if (row.other === true) continue;
      const code = row.word === true ? 'only-word' : 'no-concept';
      const node = R.nodeOf(row, own);
      const who = whoOf({ ...row, labels });
      out.push({
        item,
        code,
        message: code === 'only-word'
          ? `The node ${who} is an instance of word alone: word's class thread reaches it, and no other concept's does. R1 asks here for a concept other than word, since word's class thread reaches nearly every element through the other concepts' supersets.`
          : `The node ${who} is an instance of no concept: no concept's class thread reaches it (IS_THE_CONCEPT_FOR to a superset, IS_A_SUPERSET_OF at most ${DEPTH} sets down, then HAS_ELEMENT).`,
        node,
        fix: null,
        choice: { why: WHY, wayOn: wayOf(labels, node.own, code, node.address) },
      });
    }
    return out;
  },

  /**
   * Why R1 can't run, or null: a scope that isn't the graph; no address for word; or no concept at that address in the
   * graph, where word would be taken for any other concept and an only-word node would hold (Decision 5). The last is
   * one read, of one row at most, each call.
   */
  async canRun(read, scope) {
    if (!wholeGraph(scope)) return 'it judges the whole graph, so it runs only with scope graph';
    const word = self.handle();
    if (!word) return "this instance has no assistant key, or its firmware has no word concept, so word has no address to tell a node only word's class thread reaches";
    const { INIT } = concepts().rel();
    const found = await read(`MATCH (h:TapestryNode {uuid: $word})-[:${INIT}]->() RETURN h.tapestryKey AS key LIMIT 1`, { word });
    if (!found.length) return `no concept is at word's address on this instance, ${word}, in the graph (a TapestryNode with that uuid and a ${INIT} link), so a node only word's class thread reaches couldn't be told from one another concept reaches; if word's header is gone, a plain run of lifecycle seed-firmware makes it again with its links, and if only its ${INIT} link is gone, lifecycle seed-firmware --takeAll (it also rewrites every firmware node edited since) puts that back`;
    return null;
  },
};

module.exports = self;
