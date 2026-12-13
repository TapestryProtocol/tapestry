# ADR 0005: Advanced, "Stored JSON": independent per-place backend read, strict JSON diff, and viewer

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.md`

## Context

Queue story 17 (`0004-advanced-neo4j-properties.md`) introduced `AdvancedShell`, `advanced={tab}` query routing, and the `"Neo4j properties"` tab while keeping `"Stored JSON"` as quiet plain text in `AdvancedTabs` and `ADVANCED_TABS = ['properties']`.

Queue story 18 activates `"Stored JSON"` so a word's three stored representations (`json` tag node(s), `tapestryValue` property, and the Tapestry LMDB entry under `tapestryKey`) can be inspected, validated independently against every validation node of the word's concepts, viewed raw line by line, and compared strictly in pairs.

Crucially, design rule `B34` and error words `X46`, `X47`, `X210`, `X211`, `L15` require each storage place to load and fail independently: an LMDB outage must not hide Neo4j cards (`json` tag node and `tapestryValue`), and vice versa, while `"Compared"` reports `"Comparing…"` / `"Waiting for {place}"` until every place settles.

## Options considered

### Option A: One parameterized read `graph describe-stored-json` with an optional `place` filter (`'all' | 'json-tags' | 'tapestry-value' | 'tapestry-json'`)

Agents and tests can inspect all three places in one call (`place: 'all'`, default) or isolate each place (`json-tags`, `tapestry-value`, `tapestry-json`). The UI sends three independent GET requests—one per place—so Neo4j errors (`X47`), LMDB errors (`X46`), loading skeletons (`L15`), and per-card `"Try again"` retries operate cleanly and independently without proliferating three separate catalog routes.

### Option B: Three separate catalog endpoints (one per place)

Adds three operations to the catalog, CLI skill, and wiring allowlist even though all three share the exact same `wordOf` + validation-node resolution and schema check logic.

### Option C: One monolithic unparameterized endpoint

Forces the UI to fail all three cards together if LMDB fails (breaking `X46` vs `X47` and per-card `"Try again"`).

## Decision

We chose **Option A**.

### Decision 1: Address & Tab Routing

- `src/lib/explorerAddress.js` updates `ADVANCED_TABS` from `['properties']` to `['properties', 'stored']`.
- `WordPage.jsx` passes `tab={advancedOf(location.search)}` into `AdvancedShell`. Non-word nodes ignore `tab`, show no tab row, and always render `"Neo4j properties"`.
- `AdvancedTabs` renders both `"Neo4j properties"` and `"Stored JSON"` as `<Link>` elements to `advanced(nodeKey, from, tab)`, applying `aria-current="page"` and `.explorer-tab-current` to whichever tab is active.

### Decision 2: Read-only operation `graph describe-stored-json`

- New read operation `src/operations/catalog/graph/describe-stored-json.js` (`GET /api/tapestry/graph/describe-stored-json`, `kind: 'read'`, `access: 'owner-and-admins'`, no `pov`):
  - Inputs: `node` (required `KEY_PATTERN`), `place` (optional enum `'all' | 'json-tags' | 'tapestry-value' | 'tapestry-json'`, default `'all'`).
  - Reuses `_word.js` (`wordOf`, `schemaOrder`, `storedJsonOf`, `UNKNOWN_NODE`) and `_check.js` (`checkOf`, `builtAtOf`, `CHECK`) so schema resolution and validation match `check-node` without duplicating class-thread Cypher.
  - Parses raw text strictly per place (`JSON.parse`): only plain JSON objects qualify as `holds: 'json'` and receive per-place `checks` across `validationNodes`; primitives, arrays, or invalid JSON text yield `holds: 'non-json'` with `checks: []`; absent/empty text yields `holds: 'nothing'` with `checks: []`.
  - When `place` is `'json-tags'` or `'tapestry-value'`, LMDB is never touched. Only `'tapestry-json'` (or `'all'`) reads `storedJsonOf(key)` and opens LMDB, allowing LMDB I/O failures to isolate to the Tapestry JSON read.
  - `tapestry-value` also checks whether raw non-JSON text matches the node's stored `name` (`equalsName`).
  - Read-only: opens no write transaction and writes nothing to Neo4j or LMDB.

### Decision 3: Pure comparison & presentation helpers in `src/lib/explorerAdvanced.js`

Extending `src/lib/explorerAdvanced.js` (already aliased `@tapestry/explorerAdvanced`):
- `diffJson(left, right)` and `deepEqual(a, b)`: strict structural comparison across objects, arrays, and primitives without coalescing types, key order irrelevant on objects, array order significant. Missing keys emit one row with `set: false` so the UI prints `WORDS.X83` (`"Not set"`).
- `storedPlaceName(index, total, WORDS)`: `X205[0]`, `X206[index]` for two tags, `"json tag node {i} of {n}"` for 3+.
- `storedBuildLine(holds, builtAt, WORDS)`: formats ISO or epoch dates in UTC (`"16 Nov 2026, 07:23 UTC"`) and emits `RA10`, `RA11`, or `RA12`.
- `storedReasonsOf(check, checksAnswer, WORDS, reasonsOf)`: delegates to `explorerWord.reasonsOf` and specializes missing root `graphContext` (`RS3` with `name === 'graphContext'`) to `RA4` (`"graphContext is missing."`).
- `comparedPairsOf(places, WORDS)`: builds `RA14` for `< 2` places holding JSON, or all `(i < j)` pairs with `X208` titles, `RA13` summaries, `diffs` (first 20 capped in UI via `DIFF_LIMIT = 20`), and `RA15` notes when differing pairs include `Tapestry JSON`.
- `viewerLines(text)`: normalizes newlines and returns line strings with 1-based numbers for the read-only viewer without truncation.

### Decision 4: Independent UI cards, inline viewer, and CSS tokens

- New component `ui/src/pages/explorer/StoredJsonTab.jsx` issues three independent `readAnswer('/api/tapestry/graph/describe-stored-json', ...)` calls (`json-tags`, `tapestry-value`, `tapestry-json`) with independent retry counters, handling `401`/`403` via `onReadStatus` and `404 unknown-node` via `<NoNode>`.
- Viewer open/close state and `Show all {n}` expansion state stay in React component state (never in the URL, per `B24`). Opening a viewer adds `.explorer-stored-card-open` (`grid-column: 1 / -1`) so the card spans full row width.
- `"Compared"` is a hand-built card styled with `.explorer-card` and design tokens (per the design guide's rule for cards holding tables) rather than mounting `<Card>`.
- All CSS rules under `.explorer` in `ui/src/pages/explorer/explorer.css` use design tokens exclusively with zero motion/transitions.

### Decision 5: Design words & catalog updates

- `src/lib/explorerWords.js` adds verbatim `RA1`–`RA15`, `AN8`, `L7`, `L15`, `X46`, `X47`, `X205`–`X211`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`, and `test/tapestry-explorer-wiring.test.js` register `graph describe-stored-json`.

## Consequences

- Word Advanced views cleanly switch between `"Neo4j properties"` (`?advanced=properties`) and `"Stored JSON"` (`?advanced=stored`) with intact routes and breadcrumbs.
- Independent fetches per storage place isolate Neo4j errors (`X47`) from Tapestry LMDB errors (`X46`), preserve partial visibility, and allow targeted retries.
- Strict equality checks and per-place schema evaluation guarantee honest inspection without cross-place assumptions (`RA1`, `D55`).
- Catalog count increases by 1 read operation (`37` Graph reads, `101` total in catalog).
- **Firmware reinstall required?** No.
