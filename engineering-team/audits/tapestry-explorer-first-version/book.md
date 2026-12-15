# Book of Work: Tapestry Explorer, first version ("Read the graph")

**Slug:** tapestry-explorer-first-version
**Status:** Closed
**Opened:** 2026-12-09
**Closed:** 2026-12-13

## Intent anchor

**PRD-backed:** `product-team/prd/tapestry-explorer.md` §8.1 (In Scope, must ship), specified part by part in §5.1 to §5.21, and decomposed as the 28 stories in 5 blocks of "Stories Queue: Tapestry Explorer" in `product-team/stories-queue.md` (approved by the owner on 2026-12-09). Completion is *computed*: every story of the five epics below is `Done` and each epic is closed. Queue story 26, the terms panel and the hints, is deferred to a later phase (PRD D58, 2026-12-11), so the book completes without it.

The feature: a new page, the Explorer, on which an instance's owner and its admins browse the whole graph in the instance's Neo4j database, in the terms of the concept graph: concepts, words, sets, properties, validation nodes, tapestries. The first version only reads (D3). It changes nothing in the graph, publishes nothing and reads no relay. §8.2 is empty, and everything beyond §8.1 waits for a later phase or has none yet (§8.3, §9).

Three documents bind at engineering review, each on its own ground: the PRD on what is in the first version, `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior, and its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` holds the voice. The drawings are round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2; the PRD's header links it.

**What the book waits on, from the queue's header:**
- The owner's review of the canvas (PRD open question 56): done 2026-12-11 (D57). The owner kept every design call but call 20, whose line RL2 changed for stories 4 and 6. Engineering keeps version 1796823049-08f2, whose screens stand unchanged in `product-team/guides/tapestry-explorer-wireframes/` (D12).
- PRD open question 1 is engineering's: the reads the first version needs and the product lacks. Each is decided at Architecture of the first story that needs it (stories 1, 2, 3, 14, 19, 20 and 22 of the queue).
- PRD open questions 10 to 14: the owner decides them with engineering. The stories follow the owner's answers as written.
- Three gaps the product team settles before the named story is promoted (queue stories 3, 6 and 19).

## Epics in this book

- `tapestry-explorer-read`: Block 1, queue stories 1 to 6: the frame, the Concepts table, one concept, one word's marks and tier, the failing words of a concept.
- `tapestry-explorer-connections`: Block 2, queue stories 7 to 13: addresses and the trail, opening a node by its tapestryKey, "Seen from", links by key, a word's relationships, a concept's parts, a relationship's page.
- `tapestry-explorer-nodes`: Block 3, queue stories 14 to 18: the Nodes table, nodes that are not words, nodes outside every concept, "Advanced".
- `tapestry-explorer-search-tapestries`: Block 4, queue stories 19 to 24: search, the graph picker, pictures, a tapestry as the graph in view and its edge.
- `tapestry-explorer-finish`: Block 5, queue stories 25, 27 and 28: the two panels, every part's three states, appearance and accessibility. Queue story 26, the terms panel and hints, waits for a later phase (PRD D58).

## Provenance

- **Mode:** PRD-backed
- **Confidence at close:** **high** — PRD-backed (`product-team/prd/tapestry-explorer.md` §8.1), with all 27 active queue stories across 5 epics shipped and Done on `staging` (plus the follow-up firmware reinstall / `RL2` story in `tapestry-explorer-read` #8), and queue story 26 (`The terms panel and hints`) formally deferred to a later phase per PRD D58.

## Close artifacts *(filled by book close)*

- Build audit: `engineering-team/audits/tapestry-explorer-first-version/audit.md` *(written 2026-12-13)*
- Product feedback: `engineering-team/audits/tapestry-explorer-first-version/prd-addendum.md` *(written 2026-12-13)*
