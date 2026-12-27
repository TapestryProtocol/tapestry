# On a real Neo4j, history entries hold a node's whole numbers as `{"low":39999,"high":0}`

**Id:** 2026-12-27-history-numbers-as-driver-objects
**Type:** bug
**Opened:** 2026-12-27 (`graph-operations-first-slice` #135, review)
**Status:** OPEN
**Done:** —

**What was seen.** On Neo4j 5.26.10, the entries of `graph delete-node` and `graph promote-to-concept` hold `kind` and `created_at` this way.
`toJS` in `src/lib/neo4j-driver.js` spreads a node's properties without converting them. The tests' stand-in graph holds plain numbers,
so no test sees it.

**Fix shape.** Convert each property in `toJS`'s Node and Relationship branches, after checking who reads such an integer today. Run the
affected suites with the stand-in's `driver: { integers: true }` switch. Entries already written keep the old form.

**Pointer:** `src/lib/neo4j-driver.js:207`; review of #135, non-blocking 1.
