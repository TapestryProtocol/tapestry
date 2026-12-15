# Test Plan: Story 3 — A new concept requires only an element's name and slug

**Story:** `engineering-team/stories/tapestry-explorer-change/3-concept-requires-name-and-slug.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0003-concept-requires-name-and-slug.md`
**Date:** 2026-12-14

## Coverage map

The new handles are in `test/operations/graph/concept-requires-name-and-slug.test.js` (CN), stack-free over `test/helpers/conceptGraph.js`'s seed on the fake graph. Two existing checks change to read the new list: HM6 in `test/operations/help-matches-answers.test.js` and AP1 in `test/operations/graph/add-property.test.js`.

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 | CN1 a new concept's schema requires name and slug alone; description stays a text property; name and slug unique | concept-requires-name-and-slug | integration |
| AC1 | HM6 create-concept's help gives the schema conceptNodes makes | help-matches-answers | unit |
| AC1 | AP1 a top-level property: the section's required list is the defaults and opened | add-property | integration |
| AC2 | CN2 its primary property records the same required list | concept-requires-name-and-slug | integration |
| AC3 | CN3 an element from its name alone fits; with a description it keeps it; a description that isn't text is refused | concept-requires-name-and-slug | integration |
| AC4 | CN4 beagle, made before, still requires a description | concept-requires-name-and-slug | integration |
| AC4 | CN6 firmware's concepts keep today's list: conceptNodes without `requires`, as the firmware target calls it | concept-requires-name-and-slug | unit |
| AC1, AC4 | CC2 what create-concept makes is the older route's, but for the two required lists (ADR Decision 5) | create-concept | integration |
| AC5 | CN5 create-concept's description and the CLI skill's line | concept-requires-name-and-slug | unit (docs) |
| AC5 | HM6 the paragraph says create-element makes an element from its name alone | help-matches-answers | unit |

AC → handles: AC1 → CN1, HM6, AP1 · AC2 → CN2 · AC3 → CN3 · AC4 → CN4, CN6, CC2 · AC5 → CN5, HM6, HM17.

## Edge cases

- [x] A description of the wrong type is still checked (CN3): the property stays in the schema.
- [x] Regression guard: CN4 passes before the code and must still pass after it. beagle's schema comes from the older route (`POST /api/normalize/create-concept`), which this story leaves alone.
- Not covered: a concept whose schema `update-property` or `set-schema` has since changed. Neither reads `conceptNodes`.
- Fixtures whose misfit was a missing description now misfit on its type (`description: 7`): `test/helpers/propertyGraph.js`'s oolong (add-property AP6, update-property, remove-property) and add-to-concept-tolerate TT14's Grace. Each keeps the misfit its test is about.
- Found at implementation: changing the older route as well broke about 45 tests in 27 suites built on the seed's beagle, and the firmware target builds firmware's concepts with `conceptNodes`. Hence `requires` (ADR Decision 5) and CN6.

## Test infrastructure

- Node's built-in runner through `test/helpers/graphOpsSuite.js`; read a run's result per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- No live stack. Fixture: `C.seedConcepts()` (firmware's concepts and beagle, made by the older route).

## How to run

```
node test/operations/graph/concept-requires-name-and-slug.test.js
node test/operations/help-matches-answers.test.js
node test/operations/graph/add-property.test.js
```

## Verification

Before the code (2026-12-14, on `A12.4-concept-requires-name-and-slug` at the story and ADR commit): CN1, CN2, CN3 and CN5 fail on today's list (`name`, `slug`, `description`) and words; CN4 passes, as it guards what must not change. HM6 fails on the list (23 of 24 pass); AP1 fails on the list (21 of 22 pass).
