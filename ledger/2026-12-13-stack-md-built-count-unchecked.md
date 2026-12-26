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

**Recurred 2026-12-20 (book `node-reduction-checklist`, audit § 4, § 5 and § 7 F9).** Story `node-reduction` #1 built a 90th operation, `graph check-reduction-readiness`, and raised the catalog to 109. `docs/STACK.md:32` still read "89 operations are built: graph 71, … plans 108". Neither the ADR's notes, the Implementer, the Reviewer nor `catalog-counts` noticed, and the close found it. Meanwhile `staging` moved the line to 90, 72 and 109 for `graph concept-integration`. That merge will be silent, and the line must then read 91, 73 and 110 (row `2026-12-21-node-reduction-close-awaits-staging`).

**Recurred, seen 2026-12-26 (book `node-reduction-verdict`, audit § 7 F12).** On staging at `f7c8b4788`, `docs/STACK.md:32` reads "95 operations are built: graph 76, … plans 114". There are 98, graph 79, and the catalog plans 117. The line was right when #619 merged. Three reads that came later, from the Health Audit's books, left it behind.

**Pointer:** `engineering-team/reviews/tapestry-explorer-nodes/4-advanced-neo4j-properties.md` (Harness friction 1); `docs/STACK.md`; `test/operations/catalog-counts.test.js`; `engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.test-plan.md` § "Corrections at Implementation".
