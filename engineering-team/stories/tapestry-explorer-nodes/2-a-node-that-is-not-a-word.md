# Story 2: A node that is not a word

**Status:** Done
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-nodes` (#2), `engineering-team/epics/tapestry-explorer-nodes.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 3, queue story 15. The queue order is the pickup order.
**Depends on:** `tapestry-explorer-nodes` #1 (Done and on staging), because a row of the Nodes table is the way in to these pages. `tapestry-explorer-read` #5 (`WordPage` shell), `tapestry-explorer-connections` #1 (the trail, B13 rule f), `tapestry-explorer-connections` #5 (`WordTabs` and Relationships tab patterns), and `tapestry-explorer-connections` #4 (links by key in a node).
**PRD:** `product-team/prd/tapestry-explorer.md` §5.16 (A node that is not a word), §6 (Person, Tag node, Change entry), and D2, D3, D4, D24, D32, D39, D57
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P10 and B20 (Nodes that are not words), B27 (the worked-out names), B13 rule f (the trail), B24 (the address), B34 (the states), and the pieces Card, Choice button, Table card, Skeleton with its caption, Failure panel, and Not found. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id (`K21`–`K24`, `NW1`–`NW7`, `X70`, `X83`, `X84`, `X85`, `X126`, `X162`–`X167`, `X41`, `X43`, `X49`, `X50`, `X145`). `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, kept in `product-team/guides/tapestry-explorer-wireframes/`: `R3-TagNode.dc.html`, `R3-ChangeEntry.dc.html`, `R3-PersonNode.dc.html`, `R3-Placeholder.dc.html`.

## Background

The Nodes table lists every node the graph holds, including tag nodes, change entries, person nodes, and placeholders. Until this story, only words open on `/explorer/node/{key}`, while rows of these four non-word kinds remain plain text in the Nodes table (and navigating directly to a change entry key shows "No node in this graph has this tapestryKey" because word-only reads exclude `:GraphChange`).

This story opens a page at `/explorer/node/{key}` for each of the four non-word kinds — a **tag node**, a **change entry**, a **person node**, and a **placeholder** — saying in plain words what the node is, what it holds, and (for the three kinds that carry graph edges) its relationships. It also turns their names in the Nodes table into links to their pages, leaving nodes outside every concept as plain text for queue story 16.

## User-facing description

As an instance's owner or one of its admins, I want a tag node, a change entry, a person node, and a placeholder each to open its own page from the Nodes table or by address, so I can inspect what each non-word node holds in plain words and follow its links to the words and headers it touches.

## Acceptance criteria

Strings are verbatim from `product-team/guides/tapestry-explorer-design-words.md`, with their ids.

- [x] **A tag node's page.** Opens with the kind line `"Node · a tag node, which is not a word"` (`K21`), the worked-out title `"json tag node of {name}"` or `"{type} tag node of {name}"` with caption `"no name of its own"` (`X84`), and the sentence `"This node is not a word. It is one tag of {name}: a type and a value. Nothing checks it."` (`NW1`). A json tag node adds `"Its value is the JSON of {name}, kept as text."` (`NW2`). `"Overview"` holds `"Type"`, `"Value"`, and `"Belongs to"` (`X162`): `"Value"` shows the first 300 characters and `"Show all"` / `"Show less"` (`X70`) when longer, and `"Belongs to"` links to the node the tag belongs to. `"Relationships"` lists the incoming `HAS_TAG` relationship from that node.
- [x] **A change entry's page.** Opens with `"Node · a change entry, which is not a word"` (`K22`), the worked-out title `"{operation} · {date}"` with caption `X84`, and `"This node is not a word. It records one change made through a graph operation. Nothing checks it."` (`NW3`). `"Overview"` holds `"When"`, `"Who"`, `"Operation"`, `"Nodes it touched"`, and `"What changed"` (`X163`): `"Who"` reads `"the instance's owner"`, `"an admin"`, or `"a caller on this machine"` (`X164`); `"Nodes it touched"` lists links by key to existing nodes and shows a node the graph no longer holds as its cut key (`{8 chars}…`) in plain text with `"no longer in this graph"` (`X165`); `"What changed"` renders as a table.
- [x] **A person node's page.** Opens with `"Node · a person node, which is not a word"` (`K23`), the worked-out title `"person {8 characters}…"` with caption `X84`, and `"This node is not a word. It stands for one public key. Nothing checks it."` (`NW4`). `"Overview"` holds `"Public key"` (`X166`) cut to 8 characters (`{8 chars}…`) and the line `"The Explorer does not show people's names yet."` (`NW7`). The page shows no person's name. `"Relationships"` lists the node's `FOLLOWS` relationships.
- [x] **A placeholder's page.** Opens with `"Node · a placeholder, which is not a word"` (`K24`), the worked-out title `"placeholder for {name}"` with caption `X84`, and `"This node is not a word. It stands for a node this graph does not hold. Nothing checks it."` (`NW5`). `"Overview"` holds `"Stands for"` (its address with the pubkey cut to 8 characters) and `"Why it is here"` (`X167`), with `"This instance's concept header {name} points at a concept header that this graph does not hold."` (`NW6`, where `{name}` links to that concept header). `"Relationships"` lists incoming `REFERENCES` relationships that point at it.
- [x] **Shared shell, tabs, trail, and entry links.** None of the four pages shows a mark, a tier line, or the `"Seen from"` switch. A tag node, a person node, and a placeholder show tabs `"Overview"` and `"Relationships"` and the quiet plain-text `"Advanced"` last (`X126`). A change entry has no `"Relationships"` tab and no tab row, with plain-text `"Advanced"` standing alone between the block sentence and `"Overview"`. Each page opens from its row in the Nodes table with no route (`Whole graph › Nodes › {worked-out name}`, B13 rule f), preserves its address on reload (`B24`), and turns non-word rows (`tag-node`, `change-entry`, `person-node`, `placeholder`) in the Nodes table into links to `/explorer/node/{key}` (leaving `outside` rows plain text).
- [x] **Designed states.** While loading, the node page shows `"Reading {name}…"` (`X85`). In `"Nodes it touched"` on a change entry, a target whose name has not arrived reads `"{8 characters}… reading the name…"` (`X145`); if lookup fails, unresolved keys stay links reading `"name not read"` (`X41`) and the failure strip (`X43` with `"Try again"`, `X33`) appears over the card. Initial page failures, relationship read failures, empty relationship states, and loading skeletons follow B34 in Light and Dark appearance.

## Concepts touched

Reads `:TapestryNode`, `:NostrEventTag`, `:GraphChange`, `:NostrUser`, `PLACEHOLDER` nodes, `:HAS_TAG`, `:FOLLOWS`, `:REFERENCES`, and class-thread reachability (`conceptsOf`). No graph writes, no new firmware handles, and no hardcoded assistant pubkey.

## Out of scope

- Nodes outside every concept (`outside` kind page and linking `outside` rows in Tables — queue story 16).
- Interactive `"Advanced"` tab / Neo4j properties (queue story 17).
- Change log list / sort by date (D24).
- Imported reaction or trust score-card node pages.
- Editing, deleting, or publishing any node or relationship (D3).
