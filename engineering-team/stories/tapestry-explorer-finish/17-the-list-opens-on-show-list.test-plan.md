# Test Plan: Story 17, The list of neighbours opens on "Show list"

**Story:** `engineering-team/stories/tapestry-explorer-finish/17-the-list-opens-on-show-list.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md`
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

| Criterion | Test | Before the change |
|---|---|---|
| AC1 | LP-U13 in `test/tapestry-explorer-panels.test.js`: a name pressed in each of the seven tables | fails: the panel opens |
| AC2 | LP-U13: no second read of the rows. LP-U1: the head, with the choice. LP-U2: the pages of 25 | LP-U1 and LP-U2 fail at the first press |
| AC3 | LP-U1: the next row, with the panel still open. LP-U2: "Close" | as AC2 |
| AC4 | LP-U1b and LP-U2: a shared address | holds before and after |

## Changed tests
- LP-U1, LP-U1b and LP-U2 opened the panel by pressing a name. They press the name, find no panel, then press "Show list".
- AA6 in `test/tapestry-explorer-appearance-a11y.test.js` did the same, and skipped its checks of the panel when no panel opened. It presses "Show list" and fails when no panel opens.

## How to run

```
node test/tapestry-explorer-panels.test.js
node test/tapestry-explorer-appearance-a11y.test.js
```
