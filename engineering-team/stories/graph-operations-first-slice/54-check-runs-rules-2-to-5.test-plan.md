# Test Plan: Story 54, `rules check` runs rules 2, 3, 4 and 5

**Story:** `engineering-team/stories/graph-operations-first-slice/54-check-runs-rules-2-to-5.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0054-check-runs-rules-2-to-5.md`
**Date:** 2026-12-04

Stack-free. The new suite, `check-rules-2-to-5.test.js`, runs the whole catalog in a child process over a fake graph, as `check.test.js` does, and calls the rules directly in a child over the same graph, as `set-has-a-parent-check.test.js` does. Its graph, `test/helpers/rulesCheckGraph.js`, is `fieldGraph.js`'s with the relationship type concept and one break of each of rules 2 to 5 added. The install runs over the fake graph that `seed-firmware.test.js` uses.

| Criterion | Tests |
|---|---|
| AC1 | `check-rules-2-to-5.test.js`: **QR1** an undeclared type in use gives one finding, with its count and two examples at most; a declared type gives none; a type named with `:`, `+`, a space or a backtick reads back from its id. **QR2** each reserved type in use is counted in `notJudged` and named in no finding, and the guard still refuses `reserved-type`; a concept's and a node's check give the graph's finding. **QR13** its findings over the graph, taken a page of one at a time, equal one call's. **QR15** with ``BACK`TICK`` beside `BACK_TICK`, which sort one way by name and the other by subject text, the graph's, a node's and a concept's types come in subject-text order, a page of one at a time lists each once, and the walk finds both |
| AC2 | **QR3** a mark whose node left its concept's section, one whose field changed type, and one whose field left the schema are each found; a good mark gives nothing. **QR4** one node on two concepts' sections gives two findings with two ids, `property-taken` each |
| AC3 | **QR5** two own concepts with one slug give a finding each, and two with one key; another author's concept with the same slug gives none. **QR14** 20,000 own concepts are judged in one pass, by slug and by key |
| AC4 | **QR6** a set under itself, a loop of two, a loop of three across concepts, and a link held twice: each link on a loop is found once, and a link off every loop never. **QR7** a link with an end that has no address is neither listed nor counted |
| AC4, AC5 | **QR8** rules 4 and 5: one scan with no page for each call, and their findings taken a page of one at a time equal one call's. **QR9** a whole scan that reads 20,001 items lists one, counted once in `notJudged` as `too-many-to-compare`, with no finding |
| AC2, AC4 | **QR10** rule 5 over 1,000 links makes no more reads than over 100 of the same depth; rule 3 over many marks of one concept makes no more reads than over one |
| AC6, AC10 | **QR12** a check of the graph runs seven rules, and `notRun` names 1, 7, 8, 9 and 10; the schema, the description and the catalog's row say `details` and the four rules |
| AC7 | **QR11** `rules repair` with an id of each rule leaves the finding, with why and the way on, and writes nothing |
| AC8 | Each guard's own suite, unchanged: `relationship-type-allowed.test.js`, `field-mark-allowed.test.js`, `concept-slug-unique.test.js`, `class-thread-acyclic.test.js`, and the suites of the operations they guard |
| AC9 | `lifecycle/seed-firmware-rules.test.js`: **SR1** rules 3, 4 and 5 are on the install's list, and rule 2 on its left-out list with why. **SR2** a fresh install runs the list, finds nothing, and names rule 2 in `leftOut` |
| AC10 | `rules-agent-through-cli.test.js` **XR3**: an admin agent checks a graph that breaks each of rules 2 to 5 once, through the external CLI, and reads each finding, its subject, `details` and way on |

Changed with the behaviour: **CK5** (`check.test.js`) and **RP13** (`repair.test.js`) name another rule with no scan. **CR1** (`check-not-run.test.js`), **WC6** (`word-types-check-and-repair.test.js`) and **LR2** (`list-rules.test.js`) count seven rules checked. **LR3** checks a fourth graph, this story's, so that each rule the check runs is broken once. **SC1** (`set-has-a-parent-check.test.js`) reads the findings in the rulebook's order, with rule 5's findings on story 53's loop of three sets ahead of rule 6's. **SF40** (`seed-firmware.test.js`, the install's `judged` is at most the firmware's nodes) passes unchanged, as `judgeNodes` counts nodes (ADR 0054 Decision 10). **BR5** (the ids of rules 11 and 12 stay) and **BR12** (a rule finds a node by its key through `TapestryNode`) pass over the new files unchanged.

Not covered here: a live instance. ADR 0054's "To prove on Neo4j 5.26" lists the reads to run against a throwaway Neo4j 5.26 by hand.
