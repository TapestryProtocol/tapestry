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
 * no-concept, when ρ's concept isn't in the graph, or not-an-instance; or, when the LMDB store couldn't give
 * some element's json, the item is left unjudged (json-unreadable), since that element may name π.
 *
 * ρ and its instances are read in _rho.js, which R2 shares (ADR graph-operations-first-slice/0058 Decision 1), through
 * the helpers the graph operations use (catalog/graph/_concepts.js: firmwareUuid, rel, readJson), so a change in how
 * firmware's nodes are found carries over here. `handle()` is the concept's address, or null with no assistant key or
 * no such concept in the active firmware; a suite may replace it. Opens nothing at load.
 */

const NAME = 'r8';
/** The way on of each finding: what each form of lifecycle seed-firmware puts back (ADR graph-operations-first-slice/0064). */
const WAY_ON = Object.freeze({
  'no-concept': "If the relationship type concept's header is gone, a plain run of lifecycle seed-firmware makes it again with its links.",
  'not-an-instance': "The relationship type concept holds class thread propagation, the type IS_A_SUPERSET_OF, in its set class threads. If that node is gone, a plain run of lifecycle seed-firmware makes it again. If it was edited since the install, lifecycle seed-firmware with --take naming it writes it again as its file says, where a plain run keeps it as it is. If its membership was taken out since, lifecycle seed-firmware --takeAll (it also rewrites every firmware node edited since) puts it back.",
});

/** ρ and its instances, read as R2 reads them (ADR graph-operations-first-slice/0058 Decision 1). */
const rho = require('./_rho');
const concepts = () => require('../catalog/graph/_concepts');
const wholeGraph = (scope) => !!scope && scope.kind === 'graph';

const self = {
  name: NAME,

  /** The address of this instance's relationship type concept, or null, as the graph operations find a firmware concept. */
  handle() {
    return rho.handle();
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
    const got = await rho.declared(read, handle);
    for (const item of items) {
      const choice = (code) => ({ why: 'rules check-brain only reports.', wayOn: WAY_ON[code] });
      if (!got.found) {
        out.push({ item, code: 'no-concept', message: `This instance's relationship type concept, ${handle}, isn't in the graph, so π (${item.type}) is an instance of nothing. A concept header without the label TapestryNode isn't seen here: if R0 has findings, see to them first.`, choice: choice('no-concept') });
      } else if (got.aliases.has(item.type)) {
        continue;
      } else if (got.unreadable) {
        // An element whose json couldn't be read may be the one that names π.
        out.push({ item, unjudged: true, code: 'json-unreadable' });
      } else {
        out.push({ item, code: 'not-an-instance', message: `No element of a set on the class thread of the relationship type concept ${handle} names ${item.type}, so π isn't an instance of ρ.`, choice: choice('not-an-instance') });
      }
    }
    return out;
  },

  async canRun(read, scope) {
    return rho.cannotRun(scope, self.handle());
  },
};

module.exports = self;
