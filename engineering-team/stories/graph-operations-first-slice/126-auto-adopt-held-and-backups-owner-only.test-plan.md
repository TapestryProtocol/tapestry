# Test Plan: Story 126, the automatic adopt runs as a held caller, and a backup's upload and download are owner-only

**Story:** `engineering-team/stories/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0126-auto-adopt-held-and-backups-owner-only.md`
**Date:** 2026-12-11

Stack-free. One new suite, `test/operations/graph/auto-adopt-held.test.js`, found by `test/operations.test.js` through the registry's `operations` entry. It runs over graph adopt's own seed, `test/helpers/adoptGraph.js`, since WORLD (`test/helpers/outsideWritePathGraph.js`) holds none of what graph adopt needs: the Watchlist for DLists, external source, source type and its element "nostr", SOURCED_FROM, and the ranks. There the owner marks beagle, as graph adopt's AD69 does, so beagle stands for toy and pet, which the Watchlist entry "lagomorphs" fills, for shelf. The program is run through a preload that calls the real `defaultDeps().adopt`. The backup cases AH8 to AH10 extend `test/operations/lifecycle/upload-backup.test.js` and `download-backup.test.js`; AH11 to AH13 are in the new suite.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | AH1 (the program's `adopt` passes a caller `isGuarded` holds), AH2 (its item into beagle fails `protected-concept`; the graph and the change log are unchanged), AH3 (the sweep goes on: each beagle item fails and the call answers; the pet item after it is adopted) |
| AC2 | AH4 (switch turned on by the owner: the beagle item still fails) |
| AC3 | AH5 (the pet item's change entry records `local`), AH6 (with neither control concept, the program adopts as today) |
| AC4 | AH7 (`tapestry graph adopt` inside the instance adopts into beagle) |
| AC5 | AH8 (both declarations are `owner-only`), AH9 (over HTTP an admin gets 403, nothing is written or read from the store), AH10 (the owner and a local caller upload and download as before), AH11 (an admin's list leaves them out, and keeps `backup` and `list-backups`) |
| AC6 | AH12 (the descriptions say it), and `help-matches-answers.test.js` |

`isGuarded`'s cases (owner, local, local held, admin) are AH13. Tests that uploaded or downloaded a backup as an admin change to the owner.

## Review round 1

| Finding | Tests |
|---|---|
| 1 | AH14 (with the author's person node in beagle, the program's and an admin's adopt of the author's pet item, whose recording would add an AUTHORS from that node, fail `protected-concept` with nothing written; the owner and the command inside the instance adopt it) |
| 3, 8 | AH15 (the program's and an admin's held detail, word for word, neither asking for a ruling; the skill's owner-only section and its list of the instance's operations each name both backups) |

## Review round 2

| Finding | Tests |
|---|---|
| 1 | Story 125's LR11 (`test/legacy-routes-owner-only.test.js`) lists the keys a later ADR moved, `lifecycle/download-backup` and `lifecycle/upload-backup` at `owner-only` (ADR 0126 Decision 2), and holds each to that access; the fixture stays as staging had it |
| 2 | AH14 (the program's and an admin's held detail, word for word) |
| 3 | AH16 (a recording that would change the author's person node, an element of the owner's `ruling`: the control words, word for word, nothing written; `heldRefusal` carries `control`) |
| 4 | AH17 (a held item has only an item's keys; a protected-concept refusal's body only `success`, `error`, `code` and `concepts`; no change entry holds `them` or `control`) |
