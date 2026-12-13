# ADR 0003: A relationship's page: two graph reads, rule sentences, trail steps, and record checking

**Status:** Accepted
**Date:** 2026-12-12
**Story:** `engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.md`

## Context

Queue story 13 (story 7 of `tapestry-explorer-connections`) completes the relationship loop across the Explorer:
- Pressing any relationship type in a word's `"Relationships"` tab (`WordRelationships.jsx`) or a concept's `"Relationships"` tab (`RelationshipsTable.jsx`) opens that relationship's dedicated page (`/explorer/relationship/{TYPE}/{from}/{to}`).
- Because a Neo4j relationship has no `tapestryKey` (design call 53, `D57`), the address names the triple `(type, from, to)`, renders kind line `K20`, mono uppercase title, an optional plain sentence built by rule (`RT1`–`RT12`), a `"Relationship"` card (`X159`), an optional `"Values of its own"` card (`X160`) when the relationship holds own properties, and an independently loaded `"The word that records it"` row (`X161`, `D44`).
- Opening a relationship record as a word must display `K19` (`"Word · record of a relationship"`) and, when the record holds no JSON document (neither Tapestry JSON in LMDB nor a `json` tag node in Neo4j), `TL3`, `"Could not be checked"` (`W3[2]`), `RS9` (`"This word holds no JSON document."`), and `RL3` (`"This is not a fault in the word. The Explorer had nothing it could check."`).

### Existing codebase constraints

- **Boundaries (`test/tapestry-explorer-wiring.test.js`):** Every API path referenced in `ui/src/pages/explorer/` must be a `GET` declared in the Explorer's `ADDRESSES` allowlist (`S4`), with `pov=everyone`, no `PovContext`/`usePov`, no 64-char hex literals, and no document-element mutations.
- **Words parity (`test/tapestry-explorer-lib.test.js`):** Every entry in `src/lib/explorerWords.js` `WORDS` must match `product-team/guides/tapestry-explorer-design-words.md` verbatim (`W2`). `RS9` and `RL3` were explicitly excluded from `WORDS` in `tapestry-explorer-read #5` (`WL20`) until this story introduces them.
- **No catalog count pins (`test/operations/catalog-counts.test.js` `CC4`):** Tests reading `docs/GRAPH_OPERATIONS_CATALOG.md` must never hardcode numeric operation counts.
- **Operations help & CLI skill (`test/operations/help-matches-answers.test.js` `HM1`–`HM3`, `HM23`):** All `{...}` braces in operation descriptions/result descriptions must strictly name keys of the described shape, and every registered operation must appear in `clients/cli/skill/SKILL.md`'s jobs table and section list.
- **Loop sweep (`test/operations/graph/loops-sweep.test.js` `SW24`):** Any new operation calling `_word.js`, `_walk.js`, or `_conceptParts.js` must be listed under `READERS` and verified over loops.

## Decisions

### Decision 1: Two read-only graph operations (`describe-relationship` and `find-relationship-record`)

Because `B34` and `R3-Relationship` / `R3-RelationshipRecorded` require the relationship's own details to render immediately while `"The word that records it"` resolves asynchronously in its own loading state (240px skeleton bar, `"Not read"` + `X43` alert strip on failure without losing the relationship card), reading the relationship and finding its record are two separate read operations:

1. **`src/operations/catalog/graph/describe-relationship.js`** (`GET /api/tapestry/graph/describe-relationship`, `kind: 'read'`, `access: 'owner-and-admins'`):
   - **Inputs:** `type` (`N.typeInput`), `from` (`N.keyInput`), `to` (`N.keyInput`), `pov` (`R.POV_INPUT`).
   - **Refusals:** `UNKNOWN_NODE` (404, naming `from` or `to`), `UNKNOWN_RELATIONSHIP` (`{ code: 'unknown-relationship', status: 404 }`, when both nodes exist in the graph but no `(from)-[:TYPE]->(to)` relationship joins them), and `R.UNKNOWN_POV`.
   - **Execution (read-only, anchored on `TapestryNode` `tapestryKey` indexes, excluding `GraphChange`):**
     1. Look up `from` and `to` nodes (`R.nodeColumns` plus `labels(n)` and non-word worked-out name `W7` columns as in `list-node-relationships.js`). Refuse `unknown-node` if either is missing or labelled `GraphChange`.
     2. Match `(a:TapestryNode {tapestryKey: $from})-[r:\`${type}\`]->(b:TapestryNode {tapestryKey: $to}) RETURN elementId(r) AS rid, properties(r) AS properties ORDER BY rid LIMIT 1` (with `type` validated by `TYPE_PATTERN`). If empty, throw `UNKNOWN_RELATIONSHIP`. Normalize any Neo4j integer properties cleanly via `.toNumber()` and recurse arrays/maps safely.
     3. Compute `from.place` for `B13` rule (f) via `_word.js`'s `wordOf(read, from, {})` + `placeOf(read, from, ...)` (using `_conceptParts.js` `placementGraph` only when needed — loop-safe), plus lightweight 1-hop `from.concept` (a concept header `h` pointing via `IS_THE_CONCEPT_FOR` to `from`, using `installedFirmware.rel().INIT`) and `to.concept` (a concept header `h` pointed to by `to` via `IS_THE_JSON_SCHEMA_FOR`, using `installedFirmware.rel().SCHEMA`) so `RT1`, `RT2`, and `RT5`–`RT11` resolve accurately without client round-trips.
   - **Answer shape:** `{ type, pov, from, to, properties }` where `from` and `to` each hold `R.NODE` fields plus `workedOutName`, `labels`, `concept` (`{ tapestryKey, name } | null`), and `from` also holds `place` (`{ as, concept } | null`).

2. **`src/operations/catalog/graph/find-relationship-record.js`** (`GET /api/tapestry/graph/find-relationship-record`, `kind: 'read'`, `access: 'owner-and-admins'`):
   - **Inputs:** `type` (`N.typeInput`), `from` (`N.keyInput`), `to` (`N.keyInput`), `pov` (`R.POV_INPUT`).
   - **Refusals:** `UNKNOWN_NODE` (404, naming `from` or `to`), `R.UNKNOWN_POV`.
   - **Matching rules (`D44`):**
     1. Look up `from` and `to` (`tapestryKey`, `uuid`); refuse `unknown-node` if absent or `GraphChange`.
     2. Collect endpoint identifiers: `fromIds = [from, ...(fromUuid ? [fromUuid] : [])]`, `toIds = [to, ...(toUuid ? [toUuid] : [])]`, and `typeIds` consisting of `type` plus any firmware relationship-type slug in `installedFirmware.relationshipTypes()` / `installedFirmware.KERNEL.types` whose alias equals `type` (so a tag holding `CLASS_THREAD_PROPAGATION` matches `IS_A_SUPERSET_OF`).
     3. **Tag-node match (handles real records with zero JSON document):** match keyed non-`GraphChange` `TapestryNode`s carrying three `HAS_TAG` `NostrEventTag`s (`nodeFrom` ∈ `fromIds`, `nodeTo` ∈ `toIds`, `relationshipType` ∈ `typeIds`), then keep only nodes reached by at least one concept via `_walk.js`'s `conceptsOf(read, candidateKeys, T)` (non-word nodes with matching tags are excluded).
     4. **JSON fallback (when tag matching finds no word):** find the `relationship` concept header (via `firmwareUuid('relationship')`, falling back to header `oKey = 'relationship'`), walk its elements via `_conceptParts.js`'s `setsWalk(T)` + `HAS_ELEMENT` (loop-safe), and inspect Tapestry JSON (`_word.js` `storedJsonOf`) or parsed `json` tag node for a `relationship` object matching `nodeFrom`, `nodeTo`, and `relationshipType`.
     5. Order matching words deterministically with `_conceptParts.js`'s `nameOrder` and return `{ type, from, to, pov, record: first ? R.nodeOf(first, pov.own) : null }`.

### Decision 2: Relationship record word classification and `no-document` check (`D59` + `K19` / `TL3` / `RS9` / `RL3`)

- **`src/operations/catalog/graph/_word.js`:** Export `isRelationshipRecord(read, concepts)`: checks `firmwareUuid('relationship')` (`_concepts.js`) first (without requiring a preloaded firmware snapshot when only the assistant key is set), and matches `c.uuid === relHeaderUuid || c.tapestryKey === relHeaderUuid || c.key === 'relationship'`.
- **`src/operations/catalog/graph/list-validation-nodes.js`:** Add `relationshipRecord` (`boolean`) to result schema (`required`) and output. Uses `{ keys: true, schemas: true }` in `wordOf` only when needed or via `isRelationshipRecord`.
- **`src/operations/catalog/graph/check-node.js` & `_check.js`:** Add `'no-document'` to `CHECK.properties.cause.enum` and optional `{ noDocument }` parameter to `checkOf(s, concept, stored, opts)`. When `stored.missing` is true on a node, `check-node.js` checks `isRelationshipRecord` and `EXISTS { MATCH (n:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(:NostrEventTag {type: 'json'}) }`. If `stored.missing && relationshipRecord && !hasJsonTag`, `checkOf` returns `{ ...base, outcome: 'unchecked', cause: 'no-document', problem: null, findings: [] }`. Words that are not relationship records, and relationship records that hold a Tapestry JSON or a `json` tag node, keep standard D59 behavior (`outcome: 'fails', cause: 'no-json'`).
- **`src/lib/explorerWord.js` & `ui/src/pages/explorer/WordPage.jsx`:**
  - `LINES` maps `RS9: 'RL3'`.
  - `reasonsOf` returns `[reason('RS9')]` when `check.cause === 'no-document'`.
  - `kindLine(concepts, opts)` returns `{ id: 'K19', fills: {} }` when `opts && opts.relationshipRecord === true`, else preserves `K5`/`K6`/`null`.
  - `WordPage.jsx` passes `{ relationshipRecord: data.relationshipRecord === true }` to `kindLine` and renders `WORDS.K19.kind` / `WORDS.K19.sentence` for `K19`, leaving `TL3` (`tierOf`) and `W3[2]` (`"Could not be checked"`) automatic because `markOf` returns `'unchecked'`.

### Decision 3: Pure relationship helper module (`src/lib/explorerRelationship.js`)

Zero-require, zero-import CommonJS module aliased in `ui/vite.config.js` as `@tapestry/explorerRelationship`:
- `relationshipOutcome(status, body)`: `'refused'` (401/403), `'not-found'` (404 `unknown-node` or `unknown-relationship`, or 400 `invalid-input` naming `type`/`from`/`to`), `'failed'` (non-200 or malformed `data`), `'in'` (valid `data`).
- `recordOutcome(status, body)`: `'refused'` (401/403), `'failed'` (non-200 or malformed `data`), `'in'` (valid `data` with `record: object | null`).
- `endLabel(node)`: `{ text, workedOut }` (own `name` -> `{ text, workedOut: false }`, else `workedOutName` -> `{ text, workedOut: true }`, else `{ text: null, workedOut: false }`).
- `sentenceFor(rel, WORDS)`: implements `RT1`–`RT12` verbatim:
  - `ENUMERATES`: `from.concept && to.concept` -> `RT2` (`{ B: from.concept.name, A: to.concept.name }`); else `from.concept && labels.includes('Property')` -> `RT1` (`{ property: toName, concept: from.concept.name }`); else `null`.
  - `IS_A_SUPERSET_OF` -> `RT3`; `HAS_ELEMENT` -> `RT4`; `IS_THE_CONCEPT_FOR` (when `from` is a header) -> `RT5`; `IS_THE_JSON_SCHEMA_FOR`..`IS_THE_CORE_GRAPH_FOR` (when `to` is a header) -> `RT6`–`RT11`; `IS_A_PROPERTY_OF` -> `RT12`; all other types -> `null`.
- `ownPropertyRows(properties)`: sorts own property entries by key (`byCode`) and formats values into `{ text } | { json } | { items } | null` matching `WordFields`'s field list conventions; returns `[]` when empty.

### Decision 4: Addresses and Trail for relationships (`explorerAddress.js`, `explorerTrail.js`, `useTrail.js`, `Trail.jsx`)

- **`src/lib/explorerAddress.js`:**
  - Export `RELATIONSHIP_PATH = '/explorer/relationship'` and `relationshipPath(type, from, to)`.
  - Extend `readStep`/`writeStep` with relationship route step encoding `r-{TYPE}-{from}-{to}` (validated by `TYPE` and `KEY` regexes). Notice `'-'` is unencoded under `URLSearchParams`, cannot appear inside `TYPE` (`[A-Za-z][A-Za-z0-9_]*`), and `from`/`to` are fixed 36-char UUIDs, so `writeStep` / `readStep` round-trip it without percent-encoding.
  - Extend `pageOf(pathname, search)` to match `/explorer/relationship/{type}/{from}/{to}` -> `{ kind: 'relationship', type, from, to, key: null, tab: null, fromKey: null, route }`.
- **`src/lib/explorerTrail.js`:**
  - Extend `addressOf(target, route)` and `sameThing(step, target)` for `{ relationship: { type, from, to } }`.
  - Extend `stepLinks(trail)`: when `{ table: 'relationships' }` follows a `{ node }` step (e.g. from `WordRelationships`), link to `addressOf({ node: prev.node, from, tab: 'relationships' }, steps.slice(0, i - 1))` (applying `SEEN_FROM` when preceded by `elements`/`relationships` of a concept); when `{ relationship }` is not the last step, link to `addressOf({ relationship: s.relationship }, steps.slice(0, i))`.
  - Extend `dropGone(route, gone)` so a relationship step whose `from` or `to` is in `gone` becomes `CUT`.
  - Extend `stepLabel(step, names, WORDS)` to return `step.relationship.type`.
  - Extend `ruleF(page, place)`: for `page.kind === 'relationship'`: return `null` while `place === undefined`; otherwise `[...ruleF({ kind: 'node', key: page.from }, place), { node: page.from }, { table: 'relationships' }]` (`B13` rule f).
- **`ui/src/pages/explorer/useTrail.js` & `Trail.jsx`:**
  - `pageStepOf(page)` returns `{ relationship: { type: page.type, from: page.from, to: page.to } }` for valid `relationship` pages; `ownGone` and `place` check `rel:${type}:${from}:${to}` and `cache.places.get(page.from)`.
  - `items` carries `mono: !!step.relationship`, and `Trail.jsx` applies class `mono` whenever `item.key || item.mono`.

### Decision 5: Words (`src/lib/explorerWords.js`)

Add verbatim from `product-team/guides/tapestry-explorer-design-words.md`:
- `K19`: `{ kind: 'Word · record of a relationship', sentence: 'A word that names a relationship type and the two nodes the relationship joins.' }`
- `K20`: `{ kind: 'Relationship · a typed link from one node to another' }`
- `RS9`: `'This word holds no JSON document.'`
- `RL3`: `'This is not a fault in the word. The Explorer had nothing it could check.'`
- `RT1` through `RT12` (all 12 §4.5 templates verbatim).
- `X159`: `['Relationship', 'Relationship type', 'From', 'To']`
- `X160`: `'Values of its own'`
- `X161`: `'The word that records it'`
- `FILLS.thisRelationship`: `'this relationship'`
- `FILLS.relationshipRecord`: `'the word that records this relationship'`

### Decision 6: UI components, links, and CSS (`ui/src/pages/explorer/`)

- **`ui/src/pages/explorer/RelationshipPage.jsx` (new):**
  - Renders at `/explorer/relationship/:type/:from/:to` (`explorerRoutes.jsx`).
  - Reads `describe-relationship` via `readAnswer`, reporting `{ key: from, name: from.name, place: from.place }` (and `to` name via link/cache) or `{ key: rel:..., gone: true }` to `useTrailLinks().here(...)`.
  - Once `describe-relationship` lands, fires `find-relationship-record` via `readAnswer`; retrying either read only repeats that read.
  - Renders `K20` kind line, mono `h1` type title, optional `RT1`–`RT12` sentence (`<Parts>`), optional `role="alert"` record-failure strip (`X43` + `X33`) over `"Relationship"` card (`X159`), `<dl className="explorer-rel-dl">` with `"Relationship type"` (mono), `"From"` (`<Link {...link({ node: data.from.tapestryKey }, ...)}>`), `"To"` (`<Link {...link({ node: data.to.tapestryKey }, ...)}>`), and `"The word that records it"` (`X161`: `explorer-bar explorer-bar-record` + status `X85[3]` while reading; `X40[1]` `"Not read"` on error; `<Link {...link({ node: record.tapestryKey }, ...)}>` when found; omitted when `record === null`), plus optional `"Values of its own"` (`X160`) card when `ownPropertyRows(data.properties).length > 0`.
  - Shows no tier line, no `"Seen from"` switch, no tabs, and no `"Advanced"` link (`B18`).
- **`ui/src/pages/explorer/WordRelationships.jsx` & `RelationshipsTable.jsx`:**
  - Turn every `"Relationship type"` cell from plain `<code className="mono">{row.type}</code>` into `<Link {...link({ relationship: { type: row.type, from, to } }, { table: 'relationships' })} className="explorer-link mono">{row.type}</Link>`.
- **`ui/src/pages/explorer/explorer.css`:** Token-only, zero-motion layout rules for `.explorer-rel-dl`, `.explorer-rel-row`, `.explorer-rel-dt`, `.explorer-rel-dd`, and `.explorer-bar-record` (`width: 240px; height: 16px;`).

## Implementation notes

Phase 3 writes the test plan (`engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.test-plan.md`), adds four new suites (`test/operations/graph/describe-relationship.test.js`, `test/operations/graph/find-relationship-record.test.js`, `test/tapestry-explorer-relationship-lib.test.js`, `test/tapestry-explorer-relationship.test.js`), registers the Explorer suites in `test/registry.js`, and updates the existing guard suites (`test/tapestry-explorer-wiring.test.js`, `test/tapestry-explorer-word-lib.test.js`, `test/tapestry-explorer-word-relationships.test.js`, `test/tapestry-explorer-concept.test.js`, `test/operations/graph/list-validation-nodes.test.js`, `test/operations/graph/check-node.test.js`, `test/operations/catalog-counts.test.js`, `test/operations/graph/loops-sweep.test.js`).

Phase 4 implements `src/lib/*`, `src/operations/catalog/graph/*`, `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`, and `ui/*` without modifying any Phase 3 test file except for fixes explicitly driven by Phase 5 review findings.

## Out of scope

- Pages for non-word nodes (`tag node`, `change entry`, `person node`, `placeholder`, `outside every concept`) and linking non-word ends specifically to non-word page templates: queue stories 15 and 16.
- Preview panel entries for relationships (`R3-Preview`): queue story 25.
- Hints and the terms panel: deferred to a later phase (`PRD D58`).

## Consequences

- **Enables:** Readers can open any relationship from a concept's or word's `Relationships` tab or direct URL, inspect its type, plain rule sentence, endpoints, own edge properties, and recording word with full trail and `B34` error/loading fidelity, and open unbuilt/tag-only relationship record words cleanly with `K19`/`TL3`/`RS9`/`RL3`.
- **Constrains:** Because neo4j-driver `elementId` is not part of the public URL (`{TYPE}/{from}/{to}`), parallel relationships of the exact same type between the same two nodes resolve deterministically to the first edge in `elementId(r)` order (same key granularity as `add-relationship` / `remove-relationship`'s `['from', 'to', 'type']`).
- **Follow-ups:** Queue story 25 will add relationship previews in the preview panel reusing `sentenceFor` from `@tapestry/explorerRelationship`.
- **Firmware reinstall required?** No.
