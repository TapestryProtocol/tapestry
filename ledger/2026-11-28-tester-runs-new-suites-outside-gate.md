# A Tester who runs new suites directly, not through the gate, misses the gate's own checks until a later phase

**Id:** 2026-11-28-tester-runs-new-suites-outside-gate
**Type:** meta
**Opened:** 2026-11-28 (owner-assistant #1 review round 1, harness friction)
**Status:** OPEN
**Done:** —

**What was seen.** In owner-assistant #1's Phase 3, the Tester ran each new suite with `node test/<file>.test.js` to confirm it failed for the right reasons. One suite set `BRAINSTORM_CONF_PATH` and left it set. A direct run can't see that. The gate engine fails any suite that leaves `process.env` changed (OPEN.md row `2026-11-20-suite-env-changes-reach-every-suite`). Phase 3 did run the full gate, but only read the new suites as failing, which they were meant to be. So the hermeticity failure only surfaced in Phase 4, when every assertion passed and the suite still failed. Its fix (6077951d9) then landed as a test change during Implementation. The Reviewer noted this as harness friction.

**Why it matters.** A suite's failing assertions can hide a suite-level failure in the same run. Phase 4 then has to touch a test, which is the Tester's file, to fix it.

**Fix shape.** Workflow 3's verification step could say to read each new suite's result in the gate's run record (`npm run gate:status`, and the record's `error` field) as well as its assertions. It could also note that the gate fails a suite whose `error` is set even when every assertion passed. A cheaper alternative is a line in `templates/test-plan.md`'s Verification section.

**Pointer:** `engineering-team/reviews/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md`, round 1, harness friction; commit 6077951d9.
