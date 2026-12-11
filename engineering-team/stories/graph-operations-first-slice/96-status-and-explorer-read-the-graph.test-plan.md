# Test plan: Story 96, status, readiness and the Firmware Explorer read the graph

**Story:** `engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0096-status-and-explorer-read-the-graph.md`

## How the gate finds the suites

- Suites under `test/operations/` are found by `test/operations.test.js` through `test/helpers/discoverSuites.js`. Each exports `{ run }` from `graphOpsSuite.makeSuite`. No registry line is needed for them.
- The browser spec is under `tests/brainstorm/` and runs with the Playwright specs there (`playwright.config.js`).
- `test/brains-launcher-repo.test.js` is already in `test/registry.js`. Its ready-handler cases stay as they are and must still pass.

## Files

| File | New or changed | Holds |
|---|---|---|
| `test/operations/installed-firmware-concepts.test.js` | new | IC1 to IC6 |
| `test/operations/firmware-routes-read-graph.test.js` | new | RG1 to RG17, RD1 to RD10, CV1 to CV3 |
| `test/operations/lifecycle/status-firmware.test.js` | changed | FS cases re-aimed, FS17 to FS25 |
| `test/operations/lifecycle/status.test.js` | changed | P3 and P7's stand-ins answer `readInstallState`'s new keys |
| `test/helpers/installedFirmwareGraph.js` | changed | `listAlone`, a graph holding only a list |
| `test/operations/firmware-files-readers.test.js` | changed | FL1 at the new list, FL5 |
| `test/helpers/firmwareRoutesChild.js` | new | runs the routes' handlers in a child |
| `test/helpers/seedFirmwareFixtures.js` | changed | shares the seeded state; `statusFirmware` accepts an empty firmware folder |
| `tests/brainstorm/firmware-explorer-reads-graph.spec.js` | new | B0 to B7 |
| `tests/brainstorm/fixtures/firmware-explorer-seeded.json` | new | the routes' answers the spec serves |

## The states

Every Node case runs over one of these graph states, in the fakes the status suite already uses.

- **SEEDED**: the graph after `lifecycle seed-firmware` over `firmware/active`, built by `seedFirmwareFixtures.runSeed`, shared as `seededState()`. It holds 41 headers labelled `ListHeader`, `ConceptHeader` and `TapestryNode`, none labelled `NostrEvent`, and the installed-firmware list, version `1.0.0`. The status suite runs over it. The routes suite runs over `seededOverTodayState()`, today's install followed by seed-firmware, whose headers carry both labels, and calls seed-firmware alone SEEDED-ONLY. (The first version of this plan said seed-firmware labels its headers `NostrEvent`. It does not: review round 1, finding 1, and the owner's ruling in ADR 0096 Decision 4.)
- **TODAY**: the graph after today's install, as the status suite builds it for its `installedBy: 'install'` cases. It holds 41 labelled headers and no list.
- **EMPTY**: no nodes.
- **SEEDED-MINUS(slugs)**: SEEDED with the headers of the named slugs removed (the suite's `seededWithout`).
- **SEEDED-UNLABELLED(slug)**: SEEDED with the `NostrEvent` label taken off one header.

"No folder" means the child runs with `TAPESTRY_FIRMWARE_DIR` set to an empty throwaway folder (`childEnv(dir, { firmwareFolder })`). The files module throws there, so a stray file read fails the case. Every RG, RD and FS17 to FS25 case runs with no folder unless it says "carried", which means `TAPESTRY_FIRMWARE_DIR` is a copy of `firmware/active` (`F.copyFirmware`).

## The routes child

`test/helpers/firmwareRoutesChild.js` follows `test/helpers/firmwareInstallRouteChild.js`. It takes a state file and a list of calls, each `{ route, params }` with route one of `manifest`, `versions`, `install-status`, `ready`, `concept`, `install` (the POST). It loads `src/api/firmware/index.js` with `src/lib/neo4j-driver`'s `runCypher` answered by the Cypher fake over the state, registers the routes on a stand-in `app` that records each handler by path, calls each handler with `{ params }` and a `res` that records `status` and `json`, and prints `RESULT:` with one `{ status, body }` per call (status 200 when the handler set none). A spec option `failReads: true` makes every `runCypher` call throw `new Error('bolt://localhost secret detail')`. An option `noAssistant: true` removes the assistant key from the child's environment. `src/firmware/install.js` is a stand-in unless `realInstall: true`. `lmdb: [[key, value]]` puts entries into the child's store, under the test's folder.

## Coverage

| AC | Tests |
|---|---|
| AC1 | IC1 to IC6, RG1, RG2 |
| AC2 | RD1 to RD10, the existing cases in `test/brains-launcher-repo.test.js` |
| AC3 | RG3, RG4, RG5, RD9 |
| AC4 | RG6, RG7, RG8, RG14, RG15, RG16 |
| AC5 | RG9, RG10, RG16, RG17 |
| AC6 | FS re-aimed, FS17 to FS25 |
| AC7 | every RG, RD and FS17 to FS25 case (no folder); RG13 (the real install module); RD9 (seed-firmware alone); RG2, RG5, RG8, RD4, RD5, FS19, FS20 (no list, empty, no key) |
| AC8 | CV1 to CV3, RG11 |
| AC9 | RG12, B0 to B7 |
| AC10 | FL1, FL5 |

## The reader: `test/operations/installed-firmware-concepts.test.js`

These load the reader in the harness over `installedFirmwareGraph.seedFirmware` states, as story 80's suite does.

- **IC1** With a list (`seedFirmware(state, { list: true })`), after `ensure`, `concepts()` answers one `{ slug, address }` per header address in the list, each address `39998:<TA>:<slug>`, ordered by slug, and `basis()` is `'list'`.
- **IC2** A list that also names a header by another author (`extra` with a `39998:<other>:thing` address): `concepts()` leaves it out.
- **IC3** A list that names a non-kernel header of the assistant's (`39998:<TA>:dog`): `concepts()` includes `dog`, and the length is the kernel's slugs plus one. The suites count the kernel's slugs from `installedFirmwareGraph.SLUGS` (17 since `tapestry` joined the table), never from a written number.
- **IC4** With no list: `concepts()` is the kernel's slugs with their addresses, and `basis()` is `'kernel'`. The same holds before the first `ensure`.
- **IC5** With no assistant key: one entry per kernel slug, each `address: null`; `basis()` is `'kernel'`.
- **IC6** (review round 1, finding 2) A list that names no header of the assistant's, none at all or only another author's (`installedFirmwareGraph.listAlone`): the kernel's slugs at their addresses, and `basis()` is `'kernel'`.

## The routes: `test/operations/firmware-routes-read-graph.test.js`

### Install state and install-status

- **RG1** SEEDED, call `install-status`. Body: `success: true`, `installed: true`, `partial: false`, `installedCount: 41`, `totalCount: 41`, `missing: []`, `installedSlugs` the 41 slugs, `activeVersion: '1.0.0'`, `installedVersion: '1.0.0'`, `carriedVersion: null`, `basis: 'list'`.
- **RG2** TODAY. Body: `installed: true`, `installedCount` and `totalCount` the number of the kernel's slugs (17), `installedSlugs` the kernel's slugs, `basis: 'kernel'`, `installedVersion: null`, `activeVersion: null`.
- **RG3** SEEDED-MINUS(['dog', 'word']). Body: `installed: false`, `partial: true`, `installedCount: 39`, `missing` holds exactly `dog` and `word`.
- **RG4** SEEDED, carried, with the copy's manifest version made `1.1.0`. Body: `activeVersion: '1.1.0'`, `carriedVersion: '1.1.0'`, `installedVersion: '1.0.0'`, `totalCount: 41`. The carried manifest also names a 42nd concept `zebra`; `missing` is `[]`, because the count is of the installed firmware.
- **RG5** EMPTY: `installed: false`, `partial: false`, `installedCount: 0`, `totalCount` the kernel's 17, `basis: 'kernel'`. EMPTY with `noAssistant`: the same, and `success: true`. `failReads`: `success: false` with an `error` string.

### Manifest

- **RG6** SEEDED, call `manifest`. Body: `success: true`, `version: '1.0.0'`, `date` equal to the list's `at`, `basis: 'list'`, `problems: []`, `concepts.length === 41`. The entry for `word` has `name`, `plural`, `pluralSlug` and `description` equal to the values in `firmware/active/concepts/word/concept-header.json` (the test reads that file itself as the oracle; the child has no folder). Every entry has `categories: []`. `categories` is `[]`, and `elements`, `enumerations` and `sets` are `{}`.
- **RG7** SEEDED. `relationshipTypes` has one entry per relationship-type element in the list. The entry for `CLASS_THREAD_INITIATION` is `{ slug: 'CLASS_THREAD_INITIATION', alias: 'IS_THE_CONCEPT_FOR', name, description }` with `name` and `description` equal to the element file's `relationshipType.name` and `word.description`.
- **RG8** TODAY: `version: null`, `date: null`, `basis: 'kernel'`, `concepts.length` the kernel's 17, and the kernel table's fourteen relationship types. EMPTY: `success: true`, one concept per kernel slug, each with `name` equal to its slug, `plural` the slug plus `s`, and `description: ''`. `failReads`: `success: false`.

### Concept

- **RG9** SEEDED, call `concept` with `{ slug: 'word' }`. Body: `success: true`, `slug: 'word'`, `installed: true`, `name` and `description` as RG6's oracle, `nodes.header.uuid === '39998:<TA>:word'`, and `nodes` has the eight keys `header`, `superset`, `schema`, `primaryProperty`, `properties`, `ptGraph`, `coreGraph`, `conceptGraph`.
- **RG10** Four cases. SEEDED with `{ slug: 'nope' }`: `success: false`, `error: '"nope" is not a firmware concept'`. SEEDED-MINUS(['dog']) with `{ slug: 'dog' }`: `success: true`, `installed: false`, `nodes: {}`. SEEDED plus a second `ListHeader` by another author whose `names` tag is `word`, placed first in the state: `nodes.header.uuid` is still the assistant's address. No `slug`: status 400.

### Versions and the carried file

- **RG11** SEEDED, call `versions`. Body has `success: true` and `installed` equal to `{ version: '1.0.0', at, source }` from the list. TODAY: `installed: null`.
- **CV1** `carried({ activeDir, versionsDir })` over two throwaway folders that do not exist: `{ version: null, versions: [], activeDir: null }`, and it does not throw.
- **CV2** Over a versions folder with `v1/manifest.json` (version `1.0.0`, two concepts, one relationship type) and `v2/` with a manifest that is not JSON, and an active link to `versions/v1`: `version: '1.0.0'`, `activeDir: 'v1'`, `versions[0]` equal to today's shape (`dir`, `version`, `date`, `description`, `conceptCount: 2`, `relationshipTypeCount: 1`, `elementCategories`), and `versions[1]` equal to `{ dir: 'v2', error }`.
- **CV3** `require('../../src/api/firmware/carried.js')` in a child with `TAPESTRY_FIRMWARE_DIR` at a copy whose manifest version is `9.9.9`: `carried().version === '9.9.9'`.

### Review round 1, the routes

- **RG13** (finding 3) SEEDED with no folder and the real `src/firmware/install.js`: the five GETs and `POST /api/firmware/install` register; each GET answers; the POST answers 503 `{ success: false, error }`, the error saying the instance carries no firmware files and naming no path.
- **RG14** (finding 4, X31) SEEDED, carried at `1.1.0`: the manifest route answers `version: '1.0.0'` and the list's date.
- **RG15** (finding 4, X20) SEEDED with the `AUTHORS` element's category changed: the manifest's `problems` holds one `differs-from-kernel` naming `AUTHORS`.
- **RG16** (finding 4, X28) SEEDED with `concept-header`'s json tag moved into the store as an `lmdb:` reference: the manifest and concept routes name it from the store.
- **RG17** (finding 4, X23) SEEDED: the concept route names `concept-header` from its header's JSON, whose name differs from the slug.

### The page's fixture

- **RG12** SEEDED, calls `manifest`, `versions`, `install-status`, `concept` for `word`, and TODAY, `manifest` and `install-status`. The bodies, as `{ manifest, versions, installStatus, concept: { word }, today: { manifest, installStatus } }`, deep-equal `tests/brainstorm/fixtures/firmware-explorer-seeded.json` after the list's `at` and `date` values are replaced by the string `<at>` on both sides. With `UPDATE_FIXTURES=1` in the environment the test writes the file and passes; the failure message names that variable.

### Readiness

Each calls `ready` in the routes child, with the on-boot option off unless said.

- **RD1** SEEDED: status 200, body exactly `{ ready: true }`.
- **RD2** SEEDED-MINUS(['dog']): status 503, body exactly `{ ready: false, unmet: 'firmware' }`.
- **RD3** SEEDED-UNLABELLED('dog'), with a list: 200, since the header is still a `TapestryNode`. With the `TapestryNode` label taken off too: 503 `firmware`. (Re-aimed to the owner's ruling, ADR 0096 Decision 4; it pinned 503 for the first case before.)
- **RD4** TODAY: 200 `{ ready: true }`. EMPTY: 503 `firmware`. EMPTY with `noAssistant`: 503 `firmware`.
- **RD5** `failReads`: status 503, body exactly `{ ready: false, unmet: 'neo4j' }`, and the body's text holds neither `bolt` nor `secret`.
- **RD6** On boot (`TAPESTRY_FIRMWARE_ON_BOOT=true`, `FIRMWARE_ON_BOOT_MARKER` at a throwaway file), SEEDED, carried at `1.0.0`: marker `1.0.0` answers 200; marker `0.9.0` answers 503 `firmware`; no marker file answers 503 `firmware`. The same three with no folder answer the same, because `activeVersion` is then the installed `1.0.0`.

Review round 1:

- **RD8** (finding 2) A graph holding only a list that names no header: 503 `firmware`, and install-status counts 0 of the kernel's 17, `basis: 'kernel'`.
- **RD9** (finding 1, the owner's ruling) SEEDED-ONLY, no folder: 200, and install-status answers `installed: true`, `installedCount: 41`, `totalCount: 41`, `missing: []`, `basis: 'list'`. Status over the same graph answers `installed: 'all'`, `withLetters: 0`, and says nothing of a reader counting them missing.
- **RD10** (the owner's ruling) TODAY with the `NostrEvent` label taken off every header, so each is a `TapestryNode` only, and no list: 503 `firmware`, and install-status counts 0 of the kernel's 17.

A source check in the same file (RD7): `src/api/firmware/ready.js` does not differ from the base branch's copy in what it exports and in its three response bodies (`{ ready: true }`, `unmet: 'neo4j'`, `unmet: 'firmware'` each appear in its text).

## Status: `test/operations/lifecycle/status-firmware.test.js`

`F.statusFirmware(state, opts)` learns `firmwareDir: null` to mean no folder.

Re-aimed cases (ADR Decision 7 replaces ADR 0069 Decision 2):

- **FS8** Carried `1.1.0` with a 42nd concept `zebra`, over SEEDED: `version: '1.1.0'`, `installedVersion: '1.0.0'`, `installed: 'all'`, `concepts: 41`, `missing: []`. The first sentence holds `1.0.0` and `1.1.0` and matches `/lifecycle seed-firmware updates it to 1\.1\.0/`.
- Every other FS case that asserts `concepts` or `missing` for TODAY changes to the count of the kernel's slugs (17 since `tapestry` joined) and adds `basis: 'kernel'`. Cases over SEEDED keep 41.

New cases, all with no folder. The suite already held FS12 to FS16 (story 69's), so these run as FS17 to FS22:

- **FS17** SEEDED: `known: true`, `version: null`, `installedVersion: '1.0.0'`, `installed: 'all'`, `concepts: 41`, `conceptsInGraph: 41`, `missing: []`, `installedBy: 'seed-firmware'`, `basis: 'list'`. The first sentence starts `Firmware 1.0.0 is installed: all 41 of its concepts are in the graph, put there by lifecycle seed-firmware` and does not hold the word `carries`.
- **FS18** SEEDED-MINUS(['dog']): `installed: 'some'`, `missing: ['dog']`, `conceptsInGraph: 40`.
- **FS19** TODAY: `installed: 'all'`, `concepts: 17`, `basis: 'kernel'`, `installedBy: 'install'`, `installedVersion: null`, `version: null`. The first sentence holds `17 of the kernel's 17 concepts`. The note holds neither `carries` nor `null` (review round 1, finding 6).
- **FS20** EMPTY: `installed: 'none'`, `concepts: 17`, and the first sentence is `Firmware is not installed: none of the kernel's 17 concepts are in the graph, and this instance carries no firmware files.` It does not hold `seed-firmware installs it`. EMPTY with no assistant key: `installed: 'none'`, `missing` the kernel's slugs (review round 1, finding 6), and the sentence says the instance has no assistant key.
- **FS21** The graph fake set to fail every read: the firmware part is `{ known: false, problem }` with `problem` a non-empty string, and the `backup`, `migrations` and cache parts are each present in the answer. Run it twice in one child, first over SEEDED with reads working and then with reads failing: the second answer is still `known: false`. This pins that status does not answer from the reader's last snapshot.
- **FS22** Source check: `src/operations/catalog/lifecycle/status.js` does not hold the text `firmwareHeadersIn`, and `src/operations/catalog/graph/_concepts.js` exports `headersAt`. Over SEEDED-UNLABELLED('dog'), `headersAt(read, [address of dog, address of word])` answers `present` with both addresses and `withLetters` with word's only.

Review round 1:

- **FS1, FS4, FS13, FS16** (story 69's, re-aimed to the owner's ruling) With a list, no sentence says the headers have no `NostrEvent` label or that a reader counts them missing. FS13 now runs over TODAY with word's `NostrEvent` label taken off, where the sentence is still said, in the singular.
- **FS23** (finding 6, S3 and S11) SEEDED with every header removed: the first sentence is `Firmware is not installed: none of the 41 concepts lifecycle seed-firmware installed (firmware 1.0.0) are in the graph, and this instance carries no firmware files.`
- **FS24** (finding 5, X2 and S1) The driver failing while the graph seam answers: the part is known, `installed: 'all'`, 41, `basis: 'list'`.
- **FS25** (finding 8, K7) `firmwareHeadersIn` over a read that finds dog alone, asked word, dog and set: `present` and `withLetters` are `['dog']`. Nothing under `src/` calls `firmwareHeadersIn` now.

The status schema check the suite already runs must pass with `version` nullable and `basis` declared.

## The allowed list: `test/operations/firmware-files-readers.test.js`

- **FL1** `LISTED` drops `src/api/firmware/index.js` and adds `src/api/firmware/carried.js`. It holds 19. The both-ways comparison passes.
- **FL5** `src/api/firmware/carried.js` does not match the files-module require pattern, and `src/api/firmware/index.js` matches neither that pattern nor FL3's folder patterns.

## The browser: `tests/brainstorm/firmware-explorer-reads-graph.spec.js`

The form is `tests/brainstorm/assistant-duties-settings.spec.js`: a catch-all for `**/api/**` registered first that answers 599, then the routes the page needs, with the Owner signed in by the same mocks that spec uses. The three firmware GET routes and `GET /api/firmware/concept/word` answer from `tests/brainstorm/fixtures/firmware-explorer-seeded.json`. `GET /api/status/neo4j-constraints` answers `{ success: true, constraintsTimestamp: 1 }`, the shape the page reads.

- **B0** Prerequisite: the bundle served at the base URL holds a string that only this story's page has (the text the page shows in place of a version, fixed by the builder and named in the spec). The failure message says to rebuild the UI.
- **B1** The Owner opens the Firmware page under Settings. The header line shows `v1.0.0`, `41 concepts` and the fixture's count of relationship types.
- **B2** The install banner says all 41 concepts are installed and shows `v1.0.0`.
- **B3** The list shows `word`. Clicking it requests `GET /api/firmware/concept/word` once, and the page shows the eight core nodes' names from the fixture.
- **B4** With the fixture's `manifest.version` and `installStatus.activeVersion` set to null by the spec: the banner reads `All 41 concepts are installed.`, neither `vnull` nor `(v)` is anywhere on the page, and the header line still shows `41 concepts` and the words for no version.
- **B5** No category filter is drawn (no `select` whose first option starts with `All (`), no Integrations divider, and no integration tab labelled Enumerations. No request went to a route the spec did not mock: the 599 catch-all was never hit.
- **B6** (review round 1, finding 7) Not installed, with no version: the summary heading reads `Active Firmware Summary (no version recorded)`, and neither `vnull` nor `(v)` is drawn.
- **B7** (finding 7) With SEEDED's answers, one line names the installed-firmware list. With TODAY's answers from the fixture, the line says the concepts are the kernel's slugs (17 since `tapestry` joined), and the header line counts that many.

## Not covered here

- A live instance's `/api/ready` under the launcher. `deploy/launcher/test/integration.sh` covers it and is not run by the gate.
- `tools/firmware-on-boot.sh`. It is unchanged; RD6 and RG4 pin the value it reads.
- The install route, and seed-firmware running after today's install.
- The Install button on an instance that carries no files.
