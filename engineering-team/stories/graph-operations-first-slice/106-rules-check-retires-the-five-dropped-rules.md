# Story 106: rules check and rules repair retire the five dropped rules

**Status:** Done
**Created:** 2026-12-11
**Type:** Feature

## Background

The firmware's rules are fifteen: R0 to R11, and rules 9, 10 and 12 of the old rulebook. `rules check-brain` judges a graph by them. Five rules of the old rulebook that the fifteen dropped were still run by the operations: `field-mark-allowed` (3), `concept-slug-unique` (4), `class-thread-acyclic` (5), `set-has-a-parent` (6) and `property-has-one-parent` (11). Stories 101 to 105 take them off the writes. This story, the last of the six, takes the last one out of `rules check` and `rules repair`.

`rules check` still scans for a property node under more than one parent, and `rules repair` still takes off a property's extra link to its concept's JSON schema node. The firmware specification's engine has no such rule: run over a property under two parents, in four shapes, it answers no rule broken (ADR 0106 Context 10). So `rules check` flags what the firmware allows.

The owner ruled on 2026-12-10 that `rules check` and `rules repair` stop running the rule, and that `rules check` names a dropped rule as `retired`. Story 101 built the list of retired rules and put `set-has-a-parent` on it. The designers of stories 102 and 105 then found that the ruling covers all five and the list would hold two: the three others have no scan, so `rules check` calls them `no-scan`, as it calls rules the fifteen kept. This story puts all five on the list.

One cost came out in the design. The property writes refuse a concept whose property tree is tangled, by a check of their own, and `rules repair` is the only operation that mends one. Retiring the rule from the repair takes that mend away. ADR 0106 names it as a stopgap and puts it to the owner (Open question 1).

The rule files, the rulebook and the install's own list of rules stay as they are, by the owner's ruling, until the task that rewrites the rulebook.

## User-facing description

As an agent or the owner, I want `rules check` and `rules repair` to leave out every rule the firmware dropped, and `rules check` and `rules list-rules` to name each one as retired, so that a check flags only what the firmware's rules forbid and I know to use `rules check-brain` for them.

## Acceptance criteria

- [x] **AC1: `rules check` runs one rule.** With no `rules`, it runs `word-types-hold-concept-keys` and answers `rules` with that name alone. A property under two parents is no violation in any scope (ADR 0106 Decision 2).
- [x] **AC2: The five are `retired`, on every call.** `notRun` names `field-mark-allowed` (3), `concept-slug-unique` (4), `class-thread-acyclic` (5), `set-has-a-parent` (6) and `property-has-one-parent` (11) with `why: 'retired'`, in their place by number, on every call and every page, also when the call names a rule. The six other rules it doesn't run keep their reasons: four `no-scan`, two `no-code`. `complete` is false (Decisions 2 and 3).
- [x] **AC3: A retired rule named is refused.** `rules` naming any of the five, alone or beside another rule, is refused `not-checkable` (409), `input: 'rules'`. The words say the firmware's rules dropped it, name `rules check-brain`, and say that a check runs `word-types-hold-concept-keys`. For the three with no scan the words no longer say "it declares no scan" (Decision 4).
- [x] **AC4: `rules repair` refuses rule 11.** `rule: 'property-has-one-parent'` with a scope, and a `violation` whose rule it is, in the form `rules check` gave before, are each refused `not-checkable`, naming the input. Nothing is read from the graph, nothing changes and nothing is recorded (Decision 6).
- [x] **AC5: `rules repair` declares what it does.** Its inputs are `violation`, `rule` and `scope`. A call that passes `firmwareOverride` is refused `unknown-input`. `firmware-concept` isn't among its refusals. A fix it answers has no `removed`, `firmwareOverride` or `letters`. `repeatKey` is `['violation', 'rule', 'scope']`. Every answer it gives for `word-types-hold-concept-keys` is what it is today (Decision 7).
- [x] **AC6: `rules list-rules` says which rules are retired.** Each rule has `retired`, a boolean, required: true for the five and false for the seven others. `checked` is false for the five. `repaired` is false for `property-has-one-parent` and true for `word-types-hold-concept-keys` alone. `refuses`, `refusals` and the rulebook's words are what they are today (Decision 8).
- [x] **AC7: One list.** The five names are in `RETIRED` in `catalog/rules/_rules.js`, in the rulebook's order, and nowhere else. `rulesAsked`, `coverageOf` and list-rules' `listed` read it; none of the three functions' code changes but `listed`'s, for `retired` and `repaired` (Decision 1).
- [x] **AC8: The install is as it was.** `rulesNamed([...SEED_RULES])` answers the install's three rules, each with its scan, `set-has-a-parent` and `property-has-one-parent` among them. `rulesNamed()` answers the three rules that have a scan. `lifecycle seed-firmware` answers the same `rulesCheck` as today. No suite under `test/operations/lifecycle/` changes (Decision 5).
- [x] **AC9: The help counts what it runs.** `rules check`'s description says it runs one rule and leaves eleven out, names the five in one sentence with `` `retired` ``, says no other check takes their place because the firmware's rules ask nothing of the kind, and names `rules check-brain` for the fifteen. It no longer describes `property-has-one-parent`'s scope or its violations, and it doesn't say that no operation enforces a retired rule. `complete`'s description counts eleven. `rules repair`'s description names one rule. The catalog's rows for `check`, `repair` and `list-rules` say the same, and the rows for `check` and `repair` still name `property-has-one-parent`, as retired. No text added or changed names a task id or a person (Decision 11).
- [x] **AC10: No help points to a mend that is gone.** `graph delete-concept`'s refusal for a shared property names `graph describe-concept` and no longer names `rules check` or `rules repair`. `graph list-misfits`' description and `changes.js`'s gloss of a repair's rule no longer speak of `property-has-one-parent` as run. No description, refusal or catalog row under `src/operations/catalog/` or in `docs/GRAPH_OPERATIONS_CATALOG.md` says `rules repair` takes a property's link off (Decisions 11 and 12).
- [x] **AC11: The stopgap is on record.** `engineering-team/follow-ups.md` has an entry for the operation that takes a property's extra link off, which says what refuses a tangled tree today, how a caller finds one, and that nothing mends one until it is built (Decision 12).
- [x] **AC12: The property writes are untouched.** A concept with a property under two parents is refused `tangled-tree` by a property write, and `graph describe-concept` reports the property, both as today.
- [x] **AC13: What doesn't change.** Nothing changes under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `test/operations/rules/property-has-one-parent.test.js`, which tests the rule's file, passes untouched, and so do the tests of the four other rules' files. `rules check-brain` answers as before. No guard is added to or taken off any operation. The reviewer holds the paths on the story's diff; no suite does, since a test of a branch's diff fails the later story that may change them.
- [x] **AC14: The cases are the engine's.** The test plan cites, for each shape of a property under two parents that `rules check` stops listing, the engine's answer as ADR 0106's Context 10 records it, and one test holds that `rules check-brain` finds nothing on the same graph.
- [x] **AC15: Earlier ADRs are amended.** Once ADR 0106 is accepted, ADRs 0045, 0050, 0051, 0054 and 0101 each have an Amendment section that points to it and says what it replaces. Their text above the amendment is unchanged (Decision 15).

## Out of scope

- The five rule files, their rulebook entries, their firmware elements and the install's list of rules, which the task that rewrites the rulebook changes. Until then `rules list-rules` shows `status: enforced` and the file's `refuses` beside `retired: true`, and the install runs two rules the check calls retired (ADR 0106, Consequences).
- Taking a guard off link-set, create-concept, update-concept or mark-field: stories 102, 103 and 105.
- The property writes' `tangled-tree` refusal.
- The operation that mends a tangled tree (AC11's follow-up).
- The four rules of the old rulebook that are neither among the fifteen by name nor among the five: `tapestry-key-unique`, `relationship-type-allowed`, `element-fits-schema` and `node-has-a-concept`.
- What `rules check-brain` runs or answers. Its help's sentences about `rules check` follow this story.

## Open questions

ADR 0106 holds four, each with the default this story is written to: whether the mend for a tangled tree goes with the rule (default: yes, as ruled, with the stopgap named); whether the repair's link-removal code and `firmwareOverride` are taken out (default: yes); whether `rules list-rules` gains `retired` (default: yes); and whether this story merges after 102, 103 and 105 (default: yes).

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0106-rules-check-retires-the-five-dropped-rules.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0101-unlink-set-refuses-by-r6.md` (Decisions 12 to 18 and 23); ADR `engineering-team/decisions/graph-operations-first-slice/0045-property-has-one-parent.md`; ADR `engineering-team/decisions/graph-operations-first-slice/0050-check-says-which-rules-it-didnt-run.md`; ADR `engineering-team/decisions/graph-operations-first-slice/0051-rules-list-rules.md`; ADR `engineering-team/decisions/graph-operations-first-slice/0054-repair-gives-nodes-their-word-types.md`; ADR `engineering-team/decisions/graph-operations-first-slice/0018-property-operations.md`

## Notes

Where the build parted from the test plan, and why. Each is the smallest change that kept the planned check.

- **SR16.** Story 103's `slug-may-repeat.test.js` SR16 counts the rules `rules check` runs on its seed. Story 101's branch set it to two; this story sets it to one, and its title says stories 101 and 106 retire five.
- **RF11.** The plan said no finding of `rules check-brain` over PARENTS names one of the eleven properties. Some do: R1's `no-concept`, since the seed doesn't make the properties instances of a concept. So RF11 runs check-brain over PARENTS and over a copy with each of the eleven cut to one `IS_A_PROPERTY_OF` parent, and holds that what it finds about the eleven is the same in both. It also checks that no finding is about a parent, and that R1 names P9's node in no concept.
- **RF9's snapshot** is `test/fixtures/retired-rules-words-repair.json`, taken on the tests commit. The seed's keys are random, so each key is given as its name in the seed and each id as `<node>:<key>`.
- **RF14** reads a source file's strings and comments, each alone. Split into sentences as a whole, code between two strings made one sentence of them.
- **`word-types-repair.test.js`** WR6, WR14 and WR16 passed `firmwareOverride: true`, which is now refused `unknown-input`. Each now holds that firmware's own nodes, or another author's, are left without it, and that the input is refused with nothing changed.
- **`check-by-rule.test.js`**, not in the plan's list. BR5 read rule 11's findings from `rules check`; it works them out from the rule's file. BR9 pages over the word-types seed, and its hold that the same rules named in another order carry on with one cursor went, since the check runs one rule. BR13 counts rule 11's findings through the walk in this process.
- **`rules-agent-through-cli.test.js`** XR2, not in the plan, paged a check of rule 11. It now pages word-types-hold-concept-keys over robot's three elements, each with robot's key taken out of its wordTypes.
- **`check.test.js`** loses CK1 to CK4 and CK7, and `repair.test.js` RP1 to RP12: they held rule 11's findings and its fix. RF7 and RF15 hold the refusal and the property writes; the word-types suites hold what a check and a repair do with findings.
- **`check-not-run.test.js`** pages over the word-types seed, where the one rule finds more than a page; CR2 holds that naming that rule leaves no rule `not-asked`.
- **`rules list-rules`** answers `retired` between `refusals` and `checked`.
- **`changes.js`** keeps `firmwareOverride` in a change entry's schema, for repairs recorded before this story; its comment and description say so.
- **`check-brain.js`'s help** (review finding 1) says `rules check` runs `word-types-hold-concept-keys`, the one rule of the old rulebook it still runs. ADR 0106's Out of scope now keeps what `rules check-brain` runs or answers, not its words about another operation.
- **Merge order.** The comment on `RETIRED` in `_rules.js` says no write runs the five as a guard. That is true once the story that lets `graph link-set` close a loop has merged, since it takes `class-thread-acyclic` off link-set; stories 103 and 105 took the two others off their writes. This story relies on merging after it (ADR 0106 Decision 14, Open question 4).
- **The rebase over story 111.** Story 111 reads the rulebook from the graph. `retired-rules.test.js` RF5 and RF10 read the rulebook the harness gives a graph that holds none. In `rulebook-from-graph.test.js`, RB13 and RB19 count the five as `retired`; RB21 finds the firmware manifest through `word-types-hold-concept-keys`, as `property-has-one-parent` is refused; RB14b holds the graph's order through `inOrder`, since a check runs one rule and two rules' violations can't sit side by side in its answer. `list-rules` answers no `installed`, as story 111 left it.
- **After the review.** RF7 names a node as the repair's scope. RF13, RF14 and the new RF16 hold the words; WR17 the repair's locks; `change-entry-fields.test.js` CE8 an old repair's change entry; `delete-concept.test.js` DC24 the describe-concept sentence for a shared property alone. The review's Fixes section lists each.


- After the story that lets link-set close a loop merged first, its sweep test SW20 expected `class-thread-acyclic` in `notRun` as `no-scan`. With the rule retired here it answers `retired`; SW20 and its row in that story's test plan now say so.
