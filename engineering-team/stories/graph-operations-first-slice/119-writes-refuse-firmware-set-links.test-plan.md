# Test Plan: Story 119, graph delete-node and graph update-node refuse a set-link node firmware installed

**Story:** `engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0119-writes-refuse-firmware-set-links.md`
**Date:** 2026-12-10; revised 2026-12-11 after story 110 (ADR 0119, Amendment)

Stack-free. One suite found by `test/operations.test.js`: `test/operations/graph/writes-refuse-set-links.test.js`, which also runs alone with `node`. It runs the real catalog in `test/helpers/seedFirmwareFixtures.js`'s harness over the cypher engine, as story 95's FL17 does. No existing suite changes. The suites of both writes (`delete-node.test.js`, `update-node.test.js`, `update-node-beside.test.js`, `update-node-shared.test.js` and the two agent-through-CLI suites) are run untouched for AC6.

## The graphs

**INSTALLED.** A first `lifecycle seed-firmware` run over a copy of `firmware/active` on an empty graph. It leaves the installed-firmware list, 22 set-link nodes (the live nodes with a `relationshipType` tag), each named by the list, a firmware element (a node whose `cameFrom` names `concepts/<dir>/elements/<file>.json`), and `relationship`'s header.

**REFUSE**, over INSTALLED: `graph update-node` of the first set-link node with a new name, a description, fields, the name it has, a description with `tolerate`, and a description with `concept` a firmware concept it isn't an element of; `graph delete-node` of the firmware element and of each of the 22; `graph update-node` renaming the firmware element; then `lifecycle seed-firmware` again. The updates go first, so that a delete that took the node would leave them a node to answer for.

**ADDED**, over INSTALLED: `graph add-to-concept` of the second set-link node to `relationship` with `tolerate`, which keeps a section beside it, then `graph update-node` with a description and with a name, both with `tolerate`, then `graph delete-node`, then `lifecycle seed-firmware` again.

**ALIKE**, INSTALLED with eight look-alikes of the first set-link node, each an element of what it is an element of and none named by the list: `alike` (its name, tags and author, no record), `theirs` (the whole record, another author), `otherFile` (a record naming a path no set file has), `oldSet` (labelled `Set`, the whole record and tags), `recordOnly` (the whole record, none of the three letter tags), `twoTags` (the whole record, no `nodeTo` tag), `noInstalled` (`cameFrom` alone) and `ownerRec` (the whole record under the owner's key). Over it, `graph update-node` renaming each, then `graph delete-node` of each.

**EDITED**, INSTALLED with its list changed: it names `relationship-superset IS_A_SUPERSET_OF` a firmware set, that set `HAS_ELEMENT` the firmware element, and `relationship-superset HAS_ELEMENT` an address it doesn't name; and it no longer names the `HAS_ELEMENT` into the first set-link node. **LOOP**, INSTALLED with its list naming two of relationship-type's sets each `IS_A_SUPERSET_OF` the other. **UNLISTED**, INSTALLED with every header taken out of the list's nodes, so the reader's state is `unlisted`.

**STATEMENTS**, over ALIKE: `graph update-node` with a description and `graph delete-node` of `alike`, then a rename, a description and a delete of the first set-link node, each in a transaction read from the state's log.

## Tests

Each row says what the test holds and why it fails on staging after story 110 and before this story's code. A test marked **guard** passes there and names the change it stops.

| Criterion | Tests |
|---|---|
| AC1 | **WR1** (**guard**) over REFUSE: the firmware element's delete is refused 409 `firmware-node` and names its label and the list; each of the 22 deletes is refused 409 `firmware-node`, input `node`, in the firmware element's words with its label put in place of the element's. Passes on staging since story 110; it stops a build that lets delete-node past a set-link node. |
| AC2 | **WR2** over REFUSE: the rename is refused 409 `firmware-node`, input `node`, in the firmware element's rename words with the label swapped; the description, fields, same-name, `tolerate` and other-concept calls are each refused 409 `firmware-node` in one set of words: the rename's up to ", so ", then "the whole node is firmware's: its name, its tags and any JSON on it.", then the rename's from " Nothing changed.", with no "kept beside". Fails on staging: the description answers 409 `no-section`. |
| AC3 | **WR3** (**guard**) over REFUSE: each of the 22 has the labels, properties, tags and relationships it had in INSTALLED; the run recorded no change entry; the second seed-firmware run counts every node `unchanged` and none in any other outcome. |
| AC4 | **WR4** over ADDED: add-to-concept answers `kept: 'beside'` (setup); update-node with a description, update-node with a name, and delete-node are each refused 409 `firmware-node`; the description's refusal says the whole node is firmware's; the node is there with its name, has no json tag, and its section kept beside holds no description; the seed-firmware run counts every node `unchanged`. Fails on staging: the description answers `updated`. |
| AC5 | **WR5** (**guard**) over ALIKE: no call on a look-alike is refused `firmware-node`, and the deletes of `alike`, `noInstalled` and `ownerRec` answer `deleted` and leave no node at their keys. It stops a build that marks by the node's tags or record. |
| AC7 | **WR6** in children whose reader has loaded the graph, `K.firmwareSetLinkOf(address)` for each case, answered without a promise: over ALIKE each of the 22 answers the list's address, of every node the list names it answers for those 22 alone, and the firmware element, `relationship`'s header and superset, the list, an address no node has, a non-string and each look-alike answer null; over EDITED the firmware element answers the list (the climb), the address the list doesn't name null, the first set-link node null and the second the list; over LOOP an element of the first of the two sets answers null, the child timing out at 60 seconds if the climb never ends; over INSTALLED with nothing loaded, with no assistant key, and over UNLISTED, the first two set-link nodes answer null. Fails on staging: the function doesn't exist. |
| AC7 | **WR8** over STATEMENTS: the update of `alike` reads U0 once (setup); the rename, the description and the delete of the set-link node read none of its tags (no statement matching the node by `$key` with `(n)-[:HAS_TAG]->`) and are rolled back; the description reads U0 once and makes exactly the rename's statements. Fails on staging: the description reads the node's tags for its JSON. |
| AC8 | **WR7** both declarations' `firmware-node` `when`, their descriptions, and the catalog's `delete-node` and `update-node` rows each hold a sentence that matches "installed for its sets' links" or "installed for one of its sets' links", and that sentence holds no task id and no "install record". Fails on staging: delete-node's `when` doesn't say it. |
| AC6 | The six existing suites of the two writes pass untouched. |
| AC9 | By the reviewer: `git diff --name-only origin/staging...HEAD` names no protected path, and `git diff` shows no change to `firmwareElementOf`, `isFirmwareNode`, `isFirmwareSetLink`, `keptIn` or any caller of them outside the two writes. No test diffs the branch against staging. |

## Mutation targets for the review

1. `firmwareSetLinkOf` without the `isFirmwareNode` test: WR6 (EDITED's address the list doesn't name). Without the state test: no answer changes, since the reader's `madeInto` answers `[]` in every state but `listed`; the test stays so the function says what it needs (review 119 round 2, finding 1). Without the climb up `IS_A_SUPERSET_OF`: WR6 (EDITED's firmware element). Without the `seen` test: WR6 (LOOP, the child times out). Any header in place of `relationship`'s, or another concept's header: WR6 (the firmware element, and the count of 22).
2. `firmwareSetLinkOf` returning a promise, or reading the graph: WR6 (`sync`), WR8.
3. update-node without the check: WR2, WR4. The check only on a rename, or skipped with `tolerate`: WR2, WR4.
4. update-node's check after the concept is resolved: WR2 (`uConcept` refused `not-its-concept`). After the JSON read: WR2 (`no-section`), WR8.
5. `theirs` with the whole words on a rename, or without them: WR2.
6. delete-node's `firmware-node` taken out: WR1, WR3, WR4. The words for agents dropped from either `when`, description or catalog row: WR7.
