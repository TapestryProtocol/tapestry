# Story 1: Search and the results page

**Status:** Draft
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-search-tapestries` (#1), `engineering-team/epics/tapestry-explorer-search-tapestries.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 4, queue story 19, "Search and the results page".
**Depends on:** `tapestry-explorer-read` #5 (one word's page at its tier) and `tapestry-explorer-connections` #2 (opening a node by its `tapestryKey` and the not-found page, bringing the trail of `tapestry-explorer-connections` #1), both Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.3, §6 (Search result), §8.1 (Search; Opening a node from its `tapestryKey`).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`P12`, `P14`, `B13`, `B15`, `B24`, `B25`, `B34`, Search panel and result rows) and `product-team/guides/tapestry-explorer-design-words.md` (`B13`, `K3`, `K4`, `K5`, `K6`, `K25`, `L6`, `W5`, `X10`, `X33`, `X42`, `X51`, `X52`–`X58`, `X71`, `X213`).
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`, screens `R3-SearchOpen`, `R3-SearchResults`, `R3-SearchKey`, `R3-SearchNothing`, `R3-NotFound`.

## Background

A reader types a term they remember — or pastes a `tapestryKey` — into the search box in the Explorer's context row and finds every concept and word whose name, description, or field values start with that term, along with where the term was found and a passage highlighting it, either in a floating search panel or on the dedicated results page (`/explorer/search`).

## User-facing description

As an instance owner or admin, I want to search concepts and words by whole word, word prefix, or pasted `tapestryKey` from the Explorer context row, inspect matches in a panel or dedicated results page, and jump straight to any result without losing context.

## Acceptance criteria

- [ ] **Context-row search box and panel.** The context row holds a search box with the visible label `"Search the whole graph"` (`X10`) and no placeholder text (`B15`). With one character typed, the panel reads `"Type two or more characters."` (`X56`). With two or more characters, it lists up to eight results (`L6` accessible name `"Search results for “{words}”"`) and ends with the link `"Open the results page"` (`X213`). `ArrowDown` and `ArrowUp` move the marked result, `Enter` opens the marked result or (with none marked) the results page, and `Esc` closes the panel (`B15`).
- [ ] **Whole-word and prefix matching.** A term matches a whole word or the start of a word in a name, a description, or a field value (`D25`). Typing `"phys"` lists concepts and words that hold `"physics"` in any of those places, and `"geon"` matches `"Geon / 4-geon"` and `"geons"`. Letters in the middle of a word give no match (e.g., `"og"` does not match `"dog"`).
- [ ] **Scope, deduplication, and ranking.** Results are concepts and words only. A concept and its concept header make one result (the concept), and each node shows once. No result is a tag node, a change entry, a person node, a placeholder, or a node outside every concept (`D53`). A concept header with no superset in this graph is a row of the Concepts table, so it comes up as a concept (`K4`). Matches in a name come first, then matches in a description, then matches in a field.
- [ ] **Result rows and destination links.** Each result shows its name as a link (`44 px` high), its kind line (`K3`/`K4` for concepts, `K5`/`K6` for words), `"Found in: {places}"` (`X54`), and the passage (`<= 200` chars) with the found term in semibold and underlined. A term found in several places lists each, as in `"Found in: Description, definition, aliases"`. Opening a result opens its page with no route and a trail built from where it sits (`B13` rule f): a concept reads `Whole graph › Concepts › {concept}`, and an element reads `Whole graph › Concepts › {the concept B11 picks} › Elements › {word}` (or the appropriate table for its placement).
- [ ] **Results page (`P12`).** Shows the kind line `"Search · {graph}"` (`K25`), the title `"Results for “{words}”"` (`X52`), and the total `"{n} results in {graph}"` (`X53`), with `{graph}` as `"the whole graph"` (`W5`), then the result rows, 25 to a page, with `"Previous"` and `"Next"` (`X71`). It has no tabs, no list toggle, and no `"Preview"` (`X69`) on its rows. Its trail reads `Whole graph › Search “{words}”` (`B13`), and its address (`/explorer/search?q=...`) carries the typed words so opening that address again shows the same results (`B24`).
- [ ] **Pasted `tapestryKey` and Not-found focus handoff (`P14`, `D56`).** Pasting a `tapestryKey`, or `"tapestry:"` followed by a key, gives one first result, `"Open the node with this tapestryKey"` (`X55`), which opens that node's page with no route. A key that names nothing opens the not-found page (`P14`). On that page, `"Search the whole graph"` (`X51[1]`) puts the cursor in the context-row search box with nothing typed, and the page, its address, and its trail stay (`D56`).
- [ ] **Designed states (`B34`).** Each part this story adds shows its designed state while reading, when the read fails, and with nothing to show, in Light and in Dark. The search panel and the results page read `"Searching {graph}…"` (`X57`) over three skeleton rows (`240 × 16 px` over `160 × 12 px`) and keep earlier results visible until new ones arrive. A failed search reads `"The Explorer could not run the search. The graph did not answer."` (`X42`) with `"Try again"` (`X33`), keeping the typed words. A search that finds nothing reads `"Nothing in {graph} matches “{term}”. Search looks in names, descriptions and field values."` (`X58`).

## Engineering notes

- **Prefix matching & tapestry scoping:** Existing `graph search` (`/api/tapestry/graph/search`) only matches whole words with exact query/answer schemas pinned by its own tests (`SR1`–`SR34`). Rather than breaking existing callers, add a dedicated `graph search-explorer` read (`GET /api/tapestry/graph/search-explorer`) that queries `graph_search_text` with prefix clauses, filters by D53 exclusions, ranks Name -> Description -> Field, collects all matched `places`, orders each word's concepts by B11 (`placementGraph` + `conceptOrder`), and supports offset/limit paging.
- **Tapestry LMDB limit (`D57`):** A word whose JSON sits in the Tapestry LMDB store rather than in Neo4j continues to be found by its name and description only, as confirmed on 2026-12-11.

## Concepts touched

Reads existing concepts, headers, supersets, elements, and `graph_search_text` full-text index in Neo4j; writes nothing (`D3`).

## Out of scope

- Scoping search to a single named tapestry (queue story 22, "A tapestry as the graph in view, and its page", adds the tapestry form and `X11` / `X59`).
