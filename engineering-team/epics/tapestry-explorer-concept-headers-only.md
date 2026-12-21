# Epic: Tapestry Explorer, the picture "Concept headers only"

**Created:** 2026-12-19
**Status:** Done (2026-12-21, at the book's close; its folders stay outside `done/`, audit § 5)
**Book:** `engineering-team/audits/tapestry-explorer-concept-headers-only/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md` §5.7, D63 to D77
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` (Pictures: "Count on a card" and "Concept headers only"; B14, B22, B24, B34, B35; "Names for the lines in a picture"; the screen inventory's "Beside the canvas · the picture 'Concept headers only'") with its words file `tapestry-explorer-design-words.md` (§5.21 X248 to X268, §4.5 RT14 to RT17, §4.8 L26 to L30), and `tapestry-explorer-style-guide.md`. Binding at review.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html`, fifteen states (PRD D68).
**Tasks:** Loom A11.35, "The picture 'Concept headers only'" (https://loom.brainstorm.world/t/A11.35), proposed from P-224.

## What this is

A second picture in a graph's tab "Picture", beside "Concepts with their supersets": one card for each concept header in the graph in view, joined by three kinds of line that the Explorer works out from the graph when the picture opens and never stores. SUBSUMES (solid) and HAS_INSTANCE (dotted) run down, and PROVIDES_VALUES_FOR (dashed) runs sideways. Hubs fold into a count on their card by rule, the cards stand in groups and families with a band at the foot, and "Fit all" keeps the lines.

## Stories

`stories/tapestry-explorer-concept-headers-only/`.

1. **The picture "Concept headers only"** (Loom A11.35).

## ADRs

`decisions/tapestry-explorer-concept-headers-only/`, created at Architecture.

## Key facts / guardrails

- **The Explorer only reads (D3).** The picture writes nothing, publishes nothing and reads no relay. It reads no stored relationship of the three types (D63), so the 237 one-off edges stored on david.tapestry.ninja change nothing it draws.
- **Strings come verbatim from the words file, by id (D75).**
- **Every author's concept headers show, with no mark of the author (D2).** The instance's assistant key is resolved at runtime and never hardcoded (house rule).
- **Scale.** Staging holds about 3.9 million nodes. The reads start from the concept headers and never scan the whole graph, and the whole picture answers within 2 seconds there (D60, D63), measured before review.
