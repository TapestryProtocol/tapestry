# Test Plan: Story 18, A concept and a word in two columns

**Story:** `engineering-team/stories/tapestry-explorer-finish/18-a-concept-and-a-word-in-two-columns.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md`
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

The CC tests are in `test/tapestry-explorer-concept-columns.test.js`. They were written before the code, and ten of the first twelve failed. CC10 and CC11 passed, and guard what must stay.

| Criterion | Test | Before the change |
|---|---|---|
| AC1 | CC1: the column's parts in order on four pages. CC2: the current tab. CC3: the rename form keeps what was typed. | no left column |
| AC1 | CC11: one trail and one title at most while a page reads, when it can't be read and when it isn't there | passes |
| AC2 | CC4: the counts, and the reads that were sent | no counts |
| AC3 | CC5: the heading, the line, the button, then what follows | a caption in a card |
| AC4 | CC6: the facts after the rest, and the rule for 760 px | one stack of cards |
| AC5 | CC7: the list in the column's place, focus, and from row to row | the list beside the page |
| AC6 | CC8: the sheet, "Close" and Escape | the list floats |
| AC7 | CC9: the mark on every tab, and the boxes with their names. CC12: the preview as a sheet | no mark |
| AC7 | in a browser only: no sideways scroll at 320 px, no word cut, the table that scrolls by keyboard | |
| AC8 | CC10: a node that is no word | passes |
| AC9 | CC13: how both pages stand before and after a preview docks, at 1440, 1301, 1280 and 1024 px | written after the first build: the tabs went beside the name at 1440 px |
| AC10 | CC14: the mark on the four cells that hold a form or a card, and the rule for what stands in them | written after the first build: a form was as wide as the table and cut at the right |
| AC10 | in a browser only: each form and card at 320 and 390 px, still while the table scrolls | |
| AC11 | CC15: the number of tabs and the mark on four pages at 1280 px, and the rule | written after the first build: nine tabs stood one under the other |

## Changed tests

- `tapestry-explorer-appearance-a11y` AA8 and `-concepts-phone` CP1 count a concept and a word among the pages let below 760 px.
- `tapestry-explorer-page-frame` PF8 finds the page line of a concept in its left column.
- `-concept`, `-trail`, `-marks`, `-new-element`, `-properties`, `-delete-node`, `-relationships-change`, `-fields`, `-rename-delete-concept`, `-restore-firmware`, `-unreached` and `-word` read the tabs, the heading and the forms where they stand now.
- `-sets-change`, `-sets-workspace`, `-sets-workspace-changes` and `-sets-workspace-lib` find "New set" beside the heading. Two cases of WC16 closed the form by folding the tree. The form now stays, so they are gone, and WC18 checks that what was typed stays.
- `tapestry-explorer-kilim` lists the new selectors that one look has and the other does not.

## How to run

```
node test/tapestry-explorer-concept-columns.test.js
```

The suites above run the same way, one at a time.
