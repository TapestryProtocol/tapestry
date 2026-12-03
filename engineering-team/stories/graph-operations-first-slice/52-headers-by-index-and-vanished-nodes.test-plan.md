# Test Plan: Story 52 — vanished nodes, and headers by their index

**Story:** `engineering-team/stories/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.md`
**Date:** 2026-12-03

Stack-free. `test/helpers/graphFake.js` gains `failures.vanishBeforeMerge { key }`: another write deletes that node just before the transaction's first `MERGE` of a relationship.

| Criterion | Tests |
|---|---|
| AC1 | **AR13** `from`, then `to`, gone; **LS22** `set`, then `parent`, gone. The repeats: AR2 and LS4, unchanged |
| AC2 | **MF17** the property node, then the first set, gone. The repeat: MF2, unchanged |
| AC3 | **HK1** the statement and the answer; **HK2** no such read in the graph, rules, import or export operations, or the rules |

Each failed before the fix: AR13, LS22 and MF17 were answered `already-there`, `already-linked` and `already-marked`.

Not covered: Neo4j's own plan, which the ledger row records.
