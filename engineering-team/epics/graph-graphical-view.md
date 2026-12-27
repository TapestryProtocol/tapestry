# Epic: graph-graphical-view

**Created:** 2026-12-24
**Status:** Active
**Book:** `engineering-team/audits/graph-graphical-view/book.md` (acceptance frame)

## Goal

One view of a whole graph's concept headers that a reader can move around in, where the direction of a line says what kind
of integration it is: vertical integrations run down, horizontal ones run left to right.

## Why it matters

"Concept headers only" has the right data, but the owner finds it hard to read and can't rearrange it. He expects one
triangle to appear often in a well-integrated graph, and wants it drawn the same way each time so that he can recognize it.
This view may replace "Concept headers only" later.

## Stories

1. `stories/graph-graphical-view/1-graphical-view-of-a-graph.md`: "Graphical View" on a graph's Picture tab.

## Key facts / guardrails

- **The two existing pictures do not change**, except to show the third choice. Retiring "Concept headers only" is a later
  decision of the owner's.
- **The Explorer only reads (D3).** The lines are worked out from the graph when the view opens and are never stored (D63).
- **The owner's words fix the arrangement**, and he approved it as drawn in the book's `approved-mockup.html`. Where they
  differ from the design guide's rules for pictures (gray lines, D70), his words win for this view alone.
- **Engineering does not write into `product-team/`.** New words and colors wait for the product team.
- **Its sibling** is `concept-graphical-view`, the same kind of view for one concept.
