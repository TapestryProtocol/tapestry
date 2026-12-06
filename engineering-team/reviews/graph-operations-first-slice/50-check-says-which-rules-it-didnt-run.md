# Review: Story 50 — `rules check` says which rules it didn't run

**Reviewer:** Claude Fable (acting as Reviewer; it wrote none of the diff)
**Date:** 2026-12-02
**Diff:** `git diff 1f6f2f4f8..1424fc422`. The commit after it holds the findings' fixes.

## Quality gates (run by the reviewer)

- [ ] `npm test`: not run here. The machine runs other Tapestry instances. The pull request's CI runs it.
- [x] `check-not-run` 7 of 7, `check` 11, `repair` 16, `word-types-check-and-repair` 10, both external CLI suites, on `1424fc422`.
- [x] Ten mutations in a scratch copy: four caught, six survived. The builder then ran five of the six, and one more, on the fixed code: all caught. The sixth, a retired rule that still has code, went with the code for it.

Run by the builder: every file under `test/operations/`, 119 of 119, 1,554 passed, 0 failed, 20 skipped, on `1424fc422`.

## Spec and ADR adherence

- [x] AC1 to AC4 and Decisions 1 to 4 are met.
- [x] Findings, paging, the cursor, refusals, `rules repair` and `lifecycle seed-firmware` don't change.

## Findings

### Blocking

None.

### Non-blocking (fixed after `1424fc422`)

1. When the rulebook's files can't be read, `notRun` is short and didn't say so. The description says it.
2. `complete` trusts a partial set of files. ADR 0050's Consequences say so.
3. `complete`'s words left out the rulebook's condition. They have it.
4. `no-code` read as false for a rule the database enforces, and `not-loaded` also covers an invalid file. Both are reworded.
5. Six mutations survived. CR4, CR5 and CR9 cover them.
6. A set for retired rules that nothing needed. It is gone.

### Harness friction

1. none

## Verdict

**PASS**

## On PASS

- [x] Story `**Status:**` flipped to `Done`. The pull request's CI is still to come.
