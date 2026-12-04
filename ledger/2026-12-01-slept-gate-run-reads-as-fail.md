# A test-gate run that the machine sleeps through reads as a plain FAIL, with nothing in its record to say so

**Id:** 2026-12-01-slept-gate-run-reads-as-fail
**Type:** meta
**Opened:** 2026-12-01 (`tapestry-lmdb-protocol` #1, Loom A10.54, review round 2, harness friction 2)
**Status:** OPEN
**Done:** —

**What was seen.**

- **The run.** `20261201T145922Z-51437-de6d` started at 14:59:22Z and finished at 16:24:35Z, on a laptop. Its lid was closed five minutes in: the power log (`pmset -g log`) has a clamshell sleep at 15:04:01Z and a full wake at 16:24:17Z.
- **What its record says.** An ordinary verdict: FAIL, 8964 passed, 81 failed, 485 of 485 suites. Twelve suites differ from the same commit's next run, each by a timeout or by a child process that returned nothing.
- **What it doesn't say.** Nothing in the record or on the `gate:status` line shows that the clock jumped. The sleep was found from the run's 85 minutes, where the gate takes 7 to 12 on this machine, and from the owner saying he had closed the laptop.
- **Why it matters.** The README says the record is the gate's answer. This record shows eleven suites failing that pass on the base, which reads exactly like a regression.
- **How it ended.** The Reviewer ran the gate again on the same clean commit: run `20261201T162631Z-68886-631e`, in seven and a half minutes, equal to the base in every suite.

**Fix shape.**

- The gate engine notes a jump of the wall clock between two suites that is far beyond any suite's time limit, and marks the run: a state of its own, or a warning on the status line that the machine slept during the run.
- Or the run holds a no-idle-sleep assertion while it works (`caffeinate` on macOS). A closed lid still overrides that, so the mark is wanted either way.
- Until then: when a run takes several times its usual time, read the power log before reading its failures.

**Seen again on 2026-12-04** (`tapestry-lmdb-protocol` #2, Loom A10.54.b, review round 2). The Reviewer's gate run `20261204T174136Z-41018-1572` started at 17:41:36Z and finished at 18:32:33Z, on commit `797859217` with a clean tree. Its record says FAIL, 9233 passed and 72 failed, 13 of 499 suites. The power log has a 'Low Power Sleep' at 17:42:11Z, on battery at 1% charge, and a wake from hibernate at 18:13:16Z when the charger was attached. As in the first sighting, nothing in the record says the machine slept. The Reviewer ran the gate again on the same commit: run `20261204T183341Z-64300-dcae`, in 14 minutes, failed only the nine environmental suites and the live suite `assistant-taggings-publish`, which passed when run alone (`20261204T184849Z-79806-ef9a`). Three suites differ between the two runs: `operations/graph/delete-concept` and `operations/lifecycle/seed-firmware`, on the harness's 100-second timeout, and the live suite `assistant-relay-list-publish`. This time a lid wasn't the cause. The Claude app held a no-idle-sleep assertion (`NoIdleSleepAssertion "Electron"`, held for 50 minutes when the machine slept), and the machine slept anyway. So a `caffeinate` assertion would not have kept this run awake either, and the mark in the record is the fix that would have caught it.

**Pointer:** `engineering-team/reviews/tapestry-lmdb-protocol/1-where-a-nodes-content-lives-and-which-copy-counts.md`, round 2 (Quality gates; Harness friction 2); `engineering-team/README.md`, "Running and reading the test gate"; `test/helpers/gateRunner.js`.
