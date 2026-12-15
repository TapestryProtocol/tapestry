# Epic: Tapestry Explorer, Change the graph

**Created:** 2026-12-14
**Status:** Open
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md` §9, Phase 2
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md`, its section "Changing the graph: the pieces every change shares" once Loom task A12.1 merges, with its words file `tapestry-explorer-design-words.md`. Binding at review.
**Tasks:** Loom capability A12, "Tapestry Explorer: change the graph" (https://loom.brainstorm.world/c/A12), proposed from P-214. Each Loom task is one story here, numbered in the order it is planned.

## What this is

Phase 2 of the Explorer. The owner and admins of an instance make, edit, place, move and delete elements, sets, relationships, properties and concepts from the Explorer's own pages, through the graph operations under `/api/tapestry/`. Each operation already checks who may call it and holds an admin's write on a concept the owner marked protected, so the Explorer adds no rules of its own.

Three of the Loom tasks change graph operations and draw no screen: A12.2 (`delete-node` gains `dryRun`), A12.3 (`batch` takes remove-relationship steps) and A12.4 (a new concept's schema requires only name and slug). The screen stories, A12.5 to A12.14, wait on the design round A12.1 and on the operation change each needs. Their Loom order is the pickup order.

## Stories

`stories/tapestry-explorer-change/`, numbered within this epic from 1 in the order they are planned.

1. **`delete-node` says first what a delete would take: `dryRun`** (Loom A12.2).
2. **`batch` takes `remove-relationship` steps** (Loom A12.3).
3. **A new concept requires only an element's name and slug** (Loom A12.4).

## ADRs

`decisions/tapestry-explorer-change/`, one per story at Architecture.

## Key facts / guardrails

- **The operations decide who may change what.** Each is open to the instance's owner and its admins, and refuses an admin's write on a protected concept. The Explorer shows the refusal and adds no check of its own (Loom A12, from PRD open questions 38 and 39).
- **Editing a word's stored JSON in Advanced is not in this epic.** It waits on where a word's JSON lives (Loom A10.54).
- **Out of this epic, for later:** making a tapestry and changing its members, a link by key, a reason carried on a relationship, and bringing a concept under the concept word.
