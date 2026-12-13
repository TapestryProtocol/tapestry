# Test Plan: The list panel and the preview panel

**Story:** `engineering-team/stories/tapestry-explorer-finish/1-the-list-panel-and-the-preview-panel.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0001-the-list-panel-and-the-preview-panel.md`

## Pure module and words (`test/tapestry-explorer-panels-lib.test.js`)

| ID | What is proved |
|---|---|
| `LP-L1` | `WORDS` contains verbatim `X16`, `X20`, `X69`, `X187`, `X191`–`X195`, `AN1`, `AN4`–`AN6`, `L13` matching `product-team/guides/tapestry-explorer-design-words.md`; `src/lib/explorerPanels.js` uses `module.exports` with no `import` |
| `LP-L2` | `isTablePage`, `listSourceOf`, and `canShowList` return the last `{ table }` step and its nearest `{ concept }` / `{ node }` ancestor on opened pages, and return `null` / `false` on tables themselves, `advanced`, `search`, or routes with no table step |
| `LP-L3` | `listHeadText` (`X191`), `listRegionLabel` (`L13`), `sliceListRows` (case-insensitive filter across names and relationships, 25-row pagination, empty filter flag), and `isCurrentListRow` across concepts, nodes, and relationships |
| `LP-L4` | `listRowAddress` replaces the last step of the trail (`B13` rule c), preserves `tab` (`overview` or `relationships`) where supported, and carries `from` when opened from `elements` or `relationships` |
| `LP-L5` | `panelLayoutMode({ windowWidth, listOpen, previewOpen })` docks whenever `(windowWidth - 48 - panelWidths) >= 640` and switches to floating (`< 640 px`) at narrow widths (e.g., `760`, or `1024` with both panels open) |
| `LP-L6` | `previewRowKey` and `previewSummaryKind` classify all 13 `B14` preview kinds accurately |

## Rendered UI (`test/tapestry-explorer-panels.test.js`)

| ID | What is proved |
|---|---|
| `LP-U1` | Opening a word from Elements (`Fails` filter) opens `ListPanel` at left with head `"dog · Elements · Fails"`, `L13` region label, filter box, `"You are here"` (`X20`) plain text on current row, no description/mark/count, `"Hide list"` first in context row; clicking another row opens its page, replaces last trail step, and keeps `from=dog` and list state |
| `LP-U2` | List panel filter (`X193` + `"Clear the filter"` `B34`), 25-row paging (`X192` on 30 rows), `"Hide list"` / `"Close"` -> `"Show list"`, shared `?route=...` link loads closed with `"Show list"` and fetches rows on demand with `X195` + `X43`/`"Try again"`; no route = no toggle and no list panel |
| `LP-U3` | Pressing `"Preview"` (`X69`, `AN1`) on Concepts table highlights the row (`explorer-row-selected`) and opens `PreviewPanel` with `X93`, 6-line description, 3 counts, `"Sits under"`, and filled `"Open"` (`X194[0]`, `AN4`); `"Open"` navigates and closes `PreviewPanel`; header with no superset shows `X92` and `X100` |
| `LP-U4` | Previews for word (`check-node` live mark: `"Checking…"` -> mark + first reason + `"Directly in these sets"`), set (`X147`), property (`X150`), and relationship (`X159` + sentence) |
| `LP-U5` | Previews for non-word nodes from Nodes table: tag node (`X162` + 300-char value), change entry (`X163`), person node (`X166` 8-char key), placeholder (`X167`) |
| `LP-U6` | Picture previews: selecting pair in `GraphPicture` opens concept preview; dashed join opens rows with sentence + relationship link + `"Close"` + NO `"Open"`; `X184` lists own properties; selecting node/line in `ConceptPictures` opens preview panel |
| `LP-U7` | Preview panel designed states (`X195` over 3 bars, `X43` + `"Try again"` keeping `"Close"`, 401/403 status forwarding) and floating `.explorer-panel-floating` at `window.innerWidth === 760` vs docked at `1280` |
