# Review: Story 129, the external CLI follows `cursor` with `--all-pages`

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on the story's branch (merge base `00a0cd8cb`, HEAD `d945f9e67`): the spec (`f81ba459f`), the failing tests (`8cf20bade`), the code (`b5579cd19`) and the README (`d945f9e67`). Eleven files: the story, its test plan, ADR 0129, a task note under `docs/loom/`, `clients/cli/README.md`, four files under `clients/cli/src/` and two test suites.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run. A live instance runs beside the checkout on this machine, so the full gate isn't run here; the pull request's CI runs it. No `npm run gate:status` line exists for this review.
- [x] **Run 1, the scoped gate at HEAD,** through the book's safe wrapper (stubbed `curl` and `docker` first on PATH, a conf path that names no file, `TAPESTRY_CONTAINER` unset), two at a time, over eight suites: **`SUITES 8  FAILED 0`**. external-cli 66 passed, 0 failed, 0 skipped (PG1 to PG11, K10, K13 and SK1 to SK5 among them); all-pages-agent-through-cli 1/0/0 (XA1); list-misfits-agent-through-cli 1/0/0; help-matches-answers 24/0/0; named-profiles-agent-through-cli 20/0/0; input-from-a-file-agent-through-cli 32/0/0; local-trust-agent-through-cli 4/0/0. `test/harness-lint.test.js` exits 0 under the wrapper with an empty log (see Harness friction); run through its `run()` under the same guards: 85 passed, 0 failed.
- [x] **Run 2, the two new suites at the tests-only commit `8cf20bade`,** from an export of that commit's tree outside the checkout, through the same wrapper: **`SUITES 2  FAILED 2`**. external-cli 56 passed, 10 failed: PG1 to PG9 and PG11 fail, and PG10, which holds the old single-call behaviour, passes. XA1 fails. This is the run the test plan's Verification section asks the review to record.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, exit 0, before this file was written.
- [x] `git diff --stat origin/staging...HEAD -- src bin` prints nothing (AC10).
- _Lint, typecheck, build: not configured._

## Spec adherence

- [x] **AC1.** `allPages` (`clients/cli/src/main.js:188`) calls the operation, then again with `cursor` set to `data.cursor` while the answer succeeds and the cursor is a non-empty string (`:213`), awaiting each page before the next, and prints `{ success, pages, data }` with each page's `data` whole. PG1 holds the document, its indent, and the three requests in order; PG2 holds `pages: 1`.
- [x] **AC2.** The first request sends `inputs.cursor` as resolved, typed or from a file. PG3.
- [x] **AC3.** `ops.pages(op)` (`clients/cli/src/operations.js:105`) reads the `cursor` input from the instance's list entry; the CLI holds no list of paged operations. The refusal comes after help and before `resolveValues` (`main.js:243`), so a missing `--text-file` still gives "does not page" (PG4). The CLI's own commands are refused in `run` (`main.js:269`) and a group's listing before `context` (`main.js:231`), so nothing is read, sent or written to the home (PG5, twelve cases).
- [x] **AC4.** A page that doesn't succeed goes through `answer`, the single call's own handler, then one stderr line names the page and the count before it. PG6 compares stdout with a single call of page 2, for a refusal (exit 1) and a failure (exit 3), and covers a refusal on page 1.
- [x] **AC5.** The given cursor is in `sent` from the start. PG7 covers a repeat from the loop and a repeat of `--cursor`, and that the repeated cursor is not sent again.
- [x] **AC6.** `parseGlobal` (`clients/cli/src/flags.js:360` to `:393`) gives each usage error of ADR Decision 1; the bound check (`main.js:215`) fails with nothing on stdout. PG8 and PG9 (ten argument lists, none reaching the route).
- [x] **AC7.** PG10, which also passes at the tests-only commit.
- [x] **AC8.** XA1 runs the real catalog over the misfits graph at `--limit 1`, compares every page with a loop of single calls and checks the last page's counts and that `misfits > 0`.
- [x] **AC9.** PG11: `PAGING` and its default, help, the set-up page, a paged operation's `--help`, no line for an operation without a cursor, `--all-pages` with `--help`, and the README.
- [x] **AC10.** Nothing under `src/` or `bin/`; `parseFlags` and `resolveValues` untouched; K10 and K13 pass.

## ADR adherence

- [x] Files match the implementation notes: `PAGING` in `commands.js`, `parseGlobal` in `flags.js`, the shared `answer` and the loop in `main.js`, the help lines in `operations.js`, the README. The task note under `docs/loom/` follows that folder's practice. The README's SK sentence is a change the notes don't list (non-blocking 2).
- [x] Decisions 1 to 8 are built as written. Decision 5's case of an instance that can't be reached mid-loop is handled (`main.js:203` appends the page line to the CLI's message) and has no test (non-blocking 3).
- [x] Context claims checked: sixteen catalog declarations take `cursor`, the ones listed; `graph list-nodes` pages by `offset` (`src/operations/catalog/graph/list-nodes.js:7`); `rules check` says its last page holds the totals; the cited audit file exists.
- [x] No new dependency. `PAGING` stays out of `GLOBAL_FLAGS`, so SK3 and SK4 are unchanged, as the ADR's Consequences say.

## Concept-graph integrity

- [x] No concept, schema or firmware file changes; no reinstall.
- [x] The CLI reads only `GET /api/tapestry/operations` and the operation's route; A1 and A2 now include the `PAGES` instance's requests.

## Things tests can't catch

- [x] No secrets, debug logging or commented-out code.
- [x] Every page waits for the previous answer; no concurrency.
- [x] `--max-pages` is bounded by `Number.isSafeInteger`; memory is bounded by the page count, as Decision 7 says.
- [x] A non-CliError thrown mid-loop is rethrown unchanged and printed as before.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## The README's sentence on SK1 to SK4

`clients/cli/README.md:134` says: the skill shows no `tapestry <group> <operation>` command line but `tapestry lifecycle status`; a test (SK1 to SK4) holds it to that and keeps the skill and the tables in `src/commands.js` in step: each command, `GLOBAL_FLAGS` entry, variable and exit code in them is in the skill, and the skill shows none they lack. Read against the tests:

| Clause | What the tests hold | Matches? |
|---|---|---|
| No group and operation command line but `lifecycle status` | SK3 alone. Each shown `tapestry …` line, after its global flags, must start with a CLI command, a `<placeholder>`, a known flag or `lifecycle status` (`test/external-cli.test.js:1304`); a second check over a fixed group list says the same (`:1336`). Today the skill shows four lines that begin `tapestry <group> <operation>` with placeholders, which pass. | Yes, read as "no filled-in group and operation"; the backticked pattern also names the placeholder lines the skill does show |
| Held by SK1 to SK4 | SK3 holds every clause. SK1 checks the frontmatter, SK2 the topics, SK4 the CLI's help, not the skill | Loosely: the range contains the test, three of the four don't hold this |
| Each command, global flag, exit code in the tables is in the skill | SK3 `:1291`, `:1292`, and the exit-code checks at `:1324` to `:1335` | Yes |
| Each variable in the tables is in the skill | SK3 `:1293` requires each `ENV` entry. `INSTANCE_SETTINGS`, also in `src/commands.js`, is not required (`TAPESTRY_LOCAL_TRUST` is in the skill today, unrequired) | Over-states by one table |
| The skill shows none they lack | Commands and flags in shown lines (`:1304` to `:1322`), every `TAPESTRY_*` the skill names anywhere (`:1297`, against `ENV` and `INSTANCE_SETTINGS`), every exit code given (`:1329`) | Yes |

The sentence is right in substance and replaces one that SK5 already contradicted (the skill names `graph batch` in prose). Its two loose points are non-blocking 1.

## Findings

### Blocking

None.

### Non-blocking

1. **`clients/cli/README.md:134`: the sentence credits SK1 to SK4 and "each variable" in the tables.** SK3 is the one test that holds what the sentence says, and it requires the `ENV` table's variables, not `INSTANCE_SETTINGS`'. Optional wording: "SK3 in `test/external-cli.test.js` holds it to that, and keeps the skill and `src/commands.js` in step: each command, `GLOBAL_FLAGS` entry, `ENV` variable and exit code there is in the skill, and the skill shows none the tables lack." A later round should check that wording against SK3 as a claim of its own.
2. **The same sentence is outside the story's scope.** The ADR's implementation notes give the README the flags and the Output line only. The change is a small doc fix in the same file, so it is noted here and not blocked.
3. **Decision 5's unreachable instance, and an empty-string cursor, have no test.** `main.js:203` and the `next === ''` arm of `:213` are each one line and read correctly; the test plan names the empty cursor as uncovered and doesn't map the unreachable case. A stand-in plan whose page 2 closes the socket would cover the first.
4. **`main.js:231`: `tapestry --all-pages <unknown word>` calls the word a group's listing.** It exits 2, as it should, but says `tapestry frobnicate, a group's listing, does not page`, before the CLI knows whether the group exists. Without `--all-pages` the same word gets "isn't among the operations". Checked by running it with an empty home.

### Harness friction

1. As in earlier reviews this book: the safe wrapper runs each suite as `node <file>`, and `test/harness-lint.test.js` exports only `run()` with no `require.main` block, so under the wrapper it runs no test and exits 0 with an empty log. It was run through `run()` here. The gate's registry runs it through `run()`, so the gate is unaffected.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [ ] Completion detection: left to the caller, recorded outside this file.
