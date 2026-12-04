# Story 54: `rules check` runs rules 2, 3, 4 and 5

**Status:** Approved
**Created:** 2026-12-04
**Type:** Feature
**Loom:** part of A10.31, https://loom.brainstorm.world/t/A10.31

## Background

`rules check` runs the rules that have a scan: 6, 11 and 12 (story 53). Rules 2 to 5 are guards with no scan, so a check names them in `notRun` with `no-scan`, and a graph that breaks one of them passes the check.

- Rule 2, `relationship-type-allowed`, refuses a link write whose type the graph doesn't declare, or whose type is reserved. Links made before the guard, or by a route that skips it, can hold any type.
- Rule 3, `field-mark-allowed`, refuses a bad mark. A mark that was good can go bad later: its field changes type or leaves the schema, its property node leaves the concept's section, or another concept's mark comes to yield the same property name.
- Rule 4, `concept-slug-unique`, refuses a create or an update that would give two of the instance's own concepts one slug or one key.
- Rule 5, `class-thread-acyclic`, refuses a link that would put a set below itself. The old routes could make such a loop.

A finding's answer has no field for a number or a list that a rule finds, such as how many links use a type. Rule 1, `tapestry-key-unique`, has no rule file: the database's uniqueness rule enforces it.

Avi approved the design on 2026-12-04, with rule 1 left to the story that changes the rulebook's wording. ADR 0054 records the decisions.

## User-facing description

As an agent or the owner, I want a check to find a link of an undeclared type, a mark that went bad, two concepts that share a slug or a key, and a loop in a class thread, so that a graph that passes the check holds these four rules too.

## Acceptance criteria

- [ ] **AC1: Rule 2.** `relationship-type-allowed` has a scan that lists the relationship types in use, one item for each, by name. An undeclared type gives one finding, `undeclared-type`, about the type: its `details` hold how many links use it and two of them at most, each `{ from, to }` by tapestryKey. A declared type gives none. A reserved type is counted in `notJudged`, why `reserved-type`, and named in no finding. Over a concept, the types on the links of the concept's nodes; over a node, the types on its links. The finding over a concept or a node is the same as over the graph. A type's name with `:`, `+`, a space or a backtick reads back from the finding's id.
- [ ] **AC2: Rule 3.** `field-mark-allowed` has a scan that lists each node the first set holds, its marks. A node that no longer hangs on a concept's section gives `mark-without-field`. Otherwise a mark gives what its guard would refuse: `unknown-field`, `not-plain`, `unusable-name` or `property-taken`. A node on two concepts' sections gives a finding for each, told apart by `key`, the property name, and `concepts`. A page of marks makes no read for each mark.
- [ ] **AC3: Rule 4.** `concept-slug-unique` has a scan that lists the instance's own concepts, and is marked `whole`. Two own concepts with one slug each give `slug-in-use`; two with one key each give `key-in-use`. Each finding names the other holders in `concepts`, by key. Another author's concept counts for nothing.
- [ ] **AC4: Rule 5.** `class-thread-acyclic` has a scan that lists each class-thread link between two sets or supersets that have an address, and is marked `whole`. Each link on a loop gives one finding, `cycle`, about the link, with `details: { from, type, to }`, and a link off every loop gives none. A link with an end that has no address is neither listed nor counted. Over a concept, the links under its superset; over a node, the links into it and out of it.
- [ ] **AC5: A ceiling for whole rules.** A whole rule's scan lists at most 20,000 items. Past that it lists one, which is counted in `notJudged`, why `too-many-to-compare`, and the rule gives no finding.
- [ ] **AC6: `details`.** A finding as the check answers it gains `details`, an object or null. The schema and the description say so.
- [ ] **AC7: No repair.** Every finding of rules 2 to 5 carries `fix: null` and a `choice`, `{ why, wayOn }`. `rules repair` leaves each, with why and the way on, and writes nothing.
- [ ] **AC8: One definition.** Each rule's check and its guard are the same `violations`. A check's item is told from a guard's by its shape. Each guard refuses what it refused, and its own suite passes unchanged.
- [ ] **AC9: The install's lists.** `lifecycle seed-firmware` runs rules 3, 4 and 5 beside 6, 11 and 12. Rule 2 is on its left-out list, with why. A fresh install finds nothing.
- [ ] **AC10: It reaches agents.** A check of the graph runs seven rules, and `notRun` names 1, 7, 8, 9 and 10. The schema, the description and the catalog's row say all of this. An agent checks a graph that breaks each of rules 2 to 5 once through the external CLI, and reads each finding.

## Out of scope

- Rule 1, `tapestry-key-unique`. A rule file for it changes the rulebook's entry 1 and its firmware item. It waits for the story that changes the rulebook's wording (ADR 0054 Decision 1).
- Any change to `docs/GRAPH_RULES.md` or to the firmware. The rulebook's entries 2 to 5 still say the check will run them later.
- A repair for any finding of rules 2 to 5.
- What `complete` means. It stays false once rule 2 counts a reserved type in `notJudged` (ADR 0054 Decision 11).
- Proving the new reads on Neo4j 5.26, and their timings on a large graph.

## Open questions

For David, at review:

1. **`complete` and reserved types.** Every graph uses reserved types, so a check that runs rule 2 counts them in `notJudged`, and `complete` can't be true. It is false anyway while rule 7 has no scan.
2. **Rule 1 waits** for the rulebook's wording story (ADR 0054 Decision 1).

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0054-check-runs-rules-2-to-5.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/54-check-runs-rules-2-to-5.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/54-check-runs-rules-2-to-5.md`
