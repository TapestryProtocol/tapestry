# Review of Story 27, removing the scripts nothing runs

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-11
**Diff:** `git diff b89cecc7c..HEAD` at `2aa69d6d0`: commits `31920a16b` (story and test plan), `cc8b409b1` (tests) and
`2aa69d6d0` (the removal). `b89cecc7c` is story 26's branch head.
**Story:** `engineering-team/stories/security-auth-exposure/27-remove-the-scripts-nothing-runs.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/27-remove-the-scripts-nothing-runs.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
**Book:** none yet

## Verdict

**PASS WITH FIXES.** Nothing ran any of the twelve files, and nothing reads or writes the state folder the installers
stop creating. My own search (below) found no caller in the units, the container's programs, the `Dockerfile`, the
setup scripts, `package.json`, the task registry, the routes or the pages, and no code that builds one of these paths
from parts. The deletions, the three installer edits and the doc edits match the story. Story 13's suite keeps its scan
and its helper tests. The new suite catches a restored file, a re-added folder line and a caller or doc naming a
deleted file in every code and doc folder I tried.

The one should-fix is in the new suite: its exclusion of `engineering-team/` covers 153 living files (the workflows,
roles, templates, `README.md`, `follow-ups.md`, the epics), where its stated reason covers only the records. None of the
findings changes code, and none blocks the merge.

54 mutations: 37 killed, 17 survived. 11 of the survivors are equivalent or a limit the test plan names; 6 are findings
(should-fix 1, nits 1 and 3).

## Quality gates

- [x] Gate, run by the coordinator on `2aa69d6d0` and read back with `node test/gate-status.js` in the worktree:

      ```
      20261211T200557Z-39996-7865 [g69f-story27] started 2026-12-11T20:05:57.823Z on 2aa69d6d: FAIL, exit 1, 11833 passed, 4 failed, 670 skipped, 622/622 suites; failed: router-stream-limit-on-connect, operations/help-matches-answers
      ```

      The base's run on `b89cecc7c` (`20261211T194753Z-42920-b63a`, label `g69e-story26-final`) fails the same two
      suites with the same 4 failures: 11844 passed, 4 failed. Suite by suite the two runs differ only in
      `one-helper-runs-cypher-shell` (46 passed to 28, the 19 tests the story removes and the 1 it adds) and the new
      `scripts-nothing-runs-are-gone` (7 passed). 11844 - 18 + 7 = 11833. AC-6 holds.
      `router-stream-limit-on-connect` uses GNU `sed` options and fails on macOS (stories 22 to 26 record it).
      `operations/help-matches-answers` fails HM23 ("missing export file, import file"); it reads
      `src/operations/` and `clients/cli/skill/SKILL.md`, which this diff does not touch, and it came with the merge of
      staging into story 26's branch (see "For the product owner" 4).
- [x] The suites the story names, run alone on a copy of the worktree, unmutated: `scripts-nothing-runs-are-gone` 7,
      `one-helper-runs-cypher-shell` 28, `operations/rules/relationship-type-allowed` 12, `failure-answers-scan` 31,
      `failure-answers-handlers` 35, `failure-answers-walk` 21, `count-routes-on-the-driver` 28,
      `customer-graperank-on-the-driver` 36, `delete-all-relationships-on-the-driver` 29, `event-sync-on-the-driver`
      31, `instance-status-reads-on-the-driver` 26, `unused-script-copies-deleted` 7,
      `no-password-on-a-shell-command-line` 88, `config-parse-leak` 11, `answer-failure` 55,
      `legacy-update-path-retired` 10 passed, none failed. `reconciliation-rearchitecture` (run through its `run()`)
      15 passed.
- [x] The story's "before" claim: on a copy holding the base's versions of the changed files and the twelve deleted
      ones, the new suite gives 3 passed and 4 failed (both AC-1 tests, AC-2, AC-4), and AC-2 lists 47 distinct lines in
      the 9 files the test plan names.
- [x] The story's evidence, rechecked on the base's files: `node --check` fails `createReconciliationQueue.js` at line
      86 and the `.bak` copy at line 255, and passes the other four `.js` files; `processReconciliationQueue.js:181-183`
      passes `JSON.stringify({ relationships })` as the `UNWIND` parameter; the two health scripts call
      `dbms.queryJmx`, `db.indexes()` and `dbms.listTransactions()` 8 times in all.
- [x] `bash scripts/harness-lint.sh` on the copy: clean, 0 violations.
- [x] AC-7: `git diff --name-only b89cecc7c..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] The design commit touches the story and plan only; the tests commit `test/registry.js` and the new suite only.
      The removal commit edits story 13's suite and fixture and the rule test's comment, the suites the story repairs;
      the new suite is not changed after its commit.
- [x] Mutations: 54, one at a time on a copy, each restored and checked by hash over the tree before the next.

## Acceptance criteria

| AC | Met by the change | A test fails when it breaks |
|---|---|---|
| AC-1 files and folders gone | yes; `git ls-files` lists none of the 12, the three folders are gone, `deleteAllRelationships/` stays | yes (D1 to D5, D8) |
| AC-2 no caller or living doc names them | yes; my search below | yes for code and docs outside the exclusions (C1 to C10, C12, C15 to C18); not for a living file under `engineering-team/` (should-fix 1) |
| AC-3 live counterparts there | yes | yes (P1, P3); the unit it pins for reconciliation is the deprecated one (nit 2) |
| AC-4 the 12 calls leave the site list | yes; `before.json` holds `"sites": {}` | yes (H1, H6, H7); a sibling `require('./cypher-shell')` only through story 13's scan (nit 3) |
| AC-5 suites that named them pass | yes, counts above | holds |
| AC-6 gate as it was | the two runs above | holds |
| AC-7 protected paths | yes | checked by hand |

## The caller search, done again

Every tracked file was searched with `git grep` for the six names, `neo4jDbHealth`, `neo4jHealth`, `deleteRels`,
`pipeline/reconcile`, `PIPELINE_DIR/reconcile` with and without braces, `reconcile/`, `RECONCILE_DIR`, `queue_temp`,
and case-blind spellings (`neo4j[-_ ]maintenance`, `neo4j[-_ ]metrics`, `delete[-_ ]follows`, `full[-_ ]reconcil`,
`reconciliation[-_ ]queue`, `dbhealth`, `metrics.sh`, `maintenance.sh`).

- **Outside the excluded records** the only hits are `CODEBASE_ANALYSIS.md:231`, `docs/TAGGING_EDGES_HANDOFF.md:156`
  (in its "Dead, do not copy" list) and `docs/legacy/ETL_PIPELINE.md:7`, all excluded; the live route's folder
  `src/api/pipeline/reconcile/` (in `test/fixtures/failure-answers/known.json:95`); the `neo4jHealth` variable of
  `src/api/index.js:74`, which requires `./neo4j-health/index.js`; and the metrics collector's own names.
- **Units and the container.** The 29 files under `systemd/` run other scripts; `reconcile.service` runs
  `src/pipeline/reconciliation/reconciliation.sh`, a different folder. `docker/supervisord.conf`'s eight `command=`
  lines run none. The `Dockerfile` copies the whole tree (`:117`) and only sets the execute bit by pattern (`:120`);
  `setup/configure-sudo-privileges.sh:69` and `:72` do the same. No crontab file or crontab line exists.
- **The task registry.** Every reconcile task's `script` is under `pipeline/reconciliation/`
  (`src/manage/taskQueue/taskRegistry.json:347-496`), and the runner starts only registry scripts. `package.json` has no
  script naming them and no `files` list.
- **Routes and pages.** No `exec`, `spawn` or `execFile` under `src/api/` or `bin/` builds a script path from a
  variable. `POST /api/reconciliation` runs a fixed string,
  `src/pipeline/reconciliation/reconciliation.sh` (`src/api/pipeline/reconcile/commands/execute.js:31`);
  `POST /api/delete-all-relationships` runs `deleteAllRelationships.sh`. No page names a deleted file or a route for
  one; the service dashboard's "Neo4j Metrics Collector" card reads the live collector.
- **What the deleted scripts wrote.** The health scripts wrote under `<log dir>/neo4jHealth/`; nothing reads that
  folder (the live readers use `dataPath('monitoring', 'neo4j_metrics.json')`). `deleteFollows.js` wrote the delete-all
  progress file, which story 26's script still owns. The reconcile scripts wrote `/var/lib/brainstorm/pipeline/reconcile/`.

**No live caller.** Each of the twelve was unreachable before this story.

## The reconcile state folder

- **Nothing live uses it.** The live reconciliation keeps its state in `/var/lib/brainstorm/pipeline/reconciliation/`
  (`src/pipeline/reconciliation/reconciliationState.sh:17`). No file outside the deleted ones names
  `pipeline/reconcile/`, `RECONCILE_DIR` or `queue_temp`, and nothing lists `/var/lib/brainstorm/pipeline/` itself, so
  no code expects a fixed set of folders there.
- **An existing instance keeps it.** `queue`, `queue_tmp`, `queue_temp` (from the setup script) and possibly `temp`
  stay, empty or holding files from a run long ago. `setup/setup-queue-directories.sh` still `chown -R`s the base
  folder, which covers them. Harmless; the owner can remove it by hand.

## Story 13's suite after the trim

- It keeps the helper's tests (AC-1 to AC-3 and the real-program runs) and the AC-7 scan:
  `test/one-helper-runs-cypher-shell.test.js:571` fails on any code line under `src/`, `lib/` or `bin/` that names
  `cypher-shell` outside the helper and `process-label.js`'s two allowed lines, after stripping comments and the helper's
  `require`. So an `exec('cypher-shell …')` in a JavaScript file (H3) and a `require('./cypher-shell')` from
  `src/lib/` (H2) both fail it.
- The new test at `:419` replaces the site tests: the fixture lists no site, and no source file but the helper
  requires it. It fails on H1, H6 and H7.
- A name built from parts (`'cypher' + '-shell'`, H4) passes both suites; story 13's plan records that limit. Shell
  scripts are not scanned (H5): 55 tracked `.sh` files still run `cypher-shell`, which ADR 0010's "Out of scope" leaves
  (`0010-queries-move-to-the-bolt-driver.md:326`).

## The exclusions in the new suite

| Exclusion | What it holds that names a deleted file | Narrow enough? |
|---|---|---|
| `engineering-team/` | stories, reviews, ADRs, audits, the intake log | no: also 153 living files (should-fix 1) |
| `ledger/` | one OPEN note (`2026-09-27-social-edge-properties-undocumented.md:23`) | yes as a record, but that note is open (nit 1) |
| `docs/loom/` | the epic's breakdown | yes |
| `docs/legacy/` | `ETL_PIPELINE.md:7`; the folder's README marks it deprecated | yes |
| `docs/TAGGING_EDGES_HANDOFF.md` | `:156`, listing the folder as dead; Status ADDRESSED | yes |
| `CODEBASE_ANALYSIS.md` | `:231`; "Generated: 2026-02-27" | yes |

## Public-repository check

No person's name, no board or proposal id and no em dash in the 545 added lines (searched for names, ids of the
board's form and the em dash character). The story points to `docs/loom/` for the epic's breakdown, as stories 22 to
26 did. The code and test comments name the story as `security-auth-exposure #27`. The commits' author is the
repository's usual noreply address.

## Findings

### Must fix

None.

### Should fix

1. **The `engineering-team/` exclusion hides living docs (mutations C13, C14, T5, T11).**
   `test/scripts-nothing-runs-are-gone.test.js:57` excludes every file under `engineering-team/`, with the reason
   "stories, reviews, ADRs, audits and the intake log". It also excludes `README.md`, `follow-ups.md`, `CHANGELOG.md`,
   `epic-mechanism-plan.md` and the `workflows/`, `roles/`, `templates/`, `epics/` and `designs/` folders: 153 tracked
   files that are read as current instructions. A line telling the reader to run `src/neo4jDbHealth/neo4jMaintenance.sh`
   added to `engineering-team/workflows/4-implementation.md`, or to `follow-ups.md`, passes. Nothing pins the list
   either: adding `src/` to it (T5) or widening `docs/loom/` to `docs/` (T11) passes, since the stale-entry check at
   `:172-176` only asks that each entry exists. Fix: replace the entry with `engineering-team/stories/`,
   `engineering-team/reviews/`, `engineering-team/decisions/` and `engineering-team/audits/` (on this tree the only
   `engineering-team/` files naming a term are under those four, so the suite still passes), and add to the stale-entry
   test that every prefix is one of a fixed set, so a new exclusion has to change the test's own assertion.

### Nits

1. **An open ledger note still names a deleted writer (mutation C20).**
   `ledger/2026-09-27-social-edge-properties-undocumented.md:23-24` (Status OPEN) lists
   `processReconciliationQueue.js:167` and `:173` among the code that sets `timestamp` on FOLLOWS, MUTES and REPORTS.
   The story gave OPEN.md row 329 a line saying its file is gone; this open note got none, and the `ledger/` exclusion
   keeps the suite from seeing it. Fix: add a dated line to the note saying that writer was deleted by story 27, so
   whoever takes the note up doesn't look for it.
2. **AC-3 pins the deprecated reconcile unit as the live counterpart.** `test/scripts-nothing-runs-are-gone.test.js:68`
   and the story's AC-3 (line 138) name `systemd/reconcile.service` running `reconciliation.sh`. OPERATIONS.md §12.7
   calls that engine superseded (`OPERATIONS.md:876`) and the timer deprecated with "Unit-file removal is a tracked
   follow-up" (`:879`); the live reconciliation is the registry's four tasks, which the new README text names. Deleting
   `src/pipeline/reconciliation/reconcileRecent.sh` passes this suite (P2; `reconciliation-rearchitecture` fails), and
   the tracked removal of the unit will fail it for no reason of its own. Fix: have AC-3 check that the registry's
   `reconcileRecent`, `reconcileNetwork`, `reconcileAll` and `reconcileAuthor` entries name scripts that exist, and
   word the story's AC-3 the same way.
3. **AC-4's require check proves one spelling (mutation T12; H2 for story 28).**
   `test/scripts-nothing-runs-are-gone.test.js:126` matches `require('<dots>/<folders>/lib/cypher-shell')`, and its
   self-check at `:197` tries only `../../../lib/cypher-shell`, so narrowing the pattern to that exact text passes.
   A `require('./cypher-shell')` from a file in `src/lib/` (H2) passes this suite and is caught only by story 13's AC-7
   scan. Story 28 removes story 13's site tests and plans to keep that scan; it should keep it whole, since it is what
   catches H2 and H3. Fix (here or in story 28): add `../lib/cypher-shell.js`, `./cypher-shell` from `src/lib/` and a
   template-literal form to the self-check, or point AC-4 at the scan.

### Harness friction

1. The coordinator's gate was reading the worktree, so the suites and mutations ran on a copy. The copy's `.git` file
   points at the worktree's index, so a file a mutation adds is not in `git ls-files`; D7 (an untracked renamed copy)
   survives for that reason only, and D7b shows the same text is found once it is in a tracked file.
2. The branch name holds the board's task id, which a public pull request shows as its head ref (stories 24 to 26's
   reviews noted the same).

## Mutation table

54 mutations, one at a time on a copy of the worktree. Each ran `scripts-nothing-runs-are-gone`; those touching the
helper or a deleted `.js` file also ran `one-helper-runs-cypher-shell`; P2 also ran `reconciliation-rearchitecture`, and
P4 and P5 `operations/rules/relationship-type-allowed`. **Killed: 37. Survived: 17, 11 equivalent or a named limit and 6
findings.** The test named is the first that failed.

Deleted files restored

| # | Mutation | Result |
|---|---|---|
| D1 | `createReconciliationQueue.js` restored | killed, AC-1; story 13's require check |
| D2 | `neo4jMaintenance.sh` restored | killed, AC-1 |
| D3 | `deleteFollows.js` restored | killed, AC-1; story 13's require check |
| D4 | `note.md` restored | killed, AC-1 |
| D5 | empty `src/neo4jDbHealth/` made | killed, AC-1 folders |
| D6 | `processReconciliationQueue.js` restored as `src/pipeline/reconciliation/queueOld.js` | killed, AC-4; story 13's require check |
| D7 | `logNeo4jMetrics.sh` restored as an untracked `src/manage/healthMonitor/metricsOld.sh` | survived, equivalent in a commit: an artefact of the copy (harness friction 1); D7b |
| D7b | `logNeo4jMetrics.sh`'s text appended to the tracked `neo4jMetricsCollector.sh` | killed, AC-2 |
| D8 | the `.bak` copy restored | killed, AC-1 |

Callers and docs

| # | Mutation | Result |
|---|---|---|
| C1 | `processAllTasks.sh` runs `$BRAINSTORM_MODULE_PIPELINE_DIR/reconcile/runFullReconciliation.sh` | killed, AC-2 |
| C2 | `processAllTasks.sh` runs `${BRAINSTORM_MODULE_PIPELINE_DIR}/reconcile/queue.js` | killed, AC-2 |
| C3 | `reconcile.service` gains an `ExecStartPost` under `src/neo4jDbHealth/` | killed, AC-2 |
| C4 | `supervisord.conf` gains a program under `deleteRels/deleteFollows/` | killed, AC-2 |
| C5 | `package.json` script runs `logNeo4jMetrics.js` | killed, AC-2 |
| C6 | a registry task's `script_relative_path` under `pipeline/reconcile/` | killed, AC-2 |
| C7 | OPERATIONS.md says to run `neo4jMaintenance.sh` | killed, AC-2 |
| C8 | `install-pipeline.sh` makes the reconcile folder again | killed, AC-2 |
| C9 | `setup-queue-directories.sh` sets `RECONCILE_DIR` again | killed, AC-2 |
| C10 | `bin/install.js` makes `pipeline/reconcile/queue` again | killed, AC-2 |
| C11 | a path joined from `PIPELINE_DIR`, `'reconcile'` and a file name | survived, a limit the test plan names; it can only reach a folder AC-1 keeps gone |
| C12 | `cd "$BRAINSTORM_MODULE_SRC_DIR/pipeline/reconcile"` | killed, AC-2 |
| C13 | `engineering-team/workflows/4-implementation.md` says to run `src/neo4jDbHealth/neo4jMaintenance.sh` | **survived, finding** (should-fix 1) |
| C14 | `engineering-team/follow-ups.md` says to run `deleteFollows.sh` | **survived, finding** (should-fix 1) |
| C15 | the service dashboard names `neo4jMaintenance` | killed, AC-2 |
| C16 | a `ui/src` file names `logNeo4jMetrics` | killed, AC-2 |
| C17 | `src/pipeline/README.md` lists `createReconciliationQueue.js` again | killed, AC-2 |
| C18 | `deleteRels/deleteFollows${SUFFIX}.sh` | killed, AC-2 |
| C19 | `neo4j_maintenance.sh`, a name no file ever had | survived, equivalent: it cannot start a deleted file |
| C20 | the open ledger note says to run `runFullReconciliation.sh` | **survived, finding** (nit 1) |

The new suite

| # | Mutation | Result |
|---|---|---|
| T1 | the suite reads its own file | killed, AC-2 |
| T2 | the reconcile pattern loses `(?<!api\/)` | killed, AC-2 control and AC-2 (`known.json`) |
| T3 | the reconcile pattern loses `(?![A-Za-z])` | survived, equivalent: `reconciliation` does not start with `reconcile`, and no tracked path holds `pipeline/reconcile` plus a letter |
| T4 | the `PIPELINE_DIR` term dropped | killed, AC-2 control |
| T5 | `src/` added to the exclusions | **survived, finding** (should-fix 1) |
| T6 | an exclusion naming a missing file | killed, stale-entry check |
| T7 | every exclusion a plain prefix | survived, equivalent: no tracked file's path extends either single-file entry |
| T8 | the search reads only the first 1001 files | killed, AC-2's floor |
| T9 | deleted files no longer skipped | survived, equivalent: they are not tracked after the change |
| T10 | AC-1 checks git's list only | survived, equivalent in a commit: a restored file in a commit is in git's list |
| T11 | `docs/loom/` widened to `docs/` | **survived, finding** (should-fix 1) |
| T12 | the require pattern narrowed to `../../../lib/cypher-shell` | **survived, finding** (nit 3) |
| T13 | the fixture check skipped | survived, equivalent while story 13's suite holds the same check (H6 kills both) |

The helper, the require check and the scan

| # | Mutation | Result |
|---|---|---|
| H1 | `src/api/` file requires `../../lib/cypher-shell` | killed, AC-4; story 13's require check |
| H2 | `src/lib/` file requires `./cypher-shell` | killed by story 13's AC-7 scan; the new suite passes (nit 3) |
| H3 | `src/api/` file runs `execSync('cypher-shell …')` | killed by story 13's AC-7 scan |
| H4 | a require of a path built from `'cypher' + '-shell'` | survived, a limit story 13's plan names |
| H5 | `calculateHops.sh` gains a `cypher-shell` line | survived, out of scope: ADR 0010 leaves the shell scripts |
| H6 | story 13's fixture lists a site | killed, AC-4; story 13's require check |
| H7 | `bin/` file requires `../lib/cypher-shell` | killed, AC-4; story 13's require check |

The counterparts and the rule test

| # | Mutation | Result |
|---|---|---|
| P1 | `neo4jMetricsCollector.sh` deleted | killed, AC-3 |
| P2 | `reconcileRecent.sh` deleted | killed by `reconciliation-rearchitecture`; the new suite passes (nit 2) |
| P3 | `deleteAllRelationships.sh` deleted | killed, AC-3 |
| P4 | the rule test's fallback names a missing file | survived, equivalent: the name appears only in a failure message |
| P5 | the rule test's fallback names `processReconciliationQueue.js` again | killed, AC-2 |

## For the product owner

1. **No live caller was found.** The breakdown lets the owner keep any of the twelve; the search above found nothing
   that ran one, and each has a live counterpart (the four reconcile tasks, the metrics collector unit, the delete-all
   route). Nothing to rule unless the owner wants one back.
2. **Existing instances keep `/var/lib/brainstorm/pipeline/reconcile/`.** Nothing reads, writes or lists it. Container
   images are rebuilt from the tree, so the deleted scripts leave with the next image; an instance updated in place by
   copying over the old tree would keep stale copies, which nothing runs. Both can be removed by hand.
3. **The reconcile unit is still installed.** `bin/install.js:228` installs `reconcile.service` and `reconcile.timer`,
   which OPERATIONS.md §12.7 calls deprecated, with their removal tracked there. Not this story's, but nit 2 ties the
   new suite to the unit.
4. **`operations/help-matches-answers` fails on staging's line.** HM23 finds the jobs table in
   `clients/cli/skill/SKILL.md` missing the catalog's `export file` and `import file` operations. It failed on story
   26's final head too, after the merge of staging, so it predates this epic's stories; it should be fixed on staging.
5. **Story 28.** It should keep story 13's AC-7 scan whole (nit 3), and the 55 shell scripts that run `cypher-shell`
   stay after it, as ADR 0010 says: "the helper is gone" will be true of JavaScript only.

## On PASS

- [ ] The story's `**Status:**` flip to `Done` is left to the coordinator: by brief, this commit holds the review file
      alone.
- [ ] Completion detection: the story belongs to no book yet, so there is none to offer.
