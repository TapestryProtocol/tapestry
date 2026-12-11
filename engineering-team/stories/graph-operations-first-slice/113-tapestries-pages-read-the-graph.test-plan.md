# Test plan: Story 113, the Tapestries pages read the instance's concepts from the graph

**Story:** `engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0113-tapestries-pages-read-the-graph.md`
**Amended:** 2026-12-10, before the build, with the ADR's Amendment 1: `KERNEL.slugs` holds `tapestry` (seventeen slugs), and `alsoNamed` and `namedConceptAddress` are dropped. TR3, TC3, TC4, TC9, P6 and B11 changed with it. No case counts the table as a fixed number.

**Amended:** 2026-12-10, after review round 1 (`engineering-team/reviews/graph-operations-first-slice/113-tapestries-pages-read-the-graph.md`). B8, B9 and B12 are re-aimed. B13, B14, TR16 to TR20, TC10, TC11, NJ5, P13 to P15 and S10 are new, and TR15 writes a `down` section. They are listed under "Review round 1" below.

## How the gate finds the suites

- A suite under `test/operations/` is found by `test/operations.test.js` through `test/helpers/discoverSuites.js`. It exports `{ run }` from `graphOpsSuite.makeSuite`. It needs no registry line.
- A suite directly under `test/` needs a line in `test/registry.js`.
- The browser spec is under `tests/brainstorm/` and runs with the Playwright specs there.

## Files

| File | New or changed | Holds |
|---|---|---|
| `test/operations/tapestries-routes-read-graph.test.js` | new | TR1 to TR15, NJ1 to NJ4, TC1 to TC9 |
| `test/helpers/conceptGraphRoutesChild.js` | new | runs the concept-graph handlers in a child |
| `test/tapestries-pages-read-graph.test.js` | new, with a line in `test/registry.js` | P1 to P12, S1 to S9 |
| `tests/brainstorm/tapestries-pages-read-graph.spec.js` | new | B0 to B14 |
| `tests/brainstorm/fixtures/tapestries-seeded.json` | new | the routes' answers the spec serves |
| `test/graph-only-concepts-in-tapestries.test.js` | changed | re-aimed (RA1) |
| `test/add-a-concept-to-a-tapestry.test.js` | changed | re-aimed (RA2) |
| `test/create-tapestry.test.js` | changed | re-aimed (RA3) |
| `tests/brainstorm/tapestry-graph-only-concepts.spec.js` | changed | re-aimed (RA4) |
| `tests/brainstorm/tapestry-create.spec.js`, `tapestry-add-concept.spec.js`, `tapestry-remove-concept.spec.js` | changed | re-aimed (RA5) |
| `test/tapestries-under-another-concept.test.js`, `tests/brainstorm/tapestries-under-another-concept.spec.js`, `tests/brainstorm/tapestries-nav-and-directory.spec.js` | changed | re-aimed (RA6) |

`test/operations/firmware-files-readers.test.js` is not edited.

## The states

The Node route cases run over graph states in the shape `test/helpers/cypherEngine.js` runs. `F` is `test/helpers/seedFirmwareFixtures.js`, `H` is `test/helpers/installedFirmwareGraph.js`, and `TA` is `graphOpsSuite.TA`.

- **SEEDED-ONLY**: `F.seededState()`. One seed-firmware run on an empty graph. It holds 41 concept headers labelled `ListHeader`, `ConceptHeader` and `TapestryNode`, none labelled `NostrEvent`, each concept's core nodes, and the installed-firmware list. This is a firmware with no letters.
- **SEEDED**: `F.seededOverTodayState()`. Today's install, then seed-firmware over it.
- **TODAY**: `F.todayState()`. Today's install alone: the 41 headers and no list.
- **KERNEL-ONLY**: `H.seedFirmware(F.emptyGraph())` with no `list`. The headers and supersets of the kernel table's slugs (`H.SLUGS`, `tapestry` among them) and the relationship-type elements. Its headers have no `json` tag.
- **EMPTY**: `F.emptyGraph()`.

"No folder" means the child's `TAPESTRY_FIRMWARE_DIR` is an empty throwaway folder (`S.childEnv(dir, { firmwareFolder: 'empty' })`). The files module throws there, so a read of the firmware's files fails the case. Every TR case runs with no folder.

Names used below:

- `header(slug)` is `39998:<TA>:<slug>`.
- `cg(slug)` is `39999:<TA>:<slug>-concept-graph`.
- `MANIFEST_SLUGS` is the 41 slugs of `firmware/active/manifest.json`, read by the test's parent process.
- `OTHER` is `'ee'.repeat(32)`, another author.

## The routes child

`test/helpers/conceptGraphRoutesChild.js` follows `test/helpers/firmwareRoutesChild.js`:

- It stands `src/lib/neo4j-driver` in with `runCypher` answered by `cypherGraphFake.fakeGraph(stateFile).read`. With `failReads` every `runCypher` call throws `new Error('bolt://localhost secret detail')`.
- It puts `lmdb` entries (`[[key, value]]`) into `src/lib/tapestry-store` before the calls.
- It calls `registerConceptGraphRoutes(app)` from `src/api/concept-graph/index.js` on a stand-in app that records each GET handler by its path.
- Spec file: `{ stateFile, calls: [{ route, params, query }], failReads, lmdb }`. `route` is `concept-headers`, `core-nodes` (params `{ handle }`), `node-json` (query `{ uuid }`, a string or an array of strings, as Express gives a repeated key) or `firmware-concept` (params `{ slug }`).
- The test's `noAssistant` option deletes `TA_PUBKEY` from the child's environment, as the firmware routes suite does.
- It prints one line, `RESULT:<json>`: `{ results: [{ status, body }], registered }`. `status` is 200 when the handler set none.
- Each case runs in a child of its own, so the reader starts with no snapshot.

## Node: the routes over a graph (`test/operations/tapestries-routes-read-graph.test.js`)

### The headers read (AC2, AC7; ADR Decisions 3 and 6)

- **TR1 [AC2].** SEEDED-ONLY, no folder: `concept-headers` answers 200, `success: true`, and `count` equal to `headers.length`. For every slug of `MANIFEST_SLUGS` there is one entry whose `handle` is `header(slug)`, whose `name` is a non-empty string and whose `json.conceptHeader.oSlugs.singular` is a non-empty string. The entry for `dog` has `json.word.slug` equal to `concept-header-for-the-concept-of-dogs` and `json.conceptHeader.oNames.singular` equal to `dog`.
- **TR2 [AC7].** TODAY and SEEDED: the sorted handles that start `39998:<TA>:` are the same in both answers, and equal the sorted `header(slug)` of `MANIFEST_SLUGS`. A list makes no difference to this read.
- **TR3 [AC7].** KERNEL-ONLY: `count` is `H.SLUGS.length`, the handles are exactly `header(slug)` for `H.SLUGS`, and every `json` is null.
- **TR4 [AC7].** EMPTY: the body is `{ success: true, count: 0, headers: [] }`.
- **TR5 [AC1; ADR Decision 3].** SEEDED-ONLY: no entry of the answer has a `firmware` key, and the body has no `basis` key. Every entry has `own: true`. With a header added to the state at `39998:<OTHER>:dog`, labelled `ConceptHeader`, that entry has `own: false` and the 41 others `own: true`. With `noAssistant`, every entry has `own: false`.

### The node-json read (AC4; ADR Decision 4)

- **TR6 [AC4].** SEEDED-ONLY: `node-json` with `uuid: [cg('word'), cg('dog'), cg('no-such-concept')]` answers 200, `success: true`, `count: 3`, and `nodes` of three entries whose `uuid` values are those three in that order. The first two have `json.graph.nodes`, an array that includes an entry whose `uuid` is `header('word')` and `header('dog')` in turn, and `json.graph.relationships`, a non-empty array. The third has `json: null`.
- **TR7 [AC4].** SEEDED-ONLY: `uuid` as one string, `cg('dog')`, answers `count: 1` with that entry. `uuid: [cg('dog'), cg('word'), cg('dog')]` answers `count: 2`, in the order `cg('dog')`, `cg('word')`.
- **TR8 [AC4].** A header's address works as well as a concept graph's: `uuid: [header('dog')]` over SEEDED-ONLY answers `json.conceptHeader.oNames.singular` equal to `dog`. The node there has no `NostrEvent` label.
- **TR9 [AC4].** An `lmdb:` reference is followed. Take SEEDED-ONLY with the `json` tag of the node at `cg('dog')` set to the text `lmdb:tr9-key`, and `lmdb: [['tr9-key', { graph: { nodes: [{ slug: 'x', uuid: 'u' }] } }]]`. The entry's `json` equals that object. With the same state and no `lmdb` entry, `json` is null. In neither answer does the text `lmdb:` appear.
- **TR10 [AC4].** The value must be a JSON object. With the tag at `cg('dog')` set to `not json`, to `[1,2]` and to `"text"` in turn, `json` is null each time and the status is 200.
- **TR11 [AC4].** Refusals, each 400 with `success: false` and a string `error`: no `uuid`; 51 distinct values; a value that is the empty string; a value of 513 characters. Exactly 50 distinct values answers 200 with `count: 50`.
- **TR12 [AC4].** With `failReads`, `node-json` answers 500 with `success: false` and a string `error`, and `concept-headers` does the same.
- **TR13 [AC4, AC12].** `registered` includes `/api/concept-graph/node-json`, `/api/concept-graph/firmware-concept/:slug` and the six paths the file registers today.

### The files of these reads (AC9, AC10; ADR Decisions 9 and 12)

- **TR14 [AC9, AC10].** A source check over `src/api/concept-graph/index.js`, `src/lib/conceptHeaders.js`, `src/lib/conceptCoreNodes.js`, `src/lib/nodeJson.js` and `src/lib/installedFirmware.js`: each exists; none matches `normalize\/firmware['"]`; none matches `TAPESTRY_FIRMWARE_DIR|\.\.\/firmware\/(active|versions)\b`. `test/operations/firmware-files-readers.test.js`, read as text, names none of the five.

### The `tapestry` concept's address (AC12; ADR Decision 12)

`LISTED` is `H.seedFirmware(F.emptyGraph(), { list: { version: '1.0.0' } })`: the kernel table's headers with a list that names them. `minusTapestry(state)` is a state with its `header('tapestry')` node and that node's relationships removed.

- **TC1 [AC12].** SEEDED-ONLY: `firmware-concept` with slug `tapestry` answers 200 `{ success: true, slug: 'tapestry', installed: true, address: header('tapestry'), basis: 'list' }`.
- **TC2 [AC12].** TODAY: the same, with `basis: 'kernel'`.
- **TC3 [AC12].** KERNEL-ONLY: `{ success: true, slug: 'tapestry', installed: true, address: header('tapestry'), basis: 'kernel' }`. `minusTapestry(KERNEL-ONLY)` and EMPTY: `{ success: true, slug: 'tapestry', installed: false, address: null, basis: 'kernel' }`.
- **TC4 [AC12].** LISTED: `installed: true`, `address: header('tapestry')`, `basis: 'list'`. `minusTapestry(LISTED)`: `installed: false`, `address: null`, `basis: 'list'`.
- **TC5 [AC12].** `minusTapestry(KERNEL-ONLY)` with a node added at `header('tapestry')` that has the labels `ListItem` and `TapestryNode` and no `ConceptHeader`: `installed: false`.
- **TC6 [AC12].** A kernel slug works: `word` over SEEDED-ONLY answers `installed: true` and `address: header('word')`.
- **TC7 [AC12].** `dog` answers 404 with `success: false` and a string `error`, over SEEDED-ONLY and over EMPTY. `dog` is firmware's, and no page may ask for it until the kernel table names it.
- **TC8 [AC12].** With `noAssistant` over SEEDED-ONLY: 200, `installed: false`, `address: null`. With `failReads`: 500 with `success: false`.
- **TC9 [AC12].** The reader, required directly in a child with no folder, after `ensure` over TODAY, SEEDED-ONLY and EMPTY: `KERNEL.slugs` includes `tapestry` and equals the helper's `SLUGS` as a set; `conceptAddress('tapestry')` is `header('tapestry')`; `conceptAddress('dog')` over TODAY is null; `concepts()` over TODAY has `KERNEL.slugs.length` entries and over SEEDED-ONLY 41; `ownsHeader(header('dog'))` is true, and `ownsHeader('39998:<OTHER>:dog')`, `ownsHeader('39999:<TA>:dog')`, `ownsHeader('39998:<TA>:')` and `ownsHeader(7)` are false, and with no assistant key all five are false. The case runs through a small child of its own, or through `conceptGraphRoutesChild.js` with a `reader` call that answers these values.

### The lib, with injected dependencies (AC9; ADR Decision 4)

`src/lib/nodeJson.js` is required directly. `runCypher`, `resolveValue` and `relName` are injected, and no connection is opened.

- **NJ1 [AC9].** `readNodeJson(['a', 'b'], deps)` with `relName: () => 'TAGGED_X'` and a recording `runCypher`: every statement text holds `[:TAGGED_X]`, none holds `HAS_TAG`, and each call's parameters hold one of the two addresses as `uuid`. `relName` was called with `'HAS_TAG'`.
- **NJ2 [AC9].** `nodeJsonCypher('T')` holds `NostrEvent|TapestryNode`, `{uuid: $uuid}`, `[:T]` and `type: 'json'`, and returns the alias `json`.
- **NJ3 [AC4].** `runCypher` answering `[{ json: '{"graph":{"nodes":[]}}' }]` for `'a'` and `[]` for `'b'`: the answer is `[{ uuid: 'a', json: { graph: { nodes: [] } } }, { uuid: 'b', json: null }]`. With `resolveValue` mapping `'lmdb:k'` to an object, a row `{ json: 'lmdb:k' }` answers that object.
- **NJ4 [AC9].** The file's text with comments stripped (`S.stripComments`) matches none of `\[:[A-Z_]+\]`, `39998` and `39999`. It writes no relationship name and builds no address.

### The fixture (AC11; ADR Decision 11)

- **TR15 [AC11].** The answers below equal `tests/brainstorm/fixtures/tapestries-seeded.json`. With `UPDATE_FIXTURES=1` the case writes the file and passes. When the file is absent the case fails and says to run with `UPDATE_FIXTURES=1`.

  ```
  {
    "ta": "<TA>",
    "seeded": {
      "conceptHeaders": <concept-headers over SEEDED-ONLY>,
      "tapestryConcept": <firmware-concept/tapestry over SEEDED-ONLY>,
      "nodeJson":       <node-json over SEEDED-ONLY for [cg('word'), cg('dog')]>,
      "coreNodes":      { "<header('dog')>": <core-nodes over SEEDED-ONLY for header('dog')> }
    },
    "kernel": {
      "conceptHeaders": <concept-headers over KERNEL-ONLY>,
      "tapestryConcept": <firmware-concept/tapestry over KERNEL-ONLY>
    },
    "empty":  {
      "conceptHeaders": <concept-headers over EMPTY>,
      "tapestryConcept": <firmware-concept/tapestry over EMPTY>,
      "nodeJson":       <node-json over EMPTY for [cg('word'), cg('dog')]>
    }
  }
  ```

  If an answer holds a time or a random key, the case masks it in the answer and in the file before it compares, as RG12 of story 96 masks the list's `at`.

## Node: the pages' pure code and wiring (`test/tapestries-pages-read-graph.test.js`)

`ui/src/pages/tapestries/conceptOptions.mjs` and `tapestryDraft.mjs` are loaded by dynamic `import()`, as `test/graph-only-concepts-in-tapestries.test.js` loads them. `FX` is the fixture file, and `TA` is `FX.ta`.

### P-class: `conceptOptions.mjs` (AC1, AC2, AC5, AC7)

- **P1 [AC1].** The module exports `optionFromHeader`, `conceptOptionsFromHeaders`, `importGraphsFromNodeJson` and `addressChunks`. It does not export `optionFromEvent`, `mergeConceptOptions` or `importGraphsFromCoreNodes`.
- **P2 [AC1, AC13].** `conceptOptionsFromHeaders({ graphHeaders })` with three headers marked `own: true` named `cow`, `ant`, `bee`, one of them given twice, one header with `own: false`, and one with no `own` key: the answer has three options, in the order `ant`, `bee`, `cow`. The mark decides, and the handle's author does not: a header at `39998:<OTHER>:yak` with `own: true` is offered, and one at `39998:<TA>:emu` with `own: false` is left out, whatever `taPubkey` is passed. Each option has the six keys `handle`, `shortSlug`, `conceptGraphSlug`, `descriptiveSlug`, `name` and `searchText`.
- **P3 [AC1].** A relay source is ignored. `conceptOptionsFromHeaders({ graphHeaders: [dog's header, own], relayEvents: [a kind 39998 event for cow signed by TA] })` answers one option, `dog`.
- **P4 [AC1].** `conceptOptionsFromHeaders` answers `[]` for no argument, for `graphHeaders` undefined, and for `graphHeaders` holding `null`, a number and an entry with no `handle`. A header whose `json` is null is offered under its d-tag. A header whose `json.conceptHeader.oNames.singular` is a number is offered with a string `name` (the rule P12 of the older suite pins).
- **P5 [AC2].** `conceptOptionsFromHeaders({ graphHeaders: FX.seeded.conceptHeaders.headers })` has an option whose `handle` is `39998:<TA>:dog`, `name` is `dog`, `conceptGraphSlug` is `dog` and `descriptiveSlug` is `concept-header-for-the-concept-of-dogs`, and one for `word`. Passing those two options as `members` to `buildTapestryDraft` (with `title`, `taPubkey: TA`, `tapestryConcept: FX.seeded.tapestryConcept.address` and a `dTagSuffix`) gives a `graph.imports` whose `uuid` values are exactly the two `uuid` values of `FX.seeded.nodeJson.nodes`, and each of those entries has a non-null `json.graph`. The address the draft writes is an address the graph answers.
- **P6 [AC7].** Over `FX.kernel.conceptHeaders.headers` the answer has one option per header, each `name` equal to its `shortSlug`. Over `FX.empty.conceptHeaders.headers` it is `[]`.
- **P7 [AC5].** `importGraphsFromNodeJson(entries)` answers a `Map`. Given `[{ uuid: 'a', json: { graph: { nodes: [] } } }, { uuid: 'b', json: null }, { uuid: 'c', json: { word: {} } }, { uuid: 'd', json: { graph: 'text' } }, { uuid: 7, json: { graph: {} } }, null]` the map has one key, `'a'`, whose value is that `graph` object. Given `undefined`, an object or a string it is an empty `Map`.
- **P8 [AC5].** `importGraphsFromNodeJson(FX.seeded.nodeJson.nodes)` has both addresses. `importGraphsFromNodeJson(FX.empty.nodeJson.nodes)` is empty.
- **P9 [AC5].** `addressChunks(list)` with 120 distinct strings answers three arrays of 50, 50 and 20, in order. Duplicates are dropped, and a non-string or empty entry is dropped. `addressChunks([], 50)` and `addressChunks(undefined)` answer `[]`. `addressChunks(list, 20)` answers arrays of at most 20.

### P-class: the `tapestry` concept's address is given, never built (AC13)

`MOVED` is `39998:<OTHER>:tapestry-moved`, an address the kernel rule would not build for `TA`.

- **P10 [AC13].** `buildTapestryDraft({ title, members, taPubkey: TA, tapestryConcept: MOVED, dTagSuffix })`: the unsigned event's `z` tag is `MOVED`, and the event's tags, as JSON text, do not hold `39998:<TA>:tapestry`. With `tapestryConcept` missing, null or `''` it throws `A tapestry needs the instance's tapestry concept.`
- **P11 [AC13].** `tapestryRows.mjs` does not export `tapestryConceptOf`. `heldTapestries(rows, MOVED)` drops a row whose `concept` is `MOVED` and keeps rows under `39998:<TA>:tapestry` and under `39998:<OTHER>:tapestry`. `heldTapestries(rows, null)` and `heldTapestries(rows, '')` keep all three.
- **P12 [AC13].** No file under `ui/src/pages/tapestries/`, with comments stripped, matches `` `39998:\$\{ `` (a template that starts a header's address) or `'39998:' \+`. `ui/src/api/firmwareConcept.js` and `useTapestryConcept.js` hold neither `39998` nor `39999`.

### S-class: source assertions (AC1, AC4, AC5, AC8, AC12 to AC14)

The harness has no DOM, so the hooks are checked as text, as the older suite checks them.

- **S1 [AC1].** `useConceptOptions.js` calls `fetchConceptHeaders` and `conceptOptionsFromHeaders`. It holds none of `queryRelay`, `39998` and `allSettled`, and it does not import `../../api/relay`. It still has a `catch` that calls `setConceptsError(` and a `finally` that calls `setConceptsLoading(false)`. It holds no 64-character hex literal.
- **S2 [AC5, AC6].** `useTapestryGraph.js` calls `fetchNodeJson` and `importGraphsFromNodeJson`. It holds neither `fetchConceptCoreNodes` nor `importGraphsFromCoreNodes`. `readByUuid(` appears at least three times (its definition, the element's read and an import's read), and `composeGraph` is still called.
- **S3 [AC8].** `useTapestryGraph.js` holds `graphFailed`. `TapestryDetail.jsx` holds the line `The graph couldn't be read, so this page shows what the relay holds.` and reads `graphFailed`.
- **S4 [AC5].** `ui/src/api/nodeJson.js` exists, exports `fetchNodeJson`, holds `/api/concept-graph/node-json` and calls `addressChunks`.
- **S5 [AC4].** `src/api/concept-graph/index.js` registers `GET /api/concept-graph/node-json` and requires `../../lib/nodeJson` and `../../lib/installedFirmware`. `src/middleware/routeAccess.js` has `'GET /api/concept-graph/node-json': PUBLIC_READ`. `src/api/openapi.yaml` has the path `/api/concept-graph/node-json`, and `test/fixtures/openapi-known-gaps.json` does not name it. `BIBLE.md` names the route.
- **S6 [story, out of scope].** What the story leaves alone is still there. `TapestryDetail.jsx` calls `fetchConceptCoreNodes` for a member's detail pane. `Index.jsx` calls `queryRelay` and `cypher(HELD_TAPESTRIES_CYPHER`. `tapestryDraft.mjs` still writes an import's address ending `-concept-graph`.
- **S7 [AC13].** `ui/src/pages/tapestries/conceptOptions.mjs` holds neither `39998` nor `taPubkey`.
- **S8 [AC12, AC13].** `ui/src/api/firmwareConcept.js` exports `fetchFirmwareConcept` and holds `/api/concept-graph/firmware-concept/`. `useTapestryConcept.js` calls it. `Index.jsx` and `useCreateTapestry.js` use `useTapestryConcept`, and neither holds `tapestryConceptOf`. The route is registered in `src/api/concept-graph/index.js`, is `PUBLIC_READ` in `src/middleware/routeAccess.js`, has a path in `src/api/openapi.yaml`, and is named in `BIBLE.md`.
- **S9 [AC14].** `Index.jsx` holds `The tapestry concept is not installed on this instance, so it has no Tapestries of its own.` `NewTapestry.jsx` holds `The tapestry concept is not installed on this instance, so a Tapestry can't be made here.` Both hold `Could not read the tapestry concept:`.

## Browser (`tests/brainstorm/tapestries-pages-read-graph.spec.js`)

The spec follows `tests/brainstorm/firmware-explorer-reads-graph.spec.js`: the same skip when `BRAINSTORM_SERVER_ACCESSIBLE` is not `true`, the same frame mocks, the same `bundleContains` helper, and a catch-all for `**/api/**` registered first that answers 599 and is counted in `log.unmocked`. Its header comment gives the three commands that build the UI, serve it and run the spec, as that spec's does.

### The mock

`FX` is `require('./fixtures/tapestries-seeded.json')`, and `TA` is `FX.ta`. `GET /api/assistant/pubkey` answers `TA`. The viewer is the owner unless a case says otherwise.

- **The `tapestry` concept.** `GET /api/concept-graph/firmware-concept/tapestry` answers `{ success: true, slug: 'tapestry', installed: true, address: MOVED, basis: 'list' }`, where `MOVED` is `39998:<OTHER>:tapestry-moved`. A page that builds the address itself scans and tags with another value, and fails. A case that says `tapestryConcept: <section>` answers that section's `tapestryConcept` in its place. `ELEMENT`'s `z` tag is `MOVED`.
- **Graph.** `GET /api/concept-graph/concept-headers` answers `fx.conceptHeaders`, where `fx` is `FX.seeded` unless the case names another section. `GET /api/concept-graph/node-json` reads the request's `uuid` values and answers `{ success: true, count, nodes }`, with each entry taken from `fx.nodeJson.nodes` by `uuid`, or `{ uuid, json: null }` for an address the fixture lacks. `GET /api/concept-graph/node/<handle>/core-nodes` answers `fx.coreNodes[handle]`, or `{ success: true, handle, found: false, nodes: {} }`. Each request is logged in `log.graph` with its path and `uuid` values. With `graphDown` every concept-graph route answers 500 `{ success: false, error: 'graph unavailable' }`.
- **Relay.** `GET /api/strfry/scan` parses the `filter` query value and logs it in `log.scans`. It answers from `relay`, a list of events the case gives: every event whose `kind` is in the filter's `kinds`, whose `pubkey` is in `authors` when the filter has one, and whose `d` tag is in `#d` when the filter has one.
- **Publish.** `POST /api/strfry/publish` records the body in `published` and answers `{ success: true, event }`.

Events the cases use, each signed by `TA` unless named:

- `ELEMENT`: a kind 39999 event with `d` tag `tapestry-seeded-a1b2c3d4`, a `z` tag `MOVED`, and a `json` tag holding `tapestry: { slug, title: 'Seeded', description }` and `graph: { graphType: 'tapestry', nodes, relationshipTypes: [], relationships: [], imports }`. `nodes` holds one entry per member, `{ slug: <the header's word.slug in the fixture>, uuid: <its handle>, name }`. `imports` holds `{ slug: 'concept-graph-for-<slug>', uuid: cg(<slug>) }` per member. The members are `word` and `dog` unless the case says.
- `OLD_DOG_HEADER`: a kind 39998 event with `d` tag `dog` whose JSON names the concept `hound`.
- `COW_HEADER`: a kind 39998 event with `d` tag `cow` whose JSON names the concept `cow`. The fixture's graph has no `cow`.
- `OLD_DOG_GRAPH`: a kind 39999 event with `d` tag `dog-concept-graph` whose `graph` block has five nodes with slugs `old-1` to `old-5` and no relationships.
- `CAT_GRAPH`: a kind 39999 event signed by `OTHER` with `d` tag `cat-concept-graph` whose `graph` block has two nodes, `cat-header` and `cat-superset`, one relationship type `IS_THE_CONCEPT_FOR` and one relationship between them.

`expected(graphs)` is a helper in the spec that gives the counts the page prints: the number of distinct node `slug` values across the given `graph` blocks, and the number of distinct `from|type|to` relationships. The page prints them as `<n> nodes · <m> edges`.

### Cases

- **B0 [prerequisite].** The served bundle contains `The graph couldn't be read, so this page shows what the relay holds.` When it does not, the case fails and says to rebuild the UI.
- **B1 [AC2].** `relay: []`. On `/tapestry/tapestries/new`, typing `dog` in the concept search shows an option named `dog`, and typing `word` shows one named `word`. With a title filled in, `dog` picked and the form submitted, one body is published. Its event's `json` tag has `graph.nodes` with one entry whose `uuid` is `39998:<TA>:dog`, and `graph.imports` with one entry whose `uuid` is the `uuid` of the `dog` entry of `FX.seeded.nodeJson.nodes`.
- **B2 [AC1].** After B1's page has loaded its picker, `log.scans` holds no filter whose `kinds` includes 39998.
- **B3 [AC3].** `relay: [OLD_DOG_HEADER, COW_HEADER]`. On the create form, typing `hound` shows "No concepts match", typing `cow` shows "No concepts match", and typing `dog` shows the option `dog`.
- **B4 [AC2, AC5].** `relay: [ELEMENT]`. On the Tapestry's page, the sidebar has buttons named `word` and `dog`, and the integration graph prints the counts `expected([ELEMENT's graph, the two fixture graph blocks])`. The line of AC8 about the graph is absent. `log.graph` holds one `node-json` request, whose `uuid` values are the two import addresses, and no `core-nodes` request. `log.scans` holds no filter with a `#d` of `word-concept-graph` or `dog-concept-graph`.
- **B5 [AC3].** `relay: [ELEMENT, OLD_DOG_GRAPH]`. The counts are the same as B4's, and no scan asked for `dog-concept-graph`. The older letter is never read.
- **B6 [AC6].** `ELEMENT` with a third import, `{ slug: 'concept-graph-for-cat', uuid: '39999:<OTHER>:cat-concept-graph' }`, and `relay: [ELEMENT, CAT_GRAPH]`. The counts are `expected([ELEMENT's graph, the two fixture blocks, CAT_GRAPH's block])`. `log.scans` holds exactly one filter with a `#d` that ends `-concept-graph`, and it is for `cat-concept-graph` with `authors: [OTHER]`.
- **B7 [AC5].** An import with no member node. `ELEMENT` with members `word` only and imports for `word` and `dog`. The counts are `expected([ELEMENT's graph, the two fixture blocks])`, and no scan asked for `dog-concept-graph`.
- **B8 [AC8].** `graphDown`, `relay: [ELEMENT, OLD_DOG_GRAPH]`. The Tapestry's page shows `The graph couldn't be read, so this page shows what the relay holds.` The counts are `expected([ELEMENT's graph, OLD_DOG_GRAPH's block])`. On the create form with `graphDown`, the page shows text that starts `Could not load concepts:` and no "Loading concepts…" remains.
- **B9 [AC7].** `fx: FX.empty`, `relay: []`. The create form shows `No concepts found on this instance.` With `fx: FX.kernel`, typing `relationship-type` shows an option of that name.
- **B10 [AC13].** `relay: [ELEMENT]`. On `/tapestry/tapestries`, the table has a row titled `Seeded`. `log.scans` holds a filter with `kinds: [39999]` and `'#z': [MOVED]`, and no filter whose `#z` holds `39998:<TA>:tapestry`. The body of the `POST /api/neo4j/query` request has `params.ownConcept` equal to `MOVED`. In B1, the published event's `z` tag is `MOVED`.
- **B11 [AC14].** `tapestryConcept: FX.empty`. View Tapestries shows `The tapestry concept is not installed on this instance, so it has no Tapestries of its own.`, makes no scan with a `#z`, and sends `params.ownConcept` as `''`. With the graph read answering one held Tapestry under `39998:<OTHER>:tapestry`, its row is listed. The create form shows `The tapestry concept is not installed on this instance, so a Tapestry can't be made here.` and has no title field. (`FX.kernel` answers installed since the table holds `tapestry`, so it is not used here.)
- **B12 [AC14].** With the `firmware-concept` route answering 500 `{ success: false, error: 'graph unavailable' }`, both pages show text that starts `Could not read the tapestry concept:` and neither stays loading.
- **Every case** ends by asserting that `log.unmocked` is empty.

## Review round 1

Each case names the finding it answers, and the mutant it kills where the review ran one.

### Node: the routes (`test/operations/tapestries-routes-read-graph.test.js`)

- **TR15, the `down` section (finding 2).** The fixture gains `down: { conceptHeaders, tapestryConcept, nodeJson }`, each `{ status, body }`: what the handlers answer over SEEDED_ONLY with every read failing. Each is a 500 with `success: false`. The browser check answers Neo4j being down from it.
- **TC11 (finding 1).** With every read failing, over SEEDED_ONLY and over EMPTY, `firmware-concept/tapestry` answers 500 with `success: false`, an error, `slug: 'tapestry'` and `address: 39998:<TA>:tapestry`, the kernel rule's address from the reader. `installed` is absent or null. With no assistant key the 500 gives `address: null`.
- **TC10 (finding 7, F6).** KERNEL_ONLY without its tapestry header, and a concept header at that address labelled `NostrEvent` and `ConceptHeader` with no `TapestryNode`: installed at the kernel rule's address, basis kernel.
- **TR16 (finding 4, N8).** A firmware whose `HAS_TAG` element has alias `TAGGED_AS`, and a node whose json tag hangs on `TAGGED_AS`: `node-json` answers its JSON. Without the load the read uses the kernel's name and answers null.
- **TR17 (finding 4, H1).** Over SEEDED_ONLY, `concept-headers` runs neither of the reader's load reads: no logged read returns `installed` or names `relationshipType`.
- **TR18 (finding 3, F10).** `src/api/concept-graph/index.js`, comments stripped, holds no `39998`, `TA_PUBKEY`, `getOwnerAssistantPubkey` or `assistantKeys`, and `handleFirmwareConcept` calls `installedFirmware.conceptAddress(slug)`.
- **TR19 (finding 7, D2).** The OpenAPI document's `uuid` parameter of `node-json` is an array with `maxItems: 50` of strings with `minLength: 1` and `maxLength: 512`, the numbers the route keeps.
- **TR20 (finding 7, N3, N6, N10).** An address of exactly 512 characters answers 200. 51 values of which 50 are distinct answer 200 with count 50: the limit counts distinct addresses, as the OpenAPI document says. `5`, `{ a: 'b' }`, `[cg('dog'), 7]`, `[['nested']]` and `{ length: '3' }` each answer 400.
- **NJ5 (finding 7, J7).** `readNodeJson(['a', 'b', 'a', 'b', 'a'])` runs two statements, `a` then `b`, and answers two entries.

### Node: the pages (`test/tapestries-pages-read-graph.test.js`)

- **P13 (finding 7, U2, U3, U5).** A header with `own: 'yes'` or `own: 1` is not offered. Of two headers at one handle, the first is offered. A `graph` block that is an array maps nothing.
- **P14 (finding 5).** `conceptOptions.mjs` exports `ADDRESS_MAX_LENGTH` (512), `NODE_JSON_QUERY_MAX` (at most 7,168) and `overLongAddresses`. `addressChunks` leaves out an address of 513 characters and keeps one of 512. Fifty addresses of about 1,250 encoded characters each take several chunks, all kept in order, each chunk at most 50 addresses with a query no longer than `NODE_JSON_QUERY_MAX`.
- **P15 (findings 5 and 6, V17, V18).** `fetchNodeJson`, with a stand-in `fetch` and `console.warn`, over 51 imports, an address with `&` in its d-tag and one of over 600 characters. Every address but the long one is answered, the `&` address arrives whole, the long one is never sent, there is more than one request, each URL is under 8 KB, and a warning names 512.
- **S10 (finding 1).** The client puts a failed answer's `address` on its error, `useTapestryConcept` exposes `relayAddress`, `Index.jsx` holds the relay line and scans by `relayAddress`, and none of the three builds an address.

### Browser

- The mock's `down` option answers the three concept-graph reads with `FX.down`'s status and body, the `tapestry` concept's address moved to `MOVED`. It answers the directory's graph read with 500. Its `gateway` option answers `firmware-concept` with a 502 HTML page. `graphDown` and `conceptDown` are gone. The frame answers `GET /api/publish-policy`.
- **B8 [AC8, AC14] (finding 2).** `down`, `relay: [ELEMENT, OLD_DOG_GRAPH]`. The Tapestry's page shows the line of AC8 and the relay's counts. Typing `cow` in its add control shows `Could not load concepts:` and no "Loading concepts…". The create form shows `Could not read the tapestry concept:`, not the not-installed line, and no title field.
- **B9 [AC7] (finding 2).** `fx: FX.empty` with `tapestryConcept: FX.empty.tapestryConcept`. The create form shows the not-installed line, no title field and no "No concepts found on this instance.". On the Tapestry's page, typing `dog` in the add control shows "No addable concepts match". With `fx: FX.kernel` and `FX.kernel.tapestryConcept`, `relationship-type` is offered.
- **B12 [AC14] (finding 7, V9).** `gateway`, `relay: [ELEMENT]`. View Tapestries shows `Could not read the tapestry concept:`, neither the relay line nor the not-installed line, no `Loading`, and makes no `#z` scan. The create form shows the failed-read line and not the not-installed line.
- **B13 [AC14] (finding 1).** `down`, `relay: [ELEMENT]`. View Tapestries shows `The graph couldn't be read, so this list shows only the Tapestries the relay holds under this instance's tapestry concept.`, lists `Seeded`, shows neither the failed-read line nor the not-installed line, and makes one `#z` scan, for `[MOVED]`. With the graph up the same page lists `Seeded` without the relay line.
- **B14 [AC13] (finding 3, V23).** `relay: []`, a NIP-07 signer for the owner. The create form with `dog` picked and "my own key" chosen publishes one body with `signAs: 'client'` and the `z` tag `MOVED`.

### What fails before the fixes

- TR15 (no `down` section), TC11 (the 500 gives no address), TR17 (the load's reads run).
- P14, P15, S10.
- B8 and B13 (no `down` section).
- The rest pin what the code already does, and each kills the mutant its finding names: TR16 N8, TR18 F10, TR19 D2, TR20 N3, N6 and N10, TC10 F6, NJ5 J7, P13 U2, U3 and U5, P15 V17 and V18, B12 V9, B14 V23.

## Existing suites re-aimed

The picker no longer merges the relay, and the import lookup no longer goes through core nodes. These cases assert the old behaviour and change with the code.

- **RA1, `test/graph-only-concepts-in-tapestries.test.js`.**
  - The export check near the top lists the module's functions: it names the four of P1.
  - P2 compared `optionFromHeader` with `optionFromEvent`: removed, with a comment that points here.
  - P4, P5, P7, P8, P11 and P12 call `mergeConceptOptions`: each calls `conceptOptionsFromHeaders` with the same graph headers and no relay events, and keeps its assertions about the graph's side.
  - P6 asserted that a header only the relay holds is still offered: it now asserts the reverse, as P3 here does.
  - P7 left out a concept under another key's handle: its headers now have `own`, and the one left out is the one marked `own: false`. Every graph header the suite's cases build gains `own: true`.
  - P10 and the second half of P11 call `importGraphsFromCoreNodes`: each calls `importGraphsFromNodeJson` with `[{ uuid: <the concept graph's uuid>, json: { graph } }]`.
  - S3 asserted the relay scan, the merge and `allSettled`: it asserts S1 here.
  - S4 asserted the core-nodes lookup: it asserts S2 here.
  - U1 to U5, P1, P3, P9, S1, S2, S5 to S8 and H1 are unchanged and still pass.
- **RA2, `test/add-a-concept-to-a-tapestry.test.js`.** S6 asserts that `useConceptOptions.js` holds the kind 39998 scan. It asserts that the hook exists, that `useCreateTapestry.js` and `AddConceptToTapestry.jsx` use it, and that the hook reads `fetchConceptHeaders`.
- **RA3, `test/create-tapestry.test.js`.** The case whose message names `queryRelay({kinds:[39998], authors:[taPubkey]})` asserts the picker's read through `useConceptOptions`. Its assertion about the directory's read is unchanged.
- **RA4, `tests/brainstorm/tapestry-graph-only-concepts.spec.js`.**
  - The mock answers `GET /api/concept-graph/node-json` from the same concept-graph blocks its `core-nodes` answer holds, by `uuid`.
  - G5 expected the relay's concepts in the picker with the graph down. It now expects dog's concept graph from its letter, the line of AC8 on the page, and `Could not load concepts:` in the add control when `cow` is typed.
  - G7 made the options throw through a relay event with a null tag. The picker reads no relay event now, and P4 here requires that a malformed graph header does not throw. G7 is removed, with a comment that names P4. The hook's `catch` and `finally` stay pinned by S1 here and by S8 of the older Node suite.
  - G1 to G4 and G6 keep their assertions.
- **RA5, `tests/brainstorm/tapestry-create.spec.js`, `tapestry-add-concept.spec.js`, `tapestry-remove-concept.spec.js`.** Each gives the picker its concepts through kind 39998 events and answers `concept-headers` with none. Each now answers `concept-headers` with one `{ handle, name, json }` per header event it served, built from that event's `d` tag and `json` tag. Their catch-all for `/api/concept-graph/**` answers `{ success: true, found: false, nodes: {} }` for the new read, where `nodes` is not an array, so their imports still resolve from the relay and their other assertions hold.

- **RA6, the directory's suites and the create form's.**
  - `test/tapestries-under-another-concept.test.js`: cases that call `tapestryConceptOf` or pass a key to `heldTapestries` pass the concept's address. The source case for `Index.jsx` asserts `useTapestryConcept`.
  - `test/create-tapestry.test.js` and any Node case that calls `buildTapestryDraft`: each passes `tapestryConcept` and expects that value as the `z` tag.
  - Every browser spec that opens View Tapestries or the create form answers `GET /api/concept-graph/firmware-concept/tapestry` with `{ success: true, slug: 'tapestry', installed: true, address: '39998:<its TA>:tapestry', basis: 'kernel' }`. These are `tapestries-nav-and-directory`, `tapestries-under-another-concept`, `tapestry-create` and `tapestry-graph-only-concepts`.
  - Every mocked `concept-headers` answer gives each header `own: true`.

Any other spec under `tests/brainstorm/` that opens a Tapestries page changes the same way as RA5 and RA6.

## What must fail before the build

- TR5's `own` assertions, TR6 to TR13, TR15, NJ1 to NJ4, TC1 to TC9: the routes, the field, `src/lib/nodeJson.js` and the reader's two exports do not exist.
- P1 to P12, S1 to S5, S7 to S9: the module has the old exports, the hooks the old reads, and the UI builds the address.
- B0, B2, B3, B4's request assertions, B5 to B8, B10 to B12. B1 fails on its `z` tag.
- TR1 to TR4 and TR14's first three files pass before the build. They pin what the unchanged headers read answers in each state, and they stay as guards.

## Run

```
node test/operations/tapestries-routes-read-graph.test.js
node test/tapestries-pages-read-graph.test.js
node test/graph-only-concepts-in-tapestries.test.js
node test/operations/firmware-files-readers.test.js
npm test
```

The browser spec's three commands are in its header comment, and it needs a built UI served on a local port.
