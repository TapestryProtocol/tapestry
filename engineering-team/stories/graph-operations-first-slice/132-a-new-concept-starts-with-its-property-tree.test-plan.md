# Test Plan: Story 132, a new concept starts with its property tree

**Story:** `132-a-new-concept-starts-with-its-property-tree.md`
**ADR:** `0132-create-concept-makes-the-property-tree.md`
**Date:** 2026-12-23
**Status:** Approved (the owner, 2026-12-23: "Approve and build"). Amendment 1, below: approved by the owner, 2026-12-24, "Approve and open the PR".

One new suite, **NP**: `test/operations/graph/new-concept-property-tree.test.js`. It starts from the graph a firmware 1.0.0 install makes, with a real Tapestry LMDB in a temporary folder and the real refresh (`test/helpers/wordPropertyFixtures.js`). No Neo4j, relay, network or instance.

## Coverage map

| Criterion | Tests |
|---|---|
| **AC1.** The tree is there at once | **NP1**: a made concept has three property nodes under its primary property, each with its type, required flag, description, one link up, one from *property*'s superset, and no event. **NP2**: its Properties Set holds those three and the primary property, and nothing else |
| **AC2.** The check passes with no other step | **NP3**: `check-concept` straight after passes "JSON Schema and property tree", with its four rows, and the core nodes and orphan checks. **NP4**: `describe-concept` answers `treeInLine: true` and no `tree-behind-schema`. **NP5**: the Tapestry LMDB holds, for all eleven nodes, the JSON the graph has, and no reference in the Properties Set's or the property nodes' entries has an empty slug |
| **AC3.** All or nothing | **NP6**: a failure while the second property node is written keeps none of the eleven nodes and no entry. **NP7**: one store write that fails leaves the concept, `cacheOutOfDate: true`, and that node named once. **NP8**: the derive step can't be loaded, so all are named and the concept stands |
| **AC4.** The JSON Schema says what it says today | **NP9**: its text is the same as before the change. `set-schema` with it answers `unchanged`, with nothing caught up and no change entry |
| **AC5.** Traced, and deleted whole | **NP10**: one entry, with `concept-created` (eight nodes) and three `property-added`; `graph history` finds it by a property node. **NP11**: `delete-concept` leaves none of the eleven nodes |
| **AC6.** Everything else as before | **NP12**: a repeat, on a new concept and on one with no tree, answers `already-exists`, changes nothing and refreshes nothing. **NP13**: the declared refusals are the same list. **NP14**: the firmware target is byte for byte the same |
| ADR Decision 1 | **NP15**: field for field, a node made here equals the one `add-property` makes |
| ADR Decision 6 | **NP16**: the answer fits its declaration, on `created` and on `already-exists` |

## Edge cases

- [x] **NP17**: `c++` beside `c`, `web 3`, an accented name and `__proto__` each get a tree in line.
- [x] **NP18**: a property address already held takes the next nonce.
- [x] **NP19**: an instance whose *property* concept has no JSON Schema can still make a concept.
- [x] **NP20**: an element made from its name alone still fits, and one with a description keeps it.
- [x] **NP21**: the Explorer's `formFields`, given a new concept's `describe-concept` answer, gives one optional Description text area. This pins the change a person will see.
- [x] **NP22**: after a rename, `check-concept` still passes and `describe-concept` says the tree is behind. This pins the known limit until it has its own story.

- [x] **NP23** (review): a first store write that fails, and a later one that doesn't, leaves no entry incomplete.
- [x] **NP24** (review): `add-property`, `update-property` and `remove-property` on a new concept catch nothing up and leave its tree in line.

## Existing tests that change

| Test | Today | After |
|---|---|---|
| `create-concept` CC2 | The primary property's and property tree graph's JSON are the older route's text exactly | Those two are the older route's plus the three fields. The other six stay exact |
| `create-concept` CC46 | The Properties Set holds the primary property and nothing else | It holds the primary property and the three |
| `create-concept` CC47 | The description says the set holds the primary property | It names the property nodes too |
| `concept-requires-name-and-slug` CN2 | Read only: the primary property's required list and views | Expected to pass unchanged |

These were found by reading. The first full run may show others that count nodes. Any further change to an existing test comes to the owner with its reason, not silently.

`property-refresh-after-write`, `set-schema`, `add-property` and `word-property-operations` must pass **unchanged**: they hold that moving two pieces out of `commit` changes nothing.

## Not covered by these suites

- **A real Neo4j, and the time it takes.** One run on a scratch stack at review: make a concept, open its Health Audit tab, and time the call before and after. Not done: it needs a machine with Neo4j.

## How to run

One suite at a time, with `HOME` at an empty folder and `BRAINSTORM_CONF_PATH` at a dead address. Never the full `npm test` on the owner's Mac.

## Amendment 1: further changes to existing tests (2026-12-24)

The first run showed more places that count a new concept's nodes, or that rely on a new concept having no property node.

| Where | Change | Why |
|---|---|---|
| `test/helpers/propertyGraph.js` | `prepare` takes the property nodes out of the eight concepts it makes with `create-concept` | Its suites (`add-property` AP2, AP11 and AP16, and `set-schema` SS1, failed) say what the first property write does for a concept with no tree. Graphs still hold such concepts, so the suites keep testing them, their own text unchanged. The fixture's graph is the same as before, compared node by node and link by link |
| `delete-concept` DC18, DC45; `delete-concept-agent-through-cli` XDC1 | 8 nodes becomes 11, and 6 other parts becomes 9 | A deleted concept takes its three property nodes with it |
| `word-link` WL1 | The answer's keys gain `properties`, `cacheOutOfDate` and `cacheNotRebuilt`; the entry gains three `property-added` | It pins the whole list of keys and the whole entry |
| `mcp-server-http` OP5 | Its concept's property nodes are taken out after it is made, as above. What it asserts is unchanged | It needs a concept with no tree, so that `add-property` answers `already-exists` and still records a change |

- **NP14** checks that the firmware target has none of these property nodes and no primary property written as a property write leaves it, not that it is byte for byte the same. `conceptNodes` and `src/firmware/` are untouched.
- **NP17**: `__proto__` is held to `treeInLine` alone (ADR 0132 Amendment 1, item 6).
