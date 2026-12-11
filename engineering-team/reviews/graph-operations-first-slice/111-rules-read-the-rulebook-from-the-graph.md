# Review: Story 111, the rules group reads the rulebook from the graph

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff d54aa6f0e..aae1357ce` (four commits: design `235ee19f2`, failing tests `c2416f66e` and `0d9073ef5`, code `aae1357ce`).

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here.
- [x] The changed suites, one at a time: `rules/rulebook-from-graph.test.js` 30 passed, `rules/list-rules.test.js` 8, `rules/check-not-run.test.js` 8, `rules/check-by-rule.test.js` 16, `installed-firmware.test.js` 26, `graph-fake.test.js` 36, `graph/names-from-reader.test.js` 18, `firmware-files-readers.test.js` 6, `help-matches-answers.test.js` 23, `test/firmware-element-sync.test.js` 23.
- [x] Suites the diff feeds and doesn't edit: `rules/relationship-type-allowed` 10, `graph/add-relationship` 13, `graph/remove-relationship` 7, `rules/check` 11, `rules/check-brain` 66, `rules/repair` 16, `lifecycle/seed-firmware-rules` 4, `rules/rules-agent-through-cli` 2, `graph/adopt` 68. All passed.
- [x] The reviewer read story 111, ADR 0111's nine decisions and the rulings of 2026-12-11, the test plan, the whole diff, `src/lib/installedFirmware.js`, `callOperation` in `src/operations/index.js`, and every caller of `rulebook()`, `inOrder`, `judgeNodes` and the rule `relationship-type-allowed`.
- [x] 50 mutations, one at a time, each file written back from the copy read before the change, `git status` clean after the last: 38 killed, 12 survived (findings 3, 4 and 6; Left 1 and 2).
- [x] Four probes outside the suites:
  - `rules list-rules`, `rules check` and `rules check-brain` through the harness over seven graphs (below);
  - `_rules.js`'s `inOrder` with no load (finding 1);
  - a real `lifecycle seed-firmware` install on the Cypher fake, then `rules list-rules` and `rules check` over what it wrote (finding 5);
  - the story's suites over a trial merge with `origin/staging`, in a copy outside the worktree (finding 7).
- [x] Protected paths: the diff holds nothing under `src/firmware/`, `firmware/`, `src/operations/catalog/lifecycle/` or `src/operations/catalog/graph/`, and neither `docs/GRAPH_RULES.md` nor `src/operations/index.js`. Under `src/operations/rules/` it holds `relationship-type-allowed.js` alone.
- [x] No person's name and no task-board id in any added line or commit message.
- [x] `git stash list` is empty. The dropped stash is still in the object store as `13ab6305` ("WIP on A10.48.d-rules-read-rulebook: c2416f66e", 20:58:53). It changed one file, `src/lib/installedFirmware.js`, and `git diff 13ab6305 aae1357ce` over that file is empty: the commit holds every line of it.
- [x] `~/.tapestry/lmdb` doesn't exist after the runs.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] AC1, AC2 and Decision 1. The load runs F3 third, over `39998:<assistant>:graph-rule`, and F1's text is unchanged. `rulesOf` counts an element the list names, or with no list one the assistant signed. It reports `unreadable-rule` and `duplicate-rule`, and both reach `problems()`. Mutations R1 to R7, R9, R12 to R15, R17, R19, R21 and R26 are killed by RB2 to RB8a. Five of the decision's field rules have no test (finding 4).
- [x] AC3 and Decision 2, as code. `rulebook()` is one synchronous line over `graphRules()`, with no copy, and `bookDir`, `bookItems` and `readBook` are gone. X1, X2, X3 and X5 are killed by RB10. It has three callers: `inOrder`, `check.js` and `_seed.js`. `check.js` and `list-rules.js`'s own `graphRules()` call run inside a rules operation, which `callOperation` loads before `run`. `inOrder` is reached from `walk` (a rules operation) and from `judgeNodes`, which `_seed.js` calls with no load, as it calls `rulebook()`; the ADR covers one of those two (finding 1).
- [x] AC4, for `notRun` and `complete`. The run order by the graph's numbers is shown only with the reader's getter replaced (finding 3).
- [x] AC5, AC6 and Decisions 4 and 5. `list-rules.js` requires the reader and `loadRules` and nothing else, makes no read, and has no `installed` in a row, in `RULE.required` or in `properties`. L1 to L6 are killed.
- [x] AC7. RB18 to RB21 run with an empty firmware folder. The probe agrees: with the folder empty and the rulebook in the graph, `list-rules` answers twelve numbered rules and `check` answers its three violations and numbered `notRun`.
- [x] AC8 and Decision 9. GF3 compares the fakes over F3. H1 and H2 are killed by RB23 and RB15.
- [x] AC9. `LISTED.length === 16` and the three files are off it; FL6 reads both folders. This 16 counts files. It is unrelated to the kernel's slugs.
- [x] AC10 and AC12, Decision 7. `relationship-type-allowed.js` has four hunks: the header comment's sentence on where the reserved types come from, `firmwareTypes()`, `conceptHandle()` and the top of `declaredTypes()`. These are the three ruled edits and the comment the ADR names. From `module.exports = {` to the end of the file, which holds the refusals and `violations`, the text is byte-identical to the base's, the two `undeclared-type` lines included. T1, T3, T4, T5, T7 and T8 are killed by RT1 to RT3.
- [x] AC11. RB25 holds the three texts; L5 and C1 are killed.
- [x] The slug-and-address rule. The one added line under `src/` that builds an address is `addressOf(ta, 'graph-rule')` in the reader. No added line under `src/` holds `39998`.

### The three operations over seven graphs

Through the harness on the Cypher engine, over `classThreadSeed.js`'s `ruleGraph()`:

| Graph | `list-rules` | `check` for set-has-a-parent |
|---|---|---|
| A list that names the twelve rule elements | `bookRead` true, 12 numbered | 3 found, `notRun` numbered |
| A list that names no rule element, the elements in the graph | `bookRead` false, the code's 10, no numbers | 3 found, no numbers |
| No list, the assistant's twelve (kernel basis) | `bookRead` true, 12 numbered | 3 found, `notRun` numbered |
| No rulebook in the graph | `bookRead` false, the code's 10 | 3 found, no numbers |
| Firmware folder empty, rulebook in the graph | as the third row | as the third row |
| Firmware folder empty, no rulebook | as the fourth row | as the fourth row |
| Every statement failing, load through the graph | **200**, `bookRead` false, the code's 10 | 500 `failed`, the driver's message |

`rules check-brain` answered 500 on the Cypher fake in the first six rows, at a `SHOW` statement that engine can't read. Its code is not in the diff, it calls neither `rulebook()` nor `inOrder` (it passes `order: (rs) => rs` to `walk`), and its own suite passes. Over the failing graph it answered 500 `failed` at its own read.

## Findings

### Blocking

None.

### Non-blocking

1. **Medium. `lifecycle seed-firmware` runs its three rules in another order when the reader hasn't loaded, and the ADR doesn't say so.** `_seed.js`'s `rulesCheck` calls `X.judgeNodes`, which calls `inOrder`, which calls `rulebook()`. Lifecycle is not one of the four groups `callOperation` loads for. Decision 2 covers `leftOutOf` and says nothing of this second path.
   - Probe at the head, with no load: `inOrder` over the three names answers property-has-one-parent, set-has-a-parent, word-types-hold-concept-keys, which is the order by name. At the base the files gave 6, 11, 12: set-has-a-parent first.
   - `rulesCheck.first` is the first 20 findings by rule. With findings from two rules its order changes, and past 20 findings so does which ones are shown.
   - Which order an install gets depends on the process. A command run has no load. A server that answered a graph or rules operation earlier holds a snapshot of any age, and on a first install that snapshot is from before the rule elements were written.
   - No test fails either way: `seed-firmware-rules.test.js` passes, and a fresh install has no findings.

   **Fix:** `_seed.js` and `seed-firmware.js` are out of this story's reach, so write the path into Decision 2 beside `leftOutOf`, with what an install answers with no load. Add a test that calls `judgeNodes` over two rules with no load and holds the order the ADR then states. If the owner wants the old order kept, that is a ruling on `seed-firmware.js` calling `ensure`, which Out of scope leaves for later.

2. **Medium. `rules list-rules` answers 200 over a graph that can't be reached, and neither the ADR nor the description says so.** At the base the operation's own read failed and it answered 500. Now it reads nothing, `loadReader` catches the failed load, and the answer is `bookRead: false` with the code's ten rules, the same as a graph that holds no rule. The reader records `load-failed`, and the operation doesn't show it. After one good load, a later call over a dead graph answers the last rulebook with nothing to say it is old. ADR 0111's "Changes an answer?" lists neither. No test runs `list-rules` over a failing graph; GN13 covers `list-elements` and `export nostr`. **Fix:** name the case in Decision 4 and in the description's sentence on `bookRead` (it lists "holds none" and "no SBA key" today), and add one harness case with `firmwareLoad: 'through-graph'` and `failures.unreachable` that holds the answer.

3. **Low. AC4's "the rules run in the order of the graph's numbers" is held only by BR1, with `reader.graphRules` replaced.** Mutation X4 makes `inOrder` ignore the numbers. The new suite passes with it, all 30 tests, and BR1 alone fails. RB13 and RB14 assert `notRun`'s order, which `coverageOf` sorts for itself. The replacement in BR1 works because `rulebook()` asks the reader at each call, so it hides no code of `_rules.js`. What it leaves unrun is the load: a rule's number going from an element through `rulesOf` and `rulebook()` to the order of the violations. **Fix:** in RB14's graph, give set-has-a-parent a number above word-types-hold-concept-keys', ask for both, and assert the order of `violations`. BR1 can then load the reader as BR10 does, or stay.

4. **Low. Five of Decision 1's field rules have no test.** These survive:
   - R8: the node's name used untrimmed;
   - R10: a `graphRule.number` that is no integer passed through;
   - R11: a `graphRule.status` that is no string passed through;
   - R22: a `graphRule` section that is a string or a number taken as readable;
   - R23: an empty `graphRule.name` taken as the name.

   RB7's unreadable cases are all whole-JSON faults (`{`, `{"word":{}}`, `[1]`). **Fix:** one more element in RB7 with `graphRule: { name: '', number: '7', status: 3 }` under a node named with spaces around it, and one with `graphRule: 'x'`.

5. **Low. No test reads a rulebook that seed-firmware wrote.** Every suite seeds with `seedRulebook`, whose addresses (`39999:<ta>:rule-<name>`) and JSON are the helper's own. The claim that the installed list names each rule element rests on Context 5. The probe holds it: after a real install on the Cypher fake, `list-rules` answers `bookRead: true` and twelve rules numbered 1 to 12, `check` answers numbered `notRun`, and the reader has no problem. **Fix:** add those three assertions to a seed-firmware suite, or as one RB test over `seedFirmwareFixtures.js`'s `runSeed`.

6. **Low. A scenario's own `rulebook: 'graph'` is never used.** Mutation H3 drops `currentScenario.rulebook` and survives the three suites it ran against. Every caller passes the option on the spec. The harness's header and the test plan both offer it per scenario. **Fix:** use it once per scenario, in RB22's second run for instance, or take it out of the harness.

7. **Low. The rebase onto staging conflicts in one comment and breaks nothing.** `git merge-tree` with `origin/staging` (`35e6e8b03`, seventeen slugs) reports one conflict, in the header of `test/operations/installed-firmware.test.js`: this story reworded IF4's line, and staging reworded IF2's and IF3's beside it. Keep both. No added line of code or test in this story counts the kernel's slugs. Over the merged tree, with seventeen, these passed: `rulebook-from-graph` (29, RB24 skipped for want of a git checkout), `firmware-files-readers` 6, `list-rules` 8, `check-not-run` 8, `graph-fake` 36, `names-from-reader` 18, `check-by-rule` 16, `help-matches-answers` 23.

8. **Low. One sentence of `list-rules`' description still names the file.** It opens "Answers each rule of the rulebook, `docs/GRAPH_RULES.md`, by number". The fourth paragraph now says the rules come from the graph. An owner's own rule element is answered too, and it is in no file. **Fix:** say the rulebook the graph holds, which firmware makes from `docs/GRAPH_RULES.md`.

### Left

1. **Survivors that change nothing a caller can see.**
   - R16: the rule's JSON kept without a copy. The snapshot freezes it either way.
   - R18: `graphRules()` answering the snapshot's own frozen array. RB3 passes a throw on purpose.
   - R20: of two rows for one element, the first kept. An element has one json tag.
   - T6: `firmwareTypes()` without its alias check. The reader answers no type without an alias.
2. **L7 and C2 are words.** The description's sentence on an unreadable element, and "holds twelve" in `rules check`'s. No test reads either, and RB25 holds the phrases AC11 names.
3. **The RB tests run in child processes.** The plan had them in process, clearing `require.cache`. A child per test gives each a reader that has never loaded, which is what RB1, RB12, RB17 and RT1 need, and RB10 and RT2 run several loads inside one child for the "no copy is kept" cases. Nothing is hidden by it.
4. **`externalCliServer.js` answers the default twelve.** It is needed: mutation E1 takes it out and XR1 in `rules-agent-through-cli.test.js` fails. It matches the operations harness's rule word for word.
5. **The four unplanned test edits are right.**
   - IS11 held that `list-rules.js` requires `element-sync`; it now holds that it doesn't.
   - `installed-firmware.test.js`'s counts go from two statements to three in IF4, IF5, IF13 and IF13b.
   - GF1 compares three statements over its four states.
   - BR1 is finding 3.
6. **A list that names no rule element gives an empty rulebook,** though the elements are in the graph (the table's second row). That is Decision 1 as written, and the test plan says it. `basis()` treats a list with no header of the assistant's as no list (story 96); the rulebook doesn't. seed-firmware always names them, so no instance is in that state today.
7. **RB24 depends on a `staging` ref** and skips without one, as the plan says. Its diff is against the merge base with staging, so it covers every story stacked under this one too.
8. **Mutation coverage by suite.** R1 to R10 ran against seven suites. The rest ran against the three or four most likely to catch them, since the machine was under heavy load from other runs. A survivor among them could be killed by a suite that wasn't run; none of the twelve touches code another suite reads.

## Mutations

50 run, 38 killed, 12 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| `installedFirmware.js`: F3, `rulesOf`, the snapshot, `graphRules()` | R1 to R23, R26 | 24 | 16 | R8, R10, R11, R16, R18, R20, R22, R23 |
| `_rules.js`: `rulebook()`, `inOrder` | X1 to X5 | 5 | 5 | |
| `list-rules.js`: `run`, `listed`, the schema, the description | L1 to L7 | 7 | 6 | L7 |
| `check.js`: the description | C1, C2 | 2 | 1 | C2 |
| `relationship-type-allowed.js`: `firmwareTypes`, `declaredTypes`, `conceptHandle` | T1, T3 to T8 | 7 | 6 | T6 |
| Test helpers: harness, CLI server, `RULES` | H1 to H3, E1, G1 | 5 | 4 | H3 |

| Id | Mutation | Result | First test to fail |
|---|---|---|---|
| R1 | F3 reads the relationship-type concept's handle | killed | RB2 |
| R2 | F3 drops its `name` column | killed | RB2 |
| R3 | F3 walks no set below the superset | killed | RB4 |
| R4 | with no list, any author's element counts | killed | RB4 |
| R5 | the list ignored, the assistant's elements always | killed | RB5 |
| R6 | of two with one name, the higher address used | killed | RB8 |
| R7 | the node's name before `graphRule.name` | killed | RB8a |
| R8 | the node's name not trimmed | survived | |
| R9 | an element with no name kept | killed | RB7 |
| R10 | a number that is no integer passed through | survived | |
| R11 | a status that is no string passed through | survived | |
| R12 | `unreadable-rule` under another code | killed | RB7 |
| R13 | `duplicate-rule` only from three elements up | killed | RB8 |
| R14 | `duplicate-rule`'s message names one address | killed | RB8 |
| R15 | `graphRules()` by name, descending | killed | RB2 |
| R16 | a rule's JSON kept without a copy | survived | |
| R17 | the snapshot's rules not frozen | killed | RB3 |
| R18 | `graphRules()` answers the snapshot's own array | survived | |
| R19 | the rulebook's problems dropped | killed | RB7 |
| R20 | of two rows for one element, the first kept | survived | |
| R21 | an unreadable element left out, name or not | killed | RB7 |
| R22 | a `graphRule` that is no object taken as readable | survived | |
| R23 | an empty `graphRule.name` taken as the name | survived | |
| R26 | `unreadable-rule`'s message names no address | killed | RB7 |
| X1 | `rulebook()` drops `status` | killed | RB10 |
| X2 | `rulebook()` answers the reader's entries whole | killed | RB10 |
| X3 | `rulebook()` keeps its first non-empty answer | killed | RB10 |
| X4 | `inOrder` ignores the numbers | killed | BR1 (the new suite passes) |
| X5 | `rulebook()` throws before the first load | killed | RB10 |
| L1 | `bookRead` true for any entry, readable or not | killed | LR6 |
| L2 | `bookRead` true only when every entry is readable | killed | LR1 |
| L3 | each row has `installed: null` again | killed | RB16 |
| L4 | the schema requires `installed` again | killed | LR8 |
| L5 | the description without "graph-rule concept" | killed | RB25 |
| L6 | `run` reads `_rules.js`'s `rulebook()`, which has no JSON | killed | RB16 |
| L7 | the description's sentence on an unreadable element gone | survived | |
| C1 | `check`'s description without "graph-rule concept" | killed | RB25 |
| C2 | `check`'s description says eleven | survived | |
| T1 | `firmwareTypes()` keeps its first answer | killed | RT2 |
| T3 | `declaredTypes` walks the kernel's names, written out | killed | RT2 |
| T4 | `conceptHandle` asks for another concept | killed | RT1 |
| T5 | `conceptHandle` builds the address itself | killed | RT3 |
| T6 | `firmwareTypes()` takes a type with no alias | survived | |
| T7 | `declaredTypes` swaps PROP and TERM | killed | RT1 |
| T8 | only the class-thread types reserved | killed | RT1 |
| H1 | the harness's twelve replace a rulebook the graph holds | killed | RB23 |
| H2 | the harness ignores `rulebook: 'graph'` | killed | RB15 |
| H3 | a scenario's own `rulebook` ignored | survived | |
| E1 | the CLI server answers no default rulebook | killed | XR1 |
| G1 | the helper's `RULES` gives rule 9 as enforced | killed | CR6 |

Survivors by finding: R8, R10, R11, R22 and R23 are finding 4. H3 is finding 6. R16, R18, R20 and T6 are Left 1. L7 and C2 are Left 2. X4 is killed, and finding 3 is about where.

## Verdict

**PASS WITH FIXES**

The rulebook comes from the graph as the nine decisions say, the protected rule has the three ruled edits and its messages are untouched, and the stash lost nothing. Findings 1 and 2 are answers that changed without the ADR naming them: each needs a paragraph in the ADR and a test, and finding 1 may need the owner's word on the order an install runs its rules in. Findings 3 to 6 are tests. Finding 7 is a note for the rebase, and finding 8 is one sentence.

## After the fixes

- [ ] Findings 1 to 8 settled, story `**Status:**` set to `Done` in the same commit.
