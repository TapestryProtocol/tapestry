# Test Plan: Story 14, The concepts page on a phone

**Story:** `engineering-team/stories/tapestry-explorer-finish/14-the-concepts-page-on-a-phone.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md`
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

The CP tests are in `test/tapestry-explorer-concepts-phone.test.js`. CP1 to CP11 were written before the code of the first four decisions. Nine of them failed. CP7 and CP11 passed, and guard what must stay.

| Criterion | Test | Before the change |
|---|---|---|
| AC1 | CP1: the mark in ten states of the page, and on none of five other pages. AA8 in `tapestry-explorer-appearance-a11y`: the pages let below 760 px | no mark |
| AC2 | CP2: the rules for the tabs, the picker and the search. CP3: how far the row of tabs scrolls | the tabs wrap |
| AC2 | CP13: a tapestry that is not found has no tabs, and nothing watches their row | see below |
| AC2 | CP16: the first row of the bar under 280 px | the links leave the bar |
| AC3 | in a browser only | the panels open in a page of 760 px |
| AC4 | CP4: what a bar reads. CP5: what is missing or being read. CP6: where a row folds and where it does not. CP14: "Preview" in a bar under 280 px | a row has seven cells |
| AC5 | CP4: the roles of a folded table. CP7: every order | no roles. CP7 passes |
| AC6 | CP8: no scroll box | the box scrolls |
| AC7 | CP9: focus, Escape, and "Preview" on another row. CP10: how far the window scrolls | a card at the top right |
| AC7, AC8 | CP15: the sheet when the list's order, page, filter or choice changes, and the preview of a wider window | see below |
| AC8 | CP11: the preview on a wider window | passes |
| AC9 | in a browser only | the threads of a wide row |
| AC10 | CP12: one button, its arrow and when it shows. CT5 in `tapestry-explorer-table`: each order, its arrow and its name. MK5 in `-marks` and NV13 to NV15 in `-validation`: the orders with words of their own | two parts in a heading, and "Sort" in view |
| AC11 | in a browser only | |

CP13 came later. A browser reported an error on the address of a tapestry that isn't there: the tabs had gone, and what measured their row still ran. The test failed, and then the code was changed.

CP14 came later too. On a phone zoomed to 200%, "Preview" was drawn over the name in Kilim. The test failed, and then the rule was written.

The last part of CP12 came later as well. In a window of 1024 px with the preview open beside it, the new headings made the concepts table scroll sideways, by 82 px in Kilim. In a narrow box a heading now wraps.

CP15 came after a review. A change of the address already closed the sheet, one frame or more after the rows had moved. An order that waited for the counts didn't close it. The test failed on that order, and then the code was changed. That the sheet and the rows go in one frame was checked in a browser.

CP16 and the gap in CP2 came after the same review. At 200% zoom "Settings" was white on Kilim's yellow, at 1.41 to 1. The ring of the search field touched the label over it. Both tests failed, and then the rules were written.

## Suites whose expectations change

- `tapestry-explorer-table`, `-nodes`, `-marks`, `-validation`, `-page` and `-sets-workspace`, with `graph-node-reduction` and `graph-node-status`, read a heading's words inside its button, and no "Sort".
- Eleven more suites find a column by its heading. They now ask `test/helpers/sortHeading.js` for the words.
- `tapestry-explorer-kilim` lists the rules that one sheet has and the other lacks.
- `tapestry-explorer-tapestry` holds the page these tests mount. It now takes the width of the window.

## Checked in a browser

These are checked in Chromium with stand-in answers, in both looks, Light and Dark, at 320, 390, 700, 759, 761, 820, 859, 861, 1024 and 1440 px:

- that the page does not scroll sideways, in each state, with the longest names, an unbroken key as a name and counts of seven figures;
- the preview from a row near the top and from one far down, with the row and the sheet in view;
- the order of the Tab key, where focus goes when the sheet, the search panel and the picker close, and each tab whole when focus reaches it;
- the threads behind the bars;
- every other Explorer page at 861 px and more, and Home, Connect, Settings, Advanced, the sign-in page and Set up at every width, against the build before the change;
- axe-core on each page against the same build.
