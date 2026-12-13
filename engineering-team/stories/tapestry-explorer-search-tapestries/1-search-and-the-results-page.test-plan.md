# Test Plan: Search and the results page

**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0003-search-and-the-results-page.md`

## Approach

Stack-free verification across four suites (plus wiring & token gates):

1. **`test/operations/graph/search-explorer.test.js`** (auto-discovered by `test/operations.test.js`): exercises `GET /api/tapestry/graph/search-explorer` through `operationsHarness.js` over a seeded fake graph (`graphFake.js` + updated `fulltextFake.js` prefix support).
2. **`test/tapestry-explorer-search-lib.test.js`** (registered in `test/registry.js`): unit tests `src/lib/explorerSearch.js`, `/explorer/search` address grammar (`src/lib/explorerAddress.js`), trail `stepLabel` (`src/lib/explorerTrail.js`), and the exact design-words contract (`src/lib/explorerWords.js` vs `product-team/guides/tapestry-explorer-design-words.md`).
3. **`test/tapestry-explorer-search.test.js`** (registered in `test/registry.js`): renders `ExplorerPage` and `explorerRoutes` in Node via `test/helpers/jsxRender.js` and `test/helpers/fakeWindow.js` to test all UI interactions, keyboard navigation, routes, and designed states.
4. **Updated existing suites:** `test/tapestry-explorer-wiring.test.js` (`ALIASED_MODULES`, `ADDRESSES`), `test/tapestry-explorer-trail.test.js` (`expectNoNodeCard` includes `X51[1]`).

## Traceability matrix

| Criterion | Coverage |
|---|---|
| **AC 1** Context-row search box & floating panel | `SE-LIB-1`..`SE-LIB-5`, `SE-UI-1` (`X10` label, no placeholder, `X56` for 1 char, up to 8 rows + `X213`, `L6` aria-label, `ArrowDown`/`ArrowUp`/`Enter`/`Esc`) |
| **AC 2** Prefix & whole-word matching, no mid-word | `SX1`–`SX4`, `SE-LIB-2` (`highlightPassage`), `SE-UI-2` (`phys`, `geon`, `og` negative) |
| **AC 3** Concepts & words only, dedup, D53 exclusions, lone headers, Name -> Description -> Field ranking | `SX5`–`SX9` |
| **AC 4** Result row structure, `X54` all places, no-route destination & rule (f) trail | `SE-LIB-3`, `SE-LIB-4`, `SE-UI-2`, `SE-UI-3` |
| **AC 5** Results page (`P12`: `K25`, `X52`, `X53`, 25/page `X71`, trail `Whole graph › Search “{words}”`, no tabs/toggle/Preview, bookmarkable URL) | `SE-LIB-4`, `SE-UI-4` |
| **AC 6** Pasted `tapestryKey` / `tapestry:<key>` (`X55`) & `NoNode` (`P14`, `D56`) focus handoff | `SE-LIB-1`, `SE-UI-5`, `SE-UI-6`, `trail.test.js` `expectNoNodeCard` |
| **AC 7** Designed states (`B34`: `X57` over 3 skeletons preserving earlier results, `X42` + `X33` retry, `X58` nothing found) + auth (`SX10`) | `SX10`, `SX11`, `SE-UI-7` |
| **Wiring & tokens** | `tapestry-explorer-wiring.test.js`, `tapestry-explorer-tokens.test.js` |

## Expected baseline before implementation (Phase 3)

- `test/operations/graph/search-explorer.test.js` FAILS because `src/operations/catalog/graph/search-explorer.js` does not exist yet.
- `test/tapestry-explorer-search-lib.test.js` and `test/tapestry-explorer-search.test.js` FAIL because `src/lib/explorerSearch.js`, `/explorer/search` address/trail support, the new words, and the Search UI components do not exist yet.
- `test/tapestry-explorer-wiring.test.js` FAILS on missing `@tapestry/explorerSearch` alias and `/api/tapestry/graph/search-explorer`.
- `test/tapestry-explorer-trail.test.js` FAILS `expectNoNodeCard` because `NoNode.jsx` does not yet render `X51[1]`.
