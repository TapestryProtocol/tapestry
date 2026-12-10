# Story 73: Each check's help says what it covers, and what no check covers yet

**Status:** In progress
**Created:** 2026-12-10
**Type:** Fix (help texts, two answer texts and one refusal's words)

## Background

An agent with only the external CLI and `clients/cli/skill/SKILL.md` built a small concept graph on firmware v1.0.0 and wanted one answer to "is the graph sound". It ran `rules check`, `rules check-brain` and `graph list-misfits`, got `complete: false` from every one, and couldn't tell whether that was its doing. Read at staging e61e233aa, the help gives it no way to tell:

1. `rules check` runs three of the rulebook's twelve rules (set-has-a-parent, property-has-one-parent and word-types-hold-concept-keys). The other nine sit in `notRun` on every call, seven as `no-scan` and two as `no-code`, and `complete` needs `notRun` empty (`catalog/rules/_rules.js`'s `completeOf`), so `complete` is false on every instance, whatever the graph holds. Its help doesn't say so, names neither of the other checks, and ends its first paragraph with a promise that a task on the team's board will run the rest. That task shipped `rules check-brain` instead.
2. `rules check-brain` runs thirteen of its fifteen rules. R10 and R11 aren't built and are always in `notRun` as `not-built`, so its `complete` is false on every instance too. Its help says `complete` is "true only on the last page, when all 15 ran" and never says that can't happen yet. That a fresh install of firmware v1.0.0 already breaks R5 on some of firmware's own supersets is said only in R5's paragraph, the twelfth of twenty-seven. The ten firmware rules judge the whole graph only, and its help says so in one clause; with a node's scope only the three kept entries run.
3. `graph list-misfits` judges one concept, and its last paragraph says running its two rules over the whole graph "is rules check's, still to come", with a board id. `rules check` has no scan for element-fits-schema, and element-fits-schema isn't among check-brain's fifteen, so no operation judges an element's fit to its concepts' schemas over the whole graph. Its first paragraph names a "cache rebuild", with a board id, which no operation is.
4. The refusal `not-checkable`, which `rules check` and `rules repair` give for a rule with no scan, says in its words and in its declared `when` that the same board task will run the rule.
5. When a write's JSON misses only the graphContext a concept's schema asks for (firmware v1.0.0's word schema does), the write's `concepts` entry for that concept says the concept "waits for the derive step, which builds the node's graphContext" (`catalog/graph/_schemas.js`'s `checker`). No graph operation calls the derive engine, and it has no timer or queue: `lifecycle seed-firmware` derives only the firmware nodes it writes. So a node made through the CLI waits for good, and the word implies something will come. The entry reaches `graph create-set`'s answer, `graph create-element`'s and, through `_elements.js`'s shared item, `graph add-to-concept`'s and `graph update-node`'s. The same file's text for a node with no tapestryJson says the derive step runs on "cache rebuild", which no operation is.
6. The skill says nothing about checks. ADR graph-operations-foundation/0006 AC6 says the skill lists no operation by hand, and `test/external-cli.test.js`'s SK3 lets it show no group's command but `lifecycle status`.

## User-facing description

As an agent that has written to a graph and wants to know whether it is sound, I want each check's help to say what it judges, what it leaves out, which other check covers what it leaves out, and what nothing judges yet, and each write's answer to say when there is nothing for me to do, so that I don't read `complete: false` or `waiting: true` as something I did wrong.

## Acceptance criteria

- [ ] **AC1: Each check names the other two and what it leaves out.** The help of `rules check`, `rules check-brain` and `graph list-misfits` (summary, description and result description) names the other two by their full command (`rules check`, `rules check-brain`, `graph list-misfits`). Each description has a paragraph that begins "What it leaves out", which says that no operation judges element-fits-schema over the whole graph yet. `rules check`'s names each rule of the rulebook it never runs, as its `notRun` gives them on the repo's firmware, and says which of them `rules check-brain` runs. `rules check-brain`'s says R10 and R11 aren't built, that the ten firmware rules judge the whole graph only, so with a node's or a concept's scope only the three kept entries run, and that element-fits-schema isn't among its fifteen. `graph list-misfits`'s says it judges one concept, only that concept's fit, and that `rules check-brain` runs enumerated-value-allowed over the whole graph.
- [ ] **AC2: `complete` can't be true today, and why.** `rules check`'s and `rules check-brain`'s description, and their result schema's `complete`, say that `complete` is false on every instance today, whatever the graph holds, and why: for `rules check`, the rulebook rules with no scan or no code; for `rules check-brain`, R10 and R11, not built.
- [ ] **AC3: R5 on a fresh install, near the top.** `rules check-brain`'s first paragraph says that a fresh install of firmware v1.0.0 already breaks R5 on some of firmware's own supersets, before any write of the caller's. R5's own paragraph keeps its sentence.
- [ ] **AC4: No promise, no board id, no operation that isn't one.** No text this story touches names a task of the team's board (an id like `A10.31`) or a "cache rebuild": `rules check`'s, `rules check-brain`'s and `graph list-misfits`'s declarations (summary, description, inputs, result schema descriptions and refusals), `catalog/rules/_rules.js`'s shared items, `not-checkable`'s `when` and its words, the `concepts` entry's `problem` and `waiting` descriptions in `graph create-set`, `graph create-element` and `_elements.js`, and `_schemas.js`'s two texts. `not-checkable`'s words name the rules the check runs, as they do today, and `rules check-brain`.
- [ ] **AC5: The waiting note says there is nothing to do.** When a concept waits, its entry's `problem` says that the concept's schema asks for graphContext, which only the derive step builds; that no graph operation runs that step yet; that there is nothing for the caller to do; and that the rest of the JSON fits the concept, and only its graphContext stays unjudged until an operation runs the step. `fits`, `problems` and `waiting` are as before. The `problem` and `waiting` descriptions of the entry in `graph create-set`, `graph create-element` and `_elements.js` say the same in a sentence. `_schemas.js`'s text for a node with no tapestryJson says the derive step builds it, that no graph operation runs that step, and that `lifecycle seed-firmware` runs it on the firmware nodes it writes.
- [ ] **AC6: The skill points to the rules group.** The skill gains one sentence, in "Find and call an operation": no one operation says whether the graph is sound; the checks are in the rules group, and each one's help says what it covers and what it leaves out. It shows no command and names no operation.
- [ ] **AC7: Held by tests.** `test/operations/help-matches-answers.test.js`, the suite story 67 added, holds AC1 to AC4's help texts and AC6's sentence, reading the rulebook's coverage and check-brain's list in its child so that a rule built later fails the test until the help is changed. The suites of the writes and the checks hold AC4's refusal words and AC5's answer texts. No answer's keys or values change but the words of `not-checkable`'s message and of the waiting `problem`.

## Out of scope

- A combined check, or a check that judges element-fits-schema over the whole graph.
- Scoping `rules check-brain`'s firmware rules to one node, one concept or the nodes one admin made.
- A mark for violations a fresh install is known to have.
- Writes that run the derive step for the node they make, and a cache operation.
- The board ids and "cache rebuild" in other texts: the `cacheOutOfDate` notes of the graph writes, `_properties.js`'s `notJudged.missing`, and the rest of `src/` and `clients/`. That is a sweep of its own.
- `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `lifecycle/_seed.js`: the rules' own messages are untouched.

## Choices

There is no ADR: nothing here changes what an operation reads, writes or answers, but the words of two texts in its answer.

1. **The counts are written out and a test holds them.** A help is a static text, and the agent reads it before it calls. So `rules check`'s help names the nine rules it never runs, and the test computes the same list from the rulebook and the loaded rules (`coverageOf`) and from check-brain's list (`brain-rules/index.js`). When a rule gains a scan, or R10 is built, the test fails until the help says so. The words that will stop being true, R5 on a fresh v1.0.0 install among them, say "today" or name the firmware version.
2. **"What it leaves out" is a paragraph of its own, second in each description.** An agent scanning `--help` for whether the check speaks for everything finds it after the first paragraph, which says what the check runs. In `rules check-brain`, whose description story 67 split by rule, it comes before "What it takes", and the `complete` paragraph near the end says it again in a sentence.
3. **The waiting note keeps its keys.** `waiting: true` and `fits: null` stay, so a caller reading them is unchanged. Only `problem` changes, and it now says what the agent needs: nothing to do, why, and what is unjudged. "Yet" stays in "no graph operation runs that step yet", since writes that derive are planned.
4. **The skill names the group in words, not as a command.** AC6 of ADR 0006 keeps the skill from listing operations so that it can't go stale when one changes. A sentence naming the rules group, in plain words, with no command shown, lists none, and SK3 still holds the skill to the CLI. The checks' help, which a test holds to the code, says the rest.
5. **`docs/GRAPH_OPERATIONS_CATALOG.md`'s row for `graph list-misfits`** repeats the "the whole graph is `rules check`'s" promise, and changes with the help. Its other board ids are left to the sweep.

## Linked artifacts
- Test plan: `engineering-team/stories/graph-operations-first-slice/73-checks-say-what-they-cover.test-plan.md`
- Models: story 67 (`67-help-matches-answers.md`), story 66 (`66-describe-a-node.md`)
