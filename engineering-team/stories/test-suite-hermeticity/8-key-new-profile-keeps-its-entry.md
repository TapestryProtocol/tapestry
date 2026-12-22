# Story 8: A profile `key new` reports made stays in config.json, however slow the machine

**Status:** Done
**Created:** 2026-12-21
**Type:** Bug

## Background

NP11b is one check in the named-profiles suite (`test/operations/named-profiles-agent-through-cli.test.js`), from story `graph-operations-first-slice` #90, review findings 2 and 3. It starts six `tapestry key new --profile <name>` runs at once in one home, five times, and requires every run that exits 0 to have its profile in `config.json`, naming its key file. That is the CLI's promise to a person: a run that prints an npub has made a profile they can hand to an instance's owner.

**It failed on CI on 2026-12-21**, in run 50724360019, part 1: "par4-3 exited 0, so its profile is in config.json …; config holds" five other names. That was PR #547's run, which changes one story file. Ledger row `2026-12-21-np11b-profile-dropped-under-load` has the evidence. In short:
- **The CLI keeps its promise by timing, not by exclusion.** A run reads `config.json`, adds its entry and writes the file back. Another run started at the same time can write a copy it read earlier, which drops the entry. So a run reads its entry back, waits 100 ms "by when such a run has written", reads it again, and exits 0. ADR `graph-operations-first-slice/0090` chose this and said "A lock is not added here".
- **The race happens all the time.** On this Mac, idle, 52 of 90 runs had to write their entry again because another run's write had dropped it. The read-back hid every one, because every rival finished its write inside 100 ms: within 0.64 ms idle and 67 ms under heavy CPU and disk load.
- **A rival that takes longer than 100 ms drops a profile whose run already said it was made.** On a CI runner, four suites share four CPUs on a virtual machine, and one write can stall longer. With one run held 150 ms before its write lands, 19 of 20 trials failed here, every dropped profile from a run that exited 0.
- **`tapestry use` writes `config.json` the same way,** with no read-back at all, so it can drop a profile too, as ADR 0090's Consequences says.

This is the same kind of flake as RW7 (story #3) and CI17g (story #7): a wall-clock assumption set on a fast machine. Unlike those, the assumption is in the CLI, not the test, so the CLI's behaviour changes.

**Who it hurts:**
- **Everyone whose pull request runs the gate.** A red NP11b on any change says nothing about that change. PR #547 is held for this fix now.
- **The owner.** OPERATIONS.md §15 forbids running a failed check again, so each hit costs the owner a decision.
- **Promotions.** `stack-free` is a required check on `main`.
- **A person or agent making profiles in parallel** on a busy machine. Their run prints an npub, they hand it to an instance's owner, and the next call as that profile answers "No profile".

## User-facing description

As a person or agent who runs `tapestry key new --profile` beside other CLI runs in the same home, I want a run that exits 0 to keep its profile in `config.json`, however slow or busy the machine, so that the npub it printed is one I can use.

As anyone whose pull request runs the gate, I want NP11b to fail only when the CLI really loses a profile, not when the runner is slow.

## Acceptance criteria

- [ ] **AC1: A stalled writer doesn't drop a profile another run reported made.**
  - **Given** two `key new --profile` runs with different names in one home, the first held part-way through its write of `config.json` (after it has read the file, before its write lands) for as long as the second takes to end, and longer,
  - **when** both runs have ended,
  - **then** every run that exited 0 has its profile in `config.json`, naming its key file.
  - Today this fails every time. Its verdict depends on no time.
- [ ] **AC2: A busy machine doesn't fail NP11b.**
  - The named-profiles suite passes three runs out of three on this Mac's efficiency cores with all eight busy.
  - The reproduction in `tmp/np11b/` (six runs per trial as NP11b, one held 150 ms before its write lands), 20 trials, has no failed trial, where today 19 of 20 fail.
- [ ] **AC3: `tapestry use` keeps profiles, and `key new --profile` keeps the instance.** A `tapestry use <url>` run and a `key new --profile` run that write `config.json` at the same time, either one held part-way as in AC1, both keep what they wrote: the instance and the profile are both in `config.json` afterwards.
- [ ] **AC4: A run that dies part-way doesn't block the home.** After a CLI run is killed part-way through its write of `config.json`, later `key new --profile` and `tapestry use` runs in that home still write it, with no cleanup by hand.
- [ ] **AC5: A run that can't write fails plainly.**
  - A run that can't write `config.json` exits 3 with a message that names `config.json` and says what stopped it. It prints no npub, removes the key file it made, leaves the home as it was, and prints no stack trace.
  - That holds for a home it can't write in (NP12's home at mode 0500, as today), and for a home where another writer never finishes: the run gives up in bounded time and never waits forever.
  - No run exits 0 without its profile in `config.json`.
- [ ] **AC6: Nothing else changes.**
  - Every other case in the named-profiles suite and in `test/external-cli.test.js` passes as before. A run that writes alone, with no other run beside it, answers and leaves the home as before.
  - Reading `config.json` (signing in, `key show`, `key list`, picking the instance) never waits on a writer.
  - Nothing the CLI prints changes, except the new message of AC5's second case.
- [ ] **AC7: CI passes it.** The pull request's own CI run passes NP11b and AC1's check, in whichever part runs the named-profiles suite. That run is the verdict, as §15 says; no run is repeated.
- [ ] **AC8: The records say what happened.**
  - Ledger row `2026-12-21-np11b-profile-dropped-under-load` is closed, with its cause and the fix.
  - OPERATIONS.md §15's list of the stack-free flakes found names NP11b, with its row and its fix at the root.
  - ADR `graph-operations-first-slice/0090` (its Consequences, and "A lock on `config.json`" under Not decided here), story 90's Out of scope, and the CLI's own comments say what the CLI does now. Story 90's review keeps its history.

## Concepts touched

None in the concept graph: this is the external CLI, `clients/cli/`, and its home's `config.json`. The rules it changes are ADR `graph-operations-first-slice/0090` Decision 7 and its Consequences.

## Out of scope

- **`sessions.json`.** The CLI writes it the same way (`clients/cli/src/sessions.js`, `put` and `drop`), so two sign-ins in one home at the same instant can drop one. The cost differs: a dropped sign-in is made again on the next call, and no profile, key or npub is lost. No check fails on it today. It gets a follow-up row if wanted.
- **A person's editor, or another program, writing `config.json`.** The CLI can't stop a writer that isn't the CLI, as ADR 0090 says today.
- **A `config.json` on a filesystem shared by two machines.** A home is one OS user's on one machine (ADR `graph-operations-foundation/0006` Decision 3).
- **Commands to add, rename or remove a profile.** ADR 0090 leaves them out.
- **NP11b's shape.** Six runs, five trials and its assertions stay as they are. They state the promise this story keeps.
- **OPERATIONS.md §15's quarantine file.** It isn't needed if the CLI is fixed at its root.
- **PR #547.** Whether it merges is the owner's call. Once this fix is on `staging`, `staging` merged into that branch gives it a fresh run.

## Open questions

- None that block.
- **Architecture should run** although this is a Bug. Under Standard, a Bug may skip Architecture only if the fix is obvious. Here ADR 0090 decided against a lock and left "A lock on `config.json`" open. How runs exclude each other, how a run that died part-way is told from one still writing, and how long a run waits before it gives up are the Architect's calls, and the answer amends ADR 0090.

## Linked artifacts

- ADR: `engineering-team/decisions/test-suite-hermeticity/0006-cli-config-writes-take-a-lock.md`
- Test plan: `engineering-team/stories/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.test-plan.md`
- Review: `engineering-team/reviews/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.md`
- Ledger row: `2026-12-21-np11b-profile-dropped-under-load`

## Deviations

- **`updateConfig` takes an optional third argument, `outcome`.** ADR 0006 Decision 1 names `updateConfig(home, change)`. The third argument only words the message of a run that gives up (Decision 5): `addProfile` passes "profile '<name>' wasn't added", so `key new --profile` says ", so profile 'x' wasn't added" before the message's last sentence, and `newProfileKey` adds "The key made for it was removed." after it, as it does today. `tapestry use` passes nothing, and its message is Decision 5's, word for word.
- The ledger row is closed in the implementation commit, before the pull request exists. Its **Done** line gets the pull request's number when it opens.
- **Round 2.** Review round 1 found more places where the code left ADR 0006 unsaid, and races it didn't name. ADR 0006 Amendment 1 (`bbea45ce4`) says each, or changes the code to match:
  - a run that finds its own token in the lock holds it;
  - the temporary record is written inside the `try`;
  - a takeover reads the moved lock once.

  Those three are in the round-2 implementation commit. An empty `keys/` left by a run that gives up is recorded there too, not removed: removing it could race another run's key.

## Evidence

### Implementation (2026-12-21)

The fix is the implementation commit `19f747cea`, on the failing tests' `2a2ec3644`. It changes `clients/cli/src/identity.js` alone in code, and nothing in `test/`. Every run below went through a safe wrapper (`tmp/np11b/scripts/safe-run22.sh`):
- `curl` and `docker` stubbed first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

None ran the full `npm test`. Logs and scripts are in the worktree's `tmp/np11b/`, which git ignores, and are copied to the main checkout's `tmp/np11b/`.

- **The new suite alone, idle performance cores:** 5 of 5 in 11 s, against 0 of 5 before the change (`phase3/before.log`, `phase4/cli-config-lock.log`).
- **AC1, AC3, AC4, AC5:** CL1 to CL4 pass in every run here.
- **AC2, a slow, busy machine.** Each of these runs used `taskpolicy -c background` with eight busy loops at the same policy, so every efficiency core was busy (`tmp/np11b/scripts/ac2-after.sh`):
  - the named-profiles suite three times: 20 of 20 each time, NP11b passing, in 160, 153 and 151 s (`phase4/ac2-final-named-profiles-agent-through-cli-{1,2,3}.log`);
  - the new suite three times: 5 of 5 each time, in 19, 19 and 20 s (`phase4/ac2-final-cli-config-lock-{1,2,3}.log`);
  - the reproduction, 30 trials of six runs: 0 failed (`logs/ecore-busy-final.log`).
- **AC2, the stalled write.** The reproduction with one of six runs held before its rename, by the observing preload, never the CLI's code:
  - held 150 ms, 20 trials: 0 failed and 0 profiles dropped, where 19 of 20 failed and 53 were dropped before (`logs/stall150-before.log`, `logs/stall150-final.log`);
  - held 1 s, 10 trials: 0 failed. The other five runs wait for the lock, and a trial takes 1.14 s (`logs/stall1000-final.log`);
  - idle, 30 trials: 0 failed (`logs/idle-final.log`).
- **AC5, the unwritable home:** NP12 passes. A run that gives up was checked by hand too, beside a lock of a live shell. `key new --profile x` and `tapestry use` each exit 3 after 10 s. `use`'s message is Decision 5's, word for word. `key new`'s adds ", so profile 'x' wasn't added" and "The key made for it was removed.", and its key file is gone.
- **AC6, the rest unchanged:**
  - the named-profiles suite passes 20 of 20, and `test/external-cli.test.js` 69 of 69, on idle cores (`phase4/named-profiles-agent-through-cli.log`, `phase4/external-cli.log`);
  - CL4's `key list` and `key show` answer while the lock is held.
- **The scoped gate,** through the checkout's own engine (the main checkout's `tmp/ste4/gate-entries.js`), on the implementation commit's tree. Its 46 suites (`tmp/np11b/scripts/gate-suites.txt`):
  - every suite that runs the CLI with a home of its own: the 34 `*-agent-through-cli` suites, `cli-config-lock`, `external-cli` and `mcp-server`;
  - `help-matches-answers`;
  - `ci-test-job`, `gate-side-by-side`, `llms-txt` and `information-for-agents`, which read OPERATIONS.md;
  - `harness-lint`, `session-start`, `ledger-row-ids` and `rollup-scanners`.

  Its record, `20261221T052541Z-74116-141d [ste8-impl]`: 45 suites PASS, and `mcp-server` FAIL on 36 of its 52 tests, all for one reason: "clients/mcp/node_modules is missing", because this worktree has no MCP install (`phase4/scoped-gate.log`, `safebin:` 0). Run again with a matching install linked in from a sibling worktree, whose lock file is the same, and unlinked after, `mcp-server` passes 52 of 52 (`phase4/mcp-server.log`).
- **AC8, the records:**
  - ledger row `2026-12-21-np11b-profile-dropped-under-load` is DONE, with the fix;
  - OPERATIONS.md §15's list of flakes found names NP11b, its row and its fix;
  - ADR `graph-operations-first-slice/0090` has an **Amended by** line, its Consequences bullet on the lockless write is marked replaced, and "A lock on `config.json`" under Not decided here points to ADR 0006;
  - story 90's Out of scope line on the lock says what replaced it;
  - `identity.js`'s header and its lock section's comments name ADR 0006, and NP18 still passes on the header;
  - the CLI's README lists `config.json.lock` under What it keeps.
- **AC7** waits on the pull request's own CI run.

### Round 2 (2026-12-21, after review round 1)

Review round 1 asked for two test changes and found more without blocking; the owner chose to fix them all first. ADR 0006 Amendment 1 (`bbea45ce4`) records the choices, the tests are `d5eb7fa93`, and the code `562a917d6`. Logs and scripts are in `tmp/np11b/round2/`, run through the same safe wrapper.

- **The new suite, idle:** 8 of 8 in 12 s (`round2/after-fix.log`). Before the code change it gave 6 and 2, CL7 and CL8 failing for the reasons they name (`round2/before-fix.log`). The guards CL6, CL5's new check and CL3's pid guard each fail when a scratch edit takes their guard out (the test plan's Round 2).
- **AC2 again, on the final code** (`tmp/np11b/scripts/ac2-round2.sh`, `round2/ac2-round2.out`):
  - held 1 s, 10 trials; held 150 ms, 20 trials; idle, 30 trials; busy efficiency cores, 30 trials: 0 failed each, 0 profiles dropped;
  - on busy efficiency cores, the named-profiles suite three times: 20 of 20 each time, NP11b passing, in 151, 144 and 142 s;
  - on busy efficiency cores, the new suite three times: 8 of 8 each time, in 22, 24 and 22 s.
- **The scoped gate,** derived from the final diff, the same 58 entries as round 1's review gate. Its record, `20261221T160204Z-92299-b3e1 [ste8-review-r2]` on `562a917d+dirty`: 5,611 passed, 3 failed, 91 skipped, 334 suites.
  - The three failures are `router-stream-limit-on-connect` P1–P3, which fail on this Mac's BSD `sed` whatever the branch.
  - `+dirty` is the link to a sibling worktree's MCP install, whose lock file is the same, for `mcp-server` (52 of 52); the link was removed afterwards. The epic file's story list was changed after the gate started, and is committed with this Evidence.
  - `safebin:` 3: the stub `docker` refusing the live probes of `operational-direction`, `attach-the-world` and `break-a-goal-into-pieces`, whose live parts skipped.
- **After the independent check of this round,** which found nothing blocking:
  - Amendment 1's own-token sentence is narrowed to a `link` (`c82ff3503`). A `wx` open that reports `EEXIST` though it succeeded is recorded instead, as leaving an empty lock.
  - CL6's holder now starts first, so the mover's 10 s wait doesn't cover the holder's start-up. CL7 runs with hard links only (`fea30aed0`). No code changed.
  - The suite: 8 of 8 (`round2/after-check-fixes.log`).
  - On busy efficiency cores, three times: 8 of 8 each, in 20, 22 and 23 s (`round2/ac2-round3.out`).
  - CL6 fails with the put-back taken out of HEAD's code, and CL7 fails with the own-token rule taken out (`round2/r3-mutant-*.log`).
  - The CL3 guard's ending is saved: the round-1 suite was killed by SIGKILL, and this suite exited 0 (`round2/cl3-guard-r3.out`).
  - Only this suite loads the preload, so the scoped gate's other suites are untouched by these changes.
- **Records:**
  - the epic's Stories list names this story, which Planning left out;
  - ADR 0090 Decision 7 step 4 names the `updateConfig` call;
  - the ledger row's pointer says the logs are copied.

### On staging and production (2026-12-21)

**Staging: TapestryProtocol/tapestry#553,** from `fix/np11b-profile-lock`.
- **Its CI (AC7):** the `Test` run 50845548680 passed all seven jobs on the PR's head, `f9b5239aa`, on its first attempt. NP11b passed with the named-profiles suite (20 of 20) in `stack-free-part (1)`, and `operations/cli-config-lock` passed 8 of 8 in `stack-free-part (4)`. An earlier run, on `6c5e6dcc0`, was cancelled by the workflow when the ledger commit was pushed.
- **The merge** was pinned with `--match-head-commit f9b5239aa`. Its merge commit is `e9ac409ff`.
- **The deploy:** `deploy-staging.yml` run 50848532597 succeeded.
- **#547,** the pull request whose run NP11b failed, then took `staging` into its branch (`5f2382fb7`). Its run 50849287230 passed all seven jobs, and it merged as `fa5ee6639`, deployed to staging by run 50852313656.
- **The check on staging:** `/` answered 200 three times in a row, and `/api/assistant/pubkey` answered 200. The server runs no code from `clients/cli`, so there was nothing more to see there.

**Production: TapestryProtocol/tapestry#554,** the promotion.
- **What it carried:** `staging` at `fa5ee6639`, from `promote/np11b-lock-2026-12-21`, a branch cut at that commit. That is #553, this story, and four records-only pull requests: #547, #552, #551 and #539.
- **Its CI:** `main-source-guard` and the `Test` run 50853152134 passed, all seven jobs.
- **The safe-to-merge check** (`scripts/check-safe-to-merge.sh`) said safe at 17:13:16Z: no task active, and the next scheduled one at 18:00:00Z.
- **The merge,** at 17:13:21Z, was pinned with `--match-head-commit fa5ee6639`. Its merge commit is `d1b04b105`.
- **The deploy:** `deploy-tapestry.yml` run 50855246204 succeeded, 17:13:24Z to 17:15:20Z.
- **The smoke test** (`docs/SMOKE_TEST.md`), 17:15:31Z to 17:16:18Z, was clean:
  - tier 1: stable after 3 polls, with Neo4j answering after 7;
  - tier 2: every page and public API answered 200, search gave hits, and `get-user-data` for the known large-graph pubkey gave the expected 504 in 15.7 s;
  - tier 3: the served bundle stayed `index-C_eLF8OG.js`, as expected with no UI change, and `main`'s CLI README, which production links to agents, names `config.json.lock`;
  - tier 5: `/api/assistant/pubkey` and `/llms.txt` answered 200.

  Tier 4 didn't apply, since no UI changed.
- **No Loom task, and no firmware change.**

The logs are in the main checkout's `tmp/np11b/ci/`.
