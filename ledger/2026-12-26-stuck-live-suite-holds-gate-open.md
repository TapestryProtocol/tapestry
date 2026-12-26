# One live suite whose requests have no time limit can hold the whole test gate open

**Id:** 2026-12-26-stuck-live-suite-holds-gate-open
**Type:** meta
**Opened:** 2026-12-26 (`graph-graphical-view` #1, review, harness friction 2)
**Status:** OPEN
**Done:** —

**What was seen.** Run `20261226T111210Z-53334-2623` had 834 of its 835 suites finished and then waited more than 45 minutes
on `tag-detail`. The local stack answered, slowly: 3 to 13 seconds for a static text file. The suite's first check has a limit
of 2 seconds (`test/tag-detail.test.js:54`), but every request after it goes through `fetchJson`, which has none (`:45`). The
gate sets no limit on a suite either, so the run had no verdict until the suite's process was ended by hand. The record then
shows `tag-detail` as failed.

**Fix shape.**
- `fetchJson` gets a time limit, so a slow answer fails one test and the suite goes on. Look for the same helper in the other
  live suites.
- Or the gate ends a suite that has printed nothing for a set time, and its record says so.

**Pointer:** `engineering-team/reviews/graph-graphical-view/1-graphical-view-of-a-graph.md`, § Harness friction. Related:
`2026-12-01-slept-gate-run-reads-as-fail`, `2026-09-20-live-tier-fails-on-stale-stack`.
