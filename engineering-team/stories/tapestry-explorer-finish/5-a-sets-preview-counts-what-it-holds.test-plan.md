# Test Plan: Story 5 — A set's preview counts what the set holds

**Story:** `engineering-team/stories/tapestry-explorer-finish/5-a-sets-preview-counts-what-it-holds.md`
**ADR:** none (Architecture skipped, the story's Open questions)
**Date:** 2026-12-23, updated 2026-12-24
**Status:** Approved by the owner, 2026-12-24

## Coverage map

| Criterion | Test | Before the fix |
|---|---|---|
| From the Sets table; an empty count reads 0 | **LP-U8**, `test/tapestry-explorer-panels.test.js` | fails: 0 and 0, want 3 and 1 |
| From the Set tree picture, any number of sets | **LP-U9**, the same file: a set of the small concept, then 260 sets, over the read's largest page of 200 | fails: 0 and 0, want 2 and 0 |
| Nothing else changes | the rest of that suite; **CGV-U3**, `test/concept-graphical-view.test.js`, which now reads `elements` | passes |
| (guard) the stand-in answers what the read answers | **LP-C1**: the stand-in's sets hold only the fields `graph list-sets` declares. With the old stand-in it names `elementsDirect` and `setsInside` | passes, once the stand-in is right |
| Seen on staging | by eye, after the merge | |

The stand-in's `list-sets` now pages as the read does: 50 a page unless `limit` says otherwise, with a cursor while more follow.

## Results, 2026-12-24
- On staging `4d516cb9d` with the tests alone, LP-U8 and LP-U9 fail as the table says, and nothing else does. With the fix, all 13 of the suite pass.
- 110 suites near the change (the Explorer's, the trust lens's, the Health Audit's, the pictures', `graph list-sets`, the harness lint) give the same result as staging, plus the three new passes. Three of them fail in part on both, because `nostr-tools` and `ajv` were not installed there: `tapestry-explorer-rl2`, `tapestry-explorer-appearance-a11y`, `operations/graph/list-sets`. CI runs them in full.
- LP-U9 fails if the panel stops after the first page: 199 sets, want 259, or 49 without `limit`. LP-C1 fails if either old field name returns to the base fixture's sets; it does not check the rows `extraSets` makes.
- Rerun on staging `979547a81` with 112 suites: the same three fail in part, for the same reason, and everything else passes.

## Not covered
- A 401 or 403, or a failed page, on the panel's own read of the sets. `readAll` reports them, and the panel acts on them. The review tried a 500, a 403 and a late answer by hand, and each came out right.
- A real browser and a running instance.

## How to run

```
node test/tapestry-explorer-panels.test.js
node test/concept-graphical-view.test.js
```
