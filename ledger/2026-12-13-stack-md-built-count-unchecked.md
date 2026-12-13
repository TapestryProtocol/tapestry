# Nothing checks STACK.md's count of built operations, so it drifts unseen

**Id:** 2026-12-13-stack-md-built-count-unchecked
**Type:** meta
**Opened:** 2026-12-13 (tapestry-explorer-nodes #4 review, harness friction 1; Loom A11.17)
**Status:** OPEN
**Done:** —

**What was seen.** On staging on 2026-12-13, `docs/STACK.md` read "69 operations are built: graph 51, rules 4, import 2, export 2, lifecycle 10. GRAPH_OPERATIONS_CATALOG.md plans 88." The loader registered 77 operations (graph 59), and the catalog planned 96.

**Why nothing caught it.** `operations/catalog-counts` checks only that the catalog's "At a glance" agrees with the catalog's own rows, and its CC4 forbids any test from stating a count. Nothing reads STACK.md's line, so each story that added an operation could leave it behind without any test noticing.

**What it cost.** ADR tapestry-explorer-nodes/0004 Decision 9 worked its figures out from that line ("70 operations are built: graph 52 … plans 89"). Story 4's Implementation recounted from the loader instead and wrote 78, graph 60, plans 97. The owner ratified that at the Implementation gate, and the test plan records it.

**Fix shapes, not decided.**
- A check that STACK.md's built count and its per-group counts equal the loader's registry, and that its "plans N" equals the catalog's "At a glance" total.
- Or drop the figures from STACK.md and point at the catalog, which is already checked.

**Pointer:** `engineering-team/reviews/tapestry-explorer-nodes/4-advanced-neo4j-properties.md` (Harness friction 1); `docs/STACK.md`; `test/operations/catalog-counts.test.js`; `engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.test-plan.md` § "Corrections at Implementation".
