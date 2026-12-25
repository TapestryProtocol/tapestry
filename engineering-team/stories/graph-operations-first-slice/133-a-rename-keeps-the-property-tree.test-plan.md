# Test Plan: Story 133, a rename keeps the property tree and the stored JSON right

**Story:** `engineering-team/stories/graph-operations-first-slice/133-a-rename-keeps-the-property-tree.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0133-a-rename-keeps-the-property-tree.md`
**Date:** 2026-12-24
**Status:** Approved (the owner, 2026-12-24: "Build the rename fix"). Amendment 1, below: approved by the owner, 2026-12-24, "Approve and open the PR".

One new suite, **RN**: `test/operations/graph/rename-keeps-property-tree.test.js`. It starts from the graph a firmware 1.0.0 install makes, with a real Tapestry LMDB in a temporary folder and the real refresh (`test/helpers/wordPropertyFixtures.js`). No Neo4j, relay, network or instance.

## Coverage map

| Criterion | Tests |
|---|---|
| **AC1** | **RN1** name and plural changed: the tree is in line, and no property node or primary property holds the old name. **RN2** the plural alone. **RN3** a second rename |
| **AC2** | **RN4** a hand-written description that holds the old name stays, on the node and in the JSON Schema, while the others follow |
| **AC3** | **RN5** the stored JSON equals the graph for every node of the concept. **RN6** a rebuild from the stored entries keeps the new name. **RN7** a description alone, and a slug alone |
| **AC4** | **RN8** another author's property node stays, and the rename lands. **RN9** a tangled tree stays, and the rename lands. **RN10** one store write fails: the rename stands and that node is named once. **RN11** the list of refusals is the same |
| **AC5** | **RN12** one `property-changed` for each node changed, with before and after, and `graph history` finds it by the node |
| **AC6** | **RN13** a concept left as a rename left it before this story: the same names again bring every entry up to date and record nothing; with `set-schema`, the tree too |
| **AC7** | **RN14** slug, key, labels, addresses and tapestryKeys are the same. **RN15** a concept with no property nodes gains none |

## Edge cases

- [x] **RN16** a property node in the older shape, with no piece.
- [x] **RN17** a nested property that shares a key and a text with a top-level one: its place counts, not its key.
- [x] **RN18** a built-in concept, with firmware safety off.
- [x] **RN19** each answer fits its declaration.

## Existing tests that change

| Test | Today | After |
|---|---|---|
| `new-concept-property-tree` NP22 | After a rename the tree is behind: "the known limit" | The tree is in line |

Any further change to an existing test comes to the owner with its reason, not silently.

## Not covered by this suite

- A real Neo4j, and the time a rename takes there.

## How to run

One suite at a time, with `HOME` at an empty folder and `BRAINSTORM_CONF_PATH` at a dead address. Never the full `npm test` on the owner's Mac.

## Amendment 1: what the review added (2026-12-24)

Three tests, in the same suite. No other existing test changed.

- **RN20** (AC4): a property node whose `json` or description tag has no tapestryKey stays as it is, and the rename lands.
- **RN21** (AC2): a description tag stays with a node's JSON that says something else, and no change is recorded for it.
- **RN22**: an admin's rename that would change an element of a protected concept is refused `protected-concept` and changes nothing; the owner's lands (ADR 0133 Amendment 1, item 2).
- **RN16** also checks that the change entry says the description before and after.
