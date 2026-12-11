# Test Plan: Story 126, the automatic adopt runs as a held caller, and a backup's upload and download are owner-only

**Story:** `engineering-team/stories/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0126-auto-adopt-held-and-backups-owner-only.md`
**Date:** 2026-12-11

Stack-free. One new suite, `test/operations/graph/auto-adopt-held.test.js`, found by `test/operations.test.js` through the registry's `operations` entry, over `test/helpers/outsideWritePathGraph.js`'s WORLD (toy marked, ball protected below it, shelf free) with a Watchlist entry for toy and one for shelf. The backup cases extend `test/operations/lifecycle/upload-backup.test.js` and `download-backup.test.js`.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | AH1 (the program's `adopt` passes a caller `isGuarded` holds), AH2 (its item into toy fails `protected-concept`; the graph and the change log are unchanged), AH3 (the sweep goes on: the shelf item after it is adopted) |
| AC2 | AH4 (switch turned on by the owner: the toy item still fails) |
| AC3 | AH5 (the shelf item's change entry records `local`), AH6 (on PLAIN, with neither control concept, the program adopts as today) |
| AC4 | AH7 (`graph adopt` called as `local` with no flag adopts into toy) |
| AC5 | AH8 (both declarations are `owner-only`), AH9 (over HTTP an admin gets 403, nothing is written or read from the store), AH10 (the owner and a local caller upload and download as before), AH11 (an admin's list leaves them out, and keeps `backup` and `list-backups`) |
| AC6 | AH12 (the descriptions say it), and `help-matches-answers.test.js` |

`isGuarded`'s cases (owner, local, local held, admin) are AH13. Tests that uploaded or downloaded a backup as an admin change to the owner.
