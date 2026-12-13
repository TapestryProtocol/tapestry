# Test Plan: The graph picker

**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/2-the-graph-picker.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0004-the-graph-picker.md`

## Approach

Stack-free verification across three new test suites plus existing Explorer wiring, words, token, catalog, and lint gates:

1. **`test/operations/graph/list-graphs.test.js`** (auto-discovered by `test/operations.test.js`): tests `GET /api/tapestry/graph/list-graphs` via `operationsHarness.js` and `graphFake.js` for POV filtering, tapestry name-order sorting, Brain=0 fallback and populated Brain count, call-17 / `D8` filing (`conceptGraph` vs `other`) without double counting across element walks and core-node wiring, unnamed tapestries, and read-only enforcement.
2. **`test/tapestry-explorer-graph-picker-lib.test.js`** (registered in `test/registry.js`): verifies pure CJS compliance (`L1`), verbatim `WORDS` & `FILLS` against `product-team/guides/tapestry-explorer-design-words.md`, `explorerAddress.js` (`graphOf`, `withGraph`, `conceptsPath`, `nodesPath`, `picturePath`, `searchPath`, `pageOf`), `explorerTrail.js` (named tapestry graph step label, link `?graph=` preservation), and `explorerGraphPicker.js` (`KINDS`, `pickerButtonLabel`, `searchBoxLabel`, `rightPaneModel`).
3. **`test/tapestry-explorer-graph-picker.test.js`** (registered in `test/registry.js`): source & UI integration checks over `GraphContext.jsx`, `GraphPicker.jsx`, `ExplorerPage.jsx`, `useTrail.js`, `SearchBox.jsx`, `GraphTabs.jsx`, and `explorer.css` (Light/Dark tokens, two-pane dialog layout, `L12`/`L14`/`X44`/`X60`–`X66`/`X195`, Escape & click-outside close, `?graph=` preservation).
4. **Updated existing checks:** `test/tapestry-explorer-wiring.test.js` (`ALIASED_MODULES` + `@tapestry/explorerGraphPicker`, `ADDRESSES` + `/api/tapestry/graph/list-graphs`), `test/operations.test.js` (`HM1` / `HM23`), `npm --prefix ui run build`.

## Traceability matrix

| Criterion | Coverage |
|---|---|
| **AC 1** Context row & two-pane picker | `GP-LIB-1`..`GP-LIB-4`, `GP-UI-1`..`GP-UI-3` (`X8`, `L12`, `L14`, `X60`, `X66`) |
| **AC 2** Right pane by kind & sorted tapestries | `LG1`–`LG4`, `GP-LIB-3` (`rightPaneModel`), `GP-UI-2` |
| **AC 3** Brain / One concept's own graph / Other | `LG5`–`LG7`, `GP-LIB-3` (`X61`–`X64`), `GP-UI-3` |
| **AC 4** Choosing a tapestry & Escape close | `GP-LIB-2`, `GP-LIB-4`, `GP-UI-4` (`X9`, `X11`, `X8` beside picker, trail root, Esc) |
| **AC 5** Choosing `"Whole graph"` | `GP-LIB-2`, `GP-UI-5` (`X8`, `X10`, fresh trail) |
| **AC 6** Bookmarkable `?graph=` & history | `GP-LIB-2` (`graphOf`, `withGraph`, `pageOf`, `explorerTrail`), `GP-UI-6` |
| **AC 7** Designed states (`B34`) & Light/Dark CSS | `LG8`, `GP-LIB-3`, `GP-UI-7` (`X195`, `24×12` count skeleton, `X44` + `X33`, `X61`/`X64`/`X65`, 401/403, CSS) |
| **Wiring, catalog, build & lint** | `operations.test.js`, `tapestry-explorer-wiring.test.js`, `ui` build, `harness-lint` |
