# ADR 0010: A concept and a word in two columns

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-30
**Stories:** `engineering-team/stories/tapestry-explorer-finish/17-the-list-opens-on-show-list.md`, `engineering-team/stories/tapestry-explorer-finish/18-a-concept-and-a-word-in-two-columns.md`

## Context
ADR 0007 gave the graph's pages a left column, and ADR 0009 took the concepts page to a phone. A concept's page and a word's page kept their head and a row of tabs over the content. A press on a name in seven tables opened the list panel by itself, which took 272 px from a page that now has a column of its own.

This record amends ADR 0007 Decision 4 (which pages have the left column), its Decision 2 for a table in a narrow box, and ADR 0009 Decision 4 (what a sheet stands under).

## Decisions

### Decision 1: Only "Show list" opens the list
A table saves its rows when a name in it is pressed, and "Show list" on the page that opens reads them from there. Nothing else opens the list.

### Decision 2: The tabs are the controls of the left column
`PageColumns` takes the tabs as the controls of a table are taken, so they stand under the head, at its right where the column goes over the content, and under it again in one column. They stay links with `aria-current`. In the column the name comes first and the kind line under it. A rename form, a delete card and a restore card stand at the top of the content, since a form needs more than 332 px. The controls that open them stay in the head.

Where the tabs stand at the right of the head, more than four of them stand two in a row, by the grid rule one column has (`explorer-tabs-many`). A concept's nine are then five rows, and its first row stands 176 to 204 px higher than with one tab a row. Four tabs or fewer, as on a word, stand one under the other.

These two pages stand as the window alone has them. A preview that docks beside them narrows the content and leaves the name and the tabs where they are, and a table with too little room then scrolls in its own box (Decision 7). On every other page with a left column a docked panel still counts as window taken away, as ADR 0007 Decision 4 has it.

A node that is no word keeps its head and its row of tabs over the content, and so does its Advanced.

### Decision 3: A tab has a count only from a read the page makes anyway
The Overview of a concept counts its elements, sets and properties. The page keeps those three numbers while it is open, and the tab of each takes its own table's total when that table has read, so a count follows a change made on its tab. The page sends no read for a count. A concept opened straight on another tab has only that tab's count until its Overview is seen.

### Decision 4: A tab's heading is its name
`TabHead` draws the tab's name as a second-level heading, the line the tab had, and its button at the right. Health Audit, Pictures, Graphical View and the tabs of Advanced have headings of their own and keep them.

"New set" stands there for the tree as it does for the table. It was at the foot of the tree. Its form opens over both parts of the tab, and it stays open, with what was typed, when a reader folds the tree.

### Decision 5: The facts are a column beside the rest
On the Overview of a concept the facts are the names, the description, the counts and "Under which concepts". The tapestries that list the concept and the link to its header are the rest. On a word's Overview the facts are the tier line, the fields and the concepts the word belongs to, and the rest is the validation nodes and, for a part of a concept, the block about that part. The column is 280 px, wider while a form in it is open, and stands beside the rest while the content has 760 px or more, by a container query, so a docked preview counts as less room. Under that the facts come after the rest.

### Decision 6: The list takes the place of the name and the tabs
While the list is open on a page with a left column that is not in one column, the left column is not drawn and the list stands there. The page's name stays as a heading out of view, so the page still has a title for a screen reader. The list takes no room from the page in the measure of ADR 0007, because it stands where the column stood.

In one column the list is a sheet under the page's first line, by the same code as the preview's sheet. That code now takes the control that opened the sheet and finds what it stands in: a row of a table, or the line of the trail. The preview of a row on these pages is a sheet in one column too, since a panel 360 px wide does not fit a phone.

### Decision 7: Both pages go below 760 px
Each puts `data-explorer-phone` on its columns. Rows do not fold. In a box of less than 640 px a table keeps 640 px and scrolls sideways in that box, which takes focus and is named by the heading over it. This amends ADR 0007 Decision 2 for these pages, where a table never scrolls sideways.

A form or a card that a row opens under itself is as wide as that box, whatever the table is, and stays in place while the columns scroll. The cell that holds it has the class `explorer-row-under`. Four rows open one: a property's, a set's "Where {name} sits", a set's delete card and a relationship's move form.

## Options not taken
- The tabs as an ARIA tab list. They change the address, and "back" goes from tab to tab.
- A read of the counts for every tab. The Overview's read counts in the graph, and a reader who opens another tab may not want it.
- The list in a column of its own beside the left column. At 1,440 px the table would have 700 px.

## Consequences
- While the list is open on a wide window the tabs are out of reach until it closes.
- Only a cut cell and the scroll bar show that a row goes on past the edge of its box.
- A failed or missing page has no left column, and its list stands where it stood before.
- **Firmware reinstall required?** No.

## Implementation notes
- Under `ui/src/pages/explorer/`: `PageColumns.jsx`, `TabHead.jsx`, `ScrollBox.jsx`, `ConceptPage.jsx`, `ConceptHead.jsx`, `WordPage.jsx`, `AdvancedPage.jsx`, `Tabs.jsx`, `ListPanel.jsx`, `PanelsContext.jsx`, `useSheet.js`, both Overviews and the tables of a concept's tabs.
- `explorer.css` holds the arrangement. `kilim.css` and `linen.css` hold what differs between the looks.
- `src/lib/explorerWords.js` is not changed.
