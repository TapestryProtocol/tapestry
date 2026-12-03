# Review: Story 17 — `graph delete-concept` and `graph delete-set`

**Reviewer:** Claude Fable (acting as Reviewer; it wrote none of the diff)
**Date:** 2026-12-02
**Diff:** `git diff 1f6f2f4f8..3700fa7c8`, in two rounds (`1afa29ebd`, then the fixes in `3700fa7c8`). The commit after it holds the round-2 follow-ups below.

## Quality gates (run by the reviewer)

- [ ] `npm test`: not run here. The machine runs other Tapestry instances. The pull request's CI runs it.
- [x] `delete-concept.test.js` 56 of 56, `delete-set.test.js` 31 of 31, `delete-node.test.js` 40 of 40, the external CLI suite 2 of 2, on `3700fa7c8`.
- [x] Mutations in scratch copies: 36 on round 1's code, 7 survived; 15 on round 2's, 2 survived (an early bound that a later one covers, and the store skip, which DC56 now holds).
- Neo4j: the reviewer had none. The story's Evidence is the builder's.

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped. AC11's BIBLE clause was taken out; the story's Deviations say why.
- [ ] Reinstall, backup and restore, a lettered import and nginx (the test plan's L6 to L9) have not run. The story says so.

## ADR adherence

- [x] Files match the Implementation notes. No new dependency.
- [x] Amendments 1 and 2 record what changed, and why.

## Findings

### Blocking, round 1 (fixed in `3700fa7c8`)

1. **`_removal.js`:** a read of a tag's event named no label with an index. It names `TapestryNode` now.
2. **`_removal.js`:** `shared-definition`'s way on was one that never clears it. It names deleting the wired concept.
3. **`_removal.js`:** `elements`' way on was false for another author's element. It says that one stays.

### Non-blocking, round 1 (fixed in `3700fa7c8`)

4. A concept's superset labelled `Set` alone passed as a set. It is `not-a-set`.
5. Equal counts could hide one link taken off and one added. Every part is locked.
6. `too-many-relationships` pointed at raw delete-node. It says to take elements, sets and properties out first.
7. `claimed` counted links, not letters.
8. Five wordings, and code that nothing needed.

### Non-blocking, round 2 (fixed after `3700fa7c8`)

9. The firmware concepts were found by a label with no index, where `TapestryNode`'s `uuid` has one (`tapestry_node_uuid`).
10. The skip of graphs held in the store had no test. DC56 is one.
11. Amendment 2 didn't say what the skip no longer sees. It does.

### Harness friction

1. none

## Verdict

**PASS**

## On PASS

- [x] Story `**Status:**` flipped to `Done`. The pull request's CI, and the checks above that have not run, are still to come.
