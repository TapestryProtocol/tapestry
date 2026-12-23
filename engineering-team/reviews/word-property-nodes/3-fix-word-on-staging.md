# Review: Story 3 — Fix *word* on staging

**Reviewer:** Claude (acting as Reviewer), in the session that made the write
**Date:** 2026-12-22
**Diff:** none. The change is on the instance.
**Story:** `engineering-team/stories/word-property-nodes/3-fix-word-on-staging.md`

## What was done (UTC)

| When | What |
|---|---|
| 20:22 | *word* read again: the same as in the dry run. Staging on `512e7a4ad`, no deploy or task running, 94 GB free. Firmware safety read off, set by the owner |
| 20:23:37 | Backup `20261222T202336Z-1306abe4`, "before giving word its property nodes": 3,896,178 nodes, 38,917,309 relationships. The graph was offline for 87 seconds |
| 20:26:07 | `graph set-schema` on *word*, by the trusted local caller over SSH: `set`. Change entry `8ed5188e-6229-4319-a147-a50009071b0b` |

## Acceptance criteria

| Criterion | Before | After |
|---|---|---|
| "It fits its own JSON Schemas" | fails | passes |
| "Its property tree and it match" | fails | passes |
| "wot.grapevine.network" | 3 of 17 rows not passing | 0 of 17, "This node can be reduced." |
| "Rover" | 7 of 17 rows not passing | 3 of 17, all *dog*'s |
| `graphContext` in *word*'s JSON Schema | there | there, the same |
| The list of allowed `wordTypes` | 46 values | gone |
| Words that don't fit *word*'s JSON Schema | 1, "Rover" | 0 |
| The same write again | | `unchanged`, no change entry |

By the write's own report, 521 words were judged and none stopped fitting. The rows were worked out by running `graph check-reduction-readiness` here over staging's public read routes, not by opening the page.

## Also checked

- Apart from the list and `definitions: {}`, *word*'s JSON Schema is the same as before.
- *word*'s Properties Set holds seven elements: the six new property nodes and the primary property.
- For those seven, the JSON Schema node, the property tree graph and the Properties Set, the Tapestry LMDB holds the JSON the graph has. `cacheNotRebuilt` was empty.

## Left as it is

- *word*'s JSON Schema node itself still can't be reduced: 5 of 23 rows, down from 9. That is outside this story.
- The next full firmware install on staging stops for this edit. One told to undo firmware edits could bring a `wordTypes` list back.

## Verdict
**PASS**
