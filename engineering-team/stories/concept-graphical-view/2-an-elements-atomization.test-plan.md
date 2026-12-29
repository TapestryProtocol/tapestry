# Test Plan: Story 2 — An element's atomization on a concept's Graphical View

**Story:** `engineering-team/stories/concept-graphical-view/2-an-elements-atomization.md`
**ADR:** `engineering-team/decisions/concept-graphical-view/0002-an-elements-atoms-stand-left-of-the-sets.md`
**Date:** 2026-12-28
**Status:** Approved (David, 2026-12-28: "Approve the tests")

## Coverage map

Two new suites, both in `test/registry.js`, both without a stack: `test/concept-atomization-lib.test.js` (CEA-L, the pure modules) and `test/concept-atomization.test.js` (CEA-U, the view and the panel rendered together in Node).

| Criterion | Tests |
|---|---|
| AC1, the tab | CEA-L1 (the words), CEA-U1 (third, one button, nothing read or drawn), CEA-U2 (every node and line that has none), CEA-U3 (arrow keys), CEA-U4 (the other two tabs) |
| AC2, shown | CEA-L2 and CEA-U5 (the same as on the element's own view), CEA-L3 (the concept stays), CEA-L4 (no overlap), CEA-L5 and CEA-L6 (no line through a node or along another line), CEA-L7 (the shape of the property tree), CEA-L8 (one line out to the Atoms), CEA-L9 and CEA-U7 (they come into view), CEA-L13 and CEA-U6 (the key) |
| AC3, what it says | CEA-U8 (word for word), CEA-U9 (no property tree), CEA-U10 (reading), CEA-U11 (a failed and a refused read) |
| AC4, hidden, one at a time | CEA-L12, CEA-U7 (the view comes back), CEA-U12 (hidden), CEA-U13 (they stay; another visit), CEA-U14 (another element's), CEA-U15 (dragged Atoms, "Put back") |
| AC5, selecting an Atom | CEA-U16, CEA-U17, CEA-U18 (the tab that is kept) |
| AC6, creating | CEA-U19 (who is offered it, and when), CEA-U20 (the card, "Cancel", Esc), CEA-U21 (hidden with the card open), CEA-U22 (made), CEA-U23 (the focus), CEA-U24 (while they are made), CEA-U25 (refusals) |
| AC7, nothing else changes | CEA-U26, and the suites below, unedited |

**AC7's evidence is that these pass with no edit:** `word-atoms-lib` (22), `word-atoms` (37), `tapestry-explorer-node-reduction` (33), `graph-graphical-view-lib` (26), `graph-graphical-view` (16), `concept-graphical-view-lib` (24), `concept-graphical-view` (16).

Where the story says "as on the element's own Graphical View", the tests draw that view from the same answer and compare. No sentence is copied into them, so the two can't drift apart unseen.

**Added in the implementation, 2026-12-28,** after the 40 passed. No approved test was changed, only the two suites' opening comments.

| Test | What it covers |
|---|---|
| CEA-L15 | Where the view goes on a window too narrow for the Atoms to fit at half size |
| CEA-U27 | Making them, a failed read after that, and "Try again": the view stays, and hiding still goes back to where it stood at first |
| CEA-U28 | Another element's shown while one's are, then hidden, drawn or failed |

**Added after the review, 2026-12-28,** for two faults that no test noticed (its findings 1 and 2). Each fails on its own fault, put into a scratch copy, and passes on the branch.

| Test | What it covers |
|---|---|
| CEA-U29 | Another element's shown while the first one's card asks: the card goes, and nothing asks over the wrong counts |
| CEA-U30 | One tab panel, whichever tab is open |

## Edge cases

- An element 4,000 px and more below the property tree, and one drawn as a concept's header (CEA-L8, CEA-U5).
- A concept with no property tree (CEA-L10, CEA-U9).
- A word whose Atom is an element of the same concept, and a value that is the key of a node drawn (CEA-L11).
- A header that is an element of its own concept, and elements that are no words (CEA-U2).
- An answer that comes after the reader went on to another node, or showed another element's (CEA-U10, CEA-U14).
- Counts that come after the Atoms were hidden (CEA-U21).
- A line the graph doesn't hold yet (CEA-U17).
- The largest concept, worked out in under 300 ms, ten times what the design measured (CEA-L14).

**Two readings of the design that the tests fix.** Neither is written out in the story or the ADR.

1. Hiding the Atoms while the confirmation is open closes it. Shown again, "Create its Atoms…" is back (CEA-U21).
2. The arrow keys go round from the last tab to the first, as they do with two tabs today (CEA-U3).

## Test infrastructure

- **Framework:** the repo's own runner, with `test/helpers/jsxRender.js`. Nothing new is installed.
- **Fixtures:** `test/helpers/shownAtomsFixtures.js` (new), all made up: *dog* with Rover, Fido, Rex and hound, and `madeUp()`, which builds concepts of 41, 54, 268 and 797 elements. Those are the sizes the design was tried on. No name or key from staging is in the repository. CEA-L2 also uses `wordAtomsFixtures.js`.
- **Firmware, live stack:** none needed.

### Harness changes

`test/helpers/jsxRender.js` gets a default stand-in for `react-dom`'s `createPortal`, as it has for `react-virtuoso`. CI installs the root's packages and not `ui/`'s, and every suite that mounts the Explorer's routes loads this view. Without it they would all fail in CI once the view imports `react-dom`, while passing on a machine with `ui/node_modules`. It throws when it is given no container, as React does.

## How to run

```
node test/concept-atomization-lib.test.js
node test/concept-atomization.test.js
```

The whole gate is `npm test`, read with `npm run gate:status`. **Not on a machine whose Docker stack is a live instance** (added 2026-12-28; ledger row `2026-12-08-review-gate-on-live-instance`). There, run the suites that read a changed file, with `curl` and `docker` stubbed and every address dead, and leave the whole gate to CI.

## Not covered here, to be looked at in the implementation

- How it looks: the dashes, the third tab in the panel's width, Light and Dark, a phone's width, and the panel floating over the Atoms.
- React's own portal and the browser's focus. The Node renderer stands in for both.
- The production build. CEA-L14 checks its list of modules, and `vite build` is run by hand.
- The owner's look at it on staging, on *dog* and on a large concept.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-28 at commit `dfea9d5bd`:

```
  FAIL  CEA-L1 (AC1, AC2): the three new words are the ones the owner approved
        GRAPHICAL_WORDS has "Atomization" (ADR concept-graphical-view/0002 Decision 5)
  FAIL  CEA-L2 (AC2) … and CEA-L3 to CEA-L14
        src/lib/explorerWordAtoms.js has no showWordAtoms yet (ADR concept-graphical-view/0002, Implementation notes)
concept-atomization-lib: 0 passed, 14 failed

  FAIL  CEA-U1 (AC1) … and every other but CEA-U3 and CEA-U4
        the panel of Rover has a tab "Atomization" (ADR concept-graphical-view/0002 Decision 3); it has ["Overview","Tapestry JSON"]
  FAIL  CEA-U3 (AC1): the arrow keys go along the three tabs
        right: ["Tapestry JSON","Atomization","Overview"]; got ["Tapestry JSON","Overview","Tapestry JSON"]
concept-atomization: 0 passed, 26 failed
```

**They can pass, and they notice faults.** Since every test stops at its first step today, both suites were also run against a rough stand-in of the design, kept outside the repository. All 40 pass there. That run found six mistakes in the tests, now fixed. Then 22 faults were put into the stand-in, one at a time, and 21 were caught. The last changed nothing a reader could see: a late answer is dropped in two places, and it removed one.

**The other suites pass.** All 76 suites that use the renderer or the two modules were run. The 74 that existed before pass with no edit.
