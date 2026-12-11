# Story 119: graph delete-node and graph update-node refuse a set-link node firmware installed

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Story 95 made the nodes firmware installs for its sets' links firmware's own in two reads, `graph list-misfits` and `graph describe-node`. ADR 0095 left open whether `graph delete-node` and `graph update-node` take such a node (open question 3).

Tried on 2026-12-10, stack-free, with firmware v1.0.0 installed by `lifecycle seed-firmware` in the suites' harness (ADR 0119, Context 3), before story 110:

- `graph delete-node` of a set-link node answered `deleted`. The next seed-firmware run made it again at a new address and answered `added`.
- `graph update-node` of one answered `unreadable-json` ("it has no json tag") for a rename, a description and fields. It took none, and its words said nothing of firmware.
- Once `graph add-to-concept` had written a json tag on one, `graph update-node` with `description` and `tolerate` answered `updated`. The next seed-firmware run reported the node `kept`, its JSON differing from the source.

Story 110 (ADR 0110) then merged into staging. Firmware's own nodes are now those the installed-firmware list names, a set-link node among them, and the shape mark of story 95 marks nothing. Tried again on 2026-12-11, on staging at `dac6b53bd`, the same way, for a set-link node:

- `graph delete-node` answers 409 `firmware-node`, through the list.
- `graph update-node` with a new name answers 409 `firmware-node`. With a description it answers 409 `no-section`, whose words send the caller to `graph add-to-concept`.
- `graph add-to-concept` to `relationship` with `tolerate` answers 200 `added`, `kept: 'beside'`: the section goes in `tapestryOwnSections`, not a json tag. After it, `graph update-node` with a description and `tolerate` answers 200 `updated`, and `graph delete-node` 409 `firmware-node`.
- A following seed-firmware run answers every node `unchanged`, 460.

So delete-node is done by story 110, and update-node still takes a description on firmware's node once add-to-concept has given it a section. ADR 0119 decides how update-node refuses one, and how it tells one from the list.

## User-facing description

As an agent or the owner, I want `graph delete-node` and `graph update-node` to refuse the nodes firmware installed for its sets' links as they refuse its elements, so that I can't remove or change part of firmware's definition by mistake, and the refusal tells me that firmware made it and how firmware changes.

## Acceptance criteria

- [x] **AC1: graph delete-node refuses each.** On a fresh install of firmware v1.0.0, `graph delete-node` of each of the 22 set-link nodes is refused: status 409, code `firmware-node`, input `node`. Its words are a firmware element's refusal with the node's label in place of the element's; both name the installed-firmware list. Nothing changes and no change entry is recorded. Story 110 made this so; this story keeps a test of it.
- [x] **AC2: graph update-node refuses each call.** On the same install, `graph update-node` of a set-link node with a new `name`, with `description`, with `fields`, with the name it has, with `description` and `tolerate`, and with `description` and a `concept` it isn't an element of, is refused 409 `firmware-node`, input `node`. A rename's words are a firmware element's rename refusal with the label swapped. Every other call's words open and close as that refusal does, say "the whole node is firmware's: its name, its tags and any JSON on it.", and offer no section kept beside (ADR 0119 Decision 3). Nothing changes.
- [x] **AC3: The next seed-firmware run finds nothing to do.** After AC1's and AC2's calls, a `lifecycle seed-firmware` run answers every node `unchanged`.
- [x] **AC4: After add-to-concept.** Once `graph add-to-concept` has made a set-link node an element of `relationship`, keeping the section beside it (`kept: 'beside'`, no json tag), `graph update-node` with `description` and `tolerate`, and with a name, is refused `firmware-node`, and so is `graph delete-node`. The section kept beside holds no description, and the next seed-firmware run answers every node `unchanged`.
- [x] **AC5: A look-alike is the person's.** A node with a set-link node's name, tags, author and concept and no record, and one with the whole record by another author, one whose `cameFrom` names a file that is no set file, one labelled `Set` with a set file's record, one with the record and none of the three tags, one with `cameFrom` and no `installed`, and one with the whole record under the owner's key, none of them named by the list, are never refused `firmware-node` by either write. `graph delete-node` deletes the first and the last two.
- [x] **AC6: Firmware elements and the person's own nodes answer as today.** The existing suites of both writes pass untouched, their firmware element tests (DN26, UN25) among them.
- [x] **AC7: The list tells one, with no read.** `K.firmwareSetLinkOf(address)` answers the installed-firmware list's address when the list names the node and makes it an element of firmware's `relationship` concept, directly or through a set the list puts below its superset, and null otherwise: for a firmware element, `relationship`'s header and superset, the list itself, each look-alike of AC5, a node the list doesn't name though it names a `HAS_ELEMENT` into it, and in the states with no list, nothing read, or no assistant key. It answers at once and runs no statement. Neither write reads a set-link node's tags, and update-node refuses a description with the statements it refuses a rename with.
- [x] **AC8: The words reach agents.** Both writes' `firmware-node` declarations and descriptions, and the catalog's rows for them, say that the node firmware installed for one of its sets' links is refused too, and none of those sentences tells it by an install record. None of them names a task id it didn't name before, or a person.
- [x] **AC9: What doesn't change.** Nothing changes under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `X.firmwareElementOf`, `K.isFirmwareNode`, `K.isFirmwareSetLink` and `M.keptIn` are unchanged, and so is every caller of them outside the two writes. delete-node's code is staging's but for its words.

## Measured

On 2026-12-11, in the suites' harness over a fresh seed-firmware install of v1.0.0: the installed-firmware list's `graph.nodes` has 466 entries, 6 of them the community references the reader leaves out, so it names 460 of firmware's nodes, and 936 relationships. Each of the 22 set-link nodes is listed, and exactly one listed relationship touches each: `HAS_ELEMENT` from `relationship-superset`, which the list names into no other node. Of the 460, `K.firmwareSetLinkOf` answers for these 22 alone (WR6). The list records no kind for a node, only its address and name. No Neo4j run: the install needs the tapestry image, which isn't built for this story.

## Out of scope

- `graph add-to-concept` and the other membership writes on a set-link node, and whether update-node should change a section kept beside one (ADR 0119 open question 1).
- `graph delete-set` and the other writes that refuse firmware's nodes.
- The brain rules' way on for a set-link node (ADR 0095 open question 2).
- An instance with no installed-firmware list: ADR 0110's migration writes one.
- A run on Neo4j: the install needs the tapestry image, which isn't built for this story.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0119-writes-refuse-firmware-set-links.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.test-plan.md`
- Builds on: story `110-firmware-made-from-the-installed-list.md` and ADR `0110-firmware-made-from-the-installed-list.md`; story `95-firmware-set-links-are-firmwares.md` and ADR `0095-firmware-set-links-are-firmwares.md` (open question 3); ADR `0026-delete-node.md`; ADR `0021-update-node.md`
