# Story 126: the automatic adopt runs as a held caller, and a backup's upload and download are owner-only

**Status:** Done
**Created:** 2026-12-11
**Type:** Feature

## Background

ADR 0124 left two lifecycle operations open (Out of scope). The automatic adopt's program, which an admin can switch on, calls `graph adopt` as a local caller, so the guard never holds it. `upload-backup` puts into the store the backup that the owner-only `restore` reads, and `download-backup` gives the instance's keys to an admin. ADR 0126 records the owner's choice for each.

## User-facing description

As the owner, I want the automatic adopt never to add items to a concept I protect, whoever turned it on, and I want a backup to enter or leave this instance only through me, so that neither is a way around the guard or out with my keys.

## Acceptance criteria

- [x] **AC1: The program is held.** The automatic adopt's program calls `graph adopt` with a caller the guard holds. An item it would adopt into a protected concept fails with `protected-concept`, nothing changes, and the sweep goes on with the next item.
- [x] **AC2: Whoever turned it on.** AC1 holds when the owner turned the switch on as well as an admin.
- [x] **AC3: Other items are adopted as today.** An item into a concept nobody protects is adopted, and its change entry records `local`, as today.
- [x] **AC4: The command inside the instance is not held.** `tapestry graph adopt` run inside the instance adopts into a protected concept as today.
- [x] **AC5: Backups' upload and download are owner-only.** `lifecycle upload-backup` and `lifecycle download-backup` declare `access: 'owner-only'`. Over HTTP an admin gets 403 and nothing runs; the owner and a local caller call each as before. An admin's list leaves them out. `lifecycle backup` and `lifecycle list-backups` stay open to admins.
- [x] **AC6: The words.** `graph adopt`'s and `lifecycle auto-adopt`'s descriptions say that the automatic adopt adds nothing to a protected concept. The external CLI's skill and README say what an agent does when an operation is the owner's only.

## Approach

ADR 0126 Decisions 1 and 2. The program's caller is `{ role: 'local', pubkey: null, held: true }`, and `isGuarded` holds a caller with `held: true` (Q1).

## Out of scope

ADR 0126 Out of scope.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0126-auto-adopt-held-and-backups-owner-only.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.test-plan.md`
- Suite: `test/operations/graph/auto-adopt-held.test.js` (AH1 to AH7, AH11 to AH17), on graph adopt's seed in `test/helpers/adoptGraph.js`; story 125's `test/legacy-routes-owner-only.test.js` (LR11, the two backup routes); the admin's list in `test/operations/graph/protected-outside-write-path.test.js` (OW2); the backup cases (AH8 to AH10) in `test/operations/lifecycle/upload-backup.test.js` (U1, U11, U12) and `download-backup.test.js` (D1, D6, D8)
- Code: `src/operations/protected.js` (`isGuarded`), `src/pipeline/auto-adopt/index.js` (the program's caller), `src/operations/catalog/graph/adopt.js` (its description and the held item's words), `src/operations/catalog/lifecycle/auto-adopt.js`, `auto-adopt-results.js`, `upload-backup.js` and `download-backup.js`
- Words: `clients/cli/skill/SKILL.md` and `clients/cli/README.md` (an operation that is the owner's only), `OPERATIONS.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`
- ADR 0126 Amendment 1 (the build), and the header lines it adds to ADR graph-operations-foundation/0002 and security-auth-exposure/0005
- Code: `src/operations/protected.js`, `src/pipeline/auto-adopt/index.js`, `src/operations/catalog/graph/_adopt.js` and `adopt.js`, `src/operations/catalog/import/_letters.js`, `src/operations/catalog/lifecycle/upload-backup.js` and `download-backup.js`
- Review: `engineering-team/reviews/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.md` (round 1: `src/operations/catalog/graph/_adopt.js` records the item guarded; `protected.js`'s `heldRefusal`; AH14, AH15; round 2: story 125's LR11 holds the two backup routes to ADR 0126 Decision 2's access, the docs of `hold`'s answer name `them` and `control`; AH14's details, AH16, AH17)
