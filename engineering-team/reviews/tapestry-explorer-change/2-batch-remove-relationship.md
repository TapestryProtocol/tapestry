# Review: Story 2 — `batch` takes `remove-relationship` steps

**Reviewer:** Claude (acting as Reviewer), with an independent read-only check by a second Claude agent given the diff, story, ADR and test plan and not the implementer's account
**Date:** 2026-12-14
**Diff:** `git diff 71578853f...HEAD` (implementation commit d8ab6492c)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`: run `20261214T215506Z-19277-f36b` on d8ab6492: FAIL, exit 1, 12626 passed, 3 failed, 670 skipped, 698/698 suites; failed: router-stream-limit-on-connect. Its P1 to P3 fail on macOS: the strfry patch script's `sed -i` takes the next argument as BSD sed's backup suffix (`invalid command code f`). The same three failed on story 1's run; the diff touches nothing under `patches/`, `docker/` or `scripts/`, and the suite runs on Linux in CI.
- [x] After the review's test additions: `node test/operations/graph/batch-remove-relationship.test.js` 10 of 10; `node test/operations/graph/batch.test.js` 51 of 51; `node test/operations/graph/batch-agent-through-cli.test.js` 3 of 3; `bash scripts/harness-lint.sh` clean.
- [ ] `npm run test:playwright`: not applicable; no screen changes.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence
- [x] Every acceptance criterion has a passing test: AC1 BR1; AC2 BR2, BR3, BR9; AC3 BR4, BR5; AC4 BR6, BR7, BR9, GB18; AC5 BR8; AC6 BR10, GB3, GB4.
- [x] No criterion is silently dropped. AC6's `/docs` is held through the declaration it prints (BR10) and GB1's `/docs` entry for the route; no test reads the `/docs` page's words for the new kind.
- [x] No behavior added that isn't in the story.

## ADR adherence
- [x] Decision 1: one row in `KINDS`, `made: null`; pass 1 and pass 2 unchanged.
- [x] Decision 2: its refusals reach the batch through the table, at their statuses (`unknown-node` 404 in all three kinds; `undeclared-type` and `reserved-type` 409 from the rule `add-relationship` already names); `stepRefusals()` loads; `from` and `to` take references; `as` is `bad-label`; its entry is the single call's with `batch`.
- [x] Decision 3: `kindsInWords()` gives "a", "a and b" and "a, b and c"; `BAD_LABEL.when`, the summary, the description and the result's `data` description name the third kind. No task id in any text the operation gives callers.
- [x] Decision 4: the catalog's `batch` row and the CLI skill's line name it and the move.
- [x] No new dependencies; no other module touched.

## Concept-graph integrity
- [x] No handle forms touched; no concept definitions changed, so no firmware reinstall.

## Things tests can't catch
- [x] No secrets, debug logging or commented-out code.
- [x] Decision 11 of ADR 0079 holds for the kind: a loaded graph write with `apply`, of the batch's access (checked at run time by `checkSteps`), with no `afterAnswer`, writing only through `ctx.tx`.
- [x] The protected hold: the step's change is `relationship-removed` with `from`, which `protected.js`'s `changedKeys` reads, as for the single call (BR7).
- [x] Ordering in one batch: a removal sees a relationship an earlier step added (BR4); an addition after a removal of the same relationship makes it again through `MERGE` (BR4, added at review). The relationship made again is bare: the story's Out of scope.
- [x] Concurrency: unchanged; the batch's one transaction and retry are every kind's.

## House rules check
- [x] Concept Graph API authority respected; no new tooling.

## Findings

### Blocking
None.

### Non-blocking
The independent check raised six; what was done with each:
1. **batch-remove-relationship.test.js, BR9**: a comment miscounted the batches after the refused ones. Fixed.
2. **BR10**: the task-id scan read the batch's own refusals' `when` only. It now reads every refusal the declaration lists, the step kinds' included.
3. **_batch.js `stepRefusals()`**: `unknown-node`'s `when` now repeats one sentence for add-relationship and remove-relationship. Left: ADR 0002 accepts it, and merging equal sentences changes `stepRefusals()` for every code.
4. **AC6 and `/docs`**: see Spec adherence. Left.
5. **No test for a removal and an addition of the same relationship in one batch.** Added to BR4 (`readd`), and to the test plan's edge cases.
6. **Story 1's review link**, filled in by this branch: kept; it points at a file that exists.

### Harness friction
1. none

## Verdict

**PASS.**

The book (`audits/tapestry-explorer-change-the-graph/book.md`) is not complete: A12.4 onward are still to come. The epic stays open.
