# Story 19: The preview stays in view, and opening it moves nothing

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Bug

## Background
A preview that opens beside a page stands at the page's top right corner and scrolls away with the page. When a reader presses "Preview" on a row far down a list, the preview opens above the window and nothing on the screen says so. On most pages with a left column the page also rearranges itself as the preview opens, so the pressed row jumps: by up to 2,400 px in a 1024 px window.

## User-facing description
As a reader, I want the preview to be in front of me wherever I am in a list, and the row I pressed to stay under my pointer, so that I can go down a list and press one row after another.

## Acceptance criteria
- [ ] AC1: Given a window in which a preview stands beside the page, when a reader opens one anywhere on the page or scrolls while it is open, then the whole preview is inside the window, under the bar at the top. A preview longer than the window scrolls inside itself. A new preview starts at its top.
- [ ] AC2: Given a page with a left column, when a preview opens beside it or closes, then the column, the filter and the controls stand where they stood and only the content changes width.
- [ ] AC3: Given a pressed row, when the preview opens or closes, then the row is on the line of the screen it was on, in the window and in a box that scrolls. When the pressed row is out of view, the row in the middle of the window is held in its place.
- [ ] AC4: Given a list of concepts with 700 px or less beside a preview, then "Sits under" is not shown until the preview closes, and the other columns keep their order.
- [ ] AC5: Given a window under 1024 px, when a preview floats over the page, then it is inside the window as in AC1 and the page under it keeps its width. A sheet under a row opens where it opened before.
- [ ] AC6: Given a preview beside or over the page, when it closes by "Close" or by Escape, then focus is on the control that opened it, or on the page's heading when that control is gone. Escape closes it only while focus is inside it. With focus elsewhere, Escape does what it does without a preview.

## Concepts touched
None.

## Out of scope
- What the preview holds (story 20).

## Open questions
None.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0011`](../../decisions/tapestry-explorer-finish/0011-the-preview-stays-in-view.md)
- Test plan: [`19-the-preview-stays-in-view.test-plan.md`](./19-the-preview-stays-in-view.test-plan.md)
