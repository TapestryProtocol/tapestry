# Epic: concept-graphical-view

**Created:** 2026-12-22
**Status:** Active *(the owner asked for the tab, and approved the story, the ADR and the test plan, on 2026-12-21)*

## Goal

One view of a single concept as a graph a reader can learn: the header, its superset, its validation node, its sets,
its elements and its property tree, each always in the same direction from the header, in shapes and colors that say what
each node is.

## Why it matters

The tab "Pictures" draws a concept in three separate pictures of name cards, and none of them draws an element. The owner
tried a prototype that draws one concept whole and said he likes it. He wants it in the Explorer beside "Pictures", and
wants it to replace "Pictures" later.

## Stories

1. `stories/concept-graphical-view/1-graphical-view-tab.md`: the tab "Graphical View" on a concept's page. *(Done)*
2. `stories/concept-graphical-view/2-an-elements-atomization.md`: show, hide and create the Atoms of the element selected
   there. *(Approved 2026-12-28)*

## Key facts / guardrails

- **"Pictures" does not change** in this epic. Replacing it is a later decision of the owner's.
- **The Explorer only reads (D3).** Story 1's tab uses reads that already exist and writes nothing. Story 2 adds the one
  change it can make: creating the Atoms of an element.
- **The owner's words fix the layout and the node styles** (the story's Background quotes them). Where they differ from
  the design guide's rules for pictures (every node a name card, no color by kind, no diagonal line), his words win for
  this tab alone.
- **Engineering does not write into `product-team/`.** The tab's words wait for the words file, and its look for the
  design guide (ledger row `2026-12-22-graphical-view-words-await-design`).
