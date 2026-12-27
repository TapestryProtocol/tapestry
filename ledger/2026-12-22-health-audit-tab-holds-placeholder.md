# The Explorer's Health Audit tab holds its place in words: the checks it names are not designed or built

**Id:** 2026-12-22-health-audit-tab-holds-placeholder
**Type:** feature
**Opened:** 2026-12-22 (branch `feat/explorer-health-audit-tab`, at the owner's request)
**Status:** OPEN
**Done:** —

**What shipped.** Commit `d9cd4c6d4` gives the whole graph's page and a tapestry's page a fourth tab, Health Audit, after Picture. It has four sub-tabs: Overview, Node Status, JSON Schemas and Property Trees, and Node Reduction. Each says in words what it will show. No sub-tab reads anything, and nothing on the server changed.

**How it was made.** Outside the per-story cycle, as a small change with the owner present (`engineering-team/workflows/0-intake.md` step 3), so it has no story, ADR or test plan. The owner chose the tab's name and the sub-tabs' names, and wrote the Overview's text. The one-line texts of the other three sub-tabs were drafted from it. The review is `engineering-team/reviews/tapestry-explorer-health-audit/placeholder-tab.md`.

**What is owed: the audit itself.** It starts with product questions, so it starts with the product team's flow and not with code. The Overview's text (HA3 to HA7 in `product-team/guides/tapestry-explorer-design-words.md`) is the owner's outline:
- **Checks on the tapestry in view:** orphaned nodes; nodes that do not validate, by category; tapestryKeys that are missing or not unique, and how many there are of each kind; whether each JSON Schema has a property tree and matches it; nodes not in their reduced state.
- **Stats of the databases:** Neo4j's nodes, edges and size; nodes with and without a Tapestry LMDB file, and the LMDB's size; strfry's events and size. The outline leaves open whether these stand on this tab or on a companion tab.

**Questions the design has to settle.**
- **Two names close to names already in use.** A word's Advanced has "Node reduction", one word's readiness checklist (story node-reduction #1). This tab's "Node Reduction" is about every node of the graph. The older concept pages have a "Health Audit" of their own (BIBLE §9), whose verdicts OPEN.md rows 219 and 230 question.
- **What a tapestry's stats are.** The database stats describe the whole instance, and this tab also opens on one tapestry.
- **The words have had no design pass.** HA1 to HA10 stand on no screen of the design canvas, and the Overview's text reads as an outline for whoever builds it. The Explorer opens only to an instance's owner and admins, so they are who sees it until then.
- **The PRD still lists three tabs.** `product-team/prd/tapestry-explorer.md` names "Concepts", "Nodes" and "Picture" where it describes the graph's page and a tapestry's page. The design guide and the words file name the fourth.

**Progress (2026-12-24):** for the whole graph, "JSON Schemas and Property Trees" is designed and built (story `graph-health-audit` #1, closed on its branch). Still owed: the other three sub-tabs, and all four for one tapestry. `engineering-team/audits/graph-health-audit/prd-seed.md` is where their design can start.

**Progress (2026-12-24):** for the whole graph, "Overview" is built too, with one check's result (story `graph-health-overview` #1). Still owed: "Node Status", next in that book, "Node Reduction", the four other checks and the stats on the Overview, and all four sub-tabs for one tapestry.

**Progress (2026-12-25):** for the whole graph, "Node Status" is built, and the Overview shows every check's result (stories `graph-health-overview` #2 and #3; the book is closed). Still owed: "Node Reduction", the stats, and all four sub-tabs for one tapestry. `engineering-team/audits/graph-health-overview/prd-seed.md` is where their design can start.

**Progress (2026-12-27):** for the whole graph, "Node Reduction" is built (story `graph-node-reduction` #1; the book is closed). Still owed: the stats, and all four sub-tabs for one tapestry. `engineering-team/audits/graph-node-reduction/prd-seed.md` is where their design can start, with the seed it names.

**Pointer:** `ui/src/pages/explorer/HealthAuditPage.jsx`; `src/lib/explorerAddress.js` (`HEALTH_AUDIT_PARTS`); `src/lib/explorerWords.js` (HA1 to HA10); `test/tapestry-explorer-picture.test.js` (PP1a, PP1b); `test/tapestry-explorer-tapestry.test.js` (TAP-UI-5).
