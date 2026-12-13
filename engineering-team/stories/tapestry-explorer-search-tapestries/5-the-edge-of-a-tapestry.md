# Story 5: The edge of a tapestry

**Status:** In progress
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-search-tapestries` (#5), `engineering-team/epics/tapestry-explorer-search-tapestries.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 4, queue story 23, "The edge of a tapestry".
**Depends on:** `tapestry-explorer-search-tapestries` #4 (a tapestry as the graph in view, and its page), Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.8 (a link that leaves a tapestry), §5.12 (a concept outside the tapestry in "Seen from"), §8.1 (The graph picker, and a tapestry as the graph in view).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`B11`, `B12`, `B28`, `B34`, Notice line) and `product-team/guides/tapestry-explorer-design-words.md` (`X67`, `X68`, `X241`).
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`, screens `R3-PhysicsOutside`, `R3-WordLinkValues`, `R3-PhysicsIdea`.

## Background

Inside a tapestry, a reader may follow a link by key, open an address, paste a `tapestryKey`, or pick a concept in `"Seen from"` that leads to a node or concept the active tapestry does not hold. Rather than hiding those links or showing broken results, the Explorer keeps every link active, marks outside targets clearly, widens the graph in view to the whole graph with a clear notice line (`X67`), and offers a single `"Back to {tapestry}"` link back to where the reader left.

## User-facing description

As an instance owner or admin reading inside a tapestry, I want links and `"Seen from"` choices outside the tapestry to stay readable, tell me `"outside {tapestry}"` where applicable, widen to the whole graph with a `"Back to {tapestry}"` notice when followed, and return me to the page I left so I never lose my place.

## Acceptance criteria

- [ ] **Outside links by key (`X241`, `B12`, `B28`).** Inside a tapestry, a link to a node the tapestry does not hold remains a working link, and a link by key carries the caption `"outside {tapestry}"` (`X241`).
- [ ] **Widening to the whole graph & notice line (`X67`, `B28`).** Opening an outside node or concept via a link, direct address, or pasted `tapestryKey` changes the graph in view to the whole graph: the picker reads `"Whole graph"` (`X8`), search reads `"Search the whole graph"` (`X10`), the trail keeps the step, and the notice line `"{name} is not in {tapestry}. You are reading the whole graph now. Back to {tapestry}."` (`X67`) sits directly under the context row (visible immediately even while the node page under it still reads). `"Back to {tapestry}"` returns to the page the reader left inside the tapestry (or the tapestry's Concepts tab if opened directly).
- [ ] **`"Seen from"` outside concepts (`X68`, `B11`, `B28`).** Inside a tapestry, `SeenFromSwitch` lists every concept the graph joins the word to, placing concepts outside the tapestry last with `"outside {tapestry}"` (`X68`). Choosing an outside concept widens to the whole graph (`from={conceptKey}`) and shows `X67`.
- [ ] **404 & GraphPicker cleanup (`B34`).** Navigating to a missing node (`NoNode`) clears/hides `X67`; switching graphs explicitly via `GraphPicker` clears any prior departure notice. Tokens only and zero motion in Light and Dark (`T8`).

## Concepts touched

Front-end Explorer navigation, URL state (`?graph=`), notice banner, `SeenFromSwitch`, and `WordFields` built on `describe-tapestry`'s held node and concept sets; reads no additional backend operations and writes nothing (`D3`).

## Out of scope

- Multi-step cross-tapestry history stacks across multiple consecutive tapestries; one active departure context (`leftTapestry`) restores the page left inside the tapestry.
