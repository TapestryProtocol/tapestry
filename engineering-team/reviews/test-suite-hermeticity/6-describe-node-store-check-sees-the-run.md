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

---

## Round 2

**Date:** 2026-12-10
**Diff:** `git diff b97e49d51..HEAD` (HEAD `ea78ec827`). Six commits since round 1:
- `7a04f0355`, the story links this review;
- `1a1e13f80`, ADR 0004 Amendment 1, for the owner to ratify at this gate;
- `3cb6378ed`, the guard's new cases, committed failing;
- `92de63445`, the code fixes;
- `2b3cf23f9` and `ea78ec827`, the records.

### Quality gates (run by reviewer, not trusted)

The same wrapper as round 1: stub `curl` and `docker` first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints, and `TAPESTRY_CONTAINER` unset.

- [x] **The scoped gate** on HEAD, with round 1's 157 suites:
  `20261210T062113Z-62722-e3ec [dn6-review2] started 2026-12-10T06:21:13.009Z on ea78ec82 — PASS, exit 0, 2343 passed, 0 failed, 20 skipped, 157/157 suites`
  - `describe-node` passed 18 of 18, and `describe-node-store-check` 3 of 3.
  - The Implementer's cited record reads back the same: `20261210T061225Z-93040-8633 [dn6-r1-fixes] … on 2b3cf23f — PASS, exit 0, 2343 passed, 0 failed, 20 skipped, 157/157 suites`.
- [x] **The guard at HEAD:** 3 of 3.
- [x] **The guard committed failing.** I extracted `test/` and `src/` at `3cb6378ed` into the scratchpad. That commit's helper and describe-node suite are round 1's, byte for byte. The guard gave 0 passed, 3 failed, with the three messages the test plan quotes.
- [x] **describe-node with the real home folder:** 18 of 18.
  - I took `lstat` snapshots of `~/.tapestry/lmdb` before this round, after the suite, and after the gate.
  - All are the same as round 1's first snapshot.
- [x] **`run-e.sh` under the label `review2`,** each with a fresh temporary home folder:

  | Run | Stores opened | Result |
  |---|---|---|
  | E1 | five folders | 16 passed. DN13 and DN18 fail, each naming the seed's runs |
  | E1-seed | the seed's folder | 16 passed. DN13 and DN18 fail, each naming the seed's runs |
  | E1-main | MAIN's run's folder | 17 passed. DN13 alone fails: `MAIN's run opened a store other than the one it was given (<tmp>/describe-node-main-…/lmdb): .tapestry/lmdb` |
  | E1-longref | the long-ref run's folder | 17 passed. DN18 alone fails: `the long-ref run opened a store … : .tapestry/lmdb` |
  | E2 | none; the home folder already holds one | 18 of 18; that store unchanged |
  | E3 | none | 18 of 18 |

- [x] **The three isolating runs again, with my own round-1 preload** rather than the repo's: the same results, with the same messages.
- [x] **`bash scripts/harness-lint.sh`** at `ea78ec827`: `harness-lint: clean (0 violations)`.
- [x] **Probes** (R2-B1, R2-N1), all in temporary folders and on scratch copies, never the worktree.
- [ ] **The whole registry** is not run here. CI's stack-free job runs it on the pull request.

### The carve-out

- `git show --stat` shows that only `3cb6378ed`, the Test Design commit, touches the guard suite.
- `92de63445` touches only `test/helpers/graphOpsSuite.js` and `test/operations/graph/describe-node.test.js`.
- No `test/` or `src/` file changes after `92de63445`.

### Round 1's findings, checked

| Round 1 | What landed | Checked by | Now |
|---|---|---|---|
| **Blocking 1:** E1 didn't prove AC2 | E1-main and E1-longref are AC2's proof (Amendment 1.6, story Evidence, test plan, ledger row). E1's row is annotated with what it shows | `run-e.sh` and my own preload: each fails only its own test, naming its run | **Resolved** |
| **Blocking 2:** the seed's stores, blamed on describe-node | `assertNoStrayStores(file, who)` checks the seed's folder, then the run's (`describe-node.test.js:113–120`). Messages name the seed's runs, `MAIN's run` or `the long-ref run`. Amendment 1.1 and 1.2 | E1-seed and E1 name the seed's runs. E1-main and E1-longref name their runs | **Resolved.** The ADR's Out of scope was missed (R2-N4) |
| **Non-blocking 1:** SC3 didn't pin the folder or the assertion | SC3 pins where each test's `file` comes from, the call, and the order of the two checks | Mutations on a scratch copy: a fresh folder passed to `assertNoStrayStores` is caught. Two other mutations aren't | **Partly** (R2-N1) |
| **Non-blocking 2:** file-form stores unseen | `strayStores` names files ending in `.mdb`, other than `data.mdb` and `lock.mdb` | Probe with four extensions | **Partly, and with a false claim** (R2-B1) |
| **Non-blocking 3:** a store at the folder itself named `''` | Named `.` (`graphOpsSuite.js:85`). SC1 covers it | SC1 | **Resolved** |
| **Non-blocking 4:** what the old check could see | Amendment 1.7. The story's `:27` now says "almost nothing", with the reason. The ledger row says "whatever a run did in its own folder" | Read against `tapestry-store.js:60–63` | **Resolved** |

### The new code, audited

- **`assertNoStrayStores`** (`describe-node.test.js:109–120`):
  - It checks the seed's folder, `path.dirname((await seed()).file)`, before the run's. The seed is memoised, and no process runs in the seed's folder after the seed is made. So a clean seed folder means the copy brought nothing, and a store in the run's folder was made in that run.
  - "`who` is the run, not the operation" holds:
    - MAIN's run also calls list-relationships, history and the operations list;
    - DN18's run makes only two describe-node requests.
- **`strayStores`** (`graphOpsSuite.js:81–94`):
  - The `'.'` name is right.
  - A file named `*.mdb` inside the run's own `lmdb` folder is now flagged (SC1 `lmdb/extra.mdb`). That is right, since lmdb writes only `data.mdb` and `lock.mdb` there.
  - No false red: E2, E3, the real-home run and the gate all pass.
- **The records' new claims** I checked and found true:
  - the E1, E1-seed, E1-main, E1-longref, E2 and E3 rows;
  - "the reviewer's E1-seed run failed DN13 and DN18 with 'describe-node opened a store…'";
  - the guard's committed-failing output;
  - the gate record;
  - Amendment 1.1's account of what MAIN's run calls.

### Findings (round 2)

#### Blocking

1. **R2-B1 — The file-pair fix rests on a false fact about lmdb, and the records claim more than the helper sees.**
   - **The claim:** ADR Amendment 1.3 (`0004-…md:168`) says "`lmdb` opens a path with an extension as two files, `<name>.mdb` and `<name>.mdb-lock`". The helper's comment (`test/helpers/graphOpsSuite.js:76–77`) says the same.
   - **What lmdb does:** it keeps any path with an extension as `<path>` and `<path>-lock`, whatever the extension. Probe, with the repo's `lmdb`, a real store opened at each of four paths:
     - `a.mdb`, `b.db`, `c.lmdb` and `d.json` made `a.mdb`/`a.mdb-lock`, `b.db`/`b.db-lock`, `c.lmdb`/`c.lmdb-lock` and `d.json`/`d.json-lock`;
     - `strayStores` answered `[".tapestry/a.mdb"]` and missed the other three.
   - **The overclaims:** the ledger row (`:10`) says `strayStores` "lists every LMDB store … as a folder or as a file pair", and Amendment 1.5 says SC2 ties the rule "to what the repo's `lmdb` really writes". It does so only for `.mdb`.
   - **Why it blocks:** the owner ratifies Amendment 1 at this gate, and a ratified ADR shouldn't state a false fact about the library. Consequences also offers `strayStores` to other suites, so the overclaim can be relied on. My round-1 example used a `.mdb` path, and the claim generalised from it. Workflow rule 10 says to check that kind of claim fresh, and it doesn't hold.
   - **Asked change:** pick one, amend the ADR to match, and ratify at the next gate.
     - **(a)** Name every file `X` that has a sibling `X-lock`, which is lmdb's own lock-file naming. The Tester first adds a non-`.mdb` pair to SC1, and opens one in SC2, under the carve-out.
     - **(b)** Keep `.mdb` only, and say so wherever coverage is stated: Amendment 1.3 and 1.5, the helper's comment, the ledger row's "as a folder or as a file pair", and SC2's title.

#### Non-blocking

1. **R2-N1 — SC3 still lets the run's check be emptied** (`test/operations/graph/describe-node-store-check.test.js:188–191`). Mutations on a scratch copy of describe-node's suite, with HEAD's guard:
   - **M1,** `const stray = S.strayStores(seedDir);` instead of `(runDir)`: 3 of 3 pass. `path.dirname(file)` still appears between the two calls, so `:189` is satisfied, though the run's folder is never read. Its message says "its second S.strayStores call is on the run's folder", which overstates what it checks.
   - **M2,** `assert(stray.length === 0 || true, …)`: 3 of 3 pass, since `:190` only counts `.length === 0`.
   - **M3,** DN13 passing a fresh folder's file: SC3 fails. That case is caught.

   Optional: match `S.strayStores(runDir)` with `runDir = path.dirname(file)`, and `assert(stray.length === 0,` as whole expressions. This is the guard's to change.
2. **R2-N2 — The story's Deviations now contradict the code.** `6-…md:72` says DN13 and DN18 call `S.strayStores` "in their own bodies … rather than through a helper local to the suite". Since Amendment 1.1 they go through `assertNoStrayStores`, a helper local to the suite. Ask: update or strike that line, citing Amendment 1.1.
3. **R2-N3 — "failed 0 of 3" says the opposite of what happened.** `6-…md:110`: the guard at `3cb6378ed` passed 0 and failed 3. Ask: "passed 0 of 3" or "failed 3 of 3".
4. **R2-N4 — The ADR's Out of scope still lists the seed's runs** as unchecked (`0004-…md:154`). Amendment 1.2 corrected only Consequences. Ask: annotate it as Consequences was.
5. **R2-N5 — The test plan's AC4 row** (`6-…test-plan.md:24`) still says only DN13's and DN18's lines and DN13's `file` change. The suite now also gains `assertNoStrayStores`. Ask: add it.

#### Harness friction
1. None.

### Verdict (round 2)
**CHANGES_REQUESTED**

Both round-1 blocking findings are fixed and proved:
- E1-main and E1-longref isolate each run;
- the seed's folder is checked first, and each message names whose run opened the store;
- the gate, the guard, E1 to E3 and the real-home run all pass or fail as the records say.

One blocking finding remains, R2-B1. It is new in round 2, from the response to round 1's Non-blocking 2: Amendment 1.3, which the owner is being asked to ratify, states a false fact about how lmdb names a file-form store, and the helper sees only one extension of it. Either fix is small. The five non-blocking findings are wording and one guard gap.

---

## Round 3

**Date:** 2026-12-10
**Diff:** `git diff 19011f020..HEAD` (HEAD `948a51853`). Five commits since round 2:
- `b9a262bb3`, ADR 0004 Amendment 2. The owner ratifies Amendments 1 and 2 at this gate;
- `12add0017`, the guard's new cases, committed failing;
- `8e6b36c37`, the `strayStores` fix;
- `3e67f7297` and `948a51853`, the records.

### Quality gates (run by reviewer, not trusted)

The same wrapper as rounds 1 and 2.

- [x] **The scoped gate** on HEAD, with the same 157 suites:
  `20261210T143540Z-29423-f980 [dn6-review3] started 2026-12-10T14:35:40.308Z on 948a5185 — PASS, exit 0, 2344 passed, 0 failed, 20 skipped, 157/157 suites`
  - `describe-node` passed 18 of 18, and `describe-node-store-check` 4 of 4. The one test more than in round 2 is SC4.
  - The Implementer's cited record reads back the same: `20261210T142744Z-54145-307a [dn6-r2-fixes] … on 3e67f729 — PASS, exit 0, 2344 passed, 0 failed, 20 skipped, 157/157 suites`.
- [x] **The guard at HEAD:** 4 of 4.
- [x] **The guard committed failing.** I extracted `test/` and `src/` at `12add0017`, whose helper and describe-node suite are round 2's, byte for byte. The guard gave 1 passed, 3 failed: SC1, SC2 and SC4 failed, each with the message the test plan quotes, and SC3 passed.
- [x] **describe-node with the real home folder:** 18 of 18.
  - I took `lstat` snapshots of `~/.tapestry/lmdb` before this round, after the suite, and after the gate.
  - All are the same as round 1's first snapshot.
- [x] **`run-e.sh` under the label `review3`,** each with a fresh temporary home folder:
  - E1: DN13 and DN18 fail, naming the seed's runs;
  - E1-seed: the same;
  - E1-main: DN13 alone fails, naming MAIN's run;
  - E1-longref: DN18 alone fails, naming the long-ref run;
  - E2: 18 of 18, with the store unchanged;
  - E3: 18 of 18.
- [x] **The lmdb probe** (below) and **my own mutants** of describe-node's suite (below), all on scratch copies and in temporary folders.
- [x] **`bash scripts/harness-lint.sh`** at `948a51853`: `harness-lint: clean (0 violations)`.
- [ ] **The whole registry** is not run here. CI's stack-free job runs it on the pull request.

### The carve-out

- Only `12add0017`, the Test Design commit, touches the guard suite.
- `8e6b36c37` touches only `test/helpers/graphOpsSuite.js`.
- No `test/` or `src/` file changes after `8e6b36c37`.

### Does the X-lock rule claim no more than it does?

Yes. The rule (`graphOpsSuite.js:87–89`) names each file `X` whose folder also holds a file `X-lock`. I probed it with the repo's `lmdb`, in temporary folders:

| Store opened | Files lmdb wrote | `strayStores` |
|---|---|---|
| `a.mdb`, `b.db`, `c.lmdb`, `d.json` | each `X` and `X-lock` | names all four |
| `e`, no extension, with `noSubdir: true` | `e` and `e-lock` | names it |
| `f.db` as a folder (`noSubdir: false`) | `f.db/data.mdb`, `f.db/lock.mdb` | names it, by the `data.mdb` rule |
| `g.db`, its `-lock` deleted, then opened read-only | `g.db-lock` made again | names it |

- **The comment** (`:76–77`) says "each file X with a file X-lock beside it, the pair lmdb keeps for a path with an extension, whatever the extension". That holds, and the rule also catches the no-extension file form, which the comment doesn't claim.
- **No form escapes.** The repo's `lmdb` has no option that skips the lock file: its flag list (`dist/index.cjs:2915–2928`) has no `MDB_NOLOCK`. So every store it can write in a run's folder leaves either a `data.mdb` or an `X-lock`.
- **The only miss** is a file-form store whose lock file was deleted and never reopened. That isn't a store lmdb keeps.
- **The other wording checks out:**
  - Amendment 2.1: "`<path>` and `<path>-lock`, whatever the extension";
  - the ledger row's "as a folder or as a file pair, whatever its extension";
  - the test plan's new edge cases.

### Is SC4's `new Function` sound, and does it catch the mutations?

**What SC4 does** (`describe-node-store-check.test.js:195–249`):
- It reads describe-node's suite as text and slices out `assertNoStrayStores`, from its header to the first line that is only `}`.
- It builds the function with `new Function`, handing it `S`, `assert`, `path`, `fs` and a stand-in `seed`.
- It runs the function over five pairs of seed and run folders.

**Why that's sound:**
- **What runs is the function's own code,** so any change to its body is tested by what it does, not by how it reads.
- **The names it is given are the ones the suite gives it.** `S` is the same helper module, `assert` is `S.assert`, and `path` and `fs` are the core modules. The stand-in `seed` answers `{ file }`, the shape the real `seed()` answers, from a folder SC4 made.
- **It fails closed.** A name SC4 doesn't hand over throws a `ReferenceError`, so the first case, "it resolves", fails (Non-blocking R3-N2).
- **Strict mode:** the built function runs in sloppy mode, and the suite in strict mode. The only gap is a stray undeclared assignment, which SC4 would accept but DN13 and DN18 would then throw on. That is a loud failure, not a silent pass.
- **Security:** it evaluates the repo's own source in the test process. No outside input reaches it.

**The boundary:** SC4 tests the function as written. It can't tell whether the suite binds those names to other objects, for example a suite-level `assert` that does nothing. Nothing like that is plausible here, and SC3 still pins the call sites.

**My mutants.** Each edits a scratch copy of HEAD's describe-node suite, with HEAD's guard run over it. They are my own, not the ones in the coordinator's folder.

| Mutant | Guard |
|---|---|
| M0, unchanged | 4 of 4 |
| M1, the run's check reads `seedDir` again (round 2's M1) | **SC4 fails**: "a store only in the run's folder: it rejects; it resolved" |
| M2, `\|\| true` on the run's assertion (round 2's M2) | **SC4 fails**, the same |
| M3, `\|\| true` on the seed's assertion | **SC4 fails**: "a store only in the seed's folder: … it resolved" |
| M4, the run's folder checked before the seed's | **SC4 fails**: "a store in each: … got 'the guard's own run opened…'" |
| M5, DN13 passes a fresh folder's file (round 2's M3) | **SC3 fails** |
| M6, DN18's call moved above its own `runOn` | **4 of 4, not caught** (Non-blocking R3-N1) |
| M7, the function returns at once | **SC4 fails** |
| M8, DN13 drops `await` | **SC3 fails** |
| M9, a valid edit: the message uses `show(stray)` | **SC4 fails**: "it rejected: \"show is not defined\"" (Non-blocking R3-N2) |

**M6 under E1-longref's conditions:**
- With M6, describe-node's suite passes 18 of 18 while the long-ref run opens a stray store, since DN18 checks before the run starts.
- Unmutated, the same run fails DN18, naming the long-ref run.

So round 2's N1 mutations are all caught, and so are two more that empty the check. One wiring mutant isn't.

### Round 2's findings, checked

| Round 2 | What landed | Now |
|---|---|---|
| **R2-B1,** the false `.mdb` claim | The X-lock rule (Amendment 2.1, `graphOpsSuite.js:87–89`). SC1 adds `.db` and `.lmdb` pairs, an `.mdb` with no `-lock` and an `-lock` alone. SC2 opens a real `pair.db`. The comment, the ledger row and the test plan say "whatever the extension" | **Resolved** (probe above) |
| **R2-N1,** SC3 let the run's check be emptied | SC4 runs the function (Amendment 2.2). SC3 keeps only the wiring | **Resolved** (M1 to M4 and M7 above). R3-N1 is a separate wiring gap, present since round 1 |
| **R2-N2,** the stale Deviations line | Struck, citing Amendment 1.1 (story `:72`) | **Resolved** |
| **R2-N3,** "failed 0 of 3" | "passed 0 of 3, each failing for its new reason" (story `:110`) | **Resolved** |
| **R2-N4,** the ADR's Out of scope | Annotated as Consequences was (`0004-…md:154`) | **Resolved** |
| **R2-N5,** the test plan's AC4 row | Names `assertNoStrayStores` (`…test-plan.md:24`) | **Resolved** |

**Records checked true:**
- Amendment 2, items 1 to 3;
- the story's round-2 Evidence: the guard's 1 of 4, then 4 of 4; the E rows; the gate record; the real-home run;
- the test plan's "Review round 2" section and its four-mutation table, which my M1 to M4 reproduce.

**For the owner's ratification:** I found nothing false in Amendments 1 and 2 as they stand, after Amendment 2's corrections to 1.3 and 1.5.

### Findings (round 3)

#### Blocking
None.

#### Non-blocking

1. **R3-N1 — Nothing pins where DN18's check sits** (`describe-node-store-check.test.js:180–182`). SC3 checks that DN18 calls `await assertNoStrayStores(file, …)`, but not that the call comes after DN18's own `runOn(file, …)` (`describe-node.test.js:450`, `:455`).
   - Moved above the run, the guard passes 4 of 4, and the store the long-ref run opens goes unseen (M6).
   - DN13 isn't exposed, since `mainRun()` has finished its run before DN13 checks.
   - The gap was there in rounds 1 and 2 too.
   - Optional: SC3 requires DN18's call to come after its `runOn(file`.
2. **R3-N2 — SC4's list of names is a new coupling,** and the records don't say so (`describe-node-store-check.test.js:205`; ADR Consequences "Debt", `0004-…md:127`).
   - A valid edit of `assertNoStrayStores` that uses another name from the suite, such as `show` or `tmp`, fails SC4 with "it rejected: \"show is not defined\"" (M9). That points at the function, not at SC4's list.
   - Optional: a Debt line for it, or have SC4 say "add the name to SC4's list" when the function throws a `ReferenceError`.
3. **R3-N3 — "The four-extension probe: now names `a.mdb`, `b.db` and `c.lmdb`"** (story `:142`) lists three of the four. The probe also opens `d.json`, which `strayStores` now names too. Optional: name all four.

#### Harness friction
1. None.

### Verdict (round 3)
**PASS**

Every round-2 finding is resolved, and nothing blocks:
- **The X-lock rule** sees every store form the repo's `lmdb` can write, and its wording claims no more than that.
- **SC4** runs the real function and catches every way of emptying the check that round 2 found, plus two more.
- **The end-to-end runs** isolate each run and name it.
- **The real store** in the home folder is untouched.
- **The scoped gate** passes.

The three non-blocking findings are one guard gap that has been there since round 1, one undocumented coupling, and one incomplete list in the Evidence.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done`: left to the main session, at the coordinator's instruction.
- [x] Completion detection: reported in the chat, not here.

---

## Round 4

**Date:** 2026-12-10
**Diff:** `git diff ebae88f3b..HEAD` (HEAD `9caec7b40`). Round 3's commit, amended by the main session to flip the story's Status, is `ebae88f3b`. Compared with my own `d8837045a`, the amend changes only `**Status:** Approved` → `Done`.

Four commits since:
- `99028ded0`, ADR 0004 Amendment 3. The owner ratifies Amendments 1 to 3 at this gate;
- `2ac452c8f`, the guard: SC3's order pin, and SC4's `HANDED` set;
- `768b2349e` and `9caec7b40`, the records.

### Quality gates (run by reviewer, not trusted)

The same wrapper as before.

- [x] **The scoped gate** on HEAD, with the same 157 suites:
  `20261210T171557Z-54451-b0f1 [dn6-review4] started 2026-12-10T17:15:57.606Z on 9caec7b4 — PASS, exit 0, 2344 passed, 0 failed, 20 skipped, 157/157 suites`
  - `describe-node` passed 18 of 18, and `describe-node-store-check` 4 of 4.
  - The Implementer's cited record reads back the same: `20261210T171051Z-86170-4fe1 [dn6-r3-fixes] … on 768b2349 — PASS, exit 0, 2344 passed, 0 failed, 20 skipped, 157/157 suites`.
- [x] **The guard at HEAD:** 4 of 4.
- [x] **describe-node with the real home folder:** 18 of 18. `lstat` snapshots of `~/.tapestry/lmdb`, before this round and after the suite and the gate, are the same as round 1's first.
- [x] **No `run-e.sh` runs this round.** No code under test changed since round 3: `git diff 948a51853..HEAD -- test/helpers test/operations/graph/describe-node.test.js src` is empty, and the suite is byte-identical to my round-3 copy. Round 3's `review3` runs stand.
- [x] **The story's rewritten probe line, reproduced:** real stores at `a.mdb`, `b.db`, `c.lmdb` and a folder store `noext`. `strayStores` names all four.
- [x] **My own mutants and placements** (below), on a scratch copy of HEAD's tree, never the worktree.
- [x] **`bash scripts/harness-lint.sh`** at `9caec7b40`: `harness-lint: clean (0 violations)`.
- [ ] **The whole registry** is not run here. CI's stack-free job runs it on the pull request.

### The carve-out

- `2ac452c8f` is the only commit that touches the guard suite.
- No code changes this round. The guard's new pins were checked by mutation, which the test plan's "Review round 3" says, and which I redid with my own mutants.

### Does the order pin hold up against my own placements of DN18's call?

The pin (`describe-node-store-check.test.js:188–190`) requires DN18's first `await assertNoStrayStores(file` to come after the last `runOn(file` in its body.

| Placement of DN18's call | Guard |
|---|---|
| P1, just above its `runOn` (round 3's M6) | **SC3 fails**: "DN18 checks for stray stores after its own run, runOn(file, …), not before it" |
| P2, the first line of DN18's body | **SC3 fails** |
| P3, right after its `copyOf` | **SC3 fails** |
| P4, once above its `runOn` and once after | **SC3 fails**. That's strict, but right: the first check proves nothing |
| P5, right after its `runOn` (a valid placement) | 4 of 4 |
| P6, after its `runOn`, inside `if (false) { … }` | 4 of 4, not caught |
| P7, the run wrapped in an arrow defined above the call, then called below it | 4 of 4, not caught |

- **It holds for every plain placement.** Any placement above the run fails, and the valid one passes.
- **P6 and P7 get past it** because they need code written to hide the order from a text scan. That's the source-scan limit already in Consequences' Debt, and I don't count it as a finding.
- **The wording matches the pin.** Amendment 3.1, the test plan and the story all describe the order by text ("after the last `runOn(file`"), and claim no more.

### Is SC4's error pass-through sound?

SC4 (`describe-node-store-check.test.js:212–233`) turns any `ReferenceError` from the built function into its own error, marked `sc4`, which `outcome` throws on rather than returning as a message. My mutants:

| Mutant | Guard |
|---|---|
| M1, M2, M3, M4, M7: each empties or reorders the check | **SC4 fails**, each with round 3's message |
| M5, M8: DN13 passes a fresh folder, or drops `await` | **SC3 fails** |
| M9, a valid edit using `show(stray)` | **SC4 fails**: "assertNoStrayStores used a name SC4 doesn't hand it (show is not defined). SC4 hands it only S, assert, path, fs, seed: if describe-node's suite defines that name, add it to SC4's HANDED (Amendment 3.2)" |
| X3, `show` used only on the failure path | **SC4 fails** with the same message, from the case where the run's folder holds a store |
| X2, a `TypeError` (`S.strayStore`) | **SC4 fails**: "with only the stores each folder was given, it resolves; it rejected: \"S.strayStore is not a function\"". It isn't relabelled |
| X1, a temporal-dead-zone `ReferenceError` (`runDir` read before its `const`) | **SC4 fails**: "…used a name SC4 doesn't hand it (Cannot access 'runDir' before initialization)…" (Non-blocking R4-N2) |

**Why it's sound:**
- The function's only expected rejections are `assert`'s plain `Error`s. A `ReferenceError` is never a correct answer in any of SC4's five cases.
- Before Amendment 3, such an error came back as a message that matched none of the cases' expected starts, so SC4 failed. Now it is thrown, so SC4 still fails.
- So the pass-through changes only the message, never which mutants are caught. It can't let a mutant through.
- `instanceof ReferenceError` holds, since `new Function` builds in the same realm.
- `Object.keys(HANDED)` and `Object.values(HANDED)` come out in the same order.

### Round 3's findings, checked

| Round 3 | What landed | Now |
|---|---|---|
| **R3-N1,** DN18's check placement | SC3's order pin (Amendment 3.1) | **Resolved** (P1 to P5 above) |
| **R3-N2,** SC4's names an unrecorded coupling | `HANDED` and its message (Amendment 3.2). Consequences' Debt line records it (`0004-…md:127`) | **Resolved** (M9 and X3 above). R4-N2 is a narrower point about the message |
| **R3-N3,** the probe line listed three of four | The story's line now names what each probe opened (story `:142`). It reproduces | **Resolved** |

**Records checked true:**
- Amendment 3, items 1 to 3;
- the story's "Review round 3's findings";
- the test plan's "Review round 3" table, whose M6 and M9 messages match mine word for word;
- the AC1/AC2 rows for SC3 and SC4;
- the gate record.

**For the owner's ratification:** I found nothing false in Amendments 1 to 3.

### Findings (round 4)

#### Blocking
None.

#### Non-blocking

1. **R4-N1 — The story's "Linked artifacts" heading is now below its own links,** at the end of the file, which doesn't end in a newline (story `:174–178`).
   - `768b2349e` replaced the heading with "### Review round 3's findings", added that section's text, and put `## Linked artifacts` back after the four links instead of before them. `9caec7b40` left it there.
   - So the ADR, test plan, review and ledger links read as part of round 3's Evidence, and the last heading in the story is empty.
   - Nothing reads that section: no script or test under `scripts/` or `test/` names it, and harness-lint is clean. No information is lost.
   - Ask: move `## Linked artifacts` back above the four links, and end the file with a newline.
2. **R4-N2 — SC4 calls every `ReferenceError` a missing name** (`describe-node-store-check.test.js:216`).
   - A temporal-dead-zone error in the function itself, a real fault rather than a name SC4 lacks, gets the "add it to SC4's HANDED" message (X1).
   - SC4 still fails, the original text is kept in parentheses, and the advice is conditional ("if describe-node's suite defines that name"). So nothing is hidden, and DN13 and DN18 would fail the same way in the real suite.
   - Optional: relabel only when the message ends `is not defined`, and pass every other error through.

#### Harness friction
1. None.

### Verdict (round 4)
**PASS**

All three round-3 findings are resolved:
- the order pin fails every plain placement of DN18's check above its run, and passes the valid one;
- SC4's pass-through changes only its message and can't let a mutant through;
- the probe line is complete and reproduces.

No code under test changed. The gate passes, the real store is untouched, and Amendments 1 to 3 hold as written. The two non-blocking findings are a misplaced heading in the story and a message that fits most `ReferenceError`s but not all.
