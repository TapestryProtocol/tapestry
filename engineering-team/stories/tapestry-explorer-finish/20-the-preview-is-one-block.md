# Story 20: The preview is one block

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Improvement

## Background
A preview was a list of small labels and values, all the same size. A concept's three counts and the line that says where it sits looked like its names and its description. A reader who goes down a list pressing "Preview" had to read each one to find what differs.

## User-facing description
As a reader, I want a preview to show me at a glance where a concept sits and how much it holds, so that I can compare one with the next without reading every line.

## Acceptance criteria
- [ ] AC1: Given a concept, when its preview opens, then it holds from top to bottom its kind, its name and "Close", the bars of where it sits, the sentence of "Sits under", its names and description, its counts and "Open". It holds the same beside the page, over the page and as a sheet.
- [ ] AC2: Given a concept whose place is known, then there is one bar for each concept it sits under, the top one first, and a last bar for the concept itself. The thread over the bars is the one its row has in the list of concepts. Given a word of one known concept, then there are two bars and no thread. Every other kind has no bars. No request to the server is added.
- [ ] AC3: Given a concept, then its sets, properties and elements are large figures, each with its label and one line that says what it counts. A set's two counts are large figures with their labels.
- [ ] AC4: Given any other kind of thing, then its preview says what it said before, in the same order. A thing that had "Open" still has it.
- [ ] AC5: Given the Graphical View, then the panel keeps its width and its tabs, and the block stands under them. While a preview is read, and when it can't be read, the name and "Close" stay.
- [ ] AC6: Given either look, in light or dark, then the preview is drawn from the look's own colours and sizes, and the focused tab has one ring inside its edge.
- [ ] AC7: Given a concept whose counts or place are still being read, when its preview opens, then each shows the bar its cell in the list shows, and comes in while the preview stays open. When they could not be read, the preview says "Not counted" and "Not read", as the list does. A figure is only ever a number the page holds.

## Concepts touched
None.

## Out of scope
- A preview that fills the right side of the window from top to bottom.
- What each preview reads from the server.

## Open questions
None.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0012`](../../decisions/tapestry-explorer-finish/0012-the-preview-is-one-block.md)
- Test plan: [`20-the-preview-is-one-block.test-plan.md`](./20-the-preview-is-one-block.test-plan.md)
