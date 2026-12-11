# Story 105: mark-field checks its own inputs

**Status:** Draft
**Created:** 2026-12-10
**Type:** Feature

## Background

The firmware's rules are fifteen: R0 to R11, and three entries kept from the old rulebook (`src/operations/brain-rules/index.js`, the lists `FIRMWARE` and `KEPT`). None of them says which field of a concept may be marked.

`graph mark-field` still runs a rule of the old rulebook that the fifteen dropped, `field-mark-allowed`. It declares the rule as its guard (`mark-field.js:24`, `:66`) and runs it a second time after its lock on the concept's header (`:28-34`, `:74-75`). The rule gives the operation eight refusals: `not-installed`, `unknown-concept`, `unknown-field`, `no-property-node`, `not-plain`, `unusable-name`, `property-taken` and `property-in-use`.

The owner ruled on 2026-12-10 that mark-field keeps all eight as its own input checks, with the same codes. Two of them show why none can go. `unusable-name` keeps the property name `<key>_<field>` one that Cypher can write without quotes, which is what a mark is for. `property-taken` is the only check that keeps two concepts with one key off one property name.

ADR 0105 records where the checks live and when they run: in `_fields.js`, once, after the lock.

## User-facing description

As an agent or a person building a concept graph through the operations, I want `graph mark-field` to refuse what it refuses today, in the same words, as checks of its own inputs, so that I meet the rules the firmware states and no others, and a mark still can't name a missing field, a nested object or a property another concept writes.

## Acceptance criteria

- [x] **AC1: No operation runs the rule.** `graph mark-field` declares `guards: []`, and neither it nor `_fields.js` calls or requires `field-mark-allowed`. No operation of the catalog lists the rule as a guard. The rule's file stays as it is, loaded and unused by any operation (ADR 0105 Decision 1).
- [x] **AC2: The eight refusals are as they were.** For every input that is refused today by one of the eight, mark-field answers the same status, the same `code` and the same `error`, word for word, and changes nothing. The answer has no `rule` field. An input that fails more than one check is refused by the earliest in the rule's order (Decision 2).
- [x] **AC3: The eight are the operation's own.** They are declared in `_fields.js` and listed in mark-field's `refusals`, each with the status and the `when` the rule's file gives it. The operations list gives mark-field's codes in today's order: the built-in ones, then the eight, then `too-many-elements` (Decision 4).
- [x] **AC4: The checks run once, after the lock.** mark-field's first two statements set and clear the lock on the concept's header, and it reads nothing before them. The checks run next, once. A mark beside a property write that makes its field an object is refused `not-plain`, and beside one that removes its field `unknown-field`, as today. A mark beside a property write that adds its field waits for it and is made (Decisions 5 and 6, and Option B).
- [x] **AC5: What the checks read is read once.** In one mark, `checkMark` and `apply` read the concept once themselves, and its elements once. `marksOf` reads the header of each marked concept, once in the checks and once in the mapping after the MERGE (Deviations). `too-many-elements` is still refused after the eight: a concept with more than 10,000 elements whose field passes them is refused `too-many-elements`, and one at 10,000 is marked (Decisions 3 and 5).
- [x] **AC6: A mark that passes is as it was.** The answer, the mark's edge, the copies on the elements, the `skipped` list, the change entry and the `already-marked` answer of a repeat are what they are today. The change entry names no rule, as today.
- [x] **AC7: The words reach agents.** The operations list shows mark-field with no guard, and its `/docs` entry has no line that names a guard. The row for mark-field in `docs/GRAPH_OPERATIONS_CATALOG.md` lists what it refuses without "by the rule `field-mark-allowed`". mark-field's description is unchanged. The header comments of `mark-field.js` and `_fields.js` say the checks are the operation's own. No task id and no person is named (Decision 7).
- [x] **AC8: unmark-field and map-fields are untouched.** Neither file changes, and their suites pass untouched (Decision 8).
- [x] **AC9: What doesn't change.** Nothing changes under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `test/operations/rules/field-mark-allowed.test.js`, which tests the rule's file, passes untouched. `rules check`, `rules repair`, `rules list-rules` and `rules check-brain` answer as today. The reviewer holds the paths on the story's diff; no suite does, since a test of a branch's diff fails the later story that may change them.
- [x] **AC10: Earlier ADRs are amended.** Once ADR 0105 is accepted, ADR graph-operations-foundation/0005 and ADR 0018 each have an Amendment section that points to it and says what it replaces: the guard of 0005's Decisions 5 and 7, and the two runs of 0018's Amendment 4, item 2. Their text above the amendment is unchanged.

## Out of scope

- Deleting `src/operations/rules/field-mark-allowed.js`, its entry in `docs/GRAPH_RULES.md` and its firmware element. Until the rulebook is rewritten, `rules list-rules` goes on saying mark-field's guard enforces the rule (ADR 0105, Consequences).
- What `rules check` says of the rule in `notRun`, and the sentence of its description that counts the rules with no scan.
- The files other stories of this epic change: `rules check` and `rules repair`, the set operations and `_sets.js`, the concept operations and `_concepts.js`. mark-field goes on calling `S.lockNode` as it is.
- Any change to what a mark copies, to unmark-field or to map-fields.

## Deviations

- **MC8 counts the concept's reads up to the MERGE.** The test plan had MC8 count, in the whole transaction of a first mark, one read of the concept (S1) and one of its elements (S4). `marksOf` reads the header of each concept that has a mark, and it runs twice in a first mark: once in the checks, for `property-taken`, and once in the mapping (`mapConcept`) after the MERGE. So a concept that already has a mark is read again in the checks, and the new mark's concept is read again in the mapping. The mapping is shared with map-fields and unmark-field, and this story doesn't change it (Out of scope); the check's read of the marks is the rule's own. MC8 marks lamp, which has no mark, and holds one read of the concept before the MERGE, where today there are three, and one read of the elements in the whole transaction, where today there are three.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0105-mark-field-checks-its-own-inputs.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/105-mark-field-checks-its-own-inputs.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-foundation/0005-field-mapping.md` (Decisions 4, 5 and 7); ADR `engineering-team/decisions/graph-operations-foundation/0004-the-write-path.md` (guards, and a refusal's `rule`); ADR `engineering-team/decisions/graph-operations-first-slice/0018-property-operations.md` (Decision 11; Amendment 4, item 2); ADR `engineering-team/decisions/graph-operations-first-slice/0057-check-brain-runs-r0-and-r8.md` (the fifteen)
