# ADR 0002: An element's Atoms stand left of the sets, and the view fills a third tab of the panel

**Status:** Accepted (David, 2026-12-28: "Approve the design")
**Date:** 2026-12-28
**Story:** `engineering-team/stories/concept-graphical-view/2-an-elements-atomization.md`

## Context

A word's own Graphical View draws its Atoms under the property tree, row for row (ADR node-reduction-verdict/0003). There the word is the picture's one element, and the layout moves it to suit. On a concept's view (ADR 0001) up to 400 elements and 150 sets stand under the superset, the element can be 7,000 px below the property tree, and nothing may move (AC2).

- **The data is there.** `graph describe-atoms` answers for one word and all its concepts. `list-elements` already marks an element that is no word (`kind` `atom` or `tapestry-value`). No server change is needed.
- **The panel is outside the page.** `ExplorerPage` mounts `PreviewPanel` beside the outlet, outside `ToastProvider` and `TrailContext`. The Atoms' read, the drawing and `useCreateAtoms` need all of these, and they have to outlive the panel (AC4).

The arrangements were tried in a throwaway prototype on the shapes of five staging concepts, read on 2026-12-28: *dog* (1 element), *nostr kind* (41), *concept header* (54), *property* (268, in 54 sets) and *word* (797, in 132 sets).

## Options considered

### Where the Atoms stand

- **A: under the property tree, moved left until clear of the sets.** The rows match the properties', as on the word's own view. On *dog* nothing is in the way, so they stand in the columns and with the spacing of Rover's own view, about 100 px higher, since Rover itself is not moved down. (Corrected in Test Design, 2026-12-28: this said "exactly where Rover's own view has them".) On a large concept their lines to the properties run up through ground that is always empty. Cost: a far element has a long line to its Atoms.
- **B: under everything.** No move to the left. Tried: the lines to the properties then cross sets and names on *nostr kind* and *word*, and the Atoms are up to 7,000 px from their properties.
- **C: beside the element.** A short line to the element, but there is no room without moving its neighbours, and up to 13 lines cross the sets to reach the properties.

### Who fills the tab

- **D: the view, through a portal.** The panel gives an empty tab. The view keeps the state, the read and the creating, and renders the tab's content into it, with its own contexts.
- **E: the panel.** It would need the toast, the trail's links and the reader's role moved or passed out to it, and a way to hand its answer back to the drawing.

## Decision

**A and D.**

### Decision 1: the layout

1. **The concept keeps its places and its lines.** `layoutConceptGraph`'s answer is the start, and only the Atoms, values, empty places and their lines are added to it.
2. **The Atoms are one block** with the shape of the property tree. Its top is below the lowest property. It moves left until it, with the strips its lines go up in, is clear of every set, every element and every line between them, all the way up to the properties.
3. **The element's line to its Atoms** is found by a shortest path across and down, past every node and name, with a cost for a turn and for running beside another line. It ends on the stem that the first Atoms hang from.
4. **The other lines** (to the properties, to the values, from an object's Atom to its parts) are drawn by the code that draws them on the word's own view, so the two cannot drift apart.
5. **With no Atom or place to draw,** the concept's layout is used as it is.

In the prototype this held for every drawn element of the five concepts, 1,016 layouts: no two nodes overlap, no Atom's line crosses a node or a name, no line of the sets crosses an Atom, and no node of the concept moved. *word*, the largest, took 26 ms at the median and 52 ms at most.

### Decision 2: the view

1. **When the Atoms are drawn the view goes to them.** It takes the first of these that fits at 0.5 or more: the element, its Atoms and their properties; the Atoms and their properties; the Atoms alone.
2. **"Hide atomization" goes back to the view as it stood before "Show atomization",** since the Atoms' ground is empty once they are gone.
3. **Making the Atoms does not move the view.**

### Decision 3: the tab

1. **It comes with the target.** `previewOf` gives `atoms: true` for a node of the kind `element` or `concept` whose row has no `kind`. A header, set or property that is also an element of its own concept is drawn in that first role, so it has no such tab.
2. **From the top:** the button "Show atomization" or "Hide atomization", which so stays where it was pressed; then, while shown, the lines of `atomLines`; then `CreateAtoms`. While reading and after a failed read, the panel's own reading and failure parts stand under the button.
3. **The remembered tab.** The panel keeps the reader's tab from node to node, as today. A node without that tab shows "Overview", and the choice comes back with the next element.
4. **An Atom or a value** opens the kinds `word-atom` and `word-value`, with `wide` so that the panel keeps its width, and without tabs, as on the word's own view.

### Decision 4: creating

1. **`useCreateAtoms` and `CreateAtoms` are used as they are,** with the rules of ADR node-reduction-verdict/0004 Decision 2: who is offered it, AT14 for a word of several concepts, AT15 with the link to "Node reduction".
2. **Afterwards only the Atoms are read again.** The concept's own reads do not change. The focus goes to "Hide atomization", when nothing else has it.
3. **While the Atoms are being made,** the button that hides them, and "Show atomization" on any other element, can't be pressed. So an answer, a refusal above all, always has a place to show.
4. **A panel open on a proposed Atom or value closes** once they are made, as on the word's view.

### Decision 5: words

Three new strings, in `GRAPHICAL_WORDS`: "Atomization", "Show atomization", "Hide atomization". Everything else is in use already. They join ledger row `2026-12-22-graphical-view-words-await-design`, and the third tab and the card's filled button join `2026-12-26-graphical-view-panel-shows-json`.

### Settled here

1. **A node the reader has dragged** does not count as in the way. Atoms may lie on one until "Put back".
2. **Dragged Atoms** keep their place for the visit, also over a hide and a show. Keys of proposed Atoms, values and places carry their element's key, so one element's drags never move another's. "Put back" is enabled only for a dragged node that is drawn.
3. **On a window where the panel floats,** it can cover part of the Atoms. Closing it leaves them drawn.

## Consequences

- **Enables:** seeing, and making, the Atoms of any element without leaving its concept.
- **Constrains:** a change to how Atoms are drawn now reaches two views. The suites of both say so.
- **The concept's view is no longer read only.** ADR 0001's "nothing written" stays true of the drawing, not of the tab.
- **A long line** joins a far element to its Atoms on a large concept, and the element itself is then out of view. The panel names it.
- **First use of `react-dom`'s `createPortal` in `ui/src`.** The package is there already.
- **On an instance without the concepts Atoms need,** creating leads to the refusal that names what is missing, as on the word's view.
- **Firmware reinstall required?** No.

## Implementation notes

- **`src/lib/explorerWordAtoms.js`:** split what adds the Atoms to a graph, and what routes their lines, out of `buildWordAtoms` and `layoutWordAtoms`, for both views. New exports:
  - `showWordAtoms(graph, { word, concept, answer, properties })` gives the concept's graph with the Atoms added. It never changes the graph it is given. An Atom that is already drawn as a node of the concept gets a key of its own, with `target`.
  - `layoutShownAtoms(graph, base)` gives a layout as `layoutConceptGraph` does, and `reveal`, the three rectangles of Decision 2.
- **`src/lib/explorerWay.js`** (new, pure): `wayRound({ boxes, starts, turn, low, high, lines })`, the path of Decision 1.3. Only `explorerWordAtoms.js` requires it, so it needs no alias, but it does need a place in `commonjsOptions.include` of `ui/vite.config.js`.
- **`ui/src/pages/explorer/AtomParts.jsx`** (new): the roles, the notes, the preview targets and the lines with their link, moved out of `WordGraphical.jsx` and used by both views.
- **`ui/src/pages/explorer/ConceptAtomization.jsx`** (new): mounted by `WholeConcept` while an element is shown, keyed by it. It holds `useReadOne` on `describe-atoms` and `useCreateAtoms`, reports its answer and whether a change is out, and renders the tab when the panel is on its element. For any other element the view renders the button alone.
- **`ConceptGraphical.jsx`:** `shown`, the graph and layout with the Atoms, `atoms: true` in `previewOf`, and roles and notes for the three new kinds.
- **`PanelsContext.jsx`:** `tabSlot` and `setTabSlot`. **`PreviewPanel.jsx`:** the third tab, its empty tab panel with `ref={setTabSlot}`, and arrow keys over a list of tabs instead of a pair.
- **`ConceptGraphCanvas.jsx`:** `onControls` also gives `view()`, `go(view)` and `show(rects)`. **`WholePicture.jsx`:** an optional `reveal`; without it nothing changes for the other two views.
- **Tests (Phase 3):**
  - `test/word-atoms-lib.test.js`, `test/word-atoms.test.js`, `test/tapestry-explorer-node-reduction.test.js` and the suites of a graph's view pass with no edit. That is AC7's evidence.
  - The layout's claims are tested on made-up concepts as large as the five above, with no staging data in the repository.
  - `test/helpers/jsxRender.js` has no `react-dom`, and the gate doesn't install `ui/`'s packages. The helper gets a default stand-in for `createPortal`, as it has for `react-virtuoso`, since every suite that mounts the Explorer's routes loads this view. (Corrected in Test Design, 2026-12-28: this said the new suite would give its own.)

## Out of scope

- Any change on the server, and which Atoms are made.
- The Atoms of more than one element at a time.
- A shorter line for a far element, such as moving the element or folding the sets between.
