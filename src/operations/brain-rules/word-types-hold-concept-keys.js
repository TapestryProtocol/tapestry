'use strict';
/**
 * word-types-hold-concept-keys, the kept entry "A node's wordTypes hold the key of each concept whose class thread
 * reaches it" (story graph-operations-first-slice #60, ADR graph-operations-first-slice/0060 Decisions 1 and 2).
 *
 * The rule is the old rulebook's, src/operations/rules/word-types-hold-concept-keys.js (ADR 0047, its repair ADR 0054),
 * required inside the calls that run it and never at load: its scan, its findings, their ids, fixes and ways on, and
 * its no-json and unreadable-json are that rule's, so rules check-brain and rules check give the same findings with the
 * same ids, and rules repair takes either. A finding's fix says what rules repair would do; check-brain never runs it.
 * When the old rulebook is taken out, that file moves into this folder and this entry requires it here.
 *
 * Over the graph, a concept or a node, as the old rule lists them. Before a page goes to the old rule:
 *   key-shared   a key more than one node holds, left unjudged and not handed on (the old rule reads one row a key);
 * and countLeftOut, over the graph only, once a check:
 *   no-key       a node a concept's class thread reaches, not a tag or a change entry, that the old scan can't list:
 *                no TapestryNode label, or a tapestryKey that isn't text other than ''.
 */

const NAME = 'word-types-hold-concept-keys';
const K = require('./_keys');

const old = () => require('../rules/word-types-hold-concept-keys');
const concepts = () => require('../catalog/graph/_concepts');
const SCOPES = Object.freeze(['graph', 'concept', 'node']);

/**
 * The count of no-key: each node the old scan's class thread reaches and can't list, one read. It walks down from the
 * headers, each set once (WITH DISTINCT), as a read from every node up was planned with the walk before the filter
 * (ADR 0060, Measured).
 */
function noKeyRead() {
  const { INIT, PROP, TERM } = concepts().rel();
  return `MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..]->(s)
     WHERE h:ConceptHeader OR h:ListHeader
     WITH DISTINCT s
     MATCH (s)-[:${TERM}]->(e)
     WHERE NOT e:GraphChange AND NOT e:NostrEventTag AND NOT coalesce(e:TapestryNode AND e.tapestryKey > '', false)
     RETURN count(DISTINCT e) AS count`;
}

const self = {
  name: NAME,

  subjectOf(item) {
    return { kind: 'node', key: item.node };
  },

  /** The old rule's scan, over the graph a page at a time, over a concept or a node whole. */
  async scan(read, scope, page) {
    return old().scan(read, scope, page);
  },

  /** What the old scan leaves out, over the graph: [{ why: 'no-key', count }]; nothing over another scope. */
  async countLeftOut(read, scope) {
    if (!scope || scope.kind !== 'graph') return [];
    const rows = await read(noKeyRead(), {});
    return [{ why: 'no-key', count: rows.length ? Number(rows[0].count) || 0 : 0 }];
  },

  /** A key two nodes hold is key-shared; the old rule judges the rest. */
  async violations(items, read) {
    const list = (Array.isArray(items) ? items : []).filter((i) => i && typeof i.node === 'string' && i.node);
    if (!list.length) return [];
    const shared = await K.sharedKeys(read, list.map((i) => i.node));
    const out = [];
    const seen = new Set();
    for (const item of list) {
      if (!shared.has(item.node) || seen.has(item.node)) continue;
      seen.add(item.node);
      out.push({ item, unjudged: true, code: 'key-shared' });
    }
    const rest = list.filter((i) => !shared.has(i.node));
    return rest.length ? [...out, ...await old().violations(rest, read)] : out;
  },

  /** Null over the graph, a concept or a node, the scopes the old rule lists; else why not. */
  async canRun(read, scope) {
    if (scope && SCOPES.includes(scope.kind)) return null;
    return 'it lists the whole graph, a concept or a node, so it runs only with one of those scopes';
  },
};

module.exports = self;
