# Story 119: graph delete-node and graph update-node refuse a set-link node firmware installed

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Story 95 made the nodes firmware installs for its sets' links firmware's own in two reads, `graph list-misfits` and `graph describe-node`, with `K.isFirmwareSetLink` and `K.isFirmwareOwn` in `_concepts.js`. ADR 0095 left open whether `graph delete-node` and `graph update-node` take such a node (open question 3). Both refuse a firmware element with `firmware-node`, but they know one by `X.firmwareElementOf(address)`, which holds element files alone. A set-link node sits at a random address.

Tried on 2026-12-10, stack-free, with firmware v1.0.0 installed by `lifecycle seed-firmware` in the suites' harness (ADR 0119, Context 3):

- `graph delete-node` of a set-link node answers `deleted`. The next seed-firmware run makes it again at a new address and answers `added`.
- `graph update-node` of one answers `unreadable-json` ("it has no json tag") for a rename, a description and fields. It takes none, and its words say nothing of firmware.
- Once `graph add-to-concept` has written a json tag on one, `graph update-node` with `description` and `tolerate` answers `updated`. The next seed-firmware run reports the node `kept`, its JSON differing from the source.

So a person can delete or change a node the next `lifecycle seed-firmware` run reports or rewrites. ADR 0119 decides how each write refuses one.

## User-facing description

As an agent or the owner, I want `graph delete-node` and `graph update-node` to refuse the nodes firmware installed for its sets' links as they refuse its elements, so that I can't remove or change part of firmware's definition by mistake, and the refusal tells me which file defines it and how firmware changes.

## Acceptance criteria

- [x] **AC1: graph delete-node refuses each.** On a fresh install of firmware v1.0.0, `graph delete-node` of each of the 22 set-link nodes is refused: status 409, code `firmware-node`, input `node`. Its words are a firmware element's refusal with the node's label and its set's file (the node's `cameFrom.address`) in place of the element's label and file. Nothing changes and no change entry is recorded.
- [x] **AC2: graph update-node refuses each call.** On the same install, `graph update-node` of a set-link node with a new `name`, with `description`, with `fields`, with the name it has, and with `description` and a `concept` it isn't an element of, is refused 409 `firmware-node`, input `node`. A rename's words are a firmware element's rename refusal with the label and file swapped. Every other call's words open and close as that refusal does, say the whole node is firmware's, and offer no section kept beside (ADR 0119 Decision 3). Nothing changes.
- [x] **AC3: The next seed-firmware run finds nothing to do.** After AC1's and AC2's calls, a `lifecycle seed-firmware` run answers every node `unchanged`.
- [x] **AC4: After add-to-concept.** Once `graph add-to-concept` has made a set-link node an element of `relationship` (writing its json tag), `graph update-node` with `description` and `tolerate` is refused `firmware-node`, and so is `graph delete-node`.
- [x] **AC5: A look-alike is the person's.** A node with a set-link node's name, tags, author and concept and no record, and one with the whole record by another author, one whose `cameFrom` names a file that is no set file, one labelled `Set` with a set file's record, one with the record and none of the three tags, one with `cameFrom` and no `installed`, and one with the whole record under the owner's key, are never refused `firmware-node` by either write. `graph delete-node` deletes the first and the last two.
- [x] **AC6: Firmware elements and the person's own nodes answer as today.** The existing suites of both writes pass untouched, their firmware element tests (DN26, UN25) among them.
- [x] **AC7: A read only where it is needed.** `K.firmwareSetLinkOf` reads nothing for a node with no install record, another author's, or one labelled `Set`, and one read, `_memberships.js`'s U1, for a node that carries a set file's whole record. It answers the set's file for a set-link node and null for each look-alike of AC5. `graph update-node` reads the node with the statement `N.whoseNode` uses, so a call on a node with no record makes the reads it makes today: neither write reads U1 for one, and a refused call on a set-link node reads it once.
- [x] **AC8: The words reach agents.** Both writes' `firmware-node` declarations and descriptions, and the catalog's rows for them, say that the node firmware installed for one of its sets' links is refused too. None of them names a task id it didn't name before, or a person.
- [x] **AC9: What doesn't change.** Nothing changes under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `X.firmwareElementOf`, `K.isFirmwareNode`, `K.isFirmwareSetLink` and `M.keptIn` are unchanged, and so is every caller of them outside the two writes.

## Out of scope

- `graph add-to-concept` and the other membership writes on a set-link node (ADR 0119 open question 1).
- `graph delete-set` and the other writes that refuse firmware's nodes.
- The brain rules' way on for a set-link node (ADR 0095 open question 2).
- An instance installed before seed-firmware wrote records, whose set-link nodes carry none.
- A run on Neo4j: the install needs the tapestry image, which isn't built for this story.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0119-writes-refuse-firmware-set-links.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.test-plan.md`
- Builds on: story `95-firmware-set-links-are-firmwares.md` and ADR `0095-firmware-set-links-are-firmwares.md` (open question 3); ADR `0026-delete-node.md`; ADR `0021-update-node.md`
