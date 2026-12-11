# Story 28: Retire the cypher-shell helper

**Status:** Done
**Created:** 2026-12-11
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** ADR 0010, which story 22 wrote for the move from `cypher-shell` to the Bolt driver. The seventh of eight
stories in that move; the epic's breakdown is in `docs/loom/`.

## Background

Story 13 put every JavaScript start of `cypher-shell` behind one helper, `src/lib/cypher-shell.js` (ADR 0007). Stories
22 to 26 moved the helper's callers onto the Bolt driver, and story 27 deleted the scripts nothing ran with their twelve
calls. Nothing requires the helper now: story 27's suite checks it, and a search of `src/`, `lib/`, `bin/` and `test/`
on this branch finds only the helper itself and the test files below. This story deletes the helper and what was there
only for it.

### What names the helper, and what this story does with each

| File | What it holds | This story |
|---|---|---|
| `src/lib/cypher-shell.js` | `runCypherShell`, `runCypherShellSync`, `CypherShellError` | deleted |
| `src/lib/answer-failure.js` | reads a `CypherShellError`'s reason as its own (`reasonFor`) | reads only a `FixedFailure`'s; a comment names the helper |
| `src/lib/process-label.js` | the label `cypher-shell` for a running process | keeps it (below) |
| `test/one-helper-runs-cypher-shell.test.js` | the helper's tests (AC-1 to AC-3, five runs against a real program), the scan (AC-7), the check that no site is left | the helper's tests go; the scan stays with no file allowed to start `cypher-shell` |
| `test/helpers/cypherShellStandIn.js` | a stand-in for `child_process` that answers `cypher-shell` calls | renamed `test/helpers/childProcessStandIn.js`, without what only `cypher-shell` needed (below) |
| `test/answer-failure.test.js` | three tests build a `CypherShellError` | build an error of that name by hand, and expect `unexpected` |
| `test/event-sync-on-the-driver.test.js`, `test/count-routes-on-the-driver.test.js`, `test/instance-status-reads-on-the-driver.test.js` | `require.resolve` of the helper, to check it isn't loaded | the path without `require.resolve`, so the suites load with the file gone |
| `test/customer-graperank-on-the-driver.test.js`, `test/delete-all-relationships-on-the-driver.test.js` | the stand-in as a preload; a `--record-before` mode that ran the code before their story with the stand-in answering `cypher-shell`, and copied texts from story 13's fixture | the renamed stand-in; the record mode and its old-code runs go, the fixtures it wrote stay |
| `engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md` | the helper's design | an amendment: the helper is gone |
| `engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md` | a row on a `CypherShellError`'s reason | an amendment: that row no longer applies |
| `engineering-team/epics/security-auth-exposure.md` | story 13's entry: the helper "now runs" `cypher-shell` | says the helper was retired in story 28 |

### The label stays

`processLabel` gives the watchdog's orphaned-process report and the task queue's system snapshot a label for each
running process, from a closed list that includes `cypher-shell`. The breakdown keeps that label only if a script those
reports cover still runs the program. 24 of the 58 tasks in `src/manage/taskQueue/taskRegistry.json` run a shell script
that starts `cypher-shell` (`reconcileRecent`, `calculateOwnerHops` and `calculateOwnerPageRank` among them), and 55
shell scripts start it in all. So a `cypher-shell` process can still run, and the label stays. The shell scripts are
the follow-up story 13 named; they are not in this epic.

### The stand-in stays, under a new name

Stories 25 and 26 run their scripts in a child with the stand-in as a preload. On the driver code it answers the
scripts' `source … && echo $NAME` reads of the conf, sends paths under `/var/lib/`, `/var/log/` and `/etc/` into a temp
folder, pins `Date.now`, and records every call, which is how those suites check that no `cypher-shell` starts. None of
that is about the helper, so it stays as `test/helpers/childProcessStandIn.js`, read through `CHILD_PROCESS_SCENARIO`.
What only `cypher-shell` needed goes: the `cypher` flag on a rule and on a recorded call, the default answer
`count\n0\n` for a `cypher-shell` call, the refusal when both `NEO4J_ADDRESS` and `NEO4J_URI` are set, and the
`cypher-shell: not found` text of a missing program (a missing program is named by the call's own text instead). The
two suites check for a `cypher-shell` start by the call's text.

### History stays as written

The stories, reviews, ADRs (apart from the two amendments) and audits under `engineering-team/`, the notes under
`ledger/` and the breakdowns under `docs/loom/` record the tree as it stood, and are not changed.
`test/fixtures/one-helper-runs-cypher-shell/before.json` stays with its empty site list, since five fixtures cite it as
their source, and so do the fixtures stories 25 and 26 recorded.

## User-facing description

As the owner of an instance, I want the last JavaScript way to start `cypher-shell` taken out of the code, so that
Tapestry's server and scripts reach Neo4j only through the driver, and a new start of the program fails the tests.

## The change

- **Delete `src/lib/cypher-shell.js`.**
- **`answer-failure.js`**: `reasonFor` reads the reason of an error named `FixedFailure` only. An error named
  `CypherShellError` is read like any other error, so its reason is `unexpected` unless its code says otherwise.
- **Story 13's suite** keeps its scan, its controls and the check that no site is left. The scan's list of files
  allowed to start `cypher-shell` is empty. The helper's own tests, the real-program runs and the set-up they needed go.
- **The stand-in** is renamed and trimmed as above, and the two suites that use it follow.
- **The three suites that resolve the helper's path** build the path instead.
- **The ADR amendments and story 13's entry in the epic**, as the table says.

## Acceptance criteria

- [x] **AC-1 The helper is gone.** Neither `src/lib/cypher-shell.js` nor `test/helpers/cypherShellStandIn.js` is in the
      tree or in `git ls-files`, and no JavaScript under `src/`, `lib/`, `bin/` or `test/` requires either.
- [x] **AC-2 The scan stays, with no exception.** Story 13's scan allows no file to start `cypher-shell`, reads more
      than 100 files under `src/`, `lib/` and `bin/`, and flags a start planted at the helper's old path and in
      `process-label.js`. No JavaScript under `src/`, `lib/` or `bin/` starts `cypher-shell`.
- [x] **AC-3 A failure's reason comes from the error's kind.** `answer-failure.js` does not name `CypherShellError`. An
      error named `CypherShellError` whose reason is on the closed list gets `unexpected`; a `FixedFailure` keeps its
      reason; the failure-answers suites pass.
- [x] **AC-4 The label stays while a script runs the program.** `processLabel(['cypher-shell', …])` is still
      `cypher-shell`, and at least one task in the registry runs a shell script that starts `cypher-shell`.
- [x] **AC-5 The later suites stand without the helper.** `test/helpers/childProcessStandIn.js` names no `cypher-shell`
      behaviour (no `cypher` flag, no default `count` answer, no address refusal), and the suites of stories 13 and 22
      to 27 and `answer-failure` pass, with no `--record-before` mode left in those of stories 25 and 26.
- [x] **AC-6 The records say so.** ADR 0007 and ADR 0008 each have an amendment dated 2026-12-11 that names this story,
      and no living doc names the helper's file or exports as present.
- [x] **AC-7 The test gate is as it was.** Every suite that passed on the base passes after the change. Gate run
      `20261211T214331Z-57592-8790` on 1f4b09070: 11869 passed, 3 failed, 670 skipped, 625 of 625 suites. The three
      failures are `router-stream-limit-on-connect`, which fails the same way on unchanged staging on macOS (BSD `sed`).
      The commits after it change tests and docs only.
- [x] **AC-8 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `node test/cypher-shell-helper-retired.test.js`, like each suite below run alone on 2026-12-11: 1 passed, 11 failed
  on the tests commit (AC-4 held already, since the label stays); 12 passed after the change, 13 after the review's
  fixes.
- Between the tests commit and the change, the new suite's require search was rewritten. It first read requires in
  story 13's code lines, which keep string literals, so the controls in story 13's and story 27's suites that hold a
  require as text were taken for requires. It now finds calls in the source with literal text blanked
  (`codeOnly` from `test/helpers/failureAnswersScan.js`) and reads each argument from the source at the same offsets.
  AC-6 also dropped its check of the epic's story list, which stops at story 18 with none of 19 to 27; story 13's
  entry there says the helper is retired instead.
- `test/one-helper-runs-cypher-shell.test.js`: 9 passed, 0 failed (28 before). It lost the helper's 19 tests and kept
  the no-site check and the scan.
- The `*-on-the-driver` suites: event sync 31, count routes 28, instance status reads 26, customer GrapeRank 36, delete
  all relationships 29 passed, none failed. `answer-failure` 55 passed.
- Others that read the tree: `scripts-nothing-runs-are-gone` 8, `legacy-update-path-retired` 10,
  `failure-answers-scan` 31, `failure-answers-handlers` 35, `failure-answers-walk` 21,
  `no-password-on-a-shell-command-line` 88, `config-parse-leak` 11, `unused-script-copies-deleted` 7 passed, none
  failed.
- `bash scripts/harness-lint.sh`: clean, 0 violations.
- AC-8: `git diff --name-only` against the base names nothing under the protected paths.
- The review (`engineering-team/reviews/security-auth-exposure/28-retire-the-cypher-shell-helper.md`): PASS WITH
  FIXES. 63 mutations: 49 killed, 8 equivalent or a named limit, 6 findings. Each fix below fails with its mutation
  applied and passes on the tree:
  - Should-fix 1 (R7, N1, N2): AC-6 searched none of `test/`. It now leaves out eight test files by name, the ones that
    name a retired term to check it is gone or to recall how a fixture was recorded, and a new test pins the list,
    checks each entry exists, and checks that `test/registry.js`, the stand-in, `src/lib/answer-failure.js` and
    `docs/DEVELOPMENT.md` are searched. A retired name added to `test/registry.js` (R7) and `docs/` added to the list
    (N1) each fail it.
  - Nit 1 (T3): the old-mode pattern finds `old = false` anywhere in the destructuring. `old = false` put back after
    `extraRules` fails it.
  - Nit 2 (C6, C11): AC-5 checks that a program missing through a shell is named by the command's own first word, so
    the story's edit to that text is tested. The other unused failure kinds stay, since the stand-in is general.
  - Nit 3: this evidence records the rewrite above; ADR 0008's amendment says ADR 0010 Decision 7's rows are
    unchanged; story 13's entry in the epic is in the past tense.
