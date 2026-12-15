# Review: Search and the results page

**Verdict: PASS**
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0003-search-and-the-results-page.md`
**Test plan:** `engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.test-plan.md`

## Findings

1. **Dedicated Explorer search read (`src/operations/catalog/graph/search-explorer.js`, `test/helpers/fulltextFake.js`, `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`):**
   - Preserves `graph search` (`test/operations/graph/search.test.js` `34/34` passing) while providing `GET /api/tapestry/graph/search-explorer` with `graph_search_text` prefix queries (`<word>*`), D53 non-concept exclusions (excluding tag nodes, change entries, person nodes, placeholders, and nodes outside every concept), deduplicated concept/header rows (`hasSuperset`), `Name` -> `Description` -> field ranking, all matched `places`, `passage` (`<= 200` chars), B11 concept placement specificity order, and offset/limit paging.
   - Complies with `G18` (`labels(n)` inspection in JS instead of `:NostrEvent` in Cypher), `HM1` (`words` and `results` named in backticks), `HM23` (`graph search-explorer` added to `SKILL.md`), and `S1`.

2. **Pure search helpers, words, addresses, and trail (`src/lib/explorerSearch.js`, `src/lib/explorerWords.js`, `src/lib/explorerAddress.js`, `src/lib/explorerTrail.js`, `ui/vite.config.js`):**
   - `explorerSearch.js` is zero-require CommonJS aliased as `@tapestry/explorerSearch` (`S2`), covering `parseKeyInput` (bare UUID and `tapestry:<uuid>`), `searchUrl`, no-route `resultHref` (`B25`), `resultKindParts` (`K3`/`K4`/`K5`/`K6`), word-start `highlightPassage`, and `moveMark`.
   - `explorerWords.js` holds `B13`, `K25`, `L6`, `W5`, `X10`, `X42`, `X52`–`X59`, and `X213` verbatim (`W2`, `S7`).
   - `explorerAddress.js` and `explorerTrail.js` support `/explorer/search?q=...` and the `Whole graph › Search “{words}”` trail.

3. **UI components, Not-found focus handoff, and CSS (`ui/src/pages/explorer/SearchBox.jsx`, `SearchPanel.jsx`, `SearchResultRow.jsx`, `SearchResultsPage.jsx`, `SearchFocusContext.js`, `NoNode.jsx`, `ExplorerPage.jsx`, `explorerRoutes.jsx`, `explorer.css`):**
   - Context row mounts `SearchBox` at its trailing edge with visible label `X10` and no `placeholder`, floating panel (`L6`, `560 px`, `z-index: 30`) with `< 2` chars `X56`, up to 8 rows + `X213`, keyboard `ArrowDown`/`ArrowUp`/`Enter`/`Escape`, pasted-key row `X55`, and `B34` loading (`X57` + 3 skeleton rows preserving earlier rows), error (`X42` + `X33`), and empty (`X58`) states.
   - `SearchResultsPage` (`/explorer/search`) renders `P12` (`K25`, `X52`, `X53`, 25 rows/page + `Previous`/`Next` `X71`) with no tabs, list toggle, or `Preview`.
   - `NoNode.jsx` renders `"Search the whole graph"` (`X51[1]`) focusing and clearing the search box without moving (`D56`).
   - All CSS uses tokens under `.explorer`, zero motion, and explicit `:hover` link colors (`T8`).

## Verification

- `node test/operations/graph/search-explorer.test.js`: 2/2 passed (`SX1`–`SX11`).
- `node test/operations/graph/search.test.js`: 34/34 passed.
- `node test/operations/graph-fake.test.js`: 37/37 passed.
- `node test/operations/graph/loops-sweep.test.js`: passed.
- `node test/operations/help-matches-answers.test.js`: 24/24 passed.
- `node test/operations/lifecycle/tapestry-key-paths.test.js`: 20/20 passed.
- `node test/operations.test.js`: 3666 passed, 0 failed, 20 skipped.
- All 43 `test/tapestry-explorer-*.test.js` suites: 43/43 passed (`5/5` in `search-lib`, `5/5` in `search`, `11/11` in `wiring`, `26/26` in `trail`, `7/7` in `panels`, `tokens`).
- `stack-free-npm-test.test.js` `.run()`: 6 passed, 0 failed, 1 skipped (`G2`, no local control panel running).
- `npm --prefix ui run build`: succeeded (`vite build`).
- `bash scripts/harness-lint.sh`: clean (0 violations).
- `~/.tapestry/lmdb`: absent.
