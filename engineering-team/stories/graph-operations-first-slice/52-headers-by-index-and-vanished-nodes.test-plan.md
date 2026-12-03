# Test Plan: Story 52 — vanished nodes, and headers by their index

**Story:** `engineering-team/stories/graph-operations-first-slice/52-headers-by-index-and-vanished-nodes.md`
**Date:** 2026-12-03

Stack-free. `test/helpers/graphFake.js` gains `failures.beforeRelMerge { vanish, drop, add }`: another write commits just before the transaction's first `MERGE` of a relationship. It can delete a node, or add or take out a link. Each test of a deleted node also checks that the node is still gone after the rollback.

| Criterion | Tests |
|---|---|
| AC1 | **AR13** `from`, then `to`, gone; **LS22** `set`, then `parent`, gone. The repeats: AR2 and LS4, unchanged, and **LS23**, a link another call makes first |
| AC2 | **MF17** the property node, then the first set, gone. The repeat: MF2, unchanged |
| AC3 | **HK1** the statement and the answer; **HK2** no such read in the graph, rules, import or export operations, or the rules, folders inside them included. It reads each file's text and knows two ways to write such a read |

Each failed before the fix, except LS23, which holds what was right: AR13, LS22 and MF17 were answered `already-there`, `already-linked` and `already-marked`.

Neo4j's own plan for AC3 was profiled by hand: the story's Notes.
