# An ADR's list of suites to re-aim can miss a suite that pins the words it changes, as ADR 0054's missed `graph-rules-builder`'s GB3

**Id:** 2026-12-06-adr-retest-list-misses-pins
**Type:** meta
**Opened:** 2026-12-06 (story graph-operations-first-slice #54, review round 1, process note)
**Status:** OPEN
**Done:** —

**What was seen.** ADR graph-operations-first-slice/0054's Implementation notes listed, "for the Tester", the suites that pinned the old behaviour. The list had two problems:
- **It named one suite that needed no change,** `test/operations/rules/repair.test.js`.
- **It missed one that did,** `test/graph-rules-builder.test.js`. GB3 pins each rulebook entry's Source word for word, and Decision 6 added an ADR to entry 12's Source.

The test plan followed the ADR, so GB3 failed only in Implementation. The Implementer then had to kick it back to the Tester (commit `9c2ee16e`). Nothing was lost, but a round was spent.

**Candidate fix:** one line in the Architect's checklist (`engineering-team/roles/architect.md` or `workflows/2-architecture.md`): "When the design changes a string the repo states somewhere else (a rulebook entry, a description, a declaration), grep `test/` for that string before listing the suites to re-aim." For a rulebook entry that means `test/graph-rules-builder.test.js` (GB3 and GB4) and the rule's own suite.

**Pointer:** review `engineering-team/reviews/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md` (process notes); the test plan's "Corrections after the Implementer's kick-back".
