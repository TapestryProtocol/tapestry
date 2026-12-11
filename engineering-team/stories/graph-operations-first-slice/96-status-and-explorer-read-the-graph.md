# Story 96: Status, readiness and the Firmware Explorer read the graph

**Status:** Built, review round 1 fixed, awaiting re-review
**Created:** 2026-12-10
**Type:** Feature (readers move from the firmware's files to the graph)

## Background

Story 80 added the installed-firmware reader, `src/lib/installedFirmware.js`. Story 93 moved the graph operations' names and addresses onto it. Five readers outside the operations still take the firmware from the files the instance carries:

1. `readInstallState()` in `src/api/firmware/index.js` takes its list of concepts and its version from `manifest.json`. `GET /api/ready`, `GET /api/firmware/install-status` and `lifecycle status` all stand on it.
2. `GET /api/firmware/manifest` reads `manifest.json`, each concept's header file and each relationship type's file.
3. `GET /api/firmware/concept/:slug` reads the manifest and the concept's header file, then finds the header in the graph by its name.
4. `lifecycle status` counts headers through `firmwareHeadersIn`, which turns a slug into an address through the manifest.
5. `GET /api/firmware/versions` lists the folders under `firmware/versions`.

An instance whose firmware was imported as a tapestry carries no such files, and these readers throw on it. An instance that carries a newer firmware than it has installed reports the carried version and concepts in place of the installed ones.

The Firmware Explorer page (`ui/src/pages/settings/FirmwareExplorer.jsx`) shows what these routes answer.

## User-facing description

The owner opens Settings, then Firmware. The page lists the concepts and relationship types of the firmware that is installed in the graph, with the version the install recorded. Choosing a concept shows its core nodes. This works on an instance that carries no firmware files.

`lifecycle status` reports the installed firmware's concepts and version, and reports the carried version beside it only when files are carried. With no installed-firmware list, `GET /api/ready` answers 200 and 503 for the same conditions as before, so the brains launcher needs no change. With a list, a header seed-firmware wrote counts as installed (the owner's ruling, AC7).

## Acceptance criteria

- [x] **AC1: the install state comes from the reader.** `readInstallState()` loads the reader, then counts the concepts the reader names: each header the installed-firmware list holds, or the kernel's sixteen when there is no list. It answers `installedCount`, `totalCount`, `missing`, `installed` and `activeVersion` as before, and adds `concepts` (slug and address of each), `installedVersion`, `carriedVersion` and `basis` (`list` or `kernel`). It requires neither the files module nor the firmware folder.
- [x] **AC2: readiness keeps its contract.** `GET /api/ready` answers 200 `{ ready: true }` when every counted header is in the graph labelled `NostrEvent` (with an installed-firmware list, `NostrEvent` or `TapestryNode`: the owner's ruling of 2026-12-10, ADR 0096 Decision 4), 503 `{ ready: false, unmet: 'firmware' }` when one is missing, and 503 `{ ready: false, unmet: 'neo4j' }` when a read fails, with no detail of the failure in the body. The on-boot marker is compared with `activeVersion` as before. `src/api/firmware/ready.js` is unchanged.
- [x] **AC3: install-status reports what is installed.** `GET /api/firmware/install-status` keeps every key it answers today and adds `installedVersion`, `carriedVersion` and `basis`. `activeVersion` is the carried version when files are carried, so `tools/firmware-on-boot.sh` works unchanged; with no files it is the installed version, or null.
- [x] **AC4: the manifest route answers from the graph.** `GET /api/firmware/manifest` answers `version` and `date` from the installed-firmware list, `concepts` from the headers' JSON in the graph, and `relationshipTypes` from the reader. It answers `categories: []`, `elements: {}`, `enumerations: {}` and `sets: {}`, and adds `basis` and the reader's `problems`.
- [x] **AC5: the concept route answers from the graph.** `GET /api/firmware/concept/:slug` takes the header's address from the reader, finds the node at that address, and names the concept from the header's JSON in the graph. A slug the reader does not know answers `"<slug>" is not a firmware concept`, as before.
- [x] **AC6: status reads the reader, and answers unknown when it cannot.** The firmware part of `lifecycle status` loads the reader through its own read. It counts the reader's concepts by address. `version` is the carried version, or null when no files are carried. `concepts` and `missing` are the installed firmware's. When the load or a read fails, the part answers `known: false` with its `problem`, and the other three parts answer.
- [x] **AC7: no firmware folder.** AC1 to AC6 hold in a process whose firmware folder is empty, over a graph that seed-firmware filled. They also answer sensibly over a graph that today's install filled (no list), an empty graph, and an instance with no assistant key.
  - Note (review round 1): seed-firmware writes its headers as `TapestryNode`, never `NostrEvent`, so over a graph it filled alone `/api/ready` answered 503 and install-status 0, on staging as on this story's first build. The owner ruled on 2026-12-10 that with a list a header labelled `TapestryNode` counts; with no list the count is unchanged (ADR 0096 Decision 4, test plan RD3, RD9 and RD10). A list that names no header counts the kernel's sixteen (RD8). The firmware GETs register with no folder; `registerNormalizeRoutes` still requires the install route when it registers, which the story that removes `firmware/` changes (ADR 0096 Decision 12).
- [x] **AC8: the versions route.** `GET /api/firmware/versions` answers as today while files are carried. With none it answers `versions: []` and `activeDir: null`. In both cases it adds `installed`, the list's `version`, `at` and `source`, or null.
- [x] **AC9: the page shows a seeded firmware.** In a browser, over the routes' answers for a seeded graph, the Firmware page shows the installed version, the count of concepts and relationship types, and a chosen concept's core nodes. With `version` null it shows no version, and never the word null.
- [x] **AC10: the allowed list.** `src/api/firmware/index.js` leaves the list of files that may read the firmware's files. `src/api/firmware/carried.js` joins it, as the one file that reads the carried folder for these routes. The list holds 19.

## Out of scope

- `src/api/firmware/installRoute.js` and what the install does after it writes. Another story of this epic owns them.
- Running `lifecycle seed-firmware` after today's install, and the migration that runs it once on existing instances.
- Removing `firmware/` from the repository, and what the Install button does on an instance that carries no files.
- `tools/firmware-on-boot.sh`. It is unchanged.
- The integration tables of the Firmware page (subsets, elements, enumerations). They show what the files tell an install to do, and they are empty once the manifest route stops reading files.
- `isFirmware` and `firmwareHeadersIn` in `src/operations/catalog/graph/_concepts.js`. Once status calls `headersAt`, nothing under `src/` calls `firmwareHeadersIn`; it stays for the story that needs it or removes it.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0096-status-and-explorer-read-the-graph.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.test-plan.md`
- Builds on: stories 80 and 93 of this folder; ADR `graph-operations-first-slice/0069` (status counts firmware by node); ADR `graph-operations-first-slice/0037` Decisions 9 and 12 (the installed-firmware graph)
