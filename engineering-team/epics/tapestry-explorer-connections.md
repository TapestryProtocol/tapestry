# Epic: Tapestry Explorer, Follow how it connects

**Created:** 2026-12-09
**Status:** Open
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md`
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`. Binding at review.
**Queue:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 2 (queue stories 7 to 13). The queue order is the pickup order.

## What this is

The second block lets a reader follow how the graph connects: addresses that carry the route, the trail and "Copy link", opening a node from its tapestryKey (the link an agent hands a person), "Seen from", links by key in a word, a word's Relationships tab, the pages of a concept's parts, and a relationship's page.

## Stories

`stories/tapestry-explorer-connections/`, in the queue's order. Each is promoted from its queue brief with `/plan-feature` when it is picked up, and numbered within this epic from 1.

1. **Addresses that carry the route, the trail, and "Copy link"** (queue story 7). Promoted 2026-12-12, Loom A11.7. At planning the owner kept every address the Explorer wrote before this story: each opens as an address with no route.
2. **Opening a node from its tapestryKey, and Not found** (queue story 8). Promoted 2026-12-12, Loom A11.8. At planning the owner named the tapestry skill as where agents read a node's link (PRD D62), left "Search the whole graph" off the not-found page until story 19, and had a mangled node address open the one tapestryKey it holds.
3. **"Seen from"** (queue story 9). Promoted 2026-12-13.
4. **Links by key in a word** (queue story 10). Promoted 2026-12-13.
5. **A word's Relationships tab** (queue story 11). Promoted 2026-12-12.
6. **A set, a property, a JSON Schema node and a graph node** (queue story 12). Promoted 2026-12-13.
7. **A relationship's page** (queue story 13). Promoted 2026-12-12.

## ADRs

`decisions/tapestry-explorer-connections/`, created per story at Architecture.

## Key facts / guardrails

- **The first version only reads (D3).** No story changes the graph, publishes anything or reads a relay. The Explorer reads the graph in Neo4j, and the Tapestry LMDB beside it for a word's Tapestry JSON.
- **Strings come verbatim from the words file, by id.** The PRD binds on scope and the design guide on looks and behavior.
- **Every author's nodes show, with no mark of the author (D2).** Whose point of view applies is PRD open question 6. The instance's assistant key is resolved at runtime and never hardcoded (house rule).
- **Only an instance's owner and its admins open the Explorer (D1).** Sign-in is the product's existing one.
- **The design calls** are named in each story's notes. The owner reviewed them with the canvas on 2026-12-11 and kept every one but call 20, whose line RL2 changed (PRD D57).
