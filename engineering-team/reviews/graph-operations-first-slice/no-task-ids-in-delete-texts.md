# Review (doc lane): delete-node's and the removal helpers' texts name operations, not task-board ids

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on `chore/no-task-ids-in-delete-texts`: two commits, `9d118b2f6` and `096e153d9`, over the merge base `00a0cd8cb`. 7 files, +34 −39. `origin/staging` is at `bbaf10268`, one merge ahead of the base. That merge touches none of these 7 files, and `git merge-tree --write-tree origin/staging HEAD` merges clean. No pull request yet.
**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3, "Doc / one-liner": Implementer, then Reviewer; a non-numbered review, no story, no test plan, no book). This file is the lane's record. Template: the docs-mode variant of `templates/review-checklist.md`.
**Filed under:** graph-operations-first-slice, the epic whose stories 17 and 26 wrote the texts this diff changes. It follows `no-task-ids-in-operation-texts.md`, whose guard left `delete-node.js` and `_removal.js` exempt while other work changed them.
**Files:** `src/operations/catalog/graph/delete-node.js`, `src/operations/catalog/graph/_removal.js`, and five suites under `test/operations/`.

## The lane fits

The doc lane fits. The two source files change only in words that agents read: refusals' `when`s and messages, the operation's description, result-field descriptions and notes. Nothing an operation does changes.

- **Mechanical check.** A throwaway script outside the repo, built on the TypeScript parser in `node_modules`, walked each changed file's syntax tree at the merge base and at HEAD, with the text of string and template literals blanked and comments dropped. Both source files match node for node (6,831 nodes in `_removal.js`, 2,762 in `delete-node.js`). So no input, result field, refusal code, status, branch or require changed.
- **Positive control.** The same script reports a difference in each of the five suites, where a regular expression or an assertion changed: `delete-concept.test.js` (two regexes), `delete-set.test.js` (one), `delete-node.test.js`, `delete-node-dry-run.test.js` (one new assertion) and the guard suite.
- **The guard suite's change is not wording either.** Its exempt list goes, and nothing else changes in what it checks. The suite was reviewed when it was added; taking the list out narrows no check.

## Quality gates (run by reviewer, not trusted)

Every suite ran stack-free, one process each, two at a time, through the book's private runner (outside the repo). That runner stubs `docker` and `curl`, unsets the container variable and points the server's config at a file that doesn't exist, so a suite that wants a live stack skips, as it does in CI. Logs went to a scratch folder outside the repo. `test/operations.test.js` ran on its own, after the other runs had finished.

- [x] **The changed suites and their neighbours** (8 files: `delete-node`, `delete-node-dry-run`, `delete-node-agent-through-cli`, `delete-set`, `delete-concept`, `delete-concept-agent-through-cli` under `test/operations/graph/`, and `no-task-ids-in-operation-texts`, `help-matches-answers` under `test/operations/`): last line `SUITES 8  FAILED 0`.
  - `operations: graph delete-node: 40 passed, 0 failed, 0 skipped`
  - `operations: graph delete-node, dry run: 13 passed, 0 failed, 0 skipped`
  - `operations: an admin agent deletes elements through the external CLI: 1 passed, 0 failed, 0 skipped`
  - `operations: graph delete-set: 31 passed, 0 failed, 0 skipped`
  - `operations: graph delete-concept: 58 passed, 0 failed, 0 skipped`
  - `operations: an admin agent deletes a concept and a set through the external CLI: 2 passed, 0 failed, 0 skipped`
  - `operations: no task-board ids in the operations' texts: 3 passed, 0 failed, 0 skipped`
  - `operations: help matches answers: 24 passed, 0 failed, 0 skipped`
- [x] **Every suite under `test/operations/`** (240 files, `find test/operations -name '*.test.js' | sort`): last line `SUITES 240  FAILED 0`. Every suite exited 0, and every log ends in a result line. Skips: 20 in four suites. Three need a scratch stack (export nostr 6, import nostr 6, lifecycle seed-firmware 4) and skip without one, as in CI. The fourth is lifecycle migrate's shared-keys check, with 9 passed and 4 skipped. None of the four is touched by this diff.
- [x] **`test/operations.test.js`**, on its own: last line `SUITES 1  FAILED 0`. The suite's own total: `operations: 3718 passed, 0 failed, 20 skipped`.
- [x] **`node src/firmware/graph-rules.js --check`**: `graph-rules: the 12 items in firmware/active/concepts/graph-rule/elements are current.`, exit 0. `git status` was clean afterwards.
- [x] **`bash scripts/harness-lint.sh`**: last line `harness-lint: clean (0 violations)`, before this review was written and again with it in place.
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0.
- [ ] `npm test`: not run, on purpose. On this Mac the full suite can reach a live instance; the stack-free runs above stand in for it, and CI runs `npm test` on the pull request.
- [ ] Playwright: not applicable (no UI).
- [ ] _Lint / typecheck / build not configured: skipped._
- [ ] Independent checker (`workflows/5-review.md`): not applied.

## Claims adherence (doc-lane variant)

Each row is a claim the diff makes, checked against the code or the operation's declaration. "C" is a commit message, "T" a changed text in the code.

| # | Claim | Where | Evidence | Holds? |
|---|---|---|---|---|
| 1 | `delete-node.js` and `_removal.js` hold no task-board id now, so the guard needs no exempt list | C `096e153d9` | The guard's two patterns, run over both files at HEAD with comments kept, find nothing. T2 passes with the list gone | Yes |
| 2 | The operations now named plainly are built: graph delete-concept, delete-set, remove-property, set-schema | T `delete-node.js:55`, `:120`–`:125`; `_removal.js:332`–`:336` | Each has a declaration under `src/operations/catalog/graph/` (`delete-concept.js`, `delete-set.js`, `remove-property.js`, `set-schema.js`). The graph rule's row names the rulebook, which is no operation, as before | Yes |
| 3 | Those not built say "to come": raw delete-node, export retract, cache rebuild | C `9d118b2f6`; T `delete-node.js:57`, `:59`, `:145`, `:162`, `:163`, `:208`, `:227`, `:260`, `:262`, `:334`, `:336`; `_removal.js:332`, `:340`, `:536`, `:570`, `:638` | The catalog's groups are export, graph, import, lifecycle and rules. There is no raw or cache group, and export holds only `file` and `nostr` | Yes |
| 4 | The description's letter and cache sentence now says "(to come)" where it held only ids | T `delete-node.js:145` | The old text named export retract and cache rebuild with no word that they aren't built; claim 3 shows they aren't. The new text adds a true status | Yes: a correction |
| 5 | raw delete-node is "the owner's, to come" | T `delete-node.js:57`, `:59` | The same words as the shared refusals in `_nodes.js:71`–`:72` (person-node, placeholder-node), which delete-node also raises | Yes |
| 6 | "no operation takes a b pointer out yet" | T `_removal.js:336` | graph wire-to-shared adds a `b` beside any the header holds (`wire-to-shared.js:31`), graph defer-sharing adds the reserved marker, and graph declare-shared offers a concept. None takes a `b` out | Yes |
| 7 | The dry run's notes read the same way as the delete's | C `9d118b2f6`; T `delete-node.js:334`, `:336` beside `:260`, `:262` | Both pairs say `export retract (to come)` and `cache rebuild (to come)`, in the same sentences, with "would" in the dry run's | Yes |
| 8 | The suites that pinned an id now pin the operation's name | C `9d118b2f6` | DN2 pins `export retract` and `cache rebuild`. DN23 and DN27 pin `raw delete-node` alone. DN25's last check pins `graph delete-set` and `graph remove-property`, which `sayElsewhere` says (`delete-node.js:122`, `:123`). The delete-concept stops `bell` and `rope` and the delete-set stop `king` drop the id alternative and keep `raw delete-node` or a `graph` operation's name. No assertion message in the changed lines quotes an id | Yes; one id alternative is left in an unchanged test of the same file (N1) |
| 9 | The dry run's suite pins its note's export retract and cache rebuild | C `9d118b2f6`; `delete-node-dry-run.test.js:155`–`:156` | DR1 now checks `cacheRemains` true and both names in the note, as DN2 does for the delete. DR1 passes | Yes |
| 10 | The exempt list goes with its comment; T3 checks only `FEEDS_FIRMWARE` | C `096e153d9`; `no-task-ids-in-operation-texts.test.js` | The diff takes out the list, its comment, its `continue` in T2 and its spread in T3. Nothing else refers to it | Yes |
| 11 | Nothing but wording changes in the source | the lane | See "The lane fits": both source files match node for node outside string text and comments | Yes |
| 12 | The change merges clean with staging, and the merged tree keeps the guard green | the merge | `git merge-tree` writes a tree with no conflict. The guard's patterns find no id in the two cleaned files or in staging's changed `_concepts.js` and `create-concept.js` in that tree | Yes |

## ADR adherence

The lane has no ADR of its own. Two accepted ADRs spell out texts this diff rewords:

- [x] ADR `graph-operations-first-slice/0026` (Decision 4, `:152`; Decision 5's table, `:168`–`:172`; `:18`, `:140`) words the refusals with ids beside each operation's name. Each decision stands: the same codes, the same order, the same operation named. Only the id beside the name goes (N2).
- [x] ADR `graph-operations-first-slice/0017` (`:120`) names raw delete-node with its id as the owner's way. The removal helpers still say so, and add that it is still to come.
- [x] No dependencies, no layering change, no new tooling.

## Concept-graph integrity

- [x] No concept definition, handle or firmware file changes; the generator's check is clean, so no reinstall is needed.
- [x] No new code that would need to orient via `/summaries`.

## Things tests can't catch

- [x] No secrets: the diff changes prose and test assertions.
- [x] No debug output and no commented-out code.
- [x] Scope: what the commits say, and nothing else. The two files the earlier sweep left exempt are cleaned, and the exemption goes.
- [x] Merge: no file overlaps the one merge staging has taken since the base (claim 12).

## Findings

### Blocking

None.

### Non-blocking

1. **`test/operations/graph/delete-node.test.js:737` (DN26).** Its regex still accepts a task-board id as an alternative to `seed-firmware`. That is the shape this diff takes out of DN23 and DN27 in the same file. The check still holds on the words, since the refusal names lifecycle seed-firmware (`delete-node.js:205`), and tests sit outside the guard's roots, so nothing fails. Optional: drop the alternative, so the test pins only the name, as its neighbours now do.
2. **ADR and test-plan wording, `engineering-team/decisions/graph-operations-first-slice/0026-delete-node.md` (`:18`, `:140`, `:152`, `:168`–`:172`) and `engineering-team/stories/graph-operations-first-slice/26-delete-node.test-plan.md` (rows AC4 and AC5).** Both still give an id beside each operation's name, and AC5's row says the note names `export retract` and `cache rebuild` with ids. The docs keep ids by design, and no decision or test changes, so no amendment is needed. Optional: say in the pull request's body that the texts now drop the ids these documents give.

### Harness friction

1. The doc lane's review template asks for a `gate:status` line, which a stack-free per-suite run doesn't produce. As in the earlier doc-lane reviews, the gates above quote each run's own last line instead.

## Verdict

**PASS**
