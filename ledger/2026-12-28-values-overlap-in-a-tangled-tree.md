# On a concept's Graphical View two of an element's values can be drawn over each other when the property tree is tangled

**Id:** 2026-12-28-values-overlap-in-a-tangled-tree
**Type:** cleanup
**Opened:** 2026-12-28 (story `concept-graphical-view` #2, review round 1, finding 3)
**Status:** OPEN
**Done:** —

**What was seen.** When a property points both to the primary property, or to an object, and to the JSON Schema node, two Atoms in
different columns can come level. Their values share one column, so they are drawn in one place. The reviewer saw it in 157 of 1,245
random concepts made with such properties, and in none of 6,144 with a proper tree. The word's own Graphical View doesn't have it.

**Why it waits.** A property with two parents is a fault in the graph already: the operations call the tree `tangled-tree` and refuse
to change it. No real concept was seen to do this.

**Fix shape.** In `drawLines`, place each value no nearer than a row to the one above it, and add a tangled tree to CEA-L4.

**Pointer:** `src/lib/explorerWordAtoms.js` (`drawLines`, "The values"); `engineering-team/reviews/concept-graphical-view/2-an-elements-atomization.md`.
