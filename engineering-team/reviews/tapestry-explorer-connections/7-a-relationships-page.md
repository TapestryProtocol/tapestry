# Review: Story 7 — A relationship's page

**Reviewer:** Executor (acting as Reviewer)
**Date:** 2026-12-13

**Safety.** All verification ran stack-free against `cypherGraphFake.js`, `graphFake.js`, and `jsxRender.js` (no live container touched; `~/.tapestry/lmdb` confirmed absent).

## Quality gates (run by reviewer)

- [x] **Relationship & backend suites:**
  - `test/operations/graph/describe-relationship.test.js`: 8 passed, 0 failed (`DR1`–`DR8`)
  - `test/operations/graph/find-relationship-record.test.js`: 8 passed, 0 failed (`FR1`–`FR8`)
  - `test/operations/graph/list-validation-nodes.test.js`: 12 passed, 0 failed (`VN1`–`VN12`)
  - `test/operations/graph/check-node.test.js`: 22 passed, 0 failed (`CK1`–`CK22`)
  - `test/operations/graph/list-node-relationships.test.js`: passed, 0 failed
  - `test/operations/graph/list-concept-relationships.test.js`: passed, 0 failed
  - `test/operations/catalog-counts.test.js`: passed, 0 failed
  - `test/operations/graph/loops-sweep.test.js`: passed, 0 failed (`SW1`–`SW36`, `SW24`)
  - `test/operations/help-matches-answers.test.js`: 24 passed, 0 failed (`HM1`–`HM24`)
  - `test/operations/reads.test.js`: 21 passed, 0 failed (`RC1`–`RC21`)
- [x] **Explorer lib, UI, token, wiring & concept suites:**
  - `test/tapestry-explorer-relationship-lib.test.js`: 7 passed, 0 failed (`RL1`–`RL12`)
  - `test/tapestry-explorer-relationship.test.js`: 11 passed, 0 failed (`RP1`–`RP11`)
  - `test/tapestry-explorer-wiring.test.js`: 11 passed, 0 failed (`S1`–`S7`)
  - `test/tapestry-explorer-tokens.test.js`: passed, 0 failed
  - `test/tapestry-explorer-lib.test.js`: 8 passed, 0 failed
  - `test/tapestry-explorer-trail-lib.test.js`: 17 passed, 0 failed
  - `test/tapestry-explorer-trail.test.js`: passed, 0 failed
  - `test/tapestry-explorer-word-lib.test.js`: 27 passed, 0 failed
  - `test/tapestry-explorer-word.test.js`: passed, 0 failed
  - `test/tapestry-explorer-fields-lib.test.js`: passed, 0 failed
  - `test/tapestry-explorer-fields.test.js`: passed, 0 failed
  - `test/tapestry-explorer-word-relationships-lib.test.js`: passed, 0 failed
  - `test/tapestry-explorer-word-relationships.test.js`: passed, 0 failed
  - `test/tapestry-explorer-concept-lib.test.js`: passed, 0 failed
  - `test/tapestry-explorer-concept.test.js`: 29 passed, 0 failed
- [x] **Gate integrity:** `test/stack-free-npm-test.test.js`: 6 passed, 0 failed, 1 skipped (`G2` live stack unreachable; `G5` green).
- [x] **UI production build:** `npm --prefix ui run build` succeeded (`3990 modules transformed`), resolving `@tapestry/explorerRelationship`.
- [x] **harness-lint:** `bash scripts/harness-lint.sh` reported `harness-lint: clean (0 violations)`.

## Spec & ADR adherence

- [x] **AC1 (`R3-Relationship` check figure):** `RelationshipPage.jsx` renders `K20`, `mono` `<h1>` for `data.type`, `RT1`–`RT12` sentence when defined (`sentenceFor`), the `"Relationship"` card (`X159`), and no `"Values of its own"` / `"The word that records it"` row when absent (`RP1`, `RP2`, `RL3`).
- [x] **AC2 (Own properties):** `"Values of its own"` (`X160`) renders sorted own properties (`integer`, `boolean`, `string`, `array`, `object`, `"Not set"` `X83`) when present and disappears when `{}` (`DR5`, `RL4`, `RP3`).
- [x] **AC3 (`R3-RelationshipRecorded`):** Independent `find-relationship-record` read matches tag records (including firmware `CLASS_THREAD_PROPAGATION` slug for `IS_A_SUPERSET_OF`), LMDB Tapestry JSON, and `json` tag fallback scoped strictly to words, picking deterministically by `nameOrder`; UI links `X161` to `/explorer/node/:key` (`FR1`–`FR6`, `RP4`).
- [x] **AC4 (`R3-RelationshipRecord`):** `_word.js` exposes `isRelationshipRecord`; `list-validation-nodes` returns `relationshipRecord`; `_check.js` and `check-node` produce `outcome: 'unchecked', cause: 'no-document'` when holding no JSON document (preserving `fails/no-json` when a `json` tag exists); `explorerWord` and `WordPage` render `K19`, `TL3`, `"Could not be checked"` (`W3[2]`), `RS9`, `RL3`, and no title-fail block (`VN6`, `CK22`, `WL20`, `RL10`–`RL12`, `RP5`).
- [x] **AC5 (Navigation):** `WordRelationships.jsx` and `RelationshipsTable.jsx` link every relationship type cell through `useTrailLinks` (`table: 'relationships'`) to `/explorer/relationship/:type/:from/:to` (`RP6`, `CG20`, `CG27`, `WRP4`).
- [x] **AC6 (Route & Trail):** Unencoded `r-{TYPE}-{from}-{to}` step in `explorerAddress.js`, `explorerTrail.js` (`addressOf`, `linkTo`, `stepLinks`, `dropGone`, `stepLabel`, `ruleF`), `useTrail.js`, and mono step styling in `Trail.jsx` (`RL5`–`RL9`, `RP7`).
- [x] **AC7 (States & boundaries):** `B34` independent reading (`explorer-bar-record`), failed record strip (`Not read` `X40[1]` + `X43` + `X33` retry), page failure, `404` `NotFound` (`X49`) + trail fallback, `401`/`403` forwarding to `onReadStatus`, read-only Cypher statements (`DR7`, `FR7`), `GRAPH_OPERATIONS_CATALOG.md` + `SKILL.md` (`DR8`, `FR8`, `HM23`), token-only zero-motion CSS (`RP8`–`RP11`).

## Concept-graph & house-rules integrity

- [x] Handles stay in `kind:pubkey:slug` / `firmwareUuid` form via `_concepts.js` and `installedFirmware.rel()`.
- [x] Zero protected firmware/rulebook files modified; zero hardcoded pubkeys or 64-char hex literals; pure CJS shared modules in `src/lib/`.
- [x] Read operations (`describe-relationship`, `find-relationship-record`) perform read-only Cypher queries and validate against declared result schemas.

## Findings

### Blocking
- None.

### Non-blocking
- None.

## Verdict
**PASS**
