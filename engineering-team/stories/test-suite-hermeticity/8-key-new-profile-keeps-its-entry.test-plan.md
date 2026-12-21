# Test Plan: Story 8 — A profile `key new` reports made stays in config.json, however slow the machine

**Story:** `engineering-team/stories/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.md`
**ADR:** `engineering-team/decisions/test-suite-hermeticity/0006-cli-config-writes-take-a-lock.md`
**Date:** 2026-12-21

## Coverage map

The new suite is `test/operations/cli-config-lock.test.js`, found and run by the rule every suite under `test/operations/` follows (`test/helpers/discoverSuites.js`), so it needs no registry line. It runs beside the named-profiles suite in the gate, not inside it, so NP11b and the other NP cases stay as they are (story Out of scope).

| Criterion | Test | Level |
|---|---|---|
| AC1 | **CL1:** two `key new --profile` runs in one home. The first is held at its rename onto `config.json`, after it read the file to change it. The second starts once the first is held. The first is released once the second has ended or has met the lock. Every run that exits 0 must have its profile in `config.json`, naming its key file. The second must have met the lock, and no lock file may be left. It runs twice: with hard links, and with hard links refused (`ENOTSUP`), so ADR 0006 Decision 2's `wx` way is held too. Neither verdict reads a clock. | suite (child processes) |
| AC2 | **No test.** It's evidence at Implementation: the named-profiles suite three times on this Mac's efficiency cores with all eight busy (`tmp/np11b/scripts/ecore-busy.sh`), and the reproduction (`tmp/np11b/scripts/np11b-repro.js` with `observe.js`, one run of six held 150 ms before its rename) for 20 trials, where 19 of 20 failed before. NP11b itself is unchanged. | verification |
| AC3 | **CL2:** `tapestry use http://localhost:7778` and `key new --profile mine` in one home, each held in turn while the other runs. Both exit 0. `config.json` holds the instance and the profile. The one not held met the lock, and no lock file is left. | suite |
| AC4 | **CL3:** a `key new --profile` run held at its rename, then killed with SIGKILL. The suite signals only a pid read whole from the run's marker, above 0 (review round 1, Blocking 1: a pid of 0 would signal the suite's own process group). It must leave `config.json.lock` naming its pid and this host. That pairs the check below with proof the kill landed while the lock was held. Then `key new --profile after` and `use`, run at once, both exit 0, both writes are in `config.json`, and no lock file is left. Then six `key new --profile` runs at once beside a lock whose pid no process has, on this host. All six exit 0 with their profiles, and no lock file is left. | suite |
| AC5 | **CL4:** three homes, each with a lock the suite places. One is the suite's own live pid on this host. One is another host's lock (`another-machine.invalid`). One is an empty lock that doesn't parse. `key new --profile` beside each, and `use` beside the live one, all exit 3. Each message names `config.json` and its lock. The live one names `process <suite pid>` and the host, and says `profile 'x' wasn't added` and `The key made for it was removed`. The other host's names it. The empty one's says `its lock doesn't say which`. Each prints nothing on stdout, with no stack trace, and each home's snapshot (modes and bytes of every file, the placed lock included) is as before. They wait the whole 10 s bound side by side. A run that never gave up would be killed by the suite's 30 s stop, and would fail on its exit code. **The unwritable home** (mode 0500) stays NP12's case, which already asserts exit 3, the message naming `config.json`, no stack trace, no key file left and the home unchanged. | suite |
| AC6 | **CL4:** `key list`, and `key show` as a profile in the live-lock home, run while the lock is held, answer 0 with that profile's pubkey. That also shows the reads ran. **The named-profiles suite and `test/external-cli.test.js`** pass unchanged at Implementation. CL1 to CL3 also check that a run leaves no lock file. | suite; verification |
| AC7 | The pull request's own CI run, part by part, never run again whatever it says (OPERATIONS.md §15). | CI |
| AC8 | No test. The records are written at Implementation and audited at Review: the ledger row closed, OPERATIONS.md §15's bullet, ADR 0090's **Amended by** line and its two passages, story 90's Out of scope line, `identity.js`'s comments, and the README line. NP18 pins `identity.js`'s header (TAPESTRY_PROFILE above its numbered list) and ADR 0006's **Amended by** line, so the comment edits must keep both. | review |
| ADR 0006 Decisions 1, 3 and 4 | **CL5,** in the suite's own process: `identity.updateConfig` is exported. A lock of this process's own pid under another token is a run that died with this pid, so it is taken over and the change written. A change that returns `null` writes nothing. A change that throws gives its error unchanged and writes nothing. `writeConfig` sets its key and keeps the rest. No lock is left after any of them. A change that replaces the lock with another token's record leaves that lock in place: a run removes only its own (Decision 4; review round 1, Non-blocking 1). | unit |
| AC1; ADR 0006 Decision 3, step 3 | **CL6:** a home with a lock whose pid no process has. The holder, `key new --profile holder`, starts first and is held before it first tries the lock, so its start-up falls outside the mover's 10 s wait. The mover, `key new --profile mover`, is held at its first rename of `config.json.lock` aside: after it judged the lock stale, before it moved it. Then the holder goes on: it takes the stale lock over itself, takes the lock, and is held at its rename onto `config.json`. The mover is released, so it moves the holder's live lock aside, and must put it back. The holder is released once the mover has ended or has met a lock after its takeover. Both exit 0 with their profiles, the mover met the live lock after its takeover, and no lock file is left. It runs with hard links and with them refused. Review round 1, Blocking 2. | suite |
| ADR 0006 Amendment 1 (own token) | **CL7:** `key new --profile mine` in a fresh home, where the preload makes the run's first link of the lock succeed and then report `EEXIST`, as NFS can for a retried call. The run exits 0 with its profile, at once, and no lock file is left. Hard links only: a `wx` open that reports `EEXIST` though it succeeded throws before its write, so its lock holds no record, and the own-token rule can't apply (ADR 0006 Amendment 1, More that is left). | suite |
| AC5; ADR 0006 Decision 2, Amendment 1 (temporary record) | **CL8:** `key new --profile full` in a home with `config.json` and `keys/`, where the preload makes the temporary record's write make the file, empty, and then fail with `ENOSPC`. The run exits 3 with nothing on stdout and no stack trace. The message names `config.json`, `ENOSPC` and `profile 'full' wasn't added`. The home's snapshot is as before: no key file, no temporary record and no lock. | suite |

## Edge cases

- [x] **Concurrent writers:** CL1, CL2 and CL3's six runs.
- [x] **A filesystem with no hard links:** CL1's second pass. The preload makes a link onto `config.json.lock` throw `ENOTSUP`.
- [x] **Two runs taking over one stale lock at once:** CL3's six runs, all of which meet the stale lock together.
- [x] **A lock of this process's pid:** CL5.
- [x] **A lock that doesn't parse, and another host's lock:** CL4.
- [x] **Putting back a lock moved by mistake** (ADR 0006 Decision 3, step 3): CL6. Round 1 of this plan said a suite couldn't arrange it without hooks in the CLI. That was wrong, as review round 1 showed: the preload holds the mover at its rename of the lock aside, as it holds a run at its rename onto `config.json`.
- [x] **A run that releases a lock holding another token** (Decision 4): CL5.
- [x] **A link of the lock that reports `EEXIST` though it succeeded:** CL7. A `wx` open that does the same leaves an empty lock that never clears. ADR 0006 records it under More that is left, and no test covers it.
- [x] **A temporary record whose write fails part-way:** CL8.
- [ ] **A lock whose pid the system has given to another process.** That looks like a live lock, and CL4's live case covers what a run does then.

## The candidate and the mutants (Tester's check, not the implementation)

To show the tests can pass and catch what they're for, a prototype of ADR 0006 was put in `clients/cli/src/identity.js`, run, and taken out again (`tmp/np11b/phase3/prototype-identity.diff`). Then four mutants of it were run (`tmp/np11b/scripts/run-mutants.sh`, `mutate.py`; logs `tmp/np11b/phase3/mutant-<mode>.log`). The prototype doesn't bind the Implementer.

| Change | Result | Fails |
|---|---|---|
| The prototype, as ADR 0006 | 5 of 5, in 11 s. The named-profiles suite passed 20 of 20 on it. | — |
| No lock taken | 0 of 5 | CL1 to CL5 |
| A lock is never stale | 3 of 5 | CL3 (the runs wait 10 s and exit 3), CL5 |
| No `wx` way without hard links | 4 of 5 | CL1, hard links refused |
| The lock never released | 1 of 5 | CL1, CL2, CL3, CL5 |

## Test infrastructure

- Test framework: the repo's own suite runner (`makeSuite` in `test/helpers/graphOpsSuite.js`), as every suite under `test/operations/` uses.
- **`test/helpers/cliConfigWriteHold.js`,** a preload given to one CLI child only, through `NODE_OPTIONS=--require`. It wraps `fs.renameSync`, `fs.linkSync` and `fs.writeFileSync` on the `fs` module's object, and reads only `CLI_HOLD_*` variables:
  - `CLI_HOLD=1` holds the run at its first rename onto `config.json`. It writes `<tag>.held` with its pid, and goes on once `<tag>.go` exists.
  - `CLI_HOLD_START=1` holds the run at its first write of the lock's temporary record, before it first tries the lock. It writes `<tag>.at-start`, and goes on once `<tag>.go-start` exists.
  - `CLI_HOLD_TAKEOVER=1` holds the run at its first rename of `config.json.lock` aside. It writes `<tag>.at-takeover`, and goes on once `<tag>.go-takeover` exists.
  - `CLI_HOLD_NO_LINK=1` makes a link onto `config.json.lock` throw `ENOTSUP`.
  - `CLI_HOLD_LOCK_EEXIST=1` makes the run's first link of `config.json.lock` succeed and then throw `EEXIST`, and writes `<tag>.lock-eexist`.
  - `CLI_HOLD_TMP_FAIL=<code>` makes the first write of the temporary record make the file, empty, and then throw that code, and writes `<tag>.tmp-failed`.
  - It writes `<tag>.met-lock` the first time making `config.json.lock` fails with `EEXIST`, and `<tag>.met-lock-after-takeover` the first time after a `CLI_HOLD_TAKEOVER` hold.
  - Every marker is written whole: under a temporary name, then renamed. So the suite never reads a half-written one.

  It changes nothing the CLI decides. Its 60 s hold cap, and the suite's 25 s waits for markers, are failure bounds only.
- No instance, no network, no Concept Graph API. No firmware state.
- The suite never changes `process.env`, and kills any child left when it ends.

## How to run

Never the full `npm test` on this Mac: the local container is a live instance. Through the safe wrapper (curl and docker stubbed first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints, `TAPESTRY_CONTAINER` unset; `tmp/np11b/scripts/safe-run22.sh`, Node 22.23.1 as on CI):

```
zsh tmp/np11b/scripts/safe-run22.sh test/operations/cli-config-lock.test.js
zsh tmp/np11b/scripts/safe-run22.sh test/operations/named-profiles-agent-through-cli.test.js
```

The mutants:
```
zsh tmp/np11b/scripts/run-mutants.sh candidate nolock neverstale nofallback norelease
```

## Verification

The new tests fail with the current code, each for the reason it names. Confirmed on 2026-12-21 on `fix/np11b-profile-lock` at `d3cdcdb6e` (the ADR commit), with the two test files added. Four runs, 0 of 5 each time, in about 1 s (`tmp/np11b/phase3/before.log`, `before-{1,2,3}.log`; `safebin:` 0):

```
  FAIL  CL1 [AC1]: …
        hard links: run 'late' exited 0, so its profile is in config.json and names its key file; config holds ["held"]
  FAIL  CL2 [AC3]: …
        use held, key new --profile beside it: key new --profile exited 0, so config.json holds its profile; config is {"instance":"http://localhost:7778"}
  FAIL  CL3 [AC4]: …
        the run killed while its write was held left config.json.lock naming its pid 37425 and this host (ADR 0006 Decision 2); found null
  FAIL  CL4 [AC5, AC6]: …
        key new --profile beside a live process's lock exits 3, printing nothing on stdout and no stack trace; exit 0; stdout "{\n  \"file\": …, \"profile\": \"x\"\n}\n"; stderr ""
  FAIL  CL5 [ADR 0006 Decisions 1, 3]: …
        clients/cli/src/identity.js exports updateConfig (ADR 0006 Decision 1); it exports ["homeDir","ensureHome","writePrivate","readConfig","writeConfig","resolveIdentity","pickProfile","picksProfile","newKey","newProfileKey","listProfiles","pubkeyFrom","keyFilesOf"]

operations: the external CLI's writes of config.json take a lock: 0 passed, 5 failed, 0 skipped
```

CL1's failure is NP11b's, made deterministic: a run that exited 0, whose profile a run held mid-write dropped.

## Round 2 (2026-12-21, after review round 1)

The review asked for two test changes (Blocking 1 and 2) and found more without blocking. The owner chose to fix them all before the pull request. ADR 0006 Amendment 1 (`bbea45ce4`) records the Architect's choices. This round adds CL6 to CL8, a check in CL5, and CL3's pid guard, and extends the preload. Logs and scripts are in `tmp/np11b/round2/`.

**Against the code before Amendment 1's changes** (the implementation commit `19f747cea`), the suite gives 6 passed and 2 failed (`round2/before-fix.log`, with no `safebin:` line). CL7 and CL8 fail for the reasons they name:

```
  FAIL  CL7 [ADR 0006 Amendment 1]: …
        hard links: the run exits 0, holding the lock it made; exit 3; stdout ""; stderr "…/config.json is being written by another run (process 60063 on …), which didn't finish within 10 seconds, so profile 'mine' wasn't added. …"
  FAIL  CL8 [AC5; ADR 0006 Decision 2]: …
        the home is as it was: no key file, no temporary record and no lock left; before {"config.json":…,"keys/":"700"}, after {".config.json.lock.ba0eaf51efcb73c6.tmp":"600:","config.json":…,"keys/":"700"}
```

**The guards fail when their guard is taken out.** CL6, CL5's new check and CL3's pid guard pass on that code, so each was checked by a scratch edit, in the git-ignored copy `tmp/np11b/review-copy/`, never in the worktree:

| Scratch edit | Result | Fails |
|---|---|---|
| The put-back of a lock moved by mistake removed (`identity.js`, Decision 3 step 3) | 5 of 8 (`r2-mutant-no-put-back.log`) | CL6: "hard links: run 'mover' exited 0, so its profile is in config.json …; config holds ["holder"]", besides CL7 and CL8 |
| Release removes the lock whoever holds it (Decision 4) | 5 of 8 (`r2-mutant-release-any-token.log`) | CL5: "a run leaves a lock that holds another run's token when its write ends …; the lock holds null", besides CL7 and CL8 |
| The preload's `held` marker made empty and filled 30 ms later, as a half-written one | the round-1 suite: **killed by SIGKILL** during CL3, its whole process group (`round2/cl3-guard-old.log`). This suite: CL3 passes (`round2/cl3-guard-new.log`) | — |

Each suite file ran in a process group of its own (`round2/cl3-guard.js`), so the round-1 suite's signal to pid 0 reached nothing else. The scratch edits were then undone; the copy's files matched the worktree's at `d5eb7fa93`.

### After the round-2 check (2026-12-21)

The independent check of round 2 found nothing blocking, and four slips, each fixed here:
- **One sentence of Amendment 1 was untrue.** Its own-token rule can't help a `wx` open that reports `EEXIST`. Such an open throws before its write, so the lock it made holds no record. The wording is fixed in `c82ff3503`. That left CL7's second pass testing something that can't happen, so the preload's `CLI_HOLD_LOCK_EEXIST` now applies to a link only, and CL7 runs with hard links only.
- **CL6's mover used up its 10 s bound while held.** Its wait starts at its first `EEXIST`, and the holder's whole start-up came after that. The holder now starts first and is held before it tries the lock (`CLI_HOLD_START`), so the mover's wait covers only the holder's takeover and the test's own steps.
- **The CL3 guard's ending wasn't saved.** `cl3-guard.js` printed it to a terminal that kept nothing. It ran again through `round2/cl3-guard-r3.sh`, which saves it to `round2/cl3-guard-r3.out`:
  - the round-1 suite with the half-written marker: `exit null, signal SIGKILL`, after CL2 (`cl3-guard-old-r3.log`);
  - this suite with the same marker: `exit 0`, 8 passed (`cl3-guard-new-r3.log`).
- **This plan's own wording:** the `safebin:` and copy-matches lines above.

This suite passes 8 of 8 (`round2/after-check-fixes.log`). Against HEAD's code, in the scratch copy (`round2/run-mutants-r3.sh`, `round2/mutate.py`):

| Scratch edit | Result | Fails |
|---|---|---|
| none | 8 of 8 (`r3-mutant-none.log`) | — |
| The put-back removed (Decision 3 step 3) | 7 of 8 (`r3-mutant-no-put-back-r2.log`) | CL6: "hard links: run 'mover' exited 0, so its profile is in config.json and names its key file; config holds ["holder"]" |
| The own-token rule removed (Amendment 1) | 7 of 8 (`r3-mutant-no-own-token.log`) | CL7: "the run exits 0, holding the lock it made; exit 3; … is being written by another run (process 35756 on …)" |
