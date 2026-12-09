# Change entries are found by node with no index, so a node's history reads every entry

**Id:** 2026-12-09-history-by-node-reads-every-entry
**Type:** cleanup
**Opened:** 2026-12-09 (graph-operations-first-slice #66)
**Status:** OPEN
**Done:** —

`src/operations/changes.js`'s `readHistory` finds the entries that name a node with `$node IN c.keys`. No index serves a test on a list property, so Neo4j scans every `GraphChange` node, newest first, until it has `limit + 1` that name the node. For a node with that many entries or more, the scan stops early. For a node with fewer, it reads every entry the graph holds. `graph history --node` runs it on each call, and `graph describe-node` runs it with a limit of 5 on every call (ADR graph-operations-first-slice/0066, Decision 7), so describing a node that changed little costs a read of the whole history.

A `HAS_CHANGE` relationship would serve it: one from each entry to each node it names, written by `recordChange` beside `keys`, so a node's entries are a walk from the node. Another shape is a node per key under a full-text or token index. Either changes how every write records its entry, and entries already recorded need the relationship added once. Story 66 left `readHistory` as it was. ADR 0066's section Measured gives the read's cost on a large history.

**Pointer:** `src/operations/changes.js` (`readHistory`, `recordChange`, `keysOf`); `src/operations/catalog/graph/describe-node.js` (`provenancePart`); ADR graph-operations-first-slice/0066, Decision 7 and Measured.
