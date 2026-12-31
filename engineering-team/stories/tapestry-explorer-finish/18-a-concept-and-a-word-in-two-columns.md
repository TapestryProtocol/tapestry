# Story 18: A concept and a word in two columns, down to a phone

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Feature

## Background
The six graph pages and the search results stand in two columns: the page's name and controls at the left, its content beside them. A concept's page and a word's page still put the name, a row of up to nine tabs and the tab's own line above the content, and neither goes below 760 px.

## User-facing description
As a reader, I want a concept and a word to stand as the list they came from does, so that the name and the tabs stay in one place while I go through the tabs, on a wide window and on a phone.

## Acceptance criteria
- [ ] AC1: Given a concept, a concept with no superset, a word, or a word's Advanced, then its left column holds the trail, "Copy link", "Show list" where there is a list, the name as the page's title, everything the head says and offers, and the tabs one under the other. The tab in view has `aria-current="page"` and each tab changes the address.
- [ ] AC2: Given a concept whose elements, sets or properties the page has counted, then the tab has the count at its right end. A tab whose count the page does not hold has none, and no read is sent for one.
- [ ] AC3: Given a tab of a concept or of a word that lists rows, then its name stands over the rows as a heading, with its line under it and its button at the right of the same row. "Tree" and "Table" come next, then the filter, then the choices.
- [ ] AC4: Given the Overview of a concept or of a word, then its facts stand in a column at the right of the rest, and under the rest where there is no room for a column.
- [ ] AC5: Given a page that is not in one column, when "Show list" is pressed, then the list takes the place of the name and the tabs, and focus goes to "Close". "Close" brings the name and the tabs back and puts focus on "Show list". The list stays while a reader goes from one row to the next.
- [ ] AC6: Given a page in one column, when "Show list" is pressed, then the list opens as a sheet under the trail, inside the window, with focus on "Close". "Close" and Escape close it and put focus on "Show list".
- [ ] AC7: Given a window from 320 px, then these pages have no least width, the tabs are a grid of two columns, and the page does not scroll sideways. A table wider than the window keeps its cells and scrolls in a box of its own, which a keyboard reaches and which has a name.
- [ ] AC8: Given a node that is no word, a relationship, or any other page, then nothing on it changes.
- [ ] AC9: Given a concept's or a word's page in a window where a preview docks beside it, when a preview opens, then the name and the tabs stay where they are and only the content gets narrower.
- [ ] AC10: Given a table that scrolls sideways in its box, when a row opens a form or a card under itself, then that form or card is as wide as the box, reads whole from 320 px without a sideways scroll of its own, and stays where it is while the columns scroll.
- [ ] AC11: Given a window in which the tabs stand beside the name, when a page has more than four tabs, then they stand two in a row, each count at the right end of its tab. Four tabs or fewer stand one under the other.

## Concepts touched
None.

## Out of scope
- Folding the rows of a tab's table.
- Threads beside a tab's rows.
- What the preview holds, and where it docks on a wide window.

## Open questions
None.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0010`](../../decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md)
- Test plan: [`18-a-concept-and-a-word-in-two-columns.test-plan.md`](./18-a-concept-and-a-word-in-two-columns.test-plan.md)
