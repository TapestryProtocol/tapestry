# ADR 0096: Status, readiness and the Firmware Explorer read the graph

**Status:** Accepted (the owner, 2026-12-10, with Decision 6 as proposed; Decision 4 amended by the owner's ruling of 2026-12-10, and Decisions 1, 7, 10 and 12 by review round 1)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.md`
**Builds on:** ADR 0080 (the installed-firmware reader), ADR 0093 (graph operations read names from the reader), ADR 0069 (status counts firmware by node), ADR 0037 Decisions 9 and 12 (the installed-firmware graph), ADR 0043 (firmware ships as pinned releases)

## Context

1. `readInstallState()` in `src/api/firmware/index.js` reads `manifest.json` for the concepts to count and the version to report. It then asks the graph, once per concept, whether a node labelled `NostrEvent` is at `39998:<assistant>:<slug>`. `GET /api/ready`, `GET /api/firmware/install-status` and the firmware part of `lifecycle status` call it.
2. The brains launcher waits for an instance with `curl -sf http://localhost/api/ready` (`deploy/launcher/backends/compose.js`). It reads the HTTP status only: 200 is ready, anything else is not. ADR 0069 Context 4 records that ready means every header is labelled `NostrEvent`.
3. `tools/firmware-on-boot.sh` reads `activeVersion` from install-status before it installs, and writes that value to a marker file when the install succeeds. `src/api/firmware/ready.js` compares the marker with `activeVersion`. A value that changes between the two reads leaves the instance never ready.
4. `lifecycle status` answers each of its four parts on its own. A part that throws answers `known: false` with its `problem`. Today the firmware part throws when Neo4j is down, because `readInstallState()` reads the graph. `callOperation` does not load the reader for the lifecycle group (ADR 0093), so status still answers when Neo4j is down.
5. The firmware part counts headers through `firmwareHeadersIn(read, slugs)` in `src/operations/catalog/graph/_concepts.js`, which turns each slug into an address through the manifest. With no firmware folder it throws.
6. The manifest route answers three things the graph does not hold in the same form: each concept's `categories`, and the `elements`, `enumerations` and `sets` sections. They are instructions to the install. The Firmware page draws its category filter and its integration tables from them.
7. The concept route finds the header by name: any `ListHeader` whose `names` tag equals the concept's name. Another author's concept of the same name can answer.
8. The allowed-list test (`test/operations/firmware-files-readers.test.js`) lists 19 files. Its rule FL3 also counts a file that reads `firmware/active` or `firmware/versions` by path. `src/api/firmware/index.js` does both.
9. Today's install writes no installed-firmware list. Another story of this epic makes the install route run `lifecycle seed-firmware` afterwards and adds a migration for existing instances. Until that lands, an instance installed by today's install has headers and no list. A new instance has neither.
10. The reader answers the kernel table before its first load and when the graph has no relationship-type elements. With a list, `installed()` names every firmware node's address.

## Options considered

**A. Keep reading the manifest when files are carried, and fall back to the graph.** Every reader keeps two paths, and the allowed list does not shrink. An instance that carries a newer firmware than it installed still reports the carried concepts as the installed ones.

**B. Read the installed firmware from the reader everywhere, and keep one small file for what is true of the carried folder only.** The carried version and the list of carried versions describe files, so they stay a file read, in one place. Everything about what is installed comes from the graph.

**C. Drop the carried version from these answers.** The on-boot script and the marker comparison in Context 3 would need a change in the same pull request, and the launcher's wait would depend on it.

Option B is chosen.

## Decision

### Decision 1. The reader names the installed concepts

`src/lib/installedFirmware.js` gains one export, `concepts()`. It answers an array of `{ slug, address }`:

- With an installed-firmware list: every address in the list whose kind is the kernel table's `headerKind` and whose author is the instance's assistant. The slug is the address's d-tag. The order is by slug.
- With no list, or a list that names no such header: the kernel table's slugs (17 since `tapestry` joined), each at `conceptAddress(slug)`. seed-firmware never writes a list that names no header, so one that does is damaged or made by hand, and counting it would read an empty graph as ready (review round 1, finding 2).
- With no assistant key: the kernel table's slugs with `address: null`.

It also gains `basis()`, which answers `'list'` when `concepts()` comes from the list and `'kernel'` otherwise. Both read the snapshot and make no read of their own. The slug-and-address rule stays in the reader.

### Decision 2. `readInstallState` loads the reader and counts its concepts

`readInstallState({ read } = {})` stays in `src/api/firmware/index.js`. `read` defaults to a read over `runCypher`, in the form `ensure` takes.

1. `await installedFirmware.ensure(read)`. A failed load throws out of `readInstallState`. The routes do not answer from an older snapshot.
2. For each of `concepts()` with an address, one statement: `MATCH (h:NostrEvent {uuid: $uuid}) RETURN h.uuid AS uuid LIMIT 1` with `basis()` `'kernel'`, today's statement unchanged; with `basis()` `'list'`, the same statement over `NostrEvent|TapestryNode` (Decision 4, the owner's ruling). A concept with no address counts as missing.
3. The answer: `installedCount`, `totalCount`, `missing`, `installed` (slugs), `activeVersion`, and new `concepts`, `installedVersion` (the list's version, or null), `carriedVersion` (Decision 5) and `basis`.

`activeVersion` is `carriedVersion` when files are carried, else `installedVersion`, else null. This keeps the value the on-boot script reads before an install equal to the value the ready handler reads after it (Context 3).

### Decision 3. The routes call `ensure` themselves

The install-status, ready, manifest and concept routes are routes. `callOperation` does not run for them. Each loads the reader through `readInstallState` or through its own `ensure(read)` call before it reads a getter. The reader reloads at most once in five seconds, so a poll of `/api/ready` costs two extra reads at most every five seconds.

### Decision 4. `/api/ready` keeps what the launcher reads

`src/api/firmware/ready.js` does not change. The handler still answers 200 only when `installedCount === totalCount`, 503 with `unmet: 'firmware'` otherwise, and 503 with `unmet: 'neo4j'` when `readInstallState` throws. A failed reader load is a failed read, so it answers `neo4j`.

What is counted changes with the basis:

- With a list, every header the list names must be in the graph labelled `NostrEvent` or `TapestryNode`. seed-firmware writes its headers as `ListHeader`, `ConceptHeader` and `TapestryNode`, with no `NostrEvent` label, so a graph it filled alone is counted by the `TapestryNode` label.
- With no list, the headers of the kernel's slugs (17 since `tapestry` joined) must be labelled `NostrEvent`, as before. Every firmware version the repository carries holds all of them, `tapestry` included, so an instance today's install filled counts 17 of 17. Today's install writes all its headers first, so this is true partway through an install, as it is today for all 41. An instance that installs on boot still waits for the marker.
- With no firmware and no assistant key, the answer is 503 `firmware`.

A test pins each of these and the body's keys (test plan RD1 to RD10).

**The owner's ruling, 2026-12-10.** As first written, this decision said seed-firmware labels its headers `NostrEvent`. It does not, and review round 1 (finding 1) found that a graph filled only by seed-firmware read 503 on ready and 0 on install-status, at the merge base as at this story's head. The owner ruled that with a list, a header labelled `TapestryNode` counts: the list is seed-firmware's own record that it wrote those headers. With no list the count is unchanged, so today's installs, and the brains launcher that reads `/api/ready`, see no change. This amends ADR 0069 Context 4 for instances with a list.

### Decision 5. One file reads the carried folder

A new file, `src/api/firmware/carried.js`, exports `carried({ activeDir, versionsDir } = {})`. It answers `{ version, versions, activeDir }`:

- `version`: the `version` of `manifest.json` in the active folder (`TAPESTRY_FIRMWARE_DIR` when set, else `firmware/active`), or null when there is no manifest there.
- `versions` and `activeDir`: what `handleVersions` builds today from `firmware/versions` and the `firmware/active` link, or `[]` and null when they are absent.

It reads with `fs` and does not require the files module. It never throws for a missing folder. `handleVersions` and `readInstallState` call it. It goes on the allowed list, and it leaves the list with the story that removes `firmware/` from the repository.

### Decision 6. What the versions route and status's `version` answer with no files (accepted by the owner)

This decision was a proposal. The owner accepted it as written on 2026-12-10.

- `GET /api/firmware/versions` describes the carried files. With none it answers `versions: []` and `activeDir: null`. It always adds `installed`: `{ version, at, source }` from the list, or null with no list. The page already hides its versions table when the array is empty.
- Status's `version` stays the carried version and becomes nullable. With no files it is null, and `installedVersion` holds what is installed. The key is kept so that a reader of today's answer sees the same meaning.
- The alternative is to make `version` the installed version once no files are carried. That changes the key's meaning between instances, so it is not proposed.

### Decision 7. Status reads the reader through its own read, and reports unknown when it cannot

The firmware part of `lifecycle status`:

1. Builds `read` over `graph.read`, as today, and calls `readInstallState({ read })`. That loads the reader.
2. Counts by address: `_concepts.js` gains `headersAt(read, addresses)`, which holds the statement `firmwareHeadersIn` runs today and answers `{ present, withLetters }` as addresses. `firmwareHeadersIn` calls it. Status calls `headersAt` with the addresses of `readInstallState`'s `concepts`, and maps the answer back to slugs. Status no longer calls `firmwareHeadersIn`.
3. Answers `version` as `carriedVersion` (nullable), `concepts` as `totalCount`, `missing` as the installed firmware's slugs that have no node, and the other keys as ADR 0069 has them. It adds `basis`.

When Neo4j is down, step 1 throws and the part answers `known: false` with its `problem`, as it does today. It does not answer from the reader's last snapshot. A snapshot can say which concepts the firmware has, and it cannot say which are in the graph now, which is the question status answers. The other three parts answer.

This replaces ADR 0069 Decision 2: the list of concepts is the installed firmware's. When the instance carries a newer firmware than it installed, `installed` can be `all` while `version` and `installedVersion` differ, and the first sentence still names both versions and says `lifecycle seed-firmware` updates it.

The sentences change in three places:

- With no files carried, no sentence says what the instance carries. The installed sentence reads, for example, `Firmware 1.0.0 is installed: all 41 of its concepts are in the graph, put there by lifecycle seed-firmware at <when>.`
- With nothing installed and no files carried: `Firmware is not installed: none of the kernel's 17 concepts are in the graph, and this instance carries no firmware files.` It does not point at `lifecycle seed-firmware`, which needs files.
- With `basis: 'kernel'` and headers present, the count is of the kernel's slugs (17 since `tapestry` joined), and the sentence says so: `17 of the kernel's 17 concepts are in the graph`.
- The sentence that says how many headers have no `NostrEvent` label, and that `/api/ready`, install-status and the Firmware page count them missing, is said only with `basis: 'kernel'`. With a list those readers count a `TapestryNode` too (Decision 4), so the sentence would be false.

### Decision 8. The manifest route answers from the graph

`handleManifest`, after `ensure(read)`:

- `success: true`, `version`: `installed().version`; `date`: `installed().at`; `description: ''`; `basis`; `problems`: the reader's.
- `concepts`: one entry per `concepts()`. One read fetches the JSON of the nodes at those addresses, resolved through the store the way `src/lib/conceptCoreNodes.js` resolves a node's JSON. Each entry is `{ slug, categories: [], name, plural, pluralSlug, description }` from the header's `conceptHeader` (`oNames.singular`, `oNames.plural`, `oSlugs.plural`, `description`), with today's fallbacks when the header is missing or has no JSON.
- `relationshipTypes`: one entry per type in `relationshipTypes()`: `{ slug, name, alias, description }`, with `name` from `relationshipType.name` or the slug, and `description` from `word.description` or `''`.
- `categories: []`, `elements: {}`, `enumerations: {}`, `sets: {}`. The graph holds no categories, and the three sections are instructions to an install (Context 6). The keys stay so the page's code reads them without a guard.

### Decision 9. The concept route answers from the graph

`handleConcept`, after `ensure(read)`:

1. `address = conceptAddress(slug)`. Null answers `{ success: false, error: '"<slug>" is not a firmware concept' }`.
2. `getConceptCoreNodes(address)`. Not found answers `success: true`, `installed: false`, `nodes: {}`, with `name` the slug.
3. Found answers `name`, `title`, `plural` and `description` from the header node's JSON (`conceptHeader.oNames.singular`, `oTitles.singular`, `oNames.plural`, `description`), `installed: true` and `nodes`.

The lookup by name goes (Context 7). The header is the node at the firmware's address.

### Decision 10. The Firmware page

The page is `ui/src/pages/settings/FirmwareExplorer.jsx`, reached at the `firmware` route under Settings. It fetches the manifest, versions and install-status routes on load and the concept route on a click, through `ui/src/api/firmware.js`. The routes keep their keys, so the fetches do not change. Four places in the page change:

- The header line and the summary heading print `v{manifest.version}`. With a null version they print no version.
- The install banner prints `(v{installStatus.activeVersion})`. With null it prints nothing in its place.
- The category filter is not drawn when `manifest.categories` is empty.
- The integration tabs, and the Integrations divider above them, are not drawn when `elements`, `enumerations` and `sets` are all empty.
- One line under the header says what the concepts are: those in the installed-firmware list, or, with `basis: 'kernel'`, the kernel's slugs (17 since `tapestry` joined) (review round 1, finding 7). Without it a reader sees 17 where the page listed 41 and nothing says why.

The fixture also holds the manifest and install-status answers over today's install, so the browser check reads the kernel's line from what the routes answer.

The browser check is one Playwright spec in `tests/brainstorm/`, in the form the settings specs there use: every `/api` route is answered by the spec, and a prerequisite test checks the served build. The answers it serves come from a fixture file, `tests/brainstorm/fixtures/firmware-explorer-seeded.json`. A Node test runs the real handlers over the seeded graph and compares their answers with that file, so the page is checked against what the routes answer. This needs no Neo4j and no seeded instance in the browser run.

### Decision 11. The allowed list

`src/api/firmware/index.js` stops requiring the files module and stops naming `firmware/active` and `firmware/versions`. It leaves the list. `src/api/firmware/carried.js` joins it under rule FL3. The list holds 19: one out, one in. A new check, FL5, pins that `carried.js` does not require the files module.

`src/operations/catalog/lifecycle/status.js` was never on the list. It stops reaching the files module through `firmwareHeadersIn`.

### Decision 12. The install route on an instance with no files (review round 1, finding 3)

`registerFirmwareApiRoutes` registers the five GET routes first. It then looks at what the instance carries through `carried()`. When it carries no firmware manifest, `POST /api/firmware/install` is answered by a refusal, 503 `{ success: false, error }`, whose words say the instance carries no firmware files and name no path. `src/api/firmware/installRoute.js`, and through it `src/firmware/install.js`, which reads the firmware's files when it loads, are required only when files are carried, and then their export is the handler, as before. Neither file changes.

`registerNormalizeRoutes` in `src/api/normalize/index.js` also registers that POST, and requires `installRoute.js` when it does. It runs first in `src/api/index.js`, so a server with no firmware folder still stops there. That registration is for the story that moves the older routes onto the reader.

## Consequences

- An instance with no firmware folder answers all five routes and `lifecycle status`, once `registerNormalizeRoutes` stops requiring the install route there (Decision 12).
- A graph filled only by seed-firmware reads ready, and install-status counts its headers (Decision 4, the owner's ruling).
- Before the install route runs seed-firmware, an instance installed by today's install is counted against the kernel's slugs (17 since `tapestry` joined). `installed` and `totalCount` say 17 where they said 41, and `basis: 'kernel'` says why. Once every instance has a list, the count is the installed firmware's.
- The Firmware page loses its category filter and its integration tables. The owner may want the categories recorded in the graph by a later story.
- ADR 0069 Decision 2 is replaced by Decision 7 here. The status-firmware suite's cases that count against the carried manifest are re-aimed.
- `/api/ready` reads at most two more statements every five seconds.
- **Firmware reinstall required?** No. Nothing in the graph changes.

## Out of scope

- `src/api/firmware/installRoute.js`, and the migration that gives existing instances a list.
- `tools/firmware-on-boot.sh` and `src/api/firmware/ready.js`, which are unchanged.
- An install from the page on an instance that carries no files.
- `isFirmware`, `firmwareHeadersIn` and `manifestUuid` in `_concepts.js`, beyond `firmwareHeadersIn` calling `headersAt`. Once status calls `headersAt`, nothing under `src/` calls `firmwareHeadersIn`. It stays, unused, with its suite's tests, for the story that needs it or removes it.
- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`. This story edits none of them.
