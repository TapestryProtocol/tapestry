# PRD Seed: Tapestries that follow the graph

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/graph-only-concepts-in-tapestries/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** high for what shipped; low for sections 1 and 7, which are about a redesign nobody has scoped
**Date:** 2026-12-05

> This is a **reverse-engineered baseline** in the product-team PRD shape, built from what shipped. It is a strawman for the product team, not a ratified spec. Every section is tagged: `[FROM FRAME]` (grounded in the kickoff acceptance frame), `[INFERRED]` (read off the as-built system), or `[UNKNOWN — product input needed]`. This book was a narrow fix. The owner's wider question, whether to rebuild Tapestries around the graph, was set aside for it and is the main thing this seed hands over.

## 1. Product vision

`[FROM FRAME]` An owner keeps concepts in their own graph, and many of those concepts have never been published as events. A tapestry should be able to group any of them. Before this book it could group only the published ones.

`[INFERRED]` The Tapestries pages were built when a concept's event and its graph node were treated as two equal copies. The project has since decided that the graph is the owner's definitive copy and events are letters about it (BIBLE §30). This book moved two of the feature's reads to that footing: the concept picker and the per-member graph lookup. The directory of tapestries still reads the relay.

`[UNKNOWN — product input needed]` Whether Tapestries should be rebuilt graph-first as a whole, with better UX and more functionality. The owner raised this with the ask on 2026-12-03 and chose the fix first. Nothing here answers it.

## 2. Personas

`[FROM FRAME]` **The instance owner as curator.** They create concepts in their graph (through the UI, an agent or the command line), often without publishing them, and then want to group them into a tapestry. This is the only persona the book served, and the one person who validated it.

`[INFERRED]` **A reader on another instance.** They open a published tapestry whose members may include concepts their relay has never seen. The book did nothing for them; see section 6.

## 3. Scope (as-built)

- `[FROM FRAME]` The picker on Create New Tapestry and on "add a concept" offers every concept the instance's graph holds under its own Tapestry Assistant, published or not.
- `[FROM FRAME]` A tapestry with such a member shows it with its own graph, and the member can be taken out again.
- `[FROM FRAME]` Concepts that could be picked before still can, each once.
- `[INFERRED]` When the graph read fails the picker falls back to the relay's concepts, and the other way round, without telling the owner.
- `[INFERRED]` Members that had a header event but no concept-graph event now show their graph too.
- `[INFERRED]` On staging and the hosted Tapestries; not on production at close.

## 4. Domain model

`[INFERRED]` Nothing new was modelled. For reference, as the code reads it:

- **Concept header:** a `ConceptHeader` node with handle `39998:<Tapestry Assistant>:<slug>`. It may have no event. Its JSON carries the concept's names, slugs and description, and sits in the node's `json` tag or in the Tapestry LMDB.
- **Concept graph:** one of a concept's core nodes; its JSON's `graph` block is what a tapestry imports.
- **Tapestry:** an element of the `tapestry` concept, published as a letter whose JSON is `{ word, tapestry, graph }`. `graph.nodes` lists the members and `graph.imports` names each member's concept graph. This shape did not change.

## 5. Design rules (as-built)

- `[INFERRED]` The graph's copy of a concept wins over the relay's when both exist.
- `[INFERRED]` Only the instance's own concepts are offered. A concept in the graph under someone else's key is not.
- `[INFERRED]` Picking an unpublished concept gives no warning and publishes nothing but the tapestry.
- `[UNKNOWN — product input needed]` No rule was ever recorded for what the owner should be told when a read or a write to the graph fails. Today they are told nothing.

## 6. Carry-forward & open questions

Promoted from build audit §6:

- The directory (View Tapestries) still reads the relay; the picker and the tapestry page now read the graph. One feature, two footings (OPEN.md #136 stage 2).
- A published tapestry can name a concept nobody else can fetch. Readers elsewhere see a bare node, and the owner is not told the concept is unpublished.
- Silent failure: a failed graph read in the picker, and a failed graph write when authoring (OPEN.md #138).
- Concepts held under another key's handle cannot be members.
- A known bug: the picker can stay on "Loading concepts…" (OPEN.md row `2026-12-04-concept-picker-hangs-when-merge-throws`).
- Not yet on production.

## 7. What product must validate

- [ ] Rebuild Tapestries graph-first, or keep moving it read by read? The owner's original question.
- [ ] If a rebuild: what "better UX and more functionality" means. Nothing was specified.
- [ ] Should the owner be told when a picked concept is unpublished, or be offered to publish it with the tapestry?
- [ ] Should concepts under another key be pickable, and if so whose (a point-of-view question, CLAUDE.md invariants 1 and 2)?
- [ ] What should the owner see when the graph cannot be read or written?
