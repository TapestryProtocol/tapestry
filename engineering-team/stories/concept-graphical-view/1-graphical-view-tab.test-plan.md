# Test Plan: Story 1 — The tab "Graphical View" on a concept's page

**Story:** `engineering-team/stories/concept-graphical-view/1-graphical-view-tab.md`
**ADR:** `engineering-team/decisions/concept-graphical-view/0001-a-concept-drawn-whole.md`
**Status:** Approved (David, 2026-12-21: "I approve all 3.", of the story, the ADR and the test plan)

## Suites

Both are registered in `test/registry.js` and need no stack.

1. `test/concept-graphical-view-lib.test.js`, the pure module `src/lib/explorerConceptGraph.js`:

| Criterion | Tests |
|---|---|
| AC-1 | CGV-L1 (the address) |
| AC-2 | CGV-L2 (the three places, for any concept), CGV-L7 (no JSON Schema node), CGV-L19 (two JSON Schema nodes) |
| AC-3 | CGV-L3 (sides, no overlap), CGV-L4 (types and directions), CGV-L10, CGV-L12 (no line through a node it does not join), CGV-L20 (a set that also supplies the concept's own field), CGV-L21 (two supersets), CGV-L23 (many properties at the first level), CGV-L24 (a primary property under another property) |
| AC-4 | CGV-L5 (drawn once), CGV-L6 (a node with two roles, a loop of sets) |
| AC-5 | CGV-L14 |
| AC-6 | CGV-L11 (a line follows its nodes) |
| AC-8 | CGV-L13 (how it opens), CGV-L17 (a narrow window), CGV-L18 (room to scroll to where a view stands) |
| AC-9 | CGV-L8, CGV-L9, CGV-L16 (400 shared out evenly), CGV-L22 (fields past the page read) |
| AC-10 | CGV-L15 (before the elements are read) |

2. `test/concept-graphical-view.test.js`, the components rendered in Node: CGV-U1 (AC-1), U2, U7 and U8 (AC-10), U3 and U4
   (AC-5, AC-7), U5 (AC-6), U6 (AC-9), U9 (AC-2, AC-5), U10 (AC-8),
   U11 (AC-6, AC-7, a drag the browser cancels). U11 and CGV-L19 to L24 were added after the reviews.

3. Suites that pin the tabs now expect eight: `tapestry-explorer-concept-lib` (CA1), `tapestry-explorer-concept` (CG1) and
   `tapestry-explorer-concept-pictures-lib` (CP-L1). `tapestry-explorer-concept-pictures` stays as it is: Pictures does not
   change.

## By eye

Looked at on 2026-12-22 in headless Chromium: the branch's own build, with a stand-in answering the reads. The stand-in's
concepts came from firmware v1.0.0 and from the numbered lines of "Tapestry from First Principles", with four made-up ones for
the edges: no JSON Schema node, no elements, 2,400 elements, an element in two sets. Seen at 1440, 800 and 390 px, in Light and
in Dark. Dragging with a mouse and with a finger, "Put back", the zoom controls, the wheel, the previews, Tab and Enter, Back,
"{n} more elements" and "Try again" were each tried.

**Not seen:** a running instance. The owner's look at it on an instance, with the instance's own data, is still owed.
