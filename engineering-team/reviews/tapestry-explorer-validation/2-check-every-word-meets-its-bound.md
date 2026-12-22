# Review: Story 2, "Check every word" meets its 4 s bound on the owner's instance (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff origin/staging...HEAD` (commit `972be5be0`, staging at `9aff4d8b6`), branch `fix/check-every-word-speed`

**Safety.** This machine's `tapestry` container is a live instance, so no full `npm test`, no docker and no curl was run. Every test process went through the safe wrapper (`tmp/explorer-nodes-validation/safe/safe-run.sh`), with `HOME` set to an empty folder.

**Method.** The session that wrote the code writes this review, so a second reader who had not seen it read the diff first, given the story, the ADR and the code and none of the author's conclusions. The Reviewer checked its findings 1 to 3 again from the records and by rebuilding its two wrong builds; all three hold. What the second reader alone ran is marked "second reader".

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, on the branch merged with staging** (tree `a6e09b0d4`, no conflict): 356 suites, every one under `test/operations/` and every other that names a changed file. 5,213 tests pass, 3 fail, 8 are skipped. The three (batch GB36, batch-agent-through-cli XB2, input-from-a-file-agent-through-cli FV20) read the git history, which the merged copy did not have. Their suites pass whole in the checkout itself: 51, 3 and 32.
  - The suites of the five reads that share the check: `check-nodes` 14, `check-elements` 19, `check-node` 22, `check-reduction-readiness` 18, `describe-stored-json` 6, all passing.
  - These runs have no `gate:status` line: they were run suite by suite, not through `npm test`.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI runs it on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`.
- [ ] _Lint, typecheck and build not configured. No page file changes, so no UI build and no Playwright._

## Spec adherence

- [x] **Criterion 1,** each JSON Schema worked out once: CN12, CE14, CE18. The measure agrees: 67 reads and 67 compiles in the first full check, none in the next, with every word passing. Its wording is wider than what was built (Non-blocking 4), and one part of the cost has no test (Non-blocking 2).
- [x] **Criterion 2,** the marks do not change: CN13, CE17, and the unchanged suites of all five reads. Second reader: the old and the new `checkOf`, side by side on 34,063 random calls, gave 0 differences.
- [x] **Criterion 3,** a changed JSON Schema counts at once, with a limit: CN14, CE19, CE14, CE16.
- [ ] **Criterion 4,** the bound on the owner's instance: open by design. It can be read only after the merge and a nightly update, on the owner's yes. This review does not claim it.
- [x] No behavior is added that isn't in the story.

## ADR adherence

- [x] The files are the ones Decision 9 names: `_check.js`, and one export from `_fields.js`.
- [x] The key, the two exceptions (an LMDB reference, a text that can't be read), the limit on both maps and the unchanged `validatorFor` are as Decision 9 says (`_check.js:90-122`).
- [x] Decision 10's measure was run and is recorded in the story, with one logged deviation about its script. Second reader: a rerun gave the same counts and the same answers.
- [x] No new dependency.

## Concept-graph integrity

- [x] No concept, handle or firmware file changes, so no firmware reinstall is needed. The change reads no handle.

## Things tests can't catch

- [x] No secrets, debug output or commented-out code.
- [x] **Shared objects.** A remembered schema now serves many checks. No caller changes an answer or a schema. Second reader: with every remembered schema frozen, all five suites pass.
- [x] **Calls at the same time.** A check runs from start to end with no `await`, so two requests can't meet inside one.
- [x] **Loading.** `_check.js` now requires `_fields.js` at the top. It makes no cycle and opens nothing.
- [x] **Memory** is bounded: 256 entries in each map. The limit counts schemas, not bytes. Second reader: both maps full of schemas the size of word's kept about 52 MB, and of usual ones about 5 MB.
- [x] **One odd pair, not new.** `{"maximum":1e400}` and `{"maximum":null}` write out as the same JSON, so `validatorFor` gives both the validator made first. The code before this story did the same. No action.

## House rules check

- [x] No new lint, typecheck or build tooling. No hardcoded assistant key.
- [x] Every request stays a read, and nothing about a word is stored (D57, D59).

## Findings

### Blocking

None.

### Non-blocking

1. **`engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md:377`:** a false figure. It says the older-schema test ran for 75 checks on the owner's instance. The records of 2026-12-19 (`planning-reads/checks.json`, 6,713 checks) say it ran for none. The 75 checks with a finding on `word.wordTypes` are against validation tool (67) and graph (8), and the test runs only for the concept word. All 93 that fail word's JSON Schema fail it for something else. The decision to leave that test alone stands, more firmly. Fix: correct the sentence, and the story's evidence line about the 93.
2. **`test/operations/graph/check-elements.test.js`, `check-nodes.test.js`:** a gap. A build that remembers the parsed schema but calls `validatorFor` for every check writes the schema's whole JSON out each time, which is part of the cost this story removes. It passes every test (rebuilt here). The code has no such fault. Fix: count `validatorFor`'s work, or assert that a remembered text needs no `JSON.stringify`.
3. **Same files:** a gap. A build that remembers a schema by its first 200 characters and its length passes every test (rebuilt here), and could give a stale mark. Fix: a change of the same length, deep in a long schema.
4. **Story, criterion 1, and `_check.js:25`:** the wording is wider than the build. An LMDB reference, a text that can't be read, and firmware's own `word` schema are still read for each check, as the ADR says. Fix: say so in the code comment, and in a line under the story's Deviations.
5. **Test plan, CN13's row, and CN13's title:** "every word" has a hand answer. One of the 186, `plain`, has none (`check-nodes.test.js:768`), and is only compared between the two rounds. Fix: give it one.
6. **Merge order.** The ledger row this story closes is on the open TapestryProtocol/tapestry#572, not on staging. That pull request goes first.

### Harness friction

1. `cli-files-agent-through-cli`'s CF18 (a file that grows while it is sent) failed once with ten suites running at once, and passes alone. It is outside this story.

## Verdict

**PASS**

The diff does what the story and Decision 9 ask, with the marks unchanged. Findings 1 to 5 are worth fixing before the pull request: one is a false figure in a ratified ADR, and two are builds the tests would let through.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place. Criterion 4 stays open until it is read on the owner's instance.
- [x] Completion detection performed. The story opened no book.

## Round 2

**Date:** 2026-12-21
**Diff:** `git diff 94463ea21..19ef61ace`: the fixes to round 1's findings 1 to 5, in two commits (`5d44045c5`, `19ef61ace`).

The second reader checked the fixes as fresh claims, and the Reviewer confirmed the blocking one.

### Round 1's findings

1. **The false figure: fixed.** The older-schema test ran for none of the 6,713 checks. The 75 are validation tool's 67 and graph's 8. A rerun of `older.js` gives 9.3 and 9.6 ms for 75 such words.
2. **The stringify gap: closed** by CE20, which fails on that wrong build.
3. **The shortened key: closed** by CE21, which fails on three of them: the text's first 200 characters, its last 200, and its first and last 2,000, each with the length.
4. **The wide wording: fixed** in the story's Deviations and the code comment. Under `src/`, only the comment changed.
5. **The missing hand answer: fixed.** All 186 words have one, `plain`'s worked out from the seed, and CN13 fails if one is missing.
6. **Merge order: unchanged.** TapestryProtocol/tapestry#572 goes first.

### Blocking

1. **`test/operations/graph/check-elements.test.js:840`:** CE21 would fail in CI. It writes its four long tags into the `node -e` script, one argument of about 141,000 bytes. Linux refuses a single argument of 131,072 bytes or more, and CI runs on Linux. This Mac has no such limit, so the test passes here. Asked change: hand the tags over in a file.

### Non-blocking

1. **The same file, CE20's title** says every later check does no JSON work. It tries only checks that pass, and a finding on an enum of numbers does write JSON. Fix: say "that passes".
2. **The story's Deviations** leave out what happens past 256 JSON Schemas. Fix: say it.
3. **Two wrong builds still pass:** one that copies the kept schema for every check, and one that writes it out only when a check fails. Decision 10's measure catches the first. No change asked.

### Gates

- 30 suites, every one that names a changed file, pass at `19ef61ace`. `mcp-server` needed its packages linked, since this worktree has none.
- `harness-lint: clean (0 violations)`. The merge with staging (`47d5e4a44`) has no conflict, and no file changed on both sides.

**CHANGES_REQUESTED** (round 2)

## Round 3

**Date:** 2026-12-21
**Diff:** `git diff 3f9208225..bb52622eb`: the fixes to round 2's findings.

The Reviewer checked this round alone, with the second reader's script that stands in for Linux's limit.

- **The blocking finding: fixed.** CE21's child reads its tags from a file, and no script the suite starts is over 3,000 bytes. With Linux's limit stood in for, `check-elements` passes 21 and `check-nodes` 14. No real Linux run was made: CI's is the first.
- **It can't come back unseen.** `checkChild` fails on a script of 131,072 bytes or more. With the tags put back on the command line, CE21 fails on this Mac and says why.
- **CE20 and CE21 still catch what they are for.** The four wrong builds and the code before the story were run again, and each fails the tests the plan lists.
- **Non-blocking 1 and 2: fixed.** CE20's title says "that passes", and the story says what happens past 256 JSON Schemas.

### Gates

- 674 suites at `bb52622eb`, each run by itself through the safe wrapper. 670 pass. `mcp-server` (55) and `mcp-server-http` (61) pass once their packages are linked, since this worktree has none.
- The other two fail here for reasons outside this story: `router-stream-limit-on-connect` (P1 to P3) and `safe-to-merge-check` (B1 to B3, B5, B6, B8 to B10). The same tests fail in the same way on staging's own code (`47d5e4a44`) on this Mac. The branch changes nothing either one reads.
- The full `npm test` runs in CI, on the pull request.
- `harness-lint: clean (0 violations)`.

Criterion 4, the time on the owner's instance, is still open.

**PASS** (round 3)
