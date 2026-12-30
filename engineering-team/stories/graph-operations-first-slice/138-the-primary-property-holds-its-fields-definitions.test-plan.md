# Test Plan: Story 138 — the primary property holds its fields' full definitions

**Story:** `engineering-team/stories/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0138-a-parent-property-holds-its-properties-definitions.md` (with Amendment 1)
**Date:** 2026-12-29

## Coverage map

PD tests are in `test/operations/graph/parents-hold-definitions.test.js` (new). All run the real operations over the in-memory graph.

| Criterion | Test | Level |
|---|---|---|
| AC1, AC2 | PD1: after `add-property`, `enumerate` with and without a format, `update-property`, `unenumerate`, `remove-property` and `set-schema`, every parent, three levels deep, holds what the JSON Schema holds there | integration |
| AC2 | FV66 (`test/operations/firmware-v2.test.js`): an object field of a concept from a text file does too, and the file reads back the same | integration |
| AC3 | PD2: a new concept, and an element promoted to one | integration |
| AC4 | PD3: one deep change shows in every node above it, in one change entry; a write that fails at the primary property, and a refused one, change nothing | integration |
| AC5 | PD4: a definition changed, a keyword taken out, a property taken out, a format given and taken back leave nothing old above. PD5: a rename brings the copies along | integration |
| AC6 | PD7: the JSON Schema is the same to the letter, the same elements fit, and a wrong copy in a parent decides nothing | integration |
| AC7 | PD8: `describe-concept` names each parent that is behind and its fields; asking changes nothing | integration |
| AC8 | PD9: `align-properties` brings a concept in line, records it, signs nothing; again changes nothing | integration |
| AC9 | PD11: firmware's concept, another author's, an unknown one, a visitor and a stranger. PD8: another author's concept is reported | integration |
| AC10 | Met by the ADR's section "The relationship"; read in review | review |
| AC11 | PD12: BIBLE §9, with the operation's declaration, its catalog row and the skill | static |

## Edge cases

- [x] Any property write on a concept that was behind brings the rest along and says so; one on a concept in line doesn't (PD10; ADR Decision 7).
- [x] A rename: words written by hand are kept in the property and its copy alike; another author's property, one in the older shape and a tangled tree (PD5, PD6; Decision 4 and Amendment 1).
- [x] A list of types, such as `["string", "null"]`, stays a list in the copy (PD1).
- [x] Each changed node's stored JSON is refreshed (PD3, PD5, PD9).
- [x] The new change kind counts as an edit of the concept for the firmware lock (`KINDS` in `test/operations/lifecycle/firmware-edits.test.js`; FE17, FE18).
- [x] The reduction checklist's verdict on an object property, and the time taken on 1,000 properties: checked while building, as the ADR asks. The results are in the ADR under "Found while building", with one row of the checklist that changes.

## Added after the first three reviews (Amendment 2)

| Test | Holds |
|---|---|
| PD13 | another author's object property whose copy is behind stops no write (a change elsewhere, a new field elsewhere, a description under it, `align-properties`), stays as it is, and is reported with no promise |
| PD14 | a write that would change more in it, or adds, takes out or changes the type of a field right under it, is refused and changes nothing |
| PD15 | a rename leaves it as it is |
| PD16 | another order, and a leftover list, are reported, brought in line and recorded; `set-schema` leaves every list in the schema's order |
| PD17 | `align-properties` declares the four format refusals |
| PD18 | `align-properties` takes the header's lock before it writes anything else |
| PD19 | nor does such a property stop a write when what is under it catches up to what its list already says |
| PD20 | a field with no node isn't reported as `definitions-behind`; a rename keeps it in the list, and records no repair on a concept with no property nodes |
| PD21 | a rename follows the schema's order, and names a list only out of order; an order wrong further down counts; a foreign node whose tags would change refuses the write |
| PD22 | `describe-concept` names `set-schema`, not `align-properties`, where the schema can't be read, and says when another author's node may stand in the way |
| PD23 | a field with no node further down isn't reported either; a rename never adds one to a copy, and keeps one a copy has |

## Existing tests this changes

Found by running 367 existing suites, every operations suite among them, against the throwaway build. Three pin what this story changes. The owner agreed to all three on 2026-12-29 ("Approve all and build").

| Test | Today | After |
|---|---|---|
| CC2, `test/operations/graph/create-concept.test.js:244` | a new concept's primary property lists its fields by type | it holds their full definitions |
| DC1, `test/operations/graph/describe-concept.test.js:58` | the problem codes `describe-concept` may report | the same and `definitions-behind` |
| PC18, `test/operations/graph/protected-concepts.test.js:424` | 31 writes go through the protected-concepts path | 32, with `align-properties` |

`add-property.test.js:254`, which the ADR expected to change, stays as it is: its one field has only a type.

The catalog's counts and the skill's jobs table, checked by about 40 suites, must be updated with the new operation. That changes documents, not tests.

## Test infrastructure

- Node's runner; the new suite is found by `test/operations.test.js`. No stack, relay or network.
- Fixtures: `test/helpers/wordPropertyFixtures.js`, `test/helpers/seedFirmwareFixtures.js`.

## How to run

```
node test/operations/graph/parents-hold-definitions.test.js
npm test
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-29 at commit 84e11a4c4:

- `parents-hold-definitions`: 0 passed, 12 failed. PD1 to PD6 and PD10 find `{ "type": … }` where the full definition should be; PD7, PD9 and PD11 find no `align-properties`; PD8 finds no `definitions-behind`; PD12 finds no declaration.
- FV66: coat holds `{"colour":{"type":"string"}}`.
- `firmware-edits`: FE17 and FE18 fail, since nothing records `definitions-aligned` yet; the other 20 pass.

They can pass: a throwaway build of the ADR's design, not kept, passes all of them.

After the build, at commit 320b2e988 (2026-12-29): `parents-hold-definitions` passes 12 of 12, and the whole of `npm test` gave 15,744 passed, 1 failed, 683 skipped, over 874 of 874 suites (run `20261229T125807Z-20383-b94f`). The one failure is `brains-launcher-service`, "with a registry it can't write": it needs a user that file modes bind, and this container runs as root.
