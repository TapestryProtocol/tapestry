# concept-integration's CI17g missed its 1 s budget in a CI gate part, on a pull request that didn't touch it

**Id:** 2026-12-21-concept-integration-ci17g-timing-flake
**Type:** bug
**Opened:** 2026-12-21 (TapestryProtocol/tapestry#546, node-reduction #1)
**Status:** DONE
**Done:** 2026-12-21 — duplicate of `2026-12-21-ci17g-wall-clock-bound-flake`, which already recorded CI17g failing on CI and was closed by its fix, TapestryProtocol/tapestry#545, before #546 merged. This occurrence is recorded there.

**Closed as a duplicate, the day it was filed.** Two things below are wrong. First, the fix was not owed: #545 had replaced CI17g's time with a count of search entries, and it merged into `staging` at 03:37 UTC, 17 minutes before #546. Second, #546's CI ran the old check, because its head, `2851ebc66`, merged `staging` before #545 landed. #546's merge commit `5a3e8f4e6` carries the fix, so this failure cannot block a promotion. The body is kept as filed.

**What was seen.** CI's `stack-free-part (4)` failed on TapestryProtocol/tapestry#546 (run 50722226030, job 156516883768, head `2851ebc66`), with one failure in 2,073 checks across 128 suites. CI17g in `test/operations/graph/concept-integration.test.js` asks that 2,000 concepts sharing one superset over 20,000 sets answer within 1 s under a 256 MB heap. It took 1,139 ms. The other five parts passed.

- **The pull request didn't touch the operation or its suite.** It added `graph check-reduction-readiness` and its Explorer tab, and merged in `staging`, which had brought `concept-integration` the same day (story `tapestry-explorer-concept-headers-only` #1).
- **The suite passes on its own.** On this Mac, run alone through the safe wrapper on the same merged tree, it passed 31 of 31. The ADR's figure for the prototype is 159 to 177 ms (ADR `tapestry-explorer-concept-headers-only/0001` Amendment 1, revised at round 4).
- **So it reads as load.** Part 4 runs 128 suites side by side on one runner, and CI runners' speed varies from run to run.
- **It was not run again.** OPERATIONS § 15's no-retry policy stands. `stack-free` is advisory on `staging`, and the owner chose to merge #546 with this one check red (merge commit `5a3e8f4e6`, 2026-12-21).

**Why it matters.** `stack-free` is required on `main`. If CI17g fails the same way on the next promotion's run, it blocks the promotion, and § 15 forbids running it again to get past it.

**Fix shape.** § 15 asks for a fix at the root, as RW7's was (row `2026-10-08-realtime-wrapper-timing-flake-under-load`), not a retry or a quarantine. The budget is a design decision of ADR `tapestry-explorer-concept-headers-only/0001` Amendment 1, so the fix belongs to that story's owner. Options to weigh there:
- measure the work in steps rather than in wall-clock time: the Amendment already counts a budget of 1,000,000 steps;
- or keep a wall-clock check, but time only the read, with a margin that holds on a loaded runner.

Reproduce it first, as RW7's fix did: run the suite inside a loaded process or container and see whether CI17g crosses 1 s.

**Pointer:** `test/operations/graph/concept-integration.test.js` (CI17g; its fan-out fixture near line 2013); OPERATIONS.md § 15; TapestryProtocol/tapestry#546.
