# R3's, R5's and R6's judging reads walk up every path, so a ladder of sets costs them 2 to its depth

**Id:** 2026-12-09-r3-r5-reads-walk-every-path
**Type:** cleanup
**Opened:** 2026-12-09 (graph-operations-first-slice #62)
**Status:** OPEN
**Done:** —

`src/operations/brain-rules/_thread.js`'s `inst()` and `isSet()` test a node's class threads with an `EXISTS` up its `HAS_ELEMENT` and `IS_A_SUPERSET_OF` links, which Neo4j 5.26 reads path by path. R3's judging read uses `inst()`, R5's both, and R6's `isSet()`. A ladder of sets two wide and twelve deep under the superset of the concept for concepts has 4,096 paths from each bottom set to the top. With 50 own nodes in each bottom set, on ADR 0059's large graph, R5's judging read took 4,118,318 database hits and 331 ms for 186 keys (ADR graph-operations-first-slice/0062, Measured). Each set wider or deeper multiplies it. On a headless ladder of the same shape, with no `IS_THE_CONCEPT_FOR` link above it, `isSet()` took 73,700 hits for four nodes: R6's case, since a node that isn't a set has no such link above it and the walk tries every path. R3's cost is by reading and wasn't measured; on the ladder as built R3 lists none of the bottom nodes.

R4, R7 and R9 read each node's sets once with `brain-rules/_sorts.js` (`collect(DISTINCT …)`, read breadth first): 59,529 hits for 200 keys on the same ladder, and 153,479 on one three wide. Moving R3, R5 and R6 onto it changes story 61's rules and their tests, so it waits for a story of its own. No brain is known to have such a ladder.

**Pointer:** `src/operations/brain-rules/_thread.js` (`inst()`, `isSet()`), `r3.js`, `r5.js`, `r6.js`; ADR graph-operations-first-slice/0062, Context 4, Consequences and Measured.
