# Review: Story 4 — Links by key in a word

**Reviewer:** Executor (acting as Reviewer)
**Date:** 2026-12-13

**Safety.** All verification ran stack-free against `cypherGraphFake.js`, `graphFake.js`, and `jsxRender.js` (no live container touched; `~/.tapestry/lmdb` confirmed absent).

## Quality gates (run by reviewer)

- [x] **Backend & catalog suites:**
  - `test/operations/graph/list-node-links.test.js`: 8 passed, 0 failed (`LL1`–`LL8`)
  - `test/operations/graph/list-node-fields.test.js`: 11 passed, 0 failed (`LF1`–`LF11`)
  - `test/operations/catalog-counts.test.js`: 15 passed, 0 failed (`CC1`–`CC15`)
  - `test/operations/graph/loops-sweep.test.js`: passed, 0 failed (`SW1`–`SW36`, `sw37-links`)
  - `test/operations/help-matches-answers.test.js`: 24 passed, 0 failed (`HM1`–`HM24`)
  - `test/operations/reads.test.js`: 21 passed, 0 failed (`RC1`–`RC21`)
- [x] **Explorer lib, UI, token, wiring & concept suites:**
  - `test/tapestry-explorer-links-lib.test.js`: 8 passed, 0 failed (`EL1`–`EL8`)
  - `test/tapestry-explorer-links.test.js`: 10 passed, 0 failed (`LP1`–`LP10`)
  - `test/tapestry-explorer-fields-lib.test.js`: passed, 0 failed
  - `test/tapestry-explorer-fields.test.js`: passed, 0 failed
  - `test/tapestry-explorer-word-lib.test.js`: passed, 0 failed
  - `test/tapestry-explorer-word.test.js`: passed, 0 failed
  - `test/tapestry-explorer-wiring.test.js`: 11 passed, 0 failed (`S1`–`S7`)
  - `test/tapestry-explorer-tokens.test.js`: 9 passed, 0 failed (`T1`–`T9`)
  - `test/tapestry-explorer-lib.test.js`: 8 passed, 0 failed (`L1`, `W1`–`W5`, `C1`–`C2`)
  - `test/tapestry-explorer-trail-lib.test.js`, `trail`, `word-relationships-lib`, `word-relationships`, `relationship-lib`, `relationship`, `concept-lib`, `concept`: all passed, 0 failed
- [x] **Gate integrity:** `test/stack-free-npm-test.test.js`: passed (`G2` skipped offline; `G5` green).
- [x] **UI production build:** `npm --prefix ui run build` succeeded, resolving `@tapestry/explorerLinks`.
- [x] **harness-lint:** `bash scripts/harness-lint.sh` reported `harness-lint: clean (0 violations)`.

## Spec & ADR adherence

- [x] **AC1 (`R3-WordLinkValues`, `D35`, `B12`):** `WordFields.jsx` renders whole-value and list-item `tapestry:<key>` links as clickable target links via `useTrailLinks` (adding a trail step without `from=`), showing target name / worked-out name or cut 8-char mono key (`LP1`).
- [x] **AC2 (`R3-WordLinksText`, `D40`, `AN9`):** `parseTextLinks` parses Markdown inline, angle-bracket, reference, and autolink `tapestry:` links while ignoring code spans and fenced code blocks; links render their own `words`, set `AN9` `aria-label` when distinct from target name, and open a focus/hover tooltip hint dismissible via `Escape` (`EL4`, `EL6`, `LL3`, `LP2`).
- [x] **AC3 (`X144`):** Dead value/text links become plain text (`8chars…` mono or `words`) under `"Names a node this graph does not hold."` only after `list-node-links` answers (`EL8`, `LP3`).
- [x] **AC4 (`X142`, `X143`):** `list-node-fields` reports `enumerated` strictly for top-level properties receiving `ENUMERATES` from a concept's `:Superset` (excluding `:JSONSchema` and ordinary `:Set` edges); `WordFields` renders `X142` for plain text, `X143` for outside targets, and no caption for elements (`LF11`, `EL7`, `EL8`, `LP4`).
- [x] **AC5 & AC6 (`B34`, no-op):** Validation marks and tiers stay unchanged (`LP5`); unlinked words send zero `list-node-links` calls (`LP9`); reading renders `X145` without `X144` (`LP6`); failed read keeps clickable `X41` links under `FailurePanel` strip (`X43` + `X33` retry repeating only `list-node-links`, `LP7`); `401`/`403` forward to `onReadStatus` (`LP8`).

## Concept-graph & house-rules integrity

- [x] Zero protected firmware/rulebook files modified; zero hardcoded pubkeys or 64-char hex literals (`LL7`).
- [x] Pure CJS `src/lib/explorerLinks.js` has zero `require`/`import` (`EL1`); `list-node-links.js` reuses `_word.js` (`wordOf`, `sectionsOf`, `storedJsonOf`) and `_walk.conceptsOf`.
- [x] CSS rules under `.explorer` and `:root[data-appearance="dark"] .explorer` use tokens only with zero motion (`T8`, `LP10`).

## Findings

### Blocking
- None.

### Non-blocking
- None.

## Verdict
**PASS**
