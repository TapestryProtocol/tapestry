# Story 97: The rulebook's rules 7 and 10 say how each is checked over the whole graph

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix (two Check fields of the rulebook, and firmware's copies of them)

## Background

Story 78 made `graph list-misfits` judge every concept when none is named. It judges each node a concept's class thread reaches against each of those concepts that has a schema, with rules 7 and 10, and lists firmware's own nodes apart (ADR graph-operations-first-slice/0078). Its own help says it is the one operation that judges `element-fits-schema` over the whole graph, that `rules check` has no scan for either rule, and that `rules check-brain` runs firmware's copy of `enumerated-value-allowed` over the whole graph (`src/operations/catalog/graph/list-misfits.js:89` and `:94`).

The rulebook, `docs/GRAPH_RULES.md`, still says otherwise. Read at staging 81599aa3d:

1. Rule 7's Check field says `graph list-misfits` "judges one concept's elements now", and that `rules check` "will run it over the whole graph".
2. Rule 10's Check field says the same of list-misfits, and that `rules check` "will run it over every element of the whole graph, in a node form not built yet".
3. Both sentences name a task of the team's board.

The rulebook is where agents and the team read how a rule is checked, so it contradicts the code's help, and it promises a run that the work went another way on. Firmware's `graph rule` concept has an element for each entry, made from the rulebook by `node src/firmware/graph-rules.js` into `firmware/versions/v1.0.0/concepts/graph-rule/elements/` (story 41, ADR graph-operations-first-slice/0041), so the two elements carry the same words to every instance.

## User-facing description

As an agent or a teammate reading how a graph rule is checked, I want the rulebook to say which operation judges rules 7 and 10 over the whole graph, and which checks don't, so that I run the right one and don't wait for one that isn't coming.

## Acceptance criteria

- [x] **AC1: Rule 7.** Its Check field says what `graph list-misfits` does with a concept named and with none, citing ADR dlist-watchlist/0003 and ADR graph-operations-first-slice/0078, that firmware's own nodes come in a list of their own, and that neither `rules check` nor `rules check-brain` runs the rule. The field's other sentences don't change.
- [x] **AC2: Rule 10.** Its Check field says the same of `graph list-misfits`, that `rules check-brain` runs firmware's own copy of the rule over the whole graph, and that `rules check` doesn't run it. The field's other sentences don't change.
- [x] **AC3: No promise, no board id.** Neither Check field promises a check still to come or names a task of the team's board.
- [x] **AC4: Firmware's copies.** The two elements are made again with `node src/firmware/graph-rules.js`, never by hand, and `--check` answers 0.
- [x] **AC5: Agrees with the code.** `graph list-misfits`' description still says what the two fields say. Held by a test, so the two can't drift apart.
- [x] **AC7: Rule 10's Enforced by.** Its sentence on a value let through by two writes at once says `graph list-misfits` and `rules check-brain` find it, where it said `rules check` will. Added after the review (finding 1).
- [x] **AC6: Held by tests.** A new suite, `test/operations/graph/rules-7-10-check-fields.test.js`, holds AC1 to AC5 and AC7. LM23 in `test/operations/graph/list-misfits.test.js` keeps passing, and its message no longer says list-misfits judges one concept only.

## Decisions

**Only the Check fields, and one sentence of rule 10's Enforced by.** Neither rule's meaning, refusals, repair or enforcement changes, and no code does. The words follow what `graph list-misfits` already does and already says in its help.

**Firmware's copies change with the rulebook.** The two element files are generated, and a stack-free test fails while they differ from the rulebook (GB9), so they change in the same commit. On an instance that `lifecycle seed-firmware` installed, the next run compares each node's content with the target's, so it answers these two `graph rule` nodes `changed` and writes them, then `unchanged` (`src/operations/catalog/lifecycle/_seed.js`). A node the owner has edited answers `kept`, as for any change to firmware's files. Both are protected paths; the change to them was approved for this story.

**A Decisions section, no ADR.** Nothing is chosen between: the words record what is built.

## Out of scope

- Any change to what `rules check`, `rules check-brain` or `graph list-misfits` judge.
- The other ten entries of the rulebook, six of which still say `rules check` will run a rule it has no scan for, each with a board id, and rule 7's Refuses and Repair fields, which name board tasks too. They want their own story.

## Linked artifacts

- Test plan: `engineering-team/stories/graph-operations-first-slice/97-rules-7-and-10-say-how-they-are-checked.test-plan.md`
- Story 78 and ADR graph-operations-first-slice/0078: the read over the whole graph.
- Story dlist-watchlist #3 and ADR dlist-watchlist/0003: the read over one concept, which first added these sentences.
