# ADR 0112: The older routes read the installed firmware from the graph

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/112-older-routes-read-the-graph.md`
**Builds on:** ADR 0080 (the installed-firmware reader), ADR 0093 (graph operations read names from the reader), ADR 0096 (status and the Firmware Explorer read the graph; Decisions 5, 6 and 12), ADR 0047 Decision 8 (a JSON schema's word types)

## Context

1. **Seven files outside the operations still require the files module**, `src/api/normalize/firmware.js`: `src/api/normalize/index.js`, `nodes.js` and `relationships.js`, `src/api/audit/index.js`, `src/api/adoption/index.js`, `src/api/concept/pullClassThread.js` and `src/api/property/index.js`. The allowed-list test (`test/operations/firmware-files-readers.test.js`) holds 19 files, these seven among them.
2. **Three of them read names when they load.** `index.js` builds `REL`, eleven names, from `relAlias` at line 24. `nodes.js` builds three. `relationships.js` builds its whitelist map. With no firmware folder `relAlias` throws, so requiring any of the three throws.
3. **A server with no folder stops while it registers its routes.** `src/api/index.js` registers the normalize routes before the firmware routes. `require('./normalize')` throws for Context 2. Past that, `registerNormalizeRoutes` requires `../firmware/installRoute`, which requires `src/firmware/install.js`, which reads the firmware's files as it loads. ADR 0096 Decision 12 made the firmware routes register with no folder and left this registration to this story. Its review adds that Express answers the first registration of a path, so the refusal Decision 12 wrote is never reached while the normalize registration stands.
4. **What `index.js` takes from the files module**, beyond `REL`: `conceptUuid` with twelve slugs, all in the reader's kernel table; `getTAPubkey`; `JSON_SCHEMA_WORD_TYPES`; `conceptSlugFromUuid`, inside `roleFromZTag`, a function nothing calls; and `getManifest().enumerations`, inside `handleApplyEnumerations`. `REL.` appears 203 times in the file and `firmware.` about 90 times.
5. **The enumeration switch is an instruction to the install.** `handleApplyEnumerations` looks up `enforce-wordType-conditionals` in the manifest's `enumerations` section for each `ENUMERATES` relationship. Today's install calls the route with an empty body. The graph holds no such switch: the relationship carries `sourcePath` and `destinationPath` only.
6. **Test oracles run these handlers from their source.** `test/helpers/todaysCreateConcept.js` and `test/helpers/todaysFirmwareRoutes.js` cut handlers out of `index.js` and run them in a sandbox that supplies two globals, `firmware` and `REL`. Suites of `nodes.js` and `relationships.js` pin each file's imports and put a stand-in where `./firmware` resolves.
7. **The audit route** takes addresses through `conceptUuid` for the slugs of two tables: five label checks, all kernel slugs, and the twelve concepts of its firmware check. Four of them (`node-type`, `list`, `json-data-type`, `graph-type`) are outside the kernel table, so the reader answers an address for them only when an installed-firmware list names their headers. The same file validates a concept header that has no `z` tag against `getConceptSchema('concept-header')`, the schema file's `jsonSchema` section.
8. **The Dictionary's Firmware marker** (`firmwareCoords` in the adoption routes) marks this instance's header for every concept in the manifest, and each manifest entry's `communityReference.headerATag`. Six concepts of firmware 1.0.0 carry a reference.
9. **The class-thread pull** finds a concept's `communityReference` in the manifest and takes the curator's header address and `relayHints` from it.
10. **What the graph holds of a community reference.** Both installs put a `b` tag on the concept's own header, `['b', <the curator's header address>, 'pointer']`, stored as a `NostrEventTag` of type `b` with `value` the address and `value1` the word `pointer`. The install skips the seed when the header already carries any `b`, on the rule that the published state outranks the file. The relay hints are in no node. Every reference of firmware 1.0.0 hints the one relay, `wss://dcosl.brainstorm.world`, which three other route files already hold as a constant.
11. **`JSON_SCHEMA_WORD_TYPES`** is a frozen list in the files module. It describes what code writes into a JSON schema's word block. `src/api/property/index.js` requires the files module for it alone. `conceptNodes` in `src/operations/catalog/graph/_concepts.js` reads it there too, and the allowed-list test's rule FL4 names that function.
12. **Routes run outside `callOperation`**, so nothing loads the reader for them. Story 96's routes call `ensure` themselves on each request (ADR 0096 Decision 3). ADR 0093 Decision 1 lets a failed load pass: the operation goes on with the snapshot it had, or the kernel table.
13. **Today's install writes no installed-firmware list.** Another story of this epic makes it leave one and gives existing instances one. Until that lands, an instance today's install wrote has a firmware and no list, and the reader names only the kernel's concepts there.
14. **Overlaps.** Another unmerged branch changes `src/api/concept/pullClassThread.js`. `src/api/firmware/installRoute.js` belongs to a story running now, and its suite loads the install route through `registerNormalizeRoutes`. A sibling story of this epic edits `_concepts.js`.

## Options considered

### How a route loads the reader

- **An `ensure` call at the top of every handler.** `index.js` registers more than forty routes, and a new one can forget it. Rejected for the normalize routes.
- **One piece of middleware on `/api/normalize`, and a call at the top of each of the few handlers elsewhere.** Chosen (Decision 2).

### How the names read at load become a lookup per request

- **Rewrite each use as a call**, `rel().INIT` in place of `REL.CLASS_THREAD_INITIATION`. 203 edits in one file, and both oracles of Context 6 change with them. Rejected.
- **Keep the object and make each key a getter over the reader.** The handlers' text stays as it is, and each read of a key asks the snapshot the request loaded. Chosen (Decision 3).

### The enumeration switch

- **Read it from the graph.** The graph holds no switch (Context 5). Rejected for this story.
- **Take it in the request body.** The caller is `src/firmware/install.js`, a protected path. Rejected.
- **Read it through `src/api/firmware/carried.js`**, the one file that reads the carried folder for routes (ADR 0096 Decision 5). The switch is an instruction to today's install and leaves with it. Chosen (Decision 5).

### The relay for the pull

- **A request field.** A new input on an owner's route that makes the server fetch from a relay the caller names. Rejected.
- **The community relay as a constant**, as three files hold it already. Chosen (Decision 9), with the gap named.

## Decision

### Decision 1. One module gives routes the installed firmware

A new file, `src/lib/routeFirmware.js`. It requires the reader and nothing of the firmware's files, and opens nothing when it loads.

| Export | Answer |
|---|---|
| `await load()` | calls the reader's `ensure` with a read over `runCypher`. A load that throws is logged in one line and not rethrown; it answers `true` when the load ran or the snapshot was fresh, `false` when it threw |
| `loadFirst(req, res, next)` | Express middleware: `load()`, then `next()` |
| `relNames(map)` | a frozen object with one getter per key of `map`; reading a key answers the reader's `relName(map[key])` at that moment |
| `REL` | `relNames` over the eleven structural slugs, each key its own slug, as `index.js` names them today |
| `relAlias(slug)` | the reader's `relName(slug)` |
| `conceptUuid(slug)` | the reader's `conceptAddress(slug)` |
| `getTAPubkey()` | `getOwnerAssistantPubkey()`, or null |
| `JSON_SCHEMA_WORD_TYPES` | the list, from its new home (Decision 11) |
| `await communityReferences(addresses)` | a `Map` from each header address to the addresses its pointer `b` tags name (Decision 8) |

The names `relAlias`, `conceptUuid`, `getTAPubkey` and `JSON_SCHEMA_WORD_TYPES` are the files module's on purpose. A route file changes its `require` line and keeps its identifier `firmware`, so the handlers' text and the oracles of Context 6 stay as they are. The module holds no slug and no address rule: both stay in the reader's `KERNEL`.

### Decision 2. A route loads the reader on each request

- **The normalize routes.** `registerNormalizeRoutes` calls `app.use('/api/normalize', loadFirst)` before it registers its first route. Every route it registers is under that prefix once Decision 6 takes the install route out, and a test holds that. The install's in-process calls go through `app.handle`, so they pass the middleware too. The handlers of `nodes.js` and `relationships.js` are registered there and are covered.
- **The audit, Dictionary and pull routes.** The audit's `handleLabels`, `handleBios`, `handleHealth` and `handleConcept` each call `await load()` as their first statement, and so does `handlePullCommunityClassThread`. In the adoption routes `firmwareCoords` calls it, which covers its three callers: `assembleTrustedDictionary`, `assembleConceptDictionary` and `handleConceptFirmware`.
- **A failed load does not fail the request**, as ADR 0093 Decision 1 has it for operations. The getters answer from the snapshot the process had, or the kernel table. The route's own reads then meet the graph as they did before this story, so a route that answers 500 over a dead Neo4j today still does, and one that refuses its inputs before any read still answers that refusal.
- *Amendment 1 (Proposed, at the end) has each request ask for the current list.*
- **Cost.** The reader loads at most once in five seconds per process. A normalize request refused for its inputs may now pay two reads first, where an operation checks inputs before it loads. That is accepted: these are admin routes and the install's.
- **A handler called directly**, as the oracles and some suites do, never loads. It gets the kernel's answers, which are the files' on firmware 1.0.0.

### Decision 3. Names read at load become getters read per request

- `index.js`: `const firmware = require('../../lib/routeFirmware');` and `const REL = firmware.REL;`. The 203 uses of `REL.` and the uses of `firmware.conceptUuid`, `firmware.getTAPubkey` and `firmware.JSON_SCHEMA_WORD_TYPES` are not edited.
- `nodes.js`: `const REL = firmware.relNames({ INITIATION: 'CLASS_THREAD_INITIATION', PROPAGATION: 'CLASS_THREAD_PROPAGATION', TERMINATION: 'CLASS_THREAD_TERMINATION' });`. Its statements are not edited.
- `relationships.js`: the map built at load becomes a function, `allowed()`, that builds the same map from `firmware.relAlias` when a request asks. `resolveRelType` calls it. An unknown type still answers `relType <input> is not a known relationship type`.
- Requiring any of the three calls the reader's `relName` zero times. A test holds it.
- A statement built across an `await` may read two keys from two snapshots when another request's load lands between them. ADR 0080 Decision 6 accepts this for a long import, and it is accepted here for the same reason.

### Decision 4. Addresses come from the reader, for kernel slugs

- Every slug `index.js` and `nodes.js` pass to `conceptUuid` is one of the kernel's slugs, and so is every slug of the audit's `LABEL_CHECKS`. A test reads the slug literals from the source and holds them to `KERNEL.slugs`.
- `conceptUuid` answered null for a slug the folder's manifest lacked. For a kernel slug it now answers the address whenever the instance has an assistant key, and the graph says whether the concept is installed (ADR 0093 Decision 2).
- `roleFromZTag` is deleted. Nothing calls it, and it was the only caller of `conceptSlugFromUuid`, which parses a slug out of an address. No reverse lookup is added.
- The element and set addresses the routes build by hand, such as `39999:<assistant>:<d-tag>` in `handleCreateSet`, are not concept headers' and are not touched. They are among the leaks ADR 0080 Decision 2 lists.

### Decision 5. The enumeration switch comes from the carried folder, through `carried.js`

`src/api/firmware/carried.js` gains `carriedEnumerations({ activeDir } = {})`. It answers the `enumerations` object of the active folder's `manifest.json`, or `{}` when there is no manifest, the manifest does not parse, or the section is absent or is not an object. It never throws. `handleApplyEnumerations` calls it once per request where it called `getManifest()`.

With no files carried, no enumeration is enforced: the route writes each enum's values and no conditional pair, and its log says once that the instance carries no firmware files, so no switch was read. Today's install runs only where files are carried, so it reads the same switches as before.

The switch has no home in the graph. It needs one before the files leave, for example a property on the `ENUMERATES` relationship. That belongs to the story that replaces today's install.

### Decision 6. One registration of the install route, and a server that starts with no folder

`registerNormalizeRoutes` stops registering `POST /api/firmware/install` and stops requiring `../firmware/installRoute`. `registerFirmwareApiRoutes` keeps the one registration ADR 0096 Decision 12 wrote: the install route when files are carried, the 503 refusal when none are. `src/api/firmware/installRoute.js` is not edited, and neither is `src/api/firmware/index.js`.

With Decisions 3 and 6, `register(app)` in `src/api/index.js` completes with no firmware folder. A test runs the real registration in the route walker (`test/helpers/routeWalk.js`), which puts no stand-in in place of `src/firmware/install.js`, with the firmware folder empty, and requires no registration error and exactly one `POST /api/firmware/install`, the refusal.

### Decision 7. The audit route

- **Addresses.** `firmwareConceptUuid(slug)` answers `firmware.conceptUuid(slug)`.
- **The firmware check** (`GET /api/audit/firmware`, its alias `/api/audit/bios`, and the same count inside `GET /api/audit/health`). A concept of the audit's twelve that the reader gives no address for is not checked. It is left out of the rows and listed in a new key, `notChecked`, as `{ concept, slug }`. `summary.total`, and the health route's firmware total, count the concepts checked. `firmwareReady` is true when at least one concept was checked and every checked one is complete. The answer adds `basis`, the reader's.
  - With a list that names all twelve headers: twelve rows, `notChecked: []`.
  - With no list: eight rows, and `notChecked` names `node type`, `list`, `JSON data type` and `graph type`.
  - With no assistant key: no rows, twelve under `notChecked`, `firmwareReady: false`.
  Reporting the four as missing on an instance that holds them would be false, and the reader cannot say they are firmware's without a list (ADR 0080 Context 6).
- **The concept-header schema.** The fallback for a header with no `z` tag reads the schema from the graph: the JSON schema node joined by `relName('CORE_NODE_JSON_SCHEMA')` to the header at `conceptUuid('concept-header')`, its `json` tag resolved through `src/lib/tapestry-resolve` when it is an `lmdb:` reference, then its `jsonSchema` section. One read per request, made only when a node needs the fallback. With no such schema in the graph the node answers `valid: null` with the note it has today for a node with no `z` tag, as it does when the file is absent. The note `Validated via firmware fallback (concept-header)` stays.
- The schema is now the installed one, which the enumeration step may have extended with allowed values. That is the schema the graph operations judge a header by.

### Decision 8. The Dictionary's Firmware marker

`firmwareCoords()` becomes asynchronous and takes no argument. After `load()` it answers a `Set` of:

- the address of each of the reader's `concepts()` that has one;
- each address `communityReferences` answers for those headers.

`communityReferences(addresses)` runs one read:

```
MATCH (h:NostrEvent|TapestryNode)-[:HAS_TAG]->(t:NostrEventTag {type: 'b'})
WHERE h.uuid IN $addresses AND t.value1 = 'pointer'
RETURN h.uuid AS header, t.value AS reference
ORDER BY header, reference
```

with `HAS_TAG` from `relName('HAS_TAG')`. A reference counts when `src/lib/bValueForms.js` classes it as an address (`a-tag`) and it is not the header's own. With no addresses it runs no read.

- A pointer `b` the owner added to a firmware header counts as the install's does. The graph does not tell them apart, and the install itself treats the published `b` as the one that stands (Context 10).
- A throw anywhere in `firmwareCoords` marks nothing, and the Dictionary read still answers, as a missing manifest does today.
- `GET /api/dictionaries/concepts/firmware` keeps its answer's keys.

### Decision 9. The class-thread pull

The lookup in `handlePullCommunityClassThread` changes, between the handle check and the walk, and nothing else in the file does. The other branch that edits this file (Context 14) should meet a conflict in that one block at most.

1. `await load()`.
2. The concept is the one of the reader's `concepts()` whose slug or address equals the handle. The route no longer cuts a slug out of an address.
3. Its references are `communityReferences([address])`, kept when their kind is 39998.
4. No concept, or no reference: 400, the error beginning `no communityReference for handle "<handle>"` as today, its ending naming the installed firmware where it named the manifest.
5. With more than one reference, the pull uses the first, in address order, whose community superset is in the graph. The install wires that anchor for firmware's own reference only. With none wired it answers today's anchor-missing 400 for the first reference.
6. The relay is `wss://dcosl.brainstorm.world`, a constant in the file named `COMMUNITY_RELAY`, as `sharedByMe.js`, `sharingState.js` and `newConcept.js` hold it.

The 400s for a malformed `headerATag` and for missing `relayHints` go: a `b` that is not a header address is not a reference, and the relay is no longer read.

**The gap.** A firmware whose reference is served by another relay cannot be pulled until the hint is recorded in the graph. The `b` tag has room for it. That is for the story that writes the hand-built firmware's references.

### Decision 10. `GET /api/firmware/versions`

Unchanged. ADR 0096 Decision 6 settled it: the route describes the carried files, answers `versions: []` and `activeDir: null` with none, and always adds `installed`. This story edits neither the route nor that decision.

### Decision 11. `JSON_SCHEMA_WORD_TYPES` moves to code's side

A new file, `src/lib/jsonSchemaWordTypes.js`, exports the frozen list `['word', 'validationTool', 'jsonSchema']` with the comment that explains it. It is code, and it requires nothing.

- `src/api/property/index.js` requires it there.
- `src/lib/routeFirmware.js` passes it on, so `index.js` keeps `firmware.JSON_SCHEMA_WORD_TYPES`.
- The files module requires it and exports the same array, so its remaining readers see no change: `conceptNodes` in `_concepts.js`, and the test helpers that read the export. `_concepts.js` is not edited here, because a sibling story is editing it (Context 14). The story that brings the allowed list to its end state takes the export out of the files module and points `conceptNodes` at the new file.

### Decision 12. What each route answers with no list, with no folder and with no key

| Route | No firmware folder | No installed-firmware list | No assistant key |
|---|---|---|---|
| The normalize routes | as with a folder: no file is read | the kernel's names and addresses, which are firmware 1.0.0's | addresses are null, as today |
| `apply-enumerations` | writes values, enforces no switch, and says so in its log | no change | no change |
| `POST /api/firmware/install` | 503, the refusal of ADR 0096 Decision 12 | no change | no change |
| The audit's firmware check | answers from the graph | checks eight of its twelve and lists four under `notChecked` | checks none |
| The audit's header fallback | the installed schema | no change: `concept-header` is a kernel slug | `valid: null` |
| The Firmware marker | answers from the graph | marks the kernel's headers and their references | marks nothing |
| The class-thread pull | answers from the graph | 400 for a concept outside the kernel | 400 |
| `GET /api/firmware/versions` | ADR 0096 Decision 6 | ADR 0096 Decision 6 | ADR 0096 Decision 6 |

### Decision 13. The allowed list

Seven files leave `LISTED`: `src/api/adoption/index.js`, `src/api/audit/index.js`, `src/api/concept/pullClassThread.js`, `src/api/normalize/index.js`, `src/api/normalize/nodes.js`, `src/api/normalize/relationships.js` and `src/api/property/index.js`. Over story 110's branch the list goes from 13 to **6**:

`src/api/firmware/carried.js`, `src/firmware/element-sync.js`, `src/firmware/graph-rules.js`, `src/firmware/install.js`, the graph group's `_concepts.js` and `src/operations/catalog/lifecycle/seed-firmware.js`.

Over story 96's branch, where this story was written, it went from 19 to 12; stories 111 and 110 took six more off first. A new check, FL8, holds that the seven files, `src/lib/routeFirmware.js` and `src/lib/jsonSchemaWordTypes.js` neither require the files module nor read the firmware's folder.

## Consequences

- **Enables:** a server with no firmware folder starts and answers. The older routes build their statements from the installed firmware's names. The refusal ADR 0096 Decision 12 wrote is reached.
- **Changes an answer?** Yes, on an instance with no installed-firmware list:
  - the Firmware marker marks the kernel's headers where it marked 41 and six references;
  - the class-thread pull refuses all six concepts that carry a reference, since none is a kernel concept;
  - the audit's firmware check reports eight concepts and lists four as not checked.
  All three end when the instance has a list. Every deployment is in this state until the sibling story that writes one lands, so this story should merge after it, or the owner accepts the gap. ADR 0096 accepted the same gap for status and the Firmware page.
- **Changes an answer, elsewhere:** the audit validates a header against the installed schema. The pull reads one relay. On firmware 1.0.0 both give what the files gave.
- **Costs:** two reads at most every five seconds in a process that serves these routes, as ADR 0093 counted for operations. During an install on an instance with a list the second read returns the list's JSON, about 409 KB.
- **Firmware reinstall required?** No. Nothing in the graph changes.

## Implementation notes

- **Suites to re-aim.** The pins of each file's imports and of `firmware.relAlias` in `test/relationship-primitives.test.js` and `test/event-less-create-set.test.js`; the two source checks of the marker in `test/trusted-dictionary.test.js` and `test/dictionary-edit-concept.test.js`; `test/community-class-thread-pull.test.js`; FN1 of `test/firmware-nodes-hold-their-concepts-keys.test.js`; and `test/operations/firmware-install-refuses-without-local-trust.test.js` with its child, which load the install route through `registerNormalizeRoutes` and now load it through `registerFirmwareApiRoutes` with files carried. That last suite belongs to the story that owns `installRoute.js`; whichever merges second rebases it.
- **`src/api/openapi.yaml`** follows where it documents the audit's answer or the pull's errors.
- **Not checked, for the build:**
  - whether `test/helpers/cypherEngine.js` runs Decision 8's read (`IN $addresses`, `value1`) and the audit's statements; the test plan gives the child canned answers for a read the engine cannot run;
  - that seed-firmware writes a header's `b` tag as a `NostrEventTag` with `value1` set, as the importer does; marker case MK4 runs over a seeded graph and fails if it does not;
  - whether any suite passes `conceptUuid` a slug outside the kernel through `index.js`.

## Out of scope

- `src/api/firmware/installRoute.js`, `src/api/firmware/index.js`, `src/api/firmware/ready.js` and the versions route.
- What firmware made, the rulebook, and the Tapestries pages.
- `conceptNodes` in `_concepts.js`, and removing exports from the files module.
- A home in the graph for the enumeration switch and for a reference's relay hint.
- The relationship names the audit and the pull write out in their statements.
- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.

## Amendment (rebase over stories 96, 101, 110, 111, 113)

Story 110 merged first. Its install route, `src/api/firmware/installRoute.js`, keeps `POST /api/firmware/install`, registered by `registerFirmwareApiRoutes` alone once Decision 6 takes the normalize registration away; FR6, FR7 and FR12 send a dry run and expect `list: { state: 'not-run' }`. `routeFirmware.load()` calls the reader's `ensure`, which runs story 111's F3 and, with no list, story 110's F4, so a load is three or four statements where Costs counts two; this story adds no read. AC6 to AC8 read `concepts()` and `basis()`, so the narrower answers in Consequences end when story 110's migration writes the list. The allowed list goes from 13 to 6. This story's check is FL8, after story 111's FL6 and story 110's FL7, and FL2 takes `seed-firmware.js` as its listed file. The six failure answers in the handlers this story edits go through `answerFailure` (ADR security-auth-exposure/0008), so `known.json` and the scan's ceiling drop by six sites and one file. Story 102's SW22 pulled `nostr-relay` with every read answering the community superset, so it relied on the files for the concept and its reference; its fixture now holds what a seed-firmware install leaves, a list naming the TA's `nostr-relay` header and that header's pointer `b` at the curator's.

## Amendment 1 (2026-12-25, Proposed): a route reads the current list

**Status:** Proposed. Merging the pull request that carries this amendment doesn't accept it.

**Why.** `lifecycle seed-firmware`, `lifecycle restore` and `lifecycle migrate` run in processes of their own. The firmware locks of the write routes (ADR `firmware-safety-switch/0005`) judge by the installed-firmware list, so a route's first write after one of these commands needs the list that command left.

**Decision.**

- `load()` calls the reader's `ensure` with `{ current: true }` (ADR 0080, Amendment 1). Every route that loads through this module gets it: those under `/api/normalize`, `POST /api/tapestry-key/:key`, `POST /api/property/generate-json-schema`, `POST /api/strfry/publish`, `POST /api/neo4j/event-update`, `POST /api/io/imports/:tempId/execute`, Dictionary edit and re-sync, the sharing routes, the Dictionary's Firmware marker, the audit and the class-thread pull.
- **Once a request, not once an item.** No route calls `load()` in a loop. The zip import loads once, before it takes the first item. The Dictionary's lists load once and mark all their rows from that snapshot. A sharing route loads only for a node that isn't a concept header. It then loads twice, before and after it reads the event from the relay, because each check guards its own address.
- **An install is one request.** `POST /api/firmware/install` calls the normalize routes in its own process for each concept and element it makes. Those calls carry one shared `req.firmwareLoad`: the first loads the current list, and the others keep the snapshot for Decision 2's five seconds. An HTTP request can't carry that object.
- A load that fails still doesn't fail the request.

**Costs.** One indexed read, which returns one short property, for each request that finds a snapshot under five seconds old. With no firmware in the graph, each request makes the four small reads of a load.
