# `conceptsOfNodes` may plan from a scan of every Superset, inside each element write

**Id:** 2026-12-12-concepts-of-nodes-superset-scan
**Type:** cleanup
**Opened:** 2026-12-12 (tapestry-explorer-read #7, Review round 1)
**Status:** OPEN
**Done:** —

ADR tapestry-explorer-read/0007's measure (Amendment 2) found `_walk.js`'s `conceptsOf`, written as `MATCH (e:TapestryNode) WHERE e.tapestryKey IN $keys AND NOT e:GraphChange` followed by the walk up the class thread, planned by Neo4j 2026.01 from a scan of every Superset: it walked every class thread down to every element before it kept the keys asked. Story 7 rewrote it to open with `UNWIND $keys AS k MATCH (e:TapestryNode {tapestryKey: k})`, so each key is an index seek, and every mark of a 20,000-element concept went from 3.5 s to 1.8 s on a first visit.

`_fields.js`'s `conceptsOfNodes` has the same opening and the same walk. `mapNodes` reads it inside each element write, so `update-node`, `delete-node` and `remove-from-concept` (and every other write through `mapNodes`) pay that cost too. It wasn't measured.

The fix shape: the same `UNWIND` opening, an EXPLAIN check that the plan starts from `NodeUniqueIndexSeek`, and the write suites that read it run green.

**Pointer:** `src/operations/catalog/graph/_fields.js` `conceptsOfNodes`; `src/operations/catalog/graph/_walk.js` `conceptsOf` (the fixed copy); ADR `engineering-team/decisions/tapestry-explorer-read/0007-the-marks-of-a-concepts-elements-checked-in-batches.md` (Amendments 2 and 3); review `engineering-team/reviews/tapestry-explorer-read/7-the-failing-words-of-a-concept.md` (Non-blocking 5).
