'use strict';
/**
 * node-has-a-concept: every node is an element of at least one concept other than word, so some concept's class thread
 * reaches it (design D9; story graph-operations-first-slice #22, AC7; ADR graph-operations-first-slice/0022 Decision 12
 * and Amendment 1, items 4 and 10). A concept keyed word or graphContext, the keys an element's JSON keeps for itself,
 * doesn't count, as graph update-node counts a node's concepts. Tags and change entries are parts of letters and of the
 * history, and are exempt. Its entry in the rules document is §8 of docs/GRAPH_RULES.md.
 *
 * Its items are one of two:
 *   { node, concept, set? }  graph remove-from-concept's guard: the node judged as if every HAS_ELEMENT into it from the
 *                            anchor, or from below it, were gone (M1, _memberships.js's waysIn). The anchor is `set` when
 *                            it is given and isn't the concept's superset, else the superset. No finding when the node,
 *                            the concept or the set names nothing the rule can judge, since the operation refuses those:
 *                            no node, a tag, a node another operation looks after (X.changedElsewhere: ADR
 *                            graph-operations-first-slice/0022 Amendment 2, item 3), no concept header, a reserved key, no
 *                            superset, or a set that isn't one or is outside the concept's class thread. None either when
 *                            M1 finds nothing: a repeat.
 *   { node }                 the check, which remove-from-concept's re-check after its write runs too: the node as it
 *                            stands, named when no concept but word reaches it. rules check has no scan for it.
 * Loading it opens nothing (ADR graph-operations-foundation/0001 Decision 10): it requires what it reads with when
 * violations() runs.
 */

const NAME = 'node-has-a-concept';

module.exports = {
  name: NAME,
  summary: "Every node is an element of at least one concept other than word: some concept's class thread reaches it (design D9). Tags and change entries are exempt.",
  refuses: true,
  refusals: [
    { code: 'last-concept', status: 409, when: "Taking the node out would leave it an element of no concept but word, so no other concept's class thread would reach it (design D9); the refusal names the concept and the way on: add the node to another concept first (graph add-to-concept), or delete it (graph delete-node)" },
  ],

  async violations(items, read) {
    const list = Array.isArray(items) ? items.filter((i) => i && typeof i === 'object' && !Array.isArray(i) && typeof i.node === 'string' && i.node) : [];
    if (!list.length) return [];
    // Required here, not at load: the rules' loader opens nothing.
    const F = require('../catalog/graph/_fields');
    const K = require('../catalog/graph/_concepts');
    const M = require('../catalog/graph/_memberships');
    const N = require('../catalog/graph/_nodes');
    const { RESERVED_KEYS, conceptLabel, madeElsewhere, uncounted } = require('../catalog/graph/_elements');

    // The concepts that count, of those keyed: each header read once a call.
    const headers = new Map();
    const counted = async (concepts) => {
      const unread = concepts.filter((c) => !headers.has(c));
      for (const h of unread.length ? await K.headersByKey(read, unread) : []) headers.set(h.key, h);
      return concepts.filter((c) => !RESERVED_KEYS.includes(headers.has(c) ? headers.get(c).oKey : null));
    };
    // atom and tapestry value hold what they hold, so an Atom has its concept; but neither is a word's own, so a take-out
    // that would leave a word in them alone is refused (ADR node-reduction-verdict/0002 Decision 6).
    const way = 'Add it to another concept first (graph add-to-concept), or delete it (graph delete-node).';
    // A concept header's way on: delete-node refuses a header. A reinstall's pass 1d½ wires a header labelled
    // ConceptHeader into the concept-header concept, but not one that is only a ListHeader, as another author's imported
    // header is (ADR graph-operations-first-slice/0049 Amendment 1, item 1; Amendment 2, item 1).
    const headerWay = 'Add it to another concept first (graph add-to-concept). A firmware reinstall\'s pass 1d½ wires a header labelled ConceptHeader into the concept-header concept, but not one that is only a ListHeader, as another author\'s imported header is.';

    const out = [];
    for (const item of list) {
      const facts = await N.whoseNode(read, item.node);
      if (!facts || facts.labels.includes('NostrEventTag')) continue;
      const label = N.labelOf(facts);
      if (item.concept === undefined || item.concept === null) {
        const still = await counted(M.keysOf(await F.conceptsOfNodes(read, [item.node])));
        if (still.length) continue;
        out.push({ item, code: 'last-concept', message: `${label} is an element of no concept but word: no other concept's class thread reaches it, and every node is an element of at least one (design D9). ${way}` });
        continue;
      }
      if (typeof item.concept !== 'string' || !item.concept) continue;
      // A node another operation looks after is apply's to refuse, made-elsewhere, naming that operation: this rule's way
      // on, add-to-concept or delete-node, refuses such a node too (Amendment 2, item 3). A concept header isn't one: the
      // two operations take it, and it need not be in the concept-header concept (an import's, before a reinstall, or
      // today's normalize create-concept's), so the guard judges it like any node (ADR 0049 Amendment 1, item 1).
      const { hit } = await M.lookedAfterElsewhere(read, facts);
      const isHeader = M.isHeaderHit(hit);
      if (hit && !isHeader) continue;
      const at = await M.anchorOf(read, { concept: item.concept, set: item.set });
      if (!at) continue;
      // A header taken out of a concept whose elements another operation makes is apply's to refuse, made-elsewhere
      // naming concept, in better words than this rule's way on (ADR 0049 Decision 2; Amendment 1, item 1).
      if ((isHeader || K.holdsNoWords(at.concept.uuid)) && madeElsewhere(at.concept.uuid)) continue;
      const ways = await M.waysIn(read, { anchor: at.anchor, node: item.node });
      if (!ways.length) continue;
      const left = (await counted(M.keysOf(await F.conceptsOfNodes(read, [item.node], { without: ways.map((w) => w.rel) })))).filter((c) => !uncounted(headers.get(c)));
      if (left.length) continue;
      const from = at.anchor === at.superset ? '' : `, from the set ${item.set} in its class thread,`;
      out.push({
        item,
        code: 'last-concept',
        message: `Taking ${label} out of ${conceptLabel(at.concept)}${from} would leave it an element of no concept but word: no other concept's class thread would reach it, and every node is an element of at least one (design D9). Nothing changed. ${isHeader ? headerWay : way}`,
      });
    }
    return out;
  },
};
