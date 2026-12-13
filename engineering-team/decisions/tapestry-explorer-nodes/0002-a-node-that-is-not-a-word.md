# ADR 0002: A node that is not a word: non-word describe, batched key lookup, and non-word shells

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md`

## Context

Queue story 15 opens dedicated Explorer pages at `/explorer/node/{key}` for four non-word kinds listed in the Nodes table: tag nodes (`:NostrEventTag`), change entries (`:GraphChange`), person nodes (`:NostrUser`), and placeholders (`PLACEHOLDER` by check-brain R1).

### What the Explorer currently has

1. **Word shell (`WordPage.jsx`):** Calls `graph list-validation-nodes` for `/explorer/node/:key`. That operation filters out `:GraphChange` (returning `404 unknown-node`) and returns `concepts: []` for other unconceptualized nodes (`outcome === 'not-word'`), which previously caused `WordPage` to render `<NotFound title={nodeName} />`.
2. **Nodes table (`NodesTable.jsx`):** Links only `row.kind === 'word'`; non-word kinds (`tag-node`, `change-entry`, `person-node`, `placeholder`, `outside`) render as plain text.
3. **Trail (`explorerTrail.js`):** Rule F (`ruleF(page, place)`) already resolves `{ kind: 'node', place: null }` to `[{ table: 'nodes' }]`, producing `Whole graph › Nodes › {workedOutName}` when a node page opens without a `?route=` parameter.
4. **Relationship reads (`list-relationships.js`):** Already supports `node` (excluding `:GraphChange`), optional `type`, `direction` (`in | out | both`), `pov`, `limit`, and keyset `cursor`.

## Options considered

### Option A: Two focused reads (`graph describe-non-word` and `graph lookup-nodes`), reusing `graph list-relationships`, inside the `/explorer/node/:key` route shell

- **`graph describe-non-word`:** Answers `{ node, kind, workedOutName, pov, tag?, change?, person?, placeholder? }` for any `:TapestryNode` (including `:GraphChange`), returning `'word'` or `'outside'` cleanly when not one of the four P10/B20 non-word kinds.
- **`graph lookup-nodes`:** Batched key lookup (`UNWIND $keys`) returning `{ tapestryKey, exists, name, workedOutName, kind }` for a change entry's `"Nodes it touched"` list so N keys resolve in a single request instead of N `resolve` round-trips.
- **`WordPage.jsx` dispatch:** Keeps `list-validation-nodes` as the fast path for words; when `outcome === 'not-word'` OR (`outcome === 'not-found'` and the param matches `UUID`), queries `describe-non-word` and mounts the shared non-word shell when `isNonWordKind(kind)` holds.
- **Pros:** Zero change to `list-validation-nodes` (leaving every existing word test untouched), single round-trip per change entry's touched keys, and exact worked-out-name parity with `list-nodes`.
- **Cons:** Adds two catalog reads and a fallback hop when opening a non-word URL directly.

### Option B: Extend `list-validation-nodes` to return `:GraphChange` and kind-specific payloads

- **Cons:** Mixes `:GraphChange` into a word validation contract (`list-validation-nodes` throws `unknown-node` for change entries by existing spec), swells every word read with non-word branches, and breaks existing contracts/tests.

## Decision

We chose **Option A**.

### Decision 1: `graph describe-non-word` (`src/operations/catalog/graph/describe-non-word.js`)

- `kind: 'read'`, `access: 'owner-and-admins'`, inputs `{ node: keyInput(...), pov: R.POV_INPUT }`.
- Matches `(n:TapestryNode {tapestryKey: $key})` WITHOUT excluding `:GraphChange`; throws `unknown-node` (`404`) when absent.
- Classifies `n` using the exact same rules as `list-nodes.js`:
  1. `n:NostrEventTag` -> `'tag-node'`
  2. `n:GraphChange` -> `'change-entry'`
  3. `n:NostrUser` -> `'person-node'`
  4. `PLACEHOLDER` (`src/operations/brain-rules/r1.js`) -> `'placeholder'`
  5. Else checks `conceptsOf(read, [key])`: `concepts.length > 0 ? 'word' : 'outside'`.
- Returns `{ node, kind, workedOutName, pov, tag?, change?, person?, placeholder? }`:
  - `'tag-node'`: finds owning node `(o:TapestryNode)-[:HAS_TAG]->(n)` and returns `tag: { type, value, belongsTo }`. Note `value` is normalized as string (or `null` when absent).
  - `'change-entry'`: returns `change: { at, date, byRole, operation, keys, changes, batch, ruling }` (note: omits `byPubkey` from the Explorer response since person identity is not shown).
  - `'person-node'`: returns `person: { pubkeyPrefix }` (at most the first 8 characters so full pubkeys are not exposed needlessly beyond what `W7` and `X166` need).
  - `'placeholder'`: finds pointing concept header `(h:TapestryNode)-[:REFERENCES]->(n)` where `h:ConceptHeader OR h:ListHeader` (`ORDER BY h.tapestryKey LIMIT 1`) and returns `placeholder: { address, header }`.
- Reuses `MONTHS` and `W7` from `src/lib/explorerWords.js` (via a shared non-word helper `src/lib/explorerNonWord.js` / server formatting helper) so date and worked-out-name formatting match `list-nodes.js` character-for-character.

### Decision 2: `graph lookup-nodes` (`src/operations/catalog/graph/lookup-nodes.js`)

- `kind: 'read'`, `access: 'owner-and-admins'`, inputs `{ nodes: array of 1..100 tapestryKeys, pov: R.POV_INPUT }`.
- Deduplicates requested keys while preserving order, looks up all matching `:TapestryNode` nodes (excluding `:GraphChange`) in a single `UNWIND $keys` query (respecting PoV when not `'everyone'`), resolves worked-out names for non-word nodes that lack a name of their own (`tag-node`, `person-node`, `placeholder`), and returns `{ pov, nodes: [{ tapestryKey, exists, name, workedOutName, kind }] }`.

### Decision 3: Catalog & Skill Count Update

- Adds 2 read operations to `graph` (`describe-non-word`, `lookup-nodes`), updating `docs/GRAPH_OPERATIONS_CATALOG.md` (`95 operations`, `Graph reads (31)`) and `clients/cli/skill/SKILL.md`.

### Decision 4: Pure CJS Logic (`src/lib/explorerNonWord.js`) and Words (`src/lib/explorerWords.js`)

- `src/lib/explorerWords.js` adds verbatim `K21`–`K24`, `NW1`–`NW7`, `X162`–`X167` (`X70` is already defined), and `FILLS` entries `thisNode`, `touchedNodes`, `nodeRelationships`.
- `src/lib/explorerNonWord.js` (`@tapestry/explorerNonWord` alias in `ui/vite.config.js`) holds pure helpers for non-word kind classification, head sentence/kind resolution, 300-char tag value truncation, `Who` role mapping, 8-char pubkey/address truncation, change-entry row normalization for the `"What changed"` table, and `list-relationships` query configuration (`HAS_TAG` `in`, `FOLLOWS` `both`, `REFERENCES` `in`).

### Decision 5: UI Shell, Overview, Relationships, and Nodes Table Links

- `WordPage.jsx`: Falls through from `list-validation-nodes` to `describe-non-word` when `outcome === 'not-word'` or `outcome === 'not-found'` (for valid UUID keys). Reports `here({ key: nodeKey, name: d.workedOutName, place: null })` so the trail reads `Whole graph › Nodes › {workedOutName}` (B13 rule f). Preserves existing `<NotFound title={nodeName} />` behavior when `kind === 'outside'`.
- `NonWordPage.jsx` (and delegates from `WordOverview.jsx` / `WordRelationships.jsx`): Renders the shared head (`KindLine`, `<h1>` worked-out name, `X84` caption, `NW1`–`NW5`), `WordTabs` (or standalone plain-text `Advanced` on `change-entry`, redirecting `/relationships` on a change entry back to `/explorer/node/{key}`), the four Overview field cards, `Nodes it touched` with batched `lookup-nodes` states (`X145`, `X41`, `X43` + `X33`, `X165`), the `"What changed"` table, and cursor-paged `Relationships` via `graph list-relationships`.
- `NodesTable.jsx`: Links rows with `row.kind === 'word' || isNonWordKind(row.kind)` to `/explorer/node/{key}` (`route: false`); keeps `outside` rows plain text.

## Consequences

- Tag nodes, change entries, person nodes, and placeholders each have a live, linkable, reload-safe Explorer page matching P10/B20 and the R3 wireframes.
- `test/tapestry-explorer-word.test.js` (`WP3`) and `test/tapestry-explorer-fields.test.js` (`WF15`) remain green once their mock fetch responders answer `describe-non-word` (`outside` for unlabelled `tag-node`, `404` for `missing` / `change-entry`).
- `test/tapestry-explorer-nodes.test.js` (`NP7`) and `test/tapestry-explorer-word-relationships.test.js` (`WRP4`) update to expect links for the four Story 15 kinds while keeping `outside` plain text for Story 16.
