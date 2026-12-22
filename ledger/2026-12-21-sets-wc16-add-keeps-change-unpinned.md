# WC16 doesn't catch a set made after a fold taking the add's change over

**Id:** 2026-12-21-sets-wc16-add-keeps-change-unpinned
**Type:** cleanup
**Opened:** 2026-12-21 (concept-sets-workspace #4, Loom A12.16.e; review round 4, non-blocking 1)
**Status:** OPEN
**Done:** —

Round 3 added two checks to WC16's third page (`test/tapestry-explorer-sets-workspace-changes.test.js`). They are meant to pin that a set made while an add reads back doesn't take the add's change over:
- the add's toast reads CH431;
- its CH422 line has gone.

Neither check can fail if `madeSet` took the change over.
- `settle` shows the toast from its own copy of the change, whatever the workspace's change is by then (`ui/src/pages/explorer/useWorkspaceChange.js:114-134`).
- `madeSet`'s refresh replaces the add's held elements read, so the add and the set both end within the same wait. The later `back.release(null)` answers a run that has already ended.

The code is right today (ADR 0004 Amendment 2, the fifth bullet). Only the pin is weak, and the test plan's row for it ("pins what the code already does") claims more than it does.

Fix: arm the elements gate again before create-set answers. Check that CH422 still stands after that wait, then release it and check the toast.

**Pointer:** `engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md` (round 4, non-blocking 1)
