# Story 69: `lifecycle status` says firmware is installed, by either install

**Status:** Done
**Created:** 2026-12-09
**Type:** Bug fix

## Background

On an instance where `lifecycle seed-firmware` installed firmware 1.0.0 from the repo's files, `lifecycle status`'s firmware part answered `installed: 'none'`, `conceptsInGraph: 0` of 41, and `missing` listed every slug. Beside it, `seeded` said seed-firmware had installed 1.0.0, 460 nodes. The graph writes that refuse `not-installed` worked on that instance. An agent that took status at its word could run seed-firmware again.

The cause: the firmware part counts with `readInstallState()` (`src/api/firmware/index.js`), which matches `MATCH (h:NostrEvent {uuid: $uuid})` at each concept's header address, `39998:<assistant>:<slug>`. Seed-firmware writes each header as a `TapestryNode` with no letter and no `NostrEvent` label, so none of them counts. The writes' guard, `supersetsOf` in `src/operations/catalog/graph/_concepts.js`, matches `(h:NostrEvent|TapestryNode)`, so it finds them.

ADR 0037 Decision 12 kept today's reader on purpose ("What stays ... the all, some or none of today's reader"), and its Consequences say an instance that seed-firmware alone installed isn't ready by today's readers. Test SF9 in `test/operations/lifecycle/seed-firmware.test.js` pins `installed === 'none'` for a seeded instance. This story changes that answer for `lifecycle status` alone. `readInstallState`, `GET /api/ready` and `GET /api/firmware/install-status` stay as they are; another task moves them onto the installed-firmware graph.

## User-facing description

As an agent or the owner, I want `lifecycle status` to say firmware is installed when its concepts are in the graph, whichever install put them there, and to name that install and the version it installed, so that I don't run seed-firmware again on an instance that has it.

## Acceptance criteria

- [x] **AC1: One meaning of "a firmware concept is in the graph".** A node labelled `NostrEvent` or `TapestryNode` at the concept header's address, `firmwareUuid(slug)`, whichever install wrote it. `_concepts.js` exports that label match once, as `FIRMWARE_HEADER_LABELS`, and `supersetsOf` builds its query from it, answering as before. `_concepts.js` exports `firmwareHeadersIn(read, slugs)`, which answers `{ present, withLetters }` (slugs, in the order given) from one query.
- [x] **AC2: The firmware part counts by it.** `installed` ('all', 'some' or 'none'), `conceptsInGraph` and `missing` count the concepts `firmwareHeadersIn` finds present. The list of concepts, `concepts` and `version` still come from `readInstallState()`, and status reads no firmware file of its own. Their schema descriptions say so, and none says "counting the headers a letter backs".
- [x] **AC3: Three new fields.** `withLetters`: how many of those concepts' headers are labelled `NostrEvent` (a letter export nostr signs doesn't add that label), which is what `GET /api/ready` and `GET /api/firmware/install-status` count. `installedBy`: `'seed-firmware'` when the installed-firmware graph exists (`seeded` isn't null), else `'install'` when any concept's header is labelled `NostrEvent`, else null; null whenever `installed` is 'none'. `installedVersion`: `seeded.version` when `installedBy` is `'seed-firmware'`, else null, since today's install records no version in the graph. `version`, `concepts` and `seeded` are unchanged.
- [x] **AC4: The note gives the answer first.** Its first sentence says whether the firmware is installed, all, partly or not, how many concepts are in the graph, and which install put them there, naming the version that install recorded, or saying today's install records none and naming the version the instance carries. When seed-firmware recorded a version other than the one carried, it names both and says lifecycle seed-firmware updates it. With no assistant key, it says so instead of pointing at seed-firmware. When some concepts are missing it names them, ten at most, then how many more. When fewer headers are labelled `NostrEvent` than concepts are in the graph, a sentence says how many of the concepts in the graph have no `NostrEvent` label, so `GET /api/ready`, `GET /api/firmware/install-status` and the Firmware Explorer page count them missing, whether or not export nostr has signed them, until those readers count the node at each address as status does. The sentence about `seeded` follows, as today.
- [x] **AC5: Status and the guard agree on the graphs either install leaves.** On an instance seeded from files, every firmware concept status lists as present has a superset by `supersetsOf`; on an empty graph `supersetsOf` refuses `not-installed` and status says 'none'. On a graph edited by hand they can still disagree (a header present and its link to its superset gone), which ADR 0069's Consequences record.
- [x] **AC6: What stays.** A part whose read throws answers `{ known: false, problem }`, as before. `readInstallState`, `GET /api/ready`, `GET /api/firmware/install-status` and their modules are unchanged.
- [x] **AC7: Docs.** The catalog's `status` row says the firmware part counts concepts by the node at each address, from either install, with `installedBy` and `installedVersion`. The CLI skill, `installed`'s description and the operation's description say that `installed: 'all'` with `installedVersion` equal to `version` leaves nothing to install or update, and that when the versions differ seed-firmware updates it; none says 'all' alone means nothing to do. ADR 0037 names ADR 0069 as amending Decision 12's "what stays".

## Out of scope

- Changing `readInstallState`, `GET /api/ready` or `GET /api/firmware/install-status`, or reading the installed firmware from the graph wherever code reads the firmware module. Another task moves them.
- Recording a version for today's install.
- Signing the headers seed-firmware writes.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0069-status-counts-firmware-by-either-install.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.test-plan.md`
- Amends: ADR graph-operations-first-slice/0037 Decision 12
- Review: `engineering-team/reviews/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md`
- Follow-up (2026-12-09): ADR 0069 Amendment 2. `withLetters` and the note count the `NostrEvent` label, which a letter export nostr signs doesn't add, so the words say "labelled `NostrEvent`" where they said "a letter"; the field keeps its name. It also answers the ADR's open question 2: a firmware release is installed by importing a firmware graph file, which must write the installed-firmware graph for status to name it and its version.
