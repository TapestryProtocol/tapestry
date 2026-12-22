# Two parts of the Explorer's delete-press rule have no test case: the Sets tab's run check after the wait, and the toast clear on a press with no dry run out

**Id:** 2026-12-21-delete-press-rule-uncased-parts
**Type:** cleanup
**Opened:** 2026-12-21 (Loom A12.15.c, story firmware-safety-switch #3, review round 13, finding 40)
**Status:** OPEN
**Done:** —

**What was seen.** The code does both today; no case fails if either goes.
- **The Sets tab's run check after the wait** (`ui/src/pages/explorer/SetsTable.jsx`, `runDry`, `mine !== run.current`). With it taken out and the mounted check kept (the reviewer's bite S3), `test/tapestry-explorer-sets-change.test.js` passes whole, yet probe S-L1 (herding dogs pressed, closed and pressed again while show dogs' dry run is out) sends two dry runs for herding dogs, and probe S-R sends one from a card "New set" closed. RS16 and DS14 pin the same check in the shared hook only.
- **The clear on a press with no dry run out** (`useConfirmDelete.js` and `SetsTable.jsx`, the first lines of `runDry`). Story 3 moved that clear from `useChange` into the two callers. With the clear moved inside the wait (bites C2, C2S), every suite passes, yet probes T0, S-T0 and RT keep the toast through the press and through "Try again". RS15, DS13 and SS17 check a press that waits; their words "as a press with no dry run out does" name a baseline no case checks. No older case pinned a press's clear either (bite K0R).

**Why it is not urgent:** a stray dry run changes nothing in the graph, and `settle` drops its stale answer; the likelier bites (the clear removed, `keepToast` removed) do fail a case.

**Fix shape:** a Sets case on S-L1's path that counts one dry run for herding dogs; and a case like T0 (a toast, then a press with no dry run out, its dry run held: the toast is gone at the press) on the concept page, a word's page and the Sets tab. The reviewer's probe builders are a starting point.

**Pointer:** `engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`, round 13, finding 40, bites S3, C2, C2S and K0R, probes S-L1, S-R, T0, S-T0 and RT.
