# Story 110: What firmware made is read from the installed-firmware list

**Status:** Built, review round 1 fixed, awaiting re-review
**Created:** 2026-12-10
**Type:** Feature (readers move from the firmware's files to the graph; every install leaves a list)

## Background

Stories 80, 93 and 96 moved firmware's relationship names, its concept addresses, status and readiness onto the installed-firmware reader, `src/lib/installedFirmware.js`. One kind of reader is left in the graph operations: the helpers that say which nodes, links and memberships firmware made, so that a write doesn't change what a reinstall would put back. They still work that out from the firmware folder:

1. `isFirmware` in `_concepts.js` asks the manifest whether a header's slug is a firmware concept's.
2. `firmwareNodeAddresses` in `_concepts.js` builds the install target from the files.
3. `firmwareElements` in `_elements.js` lists the element files.
4. `firmwareLinks` in `_sets.js` reads the set files, the manifests and the community references.
5. `firmwareMemberships` in `_memberships.js` reads the element files and the manifests.

`lifecycle seed-firmware` already records what it installed, in the installed-firmware graph at `39999:<assistant>:installed-firmware`. Today's install records nothing, and it is the install every instance runs, so most instances have no such list.

The owner ruled on 2026-12-10 that every instance gets a list. The install route runs `lifecycle seed-firmware` after today's install, and existing instances get one run by a migration. The helpers then read the list, and a missing list never means that nothing is firmware's. The owner also ruled that readiness, with a list, keeps counting a header labelled `NostrEvent` or `TapestryNode`, as story 96 built it.

## User-facing description

The owner installs firmware from Settings, or the instance installs it on boot. When the install answers, the graph also holds the list of what was installed, and `lifecycle status` shows it.

The owner tries to rename one of firmware's elements, unlink one of firmware's sets or take one of firmware's elements out of its concept. The refusal is the one it was, with the same code. It now names the installed-firmware list where it named a firmware file. This works on an instance that carries no firmware files.

On an instance that was installed before this story, the owner's first graph write after the upgrade is refused `firmware-unlisted`. The refusal names one command, `tapestry lifecycle migrate --migration installed-firmware-list`. After it runs, writes work as before.

## Acceptance criteria

- [x] **AC1: the reader says what firmware made.** `src/lib/installedFirmware.js` answers `firmwareState()` (`listed`, `unlisted`, `none` or `unread`), `isFirmwareConcept(address)`, `isFirmwareNode(address)`, `madeRelationship(type, from, to)`, `madeInto(type, to)`, `listAddress()` and `unlisted()`, as ADR 0110 Decision 1 has them. A relationship the list keeps apart (`installedFirmware.keptRelationships`) counts as firmware's. With no list, one more read finds whether a kernel header is in the graph. `basis()`, `concepts()` and `installed()` answer what they answered before.
- [x] **AC2: the four helpers read the list.** `isFirmware`, `firmwareNodeAddresses`, `isFirmwareNode`, `firmwareElementOf`, `firmwareSetOf`, `isFirmwareLink`, `firmwarePrunes` and `firmwareMembership` answer from the reader, each with the signature and answer shape it has today. `manifestUuid`, `firmwareHeadersIn`, `firmwareElements`, `firmwareLinks` and `firmwareMemberships` are gone. None of the four files requires `src/firmware/target.js`, and only `_concepts.js`' `conceptNodes` still names the files module.
- [x] **AC3: the refusals fire from a list and no file.** Over a graph with an installed-firmware list, in a process whose firmware folder is empty:
  - `update-node` and `delete-node` refuse `firmware-node` for a node the list names;
  - `delete-set` refuses `firmware-node` for a set the list names;
  - `unlink-set` refuses `firmware-link` for a link the list names, a kept one included;
  - `move-element` and `remove-from-concept` refuse `firmware-membership` for a membership the list names, and for a move that would take a node out of a concept the list makes it an element of;
  - `link-set` refuses `firmware-prunes` under any firmware concept's superset;
  - `add-to-concept` keeps the section beside a node the list names;
  - `update-concept` and `delete-concept` refuse `firmware-concept` for a header the list names that the kernel doesn't.
  Each leaves the owner's own node, link or membership alone. Each refusal names the installed-firmware list by its address and names no file.
- [x] **AC4: the codes stay.** `firmware-concept`, `firmware-link`, `firmware-membership`, `firmware-node`, `firmware-prunes` and `not-firmware` are unchanged. No new code, field or message uses the word "protected".
- [x] **AC5: firmware with no list guards everything under the assistant.** With firmware in the graph and no list, the helpers take every node under the instance's assistant for firmware's, `firmwareNodeAddresses().problems` and the reader's `problems()` say why, and reads answer. No helper answers from the kernel's sixteen alone.
- [x] **AC6: a write is refused while firmware has no list.** In that state every write of the graph group, and `rules repair`, answers 409 `firmware-unlisted` before it runs. The message names `tapestry lifecycle migrate --migration installed-firmware-list` and ends "Nothing changed." Reads, the lifecycle group and `import nostr` aren't refused. `src/operations/write.js` is unchanged. Over an empty graph, and with a list, no write is refused this way.
- [x] **AC7: the install route leaves a list.** `POST /api/firmware/install`, after a full install that succeeded, runs `lifecycle seed-firmware` through `callOperation` with no inputs and the request's caller, and answers the install's answer with `list`. A dry run or a single pass answers `list: { state: 'not-run' }` and runs nothing more. When the list can't be written it answers 500 `list-not-written` with the install's answer under `install`. `src/firmware/install.js` and `_seed.js` are unchanged.
- [x] **AC8: the migration.** `lifecycle migrate --migration installed-firmware-list` needs `tapestry-keys`. With firmware and no list it takes a backup and runs `lifecycle seed-firmware` under its own lock. With a list, or with no firmware in the graph, it answers `already-applied` and changes nothing. With firmware, no list and no firmware files it fails without a backup and says why. `lifecycle status` lists it with the other two.
- [x] **AC9: seed-firmware reads its own list.** `lifecycle seed-firmware` reloads the reader after its transaction and before its rules check, and runs under a lock its caller holds when the context says so.
- [x] **AC10: the allowed list holds 16.** `_elements.js`, `_memberships.js` and `_sets.js` leave the list of files that may read the firmware's files.
- [x] **AC11: readiness is unchanged.** `GET /api/ready` and `GET /api/firmware/install-status` answer as story 96 left them, over a list and over none.

## Out of scope

- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`, but for the one message in `src/operations/rules/word-types-hold-concept-keys.js` the owner allowed on 2026-12-11 (ADR 0110 ruling 4).
- `src/operations/write.js`.
- The write guards in `create-concept.js`, `update-concept.js`, `link-set.js`, `unlink-set.js` and `mark-field.js`, which another task changes. This story edits none of those five files.
- The keyless refusals' wording: `NO_ASSISTANT_KEY` in `_concepts.js` and the keyless branch of `say.notInstalled` in `_fields.js`, which another branch changes.
- `JSON_SCHEMA_WORD_TYPES`, which keeps `_concepts.js` on the allowed list until the story that moves the older routes.
- Running the migration at deploy. The on-boot script runs it (ADR 0110 Decision 12, the owner's ruling of 2026-12-11).
- What a file import of a hand-built firmware writes. ADR 0110 Decision 9 holds a proposal for the owner.

## Open questions

ADR 0110 lists four for the owner. The owner answered the first two on 2026-12-11 (ADR 0110 rulings 3 and 4): the on-boot script runs the migration, and the rule file prints the problem alone. The mark a file import leaves, and `firmware-prunes` covering all 41 concepts, are still open.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0110-firmware-made-from-the-installed-list.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.test-plan.md`
- Builds on: stories 80, 93 and 96 of this folder; ADR `graph-operations-first-slice/0037` Decision 9 (the installed-firmware graph); ADR `graph-operations-foundation/0003` (migrations)
