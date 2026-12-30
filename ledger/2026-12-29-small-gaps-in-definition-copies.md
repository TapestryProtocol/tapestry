# Three small gaps in how outdated copies of definitions are reported and rebuilt

**Id:** 2026-12-29-small-gaps-in-definition-copies
**Type:** bug
**Opened:** 2026-12-29 (story `graph-operations-first-slice` #138, review round 4, findings 17 to 19)
**Status:** OPEN
**Done:** —

**What was seen.**
1. `graph describe-concept` says that bringing a concept in line is refused where it would have to change another author's node, but leaves that out when the only such node is the concept's primary property.
2. A rename can keep a field inside the copy of a property whose own node says that it isn't an object, when the JSON Schema and the copy both have that field. The reviewer saw no way to get there but a copy edited by hand. `graph align-properties` repairs it.
3. No test fails if a copy is judged against the JSON Schema's text, instead of its own, for a field that has no node. The code is right today.

**Fix shape.** Count the top node in `inTheWay`; keep a held field in `listOf` only where the child's node has the type object; add a copy with stale text for such a field to PD23.

**Pointer:** `src/operations/catalog/graph/describe-concept.js` (`inTheWay`); `src/operations/catalog/graph/_properties.js` (`listOf`, `listsBehind`); `engineering-team/reviews/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.md`.
