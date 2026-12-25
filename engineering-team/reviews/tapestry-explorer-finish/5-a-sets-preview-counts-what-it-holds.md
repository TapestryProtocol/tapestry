# Review: Story 5 — A set's preview counts what the set holds

**Reviewer:** Claude (acting as Reviewer), a separate agent that did not write the code
**Date:** 2026-12-24
**Diff:** `git diff origin/staging...HEAD` at `4dc432349`, on staging `979547a81`

## Quality gates
- [ ] `npm test`: not run in full by the Reviewer, whose machine lacks the project's packages. **The PASS depends on the pull request's CI run being green.**
- [x] `tapestry-explorer-panels` 13 passed, `concept-graphical-view` 11, `tapestry-explorer-panels-lib` 6, `harness-lint` exit 0.
- [x] The Implementer's run of 112 nearby suites: 1,635 checks pass. `tapestry-explorer-rl2`, `tapestry-explorer-appearance-a11y` and `operations/graph/list-sets` fail in part, for want of `nostr-tools` and `ajv`.
- [x] The new tests on staging's code: only LP-U8 and LP-U9 fail, each reading 0 and 0.

## Spec adherence
1. **Sets table:** met. LP-U8 fails on the old code and if the table passes the raw row.
2. **Set tree picture, any number of sets:** met. LP-U9, 260 sets over two pages, the last page's set included.
3. **An empty set reads 0 and 0:** met. Each zero is tested, on different sets.
4. **Nothing else changes:** met. Only `SetsTable`, `ConceptPictures` and `ConceptGraphical` open a set's preview, and each gives the fields the panel reads. Reading every page for the picture is in the story's Deviations.
5. **Seen on staging:** open, after the merge by design.

No ADR (Architecture skipped, which fits). No new dependency, server change, concept change or firmware change.

## Edge cases checked
- A set shared between concepts, duplicate holders, null keys, a set that holds itself, and a set with no key: the count agrees with the set's own page (`graph describe-part`).
- By hand, over 260 sets: a 500 shows the failure panel and "Try again" recovers with no row counted twice; a 403 goes to the gate; an answer that lands after another set is pressed is dropped.

## Findings

### Blocking
None.

### Non-blocking
1. The test plan claimed more for LP-C1 than it checks, and gave LP-U9's figure without `limit`. Both sentences corrected in this commit.
2. `test/concept-graphical-view.test.js:175`: it asserts `setsInside` only on a set that holds none, so a hard-coded 0 would pass. The diff doesn't touch that sum. Left as it is.
3. `PreviewPanel.jsx`, the panel's own read of the sets: no committed test for a refused or failed read. Tried by hand, above. Left as it is.
4. `PreviewPanel.jsx`, `countText`: a missing field still reads as 0, which is what hid this bug. LP-C1 guards part of that. Left as it is.

### Harness friction
None.

## Verdict
**PASS**, on the pull request's CI run being green.
