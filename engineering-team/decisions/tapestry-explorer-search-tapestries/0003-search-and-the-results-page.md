# ADR 0003: Search and the results page

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/1-search-and-the-results-page.md`

## Context

The Explorer needs global search from its context row (`"Search the whole graph"`, `X10`) with a floating panel (`P12` / `B15`, up to 8 results plus `"Open the results page"` `X213`), a dedicated results page (`/explorer/search?q=...`, 25 results per page), pasted `tapestryKey` lookup (`X55`), and cursor handoff from `NoNode` (`P14`, `D56`).

Existing `graph search` (`/api/tapestry/graph/search`) is pinned by its own story and tests (`SR1`–`SR34`) to whole-word matching, stop-word filtering, a single `field` string per match, and a fixed key set (`INPUTS`, `MATCH_KEYS`, `ANSWER_KEYS`). Adding prefix matching, D53 non-concept exclusions, Name -> Description -> Field ranking, all matched `places`, and offset paging directly onto `graph search` would break its contract.

## Decision

### Decision 1: Dedicated Explorer search read (`graph search-explorer`)

- Keep `src/operations/catalog/graph/search.js` untouched.
- Add `src/operations/catalog/graph/search-explorer.js` (`GET /api/tapestry/graph/search-explorer`, `access: 'owner-and-admins'`), keeping the catalog read-only (`D3`) and POV-aware (`R.POV_INPUT`).
- **Inputs:** `q` (required string, max 300 chars; validated with `_search.js` `textProblem` -> `BAD_QUERY` 400 on empty, punctuation-only, control, text-direction, or invisible characters), `offset` (integer `>= 0`, default `0`), `limit` (integer `1..200`, default `25`), `pov` (`R.POV_INPUT`).
- **Index & prefix query:** Requires `graph_search_text` (`indexState(read)` -> `SEARCH_NOT_READY` 409 otherwise). Splits trimmed `q` into unique lowercased Unicode word segments (`_search.js` `segments(q)`), preserving all word segments (including short/stop words so prefix typing like `"in"` finds `"index"`). Builds a Lucene OR query over `<escapedWord>*` prefix terms (plus exact quoted phrase fallback `(<word>* OR "<word>")`) so hits across a node's own properties (`name`, `tapestryValue`) and separate `:NostrEventTag` nodes (`description`, `json`) are all gathered.
- **Node filtering (`D53`):** In Cypher `S1`, maps `:NostrEventTag` (`type IN ['json', 'name', 'description']`) to its parent `:TapestryNode`, excludes `NostrEventTag`, `GraphChange`, `NostrUser`, and `${PLACEHOLDER}`, filters by `R.trust('n', ['score'])`, sums score per node, and caps at `X.BOUND + 1` (`5001`) rows.
- **Text matching, places, & passage:** Evaluates each candidate node's texts in order:
  1. `Name` (node `name`, rank `0`),
  2. `Description` (`description` tag, `word.description`, or `conceptHeader.description`, rank `1`),
  3. Field values from parsed `json` (key `<key>` such as `definition`, `aliases`, `statement`, `headings`, rank `2`; skipping `word` boilerplate `slug`/`name`/`title`/`wordTypes`).
  A text matches query term `t` iff any word segment `s` in `segments(text)` starts with `t` (`s.w.startsWith(t)`, word-start / whole-word only, never mid-word). A node matches iff every term in `terms` matches at least one of its texts.
  Each match records `places` (deduplicated matched labels in `Name`, `Description`, then field-key order), `rank` (`0` Name, `1` Description, `2` Field), and `passage` (`<= 200` chars around the best matched text via `_search.js` `passageOf`, preferring the text with most distinct matched terms and favoring description/field over bare name when both matched).
- **Kind, deduplication, & B11 placement:**
  - Concept headers (`ConceptHeader` or `ListHeader`) deduplicate once per `tapestryKey` as `kind: 'concept'`, checked for an owned/trusted `Superset` (`hasSuperset: boolean`) so lone headers get `K4` and normal concepts get `K3`.
  - Non-headers run `_walk.js` `conceptsOf(read, nonHeaderKeys, T)`: any node with `concepts.length === 0` is outside every concept and dropped (`D53`). Remaining nodes are `kind: 'word'`; multi-concept words order their `concepts` via `placementGraph` + `conceptOrder` (`B11`) so `concepts[0]` is always the primary concept.
- **Ranking & paging:** Sorts kept results by `rank ASC` (Name -> Description -> Field), then `score DESC`, then `nameOrder`, then `tapestryKey ASC`. Returns `offset`, `limit`, `total`, `complete`, `offloaded`, `q`, `words`, `pov`, and `results` (each item carrying `{ ...node, kind, hasSuperset, concepts, places, passage }`).
- **Fake index (`test/helpers/fulltextFake.js`):** Extends `phrasesOf` and `queryNodes` to accept `<word>*` prefix clauses (while still throwing on unquoted bare words without `*` and invalid Lucene operators so `graph-fake.test.js` `F27` stays intact).
- **Catalog docs:** Documents `graph search-explorer` in `docs/GRAPH_OPERATIONS_CATALOG.md`.

### Decision 2: Pure Explorer search module (`src/lib/explorerSearch.js`)

Add a pure CommonJS module with zero requires (aliased as `@tapestry/explorerSearch` in `ui/vite.config.js` and included in `build.commonjsOptions.include`):
- `MIN_CHARS = 2`, `PANEL_LIMIT = 8`, `PAGE_SIZE = 25`.
- `parseKeyInput(raw)`: trims input, strips optional case-insensitive `tapestry:` prefix, and returns lowercased UUID when exact UUID format, else `null`.
- `searchUrl(q, { limit, offset })`: constructs `/api/tapestry/graph/search-explorer?q=...&limit=...&offset=...&pov=everyone`.
- `resultHref(item)`: returns `conceptPath(item.tapestryKey)` for `kind === 'concept'` and `nodePath(item.tapestryKey)` for `kind === 'word'`, always with NO route (`B25` / `B13` rule f).
- `resultKindParts(item, WORDS)`: produces kind line segments (`{ text, bold }`) for `K3.kind`, `K4`, `K5`, or `K6`.
- `highlightPassage(passage, terms)`: splits `passage` using Unicode word segmentation (`Intl.Segmenter`) so every word starting with any query term yields `{ text: matchedPrefix, hit: true }` followed by `{ text: remainder, hit: false }`. Never highlights letters in the middle of a word.
- `moveMark(current, count, key)`: handles `ArrowDown` and `ArrowUp` index cycling (`-1` when unmarked).

### Decision 3: Address & Trail (`src/lib/explorerAddress.js`, `src/lib/explorerTrail.js`, `ui/src/pages/explorer/useTrail.js`)

- Add `SEARCH_PATH = '/explorer/search'` and `searchPath(q, page = 1)` (`/explorer/search?q=...`, adding `&page=N` when `page > 1`) in `src/lib/explorerAddress.js`.
- Update `pageOf(pathname, search)` so `/explorer/search` returns `{ kind: 'search', q, page, route: null }`. Note `explorerPanels.js` already excludes `page.kind === 'search'` from `isTablePage`, keeping the list toggle absent (`B14`).
- Extend `explorerTrail.js` (`stepLabel` for `{ search }`) and `useTrail.js` so `page.kind === 'search'` builds the 2-step trail `Whole graph › Search “{words}”` using `WORDS.X8` and `WORDS.B13`.

### Decision 4: UI components, Not-found handoff, and CSS

- **`src/lib/explorerWords.js`:** Add `B13`, `K25`, `L6`, `W5`, `X10`, `X42`, `X52`, `X53`, `X54`, `X55`, `X56`, `X57`, `X58`, `X59`, `X213` verbatim from `tapestry-explorer-design-words.md`.
- **`ui/src/pages/explorer/SearchFocusContext.js`:** Context providing `focusSearch()` from `ExplorerShell` so `NoNode.jsx` can clear & focus the context-row `<input>` (`D56`) without navigation or trail change.
- **`ui/src/pages/explorer/SearchBox.jsx` & `SearchPanel.jsx`:** Mounted at the trailing end of `.explorer-context-row` (preserving `buttons(ctx)[0]` = `Hide list` when panels are open). Renders visible `<label>` (`X10`) and `240 px` (`--input-w`) search `<input>` with NO `placeholder`. Floating panel (`width: var(--panel-wide-w)` `560 px`, `z-index: var(--z-float)` `30`, `aria-label` `L6`) handles `< 2` chars (`X56`), pasted key row (`X55`), up to 8 results (`SearchResultRow`), loading (`X57` + 3 skeleton rows while preserving prior results), error (`FailurePanel strip` `X42` + `X33`), empty (`X58`), footer link (`X213`), and keyboard shortcuts (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`).
- **`ui/src/pages/explorer/SearchResultRow.jsx`:** Shared row holding `44 px` name link, caption kind line (`--text-body`), caption `"Found in: {places}"` (`X54`), and `body-small` passage with semibold+underlined `<mark className="explorer-search-hit">` matches. Never shows `"Preview"` (`X69`).
- **`ui/src/pages/explorer/SearchResultsPage.jsx`:** Route `path: 'search'` (`P12`), showing `K25`, `<h1>` `X52`, total `X53`, mounted `<Card>` with 25 rows/page and `"Previous"` / `"Next"` (`X71`, `X72`), plus `B34` states (`< 2` chars `X56`, loading `X57` over 3 skeletons keeping prior rows, failure `X42` + `X33`, empty `X58`).
- **`ui/src/pages/explorer/NoNode.jsx`:** Renders `WORDS.X51[1]` (`"Search the whole graph"`) as a `44 px` `<button type="button" className="body-small explorer-text-control explorer-no-node-link">` calling `focusSearch()`.
- **`ui/src/pages/explorer/explorer.css`:** Token-only, zero-motion rules under `.explorer .explorer-search-*` (selection tint `--tone-brand-bg` / `--tone-brand-border`, `760 px` full-width panel, link hover color rules).

## Consequences

- Existing `graph search` callers and tests (`SR1`–`SR34`) stay unchanged while Explorer search evolves independently under `graph search-explorer`.
- Prefix matching across node properties and separate `:NostrEventTag` nodes uses an `OR` Lucene clause in Neo4j followed by full multi-term intersection in JS up to `X.BOUND` (`5,000` nodes), which trades an upper bound for complete multi-field prefix coverage without modifying Neo4j index analyzers.
- Tapestry-scoped search (`X11` and `X59` inside a tapestry tapestries story) will extend `search-explorer`, `SearchBox`, `SearchPanel`, and `SearchResultsPage` cleanly without altering the whole-graph contract established here.
