# Epic: Tapestry Explorer, Every node, and Advanced

**Created:** 2026-12-09
**Status:** Done (all 5 stories Done 2026-12-13; book closed `engineering-team/audits/tapestry-explorer-first-version/book.md`)
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md`
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`. Binding at review.
**Queue:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 3 (queue stories 14 to 18). The queue order is the pickup order.

## What this is

The third block reaches every node the graph holds: the Nodes table by label, the pages of nodes that are not words, nodes outside every concept, and the two tabs of "Advanced", "Neo4j properties" and "Stored JSON".

## Stories

`stories/tapestry-explorer-nodes/`, in the queue's order. Each is promoted from its queue brief with `/plan-feature` when it is picked up, and numbered within this epic from 1.

1. **The Nodes table** (queue story 14). Done.
2. **A node that is not a word** (queue story 15). Done.
3. **Nodes outside every concept** (queue story 16). Done.
4. **Advanced: "Neo4j properties"** (queue story 17). Done.
5. **Advanced: "Stored JSON"** (queue story 18). Done 2026-12-13 ([`5-advanced-stored-json.md`](../stories/tapestry-explorer-nodes/5-advanced-stored-json.md), [ADR 0005](../decisions/tapestry-explorer-nodes/0005-advanced-stored-json.md), [test plan](../stories/tapestry-explorer-nodes/5-advanced-stored-json.test-plan.md)).

## ADRs

`decisions/tapestry-explorer-nodes/`, created per story at Architecture.

## Key facts / guardrails

- **The first version only reads (D3).** No story changes the graph, publishes anything or reads a relay. The Explorer reads the graph in Neo4j, and the Tapestry LMDB beside it for a word's Tapestry JSON.
- **Strings come verbatim from the words file, by id.** The PRD binds on scope and the design guide on looks and behavior.
- **Every author's nodes show, with no mark of the author (D2).** Whose point of view applies is PRD open question 6. The instance's assistant key is resolved at runtime and never hardcoded (house rule).
- **Only an instance's owner and its admins open the Explorer (D1).** Sign-in is the product's existing one.
- **The design calls** are named in each story's notes. The owner reviewed them with the canvas on 2026-12-11 and kept every one but call 20, whose line RL2 changed (PRD D57).
