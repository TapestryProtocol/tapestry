# Story 15: Delete the unused copies of scripts that pass a password

**Status:** Done
**Created:** 2026-12-10
**Type:** Security fix
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** story 13's "Out of scope", which listed 67 shell scripts that pass `-p` to `cypher-shell` and said
"several are backups or deprecated copies that should be deleted first"

## Background

Story 13 moved the JavaScript's `cypher-shell` calls to one helper and left the shell scripts for a follow-up. Of the
67 scripts on its list, 13 are copies that nothing runs: backups, deprecated versions, one marked broken, and four
older versions of scripts that have since moved. Each still holds `cypher-shell -u … -p "$NEO4J_PASSWORD"` lines, 43
in all. Fixing a file nobody runs is work with no effect, and leaving it means the next search for `-p` finds it
again. This story deletes the 13. Story 16 fixes the 54 that stay.

### The 13 files

| File | Why it is a copy | `cypher-shell` lines |
|---|---|---|
| `setup/neo4jConstraintsAndIndexes_backup_tooManyIndexes.sh` | backup of `setup/neo4jConstraintsAndIndexes.sh` | 6 |
| `src/algos/customers/calculateVerifiedFollowerCounts.sh` | older version of `src/algos/customers/follows-mutes-reports/calculateVerifiedFollowerCounts.sh` | 3 |
| `src/algos/customers/calculateVerifiedMuterCounts.sh` | older version of the file of the same name under `follows-mutes-reports/` | 3 |
| `src/algos/customers/calculateVerifiedReporterCounts.sh` | older version of the file of the same name under `follows-mutes-reports/` | 3 |
| `src/algos/customers/personalizedGrapeRank/initializeRawDataCsv.sh` | replaced by `src/algos/personalizedGrapeRank/ensureRawDataCsv.sh` | 4 |
| `src/algos/reports/calculateGrapeRankReportScores-deprecated.sh` | deprecated by name | 1 |
| `src/algos/reports/calculateReportScores-deprecated.sh` | deprecated version of `calculateReportScores.sh` | 5 |
| `src/algos/reports/calculateVerifiedReportCounts-deprecated.sh` | deprecated by name | 1 |
| `src/algos/reports/updateReportTypes-backup.sh` | backup of `updateReportTypes.sh` | 4 |
| `src/cns/addMetricsCards_backup_maybeWorksButSlow.sh` | backup of `addMetricsCards.sh` | 2 |
| `src/manage/healthMonitor/neo4jCrashPatternDetector_broken.sh` | broken copy of `neo4jCrashPatternDetector.sh` | 1 |
| `src/pipeline/stream/wot/updateNostrRelationships-backup.sh` | backup of `updateNostrRelationships.sh` | 5 |
| `src/pipeline/stream/wot/updateSingleNostrUser-deprecated.sh` | deprecated by name | 5 |

The counts are lines of code that name `cypher-shell`, on `staging` on 2026-12-10.

### The caller search

For each file, every git-tracked file that is not Markdown was searched for the file's name without `.sh` and for its
path (2026-12-10, on `staging`). That covers the JavaScript that starts scripts (`exec`, `execSync`, `spawn`), the
task registry (`src/manage/taskQueue/taskRegistry.json`), the unit files under `systemd/`, `docker/supervisord.conf`,
the Dockerfile, the entrypoint, and every other shell script. The repository holds no crontab file. No script is
started by a loop over a directory's `*.sh` files. Three places take in `*.sh` files by pattern, and each only sets
the execute bit: a `find … -name "*.sh"` in `setup/configure-sudo-privileges.sh`, another at `Dockerfile:120`, and the
`chmod +x` globs at `setup/install-pipeline.sh:18,29,35,59`.

What the search found:

- **Ten files: no mention outside Markdown.** The nine named `_backup_`, `-backup`, `-deprecated` or `_broken`, and
  `initializeRawDataCsv.sh`.
- **`initializeRawDataCsv.sh`.** The review of `community-reference` story 12 called it orphan dead code and
  recommended deleting it. `ensureRawDataCsv.sh` does its job and is sourced by five scripts.
- **The three `src/algos/customers/calculateVerified…Counts.sh`.** Their names are shared with live scripts, so the
  search was by path. The task registry and `src/algos/customers/follows-mutes-reports/processFollowsMutesReports.sh`
  start only the versions under `customers/follows-mutes-reports/`. The owner-side
  `src/algos/follows-mutes-reports/processFollowsMutesReports.sh` starts only the versions under
  `src/algos/follows-mutes-reports/`. Nothing names the path `src/algos/customers/calculateVerified…`.
- **One near miss.** `src/api/algos/verifiedFollowers/commands/generate.js` starts
  `src/algos/calculateVerifiedFollowerCounts.sh`, a path that does not exist today. It is no caller of the deleted
  files, and this story does not change it. It is queued in `engineering-team/stories/_intake.md` as a broken
  command.
- **One test knows the copies by a pattern.** `test/operations/lifecycle/tapestry-key-paths.test.js`
  skips files whose names match a "copy" pattern. With the files gone the pattern matches fewer files and the test
  passes as before.

## User-facing description

As the owner of a Brainstorm instance, I want the scripts that nothing runs removed from the code, so that every
script that handles my Neo4j password is one the instance uses and one that gets fixed.

## The change

- **Delete the 13 files** with `git rm`.
- **`docs/PREFERENCES_AUDIT.md`** names five of them as places where a cutoff is hardcoded: the bullet near line 204
  links to `src/algos/customers/calculateVerifiedFollowerCounts.sh` "and Reporter / Muter counterparts", and the
  bullet near line 221 names `calculateReportScores-deprecated` and `calculateVerifiedReportCounts-deprecated`.
  Both bullets are removed, since the audit lists where a value lives and these places are gone. The link in the
  first would break otherwise. The document's "Last updated" line gets the date of the edit.
- **History stays as written.** Stories, ADRs, reviews and audits under `engineering-team/`, and the notes under
  `ledger/`, name some of these files. They record what was true when they were written and are not edited. Story
  13's list of 67 is one of them.
- **No other file changes.** No task or script is edited, because none refers to the deleted files.

## Acceptance criteria

- [x] **AC-1 The 13 files are gone.** None of the paths in the table exists in the tree, and `git ls-files` lists
      none of them.
- [x] **AC-2 Nothing that runs refers to them.** No git-tracked file outside `engineering-team/` and `ledger/`
      holds the path of a deleted file. For the ten with a name no live file shares, no such file holds the name
      either.
- [x] **AC-3 The files they copied are still there.** Each live counterpart named in the table exists, and the task
      registry's `script` entry for each of `calculateVerifiedFollowerCounts`, `calculateVerifiedMuterCounts` and
      `calculateVerifiedReporterCounts` names a file that exists.
- [x] **AC-4 The docs name no deleted file.** `docs/PREFERENCES_AUDIT.md` holds neither
      `src/algos/customers/calculateVerifiedFollowerCounts.sh` nor a name ending in `-deprecated`, and every relative
      link in it that points under `src/` points at a file that exists.
- [x] **AC-5 The test gate is as it was.** Every suite that passed on the base passes after the deletion, read with
      `npm run gate:status`.
- [x] **AC-6 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Where the code differs

- **AC-4 and two links broken before this story.** `docs/PREFERENCES_AUDIT.md` also links to
  `../src/algos/personalizedGrapeRank/personalizedGrapeRank.sh` and
  `../src/concept-graph/deprecated-parameters/defaults.json`, neither of which exists on the base. They are not among
  the 13, so this story leaves them as they are. The suite allows each by its path and fails if one is repaired or
  removed. Repairing them is queued in `engineering-team/stories/_intake.md`.

## Test evidence

- `node test/unused-script-copies-deleted.test.js`: 3 passed, 4 failed before the deletion (AC-1, both AC-2 cases,
  AC-4); 7 passed, 0 failed after (2026-12-10).
- `test/operations/lifecycle/tapestry-key-paths.test.js` passes after (20 passed).
- AC-6: `git diff --name-only` against the base names nothing under the protected paths.
- AC-5: the registry run, read with `npm run gate:status` (record `20261210T225252Z-58352-f4e9`), is described under story 16's AC-8:
  every suite that passed on the base passes.

## Scripts with no caller that are kept

The same search found seven more scripts that nothing starts. They are kept, and story 16 fixes them, because each is
a tool or a variant with no newer version beside it:

| File | Why it is kept |
|---|---|
| `src/algos/calculateHopsGDS.sh` | a second way to compute hops; BIBLE.md says it is retained for reference |
| `src/algos/customers/personalizedGrapeRank/debugApocStall.sh` | run by hand to look at a stalled APOC job |
| `src/algos/customers/personalizedGrapeRank/recoverApocStall.sh` | run by hand to end one |
| `src/algos/importedGrapeRankEngine/calculatePersonalizedGrapeRank.sh` | the driver for the imported engine, an alternative to the built-in one |
| `src/manage/concept-graph/setup.sh` | named by `tapestry-key-paths.test.js` as a file nothing runs; that test checks nothing refers to it |
| `src/manage/concept-graph/batchTransfer.sh` | the same |
| `src/pipeline/batch/processNostrEvents.sh` | no caller found by name; `tapestry-key-paths.test.js` lists it among the files that make nodes |

Whether any of the seven should go is a product question and not part of a security fix.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **Other backups that run no `cypher-shell`.** The tree holds more copies: `src/manage/processAllTasks_backup.sh`,
  `src/manage/healthMonitor/taskWatchdog_backup.sh`, `src/manage/monitor/monitor_deprecated.sh`,
  `src/manage/negentropySync/syncWoT_broken.sh`, `src/pipeline/stream/wot/processWotQueue-backup.sh`,
  `src/algos/customers/processAllActiveCustomers_copy.sh`, `src/algos/customers/processAllActiveCustomers_deprecated.sh`,
  `setup/brainstorm-node-wrapper_backup-works.sh`, `setup/setup-nginx-deprecated.sh`, and the `.bak` and `.backup`
  copies of `createReconciliationQueue.js`. None of the shell copies starts `cypher-shell`, so none puts a password
  on a command line. Deleting them is tidying, queued in `engineering-team/stories/_intake.md`. The two `createReconciliationQueue.js`
  copies do hold `-p` lines; they are not code that Node or bash can be asked to run by name, story 13's scan skips
  them by extension, and they are queued with the rest.
- **The seven kept scripts** above.
- **`src/api/algos/verifiedFollowers/commands/generate.js`**, which starts a script that does not exist.
- **Anything under the protected paths** in AC-6.

## Open questions

None.

## Phase path

Security fix, Standard strictness: Planning → Architecture → Test Design → Implementation → Review. Architecture
writes no ADR: the story deletes files and decides nothing that could go another way.

## Linked artifacts

- Test plan: `engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.test-plan.md`
- Next: `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.md`
