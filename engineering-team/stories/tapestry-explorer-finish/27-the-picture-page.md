# Story 27: The Picture page's arrangement and its phone form

**Status:** Proposed, waiting for the owners' approval
**Created:** 2027-01-01
**Type:** Improvement

## Background
The Picture tab shows a graph in one of three pictures. What a reader sets stands in four places there: the choice of picture as text links under a second title, the filter and the trust controls over the picture, the zoom over one picture and under the other two, and the legend under two and over the third. The page also keeps the Explorer's least width of 760 px, so a phone shows a part of it.

## User-facing description
As a reader, I want the three pictures of a graph to keep their controls in one place, and the page to fit my phone, so that I find the legend and the zoom under whichever picture I am looking at.

## Acceptance criteria
- [ ] AC1: Given the Picture tab, for the whole graph or a tapestry, then the choice of picture is a group of three buttons, one of them pressed, at the right of the picture's title and its line and above the picture, in the shape the look gives a choice of one. Pressing another opens its address and adds one entry to the browser's history, and focus stays on the button.
- [ ] AC2: Given a picture that is drawn, then under it stand, in this order, its legend, then "Zoom in", "Zoom out", "Fit all" and "Reading size" as buttons, then the relationship types, then the trust controls, then the sentence on how to use it, then the link to the table. Each picture keeps its own legend and counts.
- [ ] AC3: Given the picture "Graphical View" of a graph, then its kinds of line are its legend, "Reading size" draws it at full size, and "Put back" stands at the end of the zoom's line.
- [ ] AC4: Given one of the two pictures with a filter, when it is drawn, then the filter stands in the left column under the page's words. It is emptied when another picture or another graph opens, as before.
- [ ] AC5: Given a picture being read, one that could not be read, an empty one, or a tapestry that is not found, then the page keeps its title, the choice of picture and the words it has today, with "Try again" where it is today.
- [ ] AC6: Given a window of 860 px or less, then the page is one column in this order: the page's words, the choice of picture, the filter, the picture at the width of the column, then what stands under it. From 320 px up nothing is wider than the window.
- [ ] AC7: Given a window of 860 px or less, when a concept or a line is chosen, then its preview is a sheet under what was pressed, and closing it gives focus back to what was pressed. In a wider window the preview is as it was.
- [ ] AC8: Given the pictures of one concept ("Pictures" and "Graphical View") and of one word ("Graphical View"), then the legend and then the zoom stand under the picture, in the same order as on the Picture tab. Nothing else on those pages changes.
- [ ] AC9: No other page changes, the Health Audit included, which shares two of the picture card's classes.

## Concepts touched
None.

## Out of scope
- How a picture is laid out and how its lines run.
- Moving and zooming by hand or by keyboard.
- What the preview holds.
- The look and behaviour of the several-choice controls and the trust controls.

## Open questions
- Whether the choice of picture may be buttons, which a reader cannot open in a new tab, where it was links.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0017`](../../decisions/tapestry-explorer-finish/0017-the-picture-page.md)
- Test plan: [`27-the-picture-page.test-plan.md`](./27-the-picture-page.test-plan.md)
