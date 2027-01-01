# Test Plan: Story 28, A thread shows the way to the node you chose

**Story:** `engineering-team/stories/tapestry-explorer-finish/28-the-thread-to-the-chosen-node.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0018-the-thread-in-a-picture.md`
**Date:** 2027-01-01
**Status:** Proposed, waiting for the owners' approval

## Coverage map

The PT tests are in `test/tapestry-explorer-picture-thread.test.js`. Each is written before the code it covers and seen to fail first.

| Criterion | Test | What it checks |
|---|---|---|
| AC1, AC2, AC3 | PT1 | The way itself: one step, several, none, two at the first step, two further up, a circle, a line to itself |
| AC5 | PT2 | The drawing of a route: its start and end, its corners, a short leg, two points, points in one line |
| AC1, AC3, AC6 | PT3 | "Concepts with their supersets": the thread and the lines of the way, in the whole graph and in a tapestry |
| AC2, AC3 | PT4 | "Concept headers only": the thread, a concept under a folded line, the lines beside it |
| AC2, AC3 | PT5 | "Graphical View": the thread, and that it follows a node that is moved |
| AC4, AC8 | PT6 | A hidden kind, "Fit all", a chosen line, and a closed preview |
| AC5, AC7, AC9 | PT7 | The thread's place among the lines and the nodes, the legend's line, and the sheets in both looks and with forced colours |
| AC10 | TH15 in `test/brain-threads.test.js` | Who draws a thread, by name |

## Checks only a browser can verify
- That no word stands under a thread, measured in both looks.
- The contrast of the thread and the outline from the painted colours.
