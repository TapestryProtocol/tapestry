# Story 3: The page that cannot read the graph, and every part's three states

**Status:** In Progress
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-finish` (#3), `engineering-team/epics/tapestry-explorer-finish.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 5, queue story 27.
**Depends on:** Stories 1–25 on `staging` (story 26 deferred per PRD D58).
**PRD:** `product-team/prd/tapestry-explorer.md` §5.19 (graph failure screen, reading, failure, and empty states).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`P14`, `P15`, `B2`, `B34`), `product-team/guides/tapestry-explorer-design-words.md` (`X21`, `X28`–`X48`, `X80`–`X81`, `X85`, `X104`, `X120`, `X133`, `X145`, `X193`, `X210`–`X212`, `AN10`, `L15`–`L17`), and `product-team/guides/tapestry-explorer-style-guide.md`.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`: `R3-FailureGraph.dc.html`, `R3-FailurePart.dc.html`, `R3-States.dc.html`, `R3-LoadingConcepts.dc.html`, `R3-LoadingWord.dc.html`, `R3-LoadingPicture.dc.html`, `R3-DarkLoading.dc.html`, `R3-DarkFailurePart.dc.html`, `R3-DarkEmptyConcept.dc.html`.

## User-facing description

As an instance's owner or admin, I want the Explorer to show a clear whole-page failure screen when Neo4j cannot answer or times out (with sanitized technical details and retry), and I want every part across every Explorer page to consistently render its reading, failed, and empty states.

## Acceptance criteria

1. **Whole-page failure (`P15`, `X30`–`X34`, `AN10`).** When Neo4j does not answer as a page opens (`502`/`503`/network failure) on Concepts, Nodes, Picture, Concept, Word, or Relationship pages, the top bar and context row stay while title and content are replaced with `role="alert"` holding `<h1>` `"The Explorer could not read the graph."` (`X30`), `"Neo4j did not answer."` (`X31`), `"Try again. If it keeps failing, the instance's owner can check Neo4j from the Dashboard."` (`X32`), `"Try again"` (`X33`), and `"Show details"` (`SHOW_DETAILS`, `aria-label` `AN10`). When a read times out (`408`/`504`), the panel shows `X30` and `"The graph took too long to answer. Try again."` (`X34`). Expanding `"Show details"` displays a sanitized technical message stripping any host, path, or key. `"Try again"` retries and opens the page once answered.
2. **Auth check, signed-out mid-visit, and whole-page loading (`X21`, `X212`, `X29`, `X28`, `X85`).** Role check shows `X21` while checking and `X212` with `"Try again"` on failure; mid-visit sign-out shows `X29` and `"Sign in"` (`X28`) without context row or role line. Whole-page loading on Concept, Word, and Relationship pages keeps top bar and context row and renders `X85[3]` (`"Reading {name}…"`) as an `<h1>` inside a persistent `role="status"` region over skeleton bars.
3. **Independent part reading states (`B34`).** Every independent part renders its caption over still skeleton bars (or a single bar/words-only status such as `X21`, `X104`, `TL6`, `X145`, cut key, `X210`).
4. **Independent part failures (`B34`, `X42`–`X48`).** Individual part failures stay isolated inside that part with `"Try again"` while the rest of the page remains readable. In Advanced `"Stored JSON"`, whenever one or more stored-place reads fail, `"Compared"` displays `"The Explorer did not compare the places, because it could not read one of them."` (`X48`) as plain text once pending reads finish.
5. **Retained rows and cell fallbacks (`X35`, `X39`–`X41`).** Tables keep existing rows under `X35` + `"Try again"` on pagination/sort/filter failure and `X77` while fetching; failed count/name/mark cells retain safe fallback labels (`X39`–`X41`).
6. **Nothing to show & P14 (`L16`, `L17`, `X49`–`X51`, `X80`–`X81`).** Empty states offer useful controls (`"Clear the filter"`, `"Search the whole graph"`, `"Open Properties"`) or plain single-sentence notes where appropriate (`X61`, `X64`, `X65`, `X98`), empty Concepts/Nodes tables show `L16`/`L17`, and missing nodes render `P14`.
7. **Three-state coverage across parts (`B34`).** Automated test coverage exercises P15, timeouts, sanitized details, auth/mid-visit sign-out, whole-page reading `<h1>` status, Stored JSON `X48`, retained rows, and empty/P14 states.

## Linked artifacts

- ADR: [`engineering-team/decisions/tapestry-explorer-finish/0002-graph-failure-page-and-three-states.md`](../../decisions/tapestry-explorer-finish/0002-graph-failure-page-and-three-states.md)
- Test plan: [`engineering-team/stories/tapestry-explorer-finish/3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.test-plan.md`](3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.test-plan.md)
