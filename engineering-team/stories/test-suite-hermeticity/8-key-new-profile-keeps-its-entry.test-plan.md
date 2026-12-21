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
| AC4 | **CL3:** a `key new --profile` run held at its rename, then killed with SIGKILL. It must leave `config.json.lock` naming its pid and this host. That pairs the check below with proof the kill landed while the lock was held. Then `key new --profile after` and `use`, run at once, both exit 0, both writes are in `config.json`, and no lock file is left. Then six `key new --profile` runs at once beside a lock whose pid no process has, on this host. All six exit 0 with their profiles, and no lock file is left. | suite |
| AC5 | **CL4:** three homes, each with a lock the suite places. One is the suite's own live pid on this host. One is another host's lock (`another-machine.invalid`). One is an empty lock that doesn't parse. `key new --profile` beside each, and `use` beside the live one, all exit 3. Each message names `config.json` and its lock. The live one names `process <suite pid>` and the host, and says `profile 'x' wasn't added` and `The key made for it was removed`. The other host's names it. The empty one's says `its lock doesn't say which`. Each prints nothing on stdout, with no stack trace, and each home's snapshot (modes and bytes of every file, the placed lock included) is as before. They wait the whole 10 s bound side by side. A run that never gave up would be killed by the suite's 30 s stop, and would fail on its exit code. **The unwritable home** (mode 0500) stays NP12's case, which already asserts exit 3, the message naming `config.json`, no stack trace, no key file left and the home unchanged. | suite |
| AC6 | **CL4:** `key list`, and `key show` as a profile in the live-lock home, run while the lock is held, answer 0 with that profile's pubkey. That also shows the reads ran. **The named-profiles suite and `test/external-cli.test.js`** pass unchanged at Implementation. CL1 to CL3 also check that a run leaves no lock file. | suite; verification |
| AC7 | The pull request's own CI run, part by part, never run again whatever it says (OPERATIONS.md §15). | CI |
| AC8 | No test. The records are written at Implementation and audited at Review: the ledger row closed, OPERATIONS.md §15's bullet, ADR 0090's **Amended by** line and its two passages, story 90's Out of scope line, `identity.js`'s comments, and the README line. NP18 pins `identity.js`'s header (TAPESTRY_PROFILE above its numbered list) and ADR 0006's **Amended by** line, so the comment edits must keep both. | review |
| ADR 0006 Decisions 1 and 3 | **CL5,** in the suite's own process: `identity.updateConfig` is exported. A lock of this process's own pid under another token is a run that died with this pid, so it is taken over and the change written. A change that returns `null` writes nothing. A change that throws gives its error unchanged and writes nothing. `writeConfig` sets its key and keeps the rest. No lock is left after any of them. | unit |

## Edge cases

- [x] **Concurrent writers:** CL1, CL2 and CL3's six runs.
- [x] **A filesystem with no hard links:** CL1's second pass. The preload makes a link onto `config.json.lock` throw `ENOTSUP`.
- [x] **Two runs taking over one stale lock at once:** CL3's six runs, all of which meet the stale lock together.
- [x] **A lock of this process's pid:** CL5.
- [x] **A lock that doesn't parse, and another host's lock:** CL4.
- [ ] **Putting back a lock moved by mistake** (ADR 0006 Decision 3, step 3). It needs a run to take the lock inside the microseconds between another run's read and its rename, which a suite can't arrange without hooks in the CLI. The Review reads it.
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
  - `CLI_HOLD_NO_LINK=1` makes a link onto `config.json.lock` throw `ENOTSUP`.
  - It writes `<tag>.met-lock` the first time making `config.json.lock` fails with `EEXIST`.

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
