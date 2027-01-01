# Story 141: a light concept, filled out by its first property

**Status:** Draft: built on a local branch, and none of its gates approved yet
**Created:** 2026-12-31
**Type:** Feature
**Asked for by:** the maintainer of the operations, after a request from the people building brains with them (2026-12-31)
**Builds on:** `graph-operations-first-slice` #16 and #132 (create-concept), #18 (the property writes), #138 (align-properties), #140 (a batch makes concepts), `concept-health-audit` #1

## Background

A concept is made with eleven nodes: its eight core nodes and three property nodes. Many concepts never get a field of their own, and some never get an element. Of the eleven, the firmware's rules ask for three: the header, one superset and one intension, its JSON schema node. A concept a firmware v2 file brings has those three alone.

## User-facing description

As someone building a graph, I want to make a concept with only the nodes it needs now, and have the app make the rest when I give it a field, so that a concept I may never fill costs less.

## Acceptance criteria

- [ ] **AC1: Made light.** Given `graph create-concept` with `light` true, then the header, the superset and the JSON schema node are made, each as a full concept has it, and the answer says `light`. Without it, a concept is made as before.
- [ ] **AC2: Read as whole.** Given a light concept, then `describe-concept`, `list-core-nodes`, `check-concept`, `check-json-schemas`, the audit routes and the older concept pages report no fault for the five nodes it lacks, and those that list core nodes say it is light.
- [ ] **AC3: Used as any concept.** Given a light concept, then an element, a link, a rename, a delete and a repeat of the create work, and leave it light.
- [ ] **AC4: Filled out in the write that needs it.** Given `add-property`, `set-schema` or `align-properties` on a light concept, then the other nodes and the change land together or not at all, the graph is the one a full concept would have, the answer says `filledOut`, and the change entry names what was made.
- [ ] **AC5: Broken is still broken.** Given a concept with some of the five and not the rest, then every read reports it as before, and no write fills it out.
- [ ] **AC6: In a batch.** Given a batch's `create-concept` step with `light` true, then it makes a light concept, and the step's answer says so.

## Out of scope

- Making light the default.
- Making a concept already in a graph light.
- The wording of any assistant kit kept outside this repo.

## Linked artifacts
- ADR: engineering-team/decisions/graph-operations-first-slice/0141-a-light-concept.md
- Test plan: engineering-team/stories/graph-operations-first-slice/141-a-light-concept.test-plan.md
