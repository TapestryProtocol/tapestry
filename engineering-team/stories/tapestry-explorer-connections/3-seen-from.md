# Story 3: "Seen from"

**Status:** Done
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-connections` (#3), `engineering-team/epics/tapestry-explorer-connections.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 2, queue story 9. The queue order is the pickup order.
**Depends on:** `tapestry-explorer-read` #5 (`check-node` and Validation nodes), `tapestry-explorer-read` #6 (`list-node-fields` and tier line), and `tapestry-explorer-connections` #1 (route, trail, and Copy link).
**PRD:** `product-team/prd/tapestry-explorer.md` §5.12 ("Seen from"), §6 (A reader's visit: the concept a word is seen from), and D29, D53, D57, D58
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: B10 (head of a word's page), B11 ("Seen from"), B13 rules d and f (the trail), B24 (the address), B34 (the states), B35 (keyboard rules), and Entry Title block. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id (`W2`, `X124`, `X125`, `X130`, `X131`, `TL1`–`TL7`). `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, kept in `product-team/guides/tapestry-explorer-wireframes/`: `R3-DecentralizedLists.dc.html`, `R3-DecentralizedListsWritten.dc.html`, `R3-Rover.dc.html`, `R3-NarrowRover.dc.html`.

## Background

A word can be an element of several concepts, each with its own section in the word's JSON, its own JSON Schema, and its own mark. Until this story, `WordPage` resolves which concept the word is seen from via `?from=` or the first concept in B11's order, with no UI control to inspect or change that perspective.

This story adds the `"Seen from"` switch (`W2`, `X124`) beside the title on multi-concept words, renders the single-concept line (`X125`) under the sentence on single-concept words, preserves the table/set concept when opening from a concept's table, preserves the reader's chosen concept in the trail and history, and handles stale `?from=` fallbacks and pending check states cleanly.

## User-facing description

As an instance's owner or one of its admins, I want a word opened from a concept to stay seen from that concept and a word in multiple concepts to carry a `"Seen from"` switch in its head, so I can inspect the word's section, schema, and validation mark from any concept that reaches it without losing my trail.

## Acceptance criteria

Strings are verbatim from `product-team/guides/tapestry-explorer-design-words.md`, with their ids.

- [x] **Single-concept line (`X125`).** A word joined by the graph to one concept shows `"Seen from the concept **{concept}**. The graph joins this word to no other concept."` (`X125`) under the sentence in place of the switch, with no menu button.
- [x] **Multi-concept switch (`W2`, `X124`) & menu.** A word joined to several concepts shows the plain-text label `"Seen from"` (`W2`), a colon, and a menu button beside the title whose accessible name is `"Seen from: {concept}"` (`X124`). Opening the menu lists only the concepts the graph joins the word to (D29), ordered most specific first (B11), with the active concept marked (`aria-current="true"`). `Escape` or an outside click closes the open menu.
- [x] **Concept table entry preserves concept.** A word opened from a concept's table opens seen from that concept, whatever more specific concept also reaches it.
- [x] **No-route entry picks first concept in B11 order.** A word opened with no route opens seen from the first concept in its switch's order (B11), with its trail running through that concept (B13 rule f).
- [x] **Switching concepts updates views and history without altering the trail.** Choosing another concept in the menu changes `?from=`, updates the fields card, tier line, mark, and `"seen from here"` (`X131`) tag in `"Validation nodes"`, pushes a history entry so browser Back returns to the previous concept, and leaves the kind line and trail unchanged (B13 rule d). Switching on the `"Relationships"` tab stays on `/relationships`.
- [x] **Trail memory & stale `?from=` fallback.** A step in the trail remembers the concept its word was seen from when returning from a later step. When an address names a `?from=` concept that the graph no longer joins to the word, the Explorer falls back to the concept from the route's preceding concept table if still joined, else the first concept in B11's order, and rewrites the address with `replace`.
- [x] **Designed states.** After switching concepts while `check-node` has not arrived, the tier line reads `"Working out which view to show…"` (`TL6`) and a pending mark never reads `"Could not be checked"` (`W3`). Both the switch and single-concept line render cleanly in Light and Dark appearance and wrap cleanly at narrow widths (`760 px`), using design tokens only. Non-word pages never render the switch or `X125`.

## Concepts touched

Reads `:TapestryNode`, class-thread memberships, and validation checks through existing `list-validation-nodes`, `check-node`, `list-node-concepts`, and `list-node-fields` operations. Zero graph writes, zero new backend endpoints, and no hardcoded assistant keys.

## Out of scope

- Interactive `"Seen from"` term hint tooltip (`T19` — later story after PRD D58).
- Tapestry context caption `"outside {tapestry}"` (`X68` — queue story 23).
- `"Seen from"` on specialized concept part pages (`set`, `property`, `JSON Schema` — queue story 12) or non-word pages (`outside` — queue story 16).
