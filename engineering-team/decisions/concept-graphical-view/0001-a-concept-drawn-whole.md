# ADR 0001: A concept drawn whole, from the reads its tabs already make

**Status:** Accepted (David, 2026-12-21: "I approve all 3.", of the story, the ADR and the test plan)
**Date:** 2026-12-22
**Story:** `engineering-team/stories/concept-graphical-view/1-graphical-view-tab.md`

## Context

The view needs a concept's core nodes, sets, elements with their sets, and property tree. The Explorer's tabs already read
all of these. Its pictures are HTML buttons over SVG lines, placed by pure CommonJS modules in `src/lib/` that Node tests
drive. `vis-network` is in `ui/package.json` for the older pages, and the Explorer does not use it.

## Options considered

### Drawing
- **A: the Explorer's own way.** A pure layout module, HTML buttons for nodes and one SVG for lines. No new package. Tab
  order, focus, names for screen readers, Light and Dark come from the page. The layout is ours to fix, which the owner's
  request needs. Cost: dragging and zoom are ours to write.
- **B: vis-network.** Dragging and zoom come with it. It draws on a canvas, so nodes are not buttons, tokens do not reach
  it, and its layouts would have to be switched off.
- **C: Cytoscape.js**, as the prototype has it. The same limits as B, and a new package.

### Data
- **D: existing reads.** `list-core-nodes`, `list-sets`, `list-set-links`, `list-elements` with `sets`, `list-properties`,
  and `list-node-relationships` on the superset for the fields it supplies.
- **E: one new read** that answers the whole view. Fewer requests, but a new operation also changes the catalog, the CLI
  skill's table and the MCP pins, for facts the page can already read.

## Decision

**A and D.**

1. **Address.** `TABS` gains `graphical` last, so `conceptPath`, `tabOf` and `pageOf` take it as they take the others.
   `Tabs.jsx` takes the label from `GRAPHICAL_WORDS`, since X177 in the words file has seven.
2. **`src/lib/explorerConceptGraph.js`**, pure:
   - `buildConceptGraph(reads)` gives the nodes, each once, and the edges, each with the relationship type the graph holds
     and its direction. Where one node has several roles, the frame's role wins (header, superset, JSON Schema), then the
     property tree's, then set, then element. The walk down is breadth first and marks what it has seen, so a loop ends.
     An element stands under the first set below the superset that holds it, else under the superset.
   - `layoutConceptGraph(graph)` places them. The header is (0, 0), the superset (0, 150), the JSON Schema node (-260, 0).
     When a tall property tree would meet the set tree, the property tree moves up, never the superset or its sets.
   - `linePoints(edge, places)` gives a line's points from where its two nodes stand now, so a dragged node's lines follow.
   - `openingView` and `fitView` give the scale and the scroll for a box of a given size.
3. **Lines.** Lines of the frame and the two trees run across and down, as in the Explorer's other pictures. A line to a
   node that stands elsewhere (an element's second set) is straight and lighter: across and down it would lie on another
   set's line and seem to belong to it.
4. **Other concepts** stand on the right: above, the supersets and sets of other concepts that hold this superset; beside
   the superset, the fields of other concepts it supplies values for (ENUMERATES). A superset that supplies values for this
   concept's own field stands left of that field.
5. **Limits.** 48 elements a set, 400 in all, 150 sets, 8 on each side of the right. When 400 is too few, the sets
   share them out evenly. Each group that is cut has a link with the number left out.
6. **`ConceptGraphical.jsx`** holds the reads, the selection, the dragged places and the zoom; `ConceptGraphCanvas.jsx`
   draws; `explorer-graphical.css` holds the node colors as custom properties on the view, in Light and Dark. The
   reads for sets, elements and links are `useWorkspaceReads`, as they are.
7. **Preview.** Nodes and lines open the existing preview panel with the kinds it already has.

## Consequences

- No server change, no new package, nothing written.
- Shared files touched: `src/lib/explorerAddress.js`, `Tabs.jsx`, `explorerRoutes.jsx`, `ui/vite.config.js`,
  `test/registry.js`, and the two suites that pin the list of tabs.
- The elements read pages through every element, as Elements and Sets do.
- A line is pressed with a pointer only. Relationships lists every line for a keyboard or a screen reader, and the view
  links to it.
- **Firmware reinstall required?** No.

## Added after the approval (review round 1, 2026-12-21)

The decision did not say where the rare second node of a role stands. It changes nothing for a concept with one of each.
- A further JSON Schema node stands above the first, with its own property tree.
- A further superset stands at the right, clear of the other concepts there.
- A set of this concept that also supplies values for its own field stays in the set tree, and its line to the field crosses.

## Out of scope
Replacing "Pictures"; saving places; changing the graph from this view.
