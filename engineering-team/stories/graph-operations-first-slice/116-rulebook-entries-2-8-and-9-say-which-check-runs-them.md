# Story 116: The rulebook's entries 2, 8 and 9 say which check runs each rule

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix (rulebook text, firmware's copies of it, two code comments)

## Background

Story 97 brought the Check fields of rules 7 and 10 up to date. Its review found other text in `docs/GRAPH_RULES.md` that still promises a `rules check` run that isn't coming, each sentence naming a task of the team's board. Read at staging a57c7954c:

1. The preface says `rules check` "will call" each rule's code over the graph. It calls the code of the three rules it has a scan for (set-has-a-parent, property-has-one-parent and word-types-hold-concept-keys, as its help says since story 88); `rules check-brain` runs the firmware's rules from `src/operations/brain-rules/`.
2. Entry 2, `relationship-type-allowed`: its Check says `rules check` will run it over the graph. `rules check` has no scan for it. `rules check-brain`'s R2 judges the relationship types in use over the whole graph.
3. Entry 8, `node-has-a-concept`: its Check says the same. `rules check-brain`'s R1 judges the same thing over the whole graph. Its Says cites a memo by a board id.
4. Entry 9, `tapestry-link-names-a-node`: its Check says `rules check` will run it, and its Enforced by says nothing checks it yet. `rules check-brain` has run it over the graph, a concept or a node since story 63.
5. Rule 7's Refuses or reports, Repair and Enforced by fields name board tasks beside operations that are built.

Firmware's `graph rule` elements are made from the rulebook by `node src/firmware/graph-rules.js` (story 41), so every instance reads these words. Two comments in `src/operations/rules/` say the same of `rules check`.

Entries 3, 4, 5 and 6 (field-mark-allowed, concept-slug-unique, class-thread-acyclic, set-has-a-parent) make the same promise. Their write guards are being dropped by another task, and their entries change with that, so this story leaves them.

## User-facing description

As an agent or a teammate reading how a graph rule is checked, I want each entry to name the check that runs it over the graph, or to say none does, so that I run the right one and don't wait for one that isn't coming.

## Acceptance criteria

- [x] **AC1: The preface.** It says the write path calls a rule's code before a write, `rules check` calls it over the graph for each rule it has a scan for, and `rules check-brain` runs the firmware's rules, whose code is under `src/operations/brain-rules/`. It names no board task.
- [x] **AC2: Entry 2.** Its Check says `rules check` has no scan for it, and that `rules check-brain`'s R2 judges the relationship types in use over the whole graph, not each relationship, and doesn't judge reserved types or where a relationship came from.
- [x] **AC3: Entry 8.** Its Check says `rules check` has no scan for it, and that `rules check-brain`'s R1 judges nearly the same over the whole graph: its two codes, what it leaves out or only counts in `notJudged` (person nodes and placeholders among them, which R1 names none of), and that it sets aside word alone. Its Says cites no board id.
- [x] **AC4: Entry 9.** Its Check and Enforced by say `rules check-brain` runs it over the graph, a concept or a node (story 63, ADR graph-operations-first-slice/0063), with no guard, and that `rules check` doesn't. Its Status stays proposed: it has no code under `src/operations/rules/`, which is what the rulebook's builder reads.
- [x] **AC5: Rule 7.** Its Refuses or reports, Repair and Enforced by fields name the operations without board ids.
- [x] **AC6: No promise, no board id.** In the preface and entries 2, 7, 8 and 9, nothing says a check "will" run a rule, and nothing names a task of the team's board.
- [x] **AC7: Firmware's copies.** The elements are made again with `node src/firmware/graph-rules.js`, never by hand, and `--check` answers 0.
- [x] **AC8: The comments.** The headers of `src/operations/rules/element-fits-schema.js` and `node-has-a-concept.js`, and of the suites of rules 2 and 7, no longer say `rules check` will call the rule, and name no board task.
- [x] **AC9: Held by tests.** A new suite, `test/operations/graph/rulebook-entries-2-8-9.test.js`, holds AC1 to AC8 (RB1 to RB8). The full `npm test` passes but the three tests that need GNU sed.

## Decisions

**What each entry says is read from the checks' own help and code.** `rules check-brain`'s description (`src/operations/catalog/rules/check-brain.js`) for R1 and R2, the reader `src/operations/brain-rules/tapestry-link-names-a-node.js` for entry 9, and `rules check`'s rule list for the preface.

**Entry 9's Status stays proposed.** The builder (`src/firmware/graph-rules.js`) checks an entry against the code under `src/operations/rules/<name>.js`; entry 9 has none there. The review found the preface's own definition of enforced ("the database, a guard or a check enforces it") would make it enforced, as entries 11 and 12 are, and entry 1 is enforced with no rule file. So the builder allows either, and the preface leans to enforced. Whether a rule a brain check runs counts as enforced is the rulebook owner's call, left open here.

**Protected paths, approved.** The rulebook, `firmware/` and `src/operations/rules/` change on the owner's word, given by accepting this work's proposal. On an instance `lifecycle seed-firmware` installed, its next run answers the changed graph-rule nodes `changed` and writes them.

**No ADR.** The words record what is built.

## Out of scope

- Entries 3, 4, 5 and 6, which change with the task that drops their guards.
- Entry 9's Status.
- `src/operations/rules/index.js` and the suites of rules other than 2 and 7, whose headers still name a board task or promise a `rules check` run.
- Any change to what a check judges.

## Linked artifacts

- Test plan: `engineering-team/stories/graph-operations-first-slice/116-rulebook-entries-2-8-and-9-say-which-check-runs-them.test-plan.md`
- Story 97 and its review, which found these sentences.
