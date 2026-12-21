# NP11b failed CI on a records-only pull request: a `key new --profile` run exited 0 and its profile was not in config.json, because the CLI's write of config.json counts on every other run writing within 100 ms

**Id:** 2026-12-21-np11b-profile-dropped-under-load
**Type:** bug
**Opened:** 2026-12-21 (PR #547's CI run 50724360019; the side session fixing it, story test-suite-hermeticity #8)
**Status:** DONE
**Done:** 2026-12-21. Fixed at its root in story `test-suite-hermeticity` #8 (ADR `test-suite-hermeticity/0006`): every CLI write of `config.json` takes `config.json.lock`, so no write drops another's, whatever the machine's speed. Pull request #553.

**What was seen.** `test/operations/named-profiles-agent-through-cli.test.js` NP11b failed `stack-free-part (1)` of CI run 50724360019 (job 156523647122), on an `ubuntu-26.04` runner, at 03:56 UTC: "trial 4, par4-3 exited 0, so its profile is in config.json and names its file; config holds ["par4-1","par4-2","par4-5","par4-0","par4-4"]". It was PR #547's run, which changes one story file. Every other test in that part passed: 2,324 passed and 1 failed, and the named-profiles suite took 52 s there. NP11b starts six `tapestry key new --profile <name>` runs at once in one home, five trials, and requires every run that exits 0 to have its profile in `config.json`. NP11b came from story `graph-operations-first-slice` #90, review findings 2 and 3. Per OPERATIONS.md §15 the run was not run again.

**The cause: a wall-clock assumption in the CLI, not in the test.** `clients/cli/src/identity.js` `addProfile` reads `config.json`, adds its entry and writes the file back, with no lock (ADR `graph-operations-first-slice/0090`, Consequences: "A lock is not added here"). A run started at the same time can read the file before this run's entry is there, and write its own copy later, which drops the entry. So after its write a run reads the file back, waits `SETTLE_MS` (100 ms) "by when such a run has written", reads it again, and exits 0 if its entry is still there. If another run's read-to-rename window lasts longer than 100 ms, that run's rename lands after the check, and a run that already exited 0 loses its profile.
- **The window, measured.** A preload that only observes logged each run's read of `config.json` and its rename onto it, on this Mac (M3 Ultra, Node 22.23.1 as CI's Node 22), six runs per trial as NP11b:
  - idle performance cores, 15 trials: median 0.44 ms, max 0.64 ms;
  - efficiency cores, sixteen busy loops beside them, the runs at `nice 20`, 15 trials: median 4.6 ms, max 13.6 ms;
  - efficiency cores, eight busy loops and six writers that fsync an 8 MB file in a loop, 20 trials: median 30 ms, max 67 ms.
- **The race happens all the time, unseen.** Idle, 52 of 90 runs had to write again because another run's write had dropped their entry; under the CPU-and-fsync load, 68 of 120. The read-back hid every one, because every rival finished inside 100 ms.
- **Load alone did not fail it here:** 0 failed trials in 30 idle, 30 on busy efficiency cores, 30 with 32 busy loops, 20 starved at `nice 20`, and 20 under the fsync load. This Mac never stalled a run's write for 100 ms. A CI runner is a VM with four CPUs running four suites at once, where CPU steal, or a rename blocked behind the filesystem's journal, can stall one for longer.
- **A stalled write fails it every time.** With one of the six runs held for 150 ms just before its rename (a stand-in for such a stall; the observing preload, never the CLI's code), 19 of 20 trials failed and 53 profiles were dropped, every one from a run that exited 0. In trial 0, `config.json` held five names at 234 ms, and the stalled run's rename at 237 ms wrote a copy holding only its own: the shape of the CI failure.
- **`tapestry use` has the same flaw.** It writes `config.json` the same way, with no read-back at all, as ADR 0090's Consequences says.

**Fix shape.** Story `test-suite-hermeticity` #8: a CLI run that writes `config.json` keeps every entry another CLI run wrote, whatever the machine's speed, so a run that exits 0 keeps its profile. The fix is at the CLI's root: a lock around the read-modify-write, not a longer settle time. It is never a retry, a move out of the gate or a quarantine entry.

**Pointer:** `engineering-team/stories/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.md`. The scripts, logs, observations and CI log are in the main checkout's `tmp/np11b/`, copied there from the worktree's.
