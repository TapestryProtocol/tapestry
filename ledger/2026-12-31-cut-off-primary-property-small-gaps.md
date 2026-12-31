# Small gaps around a primary property that was cut off from its concept

**Id:** 2026-12-31-cut-off-primary-property-small-gaps
**Type:** bug
**Opened:** 2026-12-31 (story `graph-operations-first-slice` #139, review round 2, findings 13, 15 and 16)
**Status:** OPEN
**Done:** —

**What was seen.**
1. The guard over protected concepts makes four more reads for each protected or control concept with no primary property, twice for each write by an admin. A concept from a firmware v2 file normally has none, so each protected one would pay for it every time and find nothing. No instance runs that firmware with protected concepts today. The time on a real Neo4j isn't measured.
2. A protected concept in the new shape that has lost every core node doesn't hold its cut-off primary property, though the search can still find it.
3. No test covers the Property tree picture where one trunk joins links of two kinds. Its label names both, and the trunk's own `type` is the first kind; nobody sees the second today.

**Fix shape.** In `nodesOf`, skip a file's concept, or read all such concepts in one statement, and go over every key asked for instead of those with a core node; add a case to BS8 and to OP8.

**Pointer:** `src/operations/protected.js` (`nodesOf`); `src/operations/catalog/graph/_concepts.js` (`cutOffPrimaries`); `src/lib/explorerPicture.js` (`layoutTreePicture`); `engineering-team/reviews/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md`.
