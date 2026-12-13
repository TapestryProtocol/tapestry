# Story 3: Nodes outside every concept

**Status:** Done
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-nodes` (#3), `engineering-team/epics/tapestry-explorer-nodes.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 3, queue story 16. The queue order is the pickup order.
**Depends on:** `tapestry-explorer-read` #2 (Concepts table), `tapestry-explorer-nodes` #1 (Nodes table), and `tapestry-explorer-nodes` #2 (non-word node pages), all Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.10, §5.16 (a node outside every concept), §6 (Node, Word), and D2, D3, D36, D41, D53, D57
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P6 and B30 (A concept header with no superset), P10 and B20 (A node outside every concept), B5 (Concepts table), B26 (Word's Relationships tab), B27 (Nodes table), B13 rule f (the trail), B24 (the address), and B34 (the states). Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id (`K4`, `K27`, `NW8`, `X83`, `X84`, `X85`, `X93`, `X94`, `X100`, `X101`, `X126`, `X127`, `X169`, `X178`, `X242`, `W6`). `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, kept in `product-team/guides/tapestry-explorer-wireframes/`: `R3-HeaderNoSuperset.dc.html`.

## Background

Two distinct gaps remain around nodes not attached to a superset-backed concept:

1. **A concept header with no superset (`hasSuperset === false`):** Listed as a row in the Concepts table with counts `0, 0, 0` and `"No superset in this graph"` (`X92`), its name currently stays plain text in `ConceptsTable`, and navigating directly to `/explorer/concept/{key}` renders `<NotFound title={title} lines={[WORDS.X100]} />` instead of the dedicated P6/B30 page (`K4`, `X100`, `X101`, `"Overview"` / `"Relationships"` tabs, `Names` and `Description`, `0 sets` / `0 properties` / `0 elements`, and quiet link `X242` `"Open the concept header as a node"`).
2. **A node outside every concept (`kind === 'outside'`):** A concept header with no superset, an orphan superset, or an item that no concept reaches is not a word (D53). In the Nodes table its kind reads `"outside every concept"` (`X169`), and opening `/explorer/node/{key}` currently renders `<NotFound>` instead of the fifth P10/B20 non-word page (`K27`, own name as title, `NW8`, `"Overview"` with `Names`/`Name` and `Description`, `"Relationships"` via `list-node-relationships`, and `"Advanced"` plain-text label).

## User-facing description

As an instance's owner or one of its admins, I want a concept header with no superset to open its own concept page from the Concepts table, and every header, set, or item outside every concept to open its own non-word page (from `X242`, the Nodes table, or its address), so I can inspect their names, descriptions, and relationships cleanly without confusing them with checked words.

## Acceptance criteria

Strings are verbatim from `product-team/guides/tapestry-explorer-design-words.md`, with their ids.

- [x] **Concepts table links to a no-superset header page.** In the Concepts table of the whole graph, the name of a concept header with no superset in this graph links to `/explorer/concept/{key}` (`D41`). It opens with the kind line `"Concept · a concept header with no superset in this graph"` (`K4`), the header's name as title (`X84` when nameless), `"This concept header has no superset in this graph, so it has no sets, properties or elements here."` (`X100`), and `"This graph holds 1 of its 8 core nodes."` (`X101`). The page keeps its own address on reload (`B24`).
- [x] **No-superset header tabs and Overview.** The page has the tabs `"Overview"` and `"Relationships"` (`X178`). `"Overview"` shows `"Names"` (`X93`) and `"Description"` (with `"Not set"`, `X83`, when empty), the three counts as `0 sets`, `0 properties`, and `0 elements` in plain text (no links), and the quiet link `"Open the concept header as a node"` (`X242`). Any concept-only sub-tab path (`/elements`, `/sets`, `/properties`, `/core`) redirects cleanly to `"Overview"`.
- [x] **Same-named rows stay distinct and hide authorship.** Two rows of the Concepts table sharing a name open two distinct pages (the concept with a superset opens its full overview; the header with no superset opens the P6/B30 page). Nothing in the row or on the page shows who wrote the header (`D2`, `D36`).
- [x] **Node outside every concept page.** `"Open the concept header as a node"` opens the header as a node outside every concept (`B20`, `D53`) at `/explorer/node/{key}`. The page shows the kind line `"Node · a node outside every concept, which is not a word"` (`K27`), the node's own name as title (without a `"no name of its own"` caption unless it has no name), and `"This node is not a word. No concept reaches it, so nothing says what its data should be, and nothing checks it."` (`NW8`) under the title. `"Overview"` shows `"Names"` (`X93`) for headers or `"Name"` (`X127`) for non-headers, and `"Description"`, with `"Not set"` (`X83`) for a missing value. The tabs are `"Overview"` and `"Relationships"`, with quiet plain text `"Advanced"` last (`X126`). `"Relationships"` lists the relationships that start or end at the node and leaves its tag nodes and author to `"Advanced"`, as a word's tab does (`B26`). The page has no mark, no tier line, and no `"Seen from"` switch.
- [x] **Nodes table and direct open for all outside nodes.** Every header, set, or item that no concept reaches opens the same page. Its row in the Nodes table reads `"outside every concept"` (`X169`), links with no `route` param (`route: false`), and gives the trail `Whole graph › Nodes › {name}` (`B13` rule f).
- [x] **Designed states.** Loading (`"Reading {name}…"` `X85`), failure (`"The Explorer could not read {name}."` `X43` with `"Try again"` `X33`), empty relationships (`X141`), and 401/403 status forwarding behave per `B34` in Light and Dark appearance.

## Concepts touched

Reads `:TapestryNode`, `:ConceptHeader` / `:ListHeader`, `:NostrEventTag` (`description`, `names`), and node relationships (`list-node-relationships`). No graph writes, no new firmware handles, and no hardcoded assistant pubkey.

## Out of scope

- Interactive `"Advanced"` tab / Neo4j properties (queue story 17).
- Graph picture rendering of standalone headers (queue story 21).
- Graph preview panel for no-superset headers (queue story 25).
- Search inclusion/exclusion rules (queue story 19).
- Editing, deleting, or publishing any node or relationship (D3).
