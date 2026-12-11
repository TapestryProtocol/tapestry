# Story 27: Remove the scripts nothing runs

**Status:** Done
**Created:** 2026-12-11
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** ADR 0010, which story 22 wrote for the move from `cypher-shell` to the Bolt driver. The sixth of eight
stories in that move; the epic's breakdown is in `docs/loom/`.

## Background

Stories 22 to 26 moved every `cypher-shell` call that something runs onto the Bolt driver. Story 13's site list still
holds 12 calls, in five scripts that nothing in the repository runs, and that would not work if something did. This
story deletes them, with the shell scripts that would start them and the leftovers beside them, so that story 28 can
retire `src/lib/cypher-shell.js` with no caller left.

### The files

| File | Calls on the helper | What is wrong with it |
|---|---|---|
| `src/pipeline/reconcile/createReconciliationQueue.js` | 3 | does not parse |
| `src/pipeline/reconcile/processReconciliationQueue.js` | 5 | its `UNWIND` is never given a list |
| `src/pipeline/reconcile/runFullReconciliation.sh` | | starts the two above; nothing starts it |
| `src/pipeline/reconcile/createReconciliationQueue.js.backup` | | an old copy |
| `src/pipeline/reconcile/createReconciliationQueue.js.bak` | | an old copy; does not parse |
| `src/pipeline/reconcile/note.md` | | says the folder is being retired for `src/pipeline/reconciliation/` |
| `src/neo4jDbHealth/logNeo4jMetrics.js` | 1 | calls procedures Neo4j 5 removed |
| `src/neo4jDbHealth/logNeo4jMetrics.sh` | | starts the one above; nothing starts it |
| `src/neo4jDbHealth/neo4jMaintenance.js` | 1 | calls procedures Neo4j 5 removed |
| `src/neo4jDbHealth/neo4jMaintenance.sh` | | starts the one above; nothing starts it |
| `src/manage/deleteRels/deleteFollows/deleteFollows.js` | 2 | a copy of `deleteAllRelationships.js`; nothing starts it |
| `src/manage/deleteRels/deleteFollows/deleteFollows.sh` | | starts the one above; nothing starts it |


### Evidence, file by file

Read on this branch on 2026-12-11. `node --check` was run on each `.js` file, and on a `.js` copy of each backup;
`bash -n` on each `.sh` file.

- **`createReconciliationQueue.js`.** `node --check` fails: `SyntaxError: Unexpected token '}'` at line 86. Its one
  caller is `runFullReconciliation.sh`.
- **`processReconciliationQueue.js`.** It parses. Its add query is `UNWIND $relationships AS rel`, and the call passes
  `params: { relationships: addParams }` where `addParams` is `JSON.stringify({ relationships: [...] })`: the
  parameter's value is the JSON text of an object that holds the list, never the list. Its one caller is
  `runFullReconciliation.sh`.
- **`runFullReconciliation.sh`.** `bash -n` passes. The only file that names it is
  `src/manage/processAllTasks_backup.sh`, at lines 203 to 205, in comments under the note "as of July 17 2025 this is
  replaced by reconciliation service". `systemd/reconcile.service`, which `bin/install.js` installs with
  `reconcile.timer`, runs `src/pipeline/reconciliation/reconciliation.sh`, a different folder.
- **`createReconciliationQueue.js.backup` and `.js.bak`.** The first parses as JavaScript and the second fails at
  line 255. Nothing names either; both build a `cypher-shell -p` command line. `engineering-team/stories/_intake.md`
  queued them for deletion on 2026-12-10.
- **`note.md`.** One line: the folder "is being deprecated in favor of the newer reconciliation module".
- **`logNeo4jMetrics.js`.** It parses. It calls `dbms.queryJmx` four times and `db.indexes()` once. Neo4j 5 removed both
  (`SHOW INDEXES` replaced the second), and `setup/install-neo4j.sh` installs 5.26.10. Its one caller is
  `logNeo4jMetrics.sh`. The service `neo4j-metrics-collector` runs
  `src/manage/healthMonitor/neo4jMetricsCollector.sh`, a different script.
- **`neo4jMaintenance.js`.** It parses. It calls `db.indexes()` twice and `dbms.listTransactions()` once, all removed in
  Neo4j 5 (`SHOW INDEXES` and `SHOW TRANSACTIONS` replaced them). Its one caller is `neo4jMaintenance.sh`.
- **`logNeo4jMetrics.sh` and `neo4jMaintenance.sh`.** `bash -n` passes for each. Nothing names either.
- **`deleteFollows.js`.** It parses. Against `deleteAllRelationships.js` as it stood before story 26, it differs only in
  `:FOLLOWS` in its two queries and in its labels and log lines. It writes the same progress file,
  `/var/lib/brainstorm/manage/deleteRels/progress.json`, so a run of one would resume from the other's count. Its one
  caller is `deleteFollows.sh`. `POST /api/delete-all-relationships` starts `deleteAllRelationships.sh`.
- **`deleteFollows.sh`.** `bash -n` passes. Nothing names it.

### The caller search

For each file's name without its extension (`createReconciliationQueue`, `processReconciliationQueue`,
`runFullReconciliation`, `logNeo4jMetrics`, `neo4jMaintenance`, `deleteFollows`), and for the folder fragments
`pipeline/reconcile`, `PIPELINE_DIR/reconcile`, `neo4jDbHealth`, `neo4jHealth` and `deleteRels/deleteFollows`, every
git-tracked file was searched with `git grep`. That covers `src/`, `bin/`, `setup/`, `scripts/`, `deploy/`, `public/`,
`ui/`, `docs/`, `test/`, the unit files under `systemd/`, `docker/supervisord.conf`, the `Dockerfile`, `package.json`
and the task registry (`src/manage/taskQueue/taskRegistry.json`).

- **No file starts any of the twelve.** The names appear only in the files themselves, in story 13's suite and fixture,
  in one comment in `test/operations/rules/relationship-type-allowed.test.js`, in the commented lines of
  `processAllTasks_backup.sh`, and in docs.
- **No crontab.** The repository holds no crontab file, and no setup script writes a crontab line.
- **No loop starts scripts by pattern.** The `find … -name "*.sh"` and `*.js` lines in the `Dockerfile` (line 120) and
  `setup/configure-sudo-privileges.sh` (lines 69 and 72) only set the execute bit.
- **The near misses.** `src/api/pipeline/reconcile/commands/execute.js` is the live `POST /api/reconciliation` handler,
  in a different folder. `src/pipeline/reconciliation/` is the live reconciliation, and keeps its state in
  `/var/lib/brainstorm/pipeline/reconciliation/`. Three install files create `/var/lib/brainstorm/pipeline/reconcile/`,
  the state folder only these scripts used, and start nothing there: `bin/install.js` (its `queue` and `queue_tmp`),
  `setup/install-pipeline.sh` (the folder) and `setup/setup-queue-directories.sh` (its `queue` and `queue_temp`). The
  new suite's first run found the two setup scripts, which the first search had missed.

What names them, and what this story does with each:

| File | What it holds | This story |
|---|---|---|
| `test/one-helper-runs-cypher-shell.test.js` | the 12 sites, the four script runs, the parse check | takes them out |
| `test/fixtures/one-helper-runs-cypher-shell/before.json` | the texts of 9 sites | empties its site list |
| `test/operations/rules/relationship-type-allowed.test.js` | a fallback file for `FOLLOWS`, `MUTES`, `REPORTS` | names `src/pipeline/stream/wot/updateNostrRelationships.sh`, which builds them at run time |
| `src/pipeline/README.md` | the reconcile folder, its two scripts and how to run them | points at `src/pipeline/reconciliation/` and OPERATIONS.md §12 |
| `src/manage/processAllTasks_backup.sh` | a commented-out start of `runFullReconciliation.sh` | drops the five comment lines |
| `bin/install.js` | the reconcile state folders | stops creating them |
| `setup/install-pipeline.sh` | the reconcile state folder | stops creating it |
| `setup/setup-queue-directories.sh` | the reconcile state folders | stops creating them |
| `OPEN.md` row 329 | the parse error | says the file is gone, without its name |
| `engineering-team/stories/_intake.md` | the two backups | gets a `RESOLVED` marker |

History stays as written: the stories and the intake log (`engineering-team/stories/`), the reviews
(`engineering-team/reviews/`), the ADRs (`engineering-team/decisions/`) and the audits (`engineering-team/audits/`), the
notes under `ledger/`, and the breakdowns under `docs/loom/`. The living files under `engineering-team/` (the
workflows, roles, templates, epics, designs, `README.md` and `follow-ups.md`) are searched like any other doc. The one
open ledger note that names a deleted file,
`ledger/2026-09-27-social-edge-properties-undocumented.md`, gets a dated line saying the file is gone. So do three docs that record a past state:
`CODEBASE_ANALYSIS.md` (a snapshot generated on 2026-02-27), `docs/TAGGING_EDGES_HANDOFF.md` (a closed handoff) and
`docs/legacy/` (the prototype's docs, which its README marks deprecated).

`test/fixtures/failure-answers/known.json` holds no entry for any of the files, since its scan reads route handlers,
so its ceiling does not change.

## User-facing description

As the owner of an instance, I want the scripts that nothing runs taken out of the code, so that every script left
that reaches Neo4j is one the instance runs, and the last `cypher-shell` helper can go.

## The change

- **Delete the 12 files** with `git rm`. `src/pipeline/reconcile/`, `src/neo4jDbHealth/` and
  `src/manage/deleteRels/deleteFollows/` are left empty and go with them. `src/manage/deleteRels/` keeps
  `deleteAllRelationships/`.
- **Story 13's suite** loses its 12 sites, its four script runs (`reconcile`, `metrics`, `maintenance`,
  `deleteFollows`) and the parse check of `createReconciliationQueue.js`. With no site left, the tests that compare
  each site's texts, timeouts, environment and failure lines have nothing to run, and go with the code that ran the
  scripts. The tests of the helper itself and the scan stay. One test takes their place: the fixture lists no site,
  and no JavaScript under `src/`, `lib/` or `bin/` requires the helper.
- **The fixture** keeps its `recorded` line and an empty `sites`, since five other fixtures cite it as their source.
- **The docs and the other files** change as the table above says.

## Acceptance criteria

- [x] **AC-1 The files are gone.** None of the 12 paths exists in the tree or in `git ls-files`, and neither do the
      folders `src/pipeline/reconcile/`, `src/neo4jDbHealth/` and `src/manage/deleteRels/deleteFollows/`.
- [x] **AC-2 No caller or living doc names them.** No git-tracked file outside the records listed under "History stays
      as written" holds any of the six names, the reconcile folder's path (with or without `src/`, or after
      `PIPELINE_DIR`), `neo4jDbHealth`, or `deleteRels/deleteFollows`.
- [x] **AC-3 The live counterparts are there.** The task registry's `reconcileRecent`, `reconcileNetwork`,
      `reconcileAll` and `reconcileAuthor` tasks each run a script under `src/pipeline/reconciliation/`, the
      `neo4j-metrics-collector` unit runs `src/manage/healthMonitor/neo4jMetricsCollector.sh`, the delete-all route
      starts `deleteAllRelationships.sh`, and each of those files exists. `systemd/reconcile.service` is not one of
      them: OPERATIONS.md §12.7 calls it deprecated.
- [x] **AC-4 The 12 calls leave the cypher-shell site list.** Story 13's fixture lists no site, and no JavaScript
      under `src/`, `lib/` or `bin/` requires `lib/cypher-shell`.
- [x] **AC-5 The suites that named them pass.** `test/one-helper-runs-cypher-shell.test.js`,
      `test/operations/rules/relationship-type-allowed.test.js`, the failure-answers suites and the
      `*-on-the-driver` suites pass, and `bash scripts/harness-lint.sh` passes.
- [x] **AC-6 The test gate is as it was.** Every suite that passed on the base passes after the change. Gate run
      `20261211T200557Z-39996-7865` on 2aa69d6d, 11833 passed, 4 failed, 670 skipped, 622 of 622 suites; three failures
      are `router-stream-limit-on-connect`, which fails the same way on unchanged staging on macOS (BSD `sed`); the
      fourth is `operations/help-matches-answers` HM23, which fails the same way on unchanged staging since the merge of
      #390. The commits after it change tests and docs only.
- [x] **AC-7 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `node test/scripts-nothing-runs-are-gone.test.js`, like each suite below run alone on 2026-12-11: 3 passed, 4
  failed before the deletion (both AC-1 tests, the AC-2 search with 47 lines in 9 files, AC-4 with the fixture's 9
  sites); 7 passed, 0 failed after.
- `test/one-helper-runs-cypher-shell.test.js`: 28 passed, 0 failed. It lost the 19 tests that ran or read the 12
  sites and gained the one that checks none is left.
- `test/operations/rules/relationship-type-allowed.test.js`: 12 passed. `failure-answers-scan`: 31 passed;
  `failure-answers-handlers`: 35 passed; `failure-answers-walk`: 21 passed.
- The `*-on-the-driver` suites: count routes 28, customer GrapeRank 36, delete all relationships 29, event sync 31,
  instance status reads 26 passed, none failed.
- Others that read the tree: `no-password-on-a-shell-command-line` 88, `config-parse-leak` 11,
  `unused-script-copies-deleted` 7, `answer-failure` 55, `legacy-update-path-retired` 10,
  `reconciliation-rearchitecture` 15, `stack-free-npm-test` 6, `operations/lifecycle/tapestry-key-paths` 20 passed,
  none failed.
- `bash scripts/harness-lint.sh`: clean, 0 violations.
- AC-6 holds on gate run `20261211T200557Z-39996-7865` (above). The base's run on b89cecc7c fails the same two suites
  with the same 4 failures; the two runs differ only in `one-helper-runs-cypher-shell` (46 to 28) and the new suite.
- AC-7: `git diff --name-only` against the base names nothing under the protected paths.
- The review (`engineering-team/reviews/security-auth-exposure/27-remove-the-scripts-nothing-runs.md`): PASS WITH
  FIXES. 54 mutations: 37 killed, 11 equivalent or a known limit, 6 findings (C13, C14, T5, T11 for should-fix 1; C20
  for nit 1; T12 for nit 3). Each change below fails with its mutation applied and passes on the tree:
  - Should-fix 1: the exclusion of `engineering-team/` is now its `stories/`, `reviews/`, `decisions/` and `audits/`
    folders, so the workflows, roles, templates, epics, `README.md` and `follow-ups.md` are searched; no living file
    there names a deleted one. The stale-entry test now also asserts the list equals a fixed set and that the living
    files are not excluded. C13 (`engineering-team/workflows/4-implementation.md` says to run `neo4jMaintenance.sh`)
    and C14 (`engineering-team/follow-ups.md` says to run `deleteFollows.sh`) fail the AC-2 search; T5 (`src/` added
    to the exclusions), T11 (`docs/loom/` widened to `docs/`) and the old `engineering-team/` entry put back each fail
    the pinned-list test.
  - Nit 1: the open ledger note gets a dated line, and a new test asks that an open ledger note naming a deleted file
    also cite this story. It failed on the tree before the dated line, and fails on C20 applied to that state
    and on the same line added to another open note. C20 added to the note after its dated line passes: the test can't
    tell an instruction from a record in a note that already says the file is gone.
  - Nit 2: AC-3 reads the registry's four reconcile tasks instead of the deprecated unit. Deleting `reconcileRecent.sh`
    (P2), pointing `reconcileAll` under `pipeline/reconcile/`, or removing `reconcileNetwork` from the registry each
    fail it; deleting `systemd/reconcile.service` passes it. P1 and P3 still fail it.
  - Nit 3: recorded under Follow-ups for story 28.
- After the review's fixes, run alone: `scripts-nothing-runs-are-gone` 8 passed (7 before them),
  `one-helper-runs-cypher-shell` 28, `reconciliation-rearchitecture` 15, each with none failed.
  `bash scripts/harness-lint.sh` is clean.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **`src/lib/cypher-shell.js`**, its stand-in and the rest of story 13's suite: story 28 retires them.
- **`processAllTasks_backup.sh` and the other backup copies** queued in `_intake.md`. This story drops only the
  commented lines that name a deleted script.
- **`CODEBASE_ANALYSIS.md`**, a dated snapshot, which still describes the reconcile folder.
- **Anything under the protected paths** in AC-7.

## Follow-ups

- **Story 28 keeps story 13's AC-7 scan whole.** AC-4's require pattern here checks one spelling of the helper's path;
  a `require('./cypher-shell')` from a file in `src/lib/` and an `exec('cypher-shell …')` are caught only by that scan
  (the review's nit 3).
- **`bin/install.js` still installs the deprecated `reconcile.service` and `reconcile.timer`.** OPERATIONS.md §12.7
  tracks their removal.
- **55 shell scripts still run `cypher-shell`.** ADR 0010's "Out of scope" leaves them; once story 28 retires the
  helper, no JavaScript runs it.

## Open questions

- **Keeping one.** The breakdown lets the owner keep any of these by moving it to the driver and making it run. The
  search found no caller, and the instance has a live counterpart for each: the reconciliation tasks, the metrics
  collector and the delete-all route. Unless the owner asks for one, all twelve go.

## Phase path

Refactor, Lightweight strictness: Planning → Test Design → Implementation → Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
- Test plan: `engineering-team/stories/security-auth-exposure/27-remove-the-scripts-nothing-runs.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/26-delete-all-relationships-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.md`,
  `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`
