# Review: Story 129, the external CLI follows `cursor` with `--all-pages`

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on the story's branch (merge base `00a0cd8cb`, HEAD `d945f9e67`): the spec (`f81ba459f`), the failing tests (`8cf20bade`), the code (`b5579cd19`) and the README (`d945f9e67`). Eleven files: the story, its test plan, ADR 0129, a task note under `docs/loom/`, `clients/cli/README.md`, four files under `clients/cli/src/` and two test suites.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run. A live instance runs beside the checkout on this machine, so the full gate isn't run here; the pull request's CI runs it. No `npm run gate:status` line exists for this review.
- [x] **Run 1, the scoped gate at HEAD,** through a wrapper (stubbed `curl` and `docker` first on PATH, a conf path that names no file, `TAPESTRY_CONTAINER` unset), two at a time, over eight suites: **`SUITES 8  FAILED 0`**. external-cli 66 passed, 0 failed, 0 skipped (PG1 to PG11, K10, K13 and SK1 to SK5 among them); all-pages-agent-through-cli 1/0/0 (XA1); list-misfits-agent-through-cli 1/0/0; help-matches-answers 24/0/0; named-profiles-agent-through-cli 20/0/0; input-from-a-file-agent-through-cli 32/0/0; local-trust-agent-through-cli 4/0/0. `test/harness-lint.test.js` exits 0 under the wrapper with an empty log (see Harness friction); run through its `run()` under the same guards: 85 passed, 0 failed.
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

1. As in earlier reviews: the wrapper runs each suite as `node <file>`, and `test/harness-lint.test.js` exports only `run()` with no `require.main` block, so under the wrapper it runs no test and exits 0 with an empty log. It was run through `run()` here. The gate's registry runs it through `run()`, so the gate is unaffected.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [ ] Completion detection: left to the caller, recorded outside this file.

---

# Round 2

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff and none of round 1.
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on the story's branch (merge base `00a0cd8cb`, unchanged; HEAD `e53f59f63`). Since round 1's HEAD, `d945f9e67`, two commits: `94461d4d9` adds round 1's review and sets the story's Status, and `e53f59f63` changes `clients/cli/README.md:134` and the message at `clients/cli/src/main.js:231`. Twelve files in all, the eleven of round 1 and this review.

This round reads the whole diff again, not only the two lines `e53f59f63` changed. Where that commit took up the wording round 1 offered, the wording was checked against the test as a claim of its own.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run, for the reason round 1 gives. No `npm run gate:status` line exists for this round.
- [x] **The scoped gate at HEAD,** through a wrapper (stubbed `curl` and `docker`, a conf path that names no file, `TAPESTRY_CONTAINER` unset), two at a time, the same eight suites: **`SUITES 8  FAILED 0`**. external-cli 66 passed, 0 failed, 0 skipped; all-pages-agent-through-cli 1/0/0; list-misfits-agent-through-cli 1/0/0; help-matches-answers 24/0/0; named-profiles-agent-through-cli 20/0/0; input-from-a-file-agent-through-cli 32/0/0; local-trust-agent-through-cli 4/0/0. `test/harness-lint.test.js` again exits 0 with an empty log under the wrapper; its `run()`, called under the same stubs: 85 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, exit 0, before this round was written.
- [x] `git diff --stat origin/staging...HEAD -- src bin` prints nothing (AC10). `parseFlags` and `resolveValues` appear in the diff only as hunk context.
- _Lint, typecheck, build: not configured._

## Spec, ADR and the rest

Round 1's tables hold at HEAD. `e53f59f63` changes no behaviour any criterion names: the refusal at `main.js:231` still comes before `context`, still exits 2 and still names `--all-pages`, which is all PG5 asks of it. Checked again here: the loop and its stop conditions (`main.js:188` to `:220`), `parseGlobal`'s usage errors (`flags.js:360` to `:393`), the refusals for the CLI's own commands (`main.js:269` to `:272`, against `RESERVED`, which holds `whoami`, `login`, `logout`, `use`, `key` and `help`), `ops.pages` (`operations.js:105`), and ADR Context 1's count: sixteen catalog declarations take an input named `cursor` (a seventeenth file, `graph adopt`, names cursors only in a refusal and a comment). No secrets, debug output or commented-out code; no new dependency; no concept, schema or firmware file.

## Round 1's findings

- Non-blocking 1 (the README's SK sentence): taken up nearly word for word. Checked below as a new claim; one loose point remains and one more is found.
- Non-blocking 2 (that sentence is outside the ADR's implementation notes): stands as noted. Not blocking.
- Non-blocking 3 (no test for an instance that can't be reached mid-loop, or for an empty-string cursor): not taken up. Stands; not blocking.
- Non-blocking 4 (`tapestry --all-pages <unknown word>` called the word a group's listing): fixed. The message now reads `tapestry <word>, with no operation after it, does not page, so --all-pages has nothing to follow.` Run with an empty home for `graph`, `graph help`, `graph --help` and `frobnicate`: each exits 2 with that line, nothing on stdout, and no home made. The line is true of each. No test pins its wording, and none needs to.

## The README's sentence on SK3

`clients/cli/README.md:134` now says: the skill shows no `tapestry <group> <operation>` command line but `tapestry lifecycle status`; SK3 in `test/external-cli.test.js` holds it to that, and keeps the skill and the CLI's own tables in `src/commands.js` in step: each command, `GLOBAL_FLAGS` entry, `ENV` variable and exit code there is in the skill, and the skill shows none the tables lack. Read against SK3:

| Clause | What SK3 holds | Matches? |
|---|---|---|
| No `tapestry <group> <operation>` command line but `lifecycle status` | Each shown `tapestry …` line, after its global flags, must start with a CLI command, a `<placeholder>`, a known flag or `lifecycle status` (`test/external-cli.test.js:1304`); a second check over a fixed list of groups says the same (`:1336`). A line that starts with a placeholder passes, and the skill shows four: `tapestry <group> <operation> --help`, `--name value` and `--name-file <path>` (`clients/cli/skill/SKILL.md:80` to `:82`), and `--ruling <key>` (`:98`) | In substance. Word for word, the backticked pattern is the placeholder form those four lines take, so the clause says the skill shows none of the lines it does show (non-blocking 1) |
| SK3 holds it | SK3 alone holds each clause; SK1, SK2 and SK4 hold none of them | Yes. Round 1's point on "SK1 to SK4" is fixed |
| Each command in the tables is in the skill | `:1291`, each `COMMANDS` entry as `tapestry <words>` | Yes |
| Each `GLOBAL_FLAGS` entry is in the skill | `:1292` | Yes |
| Each `ENV` variable is in the skill | `:1293`. `INSTANCE_SETTINGS` is not required, and the sentence no longer says it is | Yes. Round 1's point on "each variable" is fixed |
| Each exit code there is in the skill | `:1333`, each of 0 to 3 on a line with its word; `EXIT_CODES` is held equal to those four | Yes |
| The skill shows none the tables lack | Commands in shown lines (`:1304`, and the command match below it); every `TAPESTRY_*` the skill names, against `ENV` and `INSTANCE_SETTINGS`, both in `src/commands.js` (`:1297`); every exit code given (`:1325`). Flags in shown lines are checked against `known` (`:1298`), which adds `--help`, `-h` and `--version` by hand to the tables' flags; the skill shows `tapestry --version` (`SKILL.md:26`), which no table holds | Over-states by those three flags (non-blocking 1) |

The sentence matches SK3 on five of its seven clauses, and on the other two it is right in substance. Neither loose point would send an agent wrong: `--version` and `--help` are the CLI's own and the help names them.

## Findings

### Blocking

None.

### Non-blocking

1. **`clients/cli/README.md:134`: two loose points in the SK3 sentence.** The backticked `tapestry <group> <operation>` names the placeholder lines the skill does show, and "the skill shows none the tables lack" leaves out the three flags SK3 admits by hand. Optional wording: "The skill shows no command line that names a group and an operation but `tapestry lifecycle status`. SK3 in `test/external-cli.test.js` holds it to that, and keeps the skill and the CLI's own tables in `src/commands.js` in step: each command, `GLOBAL_FLAGS` entry, `ENV` variable and exit code there is in the skill, and the skill shows none the tables lack but `--help`, `-h` and `--version`." A later round checks that wording against SK3 as a claim of its own.
2. Round 1's non-blocking 2, unchanged: the sentence is outside the ADR's implementation notes.
3. Round 1's non-blocking 3, unchanged: Decision 5's unreachable instance mid-loop (`main.js:203`) and an empty-string cursor (the `next === ''` arm of `:213`) have no test.

### Harness friction

1. Still open from round 1: under the wrapper, which runs each suite as `node <file>`, `test/harness-lint.test.js` runs no test and exits 0 with an empty log, since it exports `run()` and has no `require.main` block. It was run through `run()` here. The gate's registry calls `run()`, so the gate is unaffected.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` is `Done`, set in round 1's commit and left as it is.
- [ ] Completion detection: left to the caller, recorded outside this file.

---

# Round 3

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff and none of rounds 1 and 2.
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on the story's branch (merge base `0e685ff3d`, the tip of origin/staging, which the branch merged in `0251cfc8c`; HEAD `b39cb64c7`). Since round 2's HEAD, `e53f59f63`: `1cf00fc43` adds round 2; `588c5b820` changes the README's `--all-pages` example; `0251cfc8c` merges origin/staging; `37be0e7a4` extends SK3; `e6b193fda` adds the flags to the skill; `9b74aacbd` brings the story, ADR, test plan and task note in line with that, and rewords how rounds 1 and 2 name the wrapper (their findings and verdicts are as they were); `b39cb64c7` adds a row to the table HM19 and HM20 read. Fourteen files in all: round 2's twelve, `clients/cli/skill/SKILL.md` and `test/operations/help-matches-answers.test.js`.

This round reads the whole diff at HEAD again. The CLI's code is unchanged since round 2 (`git diff e53f59f63 HEAD -- clients/cli/src` prints nothing), so the new work is in the skill, the two tests, the README and the spec documents, and each of their claims was checked against the code and the tests.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run, for the reason round 1 gives. No `npm run gate:status` line exists for this round.
- [x] **The scoped gate at HEAD,** through a wrapper that stubs `docker` and `curl` (a conf path that names no file, `TAPESTRY_CONTAINER` unset), two at a time, over 38 suites: the nine of this story and its neighbours (external-cli, all-pages-agent-through-cli, list-misfits-whole-graph, list-misfits-agent-through-cli, help-matches-answers, named-profiles-agent-through-cli, input-from-a-file-agent-through-cli, local-trust-agent-through-cli, harness-lint), and the 29 others that `git grep -l SKILL.md -- test` lists, all but `test/safe-to-merge-check.test.js`. **`SUITES 38  FAILED 0`**. external-cli 66 passed, 0 failed, 0 skipped; all-pages-agent-through-cli 1/0/0 (XA1); help-matches-answers 24/0/0 (HM19, HM20 among them); list-misfits-whole-graph 33/0/0; list-misfits-agent-through-cli 1/0/0; named-profiles-agent-through-cli 20/0/0; input-from-a-file-agent-through-cli 32/0/0; local-trust-agent-through-cli 4/0/0. No suite failed a test. Two skip what needs a live stack: container-apt-refresh skips L1 to L4 (a Docker build), operational-direction skips 10 (H1 and the others that call a running instance). `test/harness-lint.test.js` again exits 0 with an empty log under the wrapper; its `run()`, called under the same stubs: 85 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, exit 0, before this round was written.
- [x] `git diff --stat origin/staging...HEAD -- src bin` prints nothing (AC10).
- [x] **The README's example, run.** `tapestry --all-pages rules check --limit 200`, from `clients/cli/README.md:51`, run with an admin's key against `test/helpers/externalCliServer.js` serving the real catalog over the misfits graph (stack-free, as XA1 runs): exit 1, stdout `{ "success": false, "error": "'scope' is required by rules check.", "code": "missing-input", "input": "scope" }`, stderr `--all-pages: that was page 1 of rules check; no page was read before it.` The same line with `--scope graph` exits 0 with `pages: 1`. Blocking 1.
- _Lint, typecheck, build: not configured._

## Spec and ADR

Rounds 1 and 2 hold for AC1 to AC8 and AC10: the code they read is the code at HEAD, and PG1 to PG10 and XA1 pass. AC9 is wider now, and is checked here:

- The help, the set-up page and a paged operation's `--help` name both flags (PG11, unchanged).
- The README names both (PG11 reads it).
- The skill names `--all-pages` and `--max-pages <n>` in "Answers, refusals and exit codes" (`clients/cli/skill/SKILL.md:133`) and in the Check line on `graph list-misfits` (`:257`), and names `--all-pages` in step 3 of "A node in more than one concept" (`:223`).
- SK3 holds the skill to `PAGING`: `test/external-cli.test.js:1295` to `:1298` require `--all-pages` and `--max-pages <n>`; `:1304` admits both as known flags; `:1309` to `:1313` step over `--all-pages` with no value and `--max-pages` with one before the command; `:1350` makes the check for a filled-in command line step over `--all-pages` too. Run by hand, the old pattern finds no operation in `tapestry --all-pages graph list-misfits`, and the new one finds `graph list-misfits`, so SK3 would now catch such a line.
- HM19 and HM20: the span `--all-pages` in "A node in more than one concept" has its row (`test/operations/help-matches-answers.test.js:667`), and the kind `flag` (`:741`) holds it to `PAGING.all` or `PAGING.max`. A misspelt span fails HM19, and a row that names a flag outside the table fails HM20.

ADR 0129 at HEAD: Decision 8, the Consequences line on the skill, and the implementation note for `SKILL.md` match what the skill and SK3 do; the out-of-scope line on the skill is gone, as it should be. The story's AC9 and its Out of scope match the ADR. The test plan's two new rows name SK3, HM19 and HM20, as the tests do. The branch's task note says the skill names the flags in "Answers, refusals and exit codes" and its Check lines, which holds; it doesn't mention step 3, which is no error.

The merge brought origin/staging's change to step 2 of "A node in more than one concept" (another story's, held by HM17). The three-dot diff doesn't show it, so the branch adds nothing to that step.

No secrets, debug output or commented-out code; no new dependency; no concept, schema or firmware file.

## The diff's claims about `--all-pages`, against the code and tests

| Where | Claim | Checked against | Matches? |
|---|---|---|---|
| `clients/cli/README.md:36` | `tapestry --all-pages <group> <operation> …` for an operation that takes a cursor, every page in one answer | `main.js:243`, `:261`; PG1, PG4 | Yes |
| `README.md:44` | stdout holds the instance's answer, or with `--all-pages` one document that holds each page's `data` | `main.js:219` | Yes |
| `README.md:48` | one call a page, in order; `{ success, pages, data }`, each page's `data` as given; no merge; for `rules check` the last element holds the totals | `main.js:188` to `:220`; PG1; `src/operations/catalog/rules/check.js:48` (counts so far, totals on the last page) | Yes |
| `README.md:51` | `tapestry --all-pages rules check --limit 200` as the example | `rules check` requires `scope` (`src/operations/catalog/rules/_rules.js:47` to `:49`); run, it is refused `missing-input` on page 1 | **No** (blocking 1) |
| `README.md:54` | `--max-pages <n>` stops after `<n>` pages, 1000 by default; a cursor still to follow fails, exit 3, nothing on stdout | `main.js:215`; `commands.js` `PAGING.maxDefault`; PG8, PG11 | Yes |
| `README.md:55` | a refused or failing page is printed as a single call prints it, with its exit code; stderr names the page and the count before it; earlier pages not printed | `main.js:206` to `:210`; PG6 | Yes |
| `README.md:56` | a repeated cursor fails, exit 3, nothing on stdout | `main.js:214`; PG7 | Yes |
| `README.md:57` | with an operation that takes no `cursor`, or one of the CLI's own commands, a usage error, exit 2; a `--cursor` given is where the loop starts | `main.js:243`, `:269`; PG3, PG4, PG5 | Yes |
| `SKILL.md:133` | an operation that takes `cursor` answers a page a call, `data.cursor` for the next, null on the last | `src/operations/reads.js` `CURSOR_INPUT`; ADR Context 1 | Yes |
| `SKILL.md:133` | `tapestry --all-pages <group> <operation> …` follows it to the last page and answers `{ success, pages, data }`, each page's `data` in order, so the last element holds any totals | `main.js:188` to `:220`; PG1; XA1 | Yes |
| `SKILL.md:133` | `--max-pages <n>` bounds the pages, 1000 by default | `main.js:215`; PG8 | The default, yes. "Bounds" leaves open whether the CLI stops and answers `<n>` pages or fails; it fails, with nothing on stdout (non-blocking 1) |
| `SKILL.md:133` | the exit codes above hold for the page that stops it | `main.js:206` to `:210`, `:214`, `:215` | For a refused or failing page, yes. A bound or a repeated cursor stops the call with no page at fault: exit 3 and nothing on stdout, and the table's exit-3 advice ("A read may be tried once more") won't get past the bound. The pages read before a stopping page aren't printed, which the sentence doesn't say (non-blocking 1) |
| `SKILL.md:223` | follow `cursor` to the last page, or put `--all-pages` before it; done when `misfits` is 0 | `graph list-misfits` counts `misfits` up to the end of each page, totals on the last (`src/operations/catalog/graph/list-misfits.js:92`); with `--all-pages` that is the last element, as `:133` says | Yes |
| `SKILL.md:257` | follow `cursor` to the last page, or run it once with `--all-pages`; the counts run on and the last page holds the totals | the same; XA1 | Yes |

## The README's sentence on SK3

`clients/cli/README.md:134` is as round 2 read it. SK3 has changed under it, so it was read against SK3 at HEAD:

| Clause | What SK3 holds at HEAD | Matches? |
|---|---|---|
| No `tapestry <group> <operation>` command line but `tapestry lifecycle status` | `test/external-cli.test.js:1314` to `:1316`, and `:1350` to `:1352`, now stepping over `--all-pages` as well as flags with a value. The skill shows five lines that begin with the placeholders: `SKILL.md:80` to `:82`, `:98`, and now `:133`, `tapestry --all-pages <group> <operation> …` | In substance. Round 2's point stands: word for word, the backticked pattern is the form those five lines take |
| SK3 holds it | SK3 alone | Yes |
| Each command in the tables is in the skill | `:1291` | Yes |
| Each `GLOBAL_FLAGS` entry is in the skill | `:1292` | Yes |
| Each `ENV` variable is in the skill | `:1299` | Yes |
| Each exit code there is in the skill | `:1344` to `:1346`, with `EXIT_CODES` held to the four at `:1342` | Yes |
| (not in the sentence) The paging flags | `:1297` and `:1298` require `--all-pages` and `--max-pages <n>` from `PAGING`, a table in `src/commands.js` | The sentence's list leaves out the table SK3 now holds the skill to (non-blocking 2) |
| The skill shows none the tables lack | `:1303` (variables, against `ENV` and `INSTANCE_SETTINGS`); `:1304`, whose known flags are the tables' (`PAGING`'s two now among them) plus `--help`, `-h` and `--version` added by hand | Round 2's point stands for those three |

## Round 2's findings

- Non-blocking 1 (two loose points in the SK3 sentence): not taken up. Both stand, and the sentence now also leaves out `PAGING` (non-blocking 2 below).
- Non-blocking 2 (that sentence is outside the ADR's implementation notes): stands as noted. Not blocking.
- Non-blocking 3 (no test for an instance that can't be reached mid-loop, or for an empty-string cursor): not taken up. Stands; not blocking.

## Findings

### Blocking

1. **`clients/cli/README.md:51`: the README's one example of `--all-pages` is refused.** `588c5b820` changed it from `graph list-misfits` to `rules check` and left out `rules check`'s required input `scope`. Run as written, page 1 is refused `missing-input`, exit 1 (see Quality gates). A reader who copies the example gets a refusal, and the skill's own Check line (`SKILL.md:258`) says to set `scope`. Asked change: `tapestry --all-pages rules check --scope graph --limit 200`, which exits 0 against the real catalog. Nothing in `clients/cli` then names `graph list-misfits` outside the skill, as `588c5b820` meant.

### Non-blocking

1. **`clients/cli/skill/SKILL.md:133`: the last clause leaves out how a bound or a repeated cursor ends the call.** "`--max-pages <n>` bounds the pages" can be read as "answers the first `<n>` pages", and "the exit codes above hold for the page that stops it" covers a refused or failing page but not a call stopped by the bound or a repeated cursor, which fails with exit 3 and nothing on stdout. Stderr then says to raise `--max-pages`, and the table says to read stderr on exit 3, so an agent can recover. Optional wording: "…; with `--max-pages <n>` (1000 by default), a call that would need more pages fails, exit 3, with nothing on stdout, and so does a cursor the instance repeats. A page that is refused or fails is printed as a single call prints it, with its exit code, and the pages before it are not." A later round checks that wording against `main.js` as a claim of its own.
2. **`clients/cli/README.md:134`: the SK3 sentence.** Round 2's two loose points stand (the backticked pattern, and the three flags SK3 admits by hand), and its list of what SK3 requires now leaves out `PAGING`'s flags. Optional wording: "The skill shows no command line that names a group and an operation but `tapestry lifecycle status`. SK3 in `test/external-cli.test.js` holds it to that, and keeps the skill and the CLI's own tables in `src/commands.js` in step: each command, `GLOBAL_FLAGS` entry, `PAGING` flag, `ENV` variable and exit code there is in the skill, and the skill shows none the tables lack but `--help`, `-h` and `--version`." A later round checks it against SK3.
3. Round 1's non-blocking 2, unchanged: the SK3 sentence is outside the ADR's implementation notes.
4. Round 1's non-blocking 3, unchanged: Decision 5's unreachable instance mid-loop (`main.js:203`) and an empty-string cursor (the `next === ''` arm of `:213`) have no test.

### Harness friction

1. Still open from round 1: under the wrapper, which runs each suite as `node <file>`, `test/harness-lint.test.js` runs no test and exits 0 with an empty log, since it exports `run()` and has no `require.main` block. It was run through `run()` here. The gate's registry calls `run()`, so the gate is unaffected.

## Verdict
**CHANGES_REQUESTED**

## The story's Status
- [x] Set back from `Done`, which round 1 set, to `In Progress`, its value before round 1, since this round's verdict is CHANGES_REQUESTED. The next PASS sets it to `Done` again.

---

# Round 4

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff and none of rounds 1 to 3.
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on the story's branch (merge base `0e685ff3d`, the tip of origin/staging; HEAD `875d47a91`). Since round 3's HEAD, `b39cb64c7`: `f45d69082` adds round 3 and sets the story's Status back to `In Progress`, and `875d47a91` changes `clients/cli/README.md:51` and `:134` and `clients/cli/skill/SKILL.md:133`. Fourteen files in all, the same fourteen as round 3.

This round reads the whole diff at HEAD again. `git diff e53f59f63 HEAD -- clients/cli/src` and `git diff b39cb64c7 HEAD -- test` print nothing, so the code is the code rounds 2 and 3 read, and the tests are round 3's. The three changed sentences took up round 3's blocking 1 and its non-blocking 1 and 2. Round 3 offered wording for each, so each was checked here against the code, the tests and a run, as a claim of its own.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run, for the reason round 1 gives. No `npm run gate:status` line exists for this round.
- [x] **The scoped gate at HEAD,** through a wrapper that stubs `docker` and `curl` (a conf path that names no file, `TAPESTRY_CONTAINER` unset), two at a time, over the 38 suites round 3 ran: the nine of this story and its neighbours, and the 29 others that `git grep -l SKILL.md -- test` lists, all but `test/safe-to-merge-check.test.js`. **`SUITES 38  FAILED 0`**. external-cli 66 passed, 0 failed, 0 skipped; all-pages-agent-through-cli 1/0/0 (XA1); help-matches-answers 24/0/0; list-misfits-whole-graph 33/0/0; list-misfits-agent-through-cli 1/0/0; named-profiles-agent-through-cli 20/0/0; input-from-a-file-agent-through-cli 32/0/0; local-trust-agent-through-cli 4/0/0. No suite failed a test. container-apt-refresh skips L1 to L4 (a Docker build) and operational-direction skips 10 (the tests that call a running instance), as in round 3. `test/harness-lint.test.js` exits 0 with an empty log under the wrapper; its `run()`, called under the same stubs: 85 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, exit 0, before this round was written.
- [x] `git diff --stat origin/staging...HEAD -- src bin` prints nothing (AC10).
- [x] **The README's example, run as written.** `tapestry --all-pages rules check --scope graph --limit 200`, from `clients/cli/README.md:51`, with an admin's key against `test/helpers/externalCliServer.js` serving the real catalog over the misfits graph (stack-free, as XA1 runs): exit 0, `success: true`, `pages: 1`, nothing on stderr. The same line at `--limit 1` answers `pages: 4`, and `judged` and `found` on the four elements are 49 and 1, 92 and 2, 94 and 3, 174 and 4: the counts run on, and the last element's equal the one-page answer's. Round 3's blocking 1 is fixed.
- [x] **The other endings, run against the same server.** `--all-pages --max-pages 1 graph list-misfits --limit 1`: exit 3, nothing on stdout, stderr `--all-pages read 1 pages of graph list-misfits, and the last still has a cursor. Raise --max-pages (now 1) to read further.` `--all-pages lifecycle status`: exit 2, nothing on stdout. `--all-pages graph list-misfits --limit 1` run in-process, with `fetch` replaced so the second request to the operation's route is refused with `ECONNREFUSED`: exit 3, nothing on stdout, stderr `Couldn't reach <origin>: ECONNREFUSED.` and then `--all-pages: that was page 2 of graph list-misfits; 1 page was read before it and is not printed.`
- _Lint, typecheck, build: not configured._

## Spec and ADR

Rounds 1 to 3 hold for AC1 to AC10, since neither the code nor the tests have changed since round 3. AC9 asks the README and the skill to name both flags; both still do (`README.md:36`, `:54`; `SKILL.md:133`), and PG11 and SK3 hold them to it. ADR 0129's Decisions 4 to 7 say what each ending prints; the README matches all four, and the skill matches all but one case of Decision 5 (non-blocking 1). The story, the ADR, the test plan and the branch's task note are as round 3 read them, and nothing in `875d47a91` contradicts them.

No secrets, debug output or commented-out code; no new dependency; no concept, schema or firmware file.

## The diff's claims about `--all-pages`, against the code, the tests and the runs

| Where | Claim | Checked against | Matches? |
|---|---|---|---|
| `README.md:36` | `tapestry --all-pages <group> <operation> …` for an operation that takes a cursor, every page in one answer | `main.js:243`, `:261`; PG1, PG4 | Yes |
| `README.md:44` | stdout holds the instance's answer, or with `--all-pages` one document that holds each page's `data` | `main.js:219` | Yes |
| `README.md:48` | one call a page, in order; `{ success, pages, data }`, each page's `data` as given; no merge; for `rules check` the last element holds the totals | `main.js:188` to `:220`; PG1; the `--limit 1` run above | Yes |
| `README.md:51` | `tapestry --all-pages rules check --scope graph --limit 200` | the run above: exit 0, `pages: 1` | Yes |
| `README.md:54` | `--max-pages <n>` stops after `<n>` pages, 1000 by default; a cursor still to follow fails, exit 3, nothing on stdout | `main.js:215`; `PAGING.maxDefault`; PG8; the `--max-pages 1` run | Yes |
| `README.md:55` | a refused or failing page is printed as a single call prints it, with its exit code; stderr names the page and the count before it; earlier pages not printed | `main.js:200` to `:210`; PG6; the in-process run, where a single call would also print nothing on stdout | Yes |
| `README.md:56` | a repeated cursor fails, exit 3, nothing on stdout | `main.js:214`; PG7 | Yes |
| `README.md:57` | with an operation that takes no `cursor`, or one of the CLI's own commands, a usage error, exit 2; a `--cursor` given is where the loop starts | `main.js:243`, `:269`; PG3 to PG5; the `lifecycle status` run | Yes |
| `SKILL.md:133` | an operation that takes `cursor` answers a page a call, `data.cursor` for the next, null on the last | `src/operations/reads.js` `CURSOR_INPUT`; ADR Context 1 | Yes |
| `SKILL.md:133` | `tapestry --all-pages <group> <operation> …` follows it to the last page and answers `{ success, pages, data }`, each page's `data` in order, so the last element holds any totals | `main.js:188` to `:220`; PG1; XA1; the `--limit 1` run | Yes |
| `SKILL.md:133` | a page that is refused or fails ends the call with that page's answer and its exit code, and the pages before it are not printed | `main.js:206` to `:210` and PG6 for a page the instance answers. When the page's request gets no answer (`main.js:200` to `:204`: the instance can't be reached, times out, or answers something that isn't its JSON), stdout is empty and stderr holds the CLI's message and the page line, as ADR Decision 5 says | For an answered page, yes. For a page with no answer there is none to end with (non-blocking 1) |
| `SKILL.md:133` | a cursor the instance repeats, or more pages than `--max-pages <n>` allows (1000 by default), fails the call, exit 3, nothing on stdout: read stderr | `main.js:214`, `:215`; PG7, PG8 (`--max-pages 3` over three pages answers, so exactly `<n>` pages is allowed); the `--max-pages 1` run, whose stderr says what to raise | Yes. Round 3's non-blocking 1 is fixed |
| `SKILL.md:223`, `:257` | follow `cursor` to the last page, or use `--all-pages`; the last page holds the totals | unchanged since round 3, which checked them | Yes |

## The README's sentence on SK3

`clients/cli/README.md:134` now reads as round 3 offered it. Read against SK3 at HEAD (`test/external-cli.test.js:1287` to `:1356`):

| Clause | What SK3 holds | Matches? |
|---|---|---|
| The skill shows no command line that names a group and an operation but `tapestry lifecycle status` | `:1314` to `:1316`: after the flags before the command, a shown `tapestry …` line starts with a CLI command, a `<placeholder>`, a known flag or `lifecycle status`; `:1350` to `:1352`: a line whose words after its flags are one of seven groups and an operation names none but `lifecycle status`. The five lines that start `tapestry <group> <operation>` (`SKILL.md:80` to `:82`, `:98`, `:133`) name no group, so the sentence now says what the skill does | Yes. Round 2's point on the backticked pattern is fixed. A line that put `--help`, `-h` or `--version` before a group and an operation would pass both checks; the skill shows none (non-blocking 2) |
| SK3 holds it | SK3 alone | Yes |
| Each command in the tables is in the skill | `:1291` | Yes |
| Each `GLOBAL_FLAGS` entry | `:1292` | Yes |
| Each `PAGING` flag | `:1297` requires `--all-pages`, `:1298` `--max-pages <n>` | Yes. Round 3's point on `PAGING` is fixed |
| Each `ENV` variable | `:1299` | Yes |
| Each exit code there | `:1344` to `:1345`, with `EXIT_CODES` held to the four at `:1342` | Yes |
| The skill shows none the tables lack but `--help`, `-h` and `--version` | variables: `:1303`, against `ENV` and `INSTANCE_SETTINGS`, both tables in `src/commands.js`. Flags: `:1304` builds the known set from `GLOBAL_FLAGS`, `PAGING`'s two and the commands' own flags, plus those three by hand, and `:1317` to `:1320` hold to it every flag in a line that starts with a CLI command or a flag. Exit codes: `:1336` to `:1340` | Yes, for the CLI's own commands, flags, variables and exit codes. The inputs the skill shows after `tapestry <group> <operation>` (`--name`, `--ruling <key>`) are an operation's, which no table holds and SK3 does not check (non-blocking 2) |

## Round 3's findings

- Blocking 1 (the README's example is refused): fixed, as round 3 asked. Run as written, it answers.
- Non-blocking 1 (how a bound or a repeated cursor ends the call): taken up in the Implementer's own words. The bound and the repeated cursor are now right; the clause on a refused or failing page leaves out a page that gets no answer (non-blocking 1 below).
- Non-blocking 2 (the SK3 sentence): taken up word for word, and checked above as a claim of its own. It holds; non-blocking 2 below notes two narrow points and asks no change.
- Non-blocking 3 (the SK3 sentence is outside the ADR's implementation notes): stands as noted. Not blocking.
- Non-blocking 4 (no test for an instance that can't be reached mid-loop, or for an empty-string cursor): not taken up. The first was run by hand this round and behaves as ADR Decision 5 says; neither has a test.

## Findings

### Blocking

None.

### Non-blocking

1. **`clients/cli/skill/SKILL.md:133`: "ends the call with that page's answer" leaves out a page that gets no answer.** When a page's request can't reach the instance, times out, or gets something that isn't the instance's JSON, nothing is printed on stdout; stderr holds the CLI's message and then the page line, and the exit code is 3 (the in-process run above; ADR Decision 5's last case). The exit-3 row of the skill's table says to read stderr, so an agent still learns what happened, but one that parses stdout on exit 3 finds it empty. Optional wording: "A page that is refused or fails ends the call as a single call of it would end, with its exit code, and the pages before it are not printed." `README.md:55` already says it that way. A later round checks the wording against `main.js:200` to `:210` as a claim of its own.
2. **`clients/cli/README.md:134`: two narrow points, no change asked.** The sentence is about the CLI's own commands, flags, variables and exit codes, and on those it matches SK3. An operation's inputs shown after `tapestry <group> <operation>` (`--name`, `--ruling <key>`) are in no table, and SK3 does not check them, which is right for inputs the instance lists. And a shown line such as `tapestry -h graph list-misfits` would pass both of SK3's checks on group-and-operation lines, since `:1315` admits a known flag as the first word and `:1350` steps only over `--` flags with a value; the skill shows no such line today.
3. **`clients/cli/src/main.js:215`: "read 1 pages" with `--max-pages 1`.** The message counts pages without a singular, as the `--max-pages 1` run shows. The lines at `:192` to `:195` already choose between "1 page" and "pages"; the same choice here would read better. No test pins this wording.
4. Round 1's non-blocking 2, unchanged: the SK3 sentence is outside the ADR's implementation notes.
5. Round 1's non-blocking 3, unchanged: Decision 5's unreachable instance mid-loop (`main.js:203`) and an empty-string cursor (the `next === ''` arm of `:213`) have no test. The first behaves as the ADR says when run by hand.

### Harness friction

1. Still open from round 1: under the wrapper, which runs each suite as `node <file>`, `test/harness-lint.test.js` runs no test and exits 0 with an empty log, since it exports `run()` and has no `require.main` block. It was run through `run()` here. The gate's registry calls `run()`, so the gate is unaffected.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` set to `Done` in place, from the `In Progress` round 3 set.
- [ ] Completion detection: left to the caller, recorded outside this file.
