'use strict';
/**
 * graph align-properties: a concept's property nodes brought in line, changing nothing else (catalog §2; story
 * graph-operations-first-slice #138; ADR graph-operations-first-slice/0138 Decisions 6 and 7).
 *
 * The primary property, and each property with properties under it, holds a copy of their full definitions. A concept
 * made before that story lists them by type alone until a property write rewrites them. This one asks for that and
 * nothing more: _properties.js's load, then its commit, with the schema's section and frame as they are. So it has the
 * other property writes' refusals, lock, catching up and report, and adds none of its own.
 */

const { CHANGE_ENTRY } = require('../../changes');
const N = require('./_nodes');
const S = require('./_sets');
const P = require('./_properties');
const { HAS_ATOMS } = require('./_atoms');
const FO = require('./_fillOut');
const { REFUSALS: FORMATS } = require('../../formats');

module.exports = {
  group: 'graph',
  name: 'align-properties',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Bring a concept's property nodes in line, so each parent holds the full definitions of the properties under it",
  description: [
    "Brings the property nodes of the concept whose header's tapestryKey is `concept` in line, and changes nothing else about it. The primary property, and each property with properties under it, holds a copy of their full definitions, as the concept's JSON Schema holds them. A concept made before that was so lists them by type alone, and `graph describe-concept` reports it as `definitions-behind`. `aligned` names each node brought in line, with the fields it lacked or held another definition of.",
    "Every property write does this along with its own change, so this one is for a concept with nothing else to change. The JSON Schema decides, as in every property write: when the property nodes differ from it, they are first brought in line with it (`caughtUp`). Its fields stay as they are, and it changes only by what `filledIn` names: the `$schema`, `type`, `required` and `definitions` the json-schema concept requires, when it lacks them. `elements` reports on the concept's elements as the rule `element-fits-schema` judges them.",
    "Only one of this instance's own concepts can be changed, and a firmware concept only while firmware safety is off. Another author's property node in the concept is left as it is when only its copy is behind, and isn't named in `aligned`; `graph describe-concept` goes on reporting it. One concept a call. As every property write, it keeps the concept's Properties Set in line (`propertiesSet`, null for a concept with none). Nothing is signed or sent anywhere. After the commit, the JSON the Tapestry LMDB holds for each node changed is built again from the graph; `cacheNotRebuilt` names each one still behind, and why. Safe to repeat: a concept in line changes nothing, records nothing and answers `unchanged`.",
  ].join('\n\n'),
  inputs: {
    concept: N.keyInput("The tapestryKey of the concept's header"),
  },
  result: {
    description: "Whether anything was brought in line; the nodes whose copies were; what catching up changed first; what the write filled in; the report on the concept's elements; whether its letter and its cache no longer match; and the change entry this call recorded (null when it changed nothing)",
    schema: {
      type: 'object',
      required: ['outcome', 'aligned', 'caughtUp', 'filledIn', 'elements', 'letterOutOfDate', 'cacheOutOfDate', 'cacheNotRebuilt', 'propertiesSet', 'filledOut', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['aligned', 'unchanged'], description: 'aligned, or unchanged when everything was in line' },
        aligned: P.ALIGNED,
        caughtUp: P.CAUGHT_UP,
        filledIn: P.FILLED_IN,
        elements: P.ELEMENTS,
        letterOutOfDate: P.LETTER,
        cacheOutOfDate: P.CACHE,
        cacheNotRebuilt: P.CACHE_NOT_REBUILT,
        propertiesSet: P.PROPERTIES_SET,
        filledOut: FO.FILLED_OUT,
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [P.NOT_INSTALLED, P.UNKNOWN_CONCEPT, P.NOT_OWN_CONCEPT, P.FIRMWARE_CONCEPT, P.NO_PRIMARY_PROPERTY, P.NOT_WRAPPED_NOW, P.UNREADABLE_SCHEMA, P.TANGLED_TREE, P.NOT_OWN_NODE, HAS_ATOMS, P.MARKED_FIELD, P.SCHEMA_TOO_LARGE, P.BAD_SCHEMA, P.NO_FREE_ADDRESS, ...FORMATS],
  guards: [{ rule: 'element-fits-schema', items: () => [] }],
  repeatKey: ['concept'],

  // After the commit: the Tapestry LMDB brought in line for each node the write changed (ADR word-property-nodes/0001
  // Decision 5; _refresh.js).
  async afterCommit(data) {
    return FO.refreshFilled(data);
  },

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);

    // Installed; the lock on the concept's header; the concept, its tree and its schema; then the commit, with the
    // section the tree already has in the frame it stands in.
    const inst = await P.requireInstalled(read);
    await S.lockNode(tx, inputs.concept);
    // A light concept's other nodes first, in this write (ADR graph-operations-first-slice/0141 Decision 3).
    const filled = await FO.fillOut(tx, read, inputs.concept, inst);
    const st = await P.load(read, inputs.concept, { inst });
    const done = await P.commit(tx, read, st, { target: st.section1, frame: st.doc0 });
    const all = FO.answered(filled, done);
    return {
      data: {
        outcome: all.changes.length ? 'aligned' : 'unchanged',
        aligned: done.aligned,
        caughtUp: done.caughtUp,
        filledIn: done.filledIn,
        elements: done.elements,
        letterOutOfDate: done.letterOutOfDate,
        cacheOutOfDate: all.cacheOutOfDate,
        cacheNotRebuilt: all.cacheNotRebuilt,
        propertiesSet: done.propertiesSet,
        filledOut: all.filledOut,
      },
      changes: all.changes,
    };
  },
};
