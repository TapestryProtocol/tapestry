# ADR 0002: A word's Relationships tab: one server-paged read with neighbor classification, pure tab helpers, and nested word routes

**Status:** Accepted
**Date:** 2026-12-12
**Story:** `engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.md`

## Context

Story 5 of `tapestry-explorer-connections` (queue story 11) adds the word page's tab row (`X126`: `"Overview"`, `"Relationships"`, and quiet plain text `"Advanced"` until queue story 17) and builds the `"Relationships"` tab (`B26`, `PRD §5.13`) on `/explorer/node/:key`.

The story's six acceptance criteria require:
1. **The word page's tab row and addresses:** every word's page shows a navigation landmark named `"Tabs of {name}"` (`L4`, using `X84` when unnamed) directly under the head (and title-fail block when present), with router links `"Overview"` and `"Relationships"`, a flexible gap, and `"Advanced"` (`X126`) as plain text until queue story 17. Opening a word opens `"Overview"` unchanged; choosing `"Relationships"` opens its own address (preserving `?from={conceptKey}` when present), sets `aria-current="page"`, and adds a browser history entry (`B24`, `B35`).
2. **The two tables, columns, `"Its kind"`, links and paging:** under a shared type filter and caption `CP8`, two cards (`"From this word"` and `"To this word"`) each render three columns (`"Relationship type"`, `"The other node"`, `"Its kind"`, `X138`) with no column sort buttons and no per-table name filter boxes (planning Q2, `R3-RoverRelationships`, `PRD §5.13`). Self-loops appear once, under `"From this word"`. `"Relationship type"` is stored mono capitals as plain text until queue story 13. `"The other node"` shows the neighbor's name (or worked-out name `W7` with `X84` caption, or `X84`), linking to `/explorer/node/{key}` when the neighbor is a word and standing as plain text when it is not (planning Q3, `B25`). `"Its kind"` uses existing Explorer terms (planning Q1): B31's eight core roles, `"set"`, `"property"`, `"tapestry"`, `"word"`, and `X169`'s non-words (`"placeholder"`, `"person node"`, `"outside every concept"`, `"tag node"`). Each table pages independently at 25 rows (`L20`, `X71`, `X72`, `X75`, `X76`), with each page number carried in the address.
3. **Leaving out `HAS_TAG` and `AUTHORS`, and the note under the tables:** neither `HAS_TAG` nor `AUTHORS` appears in either table or in the type filter (`D36`, `D57` call 45). Under the tables (or under `X141`) stands `X139` counting the word's tag nodes (`0` uses the plural form), followed by `X140` when the graph holds at least one incoming `AUTHORS` relationship to the word. Nothing names who wrote the word or its neighbors (`D2`, `D36`).
4. **The shared type filter:** one row of mono type buttons stands above `CP8` across both tables with combined counts (`B8`, `B26`), opening with every listed type pressed (`HAS_ELEMENT` included, no `X114` line). Toggling a type updates both tables, resets both tables to page 1, and stores non-default selections in the address (`B24`).
5. **Empty states:** zero listed relationships renders `CP8` and `X141` (no type buttons, no two-table cards), followed by `X139` and optional `X140`. With listed relationships present, a direction with zero relationships of any type shows `L21` inside its card; a direction that has listed relationships but zero matching the pressed types shows `X115` inside its card while the type buttons stay above.
6. **Designed states (`B34`), Light and Dark:** reading status `X85` (`"Reading this word's relationships…"`) over skeleton rows on first load; `X43` with `"Try again"` (`X33`) on failed initial load while keeping the word's head untouched; existing rows kept under `X77` during later page or type reads and under `X35` with `"Try again"` if a later read fails; token-only styling and zero motion (`B35`).

### Concept Graph orientation and codebase constraints

- **Orientation (`AGENTS.md` §2, stack-absent ladder):** No local Tapestry container was probed or started in this isolated worktree off `origin/staging`. Orientation uses `src/lib/installedFirmware.js` (`KERNEL`, `rel()`), `src/operations/catalog/graph/_concepts.js` (`ROLES`, `firmwareUuid`), `_walk.js` (`types()`, `conceptsOf`), `_word.js` (`UNKNOWN_NODE`), `list-nodes.js` (`PLACEHOLDER`, `W7` worked-out names), and `list-relationships.js`.
- **Scale constraint (`PRD §7.2`, `ADR tapestry-explorer-nodes/0001` Amendment 3):** On a multi-million-node graph, a `Superset` or `Set` node opened as a word can hold thousands to hundreds of thousands of outgoing `HAS_ELEMENT` edges. Reading every relationship of a node unpaged and classifying every neighbor would exceed memory and latency budgets. Every query must anchor on `TapestryNode {tapestryKey: $key}` and classify neighbors **only for the rows on the requested page** (at most `2 * limit` nodes).
- **Existing Explorer boundaries (`test/tapestry-explorer-wiring.test.js`, `test/tapestry-explorer-tokens.test.js`, `test/tapestry-explorer-word.test.js`):**
  - Pure logic lives in plain CommonJS modules under `src/lib/explorer*.js` with zero `require` and zero `import`, exposed to `ui/` through `@tapestry/*` aliases in `ui/vite.config.js` (`S2`).
  - Every `/api/...` route called from `ui/src/pages/explorer/` stands as a full literal string (`S4`), sends `GET` with `pov=everyone` (`D2`, `D3`), goes through `readAll.js`, and forwards `401`/`403` to `onReadStatus`.
  - No file under `ui/src/pages/explorer/` spells `/explorer/node` literally (`WP18`); all addresses come from `src/lib/explorerAddress.js`.
  - Opening `/explorer/node/{key}` (`"Overview"`) must not send any relationships read, preserving `WP18` and `WF16` on existing word-page suites.
  - Every shown string comes verbatim by id from `src/lib/explorerWords.js` (`W1`, `W2`, `S7`).
  - Every CSS rule in `ui/src/pages/explorer/explorer.css` sits under `.explorer`, uses tokens only (zero color literals), defines `:hover` on links, and sets no transitions or animations (`T8`).

## Options considered

### Option A: one dedicated server-paged catalog read (`graph list-node-relationships`), a pure helper module (`src/lib/explorerWordRelationships.js`), and nested word routes

Add `GET /api/tapestry/graph/list-node-relationships` (`src/operations/catalog/graph/list-node-relationships.js`, `access: 'owner-and-admins'`), anchored on `TapestryNode {tapestryKey: $key}`. It returns the word's `tagCount` (`HAS_TAG`), `hasAuthor` (`AUTHORS`), combined and per-direction type counts across all non-`HAS_TAG`/non-`AUTHORS` relationships, and one server-paged slice (`outOffset`, `inOffset`, `limit` default 25) for each direction, enriching `kind`, `isWord`, and `workedOutName` only for the `<= 2 * limit` distinct neighbor keys on the current pages. Keep URL view parsing, type toggling, empty-state classification, paging state, and kind labels in pure `src/lib/explorerWordRelationships.js`. Convert `node/:key` in `explorerRoutes.jsx` to a nested layout route (`<WordPage />` with `<WordTabs />` and `<Outlet />`) serving `<WordOverview />` at the index route and `<WordRelationships />` at `relationships`.

- **Pros:** Scales to high-degree nodes (such as supersets with tens of thousands of `HAS_ELEMENT` edges) because neighbor classification runs on at most 50 unique keys per request. Leaves `graph list-relationships` and `describe-node` untouched. Gives `"Overview"` zero extra requests and cleanly reuses the same nested-route pattern as `concept/:key`.
- **Cons:** Adds one new catalog read operation (`graph list-node-relationships`), requiring catalog documentation (`docs/GRAPH_OPERATIONS_CATALOG.md`), CLI skill listing (`clients/cli/skill/SKILL.md`), and loop-sweep coverage (`SW35`).

### Option B: extend `graph list-relationships` with Explorer-specific flags (`excludeAuthors`, `classifyNeighbors`, `includeTagCount`)

Keep a single catalog read by adding optional flags to `src/operations/catalog/graph/list-relationships.js` and draining its cursor pages in the browser via `useReadAll`.

- **Pros:** No new catalog operation file.
- **Cons:** `graph list-relationships` is a cursor-paged agent/CLI operation (`ADR graph-operations-first-slice/0013`) that outputs `out` then `in` in one stream, includes `AUTHORS`, and lacks independent per-direction paging. Draining all cursor pages in the browser breaks on high-degree supersets, and adding Explorer-only flags bloats a foundational agent operation shared with `describe-node`.

### Option C: read `graph list-relationships` unmodified in the browser and enrich neighbors with follow-up calls to `graph list-nodes` / `graph describe-node`

Fetch relationships with `graph list-relationships`, filter out `AUTHORS` in the browser, and issue per-neighbor lookups for `"Its kind"`, `isWord`, and `W7` worked-out names.

- **Pros:** Zero server changes.
- **Cons:** Requires 25 to 50 extra HTTP requests per page just to render `"Its kind"` and determine which neighbors are linkable words, violates `B34` single-read failure semantics, and cannot tell `hasAuthor` without first scanning potentially thousands of incoming edges.

## Decision

We chose **Option A** because one dedicated, server-paged read answers every fact `B26` requires in a single HTTP round-trip, bounds neighbor classification to at most `2 * limit` nodes regardless of node degree, preserves `graph list-relationships` and existing word-page suites untouched, and mirrors the established nested-route and pure-`src/lib/` patterns of the Explorer.

### Decision 1: `graph list-node-relationships` (`src/operations/catalog/graph/list-node-relationships.js`)

Declare `group: 'graph'`, `name: 'list-node-relationships'`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Inputs:**
  - `node`: `{ schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "The node's tapestryKey: list the relationships that start or end at it" }`.
  - `types`: `{ schema: { type: 'array', items: { type: 'string', pattern: TYPE_PATTERN }, maxItems: 200 }, description: 'Only the relationships of these types, one value each; omitted lists every type other than HAS_TAG and AUTHORS' }`.
  - `outOffset`: `{ schema: { type: 'integer', minimum: 0, default: 0 }, description: 'How many matched outgoing relationships come before the outgoing page; at or past the last, the last page' }`.
  - `inOffset`: `{ schema: { type: 'integer', minimum: 0, default: 0 }, description: 'How many matched incoming relationships come before the incoming page; at or past the last, the last page' }`.
  - `limit`: `{ schema: { type: 'integer', minimum: 1, maximum: 200, default: 25 }, description: 'How many relationships a page holds per direction, 1 to 200 (25 by default)' }`.
  - `pov`: `R.POV_INPUT` (`owner` by default; `everyone` for the Explorer).
- **Refusals:** `[UNKNOWN_NODE, R.UNKNOWN_POV]` (`unknown-node` 404 when `node` matches no non-`GraphChange` `TapestryNode`, matching `_word.js`).
- **Statements (all anchored on `TapestryNode {tapestryKey: $key}`, compatible with Neo4j 5.26 and `test/helpers/cypherEngine.js`):**
  1. **S1 (`node`):**
     `MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN ${R.nodeColumns('n')}`. Throw `UNKNOWN_NODE` if absent.
  2. **S2 (`tagCount` and `hasAuthor`):**
     `MATCH (x:TapestryNode {tapestryKey: $key}) OPTIONAL MATCH (x)-[:HAS_TAG]->(t:NostrEventTag) WITH x, count(DISTINCT t) AS tagCount RETURN tagCount, EXISTS { MATCH ()-[:AUTHORS]->(x) } AS hasAuthor`.
     `tagCount` counts distinct `NostrEventTag` nodes joined from `x` via `HAS_TAG` (regardless of `pov`, as tags belong to the node's own record). `hasAuthor` is true iff any incoming `AUTHORS` relationship ends at `x` (`X140`).
  3. **S3a (`out` type counts) and S3b (`in` type counts):**
     Match `(x:TapestryNode {tapestryKey: $key})-[r]->(m)` (outgoing) and `(x:TapestryNode {tapestryKey: $key})<-[r]-(m)` (incoming), where `NOT m:GraphChange AND m.tapestryKey IS NOT NULL AND m.tapestryKey <> '{}' AND type(r) <> 'HAS_TAG' AND type(r) <> 'AUTHORS'` (plus `AND m.tapestryKey <> $key` on incoming so self-loops count once, under `out`). Apply `R.trust('m', ['r']) WHERE counts`, returning `type(r) AS type, count(r) AS count`.
     Merge into `types`, sorted A to Z without case then by code point: `[{ type, count, out, in }]`. Compute `outTotal`, `inTotal`, and (filtered by `inputs.types` when provided) `outMatched` and `inMatched`.
  4. **S4a (`out` page) and S4b (`in` page) — run only when `outMatched > 0` / `inMatched > 0`:**
     Same direction pattern and filter, plus `AND ($types IS NULL OR type(r) IN $types)`. Compute neighbor raw name (`null` for `NostrUser`, else `coalesce(m.tapestryValue, m.name)` when non-empty string) and worked-out name (`W7` forms using `list-nodes.js`'s rules for `NostrEventTag`, `NostrUser`, and `PLACEHOLDER`, passed via parameters from `src/lib/explorerWords.js`). Order deterministically by:
     `type(r) ASC`, own-name group (`name IS NOT NULL -> 0`, `worked IS NOT NULL -> 1`, else `2`), `toLower(coalesce(name, worked, '')) ASC`, `coalesce(name, worked, '') ASC`, `m.tapestryKey ASC`, `elementId(r) ASC`.
     Clamp `offset` to the last page when `asked >= matched` (`limit * ((matched - 1) / limit)`), slice `[pageStart..pageStart + ${limit}]` (with `limit` written as a checked integer), and return `{ pageStart, rows }` containing `{ type, rid, from, to, tapestryKey, name, workedOutName, address, author, labels, isPlaceholder }`.
  5. **S5 (`classifyNeighbors` — run only on the distinct neighbor keys on the two returned pages, at most `2 * limit` keys):**
     - First, classify non-words determinable from labels/facts (matching `list-nodes.js` and `src/operations/brain-rules/r1.js` `PLACEHOLDER`):
       - `NostrEventTag` -> `kind: 'tag-node'`, `isWord: false`
       - `NostrUser` -> `kind: 'person-node'`, `isWord: false`
       - `PLACEHOLDER` -> `kind: 'placeholder'`, `isWord: false`
     - For the remaining candidate neighbor keys (`candidateKeys`):
       - Run `_walk.js`'s `conceptsOf(read, candidateKeys, T)` (loop-safe).
       - Any key with zero concepts -> `kind: 'outside'`, `isWord: false` (`D53`).
       - For keys with at least one concept (`wordKeys`, all `isWord: true`): run one batch statement anchored on `MATCH (m:TapestryNode) WHERE m.tapestryKey IN $wordKeys` reading core wiring edges (`installedFirmware.rel()`'s `INIT`, `SCHEMA`, `PRIMARY`, `PROPERTIES`, `TREE`, `GRAPH`, `CORE`) and checking whether `conceptsOf` includes the firmware `tapestry` header (found by `firmwareUuid('tapestry')`, `uuid`). Assign `kind` by the first rule that holds:
         1. `m:ConceptHeader OR m:ListHeader` -> `'concept-header'` (`"concept header"`)
         2. `m:Superset` or `(:ConceptHeader|ListHeader)-[:${INIT}]->(m)` -> `'superset'` (`"superset"`)
         3. `m:JSONSchema` or `(m)-[:${SCHEMA}]->(:ConceptHeader|ListHeader)` -> `'json-schema'` (`"JSON Schema"`)
         4. `(m)-[:${PRIMARY}]->(:ConceptHeader|ListHeader)` -> `'primary-property'` (`"primary property"`)
         5. `(m)-[:${PROPERTIES}]->(:ConceptHeader|ListHeader)` -> `'set-of-properties'` (`"set of properties"`)
         6. `(m)-[:${TREE}]->(:ConceptHeader|ListHeader)` -> `'property-tree-graph'` (`"property tree graph"`)
         7. `(m)-[:${GRAPH}]->(:ConceptHeader|ListHeader)` -> `'concept-graph'` (`"concept graph"`)
         8. `(m)-[:${CORE}]->(:ConceptHeader|ListHeader)` -> `'core-nodes-graph'` (`"core nodes graph"`)
         9. `m:Set` -> `'set'` (`"set"`)
         10. `m:Property` -> `'property'` (`"property"`)
         11. `conceptsOf` includes firmware `tapestry` -> `'tapestry'` (`"tapestry"`)
         12. otherwise -> `'word'` (`"word"`)
- **Result shape:**
  `{ node, pov, types, tagCount, hasAuthor, out, in }` where:
  - `node`: `R.NODE`
  - `pov`: `R.POV`
  - `types`: `[{ type, count, out, in }]`
  - `tagCount`: integer `>= 0`
  - `hasAuthor`: boolean
  - `out` / `in`: `{ total, matched, offset, relationships: [{ type, direction, from, to, node: { ...R.NODE, workedOutName, kind, isWord } }] }`
- **Catalog, CLI skill, and loops sweep:**
  - Document `list-node-relationships` in `docs/GRAPH_OPERATIONS_CATALOG.md` ("At a glance": `90 operations`, `Graph reads (26)`, and §1 row after `list-node-fields`).
  - Add `` `graph list-node-relationships` `` to `clients/cli/skill/SKILL.md`'s `Read` row and `## Read` section (`HM23`).
  - Register `graph list-node-relationships` under `_walk.js` in `test/operations/graph/loops-sweep.test.js` with `SW35` in Phase 3.

### Decision 2: Addresses and nested word routes (`src/lib/explorerAddress.js`, `src/lib/explorerTrail.js`, `ui/src/pages/explorer/explorerRoutes.jsx`)

- **`src/lib/explorerAddress.js`:**
  - Export `NODE_TABS = ['overview', 'relationships']`.
  - Extend `nodePath(key, from, tab)` while keeping 1- and 2-argument callers unchanged:
    - Base is `!tab || tab === 'overview' ? /explorer/node/${key} : /explorer/node/${key}/${tab}`.
    - Appends `?from=${from}` when `typeof from === 'string' && from !== ''`.
  - Extend `pageOf(pathname, search)` (`ADR tapestry-explorer-connections/0001`) to recognize `/explorer/node/{key}/relationships` as `{ kind: 'node', key, tab: 'relationships', from, route }` (accepting `segs.length >= 3 && segs.length <= 4` and returning `tab: 'relationships'` when `segs[3] === 'relationships'`, `null` when `segs[3]` is absent so existing `TA3` expectations on `/explorer/node/{key}` remain unchanged, and `kind: null` if `segs[3]` is any unrecognized sub-segment).
- **`src/lib/explorerTrail.js`:**
  - Extend `addressOf(target, route)` to pass `target.tab` into `nodePath(target.node, null, target.tab)` for node targets.
  - Extend `tabTo(page, tab)` so when `page.kind === 'node'` it returns `addressOf({ node: page.key, from: page.from, tab }, page.route || [])`, preserving `from` and `route` per rule (g) while dropping tab-local query params (`type`, `outPage`, `inPage`).
- **`ui/src/pages/explorer/useTrail.js`:**
  - Expose `nodeTab(tab, nodeKey, from)` on `links` and `PLAIN` (returning `addressOf({ node: nodeKey, from, tab }, trail.slice(0, -1))` when `page.kind === 'node' && page.key === nodeKey` so `tabTo` / `rule (g)` preserves the current `route`, keeping `tab(tab, conceptKey)` unchanged for concept tabs).
- **`ui/src/pages/explorer/explorerRoutes.jsx`:**
  - Replace `{ path: 'node/:key', element: <WordPage /> }` with a nested layout route matching `concept/:key`:
    - `{ path: 'node/:key', element: <WordPage />, children: [{ index: true, element: <WordOverview /> }, { path: 'relationships', element: <WordRelationships /> }, { path: '*', element: <ToWordOverview /> }] }`.
    - `ToWordOverview` preserves `search` (`<Navigate to={`${nodePath(key)}${search}`} replace />`), matching `ToOverview`.
- **Preserving query parameters on tab switch and invalid-`from` rewrite:**
  - `WordTabs` links `"Overview"` and `"Relationships"` via `useTrailLinks().nodeTab(t, nodeKey, keptFrom)`, where `keptFrom` is `seen` when the current URL carries a non-empty `from` parameter and `null` otherwise (preserving short URLs as short URLs and `?from=` + `?route=` per rule (g)).
  - When `WordPage` rewrites an invalid `?from=` to `seen` (`WP4`), it preserves `location.pathname`, existing query parameters (`route`, `type`, `outPage`, `inPage`), and `location.state`: `navigate(`${location.pathname}?${next}`, { replace: true, state })`.

### Decision 3: Pure word-relationships logic (`src/lib/explorerWordRelationships.js`)

Create `src/lib/explorerWordRelationships.js` (plain CommonJS, zero `require`/`import`, aliased as `@tapestry/explorerWordRelationships` in `ui/vite.config.js` and included in `build.commonjsOptions.include`).

- **Constants:** `PAGE_SIZE = 25`, `GO_TO_FROM = 41`, `NEIGHBOR_KINDS` (mapping every server `kind` slug to its exact Explorer display label).
- **Functions:**
  - `kindLabel(kind, WORDS)`: returns the display string for `"Its kind"` (using `WORDS.X169` for `'word'`, `'tag-node'`, `'person-node'`, `'placeholder'`, `'outside'`, and B31/Explorer terms for the 8 core roles, `'set'`, `'property'`, `'tapestry'`).
  - `readRelView(params)`: parses `URLSearchParams` into `{ types, outPage, inPage }` using `explorerTable.js`'s exact `type` convention (`null` when no `type` param is present = all types on; `[]` when a single empty `type=` param is present = no types chosen; sorted deduplicated list otherwise), plus positive integer `outPage` and `inPage` (default `1`).
  - `withRelView(params, view)`: writes non-default `type` (repeated `type` params, or single empty `type=` for `[]`, omitted for `null`), `outPage` (> 1), and `inPage` (> 1) into a copy of `params`, preserving `from` and any future params (`route`, `graph`).
  - `toggleRelType(view, type, allTypes)`: toggles `type` against the held types list, resets `outPage: 1, inPage: 1`, and collapses `types` to `null` whenever the next set equals `allTypes`.
  - `settleRelView(view, answer)`: drops any chosen type absent from `answer.types` (collapsing to `null` if equal to all held types) and updates `outPage` / `inPage` to match clamped server offsets (`Math.floor(offset / PAGE_SIZE) + 1`).
  - `requestOf(nodeKey, view)`: builds `URLSearchParams` for `GET /api/tapestry/graph/list-node-relationships` (`node`, `pov=everyone`, `limit=25`, plus `outOffset` / `inOffset` when > 0, and repeated `types` when `Array.isArray(view.types) && view.types.length > 0`). When `view.types` is `[]`, `types` is omitted so cold-loading `?type=` still retrieves `types`, `out.total`, `in.total`, `tagCount`, and `hasAuthor` while the UI renders `X115`/`L21` with no extra request.
  - `tableState(direction, bucket, view, reading, asked)`: returns `{ mode, page, pages, start, end, totalLine }` where `mode` is `'empty-direction'` (`bucket.total === 0` -> `L21`), `'no-chosen-types'` (`bucket.total > 0` and `bucket.matched === 0` or `Array.isArray(view.types) && view.types.length === 0` -> `X115`), or `'rows'`. `totalLine` uses `X77` while `reading` is true, else `L20` on 1 page, `X75` on a 1-row last page, and `X72` otherwise.
  - `tagFooterLines(tagCount, hasAuthor, WORDS)`: returns `[x139]` (singular `WORDS.X139[1]` for `1`, plural `WORDS.X139[0]` with `toLocaleString('en-US')` for `0` or `>= 2`) plus `WORDS.X140` when `hasAuthor` is true.
  - `neighborName(node)`: returns `{ text, workedOut }` (`{ text: node.name, workedOut: false }` when `node.name` is non-empty, `{ text: node.workedOutName, workedOut: true }` when `node.workedOutName` is non-empty, else `{ text: null, workedOut: false }`).

### Decision 4: UI components and CSS (`ui/src/pages/explorer/`)

- **`ui/src/pages/explorer/WordTabs.jsx` (new):** renders `<nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: title })}>` with `<NavLink end>` for `WORDS.X126[0]` (`"Overview"`), `<NavLink end>` for `WORDS.X126[1]` (`"Relationships"`) built via `useTrailLinks().nodeTab(...)`, `<span className="explorer-spacer" />`, and `<span className="explorer-tab explorer-tab-plain body-small">{WORDS.X126[2]}</span>` (`"Advanced"` as plain text, not a link or button, until queue story 17).
- **`ui/src/pages/explorer/WordOverview.jsx` (new):** renders `<WordFields>`, `<ValidationNodes>`, and `<WordConcepts>` from `useOutletContext()`. Keeps `"Overview"` behavior and network requests identical to Stories 5 and 6.
- **`ui/src/pages/explorer/WordPage.jsx`:** renders `<Head>` + `<WordTabs>` + `<Outlet context={{ nodeKey, data, seen, check, onReadStatus }} />` for both `CheckedWord` and `UncheckedWord`, keeping `useTrailLinks().here(...)` and rewriting an invalid `from` on `location.pathname` so `/relationships`, `route`, `type`, `outPage`, `inPage`, and `state` survive.
- **`ui/src/pages/explorer/WordRelationships.jsx` (new):**
  - Sends `GET /api/tapestry/graph/list-node-relationships` through `readAll.js` (`readPage`), forwards `401`/`403` to `onReadStatus`, and discards stale responses.
  - When all types are toggled off after initial load (`view.types` is `[]` and an answer is already held), updates the UI immediately from the held answer without issuing a redundant request.
  - **Initial reading state:** status region (`role="status"`) announces `fill(WORDS.X85[3], { name: FILLS.wordRelationships })` a render after mount, above a `<Card className="explorer-table-card">` holding `<Skeleton />`. No type buttons or `X139`/`X140` line yet.
  - **Initial failure state:** `<FailurePanel title={fill(WORDS.X43, { name: FILLS.wordRelationships })} onTryAgain={retry} />`.
  - **Zero listed relationships (`out.total + in.total === 0`):** renders `<p className="body-small">{WORDS.CP8}</p>`, `<Card className="explorer-table-card"><div className="explorer-nothing"><p className="body-small">{WORDS.X141}</p></div></Card>`, then the `X139` (+ `X140`) footer paragraph(s). No type buttons and no two-table cards.
  - **With listed relationships (`out.total + in.total > 0`):**
    1. Shared type-filter bar (`.explorer-filter-row` / `.explorer-choices`): one `<button type="button" className="explorer-choice body-small">` per entry in `answer.types` with `<code className="mono">{type}</code>` and `<span className="explorer-choice-count">{countText(count)}</span>`, `aria-pressed={chosen.includes(type)}`, no `X114`.
    2. Caption `<p className="body-small">{WORDS.CP8}</p>`.
    3. Failed next-page/filter read strip (`X35` + `"Try again"`, `X33`) when a subsequent read fails while previous rows stay on screen.
    4. Two direction cards (`"From this word"` and `"To this word"`, each a `<Card className="explorer-table-card">` with `<h2 className="h4">`):
       - `'empty-direction'`: `<div className="explorer-nothing"><p className="body-small">{WORDS.L21[dirIdx]}</p></div>` (no table, no total line).
       - `'no-chosen-types'`: `<div className="explorer-nothing"><p className="body-small">{WORDS.X115}</p></div>` (no table, no total line).
       - `'rows'`: 3-column table (`Relationship type` 30%, `The other node` 45%, `Its kind` 25%; plain `<th>` headers with no sort buttons), `<th scope="row"><code className="mono">{row.type}</code></th>`, `"The other node"` cell (linking via `<Link {...link({ node: row.node.tapestryKey }, { name: neighborName(row.node).text })} className="explorer-link">` using `useTrailLinks` when `row.node.isWord`, plain text otherwise, with `X84` caption under worked-out names), `"Its kind"` cell (`kindLabel(row.node.kind, WORDS)`), and `.explorer-foot` with total line (`L20`/`X72`/`X75`/`X77`) and pager (`X71`, plus `"Go to page"` `X76` past 40 pages, disabled while `reading`).
    5. Footer note: `<p className="body-small">{line}</p>` for `X139` (and `X140` when `hasAuthor`).
- **`ui/src/pages/explorer/explorer.css`:** add `.explorer-tab-plain` (aligned with `.explorer-tab`, body/muted text, non-interactive) and `.explorer-word-rel-*` layout classes under `.explorer` using tokens only (zero color literals, `var(--font-weight-*)` for every font weight per `TR15`, zero transitions/animations, `:hover` on links).

### Decision 5: Words (`src/lib/explorerWords.js`)

Add verbatim from `product-team/guides/tapestry-explorer-design-words.md`:
- `CP8`: `'The relationships that start or end at this word.'`
- `X126`: `['Overview', 'Relationships', 'Advanced']`
- `X138`: `['From this word', 'To this word', 'Relationship type', 'The other node', 'Its kind']`
- `X139`: `['This word has {n} tag nodes. Advanced lists them.', 'This word has 1 tag node. Advanced lists it.']`
- `X140`: `'Advanced also shows its author on record.'`
- `X141`: `'Apart from its tag nodes, no relationship starts or ends at this word.'`
- `L21`: `['No relationship starts at this word.', 'No relationship ends at this word.']`
- `FILLS.wordRelationships`: `"this word's relationships"`

Every `WORDS` entry matches the words file verbatim, so `test/tapestry-explorer-lib.test.js` `W2` needs no `GAPS` entry.

## Consequences

- **Enables:** Any word (ordinary element or concept part) displays its outgoing and incoming relationships one hop away, with deterministic specific `"Its kind"` labels, shared type filtering, independent 25-row paging per direction, and exact `HAS_TAG` / `AUTHORS` omission and footnoting, scaling cleanly even on high-degree supersets.
- **Constrains:** Because server-side paging uses `offset` and `limit`, a relationship added or removed between two page requests can shift a boundary row across pages (same documented tradeoff as `graph list-nodes` in `ADR tapestry-explorer-nodes/0001`).
- **Follow-ups:**
  - Queue story 13 turns `"Relationship type"` cells in `WordRelationships.jsx` (and concept `RelationshipsTable.jsx`) into links to the relationship's own page.
  - Queue stories 15 and 16 turn non-word neighbor names (`tag-node`, `person-node`, `placeholder`, `outside`) in `WordRelationships.jsx` into links once their pages ship.
  - Queue story 17 turns `"Advanced"` in `WordTabs.jsx` (and `X128` in `WordFields.jsx`) into links to `/explorer/node/{key}?advanced=neo4j`.
- **Firmware reinstall required?** No.

## Implementation notes

Test-file changes required by this ADR belong strictly to **Phase 3 (Test Design)** and must not be modified in Phase 4:
- New suites: `test/operations/graph/list-node-relationships.test.js`, `test/tapestry-explorer-word-relationships-lib.test.js`, `test/tapestry-explorer-word-relationships.test.js`.
- Existing suites to update in Phase 3:
  - `test/registry.js`: register `tapestry-explorer-word-relationships-lib.test.js` and `tapestry-explorer-word-relationships.test.js` (`test/operations/graph/list-node-relationships.test.js` expands automatically under `operations.test.js`).
  - `test/tapestry-explorer-wiring.test.js`: add `'explorerWordRelationships'` to `ALIASED_MODULES` (`S2`) and `'/api/tapestry/graph/list-node-relationships'` to `ADDRESSES` (`S4`).
  - `test/operations/catalog-counts.test.js`: add `['NR1', 'Graph reads', ['list-node-relationships']]` to `GUARDED`.
  - `test/operations/graph/loops-sweep.test.js`: add `'graph list-node-relationships'` to `_walk.js`'s `READERS` ops and add `SW35` verifying loop termination over the six loops.

Files changed in **Phase 4 (Implementation)**:
- **Server operation & docs:**
  - `src/operations/catalog/graph/list-node-relationships.js` (new): `graph list-node-relationships` read declaration and runner (Decision 1).
  - `docs/GRAPH_OPERATIONS_CATALOG.md`: bump counts (`90 operations`, `Graph reads (26)`), list `list-node-relationships`, and add its §1 row after `list-node-fields`.
  - `clients/cli/skill/SKILL.md`: add `` `graph list-node-relationships` `` to the `Read` row and `## Read` section (`HM23`).
- **Shared pure libraries (`src/lib/`, zero `require`/`import`, CommonJS):**
  - `src/lib/explorerAddress.js`: export `NODE_TABS`, extend `nodePath(key, from, tab)` and `pageOf(pathname, search)` (Decision 2).
  - `src/lib/explorerTrail.js`: extend `addressOf(target, route)` and `tabTo(page, tab)` for node tabs (Decision 2).
  - `src/lib/explorerWords.js`: add `CP8`, `X126`, `X138`, `X139`, `X140`, `X141`, `L21`, and `FILLS.wordRelationships` (Decision 5).
  - `src/lib/explorerWordRelationships.js` (new): export `PAGE_SIZE`, `GO_TO_FROM`, `NEIGHBOR_KINDS`, `kindLabel`, `readRelView`, `withRelView`, `toggleRelType`, `settleRelView`, `requestOf`, `tableState`, `tagFooterLines`, and `neighborName` (Decision 3).
- **UI & build wiring (`ui/`):**
  - `ui/vite.config.js`: add `@tapestry/explorerWordRelationships` -> `../src/lib/explorerWordRelationships.js` in `resolve.alias` and `/src\/lib\/explorerWordRelationships\.js/` in `build.commonjsOptions.include`.
  - `ui/src/pages/explorer/useTrail.js`: expose `nodeTab(tab, nodeKey, from)` on `links` and `PLAIN` (Decision 2).
  - `ui/src/pages/explorer/explorerRoutes.jsx`: nest `WordOverview` (index), `WordRelationships` (`relationships`), and `ToWordOverview` (`*`) under `node/:key` (Decision 2).
  - `ui/src/pages/explorer/WordTabs.jsx` (new): word tab bar (`Overview`, `Relationships`, plain-text `Advanced`) (Decision 4).
  - `ui/src/pages/explorer/WordOverview.jsx` (new): extracted word Overview body (Decision 4).
  - `ui/src/pages/explorer/WordPage.jsx`: mount `WordTabs` and `<Outlet />`, preserve tab/query params/state on `from` rewrite (Decisions 2 and 4).
  - `ui/src/pages/explorer/WordRelationships.jsx` (new): word Relationships tab component (Decision 4).
  - `ui/src/pages/explorer/explorer.css`: `.explorer-tab-plain` and `.explorer-word-rel-*` token-only rules (Decision 4).

## Out of scope

- Building a relationship's page or turning `"Relationship type"` into a link (queue story 13).
- Building pages for non-word nodes (`tag node`, `change entry`, `person node`, `placeholder`, `outside every concept`) or turning those neighbor names into links (queue stories 15 and 16).
- Building `"Advanced"` (`"Neo4j properties"` and `"Stored JSON"`) or turning `"Advanced"` in `X126` into a link (queue stories 17 and 18).
- Adding the `"Seen from"` switch (`X124` / `X125`, queue story 9) or `"Preview"` / list panel (queue story 25).
- Adding column sort buttons or per-table name filter boxes to `"From this word"` / `"To this word"` (settled in planning Q2).
