# Story 52: A link write says when a node it needs is gone, and concept headers are read by their index

**Status:** Done
**Created:** 2026-12-03
**Type:** Bug
**Ledger:** `2026-12-02-link-writes-misreport-vanished-node`, `2026-12-02-headers-by-key-scans-every-node`

## Background

Both were found while building story 17, and left there.

1. `graph add-relationship` and `link-set` find their two nodes, then `MERGE` a link between them. When another write deletes one of the two in between, the `MERGE` finds no nodes, and they answer that the link was there before. `mark-field` does the same, which the ledger row doesn't say.
2. `headersByKey` names no label, so Neo4j reads every node for it. Most graph operations call it.

## User-facing description

As an agent or the owner, I want a link write to tell me when a node is gone, and a write to read only what it needs, so that I can trust its answer and it doesn't slow down as the graph grows.

## Acceptance criteria

- [x] **AC1 — The answer.** When a node is deleted before the link is made, `add-relationship` and `link-set` refuse `unknown-node`, naming the input and the key, and change nothing. A link that was there is still the repeat.
- [x] **AC2 — `mark-field`** fails when its property node or the first set goes in that gap, as it does when one goes before. It doesn't answer `already-marked`, and it changes nothing.
- [x] **AC3 — The read.** `headersByKey` reads `TapestryNode` by `tapestryKey`, and answers what it did. No graph operation, rule, import or export reads a node by `tapestryKey` with no label.

## Out of scope

- A lock on the nodes a link joins.
- The other graph operations that `MERGE` a link: each already fails when it joins no nodes.

## Notes

- A header with a key and no `TapestryNode` label is no longer read by `headersByKey`. An instance has one until it runs `tapestry-keys`, or after `POST /api/tapestry-key/initialize`, which sets a key and no label. Reads by key don't find it either. A read that walks to it can, and `headersByKey` then answers nothing for it; the rule `node-has-a-concept` would then count a reserved concept it otherwise leaves out. `tapestry-keys` adds the label.
- Measured on a throwaway Neo4j (the image's, 2026-12-03) with 100,001 nodes, reading one header: 200,008 database accesses before (`AllNodesScan`), 7 after (`NodeUniqueIndexSeek`).
- No architecture phase: both fixes are the ledger rows'.

## Linked artifacts
- Test plan: `engineering-team/stories/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.md`
