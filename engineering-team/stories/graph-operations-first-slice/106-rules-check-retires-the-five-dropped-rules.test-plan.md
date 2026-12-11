# Test Plan: Story 106, rules check and rules repair retire the five dropped rules

**Story:** `engineering-team/stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0106-rules-check-retires-the-five-dropped-rules.md`
**Date:** 2026-12-11

Stack-free. One new suite found by `test/operations.test.js`, which also runs alone with `node`: `test/operations/rules/retired-rules.test.js` (RF). It runs the real catalog through the harness (`test/helpers/graphOpsSuite.js`, `operationsHarness.js` with the spy on) over `test/helpers/graphFake.js`. Existing suites that hold the old count of rules, the repair of rule 11 or a sentence this story changes are listed under "Existing tests", each with what it becomes.

The plan is written to the defaults of ADR 0106's four open questions. If the owner rules the other way on question 1 or 2, RF7, RF8 and the rows for `repair.test.js` and `rules-agent-through-cli.test.js` are written again.

**Not checked while this plan was written:**

- What `word-types-hold-concept-keys` finds over PARENTS. Several existing tests run `rules check` over that seed for rule 11's findings and are re-aimed at the one rule left (below). The test designer takes the expected findings from a run on the tests commit and says so here.
- Whether `rules check-brain` runs over PARENTS in this harness. `check-brain.test.js` runs it over its own graphs, and story 101's suite ran R6 over a `classThreadSeed.js` graph. If the seed lacks what a rule needs, RF11 names the rules that ran and holds the claim for those.
- Which tests hold `graph delete-concept`'s sentence about `rules check` and `rules repair`, and `graph list-misfits`' sentence about the rules with a scan. The designer greps the suites for both and adds each test found to "Existing tests".
- Story 102's branch, which isn't pushed. Stories 103 and 105 were read on their branches.
- Each `CK` and `RP` test's body. The tables below were written from the suites' header comments and test names.

## The engine's cases

The firmware specification's engine (`engine.js`, its `check`) was run on 2026-12-11 over the specification's own graph with a concept `cat` added. ADR 0106's Context 10 holds each answer. The engine isn't in this repository, so no test loads it. RF11 holds that `rules check-brain`, this repository's reading of the same rules, agrees.

| Case | The graph | The engine | So `rules check` |
|---|---|---|---|
| P3 | a property under its concept's primary property and on its concept's JSON schema node | no rule broken | names no violation |
| P4 | a property under two properties of one tree | no rule broken | names no violation |
| P5 | a primary property under its schema node and under a property | no rule broken | names no violation |
| P6 | a property under its concept's primary property and another concept's schema node | no rule broken | names no violation |
| P8 | a property under a node that is no property | no rule broken | names no violation |
| P9 | a node in no concept, with an `IS_A_PROPERTY_OF` link | R1 and R10 on the node | never judged it; `rules check-brain`'s R1 names it |

## The graphs

**PARENTS, `test/helpers/propertyParentsGraph.js`'s `preparePropertyParents()`,** as `check.test.js` and `repair.test.js` run it: eleven properties that break the old rule, among them grok bot's project (P3, the instance's own), firmware word's spelling (P3, firmware's) and the shapes P4 to P6 and P8. No builder changes.

**RULES, `classThreadSeed.js`'s `ruleGraph()`,** as story 101's suite runs it: three sets under no parent.

**WORDS, the seed of `word-types-check-and-repair.test.js`,** for the repair's answers that must stay.

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| AC1 | **RF1** `rules check` over PARENTS, scope `graph`, no `rules`: `rules` is `['word-types-hold-concept-keys']`; no violation has `rule: 'property-has-one-parent'`; scope grok bot's header and scope grok bot's project give none either. Fails today: it runs two rules and lists the eleven. |
| AC2 | **RF2** the same call's `notRun` is eleven entries by number: 1 `no-code`, 2 `no-scan`, 3 to 6 `retired`, 7 and 8 `no-scan`, 9 `no-code`, 10 `no-scan`, 11 `retired`, each with its rule's name; `complete` is false. Fails today: 3, 4 and 5 are `no-scan`, and 11 ran. **RF3** a call that names `word-types-hold-concept-keys` gives the same eleven, none `not-asked`; every page of a paged call over WORDS gives the same `notRun`. Fails today: rule 11 is `not-asked`. |
| AC3 | **RF4** for each of the five names: `rules: [name]` is refused 409 `not-checkable`, `input: 'rules'`; the words name the rule, say the firmware's rules dropped it, name `rules check-brain`, hold the sentence "Today a check runs word-types-hold-concept-keys.", don't hold "declares no scan", and hold no task id. Named beside `word-types-hold-concept-keys`, the same. Fails today: `property-has-one-parent` runs, and the three with no scan are refused in the no-scan words. |
| AC4 | **RF7** `rules repair` over PARENTS with `rule: 'property-has-one-parent'` and `scope: 'graph'`, and with `violation` the id `rules check` gave grok bot's project before the build (taken from `X.idOf` over the rule file's finding, as `check-by-rule.test.js` BR5 works one out): each 409 `not-checkable`, naming `rule` or `violation`; by the spy, no statement ran; the graph and the history are as they were. Fails today: the first answers `repaired`. |
| AC5 | **RF8** the declaration, as the operations list answers it for an admin: inputs `violation`, `rule` and `scope`; refusals without `firmware-concept`; `repeatKey` `['violation', 'rule', 'scope']`; the result's fix declares no `removed`, `firmwareOverride` or `letters`. `rules repair` with `rule: 'word-types-hold-concept-keys'`, a scope and `firmwareOverride: true` is refused 400 `unknown-input`, naming it. Fails today: the input is declared. **RF9** (**guard**) `rules repair` over WORDS by scope and by one violation answers what the same calls answer before the build, held by a snapshot taken on the tests commit: `outcome`, `fixed`, `left`, `remaining`, `note` and the change entry. Passes today. It stops a build that cuts into the word-types fix while it takes the other out. |
| AC6 | **RF10** `rules list-rules`: every rule has `retired`, a boolean; it is true for the five and false for the seven others; `checked` is true for `word-types-hold-concept-keys` alone; `repaired` is true for it alone; for each of the five, `refuses`, `refusals`, `status` and `enforcedBy` equal what the rule's file and the rulebook give: the rulebook the graph holds, which the harness gives a graph that holds none since story 111 (this half is a **guard**, for AC13). The result schema declares `retired`, required. Fails today: no `retired`; rule 11 is `checked` and `repaired`. |
| AC7 | **RF5** the pure part. `X.RETIRED` is frozen and equals the five names in the rulebook's order. `coverageOf` with the real book and the real loaded rules and `ran: []`: the five are `retired`, whatever their scan. With a loaded rule on the list whose file is among `problems`: `not-loaded`. With a name on the list that the code lacks: `no-code`. `rulesAsked()` is one rule. `listed` given `retired: ['word-types-hold-concept-keys']` answers `retired: true`, `checked: false` and `repaired: false` for that rule and `retired: false` for the five. Fails today: the list holds one name, and `listed` answers no `retired`. **RF12** one list, by the source: under `src/operations/`, outside `src/operations/rules/` and outside comments and descriptions, no file but `_rules.js` holds an array literal with two or more of the five names, and `lifecycle/_seed.js`'s `SEED_RULES` is the one exception named. Fails on a second list in `check.js`, `repair.js` or `list-rules.js`. |
| AC8 | **RF6** (**guard**) `X.rulesNamed([...SEED_RULES])` answers three rules, `set-has-a-parent`, `property-has-one-parent` and `word-types-hold-concept-keys`, in that order, each with a scan; `X.rulesNamed()` names the three rules with a scan; `X.rulesNamed(['class-thread-acyclic'])` is refused `not-checkable` in the no-scan words; `SEED_RULES` is as it was. Passes today. It stops a build that retires a rule inside `rulesNamed`, which would make the install's check throw, run no rule and report a problem. The suites under `test/operations/lifecycle/` pass untouched. |
| AC9 | **RF13** `rules check`'s description: one sentence holds `` `retired` `` and the five names; it counts the rules run as one and those not run as eleven; it names `rules check-brain`; it holds neither "a concept's primary property, its property tree" nor "no operation"; `complete`'s description says eleven. `rules repair`'s description names `word-types-hold-concept-keys` and holds neither `firmwareOverride` nor `IS_A_PROPERTY_OF`. `NOT_RUN`'s gloss for `retired` says "whether or not". The catalog's `check`, `repair` and `list-rules` rows say the same, and the `check` and `repair` rows still hold `property-has-one-parent`. None holds a task id (the suite's usual pattern). Fails today: two rules, ten not run. |
| AC10 | **RF14** `graph delete-concept` of a concept in PARENTS whose property another concept's tree shares: refused as today, same code and status; the words name `graph describe-concept` and hold neither `rules check` nor `rules repair`. `graph list-misfits`' description doesn't hold "rules that have a scan". `changes.js`'s description of `rule` names `word-types-hold-concept-keys` and not `property-has-one-parent`. By the source: no description or refusal under `src/operations/catalog/`, and no row of the catalog, holds both `rules repair` and "link" in one sentence about a property. Fails today: delete-concept's words name both operations. |
| AC11 | By the reviewer: `engineering-team/follow-ups.md` has the entry, and it says what AC11 asks. |
| AC12 | **RF15** (**guard**) over PARENTS: `graph update-property` on grok bot's project is refused 409 `tangled-tree`, and `graph describe-concept` of grok bot reports `tangled-tree` naming project, each as before the build, by a snapshot taken on the tests commit. Passes today. It stops a build that loosens the property writes' own check with the rule. |
| AC13 | By the reviewer: `git diff --name-only` of the story's branch against its merge-base with story 101's branch names no path under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `lifecycle/_seed.js`, and no operation's `guards` changes. `test/operations/rules/property-has-one-parent.test.js` PH1 to PH11 pass untouched; PH11 holds that the catalog's `check` and `repair` rows name the rule, which RF13 keeps true. The suites of the four other rules' files, `test/operations/rules/check-brain.test.js` and `old-routes-hang-properties-under-the-primary-property.test.js` pass untouched. |
| AC14 | **RF11** `rules check-brain` over PARENTS, every rule it can run on the seed: no finding's subject is one of the eleven properties, and the answer names which rules ran. Over a copy with one node added that is an element of nothing and has an `IS_A_PROPERTY_OF` link to grok bot's schema node (P9): R1 names that node. Passes or fails today as it will after: it is the proof that the check stops listing only what the firmware allows. |
| AC15 | By the reviewer: ADRs 0045, 0050, 0051, 0054 and 0101 each have an Amendment section that points to ADR 0106, and `git diff` shows no line above an amendment changed. |

### After the review

Each test below was added or widened for a finding of the review. Those marked **guard** passed on the build and were checked against the mutant they stop.

| Finding | Tests |
|---|---|
| 1 | **RF14** `rules check-brain`'s description holds neither "runs the three rules of the old rulebook" nor "runs the old rulebook, as before", and one sentence says `rules check` runs `word-types-hold-concept-keys`, the one rule. |
| 2 | **WR17** (**guard**) in `word-types-repair.test.js`: a repair over hound's scope, several nodes to fix; the write's first statements set and clear the lock on each node it fixes, in tapestryKey order, and the last read before the first lock is read again after the last lock and before the first write. Kills taking the locks out and taking them after the second judging. Taking them in no order changes nothing today: the rule's file answers its findings by node key. |
| 3 | **RF7** (**guard**) names grok bot's project as the scope; no statement in the log names that node. Kills reading the scope before the rule is refused. |
| 5, 6 | **RF13** `rules repair`'s description holds `` `not-checkable` ``, "retired" and `` `rules check-brain` ``; `rules list-rules`' holds `` `retired` `` and "may no longer run it" and no "no operation"; `rules check`'s names `` `graph describe-concept` `` and, in one sentence, `rules check-brain` and the fifteen; no description of `FINDING` names `property-has-one-parent` or `more-than-one-parent`; `changed-since-check`'s `when` and the check's description say nothing of parents; `concepts` names `word-types-hold-concept-keys`; `primary` says false. **RF14** `graph list-misfits`' description names none of the five. **DC24** (**guard**) in `delete-concept.test.js`: a shared part that is no property is refused without the sentence on `graph describe-concept`. |
| 7 | **CE8** (**guard**) in `change-entry-fields.test.js`: `CHANGE` declares `firmwareOverride`, a boolean; an entry seeded as a repair of rule 11 recorded one is answered whole by `graph history` by the property's key. |
| 10 | **RF16** over a graph whose rulebook gives `word-types-hold-concept-keys` the status retired: `rules list-rules` answers `status: 'retired'`, `retired: false`, `checked` and `repaired` true, and the five `status: 'enforced'`, `retired: true`; `rules check` runs the rule. The field's description says "dropped from the firmware's rules", "no longer checked here" and `` `status` ``; the description lists rules "whose `status` is retired" and tells the two apart in one sentence. |
| 11 | **RF13** no string of `repair.js` holds a task id. |

## Existing tests

A test not named here passes untouched.

**`test/operations/rules/check-retired.test.js`** (story 101's suite)

| Test | Today | Becomes |
|---|---|---|
| RT1 | two rules run; `set-has-a-parent` is `retired` | one rule runs; the test keeps its hold on `set-has-a-parent` and reads the count from `rulesAsked()` |
| RT2 | naming `property-has-one-parent` leaves the other `not-asked` | it names `word-types-hold-concept-keys`; `set-has-a-parent` is still `retired` |
| RT3 | the refusal holds "Today a check runs property-has-one-parent, word-types-hold-concept-keys." | the sentence names one rule |
| RT4 | `RETIRED` equals `['set-has-a-parent']`; `rulesAsked(['property-has-one-parent'])` equals `rulesNamed`'s | `RETIRED` holds the name among five; the second half uses `word-types-hold-concept-keys` |
| RT5 | `rulesNamed` is as it was | untouched |
| RT6 | `rules repair` refuses `set-has-a-parent` | untouched |
| RT7 | `checked` is true for the two others alone | for one |
| RT8 | `why`'s five values; the description counts two run and ten not, one retired | five values still; the counts are RF13's, and RT8 keeps the enum and the `set-has-a-parent` name |
| RT9 | each reader takes the list as an argument | untouched |

**`test/operations/rules/check.test.js`**

| Test | Today | Becomes |
|---|---|---|
| CK1 to CK4 | the eleven findings of rule 11 over PARENTS, a finding as answered, its id, a concept's scope and a node's | what the scan lists, what the judging finds and what a finding holds are kept by PH2 to PH8, on the rule's file. What a check does with any rule's findings (the answer's fields, ids that stay and change, scopes) is held by WC1 to WC5 over `word-types-hold-concept-keys` and by BR1 to BR8 over made-up rules. The designer confirms each hold has that home, moves any that hasn't to WC, and the four tests go |
| CK5 | left out, the two rules; `not-checkable` names the two | one rule; the refusal names one |
| CK6 | `unknown-node` and `missing-input` | untouched |
| CK7 | pages of rule 11's findings | pages of the one rule's findings over the same seed, or the test goes if WC4 holds the same |
| CK8 to CK11 | a check changes nothing; callers; the listing; the command | the same calls, with the one rule's answer |

**`test/operations/rules/repair.test.js`**

| Test | Today | Becomes |
|---|---|---|
| RP1 to RP3, RP5 to RP12 | the repair of rule 11: the link taken off, the answer, the history, the repeat, the lock, a stale id, firmware's concept and the override, the choices, a scope, the cap | they go with the code (ADR 0106 Decision 7). RF7 holds the refusal. The plan of the fix is still held by PH4 and PH6, on the rule's file |
| RP4 | before the repair, grok bot's property writes are refused `tangled-tree`; after it, update-property works | the first half stays, as RF15; the second goes |
| RP13 | the refusals, `not-checkable` naming the two rules a check runs | the same refusals, naming one rule, on calls for `word-types-hold-concept-keys` |
| RP14, RP15 | callers, and the command, on a rule 11 repair | the same on a repair of `word-types-hold-concept-keys` over WORDS, unless WC7 and WC8 hold them already |
| RP16 | listed with `firmwareOverride`, `firmware-concept` and its `repeatKey` | as RF8 has it |

**`test/operations/rules/rules-agent-through-cli.test.js`**

| Test | Today | Becomes |
|---|---|---|
| XR1 | an agent meets `tangled-tree`, checks, repairs by id, checks again, changes the property | the agent meets `tangled-tree`; `rules check` on robot answers no violation and names `property-has-one-parent` in `notRun` as `retired`; `rules repair` with the rule is refused exit 1 `not-checkable`, the words naming `rules check-brain`; `graph describe-concept` of robot reports `tangled-tree` naming venture. Its name says the agent is told the rule is retired and where the property is reported |

**The other suites under `test/operations/rules/`**

| Test | Today | Becomes |
|---|---|---|
| `word-types-check-and-repair.test.js` WC6 | left out, both rules with a scan that aren't retired | the one |
| `word-types-check-and-repair.test.js` WC10 | check's description names both rules | it names the one it runs, and rule 11 as retired |
| `check-not-run.test.js` CR1, CR3 | two ran; ten named, one `retired` | one ran; eleven named, five `retired`. `RAN` loses rule 11 |
| `check-not-run.test.js` CR2 | naming one rule gives the other `not-asked` | no rule is `not-asked` on a call that names the one rule; the test holds `not-asked` through `coverageOf` with a made-up rule, as CR4 does |
| `check-not-run.test.js` CR4, CR5, CR6, CR9 | the pure part and the book | untouched, if CR9's stubbed book leaves out every name on `RETIRED` as story 101 left it; else it follows |
| `check-not-run.test.js` CR7 | the description counts ten | eleven |
| `check-by-rule.test.js` BR5 | the ids of rules 11 and 12 are what they were, from `idOf` | untouched: `idOf` reads no retired list |
| `check-by-rule.test.js` BR9 | through the catalog, pages equal one call's answer over rule 11's seed | the same over a seed the one rule finds violations on (WORDS) |
| `check-by-rule.test.js` BR10 | `complete` can be true over a stubbed book without the retired rule | the stubbed book leaves out all five |
| `check-by-rule.test.js` BR11 | the description and the catalog's row | they follow RF13 |
| `check-by-rule.test.js` BR16 | `rules repair` finds a violation whose subject isn't one node | untouched if it runs a made-up rule in this process; else it follows RF8 |
| `list-rules.test.js` LR2 | `checked` for two, `repaired` for two | one each; `retired` for five |
| `list-rules.test.js` LR3 | the rules it says are repaired are those whose findings carry a fix | the one rule; rule 11's findings still have a fix in the rule's file, and LR3 says a retired rule is left out |
| `list-rules.test.js` LR7, LR8 | the pure parts; the listing | they gain `retired` |
| `set-has-a-parent-check.test.js`, `check-brain.test.js` | as story 101 left them | untouched |

**`test/operations/help-matches-answers.test.js`**

| Test | Today | Becomes |
|---|---|---|
| HM9 | each reason in `notRun` has a sentence that counts and names its rules | untouched in its code: the counts are read from `coverage`, and the new help has a sentence for each reason |
| HM10, HM12 | `complete`'s description; `NOT_CHECKABLE`'s `when` | untouched |

**On another branch.** `test/operations/graph/slug-may-repeat.test.js` SR16 (story 103) holds that `rules check` runs three rules on its seed. It is two once story 101 merges and one after this story. Whichever of 103 and this story merges second changes the number (ADR 0106 Decision 14).

## Mutation targets for the review

1. One of the five left off `RETIRED`: RF2, RF4, RF5.
2. `no-scan` asked before `retired` in `coverageOf`: RF2 (rules 3, 4 and 5).
3. `retired` asked before `not-loaded` or `no-code`: RF5.
4. A named retired rule run, or refused in the no-scan words: RF4.
5. A rule retired inside `rulesNamed`: RF6, and every seed-firmware suite.
6. `rules repair` reading the graph before it refuses rule 11: RF7.
7. `firmwareOverride` left declared, or `firmware-concept` left among the refusals: RF8.
8. The word-types repair changed: RF9.
9. `repaired` left true for rule 11, or `retired` left out for a rule with no scan: RF10.
10. A second list of the names: RF12.
11. The help left counting two rules, or saying no operation enforces a retired rule: RF13.
12. delete-concept's words left pointing to `rules repair`: RF14.
13. `tangled-tree` loosened: RF15.

## Not covered here

- **A live instance.** No test runs on Neo4j. Nothing here changes a statement the graph runs but by taking some out.
- **A `rules check` cursor made before the build.** It is refused `invalid-cursor` because its fingerprint was made over two rule names. No test can make such a cursor after the build; the fingerprint's code doesn't change.
- **An instance that holds a tangled tree.** After the build nothing mends it (ADR 0106 Decision 12). RF15 holds what refuses it and what reports it.
- **The install on a real firmware.** RF6 holds what `rulesNamed` gives the install, and the seed-firmware suites run it over their own targets.
- **R10 and R11,** which `rules check-brain` doesn't build yet. The engine's answers for P1 to P8 hold both; RF11 can't.
