# Test Plan: Story 99, the relationship-type-allowed rule's message names lifecycle seed-firmware

**Story:** `engineering-team/stories/graph-operations-first-slice/99-rule-message-names-seed-firmware.md`
**Date:** 2026-12-10

Stack-free. The rule's own suite, `test/operations/rules/relationship-type-allowed.test.js`, already runs the rule in a child process on a seeded graph with no relationship type concept (its `noConcept` case, read by R6). The sentence is held there, on that run.

## Cases

**R6** (extended) The `noConcept` case, `CITES` on a graph with no relationship type concept and the suite's assistant key set, answers one `undeclared-type` violation whose message is, character for character:

`CITES isn't declared: this instance's relationship type concept (39998:<TA>:relationship-type) isn't in the graph, so it declares no types. Install the firmware first with lifecycle seed-firmware.`

with `<TA>` the suite's assistant key (`HANDLE` in `test/helpers/graphOpsSuite.js`). The message doesn't contain `/api/firmware/install`. R6's existing checks (one violation, its code, the words "relationship type" and "concept") stay as they are.

**R11** (new) The other two messages are as they were, held whole on runs the suite already makes: the `undeclared` case (`MENTIONS` on a graph that has the concept) answers `MENTIONS isn't a relationship type this graph declares. Declare it first, as an element of the relationship type concept (<HANDLE>), then add relationships of it.`, and the `reserved:HAS_ELEMENT` case answers `HAS_ELEMENT is reserved: it is made by graph add-to-concept, remove-from-concept, move-element and create-element, with the checks it needs. graph add-relationship and remove-relationship take only a relationship type an owner or admin declares.` This holds AC3 for the messages the story doesn't change.

**R12** (new, from review 99's finding 2) With no assistant key in the child (`TA_PUBKEY` unset), `CITES` on a graph with no relationship type concept, and on one with it, answers one `undeclared-type` violation whose message is, character for character:

`CITES isn't declared: this instance's relationship type concept isn't in the graph, so it declares no types. Install the firmware first with lifecycle seed-firmware.`

and it doesn't contain `/api/firmware/install`. It holds the keyless form as it is today, so a change to it is a change to this case; the story leaves its wording to a follow-up.

## Criteria

| Criterion | Tests |
|---|---|
| AC1 | R6, R12 |
| AC2 | R6 and R12, by running the rule |
| AC3 | R11 for the other messages; R1 for the codes and statuses; the diff, read at review, for the `when` texts, the logic and the protected paths |

## Failing first

Committed before the code changes, R6 fails: the message still ends `Install the firmware first.` R11 passes from the start: it holds what the story keeps.

## Runs

The rule's suite alone, then `node test/operations.test.js` once in the background. `bash scripts/harness-lint.sh`. `~/.tapestry/lmdb` must not exist after any run.
