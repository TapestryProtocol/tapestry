# A concept's Health Audit tab says "Could not be checked" of a JSON Schema that is missing or can't be used

**Id:** 2026-12-24-concept-tab-softer-on-unusable-schema
**Type:** feature
**Opened:** 2026-12-24 (the review of graph-health-overview #1)
**Status:** OPEN
**Done:** —

When the Tapestry LMDB holds nothing readable for a concept's JSON Schema, or holds a JSON Schema that can't be used, three places judge it:
- **The whole graph's table** marks its "JSON Schema" cell "None" or "Can't be used", in the look of "Fails".
- **The whole graph's Overview** says "Fails".
- **The concept's own Health Audit tab** says "Could not be checked", and so may its overall answer.

The owner chose on 2026-12-24 to keep the Overview's "Fails" and to bring the concept's own tab into line later. On that day no concept of david.tapestry.ninja had this fault.

A change is in `propertyTreeOf`, which counts the primary property and the match alone. It departs from ADR `concept-health-audit/0001` Decision 3, so it needs an amendment there. HC10 of `test/operations/graph/check-concept.test.js` pins today's answer, and CJ11 of `check-json-schemas.test.js` names the concepts where the two differ. Whether `graph check-concept` has other callers that rely on it was not looked at.

**Pointer:** `src/operations/catalog/graph/_conceptHealth.js`; `src/lib/explorerJsonSchemas.js` (`markOf`); ADR `graph-health-overview/0001` Amendment 1
