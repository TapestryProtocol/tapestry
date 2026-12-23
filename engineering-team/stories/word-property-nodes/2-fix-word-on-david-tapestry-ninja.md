# Story 2: Fix *word* on david.tapestry.ninja

**Status:** Done
**Created:** 2026-12-22
**Type:** Bug (instance data, no code)

## Background

Story 1 taught the property operations to write *word*. It was merged into staging on 2026-12-22 (TapestryProtocol/tapestry#594). david.tapestry.ninja takes staging's code at 04:00 New York time each night, so *word* can be fixed there from the morning of 2026-12-23.

The owner, 2026-12-22: "then fix word on david.tapestry.ninja". Staging is a separate story, with its own yes.

He approved the backup and the write the same day: "Yes, both". Then, rather than wait for the night, he chose "Update every brain now", so the fix ran on 2026-12-22.

## User-facing description

As the owner of david.tapestry.ninja, I want *word* put in order there, so that the Node reduction tab stops holding back every word because of it.

## What changes on the instance

One `graph set-schema` on *word*, as Zeus, with the JSON Schema *word* has today. From a dry run of the merged code on the live graph, read-only, on 2026-12-22:

- **Added:** six property nodes under *word*'s primary property: `slug`, `name`, `title`, `description`, `wordTypes`, `coreMemberOf`.
- **Filled in:** an empty `definitions` in *word*'s JSON Schema. The rest of it stays the same, `graphContext` included.
- **Put in order:** *word*'s Properties Set gets its label `Set`, its link under the *property* concept's superset, and its property nodes as elements.
- **Words:** 2,935 judged, none stops fitting. 92 already don't fit, and that stays.

## Acceptance criteria

- [x] Given the new code is on david.tapestry.ninja, when the write has run, then *word*'s JSON Schema passes "It fits its own JSON Schemas" and "Its property tree and it match".
- [x] "Holland Lop, from 81b2ba84" goes from 3 of 17 rows not passing to none, and reads "This node can be reduced."
- [x] *word*'s JSON Schema still has `graphContext`, as it was.
- [x] No word that fitted before the write stops fitting, counted before and after.
- [x] The same write again answers `unchanged`.
- [x] A backup was taken first, and the backup, the answer and the change entry are recorded in the book.

## Order of steps

1. Read again: the new code is there, and *word* is as it was on 2026-12-22. If either is not so, stop and tell the owner.
2. The owner turns firmware safety off. Only he can.
3. The backup, as Zeus. The graph is offline for some seconds.
4. The write.
5. The checks above. If one fails, stop and tell the owner; the backup is the way back.
6. The owner turns firmware safety back on.

## Known consequence

*word* is a firmware concept, so this counts as a firmware edit. The next full firmware install on david.tapestry.ninja stops and lists it instead of undoing it, unless it is told to undo firmware edits (BIBLE §7).

## Out of scope

- Staging, and its old `wordTypes` list.
- The 92 words that already don't fit.
- Creating Atoms (`node-reduction-verdict` story 2).
- Any edit to `firmware/`.

## Open questions

None.

## Linked artifacts

- ADR: none of its own. It uses `engineering-team/decisions/word-property-nodes/0001-word-keeps-graph-context-and-writes-refresh-the-lmdb.md`
- Test plan: none. The checks are the acceptance criteria
- Review: `engineering-team/reviews/word-property-nodes/2-fix-word-on-david-tapestry-ninja.md`
