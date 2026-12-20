# graph concept-integration's lines, and its walks, still grow with the concepts in view; paging or a cap is the owner's question

**Id:** 2026-12-20-concept-integration-grows-with-concepts
**Type:** feature
**Opened:** 2026-12-20 (book `tapestry-explorer-concept-headers-only`, review round 2, ADR 0001 Amendment 1)
**Status:** OPEN
**Done:** —

ADR `tapestry-explorer-concept-headers-only/0001` Amendment 1 bounds `graph concept-integration` against sets anyone may add: one budget of 1,000,000 steps covers its route searches and loop listings, and the answer lists at most 50,000 relationships. Two things it leaves unbounded both grow with the concepts in view, not with the sets above or under one concept:

- **The lines.** At most three for each ordered pair of concepts in view, as Decision 1 has it: 50 concepts above a chain of 400 sets and 50 under it give 2,500 lines, and 200 and 200 give 40,000 (a 15 MB answer, 121 ms).
- **The walks.** Two for each concept in scope, each linear in the relationships above that concept's starts: 1,000 concepts under one chain of 3,000 sets took 1.5 s and 209 MB in the prototype. Statement 4's walk in Neo4j (`MATCH (st)<-[:IS_A_SUPERSET_OF*0..]-(z)` from each superset) grows the same way, so a fix belongs in both.

Past the budget a line keeps the routes it found, perhaps none. The Explorer still draws it, but its preview's "Behind this line" (X268) then lists nothing, and the design guide has no words to say that the routes were not listed. That needs the owner's words if it is to say more.

From the owner's point of view the instance holds 98 concepts and staging 57, with every route one step, so neither is near these figures. From everyone's point of view anyone can add concept headers. The owner decides whether the read pages its lines, caps the concepts in view, or leaves this as it is. Sharing the walks between concepts that sit under the same sets would cut the second cost, but not the first.

**Pointer:** `engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md` § Amendment 1, "What stays unbounded"; review round 2 Blocking 2 in `engineering-team/reviews/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`.
