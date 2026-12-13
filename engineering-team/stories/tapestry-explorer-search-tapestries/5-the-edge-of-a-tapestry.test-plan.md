# Test Plan — Story 5: The edge of a tapestry

**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/5-the-edge-of-a-tapestry.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0006-the-edge-of-a-tapestry.md`

All verification is stack-free and runs through `test/registry.js` and `npm --prefix ui run build`.

| ID | Scope | Level | Suite |
|---|---|---|---|
| EDGE-LIB-1 | `explorerWords.js` holds `X67`, `X68`, `X241` verbatim from `design-words.md` | Unit | `test/tapestry-explorer-edge-lib.test.js` |
| EDGE-LIB-2 | `heldKeySets`, `isOutsideTapestry`, `orderSeenFromConcepts`, `edgeNoticeParts` in zero-require `src/lib/explorerTapestry.js` | Unit | `test/tapestry-explorer-edge-lib.test.js` |
| EDGE-UI-1 | Outside link by key shows `X241` `"outside {tapestry}"`; following it widens to whole graph (`X8`/`X10`), shows `X67`, and `"Back to {tapestry}"` returns to the page left | UI / JSX | `test/tapestry-explorer-edge.test.js` |
| EDGE-UI-2 | Direct outside node/concept URL (or pasted key) widens automatically with `X67` shown immediately while the node page reads | UI / JSX | `test/tapestry-explorer-edge.test.js` |
| EDGE-UI-3 | `SeenFromSwitch` lists outside concepts last with `X68` and choosing one widens to whole graph with `X67` | UI / JSX | `test/tapestry-explorer-edge.test.js` |
| EDGE-UI-4 | 404 (`gone`) hides `X67`; explicit `GraphPicker` choice clears `X67`; Light/Dark `explorer.css` keeps `T8` & zero motion | UI / JSX | `test/tapestry-explorer-edge.test.js` |
