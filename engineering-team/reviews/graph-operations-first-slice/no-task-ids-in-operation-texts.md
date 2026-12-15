# Review: doc lane — the operations' texts name operations, not task-board ids

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on `chore/no-task-ids-in-operation-texts`: seven commits, `dd5bd7ebb` to `3d75a2359`, over the merge base `71578853f`. 34 files, +196 −90. `origin/staging` is at `1555ee282`, one merge ahead of the base; that merge touches none of these 34 files, and `git merge-tree --write-tree origin/staging HEAD` merges clean. No pull request yet.
**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3, "Doc / one-liner": Implementer, then Reviewer; a non-numbered review, no story, no test plan, no book). This file is the lane's record. Template: the docs-mode variant of `templates/review-checklist.md`.
**Filed under:** graph-operations-first-slice, the epic whose stories wrote nearly every text this diff changes.
**Files:** 28 `.js` files under `src/operations/` and `src/firmware/`, four suites under `test/operations/` (one new), and `clients/cli/README.md`.

## The lane: confirmed

The doc lane fits. Every change is to words that agents read: operations' descriptions, result-field descriptions and refusals' `when`s, the messages of refusals and notes, comments, and one README line. Nothing an operation does changes.

- **Mechanical check.** I used a throwaway script outside the repo, built on the TypeScript parser in `node_modules`. It compared each changed `.js` file's tokens at the merge base and at HEAD, with comments dropped and the text of string and template literals blanked. All 28 source files match: the code is token for token the same, and only text inside strings and comments differs. So no input, result field, refusal code, status, branch or require changed.
- **Positive control.** The same script reports a difference in each of the four changed suites, where a regular expression changed, and reports the new guard suite as new.
- **The guard suite is the one part that isn't wording.** It is a stack-free test in the existing runner, with no new dependency and no new tool. Earlier stories of this epic already pin "no board id" in tests (story 116's test plan, RB5 and RB6; story 88's, HM12), so this suite doesn't count as new lint tooling under the house rule. A Refactor under Standard would need a story and an ADR, but that type is for code that changes shape; this code doesn't change at all.

## Quality gates (run by reviewer, not trusted)

Every suite ran stack-free, one process each, two at a time, through the book's private runner (outside the repo). That runner stubs `docker` and `curl`, unsets the container variable and points the server's config at a file that doesn't exist, so a suite that wants a live stack skips, as it does in CI. Logs went to a scratch folder outside the repo. `test/operations.test.js` ran on its own, never beside the suites under `test/operations/`.

- [x] **Suites under `test/operations/`** (239 files, `find test/operations -name '*.test.js' | sort`): last line `SUITES 239  FAILED 0`. Every suite exited 0. The changed and new suites:
  - `operations: no task-board ids in the operations' texts: 3 passed, 0 failed, 0 skipped`
  - `operations: graph update-node: 46 passed, 0 failed, 0 skipped`
  - `operations: graph update-node, kept beside and tolerated: 27 passed, 0 failed, 0 skipped`
  - `operations: what graph update-node shares: 13 passed, 0 failed, 0 skipped`
  - `operations: rule property-has-one-parent: 11 passed, 0 failed, 0 skipped`
  - LP20's suite, `graph link-set closes a loop, and unlink-set locks the path it relies on`: 27 passed, 0 failed, 0 skipped.
  - The earlier board-id pins pass too: HM12 ("no text of the checks … names a board id, a cache rebuild or something still to come"), RB5 and RB6.
  - Skips: 20 in four suites. Three need a scratch stack (export nostr 6, import nostr 6, lifecycle seed-firmware 4) and skip without one, as in CI. The fourth is lifecycle migrate's shared-keys check, with 9 passed and 4 skipped. None of the four is touched by this diff.
- [x] **`test/operations.test.js`**, on its own, after the run above had finished: last line `SUITES 1  FAILED 0`. The suite's own total: `operations: 3704 passed, 0 failed, 20 skipped`.
- [x] **`test/external-cli.test.js`, `test/graph-rule-firmware.test.js`, `test/graph-rules-builder.test.js`, `test/harness-lint.test.js`**: last line `SUITES 4  FAILED 0`.
  - `external-cli: 55 passed, 0 failed, 0 skipped`
  - `graph-rule-firmware: 13 passed, 0 failed, 4 skipped`. The four skips are live checks (GL1, GL2 and the like) that need a container.
  - `graph-rules-builder: 26 passed, 0 failed, 0 skipped`
  - `test/harness-lint.test.js` printed nothing and exited 0. The file only exports `run()` and has no `require.main` block, so `node <suite>` loads it and runs no test (friction 2). I ran it again through its export (`node -e "require('./test/harness-lint.test.js').run()…"`), under the same stubs, with this review in place: `85 passed, 0 failed`, exit 0.
- [x] **`node src/firmware/graph-rules.js --check`**: `graph-rules: the 12 items in firmware/active/concepts/graph-rule/elements are current.`, exit 0. It writes nothing; `git status` was clean afterwards. So the rules' changed messages (`set-has-a-parent.js`, `property-has-one-parent.js`) feed no firmware file. The generator reads each rule's declaration, and those messages aren't part of it.
- [x] **`bash scripts/harness-lint.sh`**: last line `harness-lint: clean (0 violations)`, before this review was written and again with it in place (exit 0 on the second run; the first run's exit code wasn't captured). Its one line about this file is `INFO non-numbered-review`, as it should be for a doc-lane review.
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0.
- [ ] `npm test`: not run, on purpose. On this Mac the full suite can reach a live instance; the stack-free runs above stand in for it, and CI runs `npm test` on the pull request.
- [ ] Playwright: not applicable (no UI).
- [ ] _Lint / typecheck / build not configured: skipped._
- [ ] Independent checker (`workflows/5-review.md`): not applied; this session can't start one.

## Claims adherence (doc-lane variant)

Each row is a kind of claim the diff makes, checked against the code or the operation's declaration. "C" is a commit message, "T" a changed text in the code.

| # | Claim | Where | Evidence | Holds? |
|---|---|---|---|---|
| 1 | The operations now named plainly are built: export nostr, export file, lifecycle seed-firmware, graph add-to-concept, update-node, create-set, delete-set, set-schema, update-property, link-set, unlink-set, rules check | T, all files; C `834b389ad`, `f95a8f75c` | Each has a declaration: `src/operations/catalog/export/{nostr,file}.js`, `lifecycle/seed-firmware.js`, `graph/<name>.js`, `rules/check.js` | Yes |
| 2 | The ones marked "(to come)" aren't built: cache rebuild, graph copy-node, graph merge-nodes, raw delete-node, export retract | T; C `834b389ad` | The catalog's groups are export, graph, import, lifecycle and rules. There is no cache or raw group, export holds only `file` and `nostr`, and graph has no copy-node or merge-nodes | Yes |
| 3 | Taking a letter back is export retract's, not export nostr's (`_enumerations.js:790`, `unenumerate.js:14`, `:40`) | T; C `f95a8f75c`, `834b389ad` | export nostr signs and sends only kind 39998 and 39999 letters built from nodes (`export/_letters.js:64`), and "Nothing is made to carry" a relationship (`:477`). Nothing in it deletes or retracts. `delete-node.js:145` and `_removal.js:536` already call the operation that takes a letter back export retract. The old words were wrong; the new ones agree with the rest of the catalog | Yes: a correction |
| 4 | update-node's word for a set no longer waits on create-set, which is built | C `f95a8f75c`; T `_elements.js:208` | `graph/create-set.js` declares create-set. The message still says update-node doesn't change sets yet, and why. UN24 pins `doesn't change sets yet` for both of its set cases | Yes |
| 5 | The set row of `CHANGED_ELSEWHERE` now says `no operation yet` where it held an id | T `_elements.js:119` | Every reader of that row's operation field takes the `set` slug first and words it without the field: `_elements.js:208`, `_memberships.js:117`, `move-element.js:92`, `delete-node.js` (`sayElsewhere`), `delete-set.js:110–111`, `_removal.js:166`, `brain-rules/tapestry-link-names-a-node.js:188`. So the string reaches no answer, as the id didn't | Yes (N2) |
| 6 | update-node's `made-elsewhere` `when`: a set has no operation that changes it yet | T `update-node.js:57` | In context (a node's name or fields), yes: no operation renames a set or changes its fields. link-set, unlink-set and delete-set do change a set's place or delete it | Yes, read in context (N2) |
| 7 | The walk is called by "other code", not by graph search | T `src/operations/walk.js:5`, `graph/walk.js:5` | Only `graph/walk.js` requires `src/operations/walk.js`; `graph/search.js:25` requires `./_walk`, a different module. The old claim was stale | Yes |
| 8 | Which writes share the helpers: `_eventless.js` (create-concept, create-set, create-element), `_elements.js` (create-element, update-node, add-to-concept), `_schemas.js` (those three and the property operations), `export/_scope.js` (export file) | T, header comments | Each named file requires the helper: `create-concept.js:19`, `create-set.js:27`, `create-element.js:24` for `_eventless`; `grep -l "require('./_elements')"` and `grep -l _schemas` list each named file, with `_properties.js` for the property operations; `export/file.js:105`, `:168` require `./_scope` | Yes |
| 9 | property-has-one-parent: "a later repair, or the owner" decides which link stays | T `property-has-one-parent.js:212`, `:232`; C `e51d50b18` | These findings carry no fix and a `choice`. `rules repair` exists (`catalog/rules/repair.js`) and has no fix for them. PH6 now pins `later repair` | Yes |
| 10 | set-has-a-parent names graph delete-set plainly | T `set-has-a-parent.js:85`, `:91`; C `e51d50b18` | `graph/delete-set.js` | Yes |
| 11 | The rules' changed texts leave firmware as it is | C `e51d50b18` | Gate: the generator's `--check` exits 0 | Yes |
| 12 | `class-thread-acyclic.js` is kept as it was, because the loops suite pins its hash; its one id is in a comment | C `3d75a2359` | The net diff doesn't touch it. LP20 compares its sha256 with a pinned value (`test/operations/graph/loops.test.js:553`). Its id is on `:8`, inside a block comment | Yes |
| 13 | The guard reads every `.js` file under `src/operations/` and `clients/cli/src/`, takes the comments out, fails on any id with file and line, and exempts two delete-node files | C `dd5bd7ebb`; the suite's header | `no-task-ids-in-operation-texts.test.js`: T2 walks both roots, uses the suites' shared `stripComments` and skips `EXEMPT` (`delete-node.js`, `_removal.js`). T1 checks the patterns on strings, templates, comments, a version and a `//` inside a string. T3 checks that each listed file exists | Yes; its run is in Gates |
| 14 | No other file under the guarded roots holds an id in code, at HEAD or once merged with staging | the guard's T2 | Besides the two exempt files, `grep -P` over both roots finds two ids, both in comments (`lifecycle/auto-adopt-results.js:4`, `rules/class-thread-acyclic.js:8`). The same scan over the merged tree (`git merge-tree`), which adds staging's new `_batch.js` and `batch.js`, finds the same two | Yes |
| 15 | "The repo keeps task-board ids … to docs/loom/" | the suite's header, `:5` | `docs/loom/` holds the specs by id. But ids appear across `engineering-team/` records too (for example `engineering-team/audits/pins-and-pinnings/book.md:10`) | Overstated (N4) |
| 16 | The tests that pinned an id now pin words | C `f95a8f75c`, `834b389ad` | UB12 and UN23 pin `to come`; UN24 pins `doesn't change sets yet`; SN9, UN6, UN25, UN26 and UN29 drop the id alternative and keep the words; PH6 pins `later repair`. Four assertion messages still quote the ids they no longer check (N3) | Yes |
| 17 | The CLI README keeps the story link and drops the id beside it; the firmware modules' header comments lose their ids | C `de0a4c2dd`, `634a63f67` | `clients/cli/README.md:6`; `src/firmware/element-sync.js:4`, `graph-rules.js:4`: comment and prose lines only | Yes |
| 18 | Nothing but wording changes in code | the lane | See "The lane: confirmed": 28 of 28 source files are token for token the same outside string text and comments | Yes |

## ADR adherence

The lane has no ADR of its own. Two accepted ADRs spell out texts this diff rewords:

- [x] ADR `graph-operations-first-slice/0021` Decision 4 (`:143`) gives the `set` row of `CHANGED_ELSEWHERE` a task-board id as its operation. The decision itself stands: a set is refused `made-elsewhere`, by its concept or its `Set` label, in the same order. Only the pointer goes (N1).
- [x] ADR `dlist-watchlist/0002` (`:138`) words the `not-own-node` refusal with copy-node's id. The refusal still names graph copy-node, and says it is still to come.
- [x] No dependencies, no layering change, no new tooling.

## Concept-graph integrity

- [x] No concept definition, handle or firmware file changes; the generator's check is clean, so no reinstall is needed.
- [x] No new code that would need to orient via `/summaries`.

## Things tests can't catch

- [x] No secrets: the diff changes prose and adds one stack-free suite.
- [x] No debug output and no commented-out code.
- [x] Scope: what the commits say, and nothing else. `delete-node.js` and `_removal.js` are left alone and exempted by name, since other work is changing them.
- [x] Merge: no file overlaps the one merge staging has taken since the base, and the merged tree passes the guard's scan (claim 14).

## Findings

### Blocking

None.

### Non-blocking

1. **ADR wording, `engineering-team/decisions/graph-operations-first-slice/0021-update-node.md:143`, `engineering-team/decisions/dlist-watchlist/0002-update-node-edits-sections-kept-beside.md:138`.** Both ADRs still give the old pointers the code no longer says. No decision changes, so no amendment is needed. Optional: say in the pull request's body that these words now differ from those ADRs by design.
2. **`src/operations/catalog/graph/_elements.js:119`, `update-node.js:57`.** The set row's operation column now holds `no operation yet`, which names no operation, and the `when` ends "the refusal names the operation to use", which a set's refusal doesn't. No reader prints the column for a set (claim 5), so no answer is wrong. Optional: say "no operation renames a set or changes its fields yet". That is what holds, since link-set and unlink-set do change a set's place.
3. **Assertion messages, `test/operations/graph/update-node-beside.test.js:419`, `test/operations/graph/update-node.test.js:600`, `:631`, `:660`.** Each check now tests words, but its failure message still quotes the id it used to test, so a failure would describe a check that no longer runs. Optional: drop the ids from those four messages.
4. **`test/operations/no-task-ids-in-operation-texts.test.js:5`, `:37`.** The header's "the repo keeps task-board ids … to docs/loom/" overstates (claim 15); "an id is looked up in docs/loom/" would hold. `FEEDS_FIRMWARE` is an empty map that T2 and T3 already handle, kept for a case that doesn't occur today. Harmless, but nothing exercises it. Separately, the pattern matches an ADR amendment's item number too (the shape `auto-adopt-results.js:4` uses in a comment), so such a reference in a string would be flagged. That is acceptable, since naming the operation is the fix either way.
5. **Pre-existing, not this diff's: `src/operations/catalog/graph/_memberships.js:224`, `:647` (and `move-element.js:176`, which spreads the same `LETTERS`).** These lines say export nostr "is what sends letters that match" for the instance's own relationship events that name a removed membership. By claim 3's evidence, export nostr makes no relationship letter and retracts none, so for those letters the pointer should be export retract, as `_enumerations.js:790` now says of the same kind of letter. For the node's own letter (`:641`), export nostr is right. Optional, for a follow-up: split the pointer, naming export nostr for the node's letter and export retract for the relationship events.

### Harness friction

1. The doc lane's review template asks for a `gate:status` line, which a stack-free per-suite run doesn't produce. As in the earlier doc-lane reviews, the gates above quote each run's own last line instead.
2. A suite that only exports `run()`, as `test/harness-lint.test.js` does, passes silently under any runner that calls `node <suite>`: it prints nothing and exits 0. `npm test`'s runner calls `run()`, so CI is not affected. A per-suite runner should treat an empty log, or one with no result line, as a failure.

## Verdict

**PASS**
