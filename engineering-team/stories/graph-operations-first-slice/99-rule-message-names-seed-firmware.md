# Story 99: The relationship-type-allowed rule's message names lifecycle seed-firmware

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Story 94 made every graph operation's "install it first" refusal name `lifecycle seed-firmware`, which installs firmware whatever `TAPESTRY_LOCAL_TRUST` is set to. Its Follow-up names one sentence it left, because it sits in `src/operations/rules/`, a folder that changes only with the repo owner's word.

`src/operations/rules/relationship-type-allowed.js` refuses `undeclared-type` when a relationship's type isn't declared. When the graph has no relationship type concept at all, its message (line 165 on `staging`) is:

`<TYPE> isn't declared: this instance's relationship type concept (39998:<TA>:relationship-type) isn't in the graph, so it declares no types. Install the firmware first.`

It names no way to install. The rule guards `graph add-relationship` and `graph remove-relationship`, and `graph adopt`'s set-up check runs it and puts its message inside its own `not-set-up` refusal (`src/operations/catalog/graph/_adopt.js`), so a caller of any of the three can meet this sentence. `rules check` doesn't run the rule: it declares no scan.

The repo owner gave his word for this one change on 2026-12-10.

## User-facing description

As a person or an agent told that a relationship type isn't declared because the graph has no relationship type concept, I want the message to name the operation that installs firmware, so that I know what to run.

## Acceptance criteria

- [x] **AC1: The message names seed-firmware.** In `relationship-type-allowed.js`, the `undeclared-type` message for a graph with no relationship type concept ends `Install the firmware first with lifecycle seed-firmware.` in place of `Install the firmware first.` The rest of the sentence is as it was, character for character.
- [x] **AC2: A test holds the whole sentence.** The rule's own suite, `test/operations/rules/relationship-type-allowed.test.js`, runs the rule on a graph with no relationship type concept and checks that the message is the AC1 sentence, character for character, with the concept's address built from the suite's assistant key, and that it doesn't contain `/api/firmware/install`. It does the same with no assistant key, for the form with no address.
- [x] **AC3: Nothing else changes.** The other `undeclared-type` message, the `reserved-type` message, both refusals' codes, statuses and `when` texts, and the rule's logic are as they were. No other file under `src/operations/rules/` changes. Nothing under `src/firmware/` or `firmware/` changes, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Decisions

**The same words as story 94's `_fields.js` sentence, without "then try again".** That sentence reads `Install the firmware first with lifecycle seed-firmware, then try again.` `graph adopt` puts this message inside a refusal of its own, which goes on to say what else to set up, so the message stops after the operation's name.

**The keyless form keeps the shared ending.** When the instance has no assistant key, the message leaves out the concept's address and ends with the same words. Seed-firmware refuses `no-assistant` on such an instance, so for that form the new advice leads to a second refusal, as the old words did. The owner's word covers this one change, so this story names it and leaves the keyless form's wording to a follow-up. The graph operations' keyless refusals are a task of their own.

**A Decisions section, no ADR.** No code, status, route or earlier decision changes.

## Out of scope

- What the keyless form of the message says is missing.
- `docs/GRAPH_RULES.md`, which describes the rule and quotes none of its messages.

## Follow-up

- **The rule's keyless message.** With no assistant key, the message could say the instance has no assistant key and what makes one, as the graph operations' keyless refusals are to say. It needs the owner's word to touch the rules folder again.

## Linked artifacts

- Story 94: `engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.md` (its Follow-up, "A rule's own advice")
- Test plan: `engineering-team/stories/graph-operations-first-slice/99-rule-message-names-seed-firmware.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/99-rule-message-names-seed-firmware.md`
