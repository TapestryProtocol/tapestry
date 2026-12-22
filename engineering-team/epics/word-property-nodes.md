# Epic: Give *word* its property nodes

**Created:** 2026-12-22
**Status:** Active
**Book:** `engineering-team/audits/word-property-nodes/book.md` (acceptance frame)
**Source:** the owner, 2026-12-22: "Let's start a child session so we can fix word, first in david.tapestry.ninja, then in staging." Then, of three ways to do it, the small code change: "Plan the code change."
**Related:** `node-reduction-verdict`. Its tab found the fault, and its story 2 (creating Atoms) needs these property nodes first.
**Tasks:** none on Loom. The owner decides whether to file one.

## What this is

The JSON Schema of the concept *word* judges every word. On david.tapestry.ninja and staging, six of its fields have no property node, and it fails one of its own JSON Schemas. So no word on either instance can read "This node can be reduced." This epic teaches the property operations to write *word*, then uses them on each instance.

## Stories

`stories/word-property-nodes/`, numbered within this epic from 1.

1. **The property operations accept *word*, and the Tapestry LMDB keeps up.** Code. Done, on staging 2026-12-22 (TapestryProtocol/tapestry#594).
2. **Fix *word* on david.tapestry.ninja.** No code. Approved 2026-12-22, for the morning after the merge.
3. **Fix *word* on staging.** No code. Planned after story 2. One question for the owner: does the staging write also drop the old list that limits `wordTypes`? Because of that list, "Rover" fails *word*'s JSON Schema there for "goldenRetriever".

## ADRs

`decisions/word-property-nodes/`, created per story at Architecture.

## Key facts / guardrails

- **The order.** Code reaches staging first. david.tapestry.ninja takes staging's code nightly, at 04:00 New York time. So *word* itself can still be fixed on david.tapestry.ninja first, the morning after the merge. The owner knows this.
- **Every instance step needs the owner's yes for that instance:** the backup (it takes the graph offline briefly), the write, and firmware safety, which only he can switch. A yes for david.tapestry.ninja does not cover staging.
- **`graphContext` stays in *word*'s JSON Schema** (ADR `graph-operations-first-slice/0020a`).
- **No edits to `firmware/`.** Firmware is changed on an instance and exported later.
- **Graph data is never discarded as rebuildable from the relay** (BIBLE §30), and the assistant's key is never hardcoded.
