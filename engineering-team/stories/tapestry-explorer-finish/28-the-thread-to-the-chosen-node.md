# Story 28: A thread shows the way to the node you chose

**Status:** Proposed, waiting for the owners' approval
**Created:** 2027-01-01
**Type:** New feature

## Background
In a graph's pictures, choosing a concept lights the lines that touch it. Where that concept sits, and what it sits under, a reader has to follow line by line. The lists already show with a thread what their words say. The pictures can show the way down to a node with the same thread, because the lines of that way are in the picture already.

## User-facing description
As a reader, I want to see the way from the top of the picture down to the node I chose, so that I know what it belongs under without tracing lines.

## Acceptance criteria
- [ ] AC1: Given "Concepts with their supersets" with a concept chosen, when its superset has one superset over it, and so on up to a superset with none over it, then a thread runs along those "is a superset of" lines from the top one to the chosen concept's.
- [ ] AC2: Given "Concept headers only" or "Graphical View" with a concept chosen, when one concept subsumes it, and so on up to a concept that none subsumes, then a thread runs along those "subsumes" lines from the top concept to the chosen one.
- [ ] AC3: Given a chosen concept with no such line to it, or with more than one at any step, or whose way goes in a circle, then no thread is drawn and the lines light as before. A line the picture folds into a count is a second way as much as a drawn one. Where a folded line is the only one, the way starts under it.
- [ ] AC4: Given a kind of line that is hidden, or "Only concepts by trusted authors" or "Fit all", then a thread is drawn only when every line of the way is in the picture as it stands.
- [ ] AC5: Given a thread, then it follows the lines it stands for, with rounded corners, and is under every node, over the other lines, and under no words.
- [ ] AC6: Given the whole graph in "Concepts with their supersets", which draws only the lines of the chosen concept, then the lines of the way to it are drawn too.
- [ ] AC7: Given a chosen node, then a solid violet outline stands round it.
- [ ] AC8: Given a chosen line, then no thread is drawn and it looks as it did.
- [ ] AC9: The legend under each picture has a line for the thread. Each line along it keeps its name for a screen reader, and a window with its own forced colours shows the thread in the colour of a selection.
- [ ] AC10: No request to the server is added, and a thread is drawn nowhere else than in these three pictures and the lists that have one.

## Concepts touched
None.

## Out of scope
- The pictures of one concept and of one word.
- How the lines are routed.

## Open questions
- Whether a concept that has two supersets over it should show both ways.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0018`](../../decisions/tapestry-explorer-finish/0018-the-thread-in-a-picture.md)
- Test plan: [`28-the-thread-to-the-chosen-node.test-plan.md`](./28-the-thread-to-the-chosen-node.test-plan.md)
