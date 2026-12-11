# Review of Story 15, delete the unused copies of scripts that pass a password

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-10
**Diff:** commit `d52c2cb09` (the deletion) and the story's share of `3e7c11893` (tests) and `e9540c3a0` (documents), over base `beeaf7dc8`.
**Story:** `engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.test-plan.md`
**ADR:** none
**Book:** none yet

## Verdict

**PASS.** All 13 files are copies that nothing starts, and the deletion breaks no caller, task, unit file or document. I found no reference to any of them that the story's search missed. The four findings are low: one sentence of the story is wrong about the tree, two limits of the suite's search are not written down, and the intake entries the story promises "at review" are still to be made. None blocks the merge. AC-5 is unticked and stays so until the coordinating session reads the registry run.

## Quality gates (run by the reviewer)

- [x] `node test/unused-script-copies-deleted.test.js`: **7 passed, 0 failed**, on a `git archive` copy of HEAD made into a one-commit repository (the suite needs `git ls-files`).
- [x] On a copy of the base the same suite reports 3 passed, 4 failed, as the test plan says.
- [x] `test/operations/lifecycle/tapestry-key-paths.test.js`: 20 passed on the copy of HEAD.
- [x] Mutations: 14 on the copy, both suites run for each. 12 killed, 2 survived. The table is at the end.
- [x] AC-6: `git diff --name-only beeaf7dc8..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [ ] Full `npm test` and `npm run gate:status`: not run. AC-5 is the coordinating session's.

## 1. Callers of the 13 files

I repeated the search on a copy of the base, where the 13 files still exist, and did not start from the story's result.

- **By name, over every tracked file** outside `engineering-team/` and `ledger/`, Markdown included. For the ten files whose name no live file shares, the only mentions are the files themselves and two bullets of `docs/PREFERENCES_AUDIT.md`, which the commit removes.
- **By path, for the three `src/algos/customers/calculateVerified…Counts.sh`.** Every mention of those three names in code is one of: `src/algos/customers/follows-mutes-reports/processFollowsMutesReports.sh:70,114,158` (the copies under `customers/follows-mutes-reports/`), `src/algos/follows-mutes-reports/processFollowsMutesReports.sh:75-77` (the owner-side ones), `src/manage/taskQueue/taskRegistry.json:936-993` (the copies under `customers/follows-mutes-reports/`), log-file names in `src/api/status/queries/calculation*.js`, comments in two read handlers, and `src/api/algos/verifiedFollowers/commands/generate.js:21`, which starts `src/algos/calculateVerifiedFollowerCounts.sh`, a path with no file on the base or after. Nothing names `algos/customers/calculateVerified`.
- **The task registry.** No `script`, `script_relative_path` or argument names a deleted file. `src/api/manage/commands/runTask.js:78` takes its path from the registry, so it can't be asked for one either.
- **`systemd/`, `docker/supervisord.conf`, the Dockerfile, `docker/entrypoint.sh`, `package.json`, `bin/`.** No mention.
- **Names built at run time.** I looked for a directory joined to a variable (`customers/$X.sh`, `reports/${X}`), for a suffix joined to a name (`$X-deprecated`, `$X_backup`), and for loops over a directory's scripts. The only globs and `find` commands that take in these files set the execute bit (finding 1). No code builds one of the 13 names.
- **What replaced them.** `ensureRawDataCsv.sh` is sourced by five scripts and none sources `initializeRawDataCsv.sh`. Each live counterpart in the story's table exists.

The line counts in the story's table are right: 43 lines of code name `cypher-shell` across the 13 files on the base.

## 2. The document edit

`docs/PREFERENCES_AUDIT.md` loses the two bullets that named five of the files, and its date changes. The paragraph they sat in still reads correctly: the "0.01" list keeps the live customer script and the "0.1" list keeps the owner-side ones. The two links the suite allows as broken were broken on the base, as the story says.

## 3. The acceptance criteria

- **AC-1 to AC-4 and AC-6** hold, each by the suite or by the check above.
- **AC-5** is unticked, and the story says it waits on the registry run. Leave it for the coordinating session.
- The story's status is "In Progress" and says what remains.

## Findings

### Low

1. **The story is wrong about how many `find` commands the tree has** (`engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.md:45-46`). It says the one `find … -name "*.sh"` is in `setup/configure-sudo-privileges.sh`. There is a second at `Dockerfile:120`, and `setup/install-pipeline.sh:18,29,35,59` runs `chmod +x` over `*.sh` globs. All of them only set the execute bit, so the conclusion stands.
   **Fix:** name the three places in that sentence.

2. **Two limits of the suite's search are not written down** (`test/unused-script-copies-deleted.test.js:19-33`, and the test plan's "Edge cases").
   - The three files whose names live files share are searched by `customers/<name>` only. A script inside `src/algos/customers/` that starts one by `"$SCRIPT_DIR/calculateVerifiedFollowerCounts.sh"` passes (D04).
   - A name built from parts passes (D12).
   AC-1 still fails if a deleted file comes back under its own name, so what slips through is a call to a file that is not there.
   **Fix:** add both to the test plan as known limits. No code change.

3. **A copy restored under a new name passes this suite** (D02). Story 16's suite catches it, because the file runs `cypher-shell` and is not one of the 54. That is enough; say so in the test plan so nobody later drops one suite thinking the other covers it.

4. **The intake entries are still to be written.** The story queues three things "when this story reaches review": the command in `src/api/algos/verifiedFollowers/commands/generate.js` that starts a missing script, the two links in `docs/PREFERENCES_AUDIT.md` that were broken before, and the other backup copies listed under "Out of scope" (the `.bak` and `.backup` copies of `createReconciliationQueue.js` among them, which still hold `-p` lines). `engineering-team/stories/_intake.md` has none of the three yet.
   **Fix:** the coordinating session adds them with the documents commit.

### Not findings

- `docs/CONFIGURATION.md:193-195` and `docs/PREFERENCES_AUDIT.md:113` name `calculateVerifiedFollowerCounts.sh` without a directory. They mean the live scripts.
- Stories, reviews and ledger notes that name the deleted files are left as written, which the story says and which is right for history.
- The seven uncalled scripts the story keeps are a product question, as it says. Story 16 fixes them like the rest.

## Public-repository check

The story, the test plan, the test and the commit message hold no person's name, no board id, no hosted name and no local path. The story describes the password as visible "on a command line" and names no way to read one.

## Mutations

14 mutations on a copy of HEAD, one at a time, each judged by the exit status of this suite and of story 16's suite.

| Id | Mutation | Result | Caught by |
|---|---|---|---|
| D01 | a deleted copy restored (`src/algos/reports/updateReportTypes-backup.sh`) | killed | AC-1; also story 16's suite |
| D02 | a deleted copy restored under a new name (`src/cns/addMetricsCards_old.sh`) | killed | story 16's suite only (finding 3) |
| D03 | a script starts a deleted path through a directory variable | killed | AC-2 |
| D04 | a script in the same folder starts a deleted copy by `"$SCRIPT_DIR/calculateVerifiedFollowerCounts.sh"` | survived | finding 2 |
| D05 | the task registry points `calculateVerifiedMuterCounts` at the deleted path | killed | AC-2, AC-3 |
| D06 | a live counterpart deleted (`src/cns/addMetricsCards.sh`) | killed | AC-3; also story 16's suite |
| D07 | `docs/PREFERENCES_AUDIT.md` gets its link to the deleted customer copy back | killed | AC-2, AC-4 |
| D08 | a JavaScript file runs `updateSingleNostrUser-deprecated.sh` | killed | AC-2 |
| D09 | a doc outside the history folders tells the operator to run `initializeRawDataCsv.sh` | killed | AC-2 |
| D10 | a systemd unit starts `neo4jCrashPatternDetector_broken.sh` | killed | AC-2 |
| D11 | the task registry points `calculateVerifiedFollowerCounts` at a file that does not exist | killed | AC-3 |
| D12 | a caller builds a deleted name from parts (`SUFFIX=-deprecated`, then `calculateReportScores$SUFFIX.sh`) | survived | finding 2 |
| D13 | `docs/PREFERENCES_AUDIT.md` gains a link under `src/` to a file that does not exist | killed | AC-4 |
| D14 | `docker/supervisord.conf` starts a deleted copy | killed | AC-2 |

## What I could not check

- The whole registry (AC-5).
- A running instance. Nothing here needs one: the story deletes files that no code starts.

## Fixes

Made on 2026-12-10. The suite still reports 7 passed, 0 failed; the findings were all documents.

The documents are in the commit that holds this file. The test-plan note for finding 3 went in with story 16's test commit, `5aa58c451`.

Rerun with the reviewer's mutation driver on a copy of the fixed branch: the 14 mutations give the same result, 12 killed and D04 and D12 surviving, now written down as known limits. D02 is still killed by story 16's suite.

| Finding | Change | Commit | Test |
|---|---|---|---|
| 1 | The story names the three places that take in `*.sh` by pattern: `setup/configure-sudo-privileges.sh`, `Dockerfile:120` and `setup/install-pipeline.sh:18,29,35,59`. It also says five scripts source `ensureRawDataCsv.sh`. | this commit | none |
| 2 | The test plan's "Known limits" lists a deleted copy started by `"$SCRIPT_DIR/<name>"` from inside `src/algos/customers/` (D04) and a name built from parts (D12). | this commit | none |
| 3 | The test plan's "Known limits" says a copy restored under a new name is caught by story 16's suite only. | `5aa58c451` | none |
| 4 | `engineering-team/stories/_intake.md` gains entries for `generate.js` starting a missing script, the two broken links in `docs/PREFERENCES_AUDIT.md`, and the other backup copies. The story's references point at that file. | this commit | none |

## Live check

Run by the coordinating session on 2026-12-10, with story 16's check (see that review). The 13 deleted files are
not in the branch's `src/` or `setup/`, which were mounted over an existing image built from `staging`. The image
booted, its Neo4j answered, and the setup script and the follower script both ran to exit 0, as they do with
`staging`'s files. This shows the image runs without the 13 files on the paths exercised; it is not a search of every
path, which the caller search in the story covers.
