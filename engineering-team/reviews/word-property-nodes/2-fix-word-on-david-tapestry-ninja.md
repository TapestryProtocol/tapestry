# Review: Story 2 — Fix *word* on david.tapestry.ninja

**Reviewer:** Claude (acting as Reviewer), in the session that made the write
**Date:** 2026-12-22
**Diff:** none. The change is on the instance.
**Story:** `engineering-team/stories/word-property-nodes/2-fix-word-on-david-tapestry-ninja.md`

## What was done (UTC)

| When | What |
|---|---|
| 19:57 | Every hosted Tapestry had restarted on `512e7a4ad`, by a hand run of `publish-image.yml` (run 51153613292) |
| 19:57 | *word* read again: the same as when the owner approved the change. The dry run gave the same answer |
| 19:58:00 | Backup `20261222T195800Z-bc865330`, "before giving word its property nodes": 29,737 nodes, 28,665 relationships |
| 19:59:25 | `graph set-schema` on *word*, as Zeus: `set`. Change entry `f2ce6ddd-b778-48f0-87af-bfa9704ff754` |

The owner turned firmware safety off before this.

## Acceptance criteria

| Criterion | Before | After |
|---|---|---|
| "It fits its own JSON Schemas" | fails | passes |
| "Its property tree and it match" | fails | passes |
| "Holland Lop, from 81b2ba84" | 3 of 17 rows not passing | 0 of 17, "This node can be reduced." |
| `graphContext` in *word*'s JSON Schema | there | there, the same. Only `definitions: {}` was added |
| Words that don't fit, by `graph list-misfits`, everyone's point of view | 54 | the same 54 |
| The same write again | | `unchanged`, no change entry |

By the write's own report, 2,935 words were judged, none stopped fitting, and 92 already didn't fit. It counts more nodes than `list-misfits` does, so the two totals differ.

## Also checked

- *word* has six property nodes: `slug`, `name`, `title`, `description`, `wordTypes`, `coreMemberOf`.
- Its Properties Set has the label `Set`, is under the *property* concept's superset, and holds seven elements: those six and the primary property.
- For the six, the primary property, the JSON Schema node, the property tree graph and the Properties Set, the Tapestry LMDB holds the JSON the graph has. `cacheNotRebuilt` was empty.
- The graph grew by 43 nodes: the six, their 36 tags, and one more, the change entry.

## Left as it is

- *word*'s JSON Schema node itself still can't be reduced: 7 of 23 rows, down from 11. That is outside this story.
- The next full firmware install there stops for this edit, as the story says.

## Verdict
**PASS**
