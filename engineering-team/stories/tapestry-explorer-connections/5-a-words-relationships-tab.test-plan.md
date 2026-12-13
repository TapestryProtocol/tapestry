# Test Plan: Story 5 — A word's Relationships tab

**Story:** `engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-connections/0002-a-words-relationships-tab.md`
**Date:** 2026-12-12

## Coverage map

Three new stack-free suites and four updated suites cover every acceptance criterion and invariant:
- `test/operations/graph/list-node-relationships.test.js` (`NR1`–`NR7`) — server read operation, exclusions (`HAS_TAG`, `AUTHORS`), self-loops, POV filtering, deterministic sort, independent server paging, all 16 neighbor kinds, bounded classification, catalog/skill/CLI parity.
- `test/tapestry-explorer-word-relationships-lib.test.js` (`WRL1`–`WRL6`) — pure CJS helper `src/lib/explorerWordRelationships.js`, extended `explorerAddress.js` and `explorerTrail.js` node tabs, `explorerWords.js` additions verified verbatim against `product-team/guides/tapestry-explorer-design-words.md`.
- `test/tapestry-explorer-word-relationships.test.js` (`WRP1`–`WRP10`) — full UI rendering through `explorerRoutes.jsx` and `jsxRender.js` (tabs, history, `?from=`/`?route=`, Rover check figure, self-loops, links, 16 kinds, shared type filter, independent 25-row paging + `X76` >40 pages, empty/loading/error/later-read/auth states, source/CSS boundaries).
- Guard & sweep updates: `test/registry.js`, `test/tapestry-explorer-wiring.test.js` (`S2`, `S4`), `test/operations/catalog-counts.test.js` (`CC7` via `GUARDED`), `test/operations/graph/loops-sweep.test.js` (`SW24` + `SW35`).

| Criterion / Decision | Tests | Level |
|---|---|---|
| AC-1: Word page's tab row & addresses (`L4`, `X126`, `X84`, `B24`, `B35`) | `WRP1`, `WRP2`, `WRL1`, `WRL2` | render, unit |
| AC-2: Two tables, 3 columns (`X138`), self-loops, mono plain types, word links + worked names (`W7`/`X84`), 16 `"Its kind"` values (`Q1`), independent 25-row paging (`L20`, `X71`, `X72`, `X75`, `X76`) | `NR2`, `NR3`, `NR4`, `NR5`, `WRL3`, `WRL4`, `WRL5`, `WRL6`, `WRP3`, `WRP4`, `WRP6` | operation, unit, render |
| AC-3: Excluding `HAS_TAG`/`AUTHORS`, `X139` tag count (`0`/singular/plural/commas), `X140` author note, no author identity | `NR2`, `WRL6`, `WRP3`, `WRP4`, `WRP7` | operation, unit, render |
| AC-4: Shared type filter (`B8`, `B26`), all pressed on open including `HAS_ELEMENT`, no `X114`, reset pages to 1, URL restore | `NR4`, `WRL4`, `WRP3`, `WRP5` | operation, unit, render |
| AC-5: Empty states (`CP8` + `X141` when 0 total; `L21` when direction empty; `X115` when chosen types empty) | `NR2`, `WRL5`, `WRP3`, `WRP5`, `WRP7` | operation, unit, render |
| AC-6: Designed states (`X85` reading over skeleton, `X43`/`X33` initial error, `X77` later-read total, `X35`/`X33` later-read error, `401`/`403` to gate, token-only & no motion CSS) | `WRL5`, `WRP8`, `WRP9`, `WRP10` | unit, render, CSS |
| ADR Decision 1: Bounded `list-node-relationships` + catalog + CLI skill + loops sweep | `NR1`–`NR7`, `CC7`, `SW24`, `SW35`, `S4` | operation, static, sweep |
| ADR Decision 2: Nested `node/:key` routes + trail `nodeTab` / `addressOf` / `tabTo` integration | `WRL1`, `WRP1`, `WRP2`, `WRP4` | unit, render |
| ADR Decision 3 & 5: Pure module `explorerWordRelationships.js` + Vite alias + `explorerWords.js` | `WRL1`–`WRL6`, `S2`, `S7` | unit, static |

## Names this plan fixes

1. **Server read (`src/operations/catalog/graph/list-node-relationships.js`):**
   - `GET /api/tapestry/graph/list-node-relationships`, `access: 'owner-and-admins'`.
   - Inputs: `node` (required `KEY_PATTERN`), `types` (optional array of `TYPE_PATTERN`, `maxItems: 200`), `outOffset` (int `>= 0`, default `0`), `inOffset` (int `>= 0`, default `0`), `limit` (int `1..200`, default `25`), `pov` (`R.POV_INPUT`).
   - Refusals: `[UNKNOWN_NODE, R.UNKNOWN_POV]`.
   - Data shape: `{ node, pov, types: [{ type, count, out, in }], tagCount, hasAuthor, out, in }`, where `out` and `in` each have `{ total, matched, offset, relationships }` and each relationship item has `{ type, direction, from, to, node: { ...R.NODE, workedOutName, kind, isWord } }`.
   - `kind` values: `'concept-header'`, `'superset'`, `'json-schema'`, `'primary-property'`, `'set-of-properties'`, `'property-tree-graph'`, `'concept-graph'`, `'core-nodes-graph'`, `'set'`, `'property'`, `'tapestry'`, `'word'` (`isWord: true`); `'placeholder'`, `'person-node'`, `'outside'`, `'tag-node'` (`isWord: false`).
2. **Addresses & trail (`src/lib/explorerAddress.js`, `src/lib/explorerTrail.js`, `ui/src/pages/explorer/useTrail.js`):**
   - `NODE_TABS = ['overview', 'relationships']`.
   - `nodePath(key, from, tab)`: `/explorer/node/{key}` or `/explorer/node/{key}/{tab}`, appending `?from={from}` when `from` is a non-empty string.
   - `pageOf(pathname, search)`: returns `{ kind: 'node', key, tab, from, route }` with `tab: 'relationships'` on `/explorer/node/{key}/relationships` and `tab: null` on `/explorer/node/{key}`.
   - `tabTo(page, tab)`: handles both `page.kind === 'concept'` and `page.kind === 'node'`, keeping `from` and `route`.
   - `useTrailLinks().nodeTab(tab, nodeKey, from)`: returns tab destination preserving route (`rule g`).
3. **Pure helpers (`src/lib/explorerWordRelationships.js`):**
   - `PAGE_SIZE = 25`, `GO_TO_FROM = 41`, `NEIGHBOR_KINDS`, `kindLabel(kind, WORDS)`, `readRelView(params)`, `withRelView(params, view)`, `toggleRelType(view, type, allTypes)`, `settleRelView(view, answer)`, `requestOf(nodeKey, view)`, `tableState(direction, bucket, view, reading, asked, WORDS)`, `tagFooterLines(tagCount, hasAuthor, WORDS)`, `neighborName(node)`.
4. **Words (`src/lib/explorerWords.js`):**
   - `WORDS.CP8`, `WORDS.X126`, `WORDS.X138`, `WORDS.X139`, `WORDS.X140`, `WORDS.X141`, `WORDS.L21`, `FILLS.wordRelationships = "this word's relationships"`.
5. **UI pieces (`ui/src/pages/explorer/`):**
   - `WordTabs.jsx`, `WordOverview.jsx`, `WordRelationships.jsx`, updated `WordPage.jsx`, `explorerRoutes.jsx`, `useTrail.js`, `explorer.css` (`.explorer-tab-plain`, `.explorer-word-rel-*`).

## Edge cases

- [x] Missing, malformed, unknown, or `GraphChange` `node` key -> `400 invalid-input` / `404 unknown-node` (`NR1`).
- [x] Invalid `types`, `limit`, `outOffset`, `inOffset`, or unknown query param (`NR1`); past-end offset clamped to last valid page (`NR4`).
- [x] Self-loop `(x)-[r]->(x)` counted once under `out` only and never duplicated under `in` (`NR2`, `SW35`, `WRP4`).
- [x] `tagCount` = `0`, `1`, `4`, `1,234` and `hasAuthor` = `true`/`false` (`NR2`, `WRL6`, `WRP3`, `WRP4`).
- [x] Concurrent/out-of-order `list-node-relationships` reads or unpressing all types via `?type=` (`WRL4`, `WRP5`, `WRP9`).
- [x] Invalid `?from=` on `/explorer/node/{key}/relationships?from=bad&type=T&outPage=2&route=...` rewrites `from` alone with `replace` (`WRP2`).
- [x] Loops in class thread (`SW35` across the six loop structures).
- [x] Opening `/explorer/node/{key}` (`Overview`) sends zero `list-node-relationships` reads (`WRP1`).

## Test infrastructure

- Runner: Node built-in runner (`test/registry.js` + `test/operations.test.js` expansion).
- Graph engine: Stack-free `test/helpers/operationsHarness.js` with `test/helpers/cypherGraphFake.js` (`engine: 'cypher'`).
- UI renderer: Stack-free `test/helpers/jsxRender.js` with stand-in history router and `TrailContext`.
- Words source: `product-team/guides/tapestry-explorer-design-words.md` read dynamically at test runtime.

## How to run

```
node test/operations/graph/list-node-relationships.test.js
node test/tapestry-explorer-word-relationships-lib.test.js
node test/tapestry-explorer-word-relationships.test.js
node test/tapestry-explorer-wiring.test.js
node test/operations/catalog-counts.test.js
node test/operations/graph/loops-sweep.test.js
```

## Verification

The new and updated tests fail only for the missing Phase 4 implementation. Confirmed on 2026-12-12 at commit `3a4eaf26f`:

- `node test/operations/graph/list-node-relationships.test.js`: `0 passed, 7 failed` (`src/operations/catalog/graph/list-node-relationships.js does not exist yet`).
- `node test/tapestry-explorer-word-relationships-lib.test.js`: `0 passed, 6 failed` (`src/lib/explorerWordRelationships.js` and `WORDS` entries / `FILLS.wordRelationships` missing).
- `node test/tapestry-explorer-word-relationships.test.js`: `0 passed, 10 failed` (`WordTabs.jsx`, `WordOverview.jsx`, `WordRelationships.jsx` do not exist yet).
- `node test/tapestry-explorer-wiring.test.js`: `9 passed, 2 failed` (missing `@tapestry/explorerWordRelationships` alias/CommonJS include in `S2`, and unreferenced `/api/tapestry/graph/list-node-relationships` in `S4`).
- `node test/operations/catalog-counts.test.js`: `14 passed, 1 failed` (`CC7`: catalog lacks `list-node-relationships` row and bullet).
- `node test/operations/graph/loops-sweep.test.js`: `34 passed, 2 failed` (`SW35` 404 on unimplemented route; `SW24` missing `list-node-relationships.js`).

Existing untouched suites verified green after Phase 3 edits: `tapestry-explorer-word.test.js` (`18 passed, 0 failed`), `tapestry-explorer-fields.test.js` (`16 passed, 0 failed`), `tapestry-explorer-trail-lib.test.js` (`17 passed, 0 failed`), `tapestry-explorer-trail.test.js` (`16 passed, 0 failed`), and `stack-free-npm-test.test.js` (`G5` green: `6 passed, 0 failed, 1 skipped` on offline G2).
