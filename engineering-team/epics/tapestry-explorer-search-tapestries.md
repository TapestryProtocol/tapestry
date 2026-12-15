# Epic: Tapestry Explorer, Search, tapestries and pictures

**Created:** 2026-12-09
**Status:** Done (all 6 stories Done 2026-12-13; book closed `engineering-team/audits/tapestry-explorer-first-version/book.md`)
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md`
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`. Binding at review.
**Queue:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 4 (queue stories 19 to 24). The queue order is the pickup order.

## What this is

The fourth block adds the ways a reader finds a thing and narrows what they look at: search and its results page, the graph picker, the picture of a graph, a tapestry as the graph in view with its page, the links that lead out of a tapestry and back, and one concept's three pictures. After it, the owner can try success measure 4, "I can follow Physics".

## Stories

`stories/tapestry-explorer-search-tapestries/`, in the queue's order. Each is promoted from its queue brief with `/plan-feature` when it is picked up, and numbered within this epic from 1.

1. **Search and the results page** (queue story 19). Done 2026-12-13.
2. **The graph picker** (queue story 20). Done 2026-12-13.
3. **The picture of a graph** (queue story 21). Done 2026-12-13.
4. **A tapestry as the graph in view, and its page** (queue story 22). Done 2026-12-13.
5. **The edge of a tapestry** (queue story 23). Done 2026-12-13.
6. **One concept's three pictures** (queue story 24). Done 2026-12-13.

## ADRs

`decisions/tapestry-explorer-search-tapestries/`, created per story at Architecture.

## Key facts / guardrails

- **The first version only reads (D3).** No story changes the graph, publishes anything or reads a relay. The Explorer reads the graph in Neo4j, and the Tapestry LMDB beside it for a word's Tapestry JSON.
- **Strings come verbatim from the words file, by id.** The PRD binds on scope and the design guide on looks and behavior.
- **Every author's nodes show, with no mark of the author (D2).** Whose point of view applies is PRD open question 6. The instance's assistant key is resolved at runtime and never hardcoded (house rule).
- **Only an instance's owner and its admins open the Explorer (D1).** Sign-in is the product's existing one.
- **The design calls** are named in each story's notes. The owner reviewed them with the canvas on 2026-12-11 and kept every one but call 20, whose line RL2 changed (PRD D57).
