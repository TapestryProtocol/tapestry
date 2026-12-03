# Review: Story 51 — `rules list-rules`

**Reviewer:** Claude Fable (acting as Reviewer; it wrote none of the diff)
**Date:** 2026-12-03
**Diff:** `git diff 8b514bcfb..c1b741b58`. The commit after it holds the findings' fixes.

## Quality gates

- [ ] `npm test`: not run here. The machine runs other Tapestry instances. The pull request's CI runs it.
- [x] `list-rules` 8 of 8, by the reviewer, in a scratch copy of `c1b741b58`.
- [x] Eighteen mutations by the reviewer: twelve caught, six survived.

Run by the builder: every file under `test/operations/`, 123 of 123, 1,653 passed, 0 failed, 20 skipped, on `c1b741b58`. On the fixed code: `list-rules`, `check`, `check-not-run`, `repair` and the external CLI suite, all passing, and seven mutations, all caught.

## Spec and ADR adherence

- [x] AC1 to AC5 and Decisions 1 to 6 are met.
- [x] `readBook` and `rulebook` answer what they did: the same on twelve odd files and a missing folder, so `rules check` doesn't change.
- [x] No rule's text and no firmware file changes.

## Findings

### Blocking

None.

### Non-blocking (fixed after `c1b741b58`)

1. `bookRead` was true for a folder where no file could be read.
2. `differs` didn't say it also covers JSON that can't be read.
3. The test of /docs read only the operations list. It now reads the /docs entry too.
4. The read used other labels than install's. It now uses install's.
5. The read looked for a rule by its `graphRule` name, where install can give the element another. It now uses `installName`.
6. Three mutations showed real gaps: an unreadable file compared as missing, a file holding `null`, and two elements by one name. LR4 and LR6 cover them.

### Left

1. Two files with one `graphRule.name` give one row. The builder that makes the files gives each its own.
2. A file whose name isn't kebab-case would be installed and not listed. The builder makes none.
3. The database's plan for the read wasn't checked. It starts at the header's address, which has an index.

### From the pull request's review (2026-12-03)

Three notes on the pull request, none blocking, fixed as ADR 0051 Amendment 1 says: the copied lookup, "assistant key" for the SBA's, and the count of rules written in several tests. A second read by Claude Fable, of the fix alone: PASS, nothing blocking. Of twelve mutations, eleven were caught; the one left is a lookup written again in install so as to pass IS11's check of the text. Its points are fixed: a name that isn't text, the count of the code's rules, which had become a comparison with itself, and these records.

### Harness friction

1. none

## Verdict

**PASS**

## On PASS

- [x] Story `**Status:**` flipped to `Done`. The pull request's CI is still to come.
