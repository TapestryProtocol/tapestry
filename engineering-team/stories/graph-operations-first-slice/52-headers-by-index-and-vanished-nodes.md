# Story 52: A link write says when a node it needs is gone, and concept headers are read by their index

**Status:** Approved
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

- [ ] **AC1 — The answer.** When a node is deleted before the link is made, `add-relationship` and `link-set` refuse `unknown-node`, naming the input and the key, and change nothing. A link that was there is still the repeat.
- [ ] **AC2 — `mark-field`** fails when its property node or the first set goes in that gap, as it does when one goes before. It doesn't answer `already-marked`, and it changes nothing.
- [ ] **AC3 — The read.** `headersByKey` reads `TapestryNode` by `tapestryKey`, and answers what it did. No graph operation, rule, import or export reads a node by `tapestryKey` with no label.

## Out of scope

- A lock on the nodes a link joins.
- The other graph operations that `MERGE` a link: each already fails when it joins no nodes.

## Notes

- A header with a key and no `TapestryNode` label is no longer read by `headersByKey`. Only an instance that hasn't run `tapestry-keys` has one, and the operations' other reads don't find it either.
- No architecture phase: both fixes are the ledger rows'.

## Linked artifacts
- Test plan: `engineering-team/stories/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.md`
