# Story 126: the automatic adopt runs as a held caller, and a backup's upload and download are owner-only

**Status:** Ready
**Created:** 2026-12-11
**Type:** Feature

## Background

ADR 0124 left two lifecycle operations open (Out of scope). The automatic adopt's program, which an admin can switch on, calls `graph adopt` as a local caller, so the guard never holds it. `upload-backup` puts into the store the backup that the owner-only `restore` reads, and `download-backup` gives the instance's keys to an admin. ADR 0126 records the owner's choice for each.

## User-facing description

As the owner, I want the automatic adopt never to add items to a concept I protect, whoever turned it on, and I want a backup to enter or leave this instance only through me, so that neither is a way around the guard or out with my keys.

## Acceptance criteria

- [ ] **AC1: The program is held.** The automatic adopt's program calls `graph adopt` with a caller the guard holds. An item it would adopt into a protected concept fails with `protected-concept`, nothing changes, and the sweep goes on with the next item.
- [ ] **AC2: Whoever turned it on.** AC1 holds when the owner turned the switch on as well as an admin.
- [ ] **AC3: Other items are adopted as today.** An item into a concept nobody protects is adopted, and its change entry records `local`, as today.
- [ ] **AC4: The command inside the instance is not held.** `tapestry graph adopt` run inside the instance adopts into a protected concept as today.
- [ ] **AC5: Backups' upload and download are owner-only.** `lifecycle upload-backup` and `lifecycle download-backup` declare `access: 'owner-only'`. Over HTTP an admin gets 403 and nothing runs; the owner and a local caller call each as before. An admin's list leaves them out. `lifecycle backup` and `lifecycle list-backups` stay open to admins.
- [ ] **AC6: The words.** `graph adopt`'s and `lifecycle auto-adopt`'s descriptions say that the automatic adopt adds nothing to a protected concept. The external CLI's skill and README say what an agent does when an operation is the owner's only.

## Approach

ADR 0126 Decisions 1 and 2. The program's caller is `{ role: 'local', pubkey: null, held: true }`, and `isGuarded` holds a caller with `held: true` (Q1).

## Out of scope

ADR 0126 Out of scope.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0126-auto-adopt-held-and-backups-owner-only.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.test-plan.md`
