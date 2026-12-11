# Test Plan: Story 93, the graph operations take names and addresses from the reader

**Story:** `engineering-team/stories/graph-operations-first-slice/93-graph-operations-read-names-from-the-reader.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0093-graph-operations-read-names-from-the-reader.md`
**Date:** 2026-12-10

Stack-free. One new suite, `test/operations/graph/names-from-reader.test.js`, found by `test/operations.test.js` and by the gate through the registry's `{ file: 'operations.test.js', expand: 'operations' }` entry, so it needs no line in `test/registry.js`. It exports `{ run }` from `graphOpsSuite.js`'s `makeSuite`. Three existing suites gain cases: `test/operations/graph-fake.test.js`, `test/operations/firmware-files-readers.test.js` and `test/operations.test.js`.

The reader is `src/lib/installedFirmware.js`. The files module is `src/api/normalize/firmware.js`. `K` is `src/operations/catalog/graph/_concepts.js`. `TA` is `graphOpsSuite.js`'s.

## How a suite gets firmware without the folder

- **The seed.** `test/helpers/installedFirmwareGraph.js`'s `seedFirmware(state, opts)`, from story 80, adds the sixteen concepts, the fourteen relationship-type elements and, with `list`, an installed-firmware graph to any state in `graphFake.js`'s shape. It reads nothing under `firmware/`. The new suite calls it over the states `walkGraph.js`'s `seedWalk()`, `elementsGraph.js`'s `seedElements()`, `relationshipsGraph.js`'s `seedRelationships()` and `searchGraph.js`'s `seedSearch()` already make.
- **The empty folder.** `graphOpsSuite.js`'s `childEnv(dir, { firmwareFolder } = {})` is extended: `firmwareFolder: 'empty'` makes `<dir>/no-firmware` and sets `TAPESTRY_FIRMWARE_DIR` to it; a path sets that path; left out, the variable is as today. The files module reads the variable once at load, and its `getManifest()` throws "Firmware manifest not found" in an empty folder, so a file read on an operation's path turns its answer into a 500.
- **Which suites use it.** Only the new suite. `conceptGraph.js`'s and `graphOpsSuite.js`'s own seeds are not changed, and the suites that use them keep today's folder: their operations reach `isFirmware`, which reads the files until a later story (ADR Decision 3). Three suites under `test/operations/` name `isFirmware` themselves and are untouched.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | GN1, GN2, GN9 |
| AC2 | GN3, GN4, GN9 |
| AC3 | GN5, GN6, and the graph and rules suites unchanged |
| AC4 | GN7, GN7a, GN8, GN8a, GN8b, GN8c, GN13, GN14, L6, F9 |
| AC5 | GF1, GF2, GN8 |
| AC6 | GN10 |
| AC7 | GN11, GN12 |
| AC8 | FL1, FL4 |

## Names from the reader

In-process tests require each module fresh (delete it, the reader and the files module from `require.cache` first) with `TA_PUBKEY` set to `TA`.

- **GN1** With no load: `K.rel()` deep-equals the reader's `rel()`, the eleven keys `INIT`, `PROP`, `TERM`, `SCHEMA`, `PRIMARY`, `PROPERTIES`, `TREE`, `CORE`, `GRAPH`, `MEMBER`, `ENUM` with the kernel's aliases (`IS_THE_CONCEPT_FOR`, `IS_A_SUPERSET_OF`, `HAS_ELEMENT`, `IS_THE_JSON_SCHEMA_FOR`, `IS_THE_PRIMARY_PROPERTY_FOR`, `IS_THE_PROPERTIES_SET_FOR`, `IS_THE_PROPERTY_TREE_GRAPH_FOR`, `IS_THE_CORE_GRAPH_FOR`, `IS_THE_CONCEPT_GRAPH_FOR`, `IS_A_PROPERTY_OF`, `ENUMERATES`). `_fields.js`'s alias map has `INIT`, `PROP`, `TERM`, `SCHEMA`, `PRIMARY`, `MEMBER` with those values; `_sets.js`'s `aliases()` and `_walk.js`'s map have `INIT`, `PROP`, `TERM`; `_schemas.js`'s relationship name is `IS_THE_JSON_SCHEMA_FOR`. Each is called through the function the module exports today; where the map is private, the test reads it from a statement the module builds.
- **GN2** After those calls, no key of `require.cache` ends in `src/api/normalize/firmware.js`.

## Addresses from the reader

- **GN3** `K.firmwareUuid(slug)` is `39998:<TA>:<slug>` for each of `installedFirmwareGraph.js`'s sixteen `SLUGS`, with the firmware folder empty and no load. `K.firmwareUuid('dog')` is null with no list. After `ensure` over a state seeded with `list` and a header at `39998:<TA>:dog` named in the list, it is `39998:<TA>:dog`. With `TA_PUBKEY` unset and no key store, every slug answers null.
- **GN4** With the folder empty: `_elements.js`'s `changedElsewhere({ conceptUuids: ['39998:<TA>:property'] })` answers `{ slug: 'property', operation: 'graph update-property', by: 'concept' }` with its `what`; `madeElsewhere('39998:<TA>:superset')` answers `{ slug: 'superset', operation: 'graph create-concept' }`; `madeElsewhere('39998:<TA>:dog')` is null. `create-set.js` and `_memberships.js`'s `relationshipEvents` are covered by GN9's source check and by their own suites.

## What firmware made is unchanged

- **GN5** With the folder `firmware/active`: for every concept slug in `firmware/active/manifest.json`, `K.isFirmware('39998:<TA>:<slug>')` is true, 41 on firmware 1.0.0, the 25 outside the kernel among them. `K.isFirmware('39998:<TA>:beagle')`, `K.isFirmware('39998:<another key>:set')` and `K.isFirmware(null)` are false. `K.firmwareHeadersIn(read, ['dog', 'set', 'nope'])` over a state holding headers for dog and set answers `present: ['dog', 'set']`.
- **GN6** With the folder empty, `K.isFirmware('39998:<TA>:set')` throws, its message naming the manifest. This is today's answer, and it shows the lookup wasn't moved.

The graph group's and the rules group's existing suites run unchanged and pass. They hold every `firmware-concept`, `firmware-node`, `firmware-link` and `firmware-membership` refusal.

## Loaded before an operation runs

- **GN7** Through the harness on the Cypher engine, with `spec.firmwareLoad: 'through-graph'` and the fake's statement log on, over `seedWalk()` plus `seedFirmware(state)`: one `graph walk` request. The log's first two statements are the reader's F1 (it names `relationship-type` in its parameters and returns `address`, `author`, `json`) and F2 (its `uuid` parameter is `39999:<TA>:installed-firmware`), before any statement of the walk. A second request in the same run adds neither. A `graph walk` refused `missing-input` or `invalid-input` logs no statement at all.
- **GN8** The same run with `firmwareLoad` left out: the log holds the walk's statements and neither F1 nor F2, and the answer is the same. A scenario that makes the graph's first read fail still fails the walk's first read, with the walk's own 500, since the load took no failure.
- **GN7a** (review round 1, finding 1) The two refused walks of GN7 in a run of their own, with `firmwareLoad: 'through-graph'`: both 400, the reader's `ensure` never called, and the log empty. In GN7's run a load by the refused walk would leave the log looking the same, since the good walks then find the snapshot fresh.
- **GN8a** (rewritten in review round 1, findings 2 and 3) With `firmwareLoad: 'through-graph'` and every read failing: the load fails, `problems()` holds one `load-failed`, a log line says `graph walk`'s load failed, and the walk goes on to fail at its own first read, with its own 500 naming the unreachable graph.
- **GN8b** (review round 1, finding 2) With `firmwareLoad: 'through-graph'` and only the first read failing (the Cypher fake's `failures.failReads: { times: 1 }`), so F1 fails and the walk's reads answer: the walk answers 200, the whole answer equal to GN8's with no failure; the log holds the walk's statements and no F2; `problems()` holds one `load-failed` whose message has the read's error; the log line is there. A load whose failure is swallowed in silence fails here.
- **GN8c** (review round 1, finding 2) In process: after a good load that finds a differing alias, a load whose read throws still throws, `problems()` is that load's `differs-from-kernel` followed by `load-failed` with the error in its message, and `rel()` keeps the loaded name. The next good load leaves `differs-from-kernel` alone.
- **GN13** (review round 1, finding 3) Over a graph that fails every read, with `firmwareLoad: 'through-graph'`: `graph list-elements` with neither input answers 400 `concept-or-set`, and `export nostr` with `{}` answers 400 `no-scope`, as before the load was added. Each call tried the load, `problems()` says it failed, and the log line names `graph list-elements`.
- **GN14** (review round 1, finding 7) With `firmwareLoad: 'through-graph'`: `graph create-set` over `createSetGraph.js`'s seed plus `seedFirmware` makes its set, and F1 and F2 are in the log before the transaction's `begin`, with one load and no `load-failed`. `rules list-rules` over the walk seed answers 200 with F1 and F2 first in the log. `export nostr` with `{}` answers 400 `no-scope` with F1 and F2 the only statements. Export has no read operation, so its one write stands in.
- **L6**, in `test/operations.test.js` (named L6, since L5 was taken): `lifecycle status` over the harness's dead Neo4j answers 200 as before, and the reader's `problems()` afterwards is empty in that child (nothing loaded). Read from the source too: `callOperation` names `READS_FIRMWARE`, and the set holds exactly `graph`, `rules`, `import`, `export`.

## A file body while the load runs

- **F9**, in `test/operations.test.js` (review round 1, finding 4): a fixture catalog with `graph body-unread`, which takes a file body of at most 1,024 bytes and throws before it reads it, over a graph that fails every read, with `firmwareLoad: 'through-graph'`. Sent 8,000 bytes chunked, `body-unread` answers its own 500, and `file-write` (limit 4,096) answers 413 `too-large`, since it reads its body; a `file-read` after them answers 200. The command `graph body-unread` with 8,000 bytes on standard input fails with its own error, and a `file-read` command after it exits 0. The harness runs to the end, and `problems()` says the load failed. Without the listener on the route's or the command's body, the body's refusal has no listener and the harness stops.

## The fakes run the load

In `test/operations/graph-fake.test.js`:

- **GF1** Over `graphOpsSuite.js`'s `seedGraph()` state, `conceptGraph.js`'s `seedConcepts()` state, an empty state, and `seedFirmware(emptyState(), { list: { version: '9.9.9' } })`: `graphFake.js`'s `exec` answers F1 and F2 with the rows `cypherEngine.js`'s `run` answers, compared as sets of rows. The statements are taken by running the reader's `ensure` with a recording read, so the test follows the reader's text.
- **GF2** The reader's `ensure` with `graphFake.js`'s `readerOver(state)` over each of those states resolves, and `relationshipTypes()` has the fourteen kernel slugs afterwards. Over `seedGraph()`'s state, which holds three of firmware's types and four of an admin's, `problems()` is `[]`.

## Follows the graph

- **GN10** In process, on the Cypher engine's read over `seedFirmware(state, { change: { CORE_NODE_JSON_SCHEMA: { alias: 'HOLDS_THE_SCHEMA_FOR' }, CLASS_THREAD_TERMINATION: { alias: 'HOLDS' } } })`: before `ensure`, `K.rel().SCHEMA` is `IS_THE_JSON_SCHEMA_FOR`. After it, `K.rel().SCHEMA`, `_fields.js`'s `SCHEMA` and `_schemas.js`'s name are `HOLDS_THE_SCHEMA_FOR`; the statement `_allMisfits.js` builds contains `HOLDS_THE_SCHEMA_FOR` and not `IS_THE_JSON_SCHEMA_FOR`; `_sets.js`'s `aliases()` and `_walk.js`'s map have `TERM` `HOLDS` and the kernel's `INIT` and `PROP` (review round 1, finding 5); the reader's `problems()` has a `differs-from-kernel` for each of the two.

## No firmware folder

- **GN11** In a child with `TAPESTRY_FIRMWARE_DIR` an empty folder and `TA_PUBKEY` `TA`: `K.rel()`, `K.firmwareUuid` for the sixteen slugs, the alias maps of GN1, `_elements.js`'s `changedElsewhere` and `madeElsewhere`, `src/operations/brain-rules/_thread.js`'s `handle('set')`, `_rho.js`'s `handle()` and `r1.js`'s `handle()` all answer, the three handles being `39998:<TA>:set`, `39998:<TA>:relationship-type` and `39998:<TA>:word`. Afterwards no key of `require.cache` ends in `src/api/normalize/firmware.js` or is under `src/firmware/`.
- **GN12** Through the harness with `childEnv(dir, { firmwareFolder: 'empty' })`, each seed plus `seedFirmware(state)`: `graph walk` (a concept's class thread, over `seedWalk()`), `graph list-elements` (a concept and a set, over `seedElements()`), `graph list-relationships` (a node's relationships both ways, over `seedRelationships()`) and `graph search` (a word that matches, over `seedSearch()`), as the owner. Each answers 200, and its answer equals, whole, the answer of the same request in a run whose folder is `firmware/active`. The request for each is the first 200 case of that operation's own suite.

## The list, and what stays on it

In `test/operations/firmware-files-readers.test.js`:

- **FL1** `LISTED` has 19 entries: the 24 of story 80 less `src/operations/catalog/graph/_allMisfits.js`, `_fields.js`, `_schemas.js`, `_walk.js` and `create-set.js`. The comparison is as before, both ways.
- **FL4** For the four graph files that stay, the text `normalize/firmware` appears only inside the functions the ADR's Decision 4 names: in `_concepts.js`, inside `manifestUuid`, `firmwareNodeAddresses` and `conceptNodes` and nowhere else, three places; in `_elements.js` inside `firmwareElements`, once; in `_memberships.js` inside `firmwareMemberships`, once; in `_sets.js` inside `firmwareLinks`, once. A comment that names the path doesn't count: the test strips comments first. "Inside" is read as: between the line `function <name>(` and the next line that starts with `function ` or `async function `.

## Source checks

- **GN9** Read from the source, comments stripped:
  - no file under `src/operations/catalog/graph/` or `src/operations/brain-rules/` contains `relAlias`;
  - `conceptUuid(` appears under `src/operations/catalog/graph/` once, in `_concepts.js`'s `manifestUuid`;
  - `manifestUuid` is not among `_concepts.js`'s exports, and is called by `isFirmware` and `firmwareHeadersIn` only;
  - every string literal passed to `firmwareUuid(` or `handle(` under `src/operations/`, and every slug of `K.FIRMWARE_SLUGS`, of `_elements.js`'s `CHANGED_ELSEWHERE` and of its `MADE_ELSEWHERE`, is one of the reader's `KERNEL.slugs`;
  - `src/operations/write.js` contains no `installedFirmware`.

## Existing suites

Every suite under `test/operations/graph/`, `test/operations/rules/`, `test/operations/import/` and `test/operations/export/`, and `walk.test.js`, `reads.test.js`, `resolve.test.js`, `write-path.test.js` and `catalog-counts.test.js`, runs unchanged and passes. If one counts statements and fails on the load, the harness's replacement of `ensure` (ADR Decision 5) is wrong, and the suite is not the thing to change.

## Not covered here

- The graph group as a whole with no firmware folder. Operations that reach `isFirmware` or the four helpers the ADR's Decision 3 names keep reading the files.
- A live instance. After the build, by hand on a throwaway instance with firmware 1.0.0: `graph walk`, `graph create-set` and `rules check-brain`, once as installed and once after seed-firmware has run. The ADR records what that showed.
- The load's cost on an instance whose installed-firmware graph is offloaded.
