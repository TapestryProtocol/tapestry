# Review: Story 5 — A word's Relationships tab

**Reviewer:** Executor (acting as Reviewer)
**Date:** 2026-12-12
**Diff:** `git diff d2cf465f0...fdcf206b1` (commit `fdcf206b1`)

**Safety.** Full `npm test` was not run against the local instance; every test ran stack-free against `cypherGraphFake.js` and `jsxRender.js`, and `~/.tapestry/lmdb` remained absent.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped stack-free suites (all passed, 0 failures at commit `fdcf206b1`):**
  - `test/operations/graph/list-node-relationships.test.js`: 7 passed, 0 failed (`NR1`–`NR7`)
  - `test/tapestry-explorer-word-relationships-lib.test.js`: 6 passed, 0 failed (`WRL1`–`WRL6`)
  - `test/tapestry-explorer-word-relationships.test.js`: 10 passed, 0 failed (`WRP1`–`WRP10`)
  - `test/tapestry-explorer-wiring.test.js`: 11 passed, 0 failed (`S2`–`S7`)
  - `test/tapestry-explorer-tokens.test.js`: 9 passed, 0 failed (`T1`–`T9`)
  - `test/tapestry-explorer-lib.test.js`: 8 passed, 0 failed (`L1`, `W1`–`W5`, `C1`–`C2`)
  - `test/tapestry-explorer-word.test.js`: 18 passed, 0 failed (`WP1`–`WP18`)
  - `test/tapestry-explorer-word-lib.test.js`: 27 passed, 0 failed (`WL1`–`WL24`)
  - `test/tapestry-explorer-fields.test.js`: 16 passed, 0 failed (`WF1`–`WF16`)
  - `test/tapestry-explorer-trail-lib.test.js`: 17 passed, 0 failed (`TA1`–`TA3`, `TL1`–`TL14`)
  - `test/tapestry-explorer-trail.test.js`: 16 passed, 0 failed (`TR0`–`TR15`)
  - `test/operations/catalog-counts.test.js`: 15 passed, 0 failed (`CC1`–`CC15`)
  - `test/operations/help-matches-answers.test.js`: 24 passed, 0 failed (`HM15`–`HM24`)
  - `test/operations/graph/loops-sweep.test.js`: 36 passed, 0 failed (`SW1`–`SW35`, `SW24`)
  - `test/stack-free-npm-test.test.js`: 6 passed, 0 failed, 1 skipped (`G2` live stack unreachable; `G5` green)
- [x] **UI production build:** `npm --prefix ui run build` succeeded (`3987 modules transformed. built in 9.00s`), resolving `@tapestry/explorerWordRelationships`.
- [x] **harness-lint:** `bash scripts/harness-lint.sh` reported `harness-lint: clean (0 violations)`.
- [ ] **Live Playwright / live instance trial:** not run on this host (live container untouched per host safety rules).

## Spec adherence

- [x] **Every acceptance criterion has passing tests (`WRP1`–`WRP10`, `WRL1`–`WRL6`, `NR1`–`NR7`, `SW35`).**
  - AC-1 (Word tabs `L4`/`X126`, Overview preserved with zero relationships reads, history Back/Forward, `?from=`/`?route=`): `WRP1`, `WRP2`, `WRL1`, `WRL2`.
  - AC-2 (Two tables `X138`, no sort buttons or per-table filter boxes, self-loop once under `From this word`, mono plain types, word links via `useTrailLinks` + worked-out names `W7`/`X84`, all 16 specific `"Its kind"` terms, independent 25-row paging `L20`/`X71`/`X72`/`X75`/`X76`): `NR2`, `NR4`, `NR5`, `WRL3`–`WRL6`, `WRP3`, `WRP4`, `WRP6`.
  - AC-3 (`HAS_TAG` & `AUTHORS` excluded, `X139` singular/plural/0/commas, optional `X140`, no author identity): `NR2`, `WRL6`, `WRP3`, `WRP4`, `WRP7`.
  - AC-4 (Shared type filter opening all pressed including `HAS_ELEMENT`, no `X114`, reset pages to 1, URL restore, all-unpressed `?type=`): `NR4`, `WRL4`, `WRP3`, `WRP5`.
  - AC-5 (Empty states `CP8` + `X141`, `L21`, `X115`): `WRL5`, `WRP3`, `WRP5`, `WRP7`.
  - AC-6 (Designed states `X85` initial reading over `Skeleton`, `X43` + `X33` retry, `X77` later-read total, `X35` + `X33` later-read strip, `401`/`403` to `onReadStatus`, token-only zero-motion CSS): `WRL5`, `WRP8`–`WRP10`, `T8`.
- [x] No behavior outside story & ADR `0002` scope added.

## ADR adherence

- [x] **Files match ADR `0002` Implementation notes:**
  - Server read & docs: `src/operations/catalog/graph/list-node-relationships.js`, `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`.
  - Pure modules: `src/lib/explorerAddress.js`, `src/lib/explorerTrail.js`, `src/lib/explorerWords.js`, `src/lib/explorerWordRelationships.js` (plain CJS, zero `require`/`import`).
  - UI & wiring: `ui/vite.config.js`, `ui/src/pages/explorer/useTrail.js`, `WordTabs.jsx`, `WordOverview.jsx`, `WordPage.jsx`, `explorerRoutes.jsx`, `WordRelationships.jsx`, `explorer.css`.
- [x] No new dependencies introduced.

## Concept-graph integrity

- [x] Handles remain in `kind:pubkey:slug` form (`firmwareUuid('tapestry')` via `_concepts.js`; `installedFirmware.rel()` for core wiring edge types).
- [x] No concept definitions changed; no firmware reinstall required.
- [x] No hardcoded pubkeys or 64-character hex literals in any implementation file (`S4`, `NR6`).

## Things tests can't catch

- [x] **Pre-PASS review bug fixed in `ui/src/pages/explorer/WordRelationships.jsx`:** the initial draft converted `URLSearchParams` through `Object.fromEntries(...)` before calling `readPage`, which would have comma-joined multi-value `types` parameters in `new URLSearchParams(query)`. Fixed cleanly by passing `new URLSearchParams(requestQuery)` directly to `readPage`, and passing `{ replace: true }` when updating view search params to match `useTableView.js`.
- [x] **Bounded neighbor classification:** `classifyNeighbors` in `list-node-relationships.js:116` runs `_walk.conceptsOf` and core wiring checks strictly on the `<= 2 * limit` distinct neighbor keys present on the returned direction pages (`NR6` verified with `limit=5` over a 120-edge hub).
- [x] **Race safety & staleness:** `WordRelationships.jsx:173-209` guards async completions with a `live` cancellation flag, and `WordPage.jsx:117` rewrites invalid `from` on `location.pathname` keeping `route`, `type`, `outPage`, `inPage`, and `state`.
- [x] **Secrets / debug / commented-out code:** none present in `git diff d2cf465f0...fdcf206b1`.

## House rules check

- [x] Concept Graph API authority & Explorer boundaries (`S4`, `S7`, `WP18`, `T8`, `TR14`, `TR15`) satisfied.
- [x] No new lint, typecheck, or build tooling introduced.

## Product-guide adherence

- [x] `W1`/`W2`/`S7`/`WRL2` confirm all shown copy (`CP8`, `X126`, `X138`–`X141`, `L21`, `FILLS.wordRelationships`) matches `tapestry-explorer-design-words.md` verbatim.
- [x] `explorer.css` rules sit under `.explorer`, use design tokens only, set `var(--font-weight-semibold)` where weighted (`TR15`), and introduce zero color literals or motion (`T8`, `WRP10`).

## Findings

### Blocking
- None.

### Non-blocking
- None.

### Harness friction
- None.

## Verdict
**PASS**
