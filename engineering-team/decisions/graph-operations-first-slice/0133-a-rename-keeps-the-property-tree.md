# ADR 0133: a rename changes the property tree by its own rule, and refreshes the stored JSON

**Status:** Accepted (the owner, 2026-12-24: "Build the rename fix")
**Date:** 2026-12-24
**Story:** `engineering-team/stories/graph-operations-first-slice/133-a-rename-keeps-the-property-tree.md`
**Builds on:** ADR graph-operations-first-slice/0016 Decision 9 (the rename rule), 0018 (the property writes), 0132 (create-concept makes the property tree); ADR word-property-nodes/0001 Decision 5 (property writes refresh the Tapestry LMDB); ADR tapestry-explorer-change/0020 (`refreshFromGraph`)
**Read at:** staging 6e292432

## Context

1. `renameRows` (`_concepts.js`) builds a concept's eight core nodes from the old names and from the new, and changes each value that differs where the node still holds the old one. It builds no property node, and its primary property has no `property.schema`, which a property write and `create-concept` (ADR 0132) add.
2. `update-concept` has no `afterCommit`, so every node it changes is behind in the Tapestry LMDB. A derive that isn't `fromGraph` starts from the stored entry, so it keeps the old names.
3. `update-concept` already holds the two locks a property write needs: the concept lock and the concept's header.
4. A property node is its author's claim (design D4), and an operation never changes another author's.

## Options considered

### Option A: run a property write inside the rename
`load` and `commit`, as `set-schema` does.
- For: the least new code.
- Against: it brings that operation's refusals into renaming, so a rename that works today could fail (AC4). It would also give property nodes to a concept that has none (AC7).

### Option B: extend the rename rule to the property tree (chosen)
What the rename changed in the JSON Schema, at a property's place, changes on that property's node, where the node still holds the old value.
- For: one rule for the whole rename, no refusal, a hand-written value stays.
- Against: a node that was already behind stays behind.

### Option C: refresh the stored JSON alone
- Against: the property tree stays behind (AC1).

## Decision

**Option B.**

1. **The property nodes.** `renamedTree` in `_properties.js` takes the tree, and the concept's section of its JSON Schema before and after the rename. For each property the two sections differ at, by its place and not by its key, it changes the node's piece (`property.schema`), its view (`property.title`, `property.description`) and its description tag, each only where it still holds the old value. A node in the older shape, with no piece, has its view and its tag changed.
2. **The primary property** follows the same rule, over the JSON the rename has already worked out for it.
3. **Left alone:** a property node another author wrote, and every node of a tangled tree. Neither stops the rename.
4. **One transaction,** under the locks `update-concept` takes today. A change of name or plural adds the two reads of the tree.
5. **After the commit** each node changed is refreshed through `refreshedList`, as after a property write: the header first, the Properties Set and the superset last. The answer gains `cacheOutOfDate` and `cacheNotRebuilt`.
6. **An unchanged call** refreshes all eight core nodes and every property node, so a repeat retries a refresh that failed, and mends the stored JSON of a concept renamed before this (AC6). It records nothing.
7. **The change entry** gains one `property-changed` for each property node changed, in the property writes' shape. The primary property is among `core-nodes-renamed`, as before. `letterOutOfDate` counts property nodes too.

## Consequences

- A renamed concept's property tree, JSON Schema and stored JSON agree.
- A rename does more after its commit: for a concept with three property nodes, 11 entries are built where none were. Not timed on a real Neo4j.
- **A concept already behind stays behind.** One renamed before this story keeps its older text through its next rename, since its nodes no longer hold the value the rule looks for. `graph set-schema`, given the concept's own JSON Schema, brings the tree in line; `update-concept` with the names it holds brings the stored JSON in line.
- An element's stored name ("gadget: spoon") keeps the old name, as today. So does the `conceptName` in the schema verdicts of the elements' entries, until each is next derived.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/catalog/graph/_properties.js`: add `renamedTree`, in memory, and export it.
- `src/operations/catalog/graph/update-concept.js`: read the tree with `treeOf`; apply `renamedTree`; the change entry; `afterCommit`; the answer's two fields; the description.
- `src/operations/catalog/graph/_refresh.js` and `src/lib/tapestry-derive.js`: their headers name the callers.
- Docs: BIBLE §29 "What a write does after it commits"; the `update-concept` row of `docs/GRAPH_OPERATIONS_CATALOG.md`.
- Not touched: `renameRows`, `conceptNodes`, `src/firmware/`, `firmware/`, `ui/`, the older signed route.

## Out of scope

As the story says.

## Amendment 1: what the build and its review changed (2026-12-24)

Reported to the owner with the build, and approved by them (2026-12-24: "Approve and open the PR").

1. **A tag with no tapestryKey.** A property node whose `json` or description tag has none can't be written, and failed the whole rename. `renamedTree` now leaves such a node as it is (RN20). `lifecycle migrate` gives the tag its key.
2. **A protected concept can refuse an admin's rename.** The change entry now names property nodes, and the protection check judges each node an entry names. So when a property node is also an element of a concept the owner protects, an admin's rename is refused `protected-concept`, where it wasn't before: the rename now changes that element. The owner's rename lands (RN22). AC4's "no new refusal" holds for the operation's own refusals, not for this one. The *property* concept itself, when protected, refuses nothing more than before: a rename already changed the primary property, which is its element.
3. **The description tag** changes only together with its node's JSON, so the two go on agreeing (RN21).
4. **A node in the older shape** has no schema to record, so its `property-changed` gives the description before and after beside `schema: null` (RN16).
5. **The primary property** follows the rename whoever wrote it, as the other core nodes do today. Decision 3's exception is for property nodes alone.
6. **A large concept.** The superset's entry lists every element, so refreshing it reads them all, after the commit and before the answer. A rename did not do that before. Not timed.
