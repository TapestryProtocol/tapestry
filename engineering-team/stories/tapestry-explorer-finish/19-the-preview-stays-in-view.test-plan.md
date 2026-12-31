# Test Plan: Story 19, The preview stays in view

**Story:** `engineering-team/stories/tapestry-explorer-finish/19-the-preview-stays-in-view.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0011-the-preview-stays-in-view.md`
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

The PV tests are in `test/tapestry-explorer-preview.test.js`. PV1 to PV5 were written before the code, and all five failed.

| Criterion | Test | Before the change |
|---|---|---|
| AC1 | PV1: the place and the height for five windows. PV2: measured again on a scroll, a resize and a taller bar, and cleared on closing | the preview scrolled away with the page |
| AC2 | PV4: Concepts and Nodes at five widths, before, open and closed | at 1440 px the column went over the content |
| AC3 | PV5: a row in a scroll box, a row in the window, a page too short to scroll, a box that gets lower, a row that is gone | the row moved |
| AC4 | PV6: the rule, the class and which column is the fifth | written after the first pictures: at 1301 px "Preview" was cut off at the right |
| AC5 | PV3: which widths follow the window, and that the one over the page takes no width | from 861 to 1023 px it stood at the page's top |
| AC6 | PV16: "Close" and Escape at 1440 and 900 px, from inside and from elsewhere, with the row gone, and for a picture | written before the code: focus was lost |
| AC1, AC3 | in a browser only: ten pages, their first and last rows, at 1024, 1290, 1301, 1320, 1360 and 1440 px in both looks. The row's place before, open and closed, and the preview's edges against the window's | |

## Changed tests

- `tapestry-explorer-panels-lib` LP-L7 and `tapestry-explorer-panels` LP-U10 said that a docked preview changes the arrangement. They now say that it changes nothing.
- `tapestry-explorer-concepts-phone` CP6 had one column beside a docked preview at 1100 px. The page now keeps the arrangement it had.
- `tapestry-explorer-concepts-phone` CP11 said that focus stays where it was when a docked or floating preview closes. It now goes to the "Preview" that opened it.

## How to run

```
node test/tapestry-explorer-preview.test.js
```

The suites above run the same way, one at a time.
