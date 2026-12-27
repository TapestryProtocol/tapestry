# PRD Seed: The Graphical View of a graph

**Mode:** reconstructed from as-built *(no prior PRD for this view)*
**Build audit:** `engineering-team/audits/graph-graphical-view/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** high for what shipped, medium for who it is for
**Date:** 2026-12-27

> A baseline for the product team to check, not a ratified spec. The Tapestry Explorer has a PRD, `product-team/prd/tapestry-explorer.md`, which doesn't cover this view. This seed can become a section of it.

## 1. Product vision
`[FROM FRAME]` An owner sees at a glance how the concepts of a graph are integrated, in a picture they can move around in and rearrange.

`[FROM FRAME]` The direction of a line says what kind of integration it is: vertical runs down, horizontal runs left to right. A triangle of a well-integrated graph looks the same wherever it occurs.

## 2. Personas
`[FROM FRAME]` An instance's owner, shaping their own concept graph. `[INFERRED]` Its admins, who can open the Explorer too.

## 3. Scope (as-built)
`[FROM FRAME]`
- A third choice on a graph's Picture tab, beside the two it had. Both stay.
- Drag, pan, zoom, "Fit all" and "Put back". A reader's own arrangement isn't kept.
- Three kinds of line, each of which can be hidden.

`[INFERRED]`
- Counts for the busiest concepts, by the rule "Concept headers only" uses.
- A wide side panel, with a concept's Tapestry JSON.

## 4. Domain model
Nothing new. `[INFERRED]` The view draws concept headers and three relationships between them, worked out when it opens and never stored: "subsumes", "has as an instance" and "provides values for".

## 5. Design rules (as-built)
- `[FROM FRAME]` In a triangle, A provides values for B, A has C as an instance, and B subsumes C. A stands upper left, B upper right, and the Cs spread out in a row below.
- `[INFERRED]` Where two lines between a pair conflict, the vertical one decides.
- `[INFERRED]` "Subsumes" is green and solid, "has as an instance" orange and dotted, "provides values for" violet and dashed. The PRD's rule that these lines are gray (D70) still holds for "Concept headers only".
- `[INFERRED]` Concepts with no line to another stand in a strip at the bottom.
- `[INFERRED]` The same graph is always drawn the same way. Adding a concept can rearrange the largest group.

## 6. Carry-forward & open questions
From the audit's § 6: the words and colors, the side panel's rule, the future of "Concept headers only", the filter box and trust lens, and much larger graphs.

## 7. What product must validate
- [ ] `[UNKNOWN]` Does this view replace "Concept headers only", and when? The owner keeps both for now.
- [ ] `[UNKNOWN]` Should the tab open on this view?
- [ ] `[INFERRED]` The colors, and the words of the view's buttons and notes.
- [ ] `[INFERRED]` The wide panel with tabs. The design guide says a preview panel has none.
- [ ] `[UNKNOWN]` Should the picture fit itself again when the side panel opens?
- [ ] `[UNKNOWN]` Should a reader's own arrangement be kept?
