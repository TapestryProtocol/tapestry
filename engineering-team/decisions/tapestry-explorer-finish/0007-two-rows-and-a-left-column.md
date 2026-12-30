# ADR 0007: Two rows in the bar and a left column

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-30
**Story:** `engineering-team/stories/tapestry-explorer-finish/12-the-page-fills-the-window.md`

## Context
Every Explorer page is a column 1,280 px wide under a bar. A context row under the bar holds the graph picker, the trail, "Copy link" and the search box. The six pages of a graph then stack the graph's name, the tabs and a card.

The Tapestry design system draws the concepts page across the whole window, with the tabs and the search in the bar and the page's own words and controls in a column on the left. It draws three tabs and a short product name. The Explorer has six tabs, a bar shared with Home and Settings on a brain, and an older bar elsewhere.

## Options
1. One row, as the design has it in a wide window. Six tabs, the picker, the search with its label, the places on a brain and the account do not fit in it at 1,440 px.
2. Two rows at every width. The first is the bar as it is. The second is the graph's.
3. Keep the context row and widen only the page. The list would still start far down.

Option 2 is proposed. The design has the same second row in a window of 1,340 px or less.

## Decisions

### Decision 1: The second row is the graph's
`ExplorerPage` gives the frame one row for every page that has a graph to show: `GraphTabs`, `GraphPicker` and `SearchBox`. It keeps the class `explorer-context-row`. The pages no longer mount the tabs, so a tab stays where it is while a page reads or fails. The row does not stick to the top of the window.

The picker and the search are one part of the row, `explorer-context-tools`. The browser puts it under the tabs when the tabs, the picker's words, the search's label and a field of 240 px don't fit in one line. No width of window decides it, so it holds for four tabs, for six and for a long name. With six tabs the two parts share a line from about 1,150 px in Kilim and 1,090 px in Linen.

The row has the bar's own ground in Kilim. Linen's bar has no ground of its own and nothing divides its two rows.

### Decision 2: The page fills the window
The frame's root has the class `explorer-wide` on every page but Set up. Under that class the bar's inner column and the page have no greatest width and 32 px at each side, or 16 px in a window of 860 px or less. The rules are the Explorer's, so the same bar on Home and Settings is as it was. The first row on Set up also keeps its width.

A table no longer has a least width. Its columns share what there is, and long cells wrap. In a box of 900 px or less a sort button goes under its heading's term, and a heading of many words wraps.

The picker is 320 px wide at most and the search 560 px. The search's field is never narrower than 240 px, so a long name wraps in its label and leaves room to type.

### Decision 3: A page's title is its tab's name
The title of each of the six pages was the name of the graph. It is now the name of the tab, from the words the tabs use. The line above it names the graph: "Whole graph · everything this instance holds", or "{name} · a tapestry, a group of concepts woven together". The first 8 characters of the key stand for a name that is being read, and "no name of its own" for a tapestry without one, as they did in the title. The name is bold through the `**` marks that the words file already uses.

### Decision 4: A left column
`PageColumns` draws the column and the content beside it for the six pages and the search results. `GraphHead` draws the words. On the concepts page the filter, the choices and "New concept" are in the column too. The table and the column share one filter through `useFilterBox`, so the text typed, the address and "Clear the filter" work as they did.

The choices are drawn as one woven list, one under the other. The concepts of a tapestry have the same threads, since `describe-tapestry` says where each one sits. This widens Decision 1 of `brain-home/0005`, which gave the threads to the whole graph's list alone.

The column is 332 px wide in Kilim, 36 px from the content. In Linen it is 300 px and 64 px. At 1,300 px and at 860 px it changes as the design does.

### Decision 5: The trail leaves the bar
On the pages with a left column the trail and "Copy link" are at its top. On every other page they stand in one line above the content, with "Show list" after them. `PageLine` draws both. They are inside the main landmark, where they were outside it.

## Consequences
- The row under the bar is the same on every page of a graph, and a reader changes tab without scrolling up past the graph's description.
- On the Picture page the title and the card's own heading both say "Picture".
- The pages of a concept, a word, a relationship and a node have a wider page and their old contents until their own designs come.
- With the preview docked in a window of 1,301 to about 1,440 px, the table has 530 to 670 px and its cells wrap more.
- The design guide's sections on the frame, the context row, the title and the table card are rewritten and marked as proposed.
- **Firmware reinstall required?** No.

## Implementation notes
- Files: `ExplorerPage.jsx`, `ExplorerFrame.jsx`, `PageColumns.jsx`, `PageLine.jsx`, `GraphHead.jsx`, `useFilterBox.js`, `ExplorerTable.jsx`, the six pages and `SearchResultsPage.jsx`, all under `ui/src/pages/explorer/`.
- Styles: `explorer.css` holds the arrangement. `kilim.css` and `linen.css` hold what differs between the looks.
- The panels dock by the width of the window less the page's padding, so `FRAME_PAD_X` in `src/lib/explorerPanels.js` follows it.
