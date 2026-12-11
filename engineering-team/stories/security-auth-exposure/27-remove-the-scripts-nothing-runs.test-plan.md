# Test Plan: Story 27: Remove the scripts nothing runs

**Story:** `engineering-team/stories/security-auth-exposure/27-remove-the-scripts-nothing-runs.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
**Book:** none yet
**Date:** 2026-12-11
**State:** written. `test/scripts-nothing-runs-are-gone.test.js`, registered after story 26's suite.

## Coverage map

The new suite holds the 12 paths, the three folders and the search terms. It reads the tree with `git ls-files` and
`fs`, and runs no script.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 none of the 12 files is in the tree or in git's list of files` | scan |
| AC-1 | `AC-1 the three folders are gone` | scan |
| AC-2 | `AC-2 no tracked file outside the history records names a deleted file or its folder` | scan |
| AC-2 | `AC-2 the search finds a planted mention of each term, and passes the live paths that look like them` | scan (control) |
| AC-2 | `AC-2 each excluded path is there, so the list holds no stale entry, and the list is the pinned one` | scan |
| AC-2 | `AC-2 an open ledger note that names a deleted file says the file is gone` | scan |
| AC-3 | `AC-3 the registry's reconcile tasks, the metrics collector unit and the delete-all route start files that exist` | scan |
| AC-4 | `AC-4 story 13's fixture lists no site, and no JavaScript under src/, lib/ or bin/ requires the helper` | scan |
| AC-4 | `no script is left on the helper: the fixture lists no site, and nothing requires the helper` in `test/one-helper-runs-cypher-shell.test.js` | scan |
| AC-5 | each named suite run alone, and `bash scripts/harness-lint.sh` | suite runs, evidence in the review |
| AC-6 | the registry, read with `npm run gate:status` | gate, evidence in the review |
| AC-7 | `git diff --name-only` against the base names nothing under the protected paths | manual, evidence in the review |

## The search

- **Terms.** The six names without their extension: `createReconciliationQueue`, `processReconciliationQueue`,
  `runFullReconciliation`, `logNeo4jMetrics`, `neo4jMaintenance`, `deleteFollows`. The folders: `neo4jDbHealth`,
  `deleteRels/deleteFollows`, and the reconcile folder by two patterns, `pipeline/reconcile` not followed by a letter
  and not preceded by `api/`, and `PIPELINE_DIR` (with or without braces) followed by `/reconcile` and no letter.
- **What is read.** Every git-tracked text file. Binary files, `node_modules` and the suite's own file are left out.
- **What is excluded, and why.** Each entry in the suite carries its reason, and the list must equal a fixed set held
  in the suite, so a new or wider exclusion changes the test's own assertion.
  - `engineering-team/stories/`: the stories and the intake log record what was true when written.
  - `engineering-team/reviews/`, `engineering-team/decisions/`, `engineering-team/audits/`: reviews, ADRs and audits
    record the tree as it stood on their date.
  - `ledger/`: dated open-item notes. An open note that names a deleted file must also say it is gone, citing this
    story.
  - `docs/loom/`: the breakdowns that planned this work, this story included.
  - `docs/legacy/`: the prototype's docs, marked deprecated by their README.
  - `docs/TAGGING_EDGES_HANDOFF.md`: a closed handoff that listed the reconcile folder as dead.
  - `CODEBASE_ANALYSIS.md`: a snapshot generated on 2026-02-27.
- **What is searched under `engineering-team/`.** Everything outside those four folders: the workflows, roles,
  templates, epics, designs, `README.md` and `follow-ups.md`, which are read as current instructions.
- **The live counterparts.** The registry's `reconcileRecent`, `reconcileNetwork`, `reconcileAll` and `reconcileAuthor`
  tasks each run a script under `src/pipeline/reconciliation/` that exists. `systemd/reconcile.service` is deprecated
  (OPERATIONS.md §12.7) and is not pinned.

## Edge cases

- [x] **Live paths that look like a deleted one.** `src/api/pipeline/reconcile/commands/execute.js` (the live route
      handler), `src/pipeline/reconciliation/reconciliation.sh` and
      `src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.sh` must not count as matches. The control
      feeds each to the search and expects nothing.
- [x] **A path built from a variable.** A shell script would write `$BRAINSTORM_MODULE_PIPELINE_DIR/reconcile/…`; the
      `PIPELINE_DIR` pattern finds it, and the control plants one.
- [x] **The state folder.** `/var/lib/brainstorm/pipeline/reconcile/queue` holds `pipeline/reconcile`, so once the
      installer stops creating it the search passes, and while it does the search fails.
- [x] **The suite itself.** It holds every term, so its own file is left out, and the test says so.
- [x] **The control.** The search is run over made-up files that each hold one term, and must report each. A search
      that reads nothing can't pass.
- [x] **A stale exclusion.** Each excluded path must exist, so a renamed or deleted record does not leave a silent
      hole in the list.
- [x] **A wider exclusion.** The list must equal the pinned set, and `engineering-team/README.md`, `follow-ups.md`,
      `workflows/`, `roles/` and `templates/` must not be excluded. Adding `src/`, widening `docs/loom/` to `docs/`, or
      putting back the whole of `engineering-team/` fails.
- [x] **A living doc under `engineering-team/`.** A line in `engineering-team/workflows/4-implementation.md` or
      `follow-ups.md` naming a deleted script fails the search.
- [x] **An open ledger note.** An OPEN note naming a deleted file with no line citing this story fails.
- [x] **A reconcile task's script.** A registry reconcile task that is missing, runs a script outside
      `pipeline/reconciliation/`, or runs one that does not exist fails AC-3.
- [x] **Story 28.** Once the helper and story 13's fixture are gone, AC-4 must still pass: it checks the fixture only
      when it exists, and the require check holds with no helper.

## Known limits

- **A name built from parts**, such as `node "$DIR/$NAME.js"` with `NAME` set elsewhere, passes. AC-1 still fails if a
  deleted file comes back under its own name.
- **An instruction added to an open ledger note that already says the file is gone** passes: telling a record from an
  instruction needs a reader.
- **A file restored under a new name** passes this suite. Story 13's scan, and story 28's after it, catch it if it
  starts `cypher-shell`.

## Test infrastructure

- **Stack-free.** No Neo4j, no strfry, no network.
- The file list comes from `git ls-files` run in the repository root. Where git is not available the suite fails with
  a message that says so.
- Registered in `test/registry.js` after story 26's suite.

## How to run

```
node test/scripts-nothing-runs-are-gone.test.js
```

## Verification

- **Before the deletion** (2026-12-11): 3 passed, 4 failed. Both AC-1 tests fail with all 12 files and the three
  folders present. AC-2's search fails on 47 lines in 9 files: story 13's suite and fixture, the rule test's comment,
  `src/pipeline/README.md`, `OPEN.md`, the commented lines in `processAllTasks_backup.sh`, and the state folder in
  `bin/install.js`, `setup/install-pipeline.sh` and `setup/setup-queue-directories.sh`. AC-4 fails on the fixture's 9
  sites. The control, the stale-entry check and AC-3 pass.
- **After the deletion** (2026-12-11): 7 passed, 0 failed.
- **After the review's fixes** (2026-12-11): 8 passed, 0 failed. Before the ledger note's dated line, the new ledger
  test failed on that note's line 23; each mutation the story's Test evidence lists fails, and the tree passes.
