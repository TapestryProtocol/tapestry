# Test Plan: Story 27, The Picture page's arrangement and its phone form

**Story:** `engineering-team/stories/tapestry-explorer-finish/27-the-picture-page.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0017-the-picture-page.md`
**Date:** 2027-01-01
**Status:** Proposed, waiting for the owners' approval

## Coverage map

The PG tests are in `test/tapestry-explorer-picture-page.test.js`. Each is written before the code it covers and seen to fail first.

| Criterion | Test | What it checks |
|---|---|---|
| AC1 | PG1 | Three buttons in one group named by the title, one pressed, at the right of the title and before the picture; a press pushes one address, and the same group is still there |
| AC2 | PG2 | The order of what stands under each of the three pictures, in the whole graph and in a tapestry |
| AC2, AC3 | PG3 | The zoom's four buttons, which are always there, which one is marked, and what each does |
| AC4 | PG4 | The filter in the left column, under the words; where it is not; when it is emptied |
| AC5 | PG5 | Reading, could not read, empty and not found, with the title and the choice |
| AC6 | PG6 | The mark that lets the page go below 760 px in each of its states, and the place of the filter in one column |
| AC7 | PG7 | The preview as a sheet at 390 px for each picture, what it stands under, focus, Escape, and the docked preview at 1440 px |
| AC7 | PG11 | The sheet stands under the whole card of the node that was pressed, in each picture; under a line, a count, a list's row or the line of the trail as before |
| AC8 | PG8 | The legend and then the zoom under the picture of a concept's "Pictures" and "Graphical View" and a word's "Graphical View" |
| AC9 | PG9 | Every new rule in the sheets names a class of the Picture tab, and the two classes the Health Audit shares have the rules they had |
| AC1, AC2, AC6 | PG10 | The sheets: the frame round the picture, the title's row, the ground the picture stands on, the legend's line |

## Suites that change
- `test/tapestry-explorer-picture.test.js`, `test/tapestry-explorer-headers-picture.test.js`, `test/graph-graphical-view.test.js`: the choice of picture is buttons, the current zoom is a button, and the filter is outside the card.
- `test/tapestry-explorer-concepts-phone.test.js` (CP1): the Picture tab has the mark.
- `test/tapestry-explorer-kilim.test.js`: the text link of the choice is gone.

## Checks only a browser can verify
- Whether anything is wider than the window from 320 to 1440 px, in both looks.
- Whether the picture, its frame and the sheet stand as they should, in Light and in Dark.
- Whether a finger still moves and zooms the picture, and the page under it still scrolls.
- That the other pages of the Explorer are the same pixel by pixel.
