# Review (one-liner lane): test/harness-lint.test.js runs its tests when it is run on its own

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD` on `fix/harness-lint-suite-runs-alone`: one commit, `b81659c51`, over the merge base `e2ae7a6e3`, which is also where `origin/staging` is now. 1 file, +2 −0. Not pushed; no pull request yet.
**Lane:** doc / one-liner (`engineering-team/workflows/0-intake.md` step 3: Implementer, then Reviewer; a non-numbered review, no story, no test plan, no book). This file is the lane's record. Template: the docs-mode variant of `templates/review-checklist.md`.
**Filed under:** graph-operations-first-slice. The suite itself is story 1 of the harness-self-improvement epic.
**Files:** `test/harness-lint.test.js`.

## The lane fits

The diff is one statement at the end of the suite, after `module.exports = { run };`:

```js
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
```

No test changes, no helper changes, nothing in `scripts/`. A one-liner lane is the right size for it.

## Quality gates (run by reviewer, not trusted)

Suites ran stack-free, one process each, two at a time, through a local runner that stubs docker and curl. Logs went to a scratch folder outside the repo. `test/safe-to-merge-check.test.js` was left out: it needs a real curl.

- [x] **`test/harness-lint.test.js` and `bash scripts/harness-lint.sh` through the runner**: last line `SUITES 2  FAILED 1`. The one failure is the runner's, not the lint's: the runner starts every argument with `node`, so it read `bash scripts/harness-lint.sh` as a module path and stopped with `MODULE_NOT_FOUND`. The suite's own entry exited 0.
- [x] **`test/harness-lint.test.js` again, with `test/harness-stats.test.js` beside it** (see the non-blocking finding): last line `SUITES 2  FAILED 0`. The harness-lint log holds 85 passing tests and no failing one.
- [x] **`bash scripts/harness-lint.sh`**, run directly with the same docker and curl stubs first on `PATH`: exit 0, last line `harness-lint: clean (0 violations)`, before this review was written and again with it in place.
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0. `git merge-tree --write-tree origin/staging HEAD`: clean.
- [ ] `npm test`: not run, on purpose. On this machine the full suite can reach a live instance; the stack-free runs above stand in for it, and CI runs `npm test` on the pull request.
- [ ] Playwright: not applicable (no UI).
- [ ] _Lint / typecheck / build not configured: skipped._
- [ ] Independent checker (`workflows/5-review.md`): not applied.

## Claims adherence (one-liner variant)

Each row is a claim the commit message makes, checked against the code or a run. All five are in `b81659c51`'s message.

| # | Claim | Evidence | Holds? |
|---|---|---|---|
| 1 | The suite exported `run()` with no `require.main` block | At `origin/staging`, `test/harness-lint.test.js` ends at `module.exports = { run };` (`:1002`), and nothing in the file calls `run()` | Yes |
| 2 | `node test/harness-lint.test.js` ran no test and exited 0 | The `origin/staging` copy of the suite, with its fixtures helper, run with `node` from a scratch export of that tree: exit 0 and no output at all. Loading the file only fills the `tests` array | Yes |
| 3 | The block added is the one its neighbours use | The same line, character for character, ends 12 other suites in `test/`; 40 more use the same guard with `(r) => process.exit(r.fail ? 1 : 0)` | Yes |
| 4 | So the exit code follows the result | `run()` returns `{ pass, fail }` (`:999`). At HEAD, run on its own: exit 0 with 85 passing. A scratch copy of the HEAD suite with one added test that throws: exit 1, and the log names the thrown test | Yes |
| 5 | The gate requires the suite and calls `run()` itself, so it still runs once there | `test/registry.js:148` lists `harness-lint.test.js`. `test/helpers/gateUnit.js` loads it with `require(unit.file)` (`:104`) and calls `mod.run()` (`:129`); there `require.main` is the gate's unit runner, so the new block does not fire. Had it fired, the gate would have caught it: `gateUnit.js:99` replaces `process.exit` with a throw that says a suite may not end the run. Loading the suite with `require` from `node -e` and calling `run()` once gives `{"pass":85,"fail":0}` and nothing more | Yes |

## ADR adherence

The lane has no ADR of its own. The suite belongs to ADR 0001 (harness-self-improvement), which the change does not touch: no invariant, waiver or output line of `scripts/harness-lint.sh` changes, and the tests are the same 85.

- [x] No dependencies, no layering change, no new tooling.

## Concept-graph integrity

- [x] No concept definition, handle or firmware file changes, so no reinstall is needed.
- [x] No new code that would need to orient via `/summaries`.

## Things tests can't catch

- [x] No secrets: the diff is one line of test code.
- [x] No debug output and no commented-out code.
- [x] Scope: what the commit message says, and nothing else.
- [x] Error path: `run()` catches each test's error and counts it, so the promise rejects only if `run()` itself throws. Node exits non-zero on an unhandled rejection, so even then a standalone run does not report success. Eight suites add an explicit `.catch`; the 12 others that match this line do not, and neither needs it.
- [x] Merge: staging has moved no further than the merge base; `merge-tree` is clean.

## Findings

### Blocking

None.

### Non-blocking

1. **`test/harness-stats.test.js:237` and 146 other suites.** In `test/`, 147 suites export `run()` and have no standalone block, so `node <suite>` runs nothing and exits 0, the gap this commit closes for one file. `test/harness-stats.test.js`, the harness suite beside this one, is an example: run on its own, its log is empty and its exit is 0. Among the rest are `test/ledger-row-ids.test.js` and `test/stack-free-npm-test.test.js`. The gate is unaffected, since it requires each suite. Optional, for a follow-up: add the same line to the harness suites at least, or a check that every registered suite has it.

### Harness friction

1. None.

## Verdict

**PASS**
