# Review: Story 91, one schema judge for each call of `graph list-misfits`

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...15e214699` (the story's five commits).

## Quality gates

- [x] `test/operations/graph/one-judge-a-call.test.js`: 16 passed, 0 failed. `test/operations/graph/list-misfits.test.js`: 25 passed. `test/operations/graph/list-misfits-whole-graph.test.js`: 33 passed. `describe-node-fits.test.js`: 14 passed. `describe-node.test.js`: 18 passed.
- [ ] `node test/operations.test.js` in full: started on a clone of the branch and still running when this was written. Its first 120 suites, 1,711 tests, passed with no failure. The pull request's CI runs it whole.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0091, both rules under `src/operations/rules/`, `judgeOver`, `schemaOf`, `findingsOf`, `E.check`, `walkAll` and `fold`, and review 78.
- [x] 46 mutation runs on six clones of the branch in a scratch folder, each file put back with `git checkout` after its run. Section Mutations lists them. The worktree was never changed.
- [x] Three probes outside the suites, over the story's seed, on the branch and on the base's code (`7c0a5a298`). They are named in the findings that use them.
- [ ] Nothing was run against Neo4j by the reviewer. ADR 0091's Measured is the builder's. Its numbers were checked against each other.

## Spec and ADR adherence

- [x] **AC1, AC2. One judge a call.** `walk` makes one `callJudge(read)` before its loop (`_misfits.js:208`) and `walkAll` one beside the sorting's judge (`_allMisfits.js:136`). OJ1 to OJ4 hold the counts. A judge made for each chunk fails OJ4 (M1) or OJ1 to OJ3 (A1).
- [x] **AC3. Never across calls.** The store lives in a `WeakMap` whose only key is the function `sharing` answered (`_schemas.js:301`, `:309`), and that function is held by `callJudge`'s closure alone. Nine mutants that keep a judge, a store or a fields map past a call are all killed (S2, S3, S4, S11, S12, S16, M2, M16, M19, A8). `judgePairs(read, pairs)` makes a new judge whatever it is given: M3, M7 and M23 fail OJ6.
- [x] **AC4. Every answer as today.** OJ7 and OJ8 compare one chunk with chunks of two and each pair alone. The one changed assertion is LW24's, as Decision 1 says.
- [x] **AC5. A change while a call runs.** Probe P2: gadget's schema node unlinked at the second JSON read of gadget's walk. The base refuses `no-schema` after two schema reads. The branch answers the unchanged pass's counts with one schema read. Unlinked or broken at the first JSON read, both refuse `no-schema`. A read that throws isn't kept (S8, E3, E12, S22 killed by OJ11).
- [x] **AC6. `graph describe-node`.** `describe-node.js` is not in the diff. It calls `judgePairs(read, pairs)` at `:450`, which now makes one judge and uses it once: one schema read and one fields read for each listed concept, as OJ12 counts.
- [x] **AC7. The rules.** `git diff --stat origin/staging...HEAD -- src/operations/rules/` is empty. Each rule hands its `read` on untouched: rule 7 to `X.judge(read)`, `F.conceptsOfNodes` and its own E4 read; rule 10 to `E.enumeratedFieldsOf`, `R.resolvePov` and `E.check`. Only the first and the fourth look for a store. `E.check` reads the fields it is given and changes none of them (`_enumerations.js:322` on), so a list kept across chunks stays as read. Under `src/`, `sharing(` is called at `_misfits.js:77` and nowhere else.
- [x] **AC8. The bounds.** Untouched. OJ16 and the older LM and LW16 runs hold the stops.
- [x] **AC9. Measured adds up.** At `limit` 200 the base's 19,059 reads less 10,729 and 8,276 leave 54, and the branch's 7,409 less 4,904 and 2,451 leave 54. At `limit` 50 both leave 78. Each rule loses the same number of reads: 5,825 at 200 and 2,285 at 50. The three calls sum to the pass on both rows. 117,318 nodes and the 2,026 that 1,013 schema nodes and their tags add are the 119,344 stated. The base, `7c0a5a298`, holds only the story's three documents, so its code is `origin/staging`'s.
- [x] **AC10. A read.** No write, no signing; LW23 passes as it is.
- [x] **Hard rules.** `git diff --stat` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md` and `catalog/lifecycle/_seed.js` is empty. No person's name, task id, instance name or absolute path is in the added lines or in the five commit messages.

**The ADR.** It is right, within the rule that nothing under `src/operations/rules/` may change. Decision 1's factory keeps the judge a named object from the walk down to `findingsOf`, and the ADR says plainly that the last hop rides on which function a rule was handed. Its three safeguards hold in the code, and the second is tested (OJ6). The first, that only `callJudge` calls `sharing`, has no test (finding 1). Decision 2 changes no answer and leaves the larger saving to the owner of ADR 0078, with figures to weigh it by. Decision 3 trades a mixed answer for one that is whole and up to 20 seconds old, which fits a read that is bounded by that clock. Decision 5 is right to keep nothing between calls.

## Findings

### Blocking

None. No answer was found wrong, and no call was made to throw.

### Non-blocking

1. **Medium. OJ15 compares `src/operations/rules/` with a pinned commit.** `one-judge-a-call.test.js:49`, `:593` to `:595`. `BASE` is a merge commit of `origin/staging`. The test passes today and in CI, which checks out the full history. It fails the first time anyone changes a file under `src/operations/rules/` for any reason, and it fails wherever `git` or that commit is missing. That the story changed no rule is a fact about this diff, and the review and the pull request hold it. Fix: drop `BASE` and the `git diff`, and hold the intent in the source, with three checks. Every file under `src/operations/rules/` names neither `sharing` nor `sharedOf` (today's check, widened from two files to the folder). Each of the two rules' `violations` takes two arguments (`violations.length === 2`), so a third can't arrive unseen. Under `src/`, `sharing(` is called in `_misfits.js` alone, and `sharedOf(` in `_schemas.js` and `_enumerations.js` alone: Decision 1's first safeguard, which nothing holds today. OJ14 already holds that both rules answer over a shared read as over a plain one.

2. **Low. The check dropped from OJ10 hides a difference that is older than this story, and it should be filed.** `_allMisfits.js:201`, `:231` and `:232`; `_misfits.js:132`. Probe P1: gadget's schema made one that doesn't compile at the walk's first JSON read. As one chunk, Firmware No Json is named `no-json` and firmware's `notJudged.noJson` is 1. As chunks of two or of three it is passed over and the count is 0. The base's code gives the same two answers, so the builder was right to drop the check and this story changes nothing here. The cause: `judgePairs` answers `no-json` before rule 7 runs, so that pair never comes back `no-schema`, and `fold` counts the node though its only concept was unsorted in the same chunk. In a later chunk the concept is no longer usable and the node has no pair. Review 78's finding 5 noted the one-chunk half. It needs a schema to break inside a call, so it is small. The fix, for a story of its own since it changes an answer: after the `unsort` loop, treat the entries of a concept that is no longer `usable` as `no-schema` before `fold`, so the node is passed over in that chunk as in the next. For this story: one sentence in the test plan's OJ10 line saying why it makes no one-chunk comparison.

3. **Low. AC5 names the fields, and no test changes them inside a call.** OJ9 (`one-judge-a-call.test.js:506`) changes the schema only. The fields are held by counts: E4 and E5, which read them again, fail OJ2, OJ4 and OJ14. The test that would hold AC5 for them: over ENUM, bot's `ENUMERATES` link removed at the second JSON read of bot's walk; the call answers as the unchanged pass does, and the next call names no value of that field.

4. **Low. `judgeChunk`'s search for `no-schema` has no test of a row other than the first.** `_misfits.js:165`. M12 looks at the first row only and all three suites pass. The line is older than the story; the function is one the story changed. The test that kills it: gadget's walk with a `no-json` element first in its chunk and gadget's schema broken before the first pair, refused `no-schema`.

5. **Low. OJ1 tells a judging read from a sorting read by the stack.** `one-judge-a-call.test.js:98`. The mark is whether `new Error().stack` holds `element-fits-schema`, which leans on V8's async stack traces and on the rule's file name. It works today. A mark that needs neither: a schema read before the chunk's JSON read is the sorting's, and one after it is the judging's or `unsort`'s.

6. **Low. Measured gives the heap between passes only.** ADR 0091, Measured, last paragraph; `scripts/measure/list-misfits/measure.js:22`, `:51`, `:86`. AC9 asks for the heap, and the ADR says the heap inside a call was not read. That is the figure Decision 4 is about, since a judge is gone by the time a pass ends. Fix: keep the largest `heapUsed` seen in the read wrapper and report it for each pass. One more sentence would help a reader of the table: the base's slowest call, 21.1 s, is over the 20 s bound and stopped `page-full`, because the bound is looked at between reads (ADR 0078, The bounds).

7. **Low. The measurement's steps run once, and the README doesn't say so.** `scripts/measure/list-misfits/gen.js:68`, `:105`, `:120`. `gen.js base` run twice makes every header and element twice. `gen.js filler` run when no user is needed builds its follow rows from an empty list. The line `expected filler` prints shape A's figures whatever shape the graph has. Fix: one sentence in the README, "each step runs once, on a new container", and print no `expected` line for `filler`.

### Left

1. **The scripts are safe to commit.** Every path comes from `__dirname`, the system's temp folder or the environment. The keys are the suites' repeated bytes. The password line in the conf is a placeholder for a container with auth off, published on 127.0.0.1 only. No instance and no person is named. The README's steps, defaults and outputs match the four scripts.
2. **The ADR's line numbers in Context are the base's.** `_misfits.js:73`, `:114`, `:137`, `_allMisfits.js:130`, `:147`, `:191` and `_schemas.js:284`, `:342` were checked against `7c0a5a298` and are right there. Context 10's `_rules.js:104` is `src/operations/catalog/rules/_rules.js:104`.
3. **The branch's name.** The diff and its commit messages hold no task id. The branch's name does, and a merge commit takes the branch's name into its message, as earlier merges on `origin/staging` did. That is outside the diff. If the rule covers merge commits, rename the branch before the pull request or squash on merge.
4. **Three survivors change no answer.** S7 and M8 read through the shared function where the code reads through the plain one, which is the same read. S14 makes the store's map a `Map`, which only keeps stores alive. E13 empties the fields store on a failed read, which costs reads and nothing else. No test is asked for them.

## Mutations

46 mutations of the four changed files, each run against `one-judge-a-call.test.js` (OJ), `list-misfits.test.js` (LM) and `list-misfits-whole-graph.test.js` (LW), all three every time. Killed: 41. Survived: 5, four of them changing no answer.

| Id | File | Mutation | Result | Failing tests |
|---|---|---|---|---|
| S1 | `_schemas.js` | `Sch.judge` ignores the store | killed | OJ1, OJ3, OJ4, OJ9, OJ13, OJ14, OJ16 |
| S2 | `_schemas.js` | `sharing` files one store for every function it makes | killed | OJ4 to OJ6, OJ9 to OJ14, LW29 |
| S3 | `_schemas.js` | `sharing` files the store on the plain `read` as well | killed | OJ13, OJ14 |
| S4 | `_schemas.js` | `sharing` answers the plain `read` itself, the store filed on it | killed | OJ13, OJ14 |
| S5 | `_schemas.js` | the shared function drops its parameters | killed | 15 of OJ, 19 of LM, 30 of LW |
| S6 | `_schemas.js` | `sharedOf` always answers null | killed | OJ1 to OJ4, OJ9, OJ13, OJ14, OJ16 |
| S7 | `_schemas.js` | the store's judge reads through the shared function | survived | equivalent |
| S8 | `_schemas.js` | `judgeOver` keeps a schema read that failed | killed | OJ11 |
| S9 | `_schemas.js` | `judgeOver`'s memory keyed on nothing | killed | 10 of OJ, LM7, LM11, LM22, 26 of LW |
| S10 | `_schemas.js` | `judgeOver` keeps nothing | killed | OJ1, OJ4, OJ6, OJ9, OJ10, OJ14 |
| S11 | `_schemas.js` | one fields map for every store | killed | OJ4, OJ6, OJ11, OJ12, OJ14 |
| S12 | `_schemas.js` | one schema judge for every store | killed | OJ4 to OJ6, OJ9 to OJ14, LW29 |
| S14 | `_schemas.js` | `SHARED` a `Map` | survived | memory only |
| S16 | `_schemas.js` | `sharedOf` makes a store for any function asked about (option C) | killed | OJ13, OJ14 |
| S17 | `_schemas.js` | `Sch.judge` answers the store's judge the first time only | killed | OJ1, OJ3, OJ4, OJ9, OJ13, OJ14, OJ16 |
| S22 | `_schemas.js` | the shared function answers `[]` for a read that throws | killed | OJ11 |
| E1 | `_enumerations.js` | `enumeratedFieldsOf` ignores the store | killed | OJ2, OJ4, OJ14 |
| E2 | `_enumerations.js` | the fields memory keyed on nothing | killed | OJ2, OJ11, OJ12, LW7, LW18 |
| E3 | `_enumerations.js` | a fields read that failed is kept | killed | OJ11 |
| E4 | `_enumerations.js` | the store written and never used | killed | OJ2, OJ4, OJ14 |
| E5 | `_enumerations.js` | a concept's fields dropped from the store once read | killed | OJ2, OJ4, OJ14 |
| E7 | `_enumerations.js` | the second ask of a concept answers no fields | killed | OJ7, OJ14 |
| E12 | `_enumerations.js` | a fields read that throws answers `[]` over a shared read | killed | OJ11 |
| E13 | `_enumerations.js` | a failed fields read empties the whole store | survived | reads only |
| M1 | `_misfits.js` | `walk` makes a judge for each chunk | killed | OJ4, OJ9, OJ16 |
| M2 | `_misfits.js` | `callJudge` keeps its shared function at module level | killed | OJ4 to OJ6, OJ9 to OJ12, LW29 |
| M3 | `_misfits.js` | `callJudge` takes the store of the `read` it is given | killed | OJ6 |
| M4 | `_misfits.js` | `callJudge` hands the plain `read` to both rules | killed | OJ1 to OJ4, OJ6, OJ9, OJ16 |
| M5 | `_misfits.js` | rule 10 handed the plain `read` | killed | OJ2, OJ4, OJ6 |
| M6 | `_misfits.js` | rule 7 handed the plain `read` | killed | OJ1, OJ3, OJ4, OJ6, OJ9, OJ16 |
| M7 | `_misfits.js` | `judgePairs(read, pairs)` reuses its last judge for that `read` | killed | OJ6 |
| M8 | `_misfits.js` | the nodes' JSON read through the shared function | survived | equivalent |
| M9 | `_misfits.js` | each node's JSON view kept at module level | killed | LW30 |
| M10 | `_misfits.js` | the judge answers a batch's entries again with the next | killed | OJ7, OJ11, LM17 |
| M11 | `_misfits.js` | `judgeChunk` no longer refuses `no-schema` | killed | OJ9 |
| M12 | `_misfits.js` | `judgeChunk` looks for `no-schema` on the first row only | survived | finding 4 |
| M14 | `_misfits.js` | a new shared function for each batch | killed | OJ1 to OJ4, OJ9, OJ16 |
| M16 | `_misfits.js` | `callJudge` keeps one judge for each `read` it has seen | killed | OJ4, OJ5, OJ6, OJ9 |
| M19 | `_misfits.js` | `walk` keeps its judge at module level | killed | OJ5, OJ9 |
| M23 | `_misfits.js` | `judgePairs(read, pairs)` shares by its argument (option D) | killed | OJ6 |
| A1 | `_allMisfits.js` | `walkAll` makes a judge for each chunk | killed | OJ1, OJ2, OJ3, OJ16 |
| A2 | `_allMisfits.js`, `_misfits.js` | one judge for the sorting and the judging | killed | OJ1, OJ3, OJ5, OJ10, OJ16, LW29 |
| A3 | `_allMisfits.js` | `unsort` never called | killed | OJ10, LW29 |
| A5 | `_allMisfits.js` | the sorting makes a judge for each concept | killed | OJ3, OJ16 |
| A8 | `_allMisfits.js` | `walkAll` keeps its pairs' judge at module level | killed | OJ5, OJ8, OJ10, LW29, LW30 |
| A9 | `_allMisfits.js` | `unsort` calls every changed concept broken | killed | LW29 |

The test plan's twenty targets are all among these and all killed, with two notes. Target 9, a node's JSON kept between chunks, changes nothing when kept for one judge, since a call handles a node once; kept at module level it is M9, which LW30 alone kills. Targets 3, 15 and option C (S3, S4, S16) are killed by OJ13 and OJ14, which look at the store, and by neither OJ5 nor OJ6: in those mutants the walks still make a new store each call, and only the sorting's judge goes stale, which a new required field doesn't show.

## Verdict

**PASS WITH FIXES**

The code does what ADR 0091 decides, and the ADR is right for the rule it works under. Both walks judge a call with one judge, nothing outlives a call, `judgePairs(read, pairs)` and `graph describe-node` read as before, and both rules are untouched and answer the same over the shared `read`. 41 of 46 mutants are killed, and no survivor gives a wrong answer that this story introduced.

Before the story is Done:

- Finding 1: OJ15 stops comparing with a pinned commit and holds the three source checks.

Findings 2 to 7 can follow: one follow-up to file for the `no-json` node of a concept unsorted in its chunk, two tests, one sturdier mark, one more heap figure and two README sentences.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once finding 1 is closed.

## Fixes

| Finding | Commits | What changed |
|---|---|---|
| 1, OJ15 against a pinned commit | `91837c8bc` | `BASE` and the `git diff` are gone. OJ15 holds that no file under `src/operations/rules/` names `sharing` or `sharedOf`, that both rules' `violations.length === 2`, and that under `src/` only `_misfits.js` calls `sharing(` and only `_schemas.js` and `_enumerations.js` call `sharedOf(`, comments left out. |
| 2, the `no-json` node of a concept unsorted in its chunk | `91837c8bc`, `00f784645` | Not fixed here, since it changes an answer and is older than the story. ADR 0091's open question 3 records it with the review's fix; the test plan's OJ10 line says why OJ10 makes no one-chunk comparison. |
| 3, fields changed inside a call | `91837c8bc` | OJ17: over ENUM, every `ENUMERATES` removed at the second JSON read of bot's walk. The call answers as the unchanged pass does, rule 10's findings included; the next call finds none for those fields. Fails with `enumeratedFieldsOf` ignoring the store (E1). |
| 4, `judgeChunk` past the first row | `91837c8bc` | OJ18: gadget's walk carried on from just before Firmware No Json, so the chunk's first row has no JSON, gadget's schema broken: refused `no-schema`. Fails under M12. |
| 5, the judging mark by stack | `91837c8bc` | A schema read is marked by where it falls in its chunk: after the JSON read and before the first fields read it is the judging's; after the page read, the sorting's; after the fields reads, `unsort`'s. No stack is read, and `Error.stackTraceLimit` is no longer set. |
| 6, the heap inside a call | `00f784645` | Not measured; Measured says so and why it is bounded: one compiled schema and one fields list per usable concept judged, at most the graph's 1,157 headers, beside the sorting's compiled schemas that each call already held, for at most one chunk past 20 seconds. Measured also says why the base's 21.1 s call stopped `page-full`. The largest in-call `heapUsed` was not added, since no Neo4j run was made for this round. |
| 7, the steps run once | `00f784645` | The README says each step runs once, on a new container, and how to repeat `measure.js` for a spread. `gen.js filler` prints no `expected` line. |

The left notes need no change. The branch name in a merge commit is for whoever opens the pull request.
