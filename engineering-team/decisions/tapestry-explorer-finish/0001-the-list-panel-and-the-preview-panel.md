# ADR 0001: The list panel and the preview panel

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.md`

## Context

The Explorer needs two persistent reusable frame panels (`ListPanel` at left, `256 px`; `PreviewPanel` at right, `320 px`) mounted once by `ExplorerPage` / `ExplorerFrame`, allowing readers to browse rows of a source table alongside an opened node/concept page and preview any table row or picture selection without leaving the current screen.

## Decision

### Decision 1: Pure panel rules in `src/lib/explorerPanels.js` (`@tapestry/explorerPanels`)
All table-source extraction, list filtering/paging (`25` rows), rule-(c) row address building, responsive docking vs floating breakpoints (`width - 48 - panelWidths < 640`), string truncation (`cutValue300`, `cutPubkey8`), and preview summary kind classification live in `src/lib/explorerPanels.js` (plain CommonJS with zero runtime imports, aliased in `ui/vite.config.js`).

- `isTablePage(page)` identifies pages where `"Show list"` / `"Hide list"` is absent: graph tables (`concepts`, `nodes`, `picture`, `search`), concept tables (`concept` on non-`overview` tabs), and any `advanced` tab.
- `listSourceOf(page, navState)` extracts the last `{ table }` step and its nearest preceding `{ concept }` or `{ node }` step from `page.route`, falling back to router/panel navigation state where appropriate; pages with no route have no list source (`canShowList` is `false`).
- `listRowAddress(row, source, currentPage)` keeps `source.route` intact (so `B13` rule c replaces the last trail step), preserves `currentPage.tab` when applicable (`overview` or `relationships`), and attaches `from={source.conceptKey}` when opening a word from a concept's `elements` or `relationships` table (`B11`).

### Decision 2: `PanelsContext`, `ListPanel`, and `PreviewPanel` in `ExplorerPage` / `ExplorerFrame`
- `PanelsProvider` (mounted in `ExplorerPage` while the gate is open; safe no-op fallback in `usePanels()` when components render standalone) tracks `listOpen`, in-memory `listSnapshots` (keyed by `${table}:${conceptKey || nodeKey || ''}` so opening from a table preserves active mark choices like `"Fails"`, filter, sort, and page without refetching unless opened fresh from a shared URL), `preview` state (auto-cleared on `pathname` or `search` change to another page, and closed on `Escape`), and responsive `window.innerWidth` layout mode.
- Neither panel mutates URL query parameters or `page.route` (`B24` — fresh/shared links start with both panels closed; shared links with a table step still display `"Show list"` in `.explorer-context-row`).
- `ExplorerFrame` accepts `leftPanel` and `rightPanel` inside `.explorer-body` wrapping `<main className="explorer-main">` (`min-width: 0` so wide tables scroll sideways inside `.explorer-scroll`). Floating panels (`< 640 px` remaining width) take `position: absolute`, `--shadow-lg`, `z-index: var(--z-panel)` (`10`), and a `1 px --text-muted` outline in Dark appearance.

### Decision 3: Existing catalog endpoints & designed states (`B14`, `B34`, `S4`)
All panel reads reuse existing GET endpoints listed in `S4` (`pov=everyone`, forwarding `401`/`403` to `onReadStatus`):
- `ListPanel`: uses captured `listSnapshot` when available, else fetches `list-concepts`, `list-nodes`, `list-elements`, `list-sets`, `list-properties`, `list-core-nodes`, `list-concept-relationships`, or `list-node-relationships`.
- `PreviewPanel`: renders summaries from row/selection payloads enriched on demand via `list-concepts`, `check-node` + `list-validation-nodes` + `list-node-concepts` (displaying `"Checking…"` while pending), `list-sets`, `list-properties`, `describe-relationship`, `describe-non-word`, or `describe-part`.
- Dashed joins in `GraphPicture` show each underlying relationship row with its plain sentence, link to the relationship page, optional `X187` status inside a tapestry, `"Close"`, and **no `"Open"`**. Self-referencing `X184` selections list each property row cleanly.

### Decision 4: Trailing `"Preview"` column (`X69`) on Explorer tables & picture selection wiring
- `ExplorerTable.jsx`, `CoreNodesTable.jsx`, and `WordRelationships.jsx` render a trailing `.explorer-col-preview` / `.explorer-cell-preview` column containing the `"Preview"` text control (`WORDS.X69`, `aria-label={fill(WORDS.AN1, { name })}`), highlighting the selected row with `.explorer-row-selected`.
- Clicking a row name link in concept/word tables (except `NodesTable` per `B25`) records the active table snapshot so `ListPanel` opens alongside the target page.
- `GraphPicture` and `ConceptPictures` invoke `openPreview(...)` / `closePreview()` when selecting/deselecting nodes, lines, joins, or `X184` buttons.

## Consequences

- `src/lib/explorerWords.js` gains `X16`, `X20`, `X69`, `X187`, `X191`–`X195`, `AN1`, `AN4`–`AN6`, and `L13` verbatim from the words file.
- `test/tapestry-explorer-wiring.test.js` (`S2`) adds `'explorerPanels'` to `ALIASED_MODULES`.
- Pre-existing table tests asserting exact cell/heading counts ignore the trailing `.explorer-col-preview` / `.explorer-cell-preview` column cleanly.
