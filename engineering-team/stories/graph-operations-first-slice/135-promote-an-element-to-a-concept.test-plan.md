# Test Plan: Story 135, promote an element to a concept

**Story:** `engineering-team/stories/graph-operations-first-slice/135-promote-an-element-to-a-concept.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0135-promote-an-element-in-place.md`
**Date:** 2026-12-27
**Status:** Approved (the owner, 2026-12-27: "Approve and build")

One new suite, **PR**: `test/operations/graph/promote-to-concept.test.js`. The real operations make its scene, on the graph a firmware 1.0.0 install makes, with a real Tapestry LMDB in a temporary folder and the real refresh. *Holland Lop* is an element of *rabbit breed*, in its set *lap breeds*, and also of *pet*. A rabbit's `breed` names it, and two other nodes hold its address. No Neo4j, relay, network or instance.

## Coverage map

All are integration tests over the harness, in the one suite.

| Criterion | Tests |
|---|---|
| **AC1.** A whole concept | **PR1**: the seven other core nodes and the three property nodes equal, field for field, those `create-concept` makes for the same name. **PR2**: the node has a header's labels, kind, address, tags, JSON and links. **PR3**: `check-concept` passes, the overall Graphical View's read has it, and `create-element` makes an element of it. **PR4**: the default plural and description. **PR5**: nothing is signed or sent. **PR21**: who may call it |
| **AC2.** The same node | **PR6**: same node, key, name in its own case, author, date and marked field. **PR7**: every relationship is kept, with its properties; same concepts, sets and fields, and it still fits. **PR8**: `tapestry:<key>` still names it and is still allowed, in an old value and a new one. **PR9**: text that held its old address holds the new one |
| **AC3.** Try first, look back after | **PR10**: the dry run. **PR11**: a failure at a property node, and one at the change entry, keep nothing. **PR12**: the change entry. **PR13**: a second call |
| **AC4.** Refusals | **PR14**: 23 cases, each called for real and as a dry run, over one graph that must end as it began. **PR15**: firmware's node with the safety switch on. **PR16**: `key-in-use` names the holder |
| **AC5.** Up to date | **PR19**: the stored JSON of the node, each node made, each node readdressed and each set it is in matches the graph. **PR20**: a store write that fails is named |

## Edge cases

- [x] **PR17**: a node that already didn't fit a concept is promoted, and the answer says so (Decision 6).
- [x] **PR18**: each of the four texts that can't follow the address is refused `named-by-address`, naming its node (Decision 5).
- [x] **PR21**: an admin is refused when the node, or a node whose text would follow, is in a concept the owner protects (Decision 9).
- [x] **PR22**: the order of the locks, and changes another call commits while this one waits (Decision 7).
- [x] **PR23**: a rename afterwards moves the node's name (Decision 4).
- [x] **PR24**: `create-concept` answers `already-exists` for a promoted concept.
- [x] **PR25**: the declaration, the answers against it, the command, the catalog and the CLI skill.
- [x] **PR0**: the scene is what the tests take it for. It passes today.

## Names the tests set

The ADR leaves these open. The tests need one name each:

- `readdressed`: a list of `{ tapestryKey, name, letterOutOfDate }`.
- `concepts`: each with `concept` and `fits`, as `create-element` answers them.
- `named-by-address` carries `nodes`, each with `tapestryKey`.
- `element-promoted` has `was` and `now`, each `{ labels, properties, tags }`, with each tag's `type` and `value`. `address-followed` has `node`, `was` and `now`.
- A dry run answers `cacheOutOfDate: false`, since nothing changed.

## Existing tests that change

| Test | Change |
|---|---|
| `catalog-counts` CC7 | Its list of guarded operations gains `promote-to-concept`. It fails until the catalog has the row |
| `test/helpers/wordPropertyFixtures.js` | `run` takes `spy`, which the harness already has. No suite's behaviour changes |

`create-concept`, `new-concept-property-tree`, `create-concept-holder`, `update-concept` and `rename-keeps-property-tree` must pass **unchanged**: they hold that moving create-concept's builder changes nothing.

## Not covered by these suites

- **A real Neo4j.** The ADR asks the Tester to check the shapes and time Decision 5's scan on a graph the size of david.tapestry.ninja's. This machine has no Neo4j and can't start Docker, so neither is done. **They are owed at review**, on a scratch stack.
- **The Explorer in a browser.** PR3 checks the read the Graphical View draws from, not the drawing.

## How to run

One suite at a time, with `HOME` at an empty folder and `BRAINSTORM_CONF_PATH` at a dead address:

```
node test/operations/graph/promote-to-concept.test.js
```

**Before the story is built** (2026-12-27): PR0 passes and the other 26 tests fail, each saying the operation doesn't exist. Run without that first check, each stops at the missing route or file. `catalog-counts` fails CC7 alone.

## Amendment 1: mistakes in the tests, found while building (2026-12-27)

**Status:** Approved (the owner, 2026-12-27: "Approve both amendments and start the review"). No test expects less of the operation than it did.

- **PR7** asked `graph list-elements` for a concept and a set in one call, which it refuses (`concept-or-set`). It now asks for the set alone.
- **PR14**, "a name a concept can't have": the scene changed the node's `name` and left its `tapestryValue`, which is where a node's name is read first, so the node's name was still a good one. It now changes both.
- **PR22** listed three locks. There is a fourth, last: create-concept's own code locks the Properties Set it has just made, a node no other call can see. The test now expects those four, in that order.
- **PR26** is new: an address that only starts with the old one, such as the same address with a nonce, is another node's and is left alone.
- **Two existing suites count what the catalog holds**, and the full gate showed they needed the new operation: `protected-concepts` PC18 expects 31 writes, not 30; `firmware-edits` classes the two new change kinds, `element-promoted` and `address-followed`, as changes to the node they name.

## Amendment 2: tests for the review's findings (2026-12-27)

**Status:** Approved (the owner, 2026-12-27: "Approve both amendments and start the second review"). No test expects less than it did.

- **PR27** is new: another call saves an edit to a node that names the old address while the promotion runs, and a second node starts naming it at the same moment. The edit is kept, both nodes follow the address, and the history entry holds the text that was replaced.
- **PR28** is new: an address right after a line break, a tab or another escape is seen in another node's JSON, in the node's own, and in JSON kept in the LMDB.
- **PR29** is new: the node's own `tapestryOwnSections` follows its address, or the call is refused.
- **PR22** now expects the nodes that name the address to be locked too, in key order, after the headers.

## Amendment 3: tests for the second round's findings (2026-12-27)

**Status:** Proposed; for the owner's approval at the Implementation gate. No test expects less than it did.

- **PR30** is new: an element that fits *word*, but for the `graphContext` it waits for, and would not fit after, is refused `invalid-fields`, and a dry run the same.
- **PR28** gains an address with a letter or `_` right before it, as in Japanese text, and one with a digit before it, which is another address.
- **PR29** gains `tapestryOwnSections` that don't parse, refused with that reason.
