# The read of concept headers by tapestryKey names no label, so Neo4j scans every node for it

**Id:** 2026-12-02-headers-by-key-scans-every-node
**Type:** cleanup
**Opened:** 2026-12-02 (graph-operations-first-slice #17, Loom A10.17: final review)
**Status:** DONE
**Done:** 2026-12-03 (story graph-operations-first-slice #52)

**What was seen.** `K.headersByKey` (`src/operations/catalog/graph/_concepts.js`) starts `MATCH (h) WHERE h.tapestryKey IN $keys`. The index on `tapestryKey` is the uniqueness rule on the label `TapestryNode`, so without the label Neo4j 5.26.10 plans an `AllNodesScan` (EXPLAIN, 2026-12-02). Most graph operations call it, some several times a call. On an instance whose web of trust holds hundreds of thousands of nodes, each call reads them all.

**Fix shape.** `MATCH (h:TapestryNode) WHERE h.tapestryKey IN $keys`. The suites' fakes pin the statement, so it changes there too.

**Pointer:** `src/operations/catalog/graph/_concepts.js` (`headersByKey`); `engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md` (Amendment 2).
