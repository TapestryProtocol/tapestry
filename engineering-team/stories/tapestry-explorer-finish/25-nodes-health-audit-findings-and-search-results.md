# Story 25: Page insides for Nodes, Health Audit, Findings, and search results

**Status:** Proposed, waiting for the owners' approval
**Created:** 2027-01-01
**Type:** Improvement

## Background
Nodes, Health Audit (with its four sub-tabs), Findings, and search results carry the Kilim and Linen tokens and, where they use the shared table or lists, bars and threads. Their inner markup still sits inside nested bordered cards and keeps the 760 px minimum width floor, so they cannot be read comfortably on a phone. This story builds their insides from the design system's parts across both looks without adding, removing, or changing any words, server calls, or behaviour.

## User-facing description
As a reader, I want Nodes, Health Audit, Findings, and search results to sit directly on the page ground with consistent bars, fact lines, tabs, waiting/failure/empty states, and single-column phone layouts down to 320 px in both Kilim and Linen.

## Acceptance criteria
- [ ] AC1: Nodes (`/explorer/nodes`, with and without `?graph=`) drops the 760 px floor in every state (including early returns), sits directly on the page ground, folds its rows at 860 px and under with repeated headings via `FoldedNamed` and a reachable sort control for each sortable column, keeps Tapestry Nodes' "In by" button reachable at 44 px height, and opens Preview as a sheet under the row at 860 px and under while dropping it on filter, sort, or page change.
- [ ] AC2: Health Audit (`/explorer/health-audit` and its four sub-tabs, with and without `?graph=`) drops the 760 px floor in every state, has its own panel and head, drops `explorer-picture-head` and keeps the shared card class `explorer-picture-card`, moves its four sub-tab links into `PageColumns`' left column (`controls`) with `explorer-tab-words`, folds Node Status, JSON Schemas, and Node Reduction tables at 860 px and under, keeps "What is in the way" unfolded inside a named `ScrollBox`, removes `white-space: nowrap` from `.explorer-row-of`, and styles the split bar key as fact lines and the select panel controls cleanly without disturbing a concept's Health Audit tab.
- [ ] AC3: Findings (`/explorer/findings`) drops the 760 px floor, renders rules as Audit bars without threads or an empty left thread lane, renders the wefts table inside a named `ScrollBox` as BarTable rows without threads or a left thread lane, draws "Break it" as `variant="secondary"` instead of red `destructive` (leaving `ds/Button.jsx` unchanged), and scopes all `BrokenEnds` rules under `.explorer-findings` so `ChangeFailure` elsewhere is unchanged.
- [ ] AC4: Search results (`/explorer/search?q=`) drops the 760 px floor, keeps its custom head at 32 px (28 px under 700 px) with `overflow-wrap: anywhere` for long queries, strips the outer card box, and renders rows strictly under `.explorer-search-card` as BarTable rows without threads in name/kind/passage order (leaving `SearchPanel` dropdown unchanged), with legible `.explorer-search-hit` contrast in both looks, Light and Dark, and forced colours.
- [ ] AC5: Every page keeps every word, link, control, server call, order, and keyboard path unchanged (`src/lib/explorerWords.js` untouched).
- [ ] AC6: No control or text sits under a thread at any width from 320 to 1440 px, nothing overflows sideways outside a keyboard-reachable scroll box, forced colours keep all text and controls readable and distinct in light and dark themes, and no `white-space: nowrap` holds a name, type, key, or count.
- [ ] AC7: New and changed stylesheet rules are placed after the Health Audit rules in `explorer.css`, `kilim.css`, and `linen.css` and are held by `test/tapestry-explorer-page-insides.test.js` (registered in `test/registry.js`).

## Concepts touched
None.

## Out of scope
- Any change to `src/lib/explorerWords.js`, `ds/Button.jsx`, `ds/Card.jsx`, `ExplorerTable.jsx`, `PageColumns.jsx`, the Picture tab, `SearchPanel.jsx`, `ConceptHealthAudit.jsx`, or `ChangeFailure.jsx`.
- Removing the global `.explorer { min-width: 760px }` floor rule or `data-explorer-phone` mechanism.
- Adding threads to Findings' rules/wefts or to search results.
- Adding `role="alert"` to Findings' existing broken verdict box.

## Open questions
- Whether Nodes and the three Health Audit tables should keep folding into bars on a phone.
- Whether Health Audit's four sub-tabs stay in the left column.
- Whether "Break it" on Findings stays a `secondary` button.
- Whether Findings' rules/wefts and search results stay without threads.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0015`](../../decisions/tapestry-explorer-finish/0015-nodes-health-audit-findings-and-search-results.md)
- Test plan: [`25-nodes-health-audit-findings-and-search-results.test-plan.md`](./25-nodes-health-audit-findings-and-search-results.test-plan.md)
