# Test Plan: Story 119, graph delete-node and graph update-node refuse a set-link node firmware installed

**Story:** `engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0119-writes-refuse-firmware-set-links.md`
**Date:** 2026-12-10

Stack-free. One new suite found by `test/operations.test.js`: `test/operations/graph/writes-refuse-set-links.test.js`, which also runs alone with `node`. It runs the real catalog in `test/helpers/seedFirmwareFixtures.js`'s harness over the cypher engine, as story 95's FL17 does. No existing suite changes. The suites of both writes (`delete-node.test.js`, `update-node.test.js`, `update-node-beside.test.js`, `update-node-shared.test.js` and the two agent-through-CLI suites) are run untouched for AC6.

## The graphs

**INSTALLED.** A first `lifecycle seed-firmware` run over a copy of `firmware/active` on an empty graph. It leaves 22 set-link nodes (the live nodes with a `relationshipType` tag), a firmware element (a node whose `cameFrom` names `concepts/<dir>/elements/<file>.json`), and `relationship`'s header.

**REFUSE**, over INSTALLED: `graph update-node` of the first set-link node with a new name, a description, fields, the name it has, a description with `tolerate`, and a description with `concept` a firmware concept it isn't an element of (added after the review, finding 3); `graph delete-node` of the firmware element and of each of the 22; `graph update-node` renaming the firmware element; then `lifecycle seed-firmware` again. The updates go first, so that before the build a delete that takes the node leaves them a node to answer for.

**ADDED**, over INSTALLED: `graph add-to-concept` of the second set-link node to `relationship` with `tolerate`, which writes its json tag, then `graph update-node` with a description and with a name, both with `tolerate`, then `graph delete-node`.

**ALIKE**, INSTALLED with six look-alikes of the first set-link node, each an element of what it is an element of: `alike` (its name, tags and author, no record), `theirs` (the whole record, another author), `otherFile` (a record naming a path no set file has), `oldSet` (labelled `Set`, the whole record and tags), `recordOnly` (the whole record, none of the three letter tags), `twoTags` (the whole record, no `nodeTo` tag), and, added after the review (finding 4), `noInstalled` (`cameFrom` alone) and `ownerRec` (the whole record under the owner's key). Over it, `graph update-node` renaming each, then `graph delete-node` of each.

**STATEMENTS**, over ALIKE (added after the review, finding 1): `graph update-node` with a description and `graph delete-node` of `alike`, then of the first set-link node, each in a transaction read from the state's log.

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| AC1 | **WR1** over REFUSE: the firmware element's delete is refused 409 `firmware-node` and names its label and file; each of the 22 deletes is refused 409 `firmware-node`, input `node`, and its words are the firmware element's with its label and its `cameFrom.address` put in place of the element's. Fails today: each answers 200 `deleted`. |
| AC2 | **WR2** over REFUSE: the rename is refused 409 `firmware-node`, input `node`, in the firmware element's rename words with label and file swapped; the description, fields, same-name, `tolerate` and other-concept calls are each refused 409 `firmware-node` in one set of words: the rename's up to ", so ", then "the whole node is firmware's: its name, its tags and any JSON on it.", then the rename's from " Nothing changed.", with no "kept beside". Fails today: each answers 409 `unreadable-json` (the other-concept call `not-its-concept`). |
| AC3 | **WR3** over REFUSE: each of the 22 has the labels, properties, tags and relationships it had in INSTALLED; the run recorded no change entry; the second seed-firmware run counts every node `unchanged` and none in any other outcome. Fails today: the deletes took the nodes, and the run counts them `added`. |
| AC4 | **WR4** over ADDED: add-to-concept answers `kept: 'json-tag'` (setup); update-node with a description, update-node with a name, and delete-node are each refused 409 `firmware-node`; the description's refusal says the whole node is firmware's and doesn't call its JSON the file's (finding 2); the node is still there with its name, and its JSON holds no description. Fails today: the description call answers `updated` and the delete `deleted`. |
| AC5 | **WR5** (**guard**) over ALIKE: no call on a look-alike is refused `firmware-node`, and the deletes of `alike`, `noInstalled` and `ownerRec` answer `deleted` and leave no node at their keys. Passes today. It stops a build that marks by the tags alone, by the record without its author or file, or that forgets the `Set` label. |
| AC7 | **WR6** in a child over ALIKE's graph, each node read first with `N.U0` through `graphFake.js`, then `K.firmwareSetLinkOf(read, key, node)` with its reads counted: each of the 22 answers its `cameFrom.address` after one read, U1 (it has `HAS_TAG` and `tapestryOwnSections`); `alike`, `theirs`, `otherFile`, `oldSet`, `noInstalled`, `ownerRec` and the firmware element answer null with no read; `recordOnly` and `twoTags` answer null after one read. Fails today: the function doesn't exist. |
| AC7 | **WR8** (added after the review, finding 1) over STATEMENTS: the update of `alike` reads U0 once and no U1 (the statement returning `n.tapestryOwnSections AS own`), the delete of `alike` reads no U1, and each refused call on the set-link node reads U1 once and is rolled back. It stops a build that reads the node twice or reads every node's tags. |
| AC8 | **WR7** both declarations' `firmware-node` `when`, their descriptions, and the catalog's `delete-node` and `update-node` rows each hold a sentence that matches "installed for its sets' links" or "installed for one of its sets' links", and that sentence holds no task id. Fails today: none says so. |
| AC6 | The six existing suites of the two writes pass untouched. |
| AC9 | By the reviewer: `git diff --name-only origin/staging...HEAD` names no protected path, and `git diff` shows no change to `firmwareElementOf`, `isFirmwareNode`, `isFirmwareSetLink`, `keptIn` or any caller of them outside the two writes. No test diffs the branch against staging. |

## Mutation targets for the review

1. `firmwareSetLinkOf` without the `Set` test: WR6 (`oldSet` answers the file). Without the letter-tag test: WR6 (`recordOnly`, `twoTags`), WR5 (`recordOnly` refused `firmware-node`). Without `installed` passed: WR6 (`noInstalled`).
2. `firmwareSetLinkOf` that reads the tags before the record test: WR6 (`alike`, `theirs`, `otherFile` read once).
3. delete-node without the set-link file: WR1, WR3, WR4. With the element's file test dropped: the delete-node suite's DN26.
4. update-node's check only on a rename: WR2 (the other four calls), WR4.
5. update-node's check after step 6: WR2 (`uConcept` refused `not-its-concept`). After the JSON read: WR2 (`unreadable-json`).
7. Either write reading the node twice, or reading U1 for every node: WR8.
6. `theirs` with the set-link words on a rename: WR2 (the rename's words differ from the element's).
