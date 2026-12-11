# Story 95: The nodes for firmware's set links are firmware's own

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Two reads mark a node as one of firmware's own: `graph list-misfits` with no concept, which counts and lists firmware's nodes apart (`_allMisfits.js:121-125`), and `graph describe-node`, which answers `node.firmware` and `provenance.origin` (`describe-node.js:339`, `:556`). Both ask `K.isFirmware(address) || K.isFirmwareNode(address)`. The second looks the address up in the list of nodes the install target gives (`_concepts.js:114-135`).

That list leaves out one kind of node. For each set file, firmware installs the set and a node that carries the link from the set's parent to it, with `nodeFrom`, `nodeTo` and `relationshipType` tags. The target gives that node a stand-in address, since the install gives the real one a random d-tag (`src/firmware/target.js:364-371`, `_seed.js:554-558`), and `firmwareNodeAddresses` drops it (`_concepts.js:124`).

Firmware v1.0.0 has 22 of them, each an element of `relationship` with no JSON. On a fresh install:

- `graph list-misfits` with no concept names all 22 in the top-level list as `no-json`, beside the person's own nodes (ADR 0078, Measured and open question 6). Story 78 kept firmware's nodes apart so that a person's misfits wouldn't sit among firmware's, and these 22 still do.
- `graph describe-node` of one answers `firmware: false`, and `origin` as for the instance's own node, though it holds firmware's install record in `provenance.cameFrom` and `provenance.installed`.

ADR 0095 decides how a read knows such a node: by the install record `lifecycle seed-firmware` writes on it, held to the set files of the active firmware.

## User-facing description

As an agent or the owner, I want the nodes firmware installed for the links between its sets counted and listed with firmware's own, so that the top-level list of `graph list-misfits` holds only nodes I can mend, and `graph describe-node` tells me the truth about whose a node is.

## Acceptance criteria

- [ ] **AC1: The mark.** A node is firmware's own when `K.isFirmware(address)` or `K.isFirmwareNode(address)` holds, as today, or when it is a set-link node firmware installed: it is a relationship letter as the install target builds one (not labelled `Set`, with `nodeFrom`, `nodeTo` and `relationshipType` tags), its author is the instance's assistant, its `installed` property is JSON of an object with a text `digest` and an object `parts`, and its `cameFrom` property is JSON of an object with `kind: 'file'` whose `address` is the file of one of the active firmware's set links, neither property over the 10,000 characters `graph describe-node` answers. `K.isFirmwareOwn` answers the three, and `K.isFirmwareSetLink` the third (ADR 0095 Decisions 1 and 3).
- [ ] **AC2: `graph list-misfits` with no concept.** Over a graph that holds firmware v1.0.0's 22 set-link nodes as the install leaves them, all 22 are under `firmware.elements` as `no-json` and counted in `firmware.notJudged.noJson`. None is in the top-level `elements`, and the top-level `notJudged` doesn't count them.
- [ ] **AC3: `graph describe-node`.** Of one of those nodes it answers `node.firmware: true` and `provenance.origin: 'firmware'`. Every other field is what it is today.
- [ ] **AC4: A look-alike is the person's.** A node with the same name, the same three tags, the assistant as author and the same concept, and no install record, is in the top-level list and answers `firmware: false`. So does one that has `installed` and no `cameFrom`, one whose `cameFrom` names a set file and has no `installed`, one whose record names a file that is no set file of the active firmware, one with the whole record whose author isn't the assistant, a node labelled `Set` with a set file's whole record (a set whose slug a release changed), and a node of the assistant's with a set file's whole record and none of the three tags.
- [ ] **AC5: A node at the stand-in address** with no record stays in the top-level list, as story 78's LW26 holds today. LW26's name and comments say why it still holds.
- [ ] **AC6: No new read.** The whole-graph walk makes the reads it makes today, with three more columns in WG1: the two record properties and whether the node is a relationship letter. `graph describe-node`'s DN0 is unchanged. A cursor from before the change is still taken.
- [ ] **AC7: When firmware's nodes can't be told apart.** With no assistant key, or a firmware folder that can't be installed, the set-link nodes are in the top-level list with firmware's other nodes, and `firmware.problem` says why, as today.
- [ ] **AC8: `isFirmwareNode(address)` doesn't change.** Its signature and its answer for every address are what they are today, and `firmwareNodeAddresses().addresses` holds the same addresses. `firmwareNodeAddresses()` answers one more field, `letterFiles`.
- [ ] **AC9: The words reach agents.** `graph list-misfits`'s description and `firmware`'s no longer say the nodes for firmware's set links are in `elements`. They say those nodes are firmware's when they carry its install record. `graph describe-node`'s `firmware` and `origin` descriptions say what marks a node. No task id and no person is named.
- [ ] **AC10: A named concept answers as today.** `graph list-misfits` with `concept` is byte for byte what it is today.
- [ ] **AC11: What doesn't change.** Nothing changes under `src/operations/rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. Nothing changes under `src/operations/brain-rules/`.
- [ ] **AC12: Measured.** ADR 0095's Measured holds the fresh-install figures of one pass with firmware v1.0.0 installed by `lifecycle seed-firmware`: both lists' counts, and the calls a pass takes at `limit` 50 and 200. They are measured in the suites' harness, since an install on Neo4j needs the tapestry image, which isn't built for this story. WG1 with and without its new columns is timed on a throwaway stock Neo4j 5.26 over a synthetic graph. No hosted instance is used.

- [ ] **AC13: ADR 0078 is amended.** Once ADR 0095 is accepted, ADR 0078 has an Amendment section that points to ADR 0095 and says Decision 3's mark now takes the nodes for firmware's set links, and its open question 6 is marked answered by ADR 0095. Its text above the amendment is unchanged.

## Out of scope

- The way on the brain rules give for a set-link node (ADR 0095, Consequences and open question 2).
- Whether `graph delete-node` and `graph update-node` refuse one (open question 3).
- An instance installed before seed-firmware wrote records. Its set-link nodes carry no record and stay unmarked until `lifecycle seed-firmware` runs there. An operator sees it in `graph describe-node`, which answers `provenance.installed: null` for such a node, and in the top-level list of `graph list-misfits`, which still names them (ADR 0095, Consequences).
- Marking any node by its record that isn't the node for a set link (open question 1).
- What an install by file import writes (open question 4).
- Giving the 22 nodes JSON, or changing `relationship`'s schema.
- Any change to the firmware, its target or `lifecycle seed-firmware`.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0095-firmware-set-links-are-firmwares.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/95-firmware-set-links-are-firmwares.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0078-list-misfits-over-the-whole-graph.md` (Decision 3, Measured, open question 6); ADR `engineering-team/decisions/graph-operations-first-slice/0066-describe-a-node-in-one-read.md`; ADR `engineering-team/decisions/graph-operations-first-slice/0037-seed-firmware.md`
