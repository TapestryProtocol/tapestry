'use strict';
/**
 * R8, "π is an instance of ρ" (story graph-operations-first-slice #57, ADR graph-operations-first-slice/0057
 * Decision 5). Read in today's graph:
 *   ρ   this instance's relationship type concept: the ConceptHeader at 39998:<assistant>:relationship-type
 *   π   the relationship type IS_A_SUPERSET_OF, the alias of CLASS_THREAD_PROPAGATION in the active firmware
 *   an instance of ρ   an element (HAS_ELEMENT) of a set on ρ's class thread: its superset (IS_THE_CONCEPT_FOR) or a
 *       set under it by IS_A_SUPERSET_OF, up to 12 sets down (the firmware's engine reads any depth)
 *   a type node   an element whose json tag's relationshipType.alias names the type, as firmware installs each one
 *
 * One item, about the type: type=IS_A_SUPERSET_OF. It holds when some instance of ρ names π. Else one finding:
 * no-concept, when ρ's concept isn't in the graph, or not-an-instance; or, when the LMDB store couldn't be read for
 * some element's json, the item is left unjudged (json-unreadable), since that element may name π.
 *
 * ρ's address and the relationship types come from the helpers the graph operations use (catalog/graph/_concepts.js:
 * firmwareUuid, rel), so a change in how firmware's nodes are found carries over here. `handle()` is the concept's
 * address, or null with no assistant key or no such concept in the active firmware; a suite may replace it. Opens
 * nothing at load.
 */

const NAME = 'r8';
const CONCEPT_SLUG = 'relationship-type';
/** How many sets down from ρ's superset the read looks, as the install's pruning does at most (ADR 0057 Decision 5). */
const DEPTH = 12;
const WAY_ON = 'Install the firmware again (lifecycle seed-firmware): its relationship type concept holds class thread propagation, the type IS_A_SUPERSET_OF, in its set class threads.';

const wholeGraph = (scope) => !!scope && scope.kind === 'graph';

/** The graph operations' helpers, required when first called. */
const concepts = () => require('../catalog/graph/_concepts');

const UNREADABLE = Symbol('unreadable');

/**
 * The relationship type a type node's json names, or null; UNREADABLE when a read of the LMDB store throws. The json
 * is text, or an LMDB reference to an object or to text, read as the graph operations read a json tag
 * (catalog/graph/_concepts.js, readJson).
 */
function aliasOf(raw) {
  let data;
  try {
    data = concepts().readJson(raw);
  } catch {
    return UNREADABLE;
  }
  const rt = data && typeof data.relationshipType === 'object' ? data.relationshipType : null;
  return rt && typeof rt.alias === 'string' && rt.alias ? rt.alias : null;
}

const self = {
  name: NAME,

  /** The address of this instance's relationship type concept, or null, as the graph operations find a firmware concept. */
  handle() {
    return concepts().firmwareUuid(CONCEPT_SLUG);
  },

  subjectOf(item) {
    return { kind: 'type', key: item.type };
  },

  async scan(read, scope, page) {
    if (!wholeGraph(scope)) throw new Error(`${NAME} judges the whole graph only`);
    const item = { kind: 'type', type: concepts().rel().PROP };
    if (!page) return [item];
    const text = `type=${encodeURIComponent(item.type)}`;
    const after = typeof page.after === 'string' ? page.after : null;
    const past = after === null || (page.inclusive === true ? text >= after : text > after);
    return past ? [item] : [];
  },

  async violations(items, read) {
    const out = [];
    if (!items.length) return out;
    const handle = self.handle();
    if (!handle) return items.map((item) => ({ item, unjudged: true, code: 'no-address' }));
    const { INIT, PROP, TERM } = concepts().rel();
    const header = await read('MATCH (h:TapestryNode {uuid: $handle}) WHERE h:ConceptHeader RETURN h.tapestryKey AS key LIMIT 1', { handle });
    const rows = header.length
      ? await read(
        `MATCH (h:TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
         MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..${DEPTH}]->()-[:${TERM}]->(e)
         WITH DISTINCT e
         OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
         RETURN e.tapestryKey AS key, t.value AS json`,
        { handle },
      )
      : [];
    const aliases = rows.map((r) => aliasOf(r.json));
    for (const item of items) {
      const choice = { why: 'rules check-brain only reports.', wayOn: WAY_ON };
      if (!header.length) {
        out.push({ item, code: 'no-concept', message: `This instance's relationship type concept, ${handle}, isn't in the graph, so π (${item.type}) is an instance of nothing. A concept header without the label TapestryNode isn't seen here: if R0 has findings, see to them first.`, choice });
      } else if (aliases.includes(item.type)) {
        continue;
      } else if (aliases.includes(UNREADABLE)) {
        // An element whose json couldn't be read may be the one that names π.
        out.push({ item, unjudged: true, code: 'json-unreadable' });
      } else {
        out.push({ item, code: 'not-an-instance', message: `No element of a set on the class thread of the relationship type concept ${handle} names ${item.type}, so π isn't an instance of ρ.`, choice });
      }
    }
    return out;
  },

  async canRun(read, scope) {
    if (!wholeGraph(scope)) return 'it judges the whole graph, so it runs only with scope graph';
    if (!self.handle()) return "this instance has no assistant key, or its firmware has no relationship type concept, so that concept has no address to look up";
    return null;
  },
};

module.exports = self;
