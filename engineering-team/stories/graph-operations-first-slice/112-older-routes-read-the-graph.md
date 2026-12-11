# Story 112: The older routes read the installed firmware from the graph

**Status:** Built, review round 1 fixed, awaiting re-review
**Created:** 2026-12-10
**Type:** Feature (readers move from the firmware's files to the graph)

## Background

Story 80 added the installed-firmware reader, `src/lib/installedFirmware.js`. Story 93 moved the graph operations' names and addresses onto it, and story 96 moved status, readiness and the Firmware Explorer. Seven route files, older than the operations, still take the firmware from the files the instance carries:

1. `src/api/normalize/index.js`, `nodes.js` and `relationships.js` read relationship names from the files when they load, and firmware addresses through the files' manifest. `index.js` also reads the manifest's enumeration switches in `apply-enumerations`.
2. `src/api/audit/index.js` takes addresses the same way, and validates a concept header against the schema file of `concept-header`.
3. `src/api/adoption/index.js` marks Dictionary rows as Firmware from the manifest's concepts and their community references.
4. `src/api/concept/pullClassThread.js` finds a concept's community reference and its relay in the manifest.
5. `src/api/property/index.js` requires the files module for one constant, `JSON_SCHEMA_WORD_TYPES`.

An instance whose firmware was imported as a tapestry carries no such files. Its server does not start: requiring the normalize routes throws, and their registration then requires today's install, which reads the files as it loads.

## User-facing description

The owner starts an instance that carries no firmware folder. The server comes up and every route registers. Settings, the Dictionary, the audit pages and the concept pages answer from the firmware in the graph. `POST /api/firmware/install` says the instance carries no firmware files.

On an instance that carries files, today's install still runs into an empty graph through the normalize routes, and writes what it wrote before.

On an instance with no installed-firmware list, three answers are narrower until it has one: the Firmware marker, the class-thread pull and the audit's firmware check count the kernel's concepts (AC6, AC7, AC8).

## Acceptance criteria

- [x] **AC1: one module gives routes the installed firmware.** `src/lib/routeFirmware.js` exports `load`, `loadFirst`, `relNames`, `REL`, `relAlias`, `conceptUuid`, `getTAPubkey`, `JSON_SCHEMA_WORD_TYPES` and `communityReferences`, as ADR 0112 Decision 1 lists them. It holds no slug and no address rule. A failed load is logged and does not fail the request.
- [x] **AC2: the normalize routes read names and addresses when a request runs.** Requiring `index.js`, `nodes.js` or `relationships.js` reads no relationship name. `registerNormalizeRoutes` loads the reader before each request under `/api/normalize`. A statement a handler builds holds the name the installed firmware gives at that request: a changed alias in the graph is used, and changing it back is followed, in one process.
- [x] **AC3: today's install still drives the routes into an empty graph.** With no firmware folder and an empty graph, `create-concept` succeeds, and its letters and statements carry the kernel's names and addresses. With files carried, the oracles in `test/helpers/todaysCreateConcept.js` and `test/helpers/todaysFirmwareRoutes.js` pass unchanged.
- [x] **AC4: the enumeration switch.** `apply-enumerations` reads `enforce-wordType-conditionals` through `carriedEnumerations` in `src/api/firmware/carried.js`. With files carried it enforces what the carried manifest says. With none it enforces nothing and its log says the instance carries no firmware files.
- [x] **AC5: a server with no firmware folder starts.** The real `register(app)` of `src/api/index.js`, run with no stand-in for `src/firmware/install.js` and an empty firmware folder, completes. `POST /api/firmware/install` is registered once, by `registerFirmwareApiRoutes`: the refusal with no files, the install route with files. `registerNormalizeRoutes` registers no route outside `/api/normalize`.
- [x] **AC6: the audit route.** Its addresses come from the reader. Its firmware check covers each of its twelve concepts the reader gives an address for, lists the others under `notChecked`, counts `summary.total` over those checked, and adds `basis`. A concept header with no `z` tag is validated against the `concept-header` schema installed in the graph.
- [x] **AC7: the Firmware marker.** `firmwareCoords()` answers the installed concepts' header addresses and the addresses their pointer `b` tags name, read from the graph. `GET /api/dictionaries/concepts/firmware` and the two Dictionary reads keep their keys. A failed read marks nothing and fails no Dictionary read.
- [x] **AC8: the class-thread pull.** The pull finds the concept among the reader's concepts by slug or by address, takes its community reference from the header's pointer `b` in the graph, and reads the community relay, a constant. A concept the reader does not name, or one with no reference, answers 400 with `no communityReference for handle "<handle>"`. The edit stays inside the lookup block.
- [x] **AC9: `JSON_SCHEMA_WORD_TYPES` is code's.** `src/lib/jsonSchemaWordTypes.js` holds the list. The property route requires it there. The files module exports the same array for the readers that have not moved.
- [x] **AC10: no firmware folder.** AC2 to AC8 hold in a process whose firmware folder is empty. The table in ADR 0112 Decision 12 holds for no list and for no assistant key.
- [x] **AC11: the allowed list.** The seven files leave the list of files that may read the firmware's files. Over story 96's branch the list holds 12. The seven files and the two new ones neither require the files module nor read the folder.
- [x] **AC12: `GET /api/firmware/versions` is unchanged**, as ADR 0096 Decision 6 settled it. Story 96's suite passes untouched.

## Out of scope

- `src/api/firmware/installRoute.js` and what the install does after it writes. Another story of this epic owns them.
- Giving today's installs an installed-firmware list. Until an instance has one, AC6 to AC8 answer for the kernel's concepts.
- A home in the graph for the enumeration switch and for a community reference's relay hint.
- `conceptNodes` in `src/operations/catalog/graph/_concepts.js`, which keeps reading the constant through the files module, and removing exports from the files module.
- The relationship names the audit and the pull write out in their statements.
- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0112-older-routes-read-the-graph.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/112-older-routes-read-the-graph.test-plan.md`
- Builds on: stories 80, 93 and 96 of this folder; ADR `graph-operations-first-slice/0096` Decisions 5, 6 and 12
