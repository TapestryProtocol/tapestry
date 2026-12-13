# Story 1: The list panel and the preview panel

**Status:** Draft
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-finish` (#1), `engineering-team/epics/tapestry-explorer-finish.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 5, queue story 25, "The list panel and the preview panel".
**Depends on:** `tapestry-explorer-read` #3, #4, #6, `tapestry-explorer-nodes` #1, `tapestry-explorer-search-tapestries` #3, and `tapestry-explorer-search-tapestries` #6 (all Done and on staging).
**PRD:** `product-team/prd/tapestry-explorer.md` §5.18 (The list panel and the preview panel), §5.21 (Shared parts).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`B13`, `B14`, `B23`, `B24`, `B25`, `B34`, `B35`, List panel, Preview panel, Table card) and `product-team/guides/tapestry-explorer-design-words.md` (`X16`, `X20`, `X69`, `X187`, `X191`–`X195`, `AN1`, `AN4`–`AN6`, `L13`).
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`, screens `R3-ContextList`, `R3-Preview`, `R3-DecentralizedLists`, `R3-DecentralizedListsWritten`, `R3-ConceptsPreview`, `R3-GraphPicture`, `R3-BotTeamPicture`, `R3-DogPictureMain`, `R3-GrokBotPropertyTree`, `R3-States`.

## Background

Every Explorer table currently navigates to a target page without keeping a persistent quick-switcher list alongside the opened page, and table rows and picture selections do not yet open a side summary without leaving the current screen. This story adds the two shared reusable frame panels (`ListPanel` at the left and `PreviewPanel` at the right) mounted once in the Explorer frame, along with `"Preview"` (`X69`) row controls on every Explorer table and selection-driven previews in graph and concept pictures.

## User-facing description

As a builder or instance owner, I want to move along table rows in a left list panel and inspect summaries of table rows or picture selections in a right preview panel without leaving my current page.

## Acceptance criteria

- [ ] **List panel on opening a table row.** Opening a name from a table opens the `ListPanel` at the left (`256 px` wide when docked), titled `"{concept} · {table} · {choice}"` (`X191`, showing `{choice}` only when a non-all filter choice is active, such as `"dog · Elements · Fails"`), with region label `"List of the {table} of {concept}"` (`L13`) and `"Close"` (`X194` / `AN6`). It provides its own filter box (`--surface-muted` ground), shows rows as links (`44 px` height, name up to 2 lines, or 3 lines for relationships: from / `mono` type / to) 25 at a time with `"Previous 25"` · `"Next 25"` (`X192`), marks the current page row as plain text with `"You are here"` (`X20`) on the selection tint, and omits descriptions, marks, and counts.
- [ ] **Trail & view continuity in List panel.** Choosing another row in `ListPanel` navigates to that row's page, replaces the last step of the trail (`B13` rule c), keeps the source table's filter, sort, and page, preserves the reader's tab where supported (`overview` or `relationships`), and keeps `from={concept}` when opened from a concept's Elements or Relationships table (`B11`).
- [ ] **Context-row toggle & responsive panels.** `"Show list"` · `"Hide list"` (`X16`) appears first in `.explorer-context-row` whenever `page.route` holds a table step, and is absent on table pages, in `"Advanced"` (`X126`), on results pages, and on pages with no route. `"Hide list"` or `"Close"` closes the list panel; `"Show list"` opens it. An address opened fresh starts with both panels closed, while a shared link holding a table step still shows the toggle. With both panels open, wide tables scroll sideways inside `.explorer-scroll`. Whenever remaining work-column width drops below `640 px` (including `760–1280 px` windows), open panels float (`--shadow-lg`, `z-index: 10`, with a `1 px --text-muted` outline in Dark).
- [ ] **Preview panel from `"Preview"` or pictures.** Pressing `"Preview"` (`X69`, `AN1`) at the end of a table row or selecting a node or line in a picture highlights the row/element and opens `PreviewPanel` (`320 px` wide at right) showing kind word, name, `"Close"` (`X194` / `AN5`), kind-specific summary, and filled `"Open"` (`X194` / `AN4`). Pressing `"Open"` navigates to the item's page; any navigation closes `PreviewPanel`. It holds no table, picture, JSON viewer, or tabs.
- [ ] **Preview summaries by row kind (`B14`).** Summarizes each kind accurately: concept (`X93` Names, 6-line description, 3 counts, `"Sits under"`, or `X92` + `X100` when no superset), word (kind line, description, live `check-node` mark for the source concept with `"Checking…"` `X104` while pending and first reason once resolved, `"Directly in these sets"` `X102`), set (`X147` Sits inside, element & set counts), property (`X150` JSON type, Required, Takes its values from), relationship (`X159` From, type, To, plain sentence), tag node (`X162` Type, first 300 chars of value, Belongs to), change entry (`X163` When, Operation, touched nodes count), person node (public key cut to 8 chars), and placeholder (`X167` Stands for).
- [ ] **Preview summaries for picture selections (`B14`).** Selecting a concept pair in a graph picture shows the concept summary. Selecting a dashed join line shows each underlying relationship row with its plain sentence, a link to its relationship page, optional `X187` line inside a tapestry, `"Close"`, and **no `"Open"`**. Selecting `X184` (`"Takes values from itself"`) lists each property row with its plain sentence. Selecting a node or line in `ConceptPictures` opens its corresponding preview.
- [ ] **Designed states (`B34`).** Both panels load independently using existing GET catalog endpoints (`pov=everyone`, forwarding 401/403 to `onReadStatus`): reading shows `X195` (`"Reading the rows of {table}…"` over 5 bars in `ListPanel`; `"Reading {name}…"` over 3 bars in `PreviewPanel`) while keeping `"Close"`; failure shows `X43` with `"Try again"` (`X33`) while keeping `"Close"`; empty list filter shows `X193` with `"Clear the filter"` (`B34`).

## Concepts touched

Reads existing graph catalog endpoints (`list-concepts`, `list-nodes`, `list-elements`, `list-sets`, `list-properties`, `list-core-nodes`, `list-concept-relationships`, `list-node-relationships`, `list-node-fields`, `list-validation-nodes`, `check-node`, `list-node-concepts`, `describe-relationship`, `describe-non-word`, `describe-part`, `pov=everyone`); writes nothing (`D3`).

## Out of scope

- Terms panel and term hints (deferred per PRD D58).
- Search panel and search results page (queue story 19).
- Tapestry graph view selection (inherits `GraphPicture` preview wiring automatically when rendered).
