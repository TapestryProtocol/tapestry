# Test Plan: Story 15: Delete the unused copies of scripts that pass a password

**Story:** `engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.md`
**ADR:** none
**Book:** none yet
**Date:** 2026-12-10
**State:** written. `test/unused-script-copies-deleted.test.js`, registered after story 13's suite.

## Coverage map

All tests are in `test/unused-script-copies-deleted.test.js`. The suite holds the 13 paths as a list and reads the
tree with `git ls-files` and `fs`. It runs no script.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 none of the 13 copies is in the tree or in git's list of files` | scan |
| AC-2 | `AC-2 no tracked file outside engineering-team/ and ledger/ holds a deleted file's path` | scan |
| AC-2 | `AC-2 no such file holds the name of a deleted file whose name no live file shares` (ten names) | scan |
| AC-2 | `AC-2 the search finds a planted mention` | scan (control) |
| AC-3 | `AC-3 each live counterpart exists` (ten paths) | scan |
| AC-3 | `AC-3 the task registry's three verified-count tasks name scripts that exist` | scan |
| AC-4 | `AC-4 docs/PREFERENCES_AUDIT.md names no deleted file, and its links under src/ point at files that exist` | scan |
| AC-5 | the whole registry, read with `npm run gate:status` | gate, evidence in the review |
| AC-6 | `git diff --stat` against the base shows nothing under the protected paths | manual, evidence in the review |

## Edge cases

- [x] **Names shared with live files.** `calculateVerifiedFollowerCounts.sh`, `calculateVerifiedMuterCounts.sh` and
      `calculateVerifiedReporterCounts.sh` each exist in two live directories. AC-2 checks these three by path only:
      the text `algos/customers/calculateVerified` must not appear, and `algos/customers/follows-mutes-reports/`
      must not count as a match.
- [x] **A path built from a variable.** Callers write `$BRAINSTORM_MODULE_ALGOS_DIR/customers/…` and
      `$BRAINSTORM_MODULE_SRC_DIR/algos/customers/…`. The search is for the tail of the path from `customers/`,
      `reports/`, `cns/`, `healthMonitor/`, `stream/wot/` or `setup/` on, so a prefix held in a variable does not hide
      a caller.
- [x] **The suite itself.** It holds the 13 paths. AC-2 leaves the suite's own file out of the search and says so in
      the test's name or message.
- [x] **The control.** The search function is run over a made-up file list in which one file holds a deleted path,
      and must report it. A search that finds nothing because it reads nothing can't pass.
- [x] **Binary and vendored files.** The search reads tracked text files and skips `node_modules`, `public/kg/assets`
      and files git marks as binary.
- [x] **The live counterparts.** `src/algos/customers/follows-mutes-reports/calculateVerified{Follower,Muter,Reporter}Counts.sh`,
      `src/algos/personalizedGrapeRank/ensureRawDataCsv.sh`, `setup/neo4jConstraintsAndIndexes.sh`,
      `src/algos/reports/calculateReportScores.sh`, `src/algos/reports/updateReportTypes.sh`,
      `src/cns/addMetricsCards.sh`, `src/manage/healthMonitor/neo4jCrashPatternDetector.sh`,
      `src/pipeline/stream/wot/updateNostrRelationships.sh`.

## Known limits

- **A copy restored under a new name passes this suite.** The suite looks for the 13 paths and names, so a copy put
  back as, say, `src/cns/addMetricsCards_old.sh` is not one of them. Story 16's suite catches it: the file runs
  `cypher-shell` and is not one of that story's 54 scripts, and if it passes a password on the command line its sweep
  fails too. So the case is covered only while both suites run.
- **A deleted copy started by a path the search does not look for.** The three files whose names live files share
  are searched by `customers/<name>` only, so a script inside `src/algos/customers/` that starts one as
  `"$SCRIPT_DIR/calculateVerifiedFollowerCounts.sh"` passes.
- **A name built from parts**, such as `SUFFIX=-deprecated` and then `calculateReportScores$SUFFIX.sh`, passes.
- In both of the last two cases AC-1 still fails if the deleted file comes back under its own name. What slips
  through is a call to a file that is not there.

## Test infrastructure

- **Stack-free.** No Neo4j, no strfry, no network.
- The suite reads the file list from `git ls-files` run in the repository root, as story 16's sweep does. Where git
  is not available it fails with a message that says so, and does not pass by reading nothing.
- Registered in `test/registry.js` after story 13's suite.

## How to run

```
node test/unused-script-copies-deleted.test.js
```

## How the written suite differs

- **AC-4 allows two links that were broken before this story.** `docs/PREFERENCES_AUDIT.md` links to
  `../src/algos/personalizedGrapeRank/personalizedGrapeRank.sh` (the script has another name now) and to
  `../src/concept-graph/deprecated-parameters/defaults.json` (a file the audit itself records deleting). Neither is
  one of the 13, and repairing them is outside this story. The suite allows each by its path with its reason, and
  fails if an allowed link is repaired or removed, so the allowance goes with it.
- **The control** also checks that a live path under `customers/follows-mutes-reports/` is not taken for a deleted
  one.

## Verification

- **Before the deletion** (2026-12-10): 3 passed, 4 failed. AC-1 fails (all 13 files present); AC-2 fails on
  `docs/PREFERENCES_AUDIT.md`, which holds `customers/calculateVerifiedFollowerCounts`,
  `calculateReportScores-deprecated` and `calculateVerifiedReportCounts-deprecated`; AC-4 fails on the first of those.
  AC-3 and the control pass.
- **After the deletion** (2026-12-10): 7 passed, 0 failed.
