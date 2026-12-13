# Review: The list panel and the preview panel

**Verdict: PASS**
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0001-the-list-panel-and-the-preview-panel.md`
**Test plan:** `engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.test-plan.md`

## Findings

1. **Pure panel rules & words (`src/lib/explorerPanels.js`, `src/lib/explorerWords.js`, `ui/vite.config.js`):**
   - `WORDS` gains `X16`, `X20`, `X69`, `X187`, `X191`–`X195`, `AN1`, `AN4`–`AN6`, and `L13` verbatim from the words file.
   - `src/lib/explorerPanels.js` stays pure CommonJS (aliased via `@tapestry/explorerPanels`) covering `isTablePage`, `listSourceOf`, `canShowList`, `listHeadText`, `listRegionLabel`, `sliceListRows` (25/page, case-insensitive filter, `X193` empty-filter flag), `isCurrentListRow`, `listRowAddress` (`B13` rule c, tab continuity, `from` preservation), `panelLayoutMode` (`>= 640 px` docking vs floating), `previewRowKey`, and `previewSummaryKind`.

2. **Panels & frame integration (`PanelsContext.jsx`, `ListPanel.jsx`, `PreviewPanel.jsx`, `ExplorerFrame.jsx`, `ExplorerPage.jsx`):**
   - `ExplorerPage` mounts `PanelsProvider` once while the gate is open, places `"Show list"` · `"Hide list"` (`X16`) first in `.explorer-context-row` whenever `canShowList` holds (omitted on tables, `Advanced`, search results, and no-route pages), and renders `<ListPanel />` / `<PreviewPanel />` beside `<main>` inside `ExplorerFrame`.
   - Neither panel alters the URL; shared links with a table step open with panels closed and `"Show list"` available. Floating panels (`< 640 px` remaining work column width) take `.explorer-panel-floating` (`--shadow-lg`, `z-index: var(--z-panel)`, `Escape` dismissal, and `1 px --text-muted` Dark border).

3. **Table & picture wiring (`ExplorerTable.jsx`, all 8 tables, `GraphPicture.jsx`, `ConceptPictures.jsx`, `explorer.css`):**
   - Tables add a trailing `.explorer-col-preview` / `.explorer-cell-preview` `"Preview"` (`X69`, `AN1`) column and `.explorer-row-selected` highlighting; opening a row from concept/word tables captures the active view snapshot into `ListPanel` (while `NodesTable` rows keep no route per `B25`).
   - `PreviewPanel` renders all 13 `B14` summary kinds, live `check-node` mark status (`"Checking…"` then `<Mark>` + first reason), `X195` loading / `X43` retry states keeping `"Close"`, and filled `"Open"` (`AN4`), omitting `"Open"` on dashed joins (`X187`) and `X184` self-referencing property lists.
   - `explorer.css` keeps all selectors under `.explorer`, uses design tokens only with zero motion, and sets explicit link `:hover` colors (`T8`).

## Verification

- `node test/tapestry-explorer-panels-lib.test.js`: 6/6 passed (`LP-L1`–`LP-L6`).
- `node test/tapestry-explorer-panels.test.js`: 7/7 passed (`LP-U1`–`LP-U7`).
- All 41 `test/tapestry-explorer-*.test.js` suites passed (`0` failures), including updated table-helper exclusions for the trailing Preview column across 6 pre-existing table suites.
- `stack-free-npm-test` `.run()`: 6 passed, 0 failed, 1 live-stack gate skipped (`G2`).
- `npm --prefix ui run build`: succeeded (`vite build`).
- `bash scripts/harness-lint.sh`: 0 violations.
- `~/.tapestry/lmdb`: absent.
