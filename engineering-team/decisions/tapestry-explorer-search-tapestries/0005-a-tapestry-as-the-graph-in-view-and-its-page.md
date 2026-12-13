# ADR 0005: A tapestry as the graph in view, and its page

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/4-a-tapestry-as-the-graph-in-view-and-its-page.md`

## Context

`A11.20` introduced `?graph={tapestryKey}` URL state and the context-row graph picker, leaving the Concepts, Nodes, Picture, and Search views still reading the whole graph. This story delivers tapestry-scoped reads, the tapestry page (`P4` / `B32` / `B29`), and tapestry-scoped search (`X11`, `X58`, `X59`), while preserving existing whole-graph tests and catalog contracts (`picture.js` input contract `GP1` and `loops-sweep.test.js` `SW24`).

## Decision

### Decision 1: Shared tapestry scope helper (`_tapestry.js`) and `graph describe-tapestry`

- Add `src/operations/catalog/graph/_tapestry.js` exporting `UNKNOWN_TAPESTRY` (`unknown-node`, `404`) and `readTapestryScope(read, tapestryKey, pov)`:
  - Resolves the tapestry node by `tapestryKey` (`NOT n:GraphChange`), reading its `description` tag and `json` tag via `export/_scope.js`'s `jsonOf`.
  - Resolves `graph.nodes` entries (`[{ uuid, slug }]`) in Neo4j (`NOT n:NostrEventTag AND NOT n:GraphChange`), excluding placeholder `NostrEvent` nodes (`created_at IS NULL`) and applying `R.trust('n')` under `pov`. Records unresolved entries in `missing` (`[{ slug, uuid }]`).
  - Identifies `memberHeaderKeys`: resolved nodes from `graph.nodes` whose labels include `ConceptHeader` or `ListHeader`.
  - Assigns each held node key a provenance `inBy` with precedence `'tapestry-list' > 'concept-graph' > 'class-thread'`:
    - `'tapestry-list'`: directly in the tapestry's own `graph.nodes`.
    - `'concept-graph'`: each member concept's core nodes (`_conceptParts.js` `coreRoles`), property tree nodes (`_conceptParts.js` `propertiesWalk`), and `graph.nodes` listed by its `conceptGraph`, `coreNodesGraph`, `propertyTreeGraph`, and any further graphs referenced in `coreNodesGraph`.
    - `'class-thread'`: each member concept's superset/sets (`_conceptParts.js` `setsWalk`) and elements walked via `_walk.js`'s `pageOf(T, { fromConcept: true, direct: false }, CHUNK)`.
  - Reusing `_walk.js` and `_conceptParts.js` avoids duplicating variable-length class-thread Cypher so `loops-sweep.test.js` `SW24` remains untouched.
  - Builds `listedRelSet` from `graph.relationships` in the tapestry JSON for `X187` join annotations.
- Add `src/operations/catalog/graph/describe-tapestry.js` (`GET /api/tapestry/graph/describe-tapestry`, `owner-and-admins`, read-only `D3`), returning `{ pov, tapestry, word, wordKey, concepts, nodes, missing, labels, picture }`:
  - `concepts`: `memberHeaderKeys` only (element-only concept headers stay in `nodes` under elements, never in `concepts`), with counts and `placement` shaped like `list-concepts`.
  - `nodes` & `labels`: non-tag held nodes sorted by `nameOrder` with `kind`, `workedOutName`, sorted `labels`, `concepts` (`B11`), and `inBy`; `labels` lists `{ label, count }` sorted A to Z without case.
  - `picture`: invokes existing `picture.js` (`run({ pov })`) without altering `picture.js` inputs (`GP1`), filters `pairs`, `relationships`, and `joins` to `memberHeaderKeys` (omitting supersets whose header is outside the tapestry per Call 50), and annotates every join item with `inTapestry`.

### Decision 2: Optional `tapestry` parameter on `graph search-explorer`

- Extend `src/operations/catalog/graph/search-explorer.js` with optional `tapestry` (`KEY_PATTERN`) and refusal `UNKNOWN_TAPESTRY`. When provided, filters full-text candidates to keys in `readTapestryScope(...).inByMap`, keeps `memberHeaderKeys` as `kind: 'concept'`, and classifies non-member concept headers held in the tapestry as `kind: 'word'` via `conceptsOf`. Whole-graph search remains identical when omitted.

### Decision 3: Pure module (`explorerTapestry.js`), words, and URL scoping

- Add `K2`, `CP9`, `L22`, `X173`–`X176`, `X190`, and `FILLS.thisTapestry` verbatim in `src/lib/explorerWords.js`.
- Extend `src/lib/explorerSearch.js` `searchUrl` to accept optional `tapestry`.
- Add zero-require CJS module `src/lib/explorerTapestry.js` (`@tapestry/explorerTapestry` in `ui/vite.config.js`), providing `describeTapestryUrl`, `graphPhrase`, `inByLabel`, `missingLabel`, `tapestryNodesTotal`, `filterTapestryNodes`, and `tapestryPictureCols`.

### Decision 4: Tapestry UI pages, search, and `X157`

- `GraphContext.jsx` loads `describe-tapestry?tapestry={key}&pov=everyone` when `graphKey` is set.
- `GraphHead.jsx` renders `K1` on whole graph or `K2` + tapestry title + 6-line clamped description with `X70` (`Show all` / `Show less`) inside a tapestry.
- `ConceptsPage.jsx`, `NodesPage.jsx`, and `PicturePage.jsx` delegate to `TapestryConceptsTable.jsx`, `TapestryNodesTable.jsx`, and `GraphPicture` (`scope="tapestry"`) when `graphKey` is active, keeping whole-graph tables untouched when `!graphKey`.
- `SearchBox.jsx`, `SearchPanel.jsx`, and `SearchResultsPage.jsx` pass `tapestry: graphKey` to `searchUrl`, render `graphPhrase` in `K25`/`X53`/`X57`/`X58`, and show `X59` (`Search the whole graph`) under empty `X58` inside a tapestry.
- `WordPartBlock.jsx` links `X157` to `conceptsPath(nodeKey)` (`{ state: { names: { [nodeKey]: nodeName } } }`).

## Consequences

- Whole-graph tables, `graph picture`'s public input schema (`GP1`), and `loops-sweep` (`SW24`) remain undisturbed.
- `describe-tapestry` filters `picture.js` output in memory so no duplicate join/set-ownership computation can drift from whole-graph pictures.
- Queue story 23 ("The edge of a tapestry") will build directly on `GraphContext`'s `tapestryData` (`inByMap` / held keys) and `search-explorer?tapestry=` without schema changes.
