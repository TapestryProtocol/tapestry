# Test Plan: A tapestry as the graph in view, and its page

**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/4-a-tapestry-as-the-graph-in-view-and-its-page.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0005-a-tapestry-as-the-graph-in-view-and-its-page.md`

## Approach

Stack-free verification across two new suites plus extended backend/wiring suites:

1. **`test/operations/graph/describe-tapestry.test.js`** (auto-discovered by `operations.test.js`): verifies `GET /api/tapestry/graph/describe-tapestry` (`DT1`–`DT6`) — metadata/description, `concepts` excluding element-only headers, `nodes` with `inBy` precedence (`tapestry-list` > `concept-graph` > `class-thread`) and tag-node exclusion, `missing` rows (`B29`), tapestry-only `labels`, filtered `picture` (`inTapestry` flags & Call 50 exclusion of outside supersets), 404 unknown-node & 401/403 auth.
2. **`test/operations/graph/search-explorer.test.js`** (`SX12`): verifies `tapestry` query parameter restricts results inside the tapestry, surfaces ideas reached via class thread, excludes outside nodes, and refuses 404 for unknown tapestry.
3. **`test/tapestry-explorer-tapestry-lib.test.js`** (registered in `test/registry.js`): checks zero-require CJS, verbatim `WORDS`/`FILLS` against `design-words.md`, `explorerSearch.js` `searchUrl` with `tapestry`, and `explorerTapestry.js` helpers.
4. **`test/tapestry-explorer-tapestry.test.js`** (registered in `test/registry.js`): mounts `ExplorerPage` via `jsxRender.js` and verifies `P4` head (`K2`, 6-line clamp + `X70`), 3 tabs (`X172`, no Relationships), `TapestryConceptsTable` (`X87`, `L20`, `L16`), `TapestryNodesTable` (`CP9`, `L22` without counts, `X173`/`X174` hint, `X175`/`X176` missing rows, `L17`), tapestry `GraphPicture` (`X189`, `X190`, `X187`), tapestry Search (`K25`, `X53`, `X57`, `X58` + `X59`), and `WordPartBlock` `X157` link.

## Traceability matrix

| Criterion | Coverage |
|---|---|
| **AC 1** Tapestry page (`P4`, `B32`), `K2`, clamped description, 3 tabs, `X157` | `DT1`, `TP-UI-1`, `TP-UI-5` |
| **AC 2** Membership & Concepts tab (`L20`, `X87`, no element-only headers) | `DT1`, `DT2`, `TP-UI-2` |
| **AC 3** Nodes tab (`CP9`, `L22`, `X173`, `X174`, `X175`, `X176`) | `DT3`, `DT4`, `TP-LIB-3`, `TP-UI-3` |
| **AC 4** Picture tab (Call 50, all lines shown, `X187` join preview, `X190`) | `DT5`, `TP-UI-4` |
| **AC 5** Tapestry search (`K25`, `X53`, `X57`, `X58`, `X59`, trail rule f) | `SX12`, `TP-LIB-3`, `TP-UI-6` |
| **AC 6** Designed states (`B34`) Light & Dark + auth | `DT6`, `TP-UI-2`, `TP-UI-3`, `TP-UI-4`, `tokens.test.js` |
