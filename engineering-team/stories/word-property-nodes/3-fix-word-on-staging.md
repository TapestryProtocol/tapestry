# Story 3: Fix *word* on staging

**Status:** Done
**Created:** 2026-12-22
**Type:** Bug (instance data, no code)

## Background

*word* was fixed on david.tapestry.ninja on 2026-12-22 (story 2). Staging has the same two faults and one more: *word*'s JSON Schema there has an old list of 46 allowed `wordTypes`. The owner, 2026-12-22: "Drop the list". Then, to the backup and the write on staging, run over SSH: "Yes, both".

## User-facing description

As the owner, I want *word* put in order on staging as it is on david.tapestry.ninja, so that the Node reduction tab there stops holding back every word because of it.

## What changes on the instance

One `graph set-schema` on *word*, with the JSON Schema it has today, less the list. From a dry run of the merged code on the live graph, read-only, on 2026-12-22:

- **Added:** six property nodes: `slug`, `name`, `title`, `description`, `wordTypes`, `coreMemberOf`.
- **Filled in:** an empty `definitions`.
- **Taken out:** the list of 46 allowed `wordTypes`. Any text is then allowed, as on david.tapestry.ninja. The rest of the JSON Schema stays the same, `graphContext` included.
- **Words:** 521 judged, none stops fitting. One fails today, "Rover", for "goldenRetriever", which isn't in the list. It then fits.

## Acceptance criteria

- [x] *word*'s JSON Schema passes "It fits its own JSON Schemas" and "Its property tree and it match".
- [x] "wot.grapevine.network" goes from 3 of 17 rows not passing to none, and reads "This node can be reduced."
- [x] "Rover" fits *word*'s JSON Schema. It goes from 7 of 17 rows not passing to 3, and those three belong to the concept *dog*.
- [x] *word*'s JSON Schema still has `graphContext`, as it was.
- [x] No word that fitted before the write stops fitting, counted before and after.
- [x] A backup was taken first, and the backup, the answer and the change entry are recorded in the book.

## Order of steps

1. Read again: *word* is as it was on 2026-12-22, its `json` tag and its stored copy agree, and staging has the disk space for a backup. No deploy is running, and no scheduled task is near. If any is not so, stop and tell the owner.
2. The owner turns staging's firmware safety off. Only he can.
3. The backup. Staging's graph is offline for about two minutes, going by production's, which is a little larger. Nobody merges into staging until the write is checked, since a merge would restart it.
4. The write.
5. The checks above. If one fails, stop and tell the owner; the backup is the way back.
6. The owner turns firmware safety back on.

Zeus has no sign-in on staging, so steps 3 and 4 run on the server over SSH, as the instance's own trusted local caller. The change entry says so.

## Known consequences

- *word* is a firmware concept, so this counts as a firmware edit. The next full firmware install on staging stops and lists it, unless it is told to undo firmware edits (BIBLE §7).
- An install that does run to its end could bring a `wordTypes` list back, since the *concept header* concept's superset still has an `ENUMERATES` link to *word*'s JSON Schema (story 1's review).

## Out of scope

- Production.
- That `ENUMERATES` link.
- The concept *dog*, which holds "Rover" back on three rows of its own.
- Any edit to `firmware/`.

## Open questions

None.

## Linked artifacts

- ADR: none of its own. It uses `engineering-team/decisions/word-property-nodes/0001-word-keeps-graph-context-and-writes-refresh-the-lmdb.md`
- Test plan: none. The checks are the acceptance criteria
- Review: `engineering-team/reviews/word-property-nodes/3-fix-word-on-staging.md`
