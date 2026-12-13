# Story 4: A tapestry as the graph in view, and its page

**Status:** In progress
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-search-tapestries` (#4), `engineering-team/epics/tapestry-explorer-search-tapestries.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 4, queue story 22, "A tapestry as the graph in view, and its page".
**Depends on:** `tapestry-explorer-search-tapestries` #2 (the graph picker) and `tapestry-explorer-search-tapestries` #3 (the picture of a graph), both Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.8, §6 (Tapestry; What the graph in view holds), §7.3, §8.1 (The graph picker, and a tapestry as the graph in view), §10 (measure 4).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`P4`, `B1`, `B4`, `B13`, `B14`, `B15`, `B24`, `B27`, `B29`, `B32`, `B34`, calls 16, 41, 42, 43, 44, 50, 92) and `product-team/guides/tapestry-explorer-design-words.md` (`K2`, `K25`, `CP9`, `L16`, `L17`, `L20`, `L22`, `W5`, `X53`, `X57`, `X58`, `X59`, `X70`, `X157`, `X172`–`X176`, `X187`, `X189`, `X190`).
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`, screens `R3-Physics`, `R3-PhysicsNodes`, `R3-PhysicsPicture`, `R3-PhysicsSearch`, `R3-BotTeamPicture`, `R3-TapestryMissing`, `R3-DarkPhysicsPicture`.

## Background

A reader who chooses a tapestry from the graph picker or presses `"Read this tapestry as the graph in view"` (`X157`) on a tapestry opened as a word reads that tapestry's page (`P4`). Its Concepts, Nodes, and Picture tabs and context-row search all draw strictly on what the tapestry holds: the nodes its own list names, what each member concept's own graphs list, and each member concept's class thread to any depth (with no tag node).

## User-facing description

As an instance owner or admin, I want choosing a tapestry in the graph picker to show that tapestry's page with its Concepts, Nodes (`In by`), Picture, and tapestry-scoped search so I can follow a single tapestry end-to-end without reading JSON.

## Acceptance criteria

- [ ] **Tapestry page (`P4`, `B32`).** Opens when a reader chooses a tapestry in the graph picker or presses `"Read this tapestry as the graph in view"` (`X157`) on the tapestry opened as a word. Shows `"Graph · a tapestry, a group of concepts woven together"` (`K2`), the tapestry's name as title, and its description clamped to six lines with `"Show all"`/`"Show less"` (`X70`), followed by `"Concepts"`, `"Nodes"`, and `"Picture"` (`X172`) with no Relationships tab. Each tab's address opens that tab again inside the tapestry (`B24`).
- [ ] **Tapestry membership & Concepts tab (`D6`, `D42`, `D43`).** Holds the nodes and relationships the tapestry's own list names, what each member concept's own graphs list (plus further graphs named in a concept's core nodes graph), and each member concept's class thread to any depth, with no tag node. The Concepts tab lists the concepts the tapestry's own list names, with the four `X87` filter choices at the tapestry's counts and `L20` total (`"{n} concepts"` / `"1 concept"`). A concept header held only as an element of another concept does not appear as a row of Concepts (it appears under that concept's Elements).
- [ ] **Nodes tab & `"In by"` (`CP9`, `L22`, `X173`–`X176`, `B29`).** Lists what the tapestry holds under the Nodes table columns plus `"In by"` (`X173`: `"the tapestry's list"`, `"a concept's graph"`, or `"a class thread"`) with hint `X174`. Caption reads `"What this tapestry holds, and what brings each node in."` (`CP9`). Label filter buttons list only the labels the tapestry holds, formatted as `"{label} · {meaning}"` (`L22`) with no count, and no row is a tag node. A node the tapestry lists that the graph does not hold stays as a row with no link reading `"Not in this graph · {slug}"` (`X175`), and the total reads `"{n} listed, {m} in this graph"` (`X176`).
- [ ] **Picture tab (`X187`, `X189`, `X190`, Call 50).** Draws the picture of a graph for the tapestry with every line shown, including joins where both concepts are in the tapestry and omitting any superset whose concept header sits outside the tapestry. Selecting a dashed join opens the preview with `X187` (`"The tapestry's own list names this relationship."` / `"The tapestry's own list does not name this relationship."`) for each item.
- [ ] **Tapestry-scoped search (`K25`, `W5`, `X53`, `X57`–`X59`).** Search inside a tapestry returns nothing outside it, and the results page reads `"Search · {graph}"` (`K25`) and `"{n} results in {graph}"` (`X53`) with `{graph}` as `"the tapestry {tapestry}"` (`W5`). Opening a result builds a rule (f) trail beginning with `{tapestry}`. A search with zero matches reads `X58` followed by `"Search the whole graph"` (`X59`), and choosing that link switches to whole-graph search.
- [ ] **Designed states (`B34`) in Light and Dark.** Reading shows `X85`/`X189`; errors show `X43`/`X45` + `"Try again"`; empty Concepts shows `L16` with `{graph}` = `"the tapestry {tapestry}"`; empty Picture shows `"Nothing to draw. This tapestry lists no concept."` (`X190`); empty Nodes shows `L17` with `"the tapestry {tapestry}"`.

## Concepts touched

Reads tapestries, member concepts (`concept-graph`, `core-nodes-graph`, `property-tree-graph`), property trees, class threads, nodes, labels, and full-text index entries in Neo4j via read-only operations; writes nothing (`D3`).

## Out of scope

- Following links to nodes outside the active tapestry, widening back to the whole graph with notice `X67`, and `"outside {tapestry}"` badges in `Seen from` (`X68`) and links (`X241`) — queue story 23.
- Creating/editing tapestries (`Phase 2`, `D3`) and reading relays for tapestries (`Phase 4`).
