# Review: Story 8 — A profile `key new` reports made stays in config.json, however slow the machine

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff origin/staging...HEAD` (HEAD `baf270710`, base `24f10e41f`). Five commits:
- story `0ba76b77e`;
- ADR 0006 `d3cdcdb6e`;
- failing tests `2a2ec3644`;
- implementation `19f747cea`;
- records `baf270710`, the implementation evidence.

`origin/staging` has moved to `9b9795339` since the base. Its four new commits change records only (two story files and two ledger rows), none of them a file this diff touches.

**Independent check applied** (workflow 5, "an independent check before the commit"). A read-only reviewer agent audited the diff against the story, ADR 0006 and the test plan, without my findings. It ran no suites, only probes of the CLI through the safe wrapper in scratch homes. I checked each of its findings against the sources and reran its put-back probe myself. What held is folded in below: Blocking 1 and 2, and Non-blocking 2 to 7.

## Quality gates (run by reviewer, not trusted)

This machine never runs the full `npm test`, because its local container is a live instance. Every run below went through the safe wrapper (`safe-run22.sh`):
- stub `curl` and `docker` first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

My scripts and logs are in the session scratchpad's `review8/`. My mutants ran in a scratch copy, the worktree's git-ignored `tmp/np11b/review-copy/`, never in the worktree.

- [x] **The scoped gate,** derived from the diff (`review8/derive.js`), through the checkout's own engine (`runGate`, via the main checkout's `tmp/ste4/gate-entries.js`). It has 58 entries:
  - `operations.test.js` with its `operations` expansion, CI's entry, which runs every suite under `test/operations/`, the new one included;
  - `gate-result-record` and `stack-free-npm-test`, which scan every test file;
  - every registered suite whose code names a changed path as a string: `clients/cli`, `OPERATIONS.md`, the ledger or `engineering-team/`;
  - `llms-txt` and `information-for-agents`, as the Implementer's gate had them.
  
  `npm run gate:status -- --run 20261221T151708Z-83953-a523` (record path omitted):
  `20261221T151708Z-83953-a523 [ste8-review] started 2026-12-21T15:17:08.302Z on baf27071+dirty — FAIL, exit 1, 5608 passed, 3 failed, 91 skipped, 334/334 suites; failed: router-stream-limit-on-connect`
  - **The one failure** is `router-stream-limit-on-connect` P1–P3. It always fails on this Mac, because the router patch's `sed` is BSD's here (ledger row `2026-10-09-router-patch-sed-macos`). It doesn't touch the CLI.
  - **`+dirty`** is one untracked path, `clients/mcp/node_modules`: a link to a sibling worktree's install, whose lock file is the same. `mcp-server` needs it (52 of 52 with it). I removed it after the review.
  - **`safebin:`** appears three times. Each is the stub `docker` refusing the live probe of `operational-direction`, `attach-the-world` or `break-a-goal-into-pieces`. Their live parts then skipped.
  - **The suites this story is about:** `operations/cli-config-lock` 5 of 5, `operations/named-profiles-agent-through-cli` 20 of 20, `external-cli` 69 of 69, `mcp-server` 52 of 52, `gate-result-record` 34 of 34, `stack-free-npm-test` 6 of 6 (1 skipped), `live-link-checks` 26 of 26 (its E1 reads OPERATIONS.md §15), `harness-lint` 85 of 85.
  - **Against the Implementer's 46-suite gate,** this one adds three suites the Implementer's list didn't have. `gate-result-record` and `stack-free-npm-test` run because a test file is new, and `live-link-checks` reads §15. All three pass. That a hand-built list misses suites is ledger row `2026-11-21-scoped-gate-lists-built-by-hand`.
- [x] **My mutants of the committed `identity.js`** (`review8/mutate.py`, not the Tester's), run against the committed suite:

  | Mutant | Suite | Fails |
  |---|---|---|
  | none | 5 of 5 | — |
  | `config.json` read before the lock is taken | 2 of 5 | CL1 ("run 'held' exited 0, so its profile is in config.json …; config holds ["late"]"), CL2, CL3 |
  | another host's lock judged by its pid | 4 of 5 | CL4 ("beside another host's lock exits 3; exit 0") |
  | this run's own pid under another token never stale | 4 of 5 | CL5 |
  | a waiting run never gives up | 4 of 5 | CL4 ("exit null (SIGKILL)") |
  | the temporary record never removed | 0 of 5 | every case's "no lock file is left" |
  | **a lock moved aside by mistake never put back** (Decision 3 step 3) | **5 of 5** | none: Blocking 2 |
  | **release removes the lock whoever holds it** (Decision 4) | **5 of 5** | none: Non-blocking 1 |
- [x] **The put-back, run for real.** This was the independent check's probe (`review8/agent/probe3.js`), which I ran three more times:
  - run A meets a lock whose process is gone, and is held just before it moves the lock aside;
  - run B takes that lock over, takes the lock, and is held at its write;
  - A is released, and moves B's live lock aside.
  
  The committed CLI kept both profiles three times of three, and left no lock files. With the put-back removed, profile `a` was lost two times of three, from a run that exited 0. The probe doesn't order B's release after A's put-back (Blocking 2), which is why the third run kept it.
- [x] **The Implementer's records reproduce.**
  - `npm run gate:status -- --run 20261221T052541Z-74116-141d` reads back "FAIL, exit 1, 458 passed, 36 failed, 41 skipped, 46/46 suites; failed: mcp-server", on `19f747ce`, as the story says.
  - `phase4/mcp-server.log` gives 52 of 52.
  - Every figure in the story's Evidence matches its log. I checked:
    - `logs/stall150-before.log` (`failedTrials=19 droppedProfiles=53`);
    - `stall150-final.log`, `stall1000-final.log` (median 1,140 ms), `idle-final.log` and `ecore-busy-final.log`: 0 failed each;
    - `phase4/ac2-final.out` (160, 153, 151 s; 19, 19, 20 s);
    - `cli-config-lock.log`, `named-profiles-agent-through-cli.log` and `external-cli.log`.
  - The test plan's mutant table matches `phase3/mutant-*.log` (5, 0, 3, 4 and 1 of 5), and `phase3/before-{1,2,3}.log` give 0 of 5.
- [x] **`bash scripts/harness-lint.sh`** at HEAD: `harness-lint: clean (0 violations)`.
- [x] **`git diff --check origin/staging...HEAD`:** clean.
- [ ] **The whole registry, and AC7,** are not run here. The pull request's own stack-free CI run is AC7's verdict, and §15 says it is not run again.
- [x] _Playwright: not applicable._
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._

## Spec adherence

- [x] **AC1, a stalled writer doesn't drop a profile.** CL1 holds one run between its read and its rename. It releases the run only once the other run has met the lock, with hard links and with them refused. That needs no clock. The read-before-lock mutant fails it with the CI failure's shape.
- [x] **AC2, a busy machine doesn't fail NP11b.** The story's runs on busy efficiency cores and the stalled-write reproduction reproduce from their logs (above). NP11b passes in my gate.
- [x] **AC3, `use` and `key new --profile` keep each other's writes.** CL2, each one held in turn.
- [x] **AC4, a run that dies doesn't block the home.** CL3 kills a run holding the lock. Then two later runs take the lock over, and so do six runs at once beside a lock whose process is gone. Non-blocking 6 names a case outside it: a host name that changes.
- [ ] **AC5, a run that can't write fails plainly.** CL4 checks a live process's lock, another host's lock and a lock that doesn't parse: exit 3, the message, no npub, the key removed, the home as it was. NP12 checks the unwritable home. **But CL3 can kill its own process group (Blocking 1),** which puts a new flake in the suite that checks this story.
- [x] **AC6, nothing else changes.**
  - The named-profiles suite, `external-cli` and every agent-through-cli suite pass.
  - CL4's `key list` and `key show` answer while a lock is held.
  - `updateConfig` is the only writer of `config.json` (`identity.js:185`), reached through `writeConfig` (`main.js:109`) and `addProfile` (`identity.js:471`). `clients/mcp` only reads it.
  - The one message no longer printed is the old "kept being dropped …", which can no longer happen.
- [ ] **AC7, CI passes it.** This waits on the pull request's own run.
- [x] **AC8, the records.**
  - The ledger row is DONE; its Done line gets the pull request's number, as the story's Deviations say.
  - OPERATIONS.md §15 names NP11b, its row and its fix (`OPERATIONS.md:1197`).
  - ADR 0090 has its Amended-by line, its replaced Consequences bullet and its Not-decided pointer. Story 90's Out of scope note is added, and story 90's review is untouched.
  - The CLI's header (`identity.js:23–24`) and its lock section's comments cite ADR 0006, and the README names `config.json.lock`.
  - Non-blocking 7 lists three small stale lines.
- [x] No criterion is silently dropped.
- [x] No behaviour is added that isn't in the story.

**The phases kept to their files.** `2a2ec3644` (Phase 3) touches `test/` and records, and no `clients/`. `19f747cea` (Phase 4) touches `clients/cli/src/identity.js`, the README and records, and no `test/`. `baf270710` touches the story only.

## ADR adherence

- [x] **Decision 1.** `updateConfig` (`identity.js:180–190`) does steps 1 to 5 in order, with the release in a `finally`. `writeConfig` is the one-line call (`:192–194`). `addProfile` is one `updateConfig` call (`:469–483`) with the Decision's three outcomes and its Failed. `holdsProfile`, `ADD_TRIES` and `SETTLE_MS` are gone. `updateConfig` is exported.
- [x] **Decision 2.** The lock is made by a link from a whole temporary record. The fallback to a `wx` write happens on `EPERM`, `ENOTSUP`, `EOPNOTSUPP` or `ENOSYS`, for the rest of the run (`:111–119`). The wait is 10 to 40 ms, by `pause` (`:162`). `LOCK_WAIT_MS` is 10,000, its clock starts when the run first meets a lock (`:154`), and it is measured with `process.hrtime.bigint()`.
- [x] **Decision 3.** A lock is stale when it is from this host and its pid is gone, or is this run's pid under another token (`:105–109`). The takeover renames under the run's own token, checks it, and puts back a lock moved by mistake (`:125–138`).
- [x] **Decision 4.** The lock is released only under the run's own token (`:169–174`).
- [x] **Decision 5.** The message is the ADR's. `use`'s is word for word, which the independent check confirmed on the real CLI (10.09 s, exit 3). `key new`'s additions are the story's one recorded deviation.
- [x] **No new dependency.** `crypto` is Node's own.
- [ ] **Deviations not recorded** in the story: Non-blocking 4.

## Concept-graph integrity
- [x] No concept handles are touched.
- [x] **Firmware reinstall:** not needed. ADR 0006 says so.
- [x] **Orienting via `/summaries`:** not applicable. The change is the external CLI's handling of its own home.

## Things tests can't catch
- [x] **No secrets.** No keys or host names appear in the committed files. The suite makes its keys at run time.
- [x] **No debug logging, no commented-out code, no TODOs** in the lines added.
- [ ] **Concurrency.** The lock keeps every CLI writer out between its read and its rename, and the ADR states which races remain. The independent check found two more, each needing a lock left by a dead run and a race of microseconds (Non-blocking 3 and 5).
- [x] **Error paths.** An error from `change`, the read or the write comes out of `updateConfig` with the lock released. `addProfile` turns any non-CLI error into its Failed, and `newProfileKey` removes the key it made.
- [x] **Security.** The lock and its temporary file are made with mode 0600 in the 0700 home. The record holds a pid, the host name, a random token and a time, nothing secret.

## House rules check
- [x] **Concept Graph API authority:** not applicable.
- [x] **No new tooling.** No lint, typecheck or build tooling is added.

## Product-guide adherence
Not applicable. The story doesn't trace to a PRD.

## Findings

### Blocking

1. **`test/operations/cli-config-lock.test.js:192–195` can kill its own process group.**
   - **What's wrong:** CL3 waits only until `killed.held` exists, then reads the pid from it and calls `process.kill(pid, 'SIGKILL')`. The preload writes that marker with a plain `fs.writeFileSync` (`test/helpers/cliConfigWriteHold.js:26`, `:37`), which creates the file before it writes the pid.
   - **The failure:** a read between the two gives `Number('')`, which is 0. `process.kill(0, 'SIGKILL')` kills every process in the suite's group: in the gate, the whole `cli-config-lock` unit (`test/helpers/gateRunner.js:431–432`); run alone, the suite and what started it.
   - **Why it blocks:** the gap is microseconds, and the poll runs every 5 ms, so a hit is rare. But a hit is a red CI run with no message, which §15 forbids running again: a new flake, in the suite of a story that fixes one.
   - **Asked change:** CL3 waits until the marker holds a positive whole number (or the run has ended), and asserts the pid is above 0 before it signals. Optionally, the preload also writes its markers whole: a temporary name, then the real `rename`.
2. **The put-back of ADR 0006 Decision 3 step 3 has no test, and the test plan's reason is wrong.**
   - **The claim:** `8-…test-plan.md:30` says the case "needs a run to take the lock inside the microseconds between another run's read and its rename, which a suite can't arrange without hooks in the CLI". It can.
   - **How:** a preload that holds a run at its rename of `config.json.lock` aside, as the suite's preload holds the rename onto `config.json`, arranges it every time. The probe above did it with the committed CLI.
   - **What it misses:** a mutant that drops the put-back passes all five cases. With the put-back gone, the probe lost a profile from a run that exited 0, the failure this story removes.
   - **Asked change:** a case (CL6) in which run A is held after judging a lock stale and before moving it, and run B then takes the lock and is held at its write. Then:
     - A is released;
     - B is released only once A has ended or met B's lock. That needs a marker for a lock met after the takeover, since `met-lock` is written once, at the first;
     - both runs exit 0 with their profiles, and no lock files are left.
     
     The no-put-back mutant must fail it. The test plan's line 30 and its coverage map are corrected to match.

### Non-blocking

1. **Decision 4's token check has no test.** The release-any-token mutant passes 5 of 5. Outside the What-is-left race, no run meets another's lock in its release. Optional: a CL5-style check, `updateConfig` with a `change` that replaces the lock with another token's record, then that lock is left.
2. **The CL6 probe's wait is the shape to avoid.** `met-lock` is written once, so a wait on it returns at the first, stale lock. Blocking 2's ask covers this.
3. **Without hard links, a race can leave an empty lock that never clears** (`identity.js:131`, `:118`).
   - **The sequence:**
     - a run moves aside, by mistake, a lock that another run has opened with `wx` but not yet written;
     - it puts back the text it read, which is empty;
     - the holder's record goes into the moved file, which is removed;
     - the empty lock is never stale.
   - **The effect:** every later writer then exits 3 with "its lock doesn't say which" until the lock is removed by hand. The independent check simulated it (`review8/agent/sim.js` S1). A `wx` write that fails with `ENOSPC` after its open leaves the same (S5).
   - ADR 0006's Consequences names an empty lock only for a run killed between the open and the write.
   - Optional: name these in that Consequence.
4. **Deviations from ADR 0006 that the story doesn't record:**
   - `readLockRecord` (`identity.js:97`) also requires `host` and `token` as strings. So a lock from this host whose process is gone, but with no token, is never stale, and its message says "its lock doesn't say which" though it names a pid.
   - The message leaves out ", since …" when the record has no `since` (`:159`).
   - The temporary record is written before the `try` (`:148`). A write of it that fails after the file is made (`ENOSPC`) leaves it, where Decision 2 says it is removed in a `finally`.
   - `releaseConfigLock` ignores an error reading the lock (`:172`).
   - A run killed between moving a lock aside and removing it leaves `config.json.lock.stale.<token>`. ADR 0006's Consequences and the README don't name it.
   - `takeOver` reads the moved file twice (`:129`, `:131`), which widens the What-is-left window a little.
   - Optional: record these in the story's Deviations, and read the moved file once.
5. **ADR 0006's What is left (`0006-…md:133`) and Decision 4 (`:137`) undercount the ways two runs hold the lock at once.**
   - Decision 4 says a live run's lock "stays this run's" between its read and its removal. A lock moved aside by mistake breaks that:
     - holder C reads its own token;
     - A moves C's lock aside;
     - D takes the lock;
     - C's removal deletes D's lock.
   - A run killed between such a move and the put-back also leaves the live holder with no lock file.
   - Each case needs a lock left by a dead run and a race of microseconds, as the accepted case does.
   - Optional: say so in What is left.
6. **AC4 holds only while the host name stays the same.**
   - **Host name.** A lock left by a killed run is never stale once `os.hostname()` changes. That happens on macOS when it joins another network with no HostName set, and when a container over a persistent home is recreated. Every write then waits 10 s and exits 3, and the message says how to clear it. ADR 0006's Out of scope (`:180`) names only containers with different host names sharing a home.
   - **NFS.** A `link` that succeeds but reports `EEXIST` there makes a run wait 10 s on its own lock and name itself. The independent check simulated this (S2).
   - Optional: name the host-name case in the Out of scope. A run that reads its own token in the lock could take that as success.
7. **Small stale lines:**
   - **The ledger row's last line** (`ledger/2026-12-21-np11b-profile-dropped-under-load.md:23`) says the logs are "to be copied" to the main checkout's `tmp/np11b/`. They are there.
   - **ADR 0090 Decision 7 step 4** (`0090-…md:157`) still says the profile is written by `writeConfig`. It is now an `updateConfig` call. What the step says the result is still holds.
   - **An empty `keys/` folder.** A `key new --profile` run that gives up in a home with no `keys/` leaves an empty `keys/` behind. AC5 says the home is left as it was. The older failure paths did the same, and CL4's homes have `keys/` already.
   - Optional: fix the first two, and note the third in the story or remove a `keys/` the run made.

Checked and not a finding: `clients/cli/skill/SKILL.md`'s exit-3 row doesn't name the new give-up. Its row describes calls to an instance, ends with "read stderr", and doesn't name `key new`'s other exit-3 failures either.

### Harness friction
1. None new. The gate list built by hand missed three suites, which ledger row `2026-11-21-scoped-gate-lists-built-by-hand` already records.

## Verdict
**CHANGES_REQUESTED**

- **The fix is right.** The lock keeps every CLI writer out between its read and its rename, so no time decides whether a run keeps its entry. The code matches ADR 0006 decision by decision. The gate is clean apart from a failure this Mac always has. The Evidence reproduces.
- **Two test asks block it.** Both are test-only, for the Tester:
  1. CL3 can signal pid 0 and kill its own process group. That is a new, if rare, flake source in a story that removes one.
  2. The put-back that stops a profile being lost in Decision 3's race has no test, and the test plan's reason for leaving it out is false. A mutant without it passes the suite.
- **No change to `clients/` is asked.** The non-blocking items are records, and two optional code changes (Non-blocking 4 and 6).

## Round 2

**Date:** 2026-12-21
**Diff:** `git diff f29a33a54..a28a930bd`, after the round-1 review. Seven commits:
- `bbea45ce4` ADR 0006 Amendment 1, the Architect's choices;
- `d5eb7fa93` tests: CL3's pid guard, a check in CL5, CL6 to CL8, the preload;
- `562a917d6` Amendment 1's three code changes, with records;
- `c82ff3503` Amendment 1's wording, after the first independent check;
- `fea30aed0` CL6 and CL7, after the first independent check;
- `0eaf956b1` the story's round-2 Evidence, and the epic's Stories list;
- `a28a930bd` a code comment, after the second independent check.

`origin/staging` is now `9f1193cc4`. Its new commits change two story files and two ledger rows, none of them a file this diff touches.

**Verdict:** PASS

**Independent check applied, twice.** The same read-only agent as round 1 checked each fix as a fresh claim, with no suites, only probes through the safe wrapper in scratch homes. I checked each of its findings against the sources before anything was changed.
- **The first pass,** on `562a917d6`, found nothing blocking and four slips:
  - Amendment 1 said the own-token rule helps a `wx` open, which throws before its write and so leaves no record;
  - CL7's second pass therefore tested something that can't happen;
  - CL6's mover spent its 10 s bound while the holder started up;
  - the evidence had gaps: no round-2 Evidence in the story, and the CL3 guard's ending never saved.

  Fixed in `c82ff3503`, `fea30aed0` and `0eaf956b1`.
- **The second pass,** on `0eaf956b1`, found nothing blocking. It found:
  - a code comment that still named a `wx` open, fixed in `a28a930bd`;
  - a mutant script that read the session scratchpad, now pointed at its copies in `tmp/np11b/round2/`;
  - the copy to the main checkout, then pending, now done.

## Round 2: quality gates (run by reviewer, not trusted)

Through the same safe wrapper as round 1.
- [x] **The scoped gate,** derived again from the final diff. That diff has 13 paths, with the epic file new, and gives the same 58 entries as round 1.

  `npm run gate:status -- --run 20261221T161317Z-52768-e65e` (record path omitted):
  `20261221T161317Z-52768-e65e [ste8-review-r2-final] started 2026-12-21T16:13:17.866Z on 0eaf956b+dirty — FAIL, exit 1, 5611 passed, 3 failed, 91 skipped, 334/334 suites; failed: router-stream-limit-on-connect`
  - **The one failure** is `router-stream-limit-on-connect` P1–P3, as in round 1: this Mac's BSD `sed`.
  - **`+dirty`** is the borrowed `clients/mcp/node_modules` link alone, removed after the review.
  - **`safebin:`** appears three times, the same three live probes as round 1, whose live parts skipped.
  - **The suites this story is about:**
    - `operations/cli-config-lock` 8 of 8, `operations/named-profiles-agent-through-cli` 20 of 20;
    - `external-cli` 69 of 69, `mcp-server` 52 of 52;
    - `gate-result-record` 34 of 34, `stack-free-npm-test` 6 of 6 (1 skipped);
    - `live-link-checks` 26 of 26, `harness-lint` 85 of 85.
- [x] **`a28a930bd` changes a comment only.** On it, `cli-config-lock` gives 8 of 8 and the named-profiles suite 20 of 20 (`tmp/np11b/round2/after-comment.log`, `after-comment-np.log`).
- [x] **Every mutant, round 1's and the two new ones, against the final code** (`round2/run-mutants-r3.sh`, `round2/mutate.py`, `round2/identity.head.js` = `a28a930bd`'s `identity.js`; `round2/r3-mutants-all.out`). Round 1's suite let two of them through. This suite catches every one:

  | Mutant | Suite | Fails |
  |---|---|---|
  | none | 8 of 8 | — |
  | `config.json` read before the lock is taken | 4 of 8 | CL1, CL2, CL3, CL6 |
  | another host's lock judged by its pid | 7 of 8 | CL4 |
  | this run's own pid under another token never stale | 7 of 8 | CL5 |
  | a waiting run never gives up | 7 of 8 | CL4 |
  | release removes the lock whoever holds it (round 1: survived) | 7 of 8 | CL5 |
  | the temporary record never removed | 0 of 8 | every case |
  | a lock moved aside by mistake never put back (round 1: survived) | 7 of 8 | CL6: "run 'mover' exited 0 …; config holds ["holder"]" |
  | the own-token rule taken out (Amendment 1) | 7 of 8 | CL7: the run waits out its bound and names itself |
- [x] **CL3's pid guard,** with the preload's `held` marker made half-written by a scratch edit (`round2/cl3-guard-r3.sh`, `cl3-guard-r3.out`):
  - the round-1 suite: `exit null, signal SIGKILL`, during CL3;
  - this suite: `exit 0`, 8 passed.
- [x] **AC2 again, on the final code,** from the story's round-2 Evidence, every figure checked against its log:
  - the reproduction held 1 s, held 150 ms, idle and on busy efficiency cores: 0 failed trials of 90;
  - on busy cores, the named-profiles suite three times at 20 of 20, NP11b passing;
  - on busy cores, the lock suite six times at 8 of 8: three before CL6 changed, three after.
- [x] **Records copied.** The worktree's `tmp/np11b/` (`round2/` included, the scratch copy `review-copy/` left out) matches the main checkout's: `diff -rq` finds no difference. So the ledger row's pointer line is true.
- [x] `harness-lint` clean, `git diff --check` clean.

## Round 2: each round-1 finding

| Round 1 | What answers it | Checked by |
|---|---|---|
| Blocking 1: CL3 can signal pid 0 | Markers written whole; CL3 reads a pid only once its marker holds a positive whole number, and asserts it before signalling | the half-written-marker run above |
| Blocking 2: the put-back untested | CL6, run with hard links and without; the test plan's false line corrected | the no-put-back mutant fails CL6 |
| Non-blocking 1: Decision 4 untested | CL5 checks a run leaves a lock that holds another token | the release-any-token mutant fails CL5 |
| Non-blocking 2: the probe's wait | CL6 waits on `met-lock-after-takeover`, written only after the takeover | reading CL6 |
| Non-blocking 3: an empty lock with no hard links | Amendment 1, More that is left | reading the code |
| Non-blocking 4: unrecorded departures | Two changed in the code (the temporary record inside the `try`, CL8; the moved lock read once); the rest said in Amendment 1 and the story's Deviations | the diff; CL8 against the code before it |
| Non-blocking 5: more two-holder sequences | Amendment 1, More that is left | reading the code |
| Non-blocking 6: host names; NFS | the host-name case in More that is left; a run that finds its own token after a link's `EEXIST` holds the lock | CL7; the no-own-token mutant |
| Non-blocking 7: stale lines | The ledger's pointer line and ADR 0090 Decision 7 step 4 fixed; the empty `keys/` said in Amendment 1 | reading each |

## Round 2: spec and ADR adherence

- [x] **The code is Amendment 1, and nothing more.** `git diff 19f747cea..a28a930bd -- clients/` touches only `identity.js`:
  - `recordIn` takes the parse out of `readLockRecord`, with the same conditions;
  - `takeOver` reads the moved lock once, and puts back the text it parsed;
  - `takeConfigLock` writes its temporary record inside the `try`, and holds a lock that holds its own token after `EEXIST`;
  - comments.

  No new dependency, no `console.log`, no commented-out code, no literal key.
- [x] **Every sentence of Amendment 1 is true against `identity.js`**, which I read myself and the second check confirmed. That includes:
  - the record's required fields (`recordIn`, `isStale`);
  - release leaving a lock it can't read (`releaseConfigLock`);
  - the narrowed own-token rule.
- [x] **The story's Deviations and Evidence are true** against the code and the logs in `tmp/np11b/round2/`.
- [ ] **AC7 still waits on the pull request's own CI run.**

## Round 2: findings

**Blocking:** none.

**Non-blocking:**
1. **CL6 still trusts a clock, much less than before.** The mover's 10 s bound now covers only the holder's takeover and the test's own steps. The independent check measured 17 and 21 ms. It slowed the holder's takeover to 3 s and CL6's steps still passed; at 10.5 s the mover gave up. CL1 and CL2 make the same kind of assumption. No change asked.
2. **A `wx` open that reports `EEXIST` though it succeeded is untested.** It leaves an empty lock that never clears. Amendment 1 records it with the other empty-lock cases, and no suite here can make one without a filesystem that does it. No change asked.

**Harness friction:** none new. The epic's Stories list didn't name this story until `0eaf956b1`. Many epics' lists leave stories out, and the planning workflow doesn't ask for the entry, so that isn't a defect here.

## Round 2: verdict

**PASS**

- **The fix is right, and now fully tested.** The lock keeps every CLI writer out between its read and its rename. Every mutant of it fails the suite, the two that round 1 let through included.
- **Both blocking asks are met**, and every non-blocking one is answered in the code or in Amendment 1.
- **Amendment 1's choices** were made by the Architect after round 1, and are ratified at this gate.
- **AC7** is the pull request's CI run.
