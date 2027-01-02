# ADR 0015: Page insides for Nodes, Health Audit, Findings, and search results

**Status:** Proposed
**Date:** 2027-01-01
**Story:** `engineering-team/stories/tapestry-explorer-finish/25-nodes-health-audit-findings-and-search-results.md`

## Context
Nodes, Health Audit (with its four sub-tabs), Findings, and search results already carry Kilim and Linen tokens and list threads where built on shared lists, yet their insides still sit in bordered cards and keep the Explorer's 760 px minimum width floor. Health Audit also borrows two classes (`explorer-picture-card`, `explorer-picture-head`) from the Picture tab.

This record proposes how these four pages are put together from existing design-system parts in both looks, without adding, removing, or changing any words, server calls, or behaviour.

## Decisions

### Decision 1: Pages losing the 760 px floor
`NodesPage.jsx`, `FindingsPage.jsx`, and `SearchResultsPage.jsx` wrap all states (including early returns) in `.explorer-phone-page[data-explorer-phone=""]`. `HealthAuditPage.jsx` passes `phone` to `PageColumns` and wraps its two early returns in the same wrapper so each state carries exactly one mark. The global `.explorer { min-width: 760px }` rule and `data-explorer-phone` opt-out mechanism remain in place until a later closing change.

### Decision 2: Lists that fold and the preview sheet
`PanelsContext.jsx` adds `'nodes'` and `'health-audit'` to its `folded` page kinds array.
- Nodes (whole graph and tapestry) passes `folded`, `onMoved={dropSheet}`, `FoldedNamed` headings on cells after the name, and passes the pressed control as the second argument to `openPreview` so the preview opens as a sheet under the row at 860 px and under and closes when filtering, sorting, or paging moves the rows.
- Node Status, JSON Schemas and Property Trees, and Node Reduction's word table fold at 860 px and under with `FoldedNamed`. "What is in the way" stays unfolded inside a named `ScrollBox`.
- Repeated headings in folded rows use existing column heading strings only.

### Decision 3: Health Audit has its own panel and head, and moves sub-tabs into the left column
`HealthAuditPage.jsx` lays out its panel and head with `explorer-health-audit-panel` and `explorer-health-audit-head`, and drops `explorer-picture-head`. It keeps `explorer-picture-card`, because both looks hang their shared card rule for the main column on that class. The class also clips what runs past the card, so a rule on `.explorer-health-audit-panel` sets `overflow: visible`, and focus rings and threads are drawn whole. The page places its four `NavLink` sub-tabs in `PageColumns`' `controls` prop with `.explorer-tab-words`. Its tab rule is removed from `linen.css` and `LEFT_OUT` in `test/tapestry-explorer-kilim.test.js`. Rules on `.explorer-reduction-rows` and `.explorer-health-rows` remain untouched globally so a concept's Health Audit and a node's Advanced keep their current behaviour.

### Decision 4: Parts used and places without a design part
- Nodes: `BarTable` with `Tag` and `Mark`, `Picks` (`explorer-several`), `Search` (filter box), `Waiting`, `Failure`, `Empty`, `Notice`. Built from existing list rules: the pager, the check-every-word progress line, and the triangle description line.
- Health Audit: `Audit` (Overview and Node Status checks), `Tabs` (left column), `BarTable` (three tables), `Field`-style native selects, `Notice`, `Facts` (split bar key). Built from existing tokens and rules: the native `<progress>` bar, the four-segment split bar and its dots, the collapsible select panel, and the planned-figures list.
- Findings: `Audit` (rules list, no threads and no left thread lane), `Notice`/`Empty` (tight/unjudged states), `Failure` (broken state, kept without adding `role="alert"`), `BarTable` (wefts table inside a named `ScrollBox`, no threads and no left thread lane), `Button` (`variant="secondary"` for "Break it", leaving `ds/Button.jsx` untouched). Built from existing rules: side-by-side button and description rows in the demo panel, and a non-red action button for "Break it". All `BrokenEnds` rules are scoped under `.explorer-findings` so `ChangeFailure` elsewhere is unchanged.
- Search results: `BarTable` (name, kind at the end, places and passage below, no threads), `Empty`, `Failure`, `Waiting`. Built from existing rules: the custom page head matching `GraphHead`'s scale without extra controls, and the pager. All row styles are scoped strictly under `.explorer-search-card` so the top-bar `SearchPanel` dropdown stays unchanged.

### Decision 5: No threads added on Findings or search results
Neither Findings' lists (rules, wefts) nor search results have threads today. Adding threads would invent new thread meanings; both remain without threads and close the empty left thread lane.

## Open questions for the owners
1. Whether Nodes and the three Health Audit tables should fold into bars on a phone.
2. Whether Health Audit's four sub-tabs stay in the left column.
3. Whether "Break it" on Findings stays a `secondary` button rather than gaining a distinct destructive style in the design system.
4. Whether Findings' rules/wefts and search results should remain without threads.

## Consequences
- All four pages work down to 320 px in both Kilim and Linen with zero words changed and zero new server requests.
- `ChangeFailure`, `SearchPanel`, `ConceptHealthAudit`, and the Picture tab remain untouched.
- **Firmware reinstall required?** No.
