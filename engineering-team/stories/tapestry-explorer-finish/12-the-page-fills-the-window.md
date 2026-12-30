# Story 12: The page fills the window

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Feature

## Background
The Explorer's pages are a column 1,280 px wide. The graph's name, its tabs and the text above a table take the top of each page, so the first row of the concepts list starts about 550 px down. The tables ask for 1,230 px and scroll sideways in a window narrower than that.

The Tapestry design system draws the concepts page another way. The graph's tabs, its search and the graph picker are in the bar. What a page says about itself is in a column on the left, and the table has the rest of the window.

## User-facing description
As a person looking through a graph, I want the page to use the whole window and to keep its controls beside the table, so that I see more rows and don't have to scroll sideways.

## Acceptance criteria
- [ ] AC1: Given an Explorer page with a graph to show, then the second row of the bar holds the graph's tabs, the graph picker with its "Whole graph" link, and the search box with its label. No page places the tabs itself.
- [ ] AC2: Given the Set up page, the sign-in check, a refusal, a reader who is signed out or a check that failed, then the second row is absent.
- [ ] AC3: Given a window of 760 px or more, then the second row is one line when the tabs, the picker and the search fit beside each other. When they don't, the tabs take one line and the picker and the search take the next together. With a name of ordinary length the search's label is on one line, and with any name its field is 240 px wide or more.
- [ ] AC4: Given an Explorer page other than Set up, then the bar, the second row and the page fill the window, with the same padding at each side. Home, Connect, Settings, Advanced, the sign-in page and Set up look as they did.
- [ ] AC5: Given a table on any Explorer page, then it takes the width it has, long cells wrap, and it does not scroll sideways in a window of 760 px or more.
- [ ] AC6: Given one of the six graph pages, then its title is the name of its tab. The line above the title names the graph. While a tapestry's name is being read, or when it has none, the line has what the title had before.
- [ ] AC7: Given one of the six graph pages or the search results, then the left column holds the trail, "Copy link", the graph's line, the title, the text the page already had under its title or at the top of its card, a tapestry's description with "Show all", and the two file controls. The content is beside it.
- [ ] AC8: Given the concepts page of the whole graph or of a tapestry, then the left column also holds the filter, the four choices with their counts, one under the other, and "New concept" for a reader who may make one. The form opens above the list. The choices have the threads of the rows they hold.
- [ ] AC9: Given a concept made or deleted, then focus goes where it went before.
- [ ] AC10: Given any other Explorer page, then the trail, "Copy link" and "Show list" stand in one line at the top of the page.
- [ ] AC11: Given a window of 1,300 px or less, then the left column goes above the content in two columns. At 860 px or less it is one column. A docked panel counts as window it takes away, with the gap beside it. Nothing is hidden.
- [ ] AC12: Given Kilim, then the content stands on the page's ground. Given Linen, then it is one white sheet.

## Concepts touched
None. The pages read what they read before.

## Out of scope
- Set up and the narrowest width a page can have.
- The order control, the rows, the preview and the list panel.
- What is inside the pages of a concept, a word, a relationship and a node.

## Open questions
None.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0007`](../../decisions/tapestry-explorer-finish/0007-two-rows-and-a-left-column.md)
- Test plan: [`12-the-page-fills-the-window.test-plan.md`](./12-the-page-fills-the-window.test-plan.md)
