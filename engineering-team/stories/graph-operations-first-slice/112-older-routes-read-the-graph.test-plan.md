# Test plan: Story 112, the older routes read the installed firmware from the graph

**Story:** `engineering-team/stories/graph-operations-first-slice/112-older-routes-read-the-graph.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0112-older-routes-read-the-graph.md`

## How the gate finds the suites

- Suites under `test/operations/` are found by `test/operations.test.js` through `test/helpers/discoverSuites.js`. Each exports `{ run }` from `graphOpsSuite.makeSuite`. The two new suites need no registry line.
- The re-aimed suites at the top of `test/` are already in `test/registry.js`.

## Files

| File | New or changed | Holds |
|---|---|---|
| `test/operations/route-firmware.test.js` | new | RF1 to RF10; RF11 from review round 1 |
| `test/operations/older-routes-read-graph.test.js` | new | NR1 to NR8, EN1 to EN4, ST1 to ST4, AU1 to AU7, MK1 to MK7, PL1 to PL7, SL1 to SL3; from review round 1, EN5, AU8 to AU11, MK8, MK9 and PL8 |
| `test/helpers/olderRoutesChild.js` | new | runs the older routes' handlers in a child; from review round 1, a `strfry scan` stand-in and answers that throw |
| `test/operations/firmware-files-readers.test.js` | changed | FL1 at 6, FL2's listed file, FL8 |
| `test/failure-answers-scan.test.js` and `test/fixtures/failure-answers/known.json` | changed (rebase) | the ceiling and the counts drop by six sites and one file |
| `test/relationship-primitives.test.js` | changed | its pin of the file's imports names `../../lib/routeFirmware` where it named `./firmware`; its stand-in goes where that file resolves |
| `test/event-less-create-set.test.js` | changed | the same for `nodes.js`; its stand-in drops `conceptSlugFromUuid` |
| `test/trusted-dictionary.test.js` | changed | its source check of the marker asks for `routeFirmware` and `concepts(` where it asked for the files module and `getManifest(` |
| `test/dictionary-edit-concept.test.js` | changed | its source check of `handleConceptFirmware` asks for `(await firmwareCoords()).has(coord)` |
| `test/firmware-nodes-hold-their-concepts-keys.test.js` | changed | FN1 reads the list from `src/lib/jsonSchemaWordTypes.js` and holds the files module's export to the same array |
| `test/operations/graph/install-refusals-name-seed-firmware.test.js` | changed (review round 1) | IR2 runs the pull through the routes child over a graph state: a list naming the concept, a pointer `b` on its header, no community superset |
| `test/operations/firmware-install-refuses-without-local-trust.test.js` and `test/helpers/firmwareInstallRouteChild.js` | changed | the install route is loaded through `registerFirmwareApiRoutes` with files carried; FR4 and FR5 become one case: that registration passes `installRoute.js`'s export, and `src/api/normalize/index.js` names no install route |

Unchanged and still passing: `test/community-class-thread-pull.test.js` (none of its cases stands on the manifest lookup), `test/helpers/todaysCreateConcept.js`, `test/helpers/todaysFirmwareRoutes.js` and every suite that uses them (AC3), `test/operations/firmware-routes-read-graph.test.js` (AC12), `test/word-elements-fit-the-installed-word-schema.test.js` (AC4, with files carried).

## The states

Every state is in `test/helpers/graphFake.js`'s shape and is built with `test/helpers/installedFirmwareGraph.js`, which reads no firmware file. In the route-module suite `TA` is that helper's. In the routes child the assistant signs letters, so its private key is `'11'.repeat(32)`, `TA` is the public key `nostr-tools` derives from it, and the suite passes it to `seedFirmware` as `ta`.

- **EMPTY**: no nodes.
- **KERNEL**: `seedFirmware(state)`. The kernel's headers, their supersets, the fourteen relationship-type elements, no list.
- **LISTED**: `seedFirmware(state, { list: { version: '1.0.0', at: '2026-12-01T00:00:00Z' } })`.
- **RENAMED(slug, alias)**: LISTED with `change: { [slug]: { alias } }`. The suite uses `RENAMED('CLASS_THREAD_TERMINATION', 'HOLDS')` and `RENAMED('CLASS_THREAD_INITIATION', 'STARTS')`.
- **LISTED-PLUS(slugs)**: LISTED with `list.nodes` holding `39998:<TA>:<slug>` for each slug, and one node per address added by the suite: labels `ListHeader`, `ConceptHeader`, `TapestryNode`, props `uuid` and `pubkey: TA`.
- **A pointer `b`** on a header is one node, labels `NostrEventTag`, props `{ type: 'b', value: <address>, value1: <marker> }`, joined from the header by `HAS_TAG`. The suite adds them with a local `addB(state, header, value, marker = 'pointer')`.
- **SEEDED**: the graph after `lifecycle seed-firmware` over `firmware/active`, from `seedFirmwareFixtures.seededState()`, as story 96's suite uses it. Used by MK4 alone.

Addresses used below: `CUR = 'cc'.repeat(32)`, `REF = 39998:<CUR>:dog`, `REF2 = 39998:<CUR>:hound`, `ANCHOR = 39999:<CUR>:dog-superset`.

"No folder" means the child runs with `TAPESTRY_FIRMWARE_DIR` set to an empty throwaway folder (`childEnv(dir, { firmwareFolder: 'empty' })`). The files module throws there, so a stray file read fails the case. Every case runs with no folder unless it says "carried", which means `TAPESTRY_FIRMWARE_DIR` is a copy of `firmware/active` (`seedFirmwareFixtures.copyFirmware`).

## The routes child

`test/helpers/olderRoutesChild.js` follows `test/helpers/firmwareRoutesChild.js`. It takes a spec file and prints one line, `RESULT:<json>`.

Spec: `{ stateFile, steps, failReads, noAssistant, lmdb, answers, fetch }`.

- `steps`, in order, each one of:
  - `{ call: '<METHOD> <path as registered>', body, query, params, req }`: runs every middleware the routes registered with `app.use` whose prefix starts the path, in registration order, then the handler. `req` adds fields to the request, such as `{ localTrusted: true }`.
  - `{ setState: <file> }`: the graph fake answers from another state from here on.
  - `{ invalidate: true }`: calls the reader's `invalidate()`.
- `answers`: `[{ match, rows }]`. A read whose text contains `match` is answered with `rows`, before the fake is asked.
- `fetch`: `[{ match, json }]`. A `fetch` whose URL contains `match` resolves to a response whose `json()` answers `json`; any other answers `{ success: true, events: [] }`. Every URL is recorded.
- `failReads: true`: every `runCypher` call throws `new Error('bolt://localhost secret detail')`.
- `noAssistant: true`: `getOwnerAssistantPubkey` answers null and `getOwnerAssistantKeys` rejects.
- `lmdb: [[key, value]]`: entries of the in-memory store.

Stand-ins, put in `require.cache` before any route file loads: `src/lib/neo4j-driver` (`runCypher` records `{ text, params }` in `reads`, or in `loadReads` when the statement is one of the reader's loads (F1 to F4), then answers from `answers`, else from `cypherGraphFake` over the state; a read the fake cannot run answers no rows and is listed in `unread`; `writeCypher` records `{ text, params }` and answers no rows), `src/utils/assistantKeys` (the key above), `src/lib/tapestry-store` (in memory), and `child_process`, whose `strfry import` records the event in `published` and whose other launchers throw. **`src/firmware/install.js` gets no stand-in.** Before any route file loads, the child wraps the reader's `relName` to count its calls.

The child registers, on a stand-in `app` that logs every `use`, `get` and `post` in order: `registerAuditRoutes`, `registerNormalizeRoutes`, `registerAdoptionRoutes`, and `handlePullCommunityClassThread` at `POST /api/concept/:handle/pull-community-class-thread`.

Result: `{ loadErrors, relNameCallsAtLoad, registrations: [{ by, kind, path }], results: [{ status, body, reads, loadReads, writes, published, fetched, unread, logged }] }`. `status` is 200 when the handler set none. `logged` holds the `console.warn` and `console.error` lines of the step. `by` names the register function.

## Coverage

| AC | Tests |
|---|---|
| AC1 | RF1 to RF10 |
| AC2 | NR1 to NR6, SL1, SL2 |
| AC3 | NR7, NR8, the oracle suites unchanged |
| AC4 | EN1 to EN4 |
| AC5 | ST1 to ST4, NR2 |
| AC6 | AU1 to AU7 |
| AC7 | MK1 to MK7 |
| AC8 | PL1 to PL7, SL3 |
| AC9 | RF9, FN1 re-aimed, FL8 |
| AC10 | every NR, AU, MK and PL case (no folder); AU1, MK2, PL4 (no list); AU3, MK6, PL5, NR6 (no key) |
| AC11 | FL1, FL8 |
| AC12 | `test/operations/firmware-routes-read-graph.test.js`, unchanged |

## The route module: `test/operations/route-firmware.test.js`

The reader keeps one snapshot per process, so each case runs in a child of its own, loaded the way `test/operations/installed-firmware-concepts.test.js` loads the reader, with `src/lib/neo4j-driver`'s `runCypher` answered by the graph fake over the case's state.

- **RF1** `Object.keys(require('src/lib/routeFirmware.js')).sort()` is exactly `JSON_SCHEMA_WORD_TYPES`, `REL`, `communityReferences`, `conceptUuid`, `getTAPubkey`, `load`, `loadFirst`, `relAlias`, `relNames`. Requiring it runs no statement and opens no store.
- **RF2** Before any load, `Object.keys(REL)` is the eleven structural slugs (`CLASS_THREAD_INITIATION`, `CLASS_THREAD_PROPAGATION`, `CLASS_THREAD_TERMINATION`, `CORE_NODE_JSON_SCHEMA`, `CORE_NODE_PRIMARY_PROPERTY`, `CORE_NODE_PROPERTIES`, `CORE_NODE_PROPERTY_TREE_GRAPH`, `CORE_NODE_CORE_GRAPH`, `CORE_NODE_CONCEPT_GRAPH`, `PROPERTY_MEMBERSHIP`, `PROPERTY_ENUMERATION`), each answers the reader's `KERNEL` alias for it, and `Object.isFrozen(REL)`.
- **RF3** Take `const R = REL` first. Over `RENAMED('CLASS_THREAD_TERMINATION', 'HOLDS')`, after `await load()`: `R.CLASS_THREAD_TERMINATION === 'HOLDS'`, `relAlias('CLASS_THREAD_TERMINATION') === 'HOLDS'`, `relAlias('HOLDS') === 'HOLDS'`, and `relAlias('NOPE')` throws.
- **RF4** `relNames({ A: 'CLASS_THREAD_INITIATION', B: 'NOPE' })` does not throw and is frozen. Reading `.A` answers `IS_THE_CONCEPT_FOR`. Reading `.B` throws.
- **RF5** Over KERNEL after `load()`: `conceptUuid('set') === '39998:<TA>:set'`, `conceptUuid('dog') === null`, `getTAPubkey() === TA`. Over `LISTED-PLUS(['dog'])`: `conceptUuid('dog') === '39998:<TA>:dog'`. With no assistant key: `conceptUuid('set') === null` and `getTAPubkey() === null`.
- **RF6** With the driver's `runCypher` throwing: `await load()` resolves `false`, exactly one `console.warn` line is logged and it contains `installed firmware`, `REL.CLASS_THREAD_INITIATION` is `IS_THE_CONCEPT_FOR`, and the reader's `problems()` holds a `load-failed`. With the driver answering over KERNEL: `load()` resolves `true` after four statements (F1 to F4, since there is no list), and a second `load()` at once resolves `true` after one more, the read of the list's stamp (ADR 0112, Amendment 1, Proposed). RF7's `next` runs after those four.
- **RF7** `loadFirst({}, res, next)`, with `res` a recorder: `next` is called exactly once, with no argument, after the load settled, and `res` is never touched. The same with the driver throwing.
- **RF8** `communityReferences([])` answers an empty `Map` and runs no statement. Over LISTED with header `H1 = 39998:<TA>:set` carrying `addB` of `REF`, of `REF2` with marker `inherit`, of `H1` itself, of `b-tag-deferred`, and of `'ab'.repeat(32)`, and `H2 = 39998:<TA>:graph` carrying none: `communityReferences([H1, H2])` is a `Map` with one entry, `H1 → [REF]`.
- **RF9** `JSON_SCHEMA_WORD_TYPES` is the same array (`===`) as `require('src/lib/jsonSchemaWordTypes.js').JSON_SCHEMA_WORD_TYPES` and as the files module's export, is frozen, and equals `['word', 'validationTool', 'jsonSchema']`.
- **RF10** The text of `src/lib/routeFirmware.js`, comments stripped (`graphOpsSuite.stripComments`), matches neither `/3999[89]/` nor `/normalize\/firmware/`, and contains none of the kernel's slugs as a quoted string.
- **RF12, RF13** (ADR 0112, Amendment 1, Proposed) Three requests read the list's stamp three times and load nothing. An install, which calls the normalize routes more than a hundred times, reads it once in all. When the first of a request's own calls can't load, the next asks for the current list again. RL40 to RL44 of `test/api-routes-firmware-locks.test.js` run the three install commands in processes of their own beside the routes. RL45 to RL47 of that file, and IM12 and IM13 of `test/api-routes-firmware-locks-imports.test.js`, put a new list in the graph behind a snapshot under five seconds old: the sharing lock, the Dictionary's lock, generate-json-schema, the zip import, event-update, strfry/publish and set-b-tag.

## The normalize routes: `test/operations/older-routes-read-graph.test.js`

- **NR1** No folder, EMPTY, no steps. `loadErrors` is empty and `relNameCallsAtLoad === 0`. (Today requiring `index.js` throws here.)
- **NR2** In `registrations`, the first entry by `registerNormalizeRoutes` is `{ kind: 'use', path: '/api/normalize' }`; every other entry by it has a path that starts with `/api/normalize/`; none is `/api/firmware/install`. The text of `src/api/normalize/index.js`, comments stripped, does not contain `installRoute`.
- **NR3** `relationships.js` per request. State `RENAMED('CLASS_THREAD_TERMINATION', 'HOLDS')`. Steps, each `POST /api/normalize/add-relationship` with `req: { localTrusted: true }` and `fromUuid: 'a'`, `toUuid: 'b'`:
  1. `relType: 'HAS_ELEMENT'` answers 400, `error: 'relType HAS_ELEMENT is not a known relationship type'`, and `allowed` is exactly `HOLDS` and `IS_A_SUPERSET_OF`.
  2. `relType: 'CLASS_THREAD_TERMINATION'` answers no error that starts with `relType`, and every statement of the step that holds a relationship type in square brackets holds `HOLDS` and never `HAS_ELEMENT`.
  3. `setState` LISTED, `invalidate`.
  4. `relType: 'HOLDS'` answers 400, `relType HOLDS is not a known relationship type`, and `allowed` is exactly `HAS_ELEMENT` and `IS_A_SUPERSET_OF`.
- **NR4** `nodes.js` per request. State `RENAMED('CLASS_THREAD_INITIATION', 'STARTS')`. `POST /api/normalize/add-subset` with `req: { localTrusted: true }`, body `{ parentUuid: 'p', name: 'things' }`: the step's first read contains `-[:STARTS]->(s:Superset)` and its `h` parameter is `39998:<TA>:set`. Then `setState` LISTED, `invalidate`, the same call: its first read contains `-[:IS_THE_CONCEPT_FOR]->(s:Superset)`.
- **NR5** `index.js` per request. State `RENAMED('CLASS_THREAD_INITIATION', 'STARTS')`. `POST /api/normalize/add-node-as-element` with body `{ conceptUuid: 'x', nodeUuid: 'y' }`: the step's first read contains `-[:STARTS]->(sup:Superset)`, its `loadReads` holds three statements (F1 to F3 over a list), and the answer is 404 `Concept not found or missing superset`. Then `setState` LISTED, `invalidate`, the same call: `-[:IS_THE_CONCEPT_FOR]->(sup:Superset)`.
- **NR6** A failed load fails no request. `failReads`, EMPTY: `POST /api/normalize/add-node-as-element` with an empty body answers 400 `Missing conceptUuid`, and `logged` holds one line containing `installed firmware`. With `noAssistant` and reads working: `POST /api/normalize/add-subset` with a valid body answers 500, its error beginning `The Tapestry Assistant pubkey is unavailable`.
- **NR7** Into an empty graph. No folder, EMPTY. `POST /api/normalize/create-concept` with body `{ name: 'widget' }` answers `success: true`. Among `published`, the letter whose `d` tag ends `-superset` carries the `z` tag `39998:<TA>:superset`, and the JSON schema's letter carries `39998:<TA>:json-schema`. At least one write holds `IS_THE_CONCEPT_FOR`. `unread` may list reads, which over an empty graph answer no rows either way.
- **NR8** The same call, carried, over EMPTY: NR7's assertions hold, and the letters' kinds and `z` tags, in order, equal NR7's.

### The enumeration switch

- **EN1** In the test's own process: `carriedEnumerations({ activeDir })` over a folder that does not exist answers `{}`. Over a folder whose `manifest.json` is not JSON: `{}`. Over one whose manifest has no `enumerations`, or has it as an array: `{}`. It never throws.
- **EN2** Over a folder whose manifest holds `enumerations: { e1: { 'existing-nodes': [{ concept: 'dog', 'destination-path': 'dog.breed', 'enforce-wordType-conditionals': true }] } }`: that object. In a child with `TAPESTRY_FIRMWARE_DIR` at that folder, `carriedEnumerations()` answers the same.
- **EN3** Carried, with `TAPESTRY_FIRMWARE_DIR` at EN2's folder. The child's `answers` give the route's first read (match `ENUMERATES`) one row: `{ sourceUuid: 's', sourceName: 'dog breeds', sourcePath: null, destinationPath: 'dog.breed', schemaUuid: 'j', schemaName: 'JSON schema for dog', targetConcept: 'dog', targetKey: 'k' }`. `POST /api/normalize/apply-enumerations` with an empty body: the answer's `log` holds the line `  enforce-wordType-conditionals: true`. The builder adds canned rows for the route's later reads where the answer would otherwise carry no `log`.
- **EN4** The same with no folder: the log holds `  enforce-wordType-conditionals: false`, and one line that contains `carries no firmware files`. No read of the step failed on a file, and `logged` names no manifest.

### A server with no folder

These run `test/helpers/routeWalk.js` as a child, as `test/admin-action-sweep.test.js` does, with the environment that suite gives it.

- **ST1** With `TAPESTRY_FIRMWARE_DIR` at an empty folder: `registerError` is null. (Today it names the missing manifest.)
- **ST2** In that run, `routes` holds exactly one entry with method `POST` and path `/api/firmware/install`, and its `names` include `refuseInstall`.
- **ST3** With no `TAPESTRY_FIRMWARE_DIR`, so the checkout's `firmware/active`: `registerError` is null, exactly one such entry, and its `names` include `firmwareInstallRoute`.
- **ST4** The text of `test/helpers/routeWalk.js` does not contain `firmware/install`, so the walk loads the real install module or none.

### The audit route

The firmware check's read is the one whose text contains `UNWIND $concepts`. The cases read what was asked from its recorded `concepts` parameter, and give it canned rows of `[]` through `answers`, so no case depends on the fake running the statement. Where a route's other reads need rows for the handler to reach its answer, the builder gives them through `answers` and says so beside the case.

- **AU1** KERNEL. `GET /api/audit/firmware`: `success: true`; the read's `concepts` parameter is, in order, `superset`, `set`, `relationship`, `relationship type`, `property`, `JSON schema`, `graph`, `primary property`, each `{ name, uuid }` with `uuid` `39998:<TA>:<slug>`; `notChecked` equals `[{ concept: 'node type', slug: 'node-type' }, { concept: 'list', slug: 'list' }, { concept: 'JSON data type', slug: 'json-data-type' }, { concept: 'graph type', slug: 'graph-type' }]`; `summary.total === 8`; `basis === 'kernel'`.
- **AU2** `LISTED-PLUS(['node-type', 'list', 'json-data-type', 'graph-type'])`. The parameter holds twelve, in the order of the audit's table, starting `node type`; `notChecked` is `[]`; `summary.total === 12`; `basis === 'list'`. `GET /api/audit/bios` answers the same.
- **AU3** KERNEL with `noAssistant`: `success: true`, `notChecked` holds twelve, `summary.total === 0`, `firmwareReady === false`.
- **AU4** KERNEL. `GET /api/audit/health`: the `UNWIND $concepts` read's parameter holds eight, and the check named `BIOS` has a `summary` that begins `0/8 complete`.
- **AU5** The header fallback. KERNEL, plus a node `J` (labels `JSONSchema`, `TapestryNode`) joined by `IS_THE_JSON_SCHEMA_FOR` to the header at `39998:<TA>:concept-header`, with a `json` tag whose value is the text of `{ "jsonSchema": { "type": "object", "required": ["conceptHeader"] } }`. The cases give `GET /api/audit/concept?concept=widget` its reads through `answers`: the header lookup (match `toLower(t.value) = toLower($conceptName)`) one row `{ uuid: '39998:<TA>:widget', name: 'widget', pubkey: TA, isCTH: true, hasJson: true }`, and the node JSON read (match `UNWIND $uuids AS nodeUuid`) one row `{ uuid: '39998:<TA>:widget', jsonText: '{"word":{}}', zTags: [] }`. The answer's node with role `Concept Header` has `valid === false`, `validationNote === 'Validated via firmware fallback (concept-header)'`, and one validation error whose `keyword` is `required`. One read of the step names `39998:<TA>:concept-header` in its parameters and holds `IS_THE_JSON_SCHEMA_FOR`.
- **AU6** The same with `jsonText: '{"conceptHeader":{}}'`: `valid === true`. The same as AU5 with `J`'s `json` tag an `lmdb:k1` reference and `lmdb: [['k1', <the schema object>]]`: `valid === false` with the `required` error.
- **AU7** AU5 without `J`: the node has `valid === null` and a `validationNote` that begins `No z-tag`. With `failReads`, `GET /api/audit/firmware` answers `success: false` with an `error` string, as today.

### The Firmware marker

`GET /api/dictionaries/concepts/firmware?coord=<coord>` answers `{ success: true, coord, firmware }`.

- **MK1** `LISTED-PLUS(['dog'])` with `addB(state, '39998:<TA>:dog', REF)`. `firmware` is `true` for `39998:<TA>:set`, for `39998:<TA>:dog` and for `REF`; `false` for `39998:<TA>:cat` and for `REF2`.
- **MK2** KERNEL with a header node at `39998:<TA>:dog` carrying `addB` of `REF`: `false` for `39998:<TA>:dog` and for `REF`; `true` for `39998:<TA>:set`.
- **MK3** LISTED with `addB(state, '39998:<TA>:set', REF2, 'inherit')` and `addB(state, '39998:<TA>:set', REF)`: `true` for `REF`, `false` for `REF2`.
- **MK4** SEEDED. For every concept of `firmware/active/manifest.json`, which the test may read, `firmware` is `true` for `39998:<TA>:<slug>`, and `true` for its `communityReference.headerATag` when it has one. The test asserts it met six references.
- **MK5** `coord=nonsense` answers 400 with today's error. A coord by another author that no header points at answers `false`.
- **MK6** `noAssistant`: `false` for `39998:<TA>:set`, and `success: true`. `failReads`: `success: true`, `firmware: false`, status 200.
- **MK7** The text of `src/api/adoption/index.js`, comments stripped, does not contain `getManifest`, and the source of `firmwareCoords`, from its `function` line to the next line that begins with `}`, contains no `39998`.

### The class-thread pull

Each call is `POST /api/concept/:handle/pull-community-class-thread` with `params: { handle }`. The state for PL1 to PL3 is `LISTED-PLUS(['dog'])` with `addB(state, '39998:<TA>:dog', REF)` and a node at `ANCHOR` with labels `Superset` and `TapestryNode`.

- **PL1** `handle: 'dog'`: `success: true`, `supersetUuid === ANCHOR`, `fetched === 0`. Every URL in `fetched` that contains `/api/relay/external` carries `relays=wss%3A%2F%2Fdcosl.brainstorm.world`, and there is at least one.
- **PL2** `handle: '39998:<TA>:dog'`, the address: the same answer as PL1.
- **PL3** Two references. Add `addB(state, '39998:<TA>:dog', '39998:<bb × 32>:dog')`, which sorts before `REF` and has no anchor: `supersetUuid === ANCHOR` still. Without the node at `ANCHOR`: 400, and the error names `39999:<bb × 32>:dog-superset`. Since story 98's anchor step merged, the pull asks the relay for that anchor first and, the relay holding nothing, answers 409 `anchor-not-found` with `supersetUuid` and the error naming it.
- **PL4** KERNEL with a header at `39998:<TA>:dog` carrying `addB` of `REF`, and the anchor: 400, the error beginning `no communityReference for handle "dog"` and containing `installed firmware`. No URL is fetched.
- **PL5** `noAssistant` over PL1's state: 400 with the same beginning. `handle: 'set'` over LISTED, a concept with no reference: 400 with the same beginning.
- **PL6** A reference that is not a header address: `addB(state, '39998:<TA>:dog', '30023:<CUR>:dog')` alone: 400 with the same beginning.
- **PL7** `failReads` over PL1's state: the load fails, the reader names the kernel's concepts, and the route answers 400 with the same beginning. `logged` holds one line containing `installed firmware`, and no URL is fetched.

### Source checks

- **SL1** Every slug written as a string literal in a call `firmware.conceptUuid('…')` in `src/api/normalize/index.js` and `nodes.js`, every slug value of the two role tables in `index.js` that feed `firmware.conceptUuid(fwSlug)` and `firmware.conceptUuid(mapping.slug)`, and every `slug` of the audit's `LABEL_CHECKS`, is in the reader's `KERNEL.slugs`. The test asserts it found at least twelve distinct slugs.
- **SL2** The texts of the seven files, comments stripped, contain none of `getManifest`, `getConceptSchema`, `conceptSlugFromUuid`, `firmwareDir` and `allRelationshipTypes`. `src/api/normalize/index.js` does not contain `roleFromZTag`.
- **SL3** The text of `src/api/concept/pullClassThread.js`, comments stripped, contains `COMMUNITY_RELAY` and none of `relayHints`, `knownGoodEventId` and `manifest`. That the edit stays inside the lookup block is the reviewer's to read from the diff: a text pin of the rest of the file would fail on the other branch's edit.

## The allowed list: `test/operations/firmware-files-readers.test.js`

- **FL1** `LISTED.length === 6`, and the files that require the files module or read the folder are exactly those six: `src/api/firmware/carried.js`, `src/firmware/element-sync.js`, `src/firmware/graph-rules.js`, `src/firmware/install.js`, the graph group's `_concepts.js` and `src/operations/catalog/lifecycle/seed-firmware.js`. Over story 96's branch the count was 12; stories 111 and 110 took six off first.
- **FL2** takes `src/operations/catalog/lifecycle/seed-firmware.js` as its listed file, since `src/api/property/index.js` leaves the list. **FL3 to FL7** unchanged; FL6 is story 111's and FL7 story 110's.
- **FL8** None of `src/api/adoption/index.js`, `src/api/audit/index.js`, `src/api/concept/pullClassThread.js`, `src/api/normalize/index.js`, `src/api/normalize/nodes.js`, `src/api/normalize/relationships.js`, `src/api/property/index.js`, `src/lib/routeFirmware.js` and `src/lib/jsonSchemaWordTypes.js` is found by `requirers` or by `folderReaders`, and none is in `LISTED`. `src/api/normalize/firmware.js` requires `src/lib/jsonSchemaWordTypes.js`.

## What must fail before the build

NR1 and ST1 fail on the missing manifest. RF1 to RF10 fail because the module does not exist. NR2 fails on the install route's registration. NR3 to NR5 fail because the names are fixed at load. EN4 fails where `getManifest` throws. AU1, AU5, MK1 and PL1 fail on the manifest read. FL1 fails at 19.
