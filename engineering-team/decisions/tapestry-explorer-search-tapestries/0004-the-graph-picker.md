# ADR 0004: The graph picker

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/2-the-graph-picker.md`

## Context

The Explorer needs a shared graph picker (`B3`) in the context row so readers can inspect counts for every kind of graph (`"Whole graph"`, `"Tapestry"`, `"Brain"`, `"One concept's own graph"`, `"Other"`), switch between `"Whole graph"` and any named tapestry, update the picker label (`X8`/`X9`), `"Whole graph"` shortcut link, search box label (`X10`/`X11`), and trail root (`B13` rule f), and preserve the active tapestry in the URL (`?graph={tapestryKey}` per `B24`).

On `staging`, `graph list-tapestries` returns paged tapestries ordered by `tapestryKey` (with optional `lists` filtering), while no operation returns counts across all graph kinds or tapestries sorted by name for the picker.

## Decision

### Decision 1: Dedicated Explorer read (`graph list-graphs`)

Add `src/operations/catalog/graph/list-graphs.js` (`GET /api/tapestry/graph/list-graphs`, `access: 'owner-and-admins'`, read-only `D3`, POV-aware via `R.POV_INPUT`):
- **Inputs:** `{ pov: R.POV_INPUT }`.
- **Counting & deduplication (call 17 / `D8`):**
  1. **Tapestry (`tapestry`):** kept non-`GraphChange` keyed elements of `firmwareUuid('tapestry')` via `_walk.js`, mapped through `R.nodeOf(r, pov.own)` and sorted in name order (case-insensitive `name`, then exact `name`, then `tapestryKey`, unnamed last).
  2. **Brain (`brain`):** kept non-`GraphChange` keyed elements of `firmwareUuid('brain')` (returns `0` when the concept is not installed), excluding keys already in `tapestry`.
  3. **One concept's own graph (`conceptGraph`):** union of kept non-`GraphChange` keyed elements of `firmwareUuid('concept-graph')` AND distinct kept non-`GraphChange` keyed nodes wired via `IS_THE_CONCEPT_GRAPH_FOR` (`rels.GRAPH`) to a `ConceptHeader` or `ListHeader`, excluding `tapestry` and `brain` keys.
  4. **Other (`other`):** union of kept non-`GraphChange` keyed elements of `'graph'`, `'property-tree-graph'`, and `'core-nodes-graph'` AND distinct kept non-`GraphChange` keyed nodes wired via `IS_THE_PROPERTY_TREE_GRAPH_FOR` (`rels.TREE`) or `IS_THE_CORE_GRAPH_FOR` (`rels.CORE`) to a `ConceptHeader` or `ListHeader`, excluding `tapestry`, `brain`, and `conceptGraph` keys.
- **Output:** `{ pov, counts: { tapestry, brain, conceptGraph, other }, tapestries }`, with `` `tapestries` `` documented in backticks in `description` (`HM1`) and catalogued in `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`, and `test/tapestry-explorer-wiring.test.js`.

### Decision 2: URL state (`graphOf` / `withGraph`) and trail integration

- Extend `src/lib/explorerAddress.js` with `graphOf(search)`, `withGraph(url, graphKey)`, `conceptsPath(graphKey)`, `nodesPath(graphKey)`, `picturePath(graphKey)`, `searchPath(q, page, graphKey)`, and `page.graph` in `pageOf(pathname, search)`. Absent/invalid/`whole` maps to `null` (Whole graph).
- Extend `src/lib/explorerTrail.js` (`addressOf`, `linkTo`, `tabTo`, `stepLinks`, `stepLabel`) so `{ graph: true, tapestry }` renders the cut tapestry name (falling back to key prefix or `X84`) and preserves `?graph={tapestryKey}` on links and tabs. Choosing `"Whole graph"` or any tapestry navigates to `conceptsPath(nextGraph)` with no `route` query parameter, starting a fresh trail (`B13` rule f).

### Decision 3: Pure view-model helper (`explorerGraphPicker.js`) & words

- Add `L12`, `L14`, `X9`, `X11`, `X44`, `X60`–`X66`, and `FILLS.listOfGraphs` verbatim to `src/lib/explorerWords.js`.
- Add pure CJS module `src/lib/explorerGraphPicker.js` (aliased as `@tapestry/explorerGraphPicker` in `ui/vite.config.js` and included in `build.commonjsOptions.include`) providing `KINDS`, `DEFAULT_KIND`, `graphsUrl()`, `pickerButtonLabel()`, `searchBoxLabel()`, and `rightPaneModel()`.

### Decision 4: UI (`GraphContext`, `GraphPicker`) and Explorer chrome wiring

- `GraphContext.jsx` tracks `graphKey = graphOf(location.search)` and fetches `list-graphs?pov=everyone` on demand when the picker opens (and on initial open if `graphKey` is already in the URL so direct links resolve the tapestry name). `401`/`403` routes to `onReadStatus`.
- `GraphPicker.jsx` mounts in `.explorer-context-row` between `listToggle` and `Trail`, rendering the trigger button (`X8`/`X9`), the adjacent `"Whole graph"` link (`X8`) while a tapestry is selected, and the `560 px` two-pane `role="dialog"` (`L14`) with `B34` loading (`X195` + `24 × 12` count bars), failure (`X44` + `X33`), and empty/unchoosable states (`X61`–`X65`), `Escape` close handling, and Dark/Light styles in `explorer.css`.
- `SearchBox.jsx` and `GraphTabs.jsx` read `useGraph()` to switch search label (`X10`/`X11`) and preserve `?graph={tapestryKey}` in URLs.

## Consequences

- `graph list-tapestries` retains its existing `lists` and cursor-paging contract for `ConceptOverview` while `graph list-graphs` gives the picker an unpaged single-roundtrip snapshot of counts and sorted tapestries.
- Subsequent tapestry stories can read `useGraph().graphKey` and `pageOf().graph` to filter tables/search/picture and handle cross-tapestry edge notices without changing the picker contract or address schema.
- URLs inside a tapestry remain backwards-compatible with whole-graph URLs whenever `?graph=` is omitted or `whole`.
