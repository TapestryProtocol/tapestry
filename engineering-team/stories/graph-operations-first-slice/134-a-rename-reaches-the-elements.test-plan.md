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

- [x] **RE18** an admin and a protected concept: refused, and nothing changes.
- [x] **RE19** an element whose JSON can't be read, or whose json tag has no tapestryKey, is left, and the rename lands.
- [x] **RE20** 2,001 elements take three bulk writes. The approved plan said 2,500; just over 2,000 proves the same in less time, and the test has a longer limit for a busy machine (`limitMs` in `test/helpers/wordPropertyFixtures.js`).
- [x] **RE21** a marked *word* name follows, and a marked title.
- [x] **RE22** an element with Atoms: the rename lands, and its Atoms read as not matching.

## Added from the review

- [x] **RE23** [AC2] an element made in a concept that holds this one's old name and slug stays.
- [x] **RE24** [AC2] a node of firmware's own stays while firmware safety is on, and follows with it off.
- [x] **RE25** [AC2] a field of the word block named like one of JavaScript's own stays.
- [x] **RE26** [AC5] a title written by hand on the header: the same names again change nothing.
- [x] **RE27** [AC5, AC6] the name the concept holds, given beside a new plural, mends and retries its elements too.
- [x] **RE28** [AC1] an element taken out of the concept and put back, while in another as well, follows.
- [x] **RE29** [AC2] an address that says nothing: the slug and the word types tell where an element was made.
- [x] **RE30** [AC1] a header with no key: its elements follow a second rename too.
- [x] **RE31** [AC2] the installed-firmware record stays when firmware's concept *graph* is renamed with firmware safety off.
- [x] **RE32** [AC1] an address given by hand that ends in a date: its element follows.
- [x] **RE33** [AC2] a header with no key: an element whose address alone says it was made in another concept stays.

## Existing tests that change

| Test | Change |
|---|---|
| `firmware-edits` FE17, FE18 | `elements-renamed` joins the list of change kinds they read |
| `loops-sweep` SW24 | `update-concept` joins the list of operations that walk a class thread, with a rename over the loops (SW49, new). Found by the review: SW24 fails for any new walk until it is listed. Not in the approved plan; reported to the owner with the build |

Any further change to an existing test comes to the owner with its reason, not silently.

## Not covered by this suite

- A real Neo4j: locks and time. Renames of 100, 300 and 1,000 elements are timed on one at build time, and the review record holds the figures.

## How to run

One suite at a time, with `HOME` at an empty folder and `BRAINSTORM_CONF_PATH` at a dead address. Never the full `npm test` on the owner's Mac.
