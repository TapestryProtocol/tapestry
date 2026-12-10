# Review: Story 6 — describe-node's store check looks at the run, not at the developer's home folder

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` (HEAD `ebeb6789d`). Five commits: story `146d691b3`, ADR `c16fed873`, failing guard suite `7a48f8ed3`, implementation `89ce43b90`, evidence `ebeb6789d`.

## Quality gates (run by reviewer, not trusted)

This machine never runs the full `npm test`, because its local container is a live instance. Every run below went through a wrapper that:
- puts stub `curl` and `docker` first on `PATH`;
- points `BRAINSTORM_CONF_PATH` at a dead conf;
- uses dead endpoints;
- unsets `TAPESTRY_CONTAINER`.

- [x] **The scoped gate**, through the repo's engine (`runGate`), with the Implementer's entries:
  - every suite under `test/operations/` (`operations.test.js`, expanded to 150 files, the guard among them);
  - `harness-lint`, `session-start`, `ledger-row-ids`, `rollup-scanners`, `suite-env-changes` and `firmware-nodes-hold-their-concepts-keys`.

  `npm run gate:status -- --run 20261210T051233Z-84493-cdf1` (record path omitted):
  `20261210T051233Z-84493-cdf1 [dn6-review] started 2026-12-10T05:12:33.408Z on ebeb6789 — PASS, exit 0, 2343 passed, 0 failed, 20 skipped, 157/157 suites`

  - `describe-node` passed 18 of 18, and `describe-node-store-check` 3 of 3.
  - The 20 skips are the live suites, as the story says.
  - The counts match the Implementer's record, `20261210T044909Z-78750-7f30`.
- [x] **The guard alone:** 3 passed, 0 failed.
- [x] **describe-node with this machine's real home folder,** which holds `~/.tapestry/lmdb`: 18 passed, 0 failed.
  - I read that store's files with `lstat` only (`snapshot.js`), before the suite, after it, and after the gate.
  - All three snapshots are the same: `data.mdb` and `lock.mdb`, with the same sizes and modification times.
- [x] **E1, E2 and E3 reproduced** with `run-e.sh <E> review`, each with a fresh temporary home folder:
  - E1: 16 passed. DN13 and DN18 fail, each with `describe-node opened a store other than the one the run was given (<tmp>/describe-node-<main|longref>-…/lmdb): .tapestry/lmdb`. The preload opened 5 stores.
  - E2: 18 of 18, store unchanged.
  - E3: 18 of 18.
- [x] **The "before the fix" column,** run from a scratch copy of `describe-node.test.js` at `c16fed873`, with only its helper paths made absolute:
  - under E1's conditions: 18 of 18, with five stores opened and none seen;
  - under E2's conditions: 16 passed, DN13 and DN18 failed, the store unchanged.
- [x] **My isolation runs** (Blocking 1). Each run used a variant of E1's preload that opens the store only in the runs I chose:

  | The store opened only in | Result |
  |---|---|
  | the seed's folder (`describe-node-XXXXXX`) | 16 passed. DN13 and DN18 fail, with E1's exact messages |
  | MAIN's run (`describe-node-main-`) | 17 passed. Only DN13 fails, naming `.tapestry/lmdb` |
  | the long-ref run (`describe-node-longref-`) | 17 passed. Only DN18 fails, naming `.tapestry/lmdb` |

- [x] **`bash scripts/harness-lint.sh`** at `ebeb6789d`: `harness-lint: clean (0 violations)`.
- [ ] **The whole registry** is not run here. CI's stack-free job runs it on the pull request.
- [x] _Playwright: not applicable._
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._

My scripts and logs are in the session scratchpad. Only the three `run-e.sh` logs are in the worktree's git-ignored `tmp/dn-store-check/`, as `E1-review.log`, `E2-review.log` and `E3-review.log`. The working tree was clean after every run.

## Spec adherence
- [x] **AC1, a store already in the home folder.** The suite reads no home folder now: SC3's scan finds no `homedir` and no `process.env.HOME` in it. 18 of 18 passed with the real home folder and under E2, and the store was unchanged both times.
  - In the suite's own process, the only code that opens a store is `test/helpers/propertyGraph.js:211`, and it runs in a child started with `childEnv`.
- [~] **AC2, the check catches a store the run makes.** The check does catch it: my MAIN-only and long-ref-only runs fail DN13 alone and DN18 alone, each naming the store. But the recorded end-to-end proof, E1, doesn't show this (Blocking 1). Its failure message can also blame describe-node for a store it didn't open (Blocking 2).
- [x] **AC3, a clean machine.** E3 gives 18 of 18.
- [x] **AC4, only the check changes.** In `describe-node.test.js`, the diff:
  - replaces DN18's and DN13's `os.homedir()` lines with the `strayStores` assertion;
  - adds `file` to DN13's destructuring of `mainRun()`.

  Nothing else in either test changes, no other test changes, and nothing under `src/` changes.
- [x] **AC5, the record is closed.** Ledger row `2026-12-09-describe-node-home-lmdb-absence-check` is DONE, with the cause and the fix. Its last bullet repeats E1's claim (Blocking 1).
- [x] No criterion is silently dropped.
- [x] No behaviour is added that isn't in the story.

> **Test-deliverable story, the carve-out (`templates/adr.md`).** `git log origin/staging..HEAD -- test/operations/graph/describe-node-store-check.test.js` lists only `7a48f8ed3`, the Phase 3 commit. Phase 4 changed only `graphOpsSuite.js` and `describe-node.test.js`, the files under repair.

## ADR adherence
- [x] **Decision 1:** `strayStores(dir)` is at `test/helpers/graphOpsSuite.js:80–90` and is exported. It:
  - lists folders by `readdirSync` with file types;
  - excludes only `rel === 'lmdb'`;
  - follows no link, since a link's `Dirent` isn't a directory;
  - sorts its answer;
  - throws `ENOENT`, naming the folder, when the folder is missing.
- [x] **Decision 2:** DN13 checks `path.dirname(file)` of `mainRun()` and DN18 that of its `copyOf('describe-node-longref-')`, as specified.
- [x] **Decision 3:** SC1 to SC3 are there. The test plan records that the real store moved from SC1 to SC2, and the change is sound.
- [ ] **Decision 4, Consequences:** E1 isn't the AC2 proof the ADR says it is, and "the seed's runs aren't checked" is wrong (Blocking 1 and 2).
- [x] **The ADR's Context claims hold.** I checked:
  - `childEnv` at `:43`, with `BRAINSTORM_BASE_DIR` at `:57`, `TAPESTRY_LMDB_PATH` at `:58` and `HOME` at `:68`;
  - `storePath` at `tapestry-store.js:50` and `legacyPath` at `:60`, which reads `process.env.HOME`;
  - `moveLegacy` running only when `TAPESTRY_LMDB_PATH` is unset, so it never runs in a child of the suite;
  - `lmdb` writing `data.mdb` and `lock.mdb` into a folder path.
- [x] No new dependencies.

## Concept-graph integrity
- [x] No concept handles are touched.
- [x] **Firmware reinstall:** not needed. No concept definition changes and nothing under `src/` changes.
- [x] **Orienting via `/summaries`:** not applicable. The change is test infrastructure.

## Things tests can't catch
- [x] **No secrets.** I checked the story, the test plan, the ADR and the ledger row for hostnames, usernames, home-folder paths and keys, and found none.
- [x] **No debug logging, and no commented-out code.**
- [ ] **Edge cases.** The run's folder also holds the seed's copied files, and the records and the message don't allow for that (Blocking 1 and 2). Three smaller blind spots are listed below (Non-blocking 1 to 3).
- [x] **Concurrency.** Each run has its own temporary folder, and `strayStores` reads after the run's child has exited.
- [x] **Security.** No input boundary. The helper reads names only.

## House rules check
- [x] **Concept Graph API authority:** not applicable.
- [x] **No new tooling.** No lint, typecheck or build tooling is added.

## Product-guide adherence
Not applicable. The story doesn't trace to a PRD.

## Findings

### Blocking

1. **E1 doesn't prove AC2, though the records say it does.**
   - **Where:** `test/operations/graph/describe-node.test.js:103–108` (`copyOf`). The claims are at:
     - story `:93`, the Evidence table's E1 row;
     - test plan `:21`, the coverage map's "AC2, end to end", and `:61`;
     - ADR `:108`, "E1 (AC2)", and `:113`;
     - ledger row `:11`: "With every run opening a store in its own home folder, DN13 and DN18 fail and name it".
   - **Why E1 can't tell:** `copyOf` copies the seed's whole folder into each run's folder before the run. The seed's own runs are children started with `childEnv(seedDir)`, so E1's preload makes a store at the seed's `.tapestry/lmdb` too, and `cpSync` carries it into MAIN's and the long-ref run's folders.
   - **What I ran:** with the store opened only in the seed's folder, the suite gives E1's exact result: 16 passed, and DN13 and DN18 fail with the same two messages. So E1 would look the same if neither run that DN13 and DN18 check had opened anything.
   - **The property does hold.** Opened only in MAIN's run, DN13 alone fails. Opened only in the long-ref run, DN18 alone fails. Each names `.tapestry/lmdb`.
   - **Why it blocks:** this story exists because a check looked as if it proved something and didn't. Its own end-to-end proof shouldn't repeat that.
   - **Asked change:**
     - Record, as AC2's end-to-end evidence, runs in which only the runs DN13 and DN18 make open the store: one run for each, or an equivalent.
     - Say in the story's Evidence, the test plan and ADR Decision 4 what E1 does show (the old check missed every store) and what it doesn't.
     - Correct the ledger row's last bullet to match.

2. **A store from the seed's runs is checked after all, and the message blames describe-node for it.**
   - **Where:** `test/operations/graph/describe-node.test.js:444` and `:531` (the message); ADR `:122` ("Not covered: … the seed's runs aren't checked"); test plan `:35` ("E1 shows them; they aren't asserted").
   - **What happens:** through `copyOf`, any store the seed's runs leave in the seed's folder fails DN13 and DN18. The message then reads `describe-node opened a store other than the one the run was given`. The seed's runs are the graph writes that build the seed (create-concept, add-property, create-element, enumerate and others), never describe-node, so that sentence can be false.
   - **Why it matters:** the story's Out of scope says such a find "is a new bug, with its own row". This message would point that row at describe-node.
   - **Asked change:**
     - Make the message true in both cases. Either say the run's folder holds a store other than the one it was given, which the seed's copy may have brought, or check the seed's folder as well and say which run the store came from.
     - Correct the ADR's Consequences line by an amendment, and the test plan's edge case to match.

### Non-blocking

1. **`test/operations/graph/describe-node-store-check.test.js:142–144` (SC3)** only checks that each test's body calls `strayStores(`. It pins neither the argument (`path.dirname(file)`) nor the `stray.length === 0` assertion.
   - DN13 pointed at a fresh temporary folder, or with its assertion weakened, would pass SC3 and pass itself. E1 and E2 are outside the gate, by the owner's choice at the ADR gate, so nothing else would catch it.
   - Optional: SC3 also matches `strayStores(path.dirname(file))` and the empty-list assertion.
2. **`test/helpers/graphOpsSuite.js:80–90`** finds only the folder form of an LMDB store.
   - `lmdb` opens a path with an extension as a file pair. The lmdb build that the worktree's `require.resolve` loads (`dist/index.cjs:2839`) sets `noSubdir: Boolean(extension)`. Probe: a real store opened at `<dir>/.tapestry/store.mdb` made `store.mdb` and `store.mdb-lock`, and `strayStores` answered `[]`.
   - The store code's paths have no extension, so nothing is exposed today.
   - Optional: say in the helper's comment that it sees only folder stores.
3. **`test/helpers/graphOpsSuite.js:85`** reports a store opened at the run's folder itself (at `BRAINSTORM_BASE_DIR`) as `''`. The check fails correctly, but the message ends `…/lmdb): `, with no name after it (probe).
   - Optional: report it as `.`.
4. **The new check gives up the one place the old check could see.**
   - A child that took its home folder from the password database (`os.userInfo().homedir`) instead of `HOME` would open the developer's real store. On a clean machine the old check caught that; the new check never looks there.
   - Nothing does this today, since the store reads `process.env.HOME`. Even so, the ADR's "The old check couldn't either" (`:64`) and the story's "They protect nothing" (`:27`) are a little too strong.
   - Optional: say so in a sentence in the ADR's Consequences, beside "The developer's store is never read".

### Harness friction
1. None.

## Verdict
**CHANGES_REQUESTED**

The code change is right, and the gate passes:
- the check reads each run's folder, and no longer the home folder of the suite's process;
- the real home folder's store no longer turns the suite red, and its files are untouched;
- with this branch's code, a store opened by MAIN's run or by the long-ref run fails DN13 or DN18, and names the store.

What blocks is the record and the message. E1 is the end-to-end proof that the story, the test plan, the ADR and the ledger row all cite for AC2, and it is confounded by `copyOf`: it gives the same result when neither checked run opens anything. The same copy makes DN13's and DN18's message blame describe-node for stores the seed's graph writes made, and the ADR says the opposite of what happens. Both fixes are small: isolating runs in the Evidence, a truthful message, and an ADR amendment to Consequences and Decision 4.
