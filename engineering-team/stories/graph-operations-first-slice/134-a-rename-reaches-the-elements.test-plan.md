# Test Plan: Story 134, a rename reaches the concept's elements

**Story:** `engineering-team/stories/graph-operations-first-slice/134-a-rename-reaches-the-elements.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0134-a-rename-reaches-the-elements.md`
**Date:** 2026-12-24
**Status:** Approved (the owner, 2026-12-24: "Build as drafted").

One new suite, **RE**: `test/operations/graph/rename-reaches-elements.test.js`, on the same graph and real refresh as #133's suite (`test/helpers/wordPropertyFixtures.js`). No Neo4j, relay, network or instance.

## Coverage map

| Criterion | Tests |
|---|---|
| **AC1** | **RE1** name and title follow, and match what a new element gets. **RE2** an element in a set. **RE3** two renames in a row. **RE4** the plural alone changes no element |
| **AC2** | **RE5** a hand-written name stays while its title follows. **RE6** another author's element. **RE7** elements made in another concept: shared, in a linked one, or in one that took the old name. **RE8** a concept header as an element. **RE9** a colon in the element's name. **RE10** names, slugs, addresses, keys, fields and memberships are the same |
| **AC3** | **RE11** the stored JSON equals the graph for each element changed. **RE12** one store write fails: the rename stands and that element is named |
| **AC4** | **RE13** a failure while elements are written leaves the concept and every element as they were |
| **AC5** | **RE14** a repeat retries only the element left behind, and records nothing |
| **AC6** | **RE15** a concept renamed before this story is mended by the same names. **RE16** and by another rename |
| **AC7** | **RE17** one `elements-renamed`, found by `graph history` from an element; the count; a letter counts |

## Edge cases

- [ ] **RE18** an admin and a protected concept: refused, and nothing changes.
- [ ] **RE19** an element whose JSON can't be read, or whose json tag has no tapestryKey, is left, and the rename lands.
- [ ] **RE20** 2,500 elements take three bulk writes.
- [ ] **RE21** a marked *word* name follows.
- [ ] **RE22** an element with Atoms: the rename lands, and its Atoms read as not matching.

## Existing tests that change

| Test | Change |
|---|---|
| `firmware-edits` FE17, FE18 | `elements-renamed` joins the list of change kinds they read |

Any further change to an existing test comes to the owner with its reason, not silently.

## Not covered by this suite

- A real Neo4j: locks and time. Renames of 100, 300 and 1,000 elements are timed on one at build time, and the review record holds the figures.

## How to run

One suite at a time, with `HOME` at an empty folder and `BRAINSTORM_CONF_PATH` at a dead address. Never the full `npm test` on the owner's Mac.
