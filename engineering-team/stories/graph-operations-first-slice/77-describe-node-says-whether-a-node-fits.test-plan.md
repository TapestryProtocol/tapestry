# Test Plan: Story 77, `graph describe-node` says whether the node fits each of its concepts

**Story:** `engineering-team/stories/graph-operations-first-slice/77-describe-node-says-whether-a-node-fits.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0077-describe-node-judges-each-concept-as-list-misfits-does.md`
**Date:** 2026-12-10

Stack-free. One new suite, `test/operations/graph/describe-node-fits.test.js`, found by `test/operations.test.js`. It runs the real catalog through the harness over three graphs, each in runs of its own:

- **MISFITS:** `test/helpers/misfitsGraph.js`'s seed with `list-misfits`' SETUP adds (Dutch to beagle; peerLucky, Command Beagle, scrolled and ace to gadget, each with tolerate). gadget and beagle have schemas, scroll has none, and beagle holds elements with no JSON and with JSON that can't be read. Gizmo is given seven problems with `graph update-node` and tolerate, so one node has more than five.
- **ENUM:** `test/helpers/enumerationGraph.js`'s linked seed, with Grok One's `mixed` made a boolean with tolerate, as `list-misfits`' ENUM run makes it. Rule 10 finds values the links don't allow.
- **PET:** the MISFITS seed, then `graph create-concept` makes `pet` and `pet dog`, `graph create-element` makes Rex in `pet dog`, and `graph link-set` puts `pet dog`'s superset under `pet`'s. Rex is described, and both concepts listed with `graph list-misfits`. `graph add-to-concept` then gives Rex its `pet` section, and both reads run again.

Each run's answers are read by the tests. The fakes need nothing new.

| Criterion | Tests |
|---|---|
| AC1 | **DF1** every concept entry of every `describe-node` answer here has exactly `tapestryKey`, `name`, `fits`, `problems`, `problemsMore` and `problem`; `fits` true has no problems, `problemsMore` 0 and `problem` null; `fits` false has one to five problems, each `{ path, message }`, and `problem` null; `fits` null has none and a `problem`; every answer validates against the declared result. **DF2** Gizmo, with seven problems: five listed, `problemsMore` 2, the five being the first five that `list-misfits` gives, in order |
| AC2 | **DF3** PET: Rex's `concepts` are `pet` and `pet dog`; `pet` is `fits: false` with a problem at path `pet` saying it is required; `pet dog` is `fits: true`. After `graph add-to-concept` gives Rex its `pet` section, both are `fits: true` |
| AC3 | **DF4** PET: `list-misfits` on `pet` names Rex as a misfit with the same problems, and on `pet dog` passes him over; after the section is given, neither names him. **DF5** MISFITS: for gadget and beagle from the owner's point of view, each element `list-misfits` names as a misfit is `fits: false` for that concept in its `describe-node`, its problems the first five of the findings' problems flattened in order, and `problemsMore` the rest; each element `list-misfits` judged and passed over (gizmo before its update, gadgetPet, twoFaced's other concept) is `fits: true`. **DF6** ENUM: Grok Four, Grok Five's peer and Peer Bot are `fits: false` for bot with one problem at the field `list-misfits` names; Grok One has rule 7's problem first, then rule 10's; Grok Two and Grok Three are `fits: true`. **DF7** MISFITS: mute (no json) and garble, doubleJson and peerBadOwn (unreadable) have `fits: null` for every concept, `problem` the same words `list-misfits` gives in its element's `problem` |
| AC4 | **DF8** `_misfits.js` exports `judgePairs`; `judgeChunk` calls it; `describe-node.js` requires `./_misfits` and calls `judgePairs`, and calls none of `findingsOf`, `jsonFrom`, `nodesWithJson` or `Sch.fits`. `list-misfits`' own suite passes unchanged |
| AC5 | **DF9** MISFITS: scrolled's entry for scroll, which has no schema, is `fits: null` and its `problem` is the words of `list-misfits`' `no-schema` refusal for scroll; the rest of its answer is there, gadget judged |
| AC6 | **DF10** each answer's `concepts`, keys and names only, equal `_walk.js`'s `conceptsOf` for the node, in order; with `MAX_CONCEPTS` shrunk to 1 in a child process, only the first is judged and `conceptsMore` is true. **DF11** the description says what `fits` judges (rules `element-fits-schema` and `enumerated-value-allowed`, the JSON the writes read, not the derived cache), names `graph list-misfits`, and the declared entry schema names the four fields. `describe-node`'s own suites pass, with DN5 comparing keys and names |

Not covered here: a live instance. The extra reads are counted on the fake in DF10's child process, and the review checks the count against ADR 0077's Consequences.
