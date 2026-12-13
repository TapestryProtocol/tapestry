# Story 6: One concept's three pictures

**Status:** Draft
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-search-tapestries` (#6), `engineering-team/epics/tapestry-explorer-search-tapestries.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 4, queue story 24, "One concept's three pictures".
**Depends on:** `tapestry-explorer-read` #3 (one concept's page and its tables) and `tapestry-explorer-search-tapestries` #3 (the reusable picture pieces), both Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.9 (Pictures), §8.1 (One concept).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (B22, B24, B33, B34, B35, Pictures: Main picture of a concept, Tree, Picture card, Choice button, Node card, Line, Line label, Line target, Picture foot) and `product-team/guides/tapestry-explorer-design-words.md` (`X45`, `X120`, `X177`, `X179`–`X183`, `X188`, `X189`, `L4`, `L8`, `RT3`, `RT5`, `RT6`, `RT12`).
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`, screens `R3-DogPictureMain`, `R3-GrokBotPropertyTree`, `R3-CustomNipSetTree`.

## Background

A concept's page currently offers six table/overview tabs (`Overview`, `Elements`, `Sets`, `Properties`, `Core nodes`, `Relationships`). This story adds the seventh tab, `"Pictures"`, drawing a concept three ways — `"Main"`, `"Property tree"`, and `"Set tree"` — using the reusable `PictureCard`, `PictureCanvas`, and `PictureFoot` primitives and existing graph reads (`list-core-nodes`, `list-properties`, `list-sets`, `pov=everyone`).

## User-facing description

As a builder or instance owner, I want a concept's `"Pictures"` tab to draw its Main, Property tree, and Set tree views so that I can inspect its core nodes, properties, and sets at one glance.

## Acceptance criteria

- [ ] **Tab and choice links.** A concept's tab `"Pictures"` (`X177`, `B22`) opens on `"Main"`, under a row of three choice links `"Main"`, `"Property tree"`, and `"Set tree"` (`X179`), with the current choice marked `aria-current="page"`. Each choice has its own address (`/explorer/concept/{key}/pictures` and `?picture=property-tree` / `?picture=set-tree`, preserving `route`), so reopening an address opens that picture (`B24`). Concept pictures have no filter box. Headers with no superset continue to redirect to `Overview`.
- [ ] **"Main" picture.** Draws the concept header in the middle (`"concept header"`), the JSON Schema node to its left (`"JSON Schema · validation node"`, `X183`), and the superset below (`"superset"`), on an `816 × 240 px` host (or `72 px` high with no superset). Solid lines join JSON Schema → Header (`IS_THE_JSON_SCHEMA_FOR`, `RT6`) and Header → Superset (`IS_THE_CONCEPT_FOR`, `RT5`) with their labels. A concept with no JSON Schema node draws the header at the left with no first line (`B33`).
- [ ] **"Property tree" picture.** Draws the JSON Schema node (`"JSON Schema"`), the primary property, and every property under it joined by `IS_A_PROPERTY_OF`, indented `204 px` per level and `120 px` row pitch (`156 px` trunk x, `48 px` child branch), leaving out the concept's set of properties. A concept with only its primary property shows `"The concept **{concept}** has one property node, its primary property. No property sits under it."` (`X120`) with `"Open Properties"` instead of the tree.
- [ ] **"Set tree" picture.** Draws the superset (`"superset"`) and every set (`"set"`) under it joined by `IS_A_SUPERSET_OF`. A set inside several sets renders once under its first parent and receives a line from each parent set.
- [ ] **Cards, lines, selection, and keyboard order.** Every node is a card with its name and role caption (`X183`). Selecting a node or line toggles its selected state (`aria-pressed="true"`). In a tree, readers select relationships via each child's entering segment (`RT12` / `RT3`), while shared parent trunks stay `aria-hidden="true"`. Tab moves through node cards in name order, then through line targets, with zero motion (`B35`).
- [ ] **Picture foot.** Holds the two-line legend (`X182`), `X181`, zoom controls (`X180`, no `Fit all`/`Reading size` or relationship-type buttons), and `"{table} holds the same content as a table."` (`X188`) with `"Open {table}"` (`Core nodes`, `Properties`, or `Sets`).
- [ ] **Designed states.** Reading shows `"Drawing the picture of {name}…"` (`X189`) in `role="status"` over three still skeleton bars; failure shows `"The Explorer could not draw this picture. {table} holds the same content."` (`X45`) with `"Open {table}"` and `"Try again"`; empty Property tree shows `X120` with `"Open Properties"`; 401/403 forwards to `onReadStatus` (`B34`).

## Concepts touched

Reads existing firmware concepts (`json-schema`, `property`, `set`, `superset`, `concept-header`, `class-thread`) through `graph list-core-nodes`, `graph list-properties`, and `graph list-sets` (`pov=everyone`); writes nothing (`D3`).

## Out of scope

- Opening the right-hand preview panel on selection (queue story 25).
- A filter box on concept pictures (excluded by `B22`).
