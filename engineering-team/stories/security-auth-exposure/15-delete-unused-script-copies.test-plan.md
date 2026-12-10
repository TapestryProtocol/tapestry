# Test Plan: Story 15: Delete the unused copies of scripts that pass a password

**Story:** `engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.md`
**ADR:** none
**Book:** none yet
**Date:** 2026-12-10
**State:** planned. The suite is not written yet.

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

- [ ] **Names shared with live files.** `calculateVerifiedFollowerCounts.sh`, `calculateVerifiedMuterCounts.sh` and
      `calculateVerifiedReporterCounts.sh` each exist in two live directories. AC-2 checks these three by path only:
      the text `algos/customers/calculateVerified` must not appear, and `algos/customers/follows-mutes-reports/`
      must not count as a match.
- [ ] **A path built from a variable.** Callers write `$BRAINSTORM_MODULE_ALGOS_DIR/customers/…` and
      `$BRAINSTORM_MODULE_SRC_DIR/algos/customers/…`. The search is for the tail of the path from `customers/`,
      `reports/`, `cns/`, `healthMonitor/`, `stream/wot/` or `setup/` on, so a prefix held in a variable does not hide
      a caller.
- [ ] **The suite itself.** It holds the 13 paths. AC-2 leaves the suite's own file out of the search and says so in
      the test's name or message.
- [ ] **The control.** The search function is run over a made-up file list in which one file holds a deleted path,
      and must report it. A search that finds nothing because it reads nothing can't pass.
- [ ] **Binary and vendored files.** The search reads tracked text files and skips `node_modules`, `public/kg/assets`
      and files git marks as binary.
- [ ] **The live counterparts.** `src/algos/customers/follows-mutes-reports/calculateVerified{Follower,Muter,Reporter}Counts.sh`,
      `src/algos/personalizedGrapeRank/ensureRawDataCsv.sh`, `setup/neo4jConstraintsAndIndexes.sh`,
      `src/algos/reports/calculateReportScores.sh`, `src/algos/reports/updateReportTypes.sh`,
      `src/cns/addMetricsCards.sh`, `src/manage/healthMonitor/neo4jCrashPatternDetector.sh`,
      `src/pipeline/stream/wot/updateNostrRelationships.sh`.

## Test infrastructure

- **Stack-free.** No Neo4j, no strfry, no network.
- The suite reads the file list from `git ls-files` run in the repository root, as story 16's sweep does. Where git
  is not available it fails with a message that says so, and does not pass by reading nothing.
- Registered in `test/registry.js` after story 13's suite.

## How to run

```
node test/unused-script-copies-deleted.test.js
```

## Verification

To be filled in when the suite is written: the run against the tree before the deletion (AC-1, AC-2 and AC-4 fail;
AC-3 and the control pass), then the run after.
