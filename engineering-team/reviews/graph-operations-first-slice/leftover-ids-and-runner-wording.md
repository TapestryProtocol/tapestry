# Review (doc lane): leftover task-board ids and plain wording for the local runner

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD` on `chore/leftover-ids-and-runner-wording`: four commits, `dea09026e`, `0e6af1b4d`, `35793e0a8` and `14dee46ec`, over the merge base `e2ae7a6e3`, which is `origin/staging` itself. 12 files, +18 −18. No pull request yet.
**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3): no story, no test plan. Template: the docs-mode variant of `templates/review-checklist.md`.
**Filed under:** graph-operations-first-slice. It follows `no-task-ids-in-operation-texts.md` and `no-task-ids-in-delete-texts.md`, which left these ids behind.

## The lane fits

Every change is to words: comments, assertion messages, review and story prose. Two lines of test code change as well, and neither changes what a suite proves:

- `test/operations/graph/delete-node.test.js:737` drops a task-board id alternative from DN26's regex. The refusal it reads names `lifecycle seed-firmware` (`src/operations/catalog/graph/delete-node.js:205`), and `git grep` finds no such id left under `src/` or `clients/`, so the alternative could never be the one that matched.
- `test/operations/graph/loops.test.js:59` pins the new sha256 of `src/operations/rules/class-thread-acyclic.js`. `shasum -a 256` gives `b3e246ba…61ae71` at HEAD and `be606f3f…79a2c` at `origin/staging`, the two values the diff swaps. `git diff 150870600 HEAD` on the rule file (the commit that wrote story 102's failing tests, after the file's last earlier change) shows one changed comment line and nothing else.

## Quality gates (run by reviewer, not trusted)

The suites ran one process each, two at a time, through a local runner that stubs docker and curl. It also unsets the container variable and points the server's config at a file that doesn't exist, so a suite that wants a live stack skips, as it does in CI. Logs went to a scratch folder outside the repo.

- [x] **14 suites**: the three changed suites (`update-node`, `delete-node`, `loops` under `test/operations/graph/`), the rule's own suite `test/operations/rules/class-thread-acyclic.test.js`, the guard `test/operations/no-task-ids-in-operation-texts.test.js`, and the suites near the other changed files: `graph-rule-firmware`, `graph-rules-builder`, `assistant-self-map-publish`, `failure-answers-handlers`, `operations/listen-host-and-local-trust`, `owner-assistant-own-key-wiring`, `owner-assistant-score-handover`, `owner-assistant-score-surfaces`, `operations/lifecycle/seed-firmware`. Last line `SUITES 14  FAILED 0`. No log holds a line from the stubbed `docker` or `curl`.
  - `operations: graph update-node: 46 passed, 0 failed, 0 skipped` (UN23, UN26 and UN29 among them)
  - `operations: graph delete-node: 40 passed, 0 failed, 0 skipped` (DN26 among them)
  - `operations: graph link-set closes a loop, and unlink-set locks the path it relies on: 27 passed, 0 failed, 0 skipped` (LP20 passes on the new sum)
  - `operations: rule class-thread-acyclic: 10 passed, 0 failed, 0 skipped`
  - `operations: no task-board ids in the operations' texts: 3 passed, 0 failed, 0 skipped`
  - `operations: lifecycle seed-firmware …: 45 passed, 0 failed, 0 skipped`
  - `graph-rule-firmware: 13 passed, 0 failed, 4 skipped` (the live checks, with no container); `graph-rules-builder: 26 passed, 0 failed, 0 skipped`
  - `assistant-self-map-publish: 96 passed, 0 failed, 0 skipped`; `failure-answers-handlers: 35 passed, 0 failed`; `the listen host and local trust as a setting: 23 passed, 0 failed, 0 skipped`
  - owner-assistant: own-key wiring `16 passed, 0 failed`, score hand-over `58 passed, 0 failed`, score surfaces `41 passed, 0 failed`
- [ ] `npm test`: **not run, on purpose.** The brief rules out a bare `npm test` on this machine, so there is no `npm run gate:status` line to quote. CI's stack-free job runs it on the pull request. `test/safe-to-merge-check.test.js` was left out: its B tests need a real `curl`.
- [x] `bash scripts/harness-lint.sh`, before this file was written: `harness-lint: clean (0 violations)`, exit 0.
- [x] `node src/firmware/graph-rules.js --check`: "the 12 items in firmware/active/concepts/graph-rule/elements are current.", exit 0.
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0.
- [x] No ids left: `git grep -E` for the board's id shapes finds none under `src/`, `clients/` or `test/`, and none of the replaced runner phrases is left under `engineering-team/` or `docs/`.

## Claims adherence

One row per changed claim.

| # | File:line | Claim after the diff | Checked against | Holds? |
|---|---|---|---|---|
| 1 | `test/operations/graph/update-node.test.js:600` | UN23's message: the refusal says graph copy-node makes a copy of one's own (D8) | the assertion on the same line checks `/copy-node/` and `/to come/`; only the id left the message | yes |
| 2 | `update-node.test.js:631` | UN26's message: the refusal names graph add-to-concept (Decision 4) | the assertion checks `/add-to-concept/`; UN26 passes | yes |
| 3 | `update-node.test.js:660` | UN29's message: no-section names the section and graph add-to-concept | the assertion checks `/pet/` and `/add-to-concept/`; UN29 passes | yes |
| 4 | `test/operations/graph/delete-node.test.js:737` | DN26: the refusal names the list and lifecycle seed-firmware | `delete-node.js:205`'s message names `lifecycle seed-firmware`; DN26 passes on the narrower regex | yes |
| 5 | `src/operations/rules/class-thread-acyclic.js:7-8` | the rule's items are a link about to be made (graph link-set's guard, and its re-check after the write) or "one that is there (rules check)" | `rules check` lists the rule as retired and doesn't run it (`src/operations/catalog/rules/_rules.js:108`; `check.js:46`, "this check doesn't run them"); the file has no `scan`; `graph link-set` declares `guards: []` (`link-set.js:184`) and walks "as the rule class-thread-acyclic did" (`:84`), per ADR graph-operations-first-slice/0102; `git grep` finds no caller of the rule under `src/` | **no**: blocking finding 1 |
| 6 | `test/operations/graph/loops.test.js:58-59` | the pin is the rule file at story 102's base, "with one comment since reworded"; the story changes nothing in it (AC1, AC17) | the file's history since story 102's test commit is this diff's one comment line; the sum matches `shasum -a 256` at HEAD | yes |
| 7 | `src/algos/nip85/ownerScoreSigners.js:3-4` | the keys come from owner-assistant #3, ADR owner-assistant/0006 decision 2, the publishers' side | story `owner-assistant/3-move-the-owners-scores-…` and ADR `owner-assistant/0006-…` exist; the ADR's Story line names story 3; only the board citation left | yes |
| 8 | `src/api/owner-scores/index.js:3` | owner-assistant #3, ADR owner-assistant/0006 | as row 7 | yes |
| 9 | `engineering-team/reviews/graph-operations-first-slice/128-add-relationship-names-alias.md:19`, `:72` | the gate ran through "a local safe wrapper" with stubbed `curl` and `docker`, a conf path that names no file and the container variable unset | the runner does those three things; counts and verdict are unchanged | yes |
| 10 | `no-task-ids-in-delete-texts.md:20`, `no-task-ids-in-operation-texts.md:20` | "a local runner (outside the repo)" that stubs `docker` and `curl`, unsets the container variable and points the config at no file | as row 9; only the noun phrase changed | yes |
| 11 | `skill-look-before-create-element.md:13`, `:73` | "a local guarded runner" (docker and curl stubbed to fail, no container, no server conf) whose stubbed `curl` fails `test/safe-to-merge-check.test.js`'s B tests | as row 9; the friction note's cause and ask are unchanged | yes |
| 12 | `engineering-team/stories/graph-operations-first-slice/128-add-relationship-names-alias.md:37` | "the plan of work this story belongs to was approved with this change in it" | the claim is the one the line made before; only "book" became "plan", which no longer reads as the epic's book under `engineering-team/audits/` | yes |
| 13 | `128-add-relationship-names-alias.test-plan.md:54`, `:64` | confirmed and run "through a local runner" that stubs `docker` and `curl` and points the conf at nothing | as row 9; the quoted tallies and commit are unchanged | yes |

## ADR adherence

No ADR governs a doc-lane chore. The diff adds no file, dependency or tooling.

## Concept-graph integrity

Not touched. No concept definition changes; `graph-rules.js --check` is current.

## Things tests can't catch

- [x] No secrets, debug output or commented-out code added.
- [x] No people's names, ids or private paths added; three ids and one board citation removed.
- [x] Two code changes, both checked above (the regex and the pin).

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

1. **`src/operations/rules/class-thread-acyclic.js:8`**: with the id gone, "one that is there (rules check)" says that `rules check` judges existing links with this rule, and it doesn't. `rules check` lists `class-thread-acyclic` as retired (`src/operations/catalog/rules/_rules.js:108`) and its own description says it doesn't run the retired rules (`src/operations/catalog/rules/check.js:46`); the file has no `scan`. The first half of the same sentence is stale too: `graph link-set` declares no guard (`src/operations/catalog/graph/link-set.js:184`) and no longer runs the rule (ADR graph-operations-first-slice/0102; story 102 AC1). With the id, the parenthesis read as a pointer to a task; without it, it reads as today's fact. Asked change: reword lines 7-8 to say what is true, for instance that the rule judges a `{ set, parent }` link and that nothing runs it today (link-set dropped it as a guard, ADR 0102; `rules check` lists it as retired), then re-pin LP20's sum in `test/operations/graph/loops.test.js:59` and run the loops and class-thread-acyclic suites again. Earlier passes in this series reworded a line wherever an id's removal left a stale claim, so this one should get the same treatment.

### Non-blocking

1. **`src/operations/rules/class-thread-acyclic.js`**: the diff edits a file under `src/operations/rules/`, which story 128 (line 37) and the repo's breakdown docs say changes only on its owner's word. The change is a comment, and finding 1 adds to it. The pull request's text should say so, so the owner can say yes before it merges.
2. **`test/operations/graph/loops.test.js:553-555`**: LP20's title still says the rule file "is the file at this story's base", and its message says "the rule's file is unchanged". The comment above the pin (`:58`) now explains the reworded comment, so the pin is accurate. Optional: a title that matches the comment, if the guard's owner agrees to touch it.

### Harness friction

None.

## Verdict
**PASS**

## Round 2

**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD`: five commits, round 1's four and `1d99cb621`, over the same merge base `e2ae7a6e3`, which is still `origin/staging` itself. 12 files, +21 −21. `1d99cb621` touches two files, the rule file's comment and LP20 in `test/operations/graph/loops.test.js` (its pin, the comment above the pin and its title). The other ten files are as round 1 read them, so rows 1 to 4 and 7 to 13 of round 1's table stand.

### Round 1's findings

- **Blocking 1: addressed.** `src/operations/rules/class-thread-acyclic.js:7-8` now reads: "a link about to be made or one that is there. Nothing runs it today: graph link-set has no guard (ADR 0102), and rules check doesn't run a retired rule (ADR 0106 Decision 1)." Line 16 now says "a guard and a check would be one definition". The pin is re-taken. The new words are close to the change round 1 suggested, so each was checked again from the code (rows 14 to 18 below), as the Reviewer's role asks of a fix that takes the reviewer's own wording.
- **Non-blocking 1: open, carried forward.** The diff still edits a comment in a file under `src/operations/rules/`, now three lines of it. The pull request's text should say so, so the owner can agree before it merges.
- **Non-blocking 2: partly taken.** LP20's title now ends "its comment aside". Its message (`loops.test.js:555`) still says "the rule's file is unchanged", and story 102's test plan (`engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.test-plan.md:71`) still says LP20 holds the file "byte for byte" at the story's base. Optional, as before.

### Quality gates, round 2 (run by reviewer, not trusted)

- [x] **The same 14 suites**, one process each, two at a time, through a local runner that stubs docker and curl, with logs in a scratch folder outside the repo. Last line `SUITES 14  FAILED 0`. Every tally matches round 1's: `update-node` 46 passed, `delete-node` 40, `loops` 27 (`PASS  LP20 [AC1, AC17]: … is the file at this story's base, its comment aside   [guard]`), `class-thread-acyclic` 10, the id guard 3, `seed-firmware` 45, `graph-rule-firmware` 13 with 4 skipped (the live checks, with no container), `graph-rules-builder` 26, `assistant-self-map-publish` 96, `failure-answers-handlers` 35, the listen host suite 23, own-key wiring 16, score hand-over 58, score surfaces 41; 0 failed in each. No log holds a line from the stubbed `docker` or `curl`.
- [ ] `npm test`: **not run, on purpose**, for round 1's reason. CI's stack-free job runs it on the pull request. `test/safe-to-merge-check.test.js` was left out again: its B tests need a real `curl`.
- [x] `bash scripts/harness-lint.sh`, before this section was written: `harness-lint: clean (0 violations)`, exit 0.
- [x] `node src/firmware/graph-rules.js --check`: "the 12 items in firmware/active/concepts/graph-rule/elements are current.", exit 0.
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0.
- [x] No ids: `git grep -E` for the board's id shapes finds none under `src/`, `clients/` or `test/`.

### Claims adherence, round 2

Rows 5 and 6 of round 1's table are replaced by rows 14 to 18.

| # | File:line | Claim after the diff | Checked against | Holds? |
|---|---|---|---|---|
| 14 | `src/operations/rules/class-thread-acyclic.js:7` | its items are `{ set, parent }`, a link about to be made or one that is there | the header's own case list and the rule's suite, which judges such items (10 passed); the sentence no longer says who passes them | yes |
| 15 | `class-thread-acyclic.js:7-8` | nothing runs it today | `git grep` finds the rule's name under `src/` and `clients/` only in its own file, in comments (`catalog/graph/_sets.js:4`, `link-set.js:14`, `:84`), on the `RETIRED` list (`catalog/rules/_rules.js:108`) and in check's description (`check.js:46`); no file requires it; the only declarations with guards (`add-relationship.js:42`, `remove-relationship.js:42`, `remove-from-concept.js:83`) name other rules; the install runs `SEED_RULES` (`catalog/lifecycle/_seed.js:743`), which doesn't list it. ADR 0102 Decision 17 calls the file "loaded and unused" | yes |
| 16 | `class-thread-acyclic.js:8` | graph link-set has no guard (ADR 0102) | `link-set.js:184` declares `guards: []`; ADR 0102 Decision 1, "link-set runs no rule" | yes |
| 17 | `class-thread-acyclic.js:8` | rules check doesn't run a retired rule (ADR 0106 Decision 1) | `rulesAsked` drops the `RETIRED` names from what a check runs and refuses one that is named (`_rules.js:115-121`); `RETIRED` holds `class-thread-acyclic` (`:108`); `check.js:46` says the check doesn't run the five. ADR 0106 Decision 1 is where the five went on the list; that the check skips the list is its Decisions 2 and 3, on ADR 0101 Decision 12 | yes; non-blocking 3 |
| 18 | `class-thread-acyclic.js:16` | walking up from the parent never uses the link, so a guard and a check would be one definition | the walk reads the class thread above `parent` (`_sets.js`'s `ancestors`), which a link from `set` to `parent` isn't part of; the sentence is now conditional, since neither runs | yes |
| 6′ | `test/operations/graph/loops.test.js:58-59`, `:553` | the pin is the rule file at story 102's base "with its comment since reworded"; LP20's title says "its comment aside" | `shasum -a 256` at HEAD gives `27dbf577…b51c264`, the pinned value; `git diff 150870600 HEAD` on the rule file (story 102's test commit) shows three changed lines, all inside the header comment, and no code; LP20 passes | yes |

### Findings, round 2

#### Blocking

None.

#### Non-blocking

1. **`src/operations/rules/class-thread-acyclic.js`**: round 1's non-blocking 1, carried forward. The pull request's text should say the diff edits this file's comment, for the owner's word.
2. **`test/operations/graph/loops.test.js:555`**: round 1's non-blocking 2, in part. The title now matches the comment above the pin; the message and story 102's test plan (`:71`) still say the file is unchanged. Optional.
3. **`src/operations/rules/class-thread-acyclic.js:8`**: "rules check doesn't run a retired rule (ADR 0106 Decision 1)". Decision 1 puts the rule on the list, and Decisions 2 and 3 say the check doesn't run what is on it. Read as "it is retired, by Decision 1", the citation holds. Optional: cite "ADR 0106 Decisions 1 and 2", and re-pin LP20 if it changes.

#### Harness friction

None.

### Round 2 verdict
**PASS**
