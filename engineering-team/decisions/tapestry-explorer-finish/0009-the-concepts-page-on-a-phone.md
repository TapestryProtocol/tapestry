# ADR 0009: The concepts page on a phone, and one sort control

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-30
**Story:** `engineering-team/stories/tapestry-explorer-finish/14-the-concepts-page-on-a-phone.md`

## Context
ADR 0008 made the least width of 760 px a rule a page can be let out of, and let Set up out. The concepts page is the second. Its table has five columns and a column for "Preview", its bar has a second row with up to six tabs, and its preview is a card at the top right of the page.

This record amends ADR 0007 in two places: how the bar's second row stands on a phone, and what the list does when the page is one column.

## Decisions

### Decision 1: The concepts page carries the mark that lets it go below 760 px
`ConceptsPage` puts `data-explorer-phone` on one element around everything it draws, so every state of the page has it. That element has `display: contents`, so no block of the page moves. The gate's own states (the check, a refusal, a reader signed out) are not the page's and keep the least width.

### Decision 2: The bar has three parts on a phone
On a page with that mark, in a window of 860 px or less, the order is the bar's first row, then the tabs, then the picker and the search. The design draws the tabs last. They come second here because they stand second at every other width, and a reader who turns the phone keeps the order.

The tabs are one row that scrolls sideways. `GraphTabs` moves that row so the current tab is in the middle of it where it can be, and never moves the page. The picker and the search share a line while both fit, by the same room rule as in ADR 0007. On a line of its own, the search's label goes over its field when the two don't fit beside each other.

Under 280 px, which is a phone zoomed to 200%, the first row takes a second line. On one line its last links stood outside the bar, on the page's ground.

### Decision 3: A row folds into one bar
`ExplorerTable` takes `folded`. The two concepts lists pass it, and no other list does. `PanelsContext` says when: the page is in one column by the width of the window alone. It asks `pageArrangement`, the function that gives the left column its class, and does not count a docked panel. A docked preview also makes the page one column, in a window of 1,024 to 1,196 px. There the table keeps its cells, because the preview on a wide window is to stay as it is for now.

A column can give `fold`, what its cell reads in a bar. The counts use the words of a concept's Overview (`X94`, and `W6` for one). "Sits under" keeps the words of its cell. "Not counted" and "Not read" don't say of what, so each stands after its column's heading. When none of the three counts could be read, "Not counted" stands once: the first cell shows it, and the other two hold the same words out of view for a screen reader.

The elements stay a table, its rows and its cells, and the thread layer finds the rows where it found them. A browser drops a table's meaning when its rows are laid out another way, so a folded table names its roles.

Under 280 px, which is a phone zoomed to 200%, a bar has no room for the name and "Preview" beside each other, and "Preview" is the bar's last line.

The list has no scroll box of its own when it folds. A box as high as a phone's window inside a page that scrolls holds a finger back. When the page of the list or its order changes, the window goes back to the top of the list if that is out of view above.

### Decision 4: The preview is a sheet on the folded list
`PreviewPanel` draws itself as a sheet when the concepts list is folded. The sheet and the page's content share one cell of a grid, and the sheet starts at the lower edge of the pressed row, so the page is as long as the longer of the two. It is measured again when the page changes size. The window scrolls only when the row and the sheet are not both in view.

Focus goes to "Close". "Close" and Escape send it back to the row's "Preview". A press on another row's "Preview" moves the sheet and the focus. The sheet is not a dialog: the rows around it can still be used.

The sheet closes when the list shows another page, order, filter or choice, because its row has moved or gone. `ExplorerTable` says so before the browser paints (`onMoved`), so the sheet is never seen over the wrong row. Focus stays on the control that was pressed. An order that waits for the counts changes the list when they arrive, and focus that was in the sheet then goes to the heading of that order.

The design has a sheet at the bottom edge of the window. A row near the end of the list would be under it.

### Decision 5: The heading is the sort control
A heading that sorts holds one button with the column's words. An arrow beside them points up for A to Z and for low to high, and down for the reverse. On a column that is not sorted the arrow shows only under the pointer or in focus. The button's accessible name is what it was (`AN3`), so the order is said in the words of `X78`. "Sort" is no longer shown.

A column with order words of its own (`sortWords`, such as "Fails first") keeps them in view beside the arrow, since an arrow cannot say them.

This holds for every list built on the shared table.

## Options not taken
- A second set of markup for a phone. Two copies of a row would have to say the same thing, and a screen reader would meet both.
- A media query for the fold. A later change may fold rows beside a docked panel, and the width of the window can't tell that.
- A sheet at the bottom of the window. See Decision 4.

## Consequences
- The other Explorer pages keep the least width of 760 px. Each can carry the mark when its own design for a phone is built.
- A concept with a docked preview at 1,024 to 1,196 px keeps five narrow columns beside it.
- In a folded bar the "Preview" control is read last, after where the concept sits, though it is drawn at the top right.
- **Firmware reinstall required?** No.

## Implementation notes
- `ConceptsPage.jsx`, `ExplorerTable.jsx`, `FoldedCell.jsx`, the two concepts tables, `GraphTabs.jsx`, `PanelsContext.jsx`, `PreviewPanel.jsx` and `useSheet.js`, under `ui/src/pages/explorer/`.
- `explorer.css` holds the arrangement. `kilim.css` and `linen.css` hold what differs between the looks.
- `src/lib/explorerWords.js` is not changed.
