# The sets workspace offers "Add to a set…" for an element that add-to-concept refuses on its own

**Id:** 2026-12-21-sets-add-offered-for-refused-elements
**Type:** ui
**Opened:** 2026-12-21 (concept-sets-workspace #4, Loom A12.16.e; review round 1, non-blocking 11, kept by review round 2, non-blocking 5)
**Status:** OPEN
**Done:** —

The sets workspace shows "Add to a set…" (CH420) on an element's row by ADR 0004's Decision 1. That decision weighs:
- the concept's `addRefused`;
- the sets that already hold the element;
- the lock reasons.

It doesn't weigh the refusals `add-to-concept` gives for the element itself: `tag-node` and `made-elsewhere` (`src/operations/catalog/graph/add-to-concept.js:104`). The workspace offers the add for such an element. It then gets the refusal and shows its panel. The cost is low: such elements are rare in a concept's own sets.

Question for the Architect: should Decision 1 hide the add for these elements? If so, which read says so (list-elements gives no such field today), and what words go in its place?

**Pointer:** `engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md` (Decision 1); `engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md` (round 1, non-blocking 11; round 2, non-blocking 5)
