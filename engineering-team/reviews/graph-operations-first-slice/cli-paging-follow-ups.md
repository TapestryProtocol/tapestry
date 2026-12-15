# Review: follow-ups to story 129, the CLI's `--all-pages`

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD` on `fix/cli-paging-follow-ups` (merge base `b273f1736`, which is `origin/staging`; HEAD `2a985937e`). Two commits: `7396cbcea` puts the bound's message in the singular for one page and adds PG12; `2a985937e` adds PG13 and PG14, two plans for the stand-in operation, and a second stand-in instance, `LOST`. Two files: `clients/cli/src/main.js` (one line) and `test/external-cli.test.js`.

The branch has no story of its own. It takes up round 2 of the story 129 review, non-blocking 3 (no test for an instance lost mid-loop or for an empty-string cursor), and a wording slip in the bound's message. This review uses the docs-mode form: one row per claim the diff changes, each checked against the code, ADR 0129 or a run.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run. The full gate is the pull request's CI. No `npm run gate:status` line exists for this review.
- [x] **The scoped gate at HEAD,** through a local runner that stubs docker and curl, two suites at a time: **`SUITES 4  FAILED 0`**. `test/external-cli.test.js` 69 passed, 0 failed, 0 skipped (PG1 to PG14, A1 and A2 among them); `test/operations/all-pages-agent-through-cli.test.js` 1/0/0; `test/operations/graph/list-misfits-whole-graph.test.js` 33/0/0; `test/operations/help-matches-answers.test.js` 24/0/0.
- [x] **Each new test against the line it guards,** from three exports of HEAD outside the checkout, `test/external-cli.test.js` alone through the same runner:
  - `main.js` as on `origin/staging` (the plural message): 68 passed, 1 failed, and the one is PG12.
  - HEAD with `main.js:203` removed (the page line added to a message for a call that doesn't reach the instance): 68 passed, 1 failed, and the one is PG13.
  - HEAD with `|| next === ''` removed from `main.js:213`: 68 passed, 1 failed, and the one is PG14.
  The first run also shows PG13 and PG14 passing on the code as it is on `origin/staging`, so they pin behaviour that was already there.
- [x] `bash scripts/harness-lint.sh` at the worktree root: `harness-lint: clean (0 violations)`, exit 0, before this file was written and again after.
- [x] `git diff --stat origin/staging...HEAD -- src bin` prints nothing: no server, operation or internal-command change (ADR 0129 Decision 9).
- _Lint, typecheck, build: not configured._

## Claims adherence

| # | Claim the diff makes | Where | Checked against | Holds? |
|---|---|---|---|---|
| 1 | The bound's message says "read 1 page" when one page was read, and "read <n> pages" otherwise | `clients/cli/src/main.js:215` | The line; PG12's run at HEAD, and its failure with the old line | Yes |
| 2 | (commit `7396cbcea`) "the page line beside it already does": the page line counts in the singular | `main.js:194` | `before()` gives "1 page was read before it and is not printed" | Yes |
| 3 | PG12: `--max-pages 1` with a second page waiting exits 3, nothing on stdout, stderr says "1 page" and not "1 pages", one request (ADR 0129 Decision 7) | `test/external-cli.test.js:1033` | Decision 7 (exit 3, nothing on stdout, the count and `--max-pages` on stderr); the test's three assertions; the passing and failing runs above | Yes |
| 4 | PG13: an instance lost after page 2 is sent exits 3 with nothing on stdout; stderr says it couldn't reach the instance, then names page 2 and the 1 page read before it (ADR 0129 Decision 5) | `test/external-cli.test.js:1041` | Decision 5 ("the CLI's message for that, then the page line"); `send` in `clients/cli/src/instance.js:80` throws a `Failed` that starts "Couldn't reach"; `main.js:203` appends the page line to it. The test holds each part and the two requests, null then `c1`. It does not hold the order (non-blocking 1) | Yes, with non-blocking 1 |
| 5 | PG14: a page whose cursor is the empty string is the last: exit 0, `pages: 1`, the page's data with its empty cursor kept, no second request (ADR 0129 Decision 3) | `test/external-cli.test.js:1049` | Decision 3 ("while … `data.cursor` is a non-empty string") and Decision 4 (each page's `data` whole, its own `cursor` included); `main.js:213`; the passing and failing runs | Yes |
| 6 | Plan `empty`: one page whose cursor is the empty string | `test/external-cli.test.js:182`, `:207` to `:210` | `last` is 1 for `empty`, so the cursor would be null, and `:210` sets it to `''` | Yes |
| 7 | Plan `lose2`: page 2 ends the instance's process before it answers, so run it only on an instance of its own | `test/external-cli.test.js:182`, `:206` | `process.exit(0)` runs inside the stand-in's server process before an answer is written. The stand-in appends each request to its record file with `appendFileSync` before the operation runs (`test/helpers/externalCliServer.js:75`), so PG13 can read page 2's request after the exit | Yes |
| 8 | `LOST` serves the same catalog as `PAGES` and is lost partway through the loop; PG13 runs against it | `test/external-cli.test.js:23`, `:310`, `:323` | Both start with `catalog(PAGED)`; only PG13 calls `agent(LOST, …)` and only PG13 sends `lose2` | Yes |
| 9 | The PG range in the suite's header runs to PG14 | `test/external-cli.test.js:21` | Fourteen `test('PG…` blocks, PG1 at `:900` to PG14 at `:1049` | Yes |
| 10 | A1 and A2 cover `LOST`'s requests too | `test/external-cli.test.js:1462`, `:1472` | Both add `LOST` to the instances they read; both pass, so the requests PG13 sent stay within the sign-in and `/api/tapestry/`, and none carries a secret | Yes |
| 11 | (commit `2a985937e`) "Both hold today's behaviour; each fails when the line it guards is removed" | the commit message | The three runs above: PG13 and PG14 pass on `origin/staging`'s `main.js`, and each fails alone when its line is removed | Yes |

## ADR adherence

- [x] The one code line stays inside ADR 0129 Decision 7. No decision changes; Decisions 3 and 5 are now held by tests where round 2 of the story 129 review found none.
- [x] No new dependency, flag, table entry or help line.

## Concept-graph integrity

- [x] No concept, schema or firmware file changes; no reinstall.

## Things tests can't catch

- [x] No secrets, debug output or commented-out code.
- [x] `LOST` is a process of its own, killed with the other stand-ins at the end of the run; one that has already exited is passed over there (`try … catch` around `kill`).
- [x] No change to what a run without `--all-pages` sends or prints.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

None.

### Non-blocking

1. **`test/external-cli.test.js:1041`: PG13's name says stderr names the lost instance "then" page 2, and the test does not check the order.** It holds that each part is present. The order is fixed in `main.js:203`, which appends the page line after the message, so the claim is true today; a change that put the page line first would still pass. Optional: assert that "Couldn't reach" comes before "page 2 of graph pages" in stderr.
2. **The story 129 test plan still names no test for the empty cursor.** Its edge-case row on an empty-string cursor (`engineering-team/stories/graph-operations-first-slice/129-cli-follows-cursor.test-plan.md:33`) names PG2 for null and no test for the empty string, and the plan's table has no row for PG12 to PG14. Optional: name PG14 in that row and add the three tests to the table.
3. **Plan `lose2` ends whichever stand-in receives it.** The comment at `test/external-cli.test.js:182` says to run it only on an instance of its own, and today only PG13 does. A later test that sent it to `PAGES` would end that instance for every PG test after it, and the failures would surface far from the cause. Optional: have the stand-in operation exit on `lose2` only when the instance is `LOST`, for example from an environment variable that only `LOST` is started with.

### Harness friction

None.

## Verdict
**PASS**
