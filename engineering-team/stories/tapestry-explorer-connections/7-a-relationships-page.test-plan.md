# Test Plan: Story 7 — A relationship's page

**Story:** `engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-connections/0003-a-relationships-page.md`
**Queue story:** 13 (`tapestry-explorer-connections`)

Every test suite in this plan runs **stack-free** (no running Neo4j or Nostr relay required). Operation suites run through `test/helpers/operationsHarness.js` with `engine: 'cypher'` (`test/helpers/cypherEngine.js`); Explorer UI suites render `ui/src/pages/explorer/explorerRoutes.jsx` in Node via `test/helpers/jsxRender.js` and read all strings verbatim at run time from `product-team/guides/tapestry-explorer-design-words.md`.

---

## Names this plan fixes

- **Server operations (`src/operations/catalog/graph/`):**
  - `describe-relationship` (`GET /api/tapestry/graph/describe-relationship`), inputs `type`, `from`, `to`, `pov`; refusal `unknown-relationship` (404) alongside `unknown-node` (404) and `unknown-pov` (400).
  - `find-relationship-record` (`GET /api/tapestry/graph/find-relationship-record`), inputs `type`, `from`, `to`, `pov`; refusals `unknown-node` (404) and `unknown-pov` (400).
  - `list-validation-nodes`: adds `relationshipRecord` (`boolean`) to result schema (`required`) and output.
  - `check-node`: adds `'no-document'` to `CHECK.cause` enum when `relationshipRecord === true`, `stored.missing === true`, and no `json` tag exists.
- **Pure shared modules (`src/lib/`):**
  - `src/lib/explorerRelationship.js` (Vite alias `@tapestry/explorerRelationship`): exports `relationshipOutcome`, `recordOutcome`, `endLabel`, `sentenceFor`, `ownPropertyRows`.
  - `src/lib/explorerAddress.js`: exports `RELATIONSHIP_PATH = '/explorer/relationship'` and `relationshipPath(type, from, to)`; extends `readRoute`/`writeRoute` with `r-{TYPE}-{from}-{to}`; extends `pageOf` for `kind: 'relationship'`.
  - `src/lib/explorerTrail.js`: extends `addressOf`, `sameThing`, `stepLinks`, `dropGone`, `stepLabel`, `ruleF` for `{ relationship }`.
  - `src/lib/explorerWord.js`: adds `RS9: 'RL3'`, `no-document` handling in `reasonsOf`, and `kindLine(concepts, { relationshipRecord })` returning `K19`.
  - `src/lib/explorerWords.js`: adds `K19`, `K20`, `RS9`, `RL3`, `RT1`–`RT12`, `X159`–`X161`, and `FILLS.thisRelationship`, `FILLS.relationshipRecord`.
- **UI modules (`ui/src/pages/explorer/`):**
  - `ui/src/pages/explorer/RelationshipPage.jsx`
  - `ui/src/pages/explorer/explorerRoutes.jsx` route `relationship/:type/:from/:to`

---

## Traceability matrix

| Criterion | Coverage |
|---|---|
| **AC1** Opening from `WordRelationships` / `RelationshipsTable`, address `/explorer/relationship/{TYPE}/{from}/{to}`, `K20` kind line, mono `h1` title | `DR1`–`DR2`, `RL5`–`RL7`, `RP1`, `RP6`, `WRP4`, `CG20`, `CG27` |
| **AC2** Plain rule sentences `RT1`–`RT12`, omitted for `HAS_TAG`, `FOLLOWS`, `AUTHORS`, `CORRESPONDS_TO`, `REFERENCES`, `SOURCED_FROM`, custom types, or non-superset `ENUMERATES` | `DR3`–`DR4`, `RL2`–`RL3`, `RP1`–`RP2` |
| **AC3** Card `"Relationship"` (`X159`) rows `"Relationship type"`, `"From"`, `"To"` with node links; card `"Values of its own"` (`X160`) shown iff properties exist | `DR5`, `RL4`, `RP1`, `RP3` |
| **AC4** Row `"The word that records it"` (`X161`) links to record word when one matches `(type, from, to)`; absent otherwise | `FR1`–`FR6`, `RP1`, `RP4` |
| **AC5** Record word page: `K19` kind line & sentence, `TL3`, `"Could not be checked"` (`W3[2]`), `RS9`, `RL3` when holding no JSON; standard D59 when JSON or `json` tag exists | `VN6`, `VN17`, `CK16`, `RL10`–`RL12`, `RP5` |
| **AC6** No tier line, no `"Seen from"` switch, no tabs, no `"Advanced"`; trail from `from`'s `ruleF` › `"Relationships"` › `{TYPE}` when opened with no route | `DR6`, `RL8`–`RL9`, `RP1`, `RP7` |
| **AC7** Independent `B34` reading / failed / absent / not-found / auth states (`X85`, `X43`, `X33`, `X40[1]`, `X49`, `401`/`403`) in token-only, zero-motion styling | `DR7`–`DR9`, `FR7`–`FR8`, `RL4`, `RP8`–`RP11`, `S2`, `S4`, `T8` |

---

## Test IDs

### Backend operations

1. **`test/operations/graph/describe-relationship.test.js` (`DR1`–`DR9`):**
   - `DR1`: Listed for owner & admins as `GET /api/tapestry/graph/describe-relationship`; `/docs` lists inputs `type`, `from`, `to`, `pov`; CLI matches HTTP output; visitor gets 401, stranger gets 403.
   - `DR2`: Refusals: missing/malformed `type`, `from`, `to`, or `pov` (`400`); unknown or `GraphChange` `from`/`to` (`404 unknown-node` naming the missing end); missing relationship between two existing nodes (`404 unknown-relationship`); unknown `pov` (`400 unknown-pov`); unknown parameter (`400 unknown-input`).
   - `DR3`: `HAS_ELEMENT` (`R3-Relationship`: `superset for the concept of dogs` -> `Rover`), `IS_A_SUPERSET_OF` (`R3-RelationshipRecorded`), core wiring edges (`from.concept` / `to.concept`), `ENUMERATES` superset->property vs superset->JSON Schema vs ordinary-set->property, `HAS_TAG` & custom type.
   - `DR4`: `W7` worked-out name on non-word `to`/`from` endpoints (`tag`, `person`, `placeholder`).
   - `DR5`: Own properties on relationship (`properties(r)`): Neo4j integer conversion, arrays/booleans/strings, `{}` when none, first edge in `elementId` order for parallel edges of same type.
   - `DR6`: `from.place` matches `list-validation-nodes` across element, superset, set, property, concept header, outside (`null`), including over class-thread loops.
   - `DR7`: Result validates strictly against declared result schema; every statement is a read; zero mutations; no 64-char hex literals.
   - `DR8`: `docs/GRAPH_OPERATIONS_CATALOG.md` §1 row & `"At a glance"`, plus `clients/cli/skill/SKILL.md` (`HM23` parity), include `describe-relationship` without pinning numeric counts (`CC4`).

2. **`test/operations/graph/find-relationship-record.test.js` (`FR1`–`FR8`):**
   - `FR1`: Listed as `GET /api/tapestry/graph/find-relationship-record` (`owner-and-admins`), inputs `type`, `from`, `to`, `pov`; 401 visitor, 403 stranger; CLI parity.
   - `FR2`: Refusals: missing/invalid inputs (`400`), unknown/`GraphChange` `from`/`to` (`404 unknown-node`), unknown `pov` (`400 unknown-pov`), unknown param (`400`).
   - `FR3`: Matches real tag-based record carrying `nodeFrom`, `nodeTo`, and `relationshipType` tags with zero JSON document — whether tags store `uuid` or `tapestryKey`, and whether `relationshipType` stores the Neo4j alias (`IS_A_SUPERSET_OF`) or firmware slug (`CLASS_THREAD_PROPAGATION`).
   - `FR4`: Matches JSON-based record element under `relationship` concept via LMDB `storedJsonOf` or `json` tag node when no separate `nodeFrom`/`nodeTo`/`relationshipType` tags exist.
   - `FR5`: Returns `record: null` when no matching word exists, and ignores non-word nodes (outside every concept) even if they carry matching tags.
   - `FR6`: Multiple matching records resolve deterministically by `nameOrder`; POV filtering does not crash and reports `own` accurately.
   - `FR7`: Read-only (`read` calls only), result validates against declared schema, no 64-char hex literal.
   - `FR8`: `docs/GRAPH_OPERATIONS_CATALOG.md` & `clients/cli/skill/SKILL.md` include `find-relationship-record` (`CC4`-safe).

### Pure shared modules

3. **`test/tapestry-explorer-relationship-lib.test.js` (`RL1`–`RL12`):**
   - `RL1`: `src/lib/explorerRelationship.js` is plain CJS with zero `require` and zero `import`.
   - `RL2`: `WORDS` holds `K19`, `K20`, `RS9`, `RL3`, `RT1`–`RT12`, `X159`–`X161` verbatim against `product-team/guides/tapestry-explorer-design-words.md`, plus `FILLS.thisRelationship` and `FILLS.relationshipRecord`.
   - `RL3`: `sentenceFor` produces all 12 rules `RT1`–`RT12` (distinguishing `ENUMERATES` superset->property `RT1` from superset->schema `RT2` and rejecting ordinary-set `ENUMERATES`), and returns `null` for `HAS_TAG`, `FOLLOWS`, `AUTHORS`, `CORRESPONDS_TO`, `REFERENCES`, `SOURCED_FROM`, and custom types.
   - `RL4`: `relationshipOutcome`, `recordOutcome`, `endLabel`, and `ownPropertyRows` handle 200 / 401 / 403 / 404 (`unknown-node` & `unknown-relationship`) / 400 (`invalid-input` naming `type`/`from`/`to`) / malformed bodies, worked-out names, sorted property rows, and empty `{}`.
   - `RL5`: `explorerAddress.RELATIONSHIP_PATH` & `relationshipPath(type, from, to)`; `readRoute` / `writeRoute` with `r-{TYPE}-{from}-{to}` round-trip unencoded under `URLSearchParams`; bad relationship route steps return `null`.
   - `RL6`: `explorerAddress.pageOf('/explorer/relationship/...')` returns `{ kind: 'relationship', type, from, to, route }` and rejects missing/extra segments.
   - `RL7`: `explorerTrail.addressOf`, `linkTo` (rules `a`, `b`, `i`), `dropGone` (drops step when `from` or `to` is in `gone`), and `stepLabel` (returns `type`).
   - `RL8`: `explorerTrail.stepLinks` handles `{ table: 'relationships' }` after `{ node }` (preserving `from` concept when `SEEN_FROM` preceded it) and intermediate `{ relationship }` steps.
   - `RL9`: `explorerTrail.ruleF(page, place)` for `kind: 'relationship'` builds `[...ruleF(node: from, place), { node: from }, { table: 'relationships' }]` (or `null` when `place === undefined`).
   - `RL10`: `explorerWord.kindLine(concepts, { relationshipRecord: true })` returns `{ id: 'K19', fills: {} }`, keeping `K5`/`K6` for non-records.
   - `RL11`: `explorerWord.reasonsOf` for `{ outcome: 'unchecked', cause: 'no-document' }` returns `[RS9]` and `lineOf` returns `'RL3'`.
   - `RL12`: `explorerWord.tierOf` for `no-document` returns `TL3` and `markOf` returns `'unchecked'`.

### Rendered Explorer UI & integration

4. **`test/tapestry-explorer-relationship.test.js` (`RP1`–`RP12`):**
   - `RP1`: `R3-Relationship` check figure (`HAS_ELEMENT` from `superset for the concept of dogs` to `Rover`, `record: null`, `properties: {}`): `K20`, mono `h1` `HAS_ELEMENT`, `RT4`, `"Relationship"` card (`X159`) with `"From"` and `"To"` links via `useTrailLinks`, no `"Values of its own"`, no `"The word that records it"`, no tier line, no `"Seen from"`, no tab row, no `"Advanced"`.
   - `RP2`: Rule sentences `RT1`–`RT12` (bold concept names via `<Parts>`) vs no sentence on `HAS_TAG` / `REFERENCES` / custom types.
   - `RP3`: `"Values of its own"` (`X160`) card renders sorted property rows (`explorer-field-list`) when own properties exist (including scalar, list, object, empty -> `X83`) and is omitted when `{}`.
   - `RP4`: `R3-RelationshipRecorded` check figure (`IS_A_SUPERSET_OF` with record): `"The word that records it"` (`X161`) links via `useTrailLinks` to the record's word page; clicking opens it cleanly.
   - `RP5`: `R3-RelationshipRecord` check figure (`relationshipRecord: true`, `cause: 'no-document'`): `K19` kind line + sentence, `TL3`, `"Could not be checked"` (`W3[2]`), `RS9`, `RL3`, and no title-fail block.
   - `RP6`: Navigation from both `WordRelationships.jsx` (including `?from=...` preservation in the trail) and concept `RelationshipsTable.jsx`: pressing relationship type opens `/explorer/relationship/{TYPE}/{from}/{to}` carrying route through `relationships` table step; trail shows `... › Relationships › {TYPE}` in mono, and `"Relationships"` links back to that tab.
   - `RP7`: Cold open with no route computes `B13` rule (f) trail from `from.place` (`Whole graph › Concepts › dog › Sets › superset for … › Relationships › HAS_ELEMENT` or `Whole graph › Nodes › {from} › Relationships › {TYPE}`), and folds past 6 steps (`B13` rule e).
   - `RP8`: Independent `B34` states on record row: skeleton bar `explorer-bar-record` + status `X85[3]` (`FILLS.relationshipRecord`) while in flight; `"Not read"` (`X40[1]`) + `role="alert"` strip `X43` with `"Try again"` (`X33`) on record failure retrying only `find-relationship-record`; absent when `record: null`.
   - `RP9`: Page-level `B34` states: initial reading (`X85[3]` + title skeleton bar + skeleton card, record read deferred); page failure (`X43` + `X33` retrying only `describe-relationship`); 404 (`unknown-relationship` or `unknown-node` -> `NotFound` `X49`, trail `"Whole graph"`).
   - `RP10`: `401` / `403` from either `describe-relationship` or `find-relationship-record` calls `onReadStatus`.
   - `RP11`: Source boundary check: `RelationshipPage.jsx` exists, reads through `readAll.js`, links through `useTrailLinks`, spells no `/explorer/relationship` or `/explorer/node` literal, and `explorer.css` keeps token-only & zero-motion rules (`explorer-bar-record`, `.explorer-rel-*`).

---

## Updates to existing suites (Phase 3)

- `test/registry.js`: add `tapestry-explorer-relationship-lib.test.js` and `tapestry-explorer-relationship.test.js`.
- `test/tapestry-explorer-wiring.test.js`: add `'explorerRelationship'` to `ALIASED_MODULES` (`S2`), and add `/api/tapestry/graph/describe-relationship` and `/api/tapestry/graph/find-relationship-record` to `ADDRESSES` (`S4`).
- `test/tapestry-explorer-word-lib.test.js`: remove `'RS9'` and `'RL3'` from `WL20`'s excluded list (keeping `'RL2'` out).
- `test/tapestry-explorer-word-relationships.test.js`: update `WRP4` so `"Relationship type"` cell asserts a mono `<Link>` to `/explorer/relationship/{type}/{from}/{to}` via `useTrailLinks`.
- `test/tapestry-explorer-concept.test.js`: update `CG20` (`dog`) and `CG27` so each `"Relationship type"` cell in a concept's `Relationships` table asserts a link to `/explorer/relationship/{type}/{from}/{to}` while `"Listed by"` stays plain text.
- `test/operations/graph/list-validation-nodes.test.js`: include `'relationshipRecord'` in `ANSWER_KEYS` (`VN6`) and assert `relationshipRecord` is `true` for `record` and `false` for `spot`, `rover`, `dog-header`.
- `test/operations/graph/check-node.test.js`: add `CK16` confirming a relationship record holding neither Tapestry JSON nor a `json` tag node returns `outcome: 'unchecked', cause: 'no-document'`, while existing records with JSON keep D59 checking.
- `test/operations/catalog-counts.test.js`: add `['DR/FR', 'Graph reads', ['describe-relationship', 'find-relationship-record']]` to `GUARDED`.
- `test/operations/graph/loops-sweep.test.js`: add `'graph describe-relationship'` and `'graph find-relationship-record'` to `_word.js`, `_conceptParts.js`, and `_walk.js` in `READERS`, and add `SW35` verifying both operations complete quickly over the six loops.
