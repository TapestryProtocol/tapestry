# Test Plan: Story 17 — `graph delete-concept` and `graph delete-set`

**Story:** `engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md`
**Date:** 2026-12-02

Every suite is stack-free:
- It runs the real catalog in a child process (`test/helpers/operationsHarness.js`).
- Every statement runs on the Cypher engine (`graphFake: { engine: 'cypher' }`).
- Every service endpoint is dead.
- The harness's spy watches everything that signs or reads a key.

The suites can't reach Neo4j's own locking, two calls at once, a firmware reinstall, a backup and restore, nginx, or a hosted instance's data. The live check covers these on a scratch stack, hosted data aside.

## Coverage map

DC is `test/operations/graph/delete-concept.test.js`, DS is `delete-set.test.js`, and XDC is `delete-concept-agent-through-cli.test.js`. All are integration tests over the fake graph.

| Criterion | Tests |
|---|---|
| AC1: a concept goes whole | **DC1**: lamp goes, and every other node, tag and relationship is as it was. **DC2**: the answer's nodes with their roles, its relationships and its counts. **DC8**: the same check over sixteen other concepts, all at once. **DC9**: its places, memberships and field mark go with no switch. **DC11, DC12**: its own pointers, and the limits on its own fields. **DC13**: missing and doubled parts; a property under its own primary property and its own JSON schema. **DC17**: shared tags. |
| AC2: safe to repeat, one at a time | **DC6**: already-gone, with a dry run too. **DC7**: unknown-concept for seven kinds of key, a deleted element's and a deleted concept's superset's among them. **DC45**: the locks, in order. **DC46**: a delete that waited for another is already-gone. **DC47**: an element or a set that joined first stops it. **DC48**: a relationship added or removed after the read rolls it all back. **L1, L2** (live). |
| AC3: never another's, firmware's, or one the server needs | **DC22**: the three whose-node codes, for the header and for a part. **DC23**: firmware-concept and name-keyed. **DC24**: shared-part, four ways. **DC25**: no-superset. **DC26**: withLinks and a dry run change none of these. |
| AC4: what always stops it | **DC27–DC36**: elements, sets, a concept under it, enumerates, shared-definition, listed (in the tag and in the store), field-value and letters. Each has its count, its first five and its way on, and is refused again with withLinks. **DC38**: with several, the first. **DC44**: not-checked. **DC18**: an address that only starts with one of its own. **DC40**: the refusals changed nothing. |
| AC5: plain links go when asked | **DC10, DC37**: refused, then gone with withLinks. **DC52**: the rows of Decision 5's table the rest don't reach. |
| AC6: a preview | **DC41**: would-delete equals what the call then took, for fifteen concepts. **DC42**: blocked lists every reason at once. **DC43**: no lock, no write, no entry. **DC26**: AC3's refusals still stop it. |
| AC7: the entry holds it all | **DC3**: one concept-deleted, then one node-deleted for each node. **DC4, DC8**: the graph rebuilt from the entries alone is the graph before. **DC5**: history. **DC14**: JSON held in the store. **DC53**: a link the entry couldn't name deletes nothing. |
| AC8: letters and caches | **DC14**: caches. **DC15**: letters, the assistant's and the owner's. **DC16**: own relationship elements, and never another author's. **DC19**: nothing signed. |
| AC9: a set | **DS1–DS29**: as above, where it applies. **DS4**: a set in a set, under two parents, in another concept, the owner's own, under no parent. **DS8–DS10**: AC3's codes, not-a-set, firmware-node. **DS12–DS18**: each stop. **DS21**: the preview. **DS22–DS24**: the locks and races. **DS28**: every reason at once. |
| AC10: a bound | **DC49, DS25**: refused by its own relationships, by its tags', and in a dry run. |
| AC11: it reaches agents | **DC19, DC39, DS19, DS26**: callers, inputs, the command. **DC20, DS27**: the list and `/docs`. **DC21, DS27**: the catalog, and no refusal that still says "to come". **DC51**: no module signs. **XDC1, XDC2**: an admin agent previews, is blocked, clears the way and deletes both kinds. |

## Edge cases

- [x] Two supersets, with an element under the second (DC52).
- [x] A tag that two of the concept's own nodes share goes once, and one another concept shares stays (DC17).
- [x] A limit from the concept to its own field, and a `b` to itself, are no reason to stop (DC11, DC12).
- [x] Another author's node that a plain link reaches is no claim, while an admin's letter is one (DC52).
- [x] A set under no parent can still be deleted (DS4).
- [x] An import can label a superset or a properties set `Set`, and both stay not-a-set (DS9).
- [x] Two calls at once: live only. The fake runs each transaction over its own copy, so two in one process would not wait for each other.

## Test infrastructure

- **Seed:** `test/helpers/deleteConceptGraph.js` (new). The real operations make its 44 concepts, with their properties, elements, sets and links. All of them run on the Cypher engine: create-concept, add-property, mark-field, enumerate, create-element, create-set, link-set, add-relationship, add-to-concept, declare-shared, wire-to-shared and delete-node. By hand it adds only what none of them makes, which its header lists. Building it takes about 15 seconds a process.
- **The fake:** `test/helpers/cypherGraphFake.js` learns three things, each for a test that names it. `failures.meanwhile` can also join two nodes, cut a relationship or delete a node. A lock statement's log entry carries the keys it locks. An empty `match` lets `query` alone pick the statement.
- **No statement is pinned.** The suites read the graph each call leaves.
- **Firmware:** the repo's active firmware, for its set files, schemas and type names.

## How to run

```
node test/operations/graph/delete-concept.test.js
```

```
node test/operations/graph/delete-set.test.js
```

```
node test/operations/graph/delete-concept-agent-through-cli.test.js
```

`delete-node.test.js` runs beside them unchanged, since its record moves to the shared module (Decision 4), and so do the suites that use `cypherGraphFake.js`: the sharing, import and export suites.

## The live check (on `scripts/scratch-stack.sh`)

Check `docker ps` and the shared notes before taking the scratch stack, note it there, and take it down afterwards. Never use the agent-memory instance.

- **L1:** two delete-concept calls at once on one concept, and two delete-set calls on one set: one `deleted`, one `already-gone`, one entry.
- **L2:** delete-concept beside each of create-element, create-set, link-set, add-relationship, enumerate, add-to-concept and move-element, aimed at the concept being deleted. Run each pair many times, starting each first in turn. Every run ends one of two ways: the other write commits and the delete is refused or fails, or the delete commits and the other write is refused or reports no change. After each run, check that no element, set or link is left without its concept.
- **L3:** the same with delete-set beside create-element into the set, create-set and link-set under it, and move-element into it.
- **L4:** L2 once more on a concept whose superset has more than 50 relationships, since Neo4j stores a dense node another way.
- **L5:** record what Neo4j 5.26 did when a write met a deleted node: the error's code, or none. An amendment to the ADR says so (Context 5).
- **L6:** a firmware reinstall leaves the deleted concept and set gone, and their entries there.
- **L7:** a backup taken after the delete, restored on a fresh stack: both still gone, the entries whole, and a repeat `already-gone`.
- **L8:** a lettered concept deleted: the relay's event count is unchanged, and importing one letter makes that node again with a new tapestryKey.
- **L9:** an admin agent through nginx and the external CLI.

## Verification

The new tests fail without the code. Confirmed on 2026-12-02 over a copy of `250a70118`, the story's commit, with this phase's tests and helpers and every endpoint dead:

```
operations: graph delete-concept: 1 passed, 53 failed, 0 skipped
  PASS  DC0 (the seed)
  FAIL  DC1–DC53: src/operations/catalog/graph/delete-concept.js does not exist yet
        (DC51: src/operations/catalog/graph/_removal.js does not exist yet)

operations: graph delete-set: 1 passed, 29 failed, 0 skipped
  PASS  DS0 (the seed)
  FAIL  DS1–DS29: src/operations/catalog/graph/delete-set.js does not exist yet

operations: an admin agent deletes a concept and a set through the external CLI: 0 passed, 2 failed, 0 skipped
  FAIL  XDC1, XDC2: src/operations/catalog/graph/delete-concept.js does not exist yet
```

The tests were written from the ADR. The code landed on the branch (`84b38b407`) meanwhile, and the Tester didn't read it. Over that commit every test passed but DC21 and DS27, which asked BIBLE to name the two operations. BIBLE lists none of the graph group, so those two assertions were taken out with AC11's words (the story's Deviations). With `lockNode` emptied in a scratch copy, the lock tests fail: DC45, DC46, DC47, DS22 and DS23.
