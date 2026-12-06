# Rule 12's graph scan walks every element on each read, so a full check's cost grows with the square of the graph

**Id:** 2026-12-03-rule-12-scan-walks-every-element
**Type:** cleanup
**Opened:** 2026-12-03 (graph-operations-first-slice #53, from its review)
**Status:** OPEN
**Done:** —

`rules check` over the graph reads rule 12's items 500 at a time (ADR graph-operations-first-slice/0053 Decision 3). Each read of `word-types-hold-concept-keys`'s scan starts from every concept header and list header, walks to every element, and only then sorts and cuts to 500. A call is still bounded by its items and its time. The cost of one read grows with the graph, and so the cost of a whole check grows with its square.

Seen on Neo4j 5.26 with 30,000 elements: a read of 500 keys cost 249,000 to 310,000 database hits. The story's review saw about 150,000 hits at 20,000 elements.

A read led by the key's index answered the same 500 keys for about 12,000 hits:

```
MATCH (e:TapestryNode)
WHERE e.tapestryKey > $after AND NOT e:GraphChange AND NOT e:NostrEventTag
  AND EXISTS { MATCH (h)-[:IS_THE_CONCEPT_FOR]->(:Superset)-[:IS_A_SUPERSET_OF*0..]->()-[:HAS_ELEMENT]->(e) WHERE h:ConceptHeader OR h:ListHeader }
RETURN e.tapestryKey AS key ORDER BY key LIMIT 500
```

The relationship types are the ones `_concepts.js`'s `rel()` names. Story 53 left what rule 12 reads as it was, as the answers on pull request #248 asked, so this change waits on that being settled. The reads of rules 6 and 11 cost about 4,000 hits each and need nothing.

**Pointer:** `src/operations/rules/word-types-hold-concept-keys.js` (`scan`, the `graph` scope); ADR graph-operations-first-slice/0053, Consequences and Measured.
