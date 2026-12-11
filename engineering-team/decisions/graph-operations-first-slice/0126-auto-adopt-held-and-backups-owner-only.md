# ADR 0126: The automatic adopt runs as a held caller, and a backup's upload and download are owner-only

**Status:** Accepted (the owner, 2026-12-11: the automatic adopt runs as a held caller; `upload-backup` and `download-backup` owner-only; Q1 as recommended)
**Date:** 2026-12-11
**Story:** `engineering-team/stories/graph-operations-first-slice/126-auto-adopt-held-and-backups-owner-only.md`
**Builds on:** ADR graph-operations-first-slice/0100 (the protected-concepts guard, Decision 3: who is held), 0124 (the writes outside the write path, Decision 1 and Out of scope); ADR dlist-watchlist/0004 (graph adopt), 0005 (the automatic adopt); ADR graph-operations-foundation/0002 (backups)
**Amends:** ADR graph-operations-foundation/0002 Decision 12, the owner's ruling of 2026-11-08 that let admins download a backup, for `download-backup` and `upload-backup` (the owner confirmed it, 2026-12-11), and so ADR security-auth-exposure/0005's amendment by it

## Context

1. **The automatic adopt is never held.** `lifecycle auto-adopt` is `owner-and-admins`. It writes the switch the automatic adopt's program reads (`src/pipeline/auto-adopt/`). While the switch is on, the program calls `graph adopt` in-process with the caller `{ role: 'local', pubkey: null }` (`defaultDeps().adopt` in `src/pipeline/auto-adopt/index.js`), and the guard passes a local caller (ADR 0100 Decision 3, `isGuarded` in `src/operations/protected.js`).
2. **`graph adopt` called by an admin is held.** Its writes go through the write path, so an admin's item into a concept the owner protects fails with `protected-concept`. It takes no ruling.
3. **An admin can steer the program.** A Watchlist entry is an element of the Watchlist for DLists, and its link to the concept it fills is a reference, which the guard lets through (ADR 0100 Context 9). So an admin can add an entry that names a protected concept and turn the switch on, and the program adopts into that concept as a local caller.
4. **Restore is owner-only, and its input is not.** ADR 0124 Decision 1 made `lifecycle restore` owner-only. `lifecycle upload-backup`, which puts into the store the backup `restore` reads, is `owner-and-admins`.
5. **A backup holds the instance's keys.** `lifecycle download-backup` is `owner-and-admins`, and its tar carries `identity/tapestry-assistant.json` and `identity/master-key`, and `identity/owner-assistant.json` when the instance holds the owner's own assistant. Admins may download it by the owner's ruling of 2026-11-08 (ADR graph-operations-foundation/0002 Decision 12, which amended ADR security-auth-exposure/0005 for the backup operations).

## The owner's choice (2026-12-11)

| Operation | Choice |
|---|---|
| The automatic adopt's program | runs `graph adopt` as a caller the guard holds, whoever turned it on |
| `lifecycle auto-adopt` (the switch) | stays `owner-and-admins` |
| `lifecycle upload-backup` | owner-only |
| `lifecycle download-backup` | owner-only |
| `lifecycle backup`, `lifecycle list-backups` | stay `owner-and-admins` |

Making `download-backup` and `upload-backup` owner-only replaces the owner's ruling of 2026-11-08 for those two operations; the owner confirmed it on 2026-12-11.

## Options considered

### Q1. How the program's caller is held

- **A local caller that is held.** The program's caller becomes `{ role: 'local', pubkey: null, held: true }`, and `isGuarded` holds a caller with `held: true`. Nothing else reads the flag: `gate` and the access checks see `local`, and the change entry records `local`, which is true, as the program runs inside the instance. Recommended.
- **A role of its own**, such as `program`. `isGuarded` holds it as it holds every role but the owner and local. `changes.js` records any role it doesn't know as `local`, so it would need the new role added there, and every reader of a change entry's `role` would meet a value it hasn't seen.
- **The admin role with no pubkey.** The guard holds it with no change, but the change entry would record an admin who didn't act.

## The owner's ruling

The owner accepted Q1's recommendation (2026-12-11): the program's caller is a local caller with `held: true`, and `isGuarded` holds it.

## Decisions

### Decision 1. The automatic adopt's program is held

- The program calls `graph adopt` with a caller the guard holds (Q1). An item it would adopt into a concept the owner protects fails with `protected-concept`, as an admin's call of `graph adopt` does, and nothing changes. The rest of the sweep goes on.
- It is held whoever turned the switch on, the owner included. The owner adopts such an item with `graph adopt`, or the command inside the instance does.
- An item held this way is tried again at each sweep, as every failed item is, and `lifecycle auto-adopt-results` shows it as failed with its reason.
- `lifecycle auto-adopt` keeps `owner-and-admins`, and the switch file doesn't change.

### Decision 2. `upload-backup` and `download-backup` are owner-only

- Each declaration's `access` becomes `owner-only`. Over HTTP an admin gets 403 from the central check in `src/middleware/auth.js` (ADR 0124 Amendment 1), and nothing runs. The owner and a local caller call each as before. The list and the external CLI's list leave them out for an admin.
- `lifecycle backup` and `lifecycle list-backups` stay `owner-and-admins`: a backup an admin takes stays in the store, and only the owner downloads or restores it.

## Consequences

- An admin who adds a Watchlist entry for a protected concept and turns the automatic adopt on adopts nothing into that concept.
- The owner's own Watchlist entries for a protected concept are not adopted automatically either; the owner adopts their items by hand.
- On an instance with neither control concept, the program adopts as today.
- An admin can't upload a backup into the lifecycle store or download one from it. A backup an admin takes with `lifecycle backup` stays in the store, so the instance's keys leave the lifecycle store only through the owner.
- ADR graph-operations-foundation/0002 Decision 12's ruling of 2026-11-08 no longer holds for `download-backup` and `upload-backup`; with ADR 0124 Decision 1 (restore), it holds now only for `backup` and `list-backups`. 0002's and security-auth-exposure/0005's headers say so.
- **What changes.** `src/operations/protected.js` (`isGuarded`), `src/pipeline/auto-adopt/index.js` (the program's caller), `graph adopt`'s and `lifecycle auto-adopt`'s descriptions, and the two backup declarations' `access` and descriptions. The external CLI's skill and README say what an agent does when an operation is the owner's only. The build adds `graph/_adopt.js` (the item's recording is guarded), `import/_letters.js` and `protected.js`'s `heldRefusal` (the held words come in parts): Amendment 1, items 3 and 4. Review round 2 changes tests and docs only: story 125's LR11 now holds the two backup routes to the access Decision 2 gives them, and the docs of `hold`'s answer in `protected.js` and `export/nostr.js` name its parts.
- **Protected paths.** Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js` changes.
- **Firmware reinstall required?** No.

## Out of scope

- A ruling for the automatic adopt. `graph adopt` takes none (ADR dlist-watchlist/0004).
- Holding the Watchlist entry itself when it names a protected concept.
- `restore/upload` and `backup-customers` under `/api` (ADR 0125).

## Amendment 1 (the build, 2026-12-11)

1. **The held item's words.** An item `graph adopt` fails with `protected-concept` answers, as its `detail`, the guard's words, which end by asking for a ruling and sending the same write again with it. `graph adopt` takes no ruling, so the build drops that ask from the item's detail and says who adopts it instead: for the program's held caller, that the automatic adopt adds nothing to a concept the owner protects, whoever turned it on, and the owner adopts the item with `graph adopt`; for an admin, that the owner or the command inside the instance does. `lifecycle auto-adopt-results` shows the program's words as its line's detail. The guard's own words (`src/operations/protected.js`'s `heldWords`) don't change.
2. **`lifecycle auto-adopt-results`' description** says the same as `lifecycle auto-adopt`'s, since it is where the owner sees such an item.
3. **The item's recording is held too** (review round 1, finding 1). On the item path, graph adopt records the author's event with import nostr's `record`, whose own guard (ADR 0124 Decision 2) it didn't turn on, so what the recording changes (a new AUTHORS from the author's person node, the referencers a merged placeholder moves) was never judged, for an admin's call or the program's. Graph adopt now passes `guarded` for a held caller, with no ruling, so a recording that would change a protected node fails the item `protected-concept` and rolls it back, as the rest of the item does. This closes a gap admins had before this ADR.
4. **The words come in parts.** `heldWords` answers `them` and `control` beside its words, and the refusal carries them (`heldRefusal`, not in the answer), so graph adopt says the held item in its own words with no trimming of the guard's.
5. **The tests' graph.** The story's suite runs over graph adopt's own seed (`test/helpers/adoptGraph.js`), not story 124's WORLD, which holds none of what `graph adopt` needs; beagle stands for the protected concept and pet for the free one.
