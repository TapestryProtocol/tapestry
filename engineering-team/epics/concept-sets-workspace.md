# Epic: concept-sets-workspace

**Created:** 2026-12-20
**Status:** Active
**Loom:** A12.16 (https://loom.brainstorm.world/t/A12.16), from proposal P-225. Spec and breakdown: [`docs/loom/A12.16.md`](../../docs/loom/A12.16.md), merged in TapestryProtocol/tapestry#521.

## Goal

A concept's Sets tab in the Explorer opens on a sets workspace. A tree of the concept's sets sits on the left, and on the right a list of the elements the selected sets hold, each with a tag for every set that holds it directly. The owner and admins rearrange elements there: they add an element to a set, take it out, move it and make a new set, by chooser and menu or by dragging. A membership the operations would always refuse shows no control, and says why.

The approved design is [`docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md`](../../docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md). It is built on Grok's plan, kept beside it, and where the two differ the design wins.

## Why it matters

An Explorer concept page shows a concept's elements and its sets, but never the two together, so David can't see how a concept's elements are organized into its sets, in his words "with good UX". His example is relationship type on david.tapestry.ninja. Today rearranging means one word page at a time. He wants to rearrange in the concept ("Rearranging too"), firmware concepts included ("Firmware too").

## Stories

1. `stories/concept-sets-workspace/1-remove-from-concept-dry-run.md` (Loom A12.16.a): `remove-from-concept` takes `dryRun`.
2. `stories/concept-sets-workspace/2-list-elements-lock-reasons.md` (Loom A12.16.b): `list-elements` gives each membership's lock reason. Waits on A12.15.b, and starts from staging after A12.15.b merges (its branch was cut at feea41d8f, after #525): its reason follows the switch through `_firmwareSafety.firmwareLocked()`, which only A12.15.b's branch has, and that branch also edits `_memberships.js` and `list-element-moves.js`.
3. Loom A12.16.c: the workspace in the Explorer's design guide and words file. This one goes through the product team's Experience Design phase, not this harness.
4. `stories/concept-sets-workspace/3-sets-workspace-for-looking.md` (Loom A12.16.d): the workspace for looking: the tree, the selection and the list. ADR 0003. A12.15.c lands first; the conditions for merging after it are in ADR 0003's Consequences.
5. `stories/concept-sets-workspace/4-sets-workspace-changes.md` (Loom A12.16.e): the changes, by chooser: add, move, take out and a new set, with the locks. ADR 0004. Story g's firmware lock folds in here (decided by David at the story's gate, 2026-12-21).
6. `stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.md` (Loom A12.16.f): drag and drop.
7. Loom A12.16.g: the firmware lock line. Folded into story 4 (A12.16.e). David retired it on Loom on 2026-12-22.
8. `stories/concept-sets-workspace/6-set-tags-hold-long-names.md` (no Loom task): a bug found at the book's close. A set tag's long name prints over its neighbours.

The engineering stories are numbered 1 to 6 here. Stories 1 to 5 are Loom's a, b, d, e and f, leaving out stories c and g, and story 6 has no Loom task.

## Key facts / guardrails

- **Reads use `pov: 'everyone'`**, as the Explorer's other reads do.
- **Each change goes through `add-to-concept`, `remove-from-concept`, `move-element` or `create-set` only**, and saves the way every Explorer change saves: no optimistic updates, no Undo, and failures in plain words in a panel.
- **A drop adds, and a ⌥-drop moves.**
- **Other concepts' sets, and word's whole workspace, are read-only.**
- **Grouping comes only from the graph's own sets of sets**, never from set names.
- **This epic follows the firmware safety switch (A12.15); it doesn't build it.** A12.15.b's branch also edits `remove-from-concept.js` and `list-element-moves.js`. Before a story changes a file an open A12.15 branch edits, its builder checks that branch, and the two sessions coordinate through David.
- **The SBA pubkey is always resolved at runtime.**
