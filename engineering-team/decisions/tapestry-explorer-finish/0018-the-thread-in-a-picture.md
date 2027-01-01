# ADR 0018: A thread along a picture's own lines

**Status:** Proposed
**Date:** 2027-01-01
**Stories:** `engineering-team/stories/tapestry-explorer-finish/28-the-thread-to-the-chosen-node.md`

## Context
Threads stand beside lists (ADRs `brain-home/0003` and 0012). `Loom.jsx` measures the rows of a list and draws two threads that sway from the top of it to the bottom, over a row or behind it. `test/brain-threads.test.js` names every list that has one.

The pictures of a graph each draw concepts and the lines between them, and light the lines of a chosen concept.

## Decisions (proposed, waiting for the owners' approval)

### Decision 1: The way is a chain with one line at each step
`wayTo` in `src/lib/threads.js` takes lines that run from what is over to what is under, and a key. It walks up from the key. At each step it needs one line in; with two or more there is no single way, and with none it has reached the top. A circle has no top, so it has no way. A line from a node to itself is not a step.

In "Concepts with their supersets" the lines are the "is a superset of" lines between the concepts shown. In the other two they are the "subsumes" lines. Those pictures fold the lines that a wide concept would draw to many others into a count on its card. A folded line is still a fact, so it counts as a line in: a concept with a drawn line and a folded one has two ways to it, and gets no thread. Where the only line in is folded there is no line to follow, so the way starts under it: that is the top of what the picture draws. "Graphical View" draws the folded lines of the concept that is chosen, so there a folded line can be the last step.

### Decision 2: The picture draws the thread
`Loom.jsx` can't follow a route. Its path is one sway from the top of a box to the bottom with a lane for each thread, and it measures rows. A route has corners, goes sideways, is in the picture's own units and scales with its zoom. So `PictureThread.jsx` draws a path inside the picture's own drawing, from the points the lines have already, and `threadPath` in `src/lib/threads.js` rounds the corners by 10 px, or by half the shorter leg. It is over the lines and under the nodes, so it covers no words.

It has no head. The legend says what it is, and it ends at the node with the outline.

### Decision 3: In the whole graph the way's lines are drawn with the chosen concept's
"Concepts with their supersets" draws for the whole graph only the lines that touch the chosen concept. A way of two steps would have its first line missing, so the lines of the way are drawn too. They are in the answer the page has.

### Decision 4: With a thread, violet is the thread's alone
"Concept headers only" draws the lines of a chosen concept in violet. When there is a thread, those lines keep the ordinary colour and stay undimmed. "Graphical View" gives each kind its own colour and keeps it.

The nodes along the way are not faded. In "Graphical View" a faded node is half clear and its thread could show through it, so while there is a thread a faded node has the page's ground under it.

## Consequences
- In a graph where most concepts have no superset of their own, most choices show no thread.
- The test that names every list with a thread (TH15) names this component, the three pictures that draw it and the three that say the way.
- One line is added to the legends.
- **Firmware reinstall required?** No.

## Implementation notes
- `src/lib/{threads,explorerPicture,explorerWords}.js`, `ui/src/pages/explorer/{PictureThread,PictureCanvas,HeadersCanvas,ConceptGraphCanvas,WholePicture,GraphPicture,HeadersPicture,GraphGraphical,PictureFoot}.jsx`, `ui/src/pages/explorer/explorer.css`, `ui/src/skins/{kilim.css,linen.css}`.
- `test/tapestry-explorer-picture-thread.test.js`, `test/brain-threads.test.js`, `test/registry.js`.
