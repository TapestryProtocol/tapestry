# Story 2: The graph picker

**Status:** In progress
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-search-tapestries` (#2), `engineering-team/epics/tapestry-explorer-search-tapestries.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 4, queue story 20, "The graph picker".
**Depends on:** `tapestry-explorer-read` #2 (the Concepts table in full), `tapestry-explorer-nodes` #1 (the Nodes table), and `tapestry-explorer-search-tapestries` #1 (Search and the results page), all Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.2, §6 (Graph; A reader's visit), §8.1 (The graph picker, and a tapestry as the graph in view).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`B1`, `B3`, `B13` rule f, `B24`, `B34`, Graph picker) and `product-team/guides/tapestry-explorer-design-words.md` (`L12`, `L14`, `W5`, `X8`–`X11`, `X13`, `X33`, `X44`, `X60`–`X66`, `X195`).
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`, screens `R3-GraphPicker`, `R3-PickerOpen`, `R3-PickerBrain`, `R3-PickerOther`, `R3-DarkPickerOpen`.

## Background

A reader opens the graph picker from the context row, sees every kind of graph the instance holds with its count, and chooses the whole graph or one named tapestry as the graph in view. Choosing a graph updates the picker button, adds or removes the `"Whole graph"` shortcut link, updates the search box label and navigation addresses, and starts a fresh trail while keeping `"Copy link"` and browser Back/Forward working cleanly via `?graph={tapestryKey}`.

## User-facing description

As an instance owner or admin, I want to open the graph picker from the Explorer context row, inspect the counts for each kind of graph, and switch between the whole graph and any tapestry so that the address, trail, and search context reflect the chosen graph.

## Acceptance criteria

- [ ] **Context row and two-pane picker (`B1`, `B3`).** The context row holds, left to right (after `"Show list"`/`"Hide list"` when present), the picker button `"Whole graph"` (`X8`), the trail with `"Copy link"` (`X13`) beside it, and the search box (`B1`). Pressing the picker button opens the graph picker (`B3`), a floating dialog (`560 px` wide, `--space-2` under the button, `z-index: 30`, `aria-label` `"Choose a graph"` `L14`) with two panes separated by a `1 px` hairline border. The left pane (`"Kinds of graph"` `L12`) lists `"Whole graph"`, `"Tapestry"`, `"Brain"`, `"One concept's own graph"`, and `"Other"` (`X60`), with `"Whole graph"` first, a count beside each of the other four, and `"In view"` (`X66`) beside the graph in view.
- [ ] **Right pane by kind (`D8`, calls 6 and 17).** Pointing at or focusing a kind highlights it with the selection tint and shows its name in the right pane as a plain heading (`body-small`, weight `600`, no hint). Under `"Tapestry"`, the right pane lists tapestry names only in name order (no description), each a `44 px` link with `"In view"` (`X66`) beside the active tapestry.
- [ ] **Non-choosable and empty kinds (`D5`, `D8`).** `"Brain"` reads its count and `"No brains yet."` (`X61`) when empty (or `X62` if populated). `"One concept's own graph"` and `"Other"` each show their count with `"You cannot choose these yet."` (`X62`) and `"A concept's page shows its own graphs under Core nodes and Pictures."` (`X63`), listing no names and offering nothing to choose (`D8`).
- [ ] **Choosing a tapestry.** Choosing a tapestry opens `/explorer/concepts?graph={tapestryKey}` and starts a new trail beginning with the tapestry's name (`B13` rule f). The picker button then reads `"Tapestry: {tapestry}"` (`X9`) with the link `"Whole graph"` (`X8`) beside it, and the search box label reads `"Search the tapestry {tapestry}"` (`X11`). `Esc` closes the picker and changes nothing.
- [ ] **Choosing `"Whole graph"`.** Choosing `"Whole graph"` in the picker, or pressing the `"Whole graph"` link beside the picker button, opens `/explorer/concepts`, starts a new trail beginning with `"Whole graph"`, and returns the picker button to `"Whole graph"` (`X8`) and the search box label to `"Search the whole graph"` (`X10`).
- [ ] **Bookmarkable address and history (`D9`, `B24`).** The address carries `?graph={tapestryKey}` across links and tab switches inside a tapestry. `"Copy link"` (`X13`) on a page inside a tapestry copies a URL that opens the same page inside the same tapestry, and browser Back/Forward across graph switches restores the prior address and graph in view.
- [ ] **Designed states (`B34`) in Light and Dark.** While reading the list of graphs, a `24 × 12 px` skeleton bar stands in place of each counted kind's count and `"Reading the list of graphs…"` (`X195` + `FILLS.listOfGraphs`) stands over three skeleton bars in the right pane. A failed read shows `"The Explorer could not read the list of graphs. The graph in view stays as it was."` (`X44`) with `"Try again"` (`X33`) in the right pane while keeping the left pane and graph in view intact. When a kind has count `0`, the right pane reads `"No brains yet."` (`X61`), `"This graph holds no tapestry yet."` (`X65`), or `"No other graphs in this instance."` (`X64`). `401`/`403` routes to the role gate.

## Concepts touched

Reads existing firmware concepts (`tapestry`, `brain`, `concept-graph`, `property-tree-graph`, `core-nodes-graph`, `graph`) and core-node wiring relationships (`IS_THE_CONCEPT_GRAPH_FOR`, `IS_THE_PROPERTY_TREE_GRAPH_FOR`, `IS_THE_CORE_GRAPH_FOR`) in Neo4j via a read-only catalog operation; writes nothing (`D3`).

## Out of scope

- Filtering the Concepts table, Nodes table, Picture tab, and Search results by the chosen tapestry's membership and rendering a tapestry's dedicated landing page (queue story 22).
- Handling links/addresses to nodes outside the active tapestry and the notice banner back to the tapestry (queue story 23).
- Explaining the graph kinds in the deferred terms panel (queue story 26).
