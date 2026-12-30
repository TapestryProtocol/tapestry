# Story 14: The concepts page on a phone

**Status:** In Progress
**Created:** 2026-12-30
**Type:** Feature

## Background
An Explorer page is never drawn narrower than 760 px, so on a phone it scrolls sideways. Set up is the one page let out of that rule so far. The concepts page is the page a person lands on after it.

At 760 px the concepts table still fits its five columns. At 390 px it cannot. The preview opens as a card 320 px wide at the top right of the page, away from the row that was pressed, and a window of 320 px cuts it off.

The Tapestry design system draws the page for a phone: the bar in rows, each concept as one bar with its counts in words, and the preview over the rows. It also draws the order of a table as an arrow in the heading, in place of a second button beside it.

## User-facing description
As a person with a brain and a phone, I want to look through my concepts without scrolling sideways, so that I can find one and see what it holds.

## Acceptance criteria
- [ ] AC1: Given the concepts page of the whole graph or of a tapestry, in any of its states, then it is drawn at any width down to 320 px with no sideways scroll. Every other Explorer page but Set up keeps its least width of 760 px.
- [ ] AC2: Given that page in a window of 860 px or less, then the bar has its own first row, then the graph's tabs in one row that scrolls sideways and never wraps, then the picker and the search. The current tab is in view. The picker and the search share a line where both fit.
- [ ] AC3: Given that page on a phone, then the picker's panel, the search panel and the account menu open inside the window.
- [ ] AC4: Given that page in one column with no panel docked beside it, then each row of the list is one bar: the name with "Preview" at its top right, the three counts in words, and where the concept sits. "retired", "no name of its own", the waiting bars, "Not counted" and "Not read" still show, and the triangle opens the description inside the bar.
- [ ] AC5: Given a folded list, then a screen reader still meets a table with its headings, rows and cells, and every order the table has can still be chosen.
- [ ] AC6: Given a folded list, then the page scrolls and the list has no scroll box of its own. Another page of the list, or another order, starts at the top of the list.
- [ ] AC7: Given a folded list, when "Preview" is pressed, then a sheet as wide as the page's content opens under that row, over the rows below it, with the row and the sheet in view. Focus goes to "Close". "Close" and Escape close the sheet and focus goes back to the row's "Preview". "Preview" on another row moves the sheet there. Another page, order, filter or choice closes it, and focus stays on the control that was pressed.
- [ ] AC8: Given a wider window, then the preview opens, stands and closes as it did.
- [ ] AC9: Given a folded list, then the threads run behind its bars and behind the choices, in the narrow lane.
- [ ] AC10: Given any list built on the shared table, then a heading that sorts is one button. An arrow shows the direction, and the button's accessible name says the order in words. The words stay in view for an order an arrow cannot say, such as "Fails first". Each list keeps every order it had, and a first press on a count still sorts from low to high.
- [ ] AC11: Given a window of 861 px or more, then every Explorer page looks as it did but for AC10. Home, Connect, Settings, Advanced, the sign-in page and Set up look as they did at every width.

## Concepts touched
None. The page reads what it read before.

## Out of scope
- Every other Explorer page under 760 px, and folded rows in any other list.
- Folded rows beside a docked panel.
- What the preview holds.
- New words.

## Open questions
None.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0009`](../../decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md)
- Test plan: [`14-the-concepts-page-on-a-phone.test-plan.md`](./14-the-concepts-page-on-a-phone.test-plan.md)
