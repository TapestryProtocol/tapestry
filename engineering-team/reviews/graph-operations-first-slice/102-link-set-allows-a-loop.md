# Review: Story 102, link-set allows a loop, and unlink-set locks the path it relies on

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11
**Diff:** `git diff 865349391...1b3388e1c` (the story's three commits: `763935aac` the design, `48d6b29b6` the failing tests, `1b3388e1c` the code). `865349391` is staging, which the branch was rebased on and which holds stories 101, 103 and 105.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] The two new suites, on the build: `test/operations/graph/loops.test.js` 25 passed, 0 failed; `test/operations/graph/loops-sweep.test.js` 24 passed.
- [x] The suites the story changed or leans on, each run alone with `node`, all passing: `link-set` 32, `unlink-set` 21, `sets-reached` 25, `sets-agent-through-cli` 1, `create-set` 35, `create-element` 41, `add-to-concept` 60, `remove-from-concept` 36, `move-element` 44, `list-misfits` 25, `list-misfits-whole-graph` 33, `list-misfits-agent-through-cli` 1, `search` 34, `enumerate` 31, `unenumerate` 17, `walk` 32, `describe-concept` 21, `describe-node` 18, `describe-node-fits` 14, `list-sets` 14, `delete-set` 31, `delete-concept` 57, `slug-may-repeat` 42, `names-from-reader` 18, `graph-fake` 35, `help-matches-answers` 23, `firmware-set-links` 17; under `rules/`, `class-thread-acyclic` 10, `check-brain` 66, `check` 11, `enumerated-value-allowed` 17, `list-rules` 8, `check-not-run` 8, `check-retired` 9, `word-types-hold-concept-keys` 10.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. The story's status is still In progress, so the lint may report L1 once this file is in. The status is left for whoever closes the story.
- [x] The new and changed suites fail without the build. On a copy of the tests commit `48d6b29b6`, 23 of `loops`' 25 fail (LP20 and LP23, two guards, pass), all 24 of the sweep, 8 of `link-set` (LS8, LS9, LS10, LS19, LS25, LS26, LS30, LS31), X3 of `sets-agent-through-cli`, RS1 of `sets-reached`, and HM19 and HM20 of `help-matches-answers`. These are the counts the story's Notes give.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0102 and the three amendments, and the code the change calls or races: `S.ancestors`, `S.isAbove`, `S.chain`, `S.lockNodes`, `S.firmwarePrunes` and `S.firmwareLoops` in `_sets.js`, the prune in `src/firmware/install.js:838-895`, `graph.js`'s write path, and the locks of `delete-set.js` and `delete-concept.js`.
- [x] The firmware specification's engine was run again over the fourteen cases of ADR 0102's Context 3. Each answer is the one the ADR's table records: R1, R6 and R10 on L8, R6 on three nodes of L9, nothing on the other twelve.
- [x] 90 mutations on a copy of the tree in a scratch folder, one suite at a time, each file put back after its run and the copy compared with the worktree at the end. Section Mutations lists them. The worktree was never changed.
- [x] Seven probes outside the suites, named in the findings and notes that use them.
- [x] After every run `~/.tapestry/lmdb` didn't exist.
- [ ] Nothing was run against Neo4j here. The trial's saved output was read against the ADR (see AC14 and the trial below).

## Spec and ADR adherence

- [x] **AC1.** `guards: []`, no `cycle` among the refusals, no refusal with `rule`. L01 (the guard back) fails 18 tests. `git diff --name-only` names nothing under `src/operations/rules/`.
- [x] **AC2, AC3.** `loopOf` walks up from `parent`, asks whether `set` is above it and answers the chain reversed, twelve named at most (`link-set.js`). L02 to L05, L12, L17 to L20 and L22 are killed. Where two shortest chains exist, which one `sets` names follows read order, and no test has such a pair.
- [ ] **AC4.** The note names the loop, what it means and the command. Two of its lines aren't held by a test (finding 9), and its last sentence is false for one case (finding 4).
- [x] **AC5, AC6.** LP5, LP10 and LS10 hold the concepts; the older refusals come in their order for a pair that would close a loop (LP16 to LP19).
- [x] **AC7, Decision 6.** Read against the prune. Pass 2 of the install takes every `HAS_ELEMENT` and every class-thread link out of a pruned superset that the manifest doesn't list, so a superset of that kind below itself loses, on a reinstall, what the loop brought it. `firmwareLoops` counts the pruned supersets at or above `parent` that are below themselves after the MERGE and weren't before it (`_sets.js:480`). That is: the superset is `set`, or `set` is above it. A firmware superset with no manifest, a loop that touches no firmware superset, and a firmware superset that was below itself before the call are all let through (S01, S04, L14 killed). A superset under itself is refused too, which is right: the prune takes that link out. The refusal is wider than the install on one side only: the install reads 10 and 12 levels and the refusal has no bound, so a loop longer than that is refused where the prune wouldn't reach it. That errs toward refusing. S02, S03, S05, L13, L15, L16 and L21 are killed.
- [x] **AC8.** `reachedBySuperset` answers `path` as the criterion says (S07, S08, S11, S12, S14 killed). "The same graph gives the same path" is held by no test (finding 9).
- [ ] **AC9.** The loop at `unlink-set.js:109-119` locks what the path holds that it hasn't locked, in tapestryKey order, and reads again. It can't spin: each round either locks one node more or ends, and the graph is finite. U01, U03 to U06 and U10 are killed. The order is held only on some runs (finding 1). What two calls do to each other is finding 3.
- [x] **AC10, AC11.** LP14 and LP15 run the race through `failures.meanwhile`, and LP11 to LP13 the undo.
- [ ] **AC12.** The sweep calls each operation of Decision 13's table and every call ends. Five of its checks would pass on a wrong answer (finding 7), and two rows of the table aren't what the code does (findings 5 and 8).
- [ ] **AC13.** SW24 fails for a new file with `[:${T.PROP}*`, for a new caller of `S.ancestors` or `S.reachedBySuperset`, and when a listed operation loses its call (W01, W05, W10, W11 killed). Five other shapes of a new reader pass it (finding 2).
- [x] **AC14.** Probe: the four old statements and the four new ones, over `cypherEngine.js`, on the seed, an acyclic copy and six loops: 13,382 asks a graph and no difference. Q01, Q04, Q08 and Q12, each old statement back, fail SW25. `neo/profile.js` runs the statements as the source has them. Its output wasn't saved, so the `PROFILE` figures under Measured rest on the ADR's word.
- [ ] **AC15.** True for a loop inside one concept and for L8 and L9. A loop of two concepts brings findings, which the criterion's sentence leaves out (finding 6).
- [x] **AC16.** H01 to H04, H06 and H08 are killed. No added line and no commit message names a task id or a person.
- [x] **AC17.** The diff names nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] **AC18.** ADR 0028 gains Amendment 5, ADR 0072 Amendment 1 and ADR 0101 Amendment 1, each pointing to ADR 0102.
- [x] **The Neo4j trial.** `delay150.json` and `delay0.json` (Neo4j 5.26.35) give the table in ADR 0102 and the figures in ADR 0101's Amendment 1: ten of ten runs ended by a deadlock and run again for the two add-to-concepts, for create-element beside add-to-concept and for the two move-elements; nine of ten for create-element beside remove-from-concept, the tenth with calls that didn't overlap; twenty of twenty for the two unlink-sets on Knot, one `unlinked` with `reached: true` and the other `not-empty`. No caller saw an error. The call run again answered 0.86 to 1.25 s after the start, the other in 36 to 113 ms. One sentence says each pair ran ten times, and the race ran twenty.
- [x] **unlink-set's reads and locks.** Probe over the fake: a set 1, 5 and 14 levels below its superset makes 2, 12 and 30 reads after the delete, 0, 2 and 2 lock statements, and locks 0, 4 and 13 nodes. That is 2(k + 1) reads and k - 1 nodes, as Measured has it.

## Findings

### Blocking

None. No answer was found wrong on a graph the fifteen rules allow, and no call was made to throw or to run without end.

### Non-blocking

1. **Medium. The order of unlink-set's locks is held on about half the runs.** `test/helpers/classThreadSeed.js:137`; `test/operations/graph/loops.test.js:401` (LP22) and `:443` (LP15). The seed gives each node a random tapestryKey on every run. LP22 and LP15 expect the locks on Mid and Top "in tapestryKey order", and the path is `[Mid, Top]`. When Mid's key happens to be the lower one, a build that locks the path nearest first passes; when Top's is, one that locks farthest first does. U08 and U09 were each run four or five times: each survived on some runs and failed LP22 and LP15 on others. **Fix:** give Low, Mid, Top and a fourth set between them fixed keys whose order differs from the path's order in both directions (for a path `[A, B, C]`, keys with B lowest and A highest), and assert the keys of the lock statement, in order.

2. **Medium. SW24 passes five kinds of new reader.** `test/operations/graph/loops-sweep.test.js:503-506`. Each was added to the scratch tree as a file of its own and the sweep still passed:
   - W02: a path whose relationship has a variable, `[r:${T.PROP}*0..]`. `VAR_PATH` wants `[:` or `[` straight before the type.
   - W03 and W04: a path with two types, `[:${T.PROP}|${T.TERM}*1..]` and the same with `TERM` first.
   - W07: the type read as `${rel().PROP}`. The pattern takes one word and a dot before `PROP`.
   - W06: a file that walks down a level at a time with `S.childrenOf`. `WALK_CALL` names three helpers.
   - W09: a listed file that gains a second, unpruned variable-length path. The test asks whether a file walks, and `_walk.js` did already.

   W08, the same path in a file under `src/lib`, also passes; the test reads `src/operations` alone. **Fix:** let `VAR_PATH` take an optional variable, a list of types and any expression that ends in `PROP`; add `childrenOf` and `conceptsReaching` to `WALK_CALL`; count the variable-length paths of each listed file and pin the count, so a second one fails; and say in the test's header what it can't see (a walk written with none of these).

3. **Medium. Two unlink-sets can deadlock on a plain chain, and the ADR says a loop.** `src/operations/catalog/graph/unlink-set.js:109-115`; ADR 0102 Option C's last sentence, Decision 10 and Consequences ("on a loop Neo4j may end one"). A call locks its own set first and the path after, in key order. Take Cats' superset over P, P over Q, Q over A, with A and Q each under one more parent. An unlink-set of A from its other parent holds A and asks for P and Q. An unlink-set of Q from its other parent holds Q and asks for P. When P's key is below Q's, the first holds P and waits for Q, and the second holds Q and waits for P. No loop is in that graph. The write path's retry covers it, as it covered the Knot race, so no wrong answer follows; the caller of one waits about a second. Read from the code; the trial has no run of it. A later round of locks is also out of key order with the round before it, by design. **Fix:** say in the ADR that any two unlink-sets whose locks cross can be ended and run again, loop or no loop, and add the chain pair to the trial, or say it wasn't tried.

4. **Low. The note says unlink-set takes the link out again, and for one case it won't.** `link-set.js:135`. Probe: Adrift A is over Ring A by an older route's link and reached by nothing else. `graph link-set` of Adrift A under Ring A answers `linked` with a loop of two, and the note names `graph unlink-set --set <Adrift A> --parent <Ring A>`. That call is refused `not-empty`: without the new link nothing reaches Adrift A. An unreached `set` is allowed since story 101, so the case is open to any caller. **Fix:** either word the note for it ("unless the link is what a superset reaches the set by") or leave the sentence out when `set` was unreached before the MERGE.

5. **Low. Decision 13's `graph delete-set` row and one Consequence are wrong for a set under itself.** ADR 0102 Decision 13 ("it holds a set, itself when it is under itself") and Consequences ("`graph delete-set` refuses each set of a loop"). Probe: an empty set under itself is deleted, and a dry run answers `would-delete`. delete-set doesn't count the link to itself. The story's Notes say so under SW15; the ADR still says the other. **Fix:** correct the two sentences.

6. **Low. `rules check-brain` does find something after a loop of two concepts.** AC15; Decision 13's `rules check-brain` row; `loops-sweep.test.js:334` (SW19). Probe: after the loop of bird's and fish's supersets, check-brain names `word-types-hold-concept-keys` on Robin, Nemo and Coral, each lacking the other concept's key. Decision 13 says as much in its `rules check` row. SW19 looks at sets alone, and SW20 doesn't assert these rows. **Fix:** AC15 and the row say "no finding on a set"; SW19 or SW20 asserts the three.

7. **Low. Five sweep checks that pass on a wrong answer.** `loops-sweep.test.js:234`: `links(graph(), 'Ring B', made.element.tapestryKey ? null : null) >= 0` is true whatever the graph holds. `:205`: `out.length <= 1` passes when Self's link isn't listed. SW9 asserts that cat "answers". SW5 compares counts and no key. `:290` and `:409` are `>= 0` guards that a later clause covers. **Fix:** assert the link from Ring B to the new element is one; `out.length === 1`; cat's placement; the keys.

8. **Low. `graph describe-node` lists a set's link to itself twice.** Decision 13's row says "once, among its outgoing relationships". The answer has it once under outgoing and once under incoming, which is what a link from a node to itself is. **Fix:** the row, and SW6 with it.

9. **Low. Lines no test holds.** Each survived on every run:
   - L10: the note's command with `set` and `parent` swapped. LP5 should read the two keys in order.
   - L11: no note for a set under itself. LP1 should read the note.
   - S09, S10, S13: the level's rows unsorted, the next level unsorted, the highest key as the top of two supersets at one level. AC8's "the same graph gives the same path" wants a set reached through two parents at one level, with fixed keys.
   - S06: `firmwareLoops`' answer unsorted. The refusal names the first.
   - H05, H07, H09: `firmware-prunes`' `when` without its loop clause; "the first ten" in `loop`'s description; `note`'s description without its loop sentence. LP24 reads link-set's description and not these three.
   - F06 and F08: `cypherEngine.js`'s new `EXISTS { … WITH … }` branch with its `WHERE` or its second `MATCH` ignored. The same change to `pathCypherFake.js` fails CE52 and SR19 (F07, F09). A case on `engine: 'cypher'` in `graph-fake.test.js` would hold the engine's.

10. **Nit. A comment in link-set says what isn't so.** `link-set.js:192`: "after it, every link would read as a loop through itself". The new link runs from `parent` down to `set`, so it adds nothing above `parent`, and the read answers the same after the MERGE. L06 moves the read there and every suite passes. The read may stay where it is. The comment should say why (one read fewer on a refusal), or go. The transaction also walks above `parent` five times, three before the MERGE and two after, where ADR 0102's Implementation notes spoke of sharing the walk.

11. **Nit. Small things in the words.** ADR 0102's trial paragraph says ten runs a pair, and the Knot race has twenty. `test/helpers/graphFake.js:122`'s text on `atLock` still says a transaction that wrote throws, which `after` now changes. The story's status is In progress with every criterion ticked.

### The story's Notes

- **Tests first.** The code was written before the tests were committed, and the commits are still apart: `48d6b29b6` changes tests and helpers and nothing under `src/`, `docs/` or `clients/`, and `1b3388e1c` changes no test. Run here on a copy of `48d6b29b6`, the suites fail with the counts the Notes give, each for the old `cycle` refusal, the missing `loop` or `path`, or the missing words. That is enough to show the tests fail without the build. It doesn't show they were written without sight of it, and the mutation run is the check on that: 26 of 90 survive, most of them for an order or a sentence. The sweep's 24 failures are one failure, its setup.
- **`graphFake.js`'s `meanwhile`.** The merged block (`:755-771`) keeps 103's `atLock` and `where` and 102's `wrote` and `after`: the committed graph takes `graph`, and the transaction goes on over `after` when it has written and over `graph` when it hasn't. It equals the builder's block before the rebase with 103's two lines added. F01 to F05 each fail LP14, LP15 or `slug-may-repeat`'s SR0, SR18 and SR19.
- **LP8, LP13, LS8 to LS10, SW16, SW18, SW19, SW21 to SW23, the seed, HM19:** sound. LP13's added case is the one that kills S03.
- **SW15:** finding 5.
- **SW24's two files with no operation:** sound, and part of finding 2's limit.
- **unlink-set's reads and locks counted on Neo4j:** the fake gives the same figures.

### Left

1. **Equivalent mutants.** L06 (finding 10). U07, the set itself not in `locked` at the start: the path never holds the set, since the walk back from the superset stops at it.
2. **Q03, Q05, Q06 and Q10** loosen a label or the header test in the four statements (any node the header points to, any node that points to the superset, no header asked, a walk that ends at any node). No seed has a node that tells them apart, and the statements before this story had the same tests unheld.
3. **Two link-sets at once that close a loop through a pruned superset** aren't seen by either. The ADR's Consequences say so.
4. **`loop.sets` when two shortest chains exist** follows read order. Sorting the level in `S.ancestors` would fix it; that helper isn't this story's.
5. **delete-concept locks its parts sorted** (`delete-concept.js:111`), another order that can cross unlink-set's. Same answer as finding 3.

## Mutations

Ids: L in `link-set.js`, S in `_sets.js`, U in `unlink-set.js`, Q in the four statements, W a new reader for SW24, H in the descriptions, the catalog and the skill, F in the three fakes. Each is one small change. L ran against `loops`, `link-set`, the sweep, `sets-reached`, `sets-agent-through-cli` and `help-matches-answers`; S and U against `loops`, `sets-reached`, `unlink-set`, `link-set` and the sweep; Q against the sweep and the suites of the operation it serves; W against the sweep; H against `loops`, `link-set` and `help-matches-answers`; F against `loops`, `slug-may-repeat`, `graph-fake`, the sweep, `enumerate`, `create-element`, `list-misfits` and `search`. A run stopped at the first suite that failed.

90 mutations. On the first run 64 were killed and 26 survived. Two of the 26, U08 and U09, fail on other runs (finding 1).

| Id | The change | Result | First tests that failed |
|---|---|---|---|
| L01 | the guard class-thread-acyclic declared again | killed | LP1 to LP6, 18 in all |
| L02 | a set under itself answers loop null | killed | LP1 |
| L03 | the chain given from parent up to set | killed | LP2 to LP6, LP10 |
| L04 | thirteen sets named | killed | LP6 |
| L05 | length counts the sets named | killed | LP6 |
| L06 | the loop read after the MERGE | survived | changes no answer (finding 10) |
| L07 | the note keeps its first sentence only | killed | LP5 |
| L08 | the loop sentence before the one on concepts | killed | LP5 |
| L09 | the note leaves out graph unlink-set | killed | LP2, LP5 |
| L10 | the note's command has set and parent swapped | survived | finding 9: LP5 |
| L11 | no note for a set under itself | survived | finding 9: LP1 |
| L12 | the repeat answers no loop field | killed | LP7 |
| L13 | a loop through a pruned firmware superset never refused | killed | LP9, LP13 |
| L14 | a superset below itself before the link counts too | killed | LP12 |
| L15 | the loop refusal under a code of its own | killed | LP9, LP13 |
| L16 | the loop refusal names no superset | killed | LP13 |
| L17 | loop not required in the result | killed | LP24 |
| L18 | loop declared not nullable | killed | LP24 |
| L19 | the sets between named without their names | killed | LP2 to LP6, LP10 |
| L20 | the loop read by walking up from set | killed | LP2 to LP6, LP10 |
| L21 | the loop refusal says nothing of a reinstall | killed | LP9 |
| L22 | a loop of two worded as a set under itself | killed | LP2 |
| S01 | firmwareLoops counts a firmware superset with no manifest | killed | LP4, LP5, LP11 |
| S02 | firmwareLoops looks at parent alone | killed | LP9, LP13 |
| S03 | firmwareLoops counts a superset only when it is set | killed | LP13 |
| S04 | firmwareLoops ignores before | killed | LP12 |
| S05 | firmwareLoops reads no node above parent as a superset | killed | LP9, LP13 |
| S06 | firmwareLoops answers in the order the walk met them | survived | finding 9 |
| S07 | the path given farthest first | killed | LP21 |
| S08 | the path holds the superset too | killed | LP21, LP22, LP23, LP15 |
| S09 | the level's rows taken in the order read | survived | finding 9: AC8 |
| S10 | the next level not sorted | survived | finding 9: AC8 |
| S11 | an unreached node answers an empty path | killed | LP21 |
| S12 | a parent kept with the last child it was found through | killed | LP21 |
| S13 | of two supersets at one level the highest key is the top | survived | finding 9: AC8 |
| S14 | the path stops one node short of the superset | killed | LP21, LP22, LP14, LP15 |
| U01 | the path is never locked | killed | LP22, LP14, LP15 |
| U02 | the locks taken in descending tapestryKey order | killed | LP22, LP15 |
| U03 | the reach not read again after the locks | killed | LP22, LP14, LP15 |
| U04 | one round of locks at most | killed | LP15 |
| U05 | each node locked by statements of its own | killed | LP22, LP15 |
| U06 | the first read of the reach is the one judged | killed | LP14 |
| U07 | the set itself not counted as locked | survived | changes no answer (Left 1) |
| U08 | the path locked nearest first | survived on 2 of 4 runs | finding 1: LP22, LP15 on the others |
| U09 | the path locked farthest first | survived on 3 of 5 runs | finding 1: LP22, LP15 on the others |
| U10 | only the nearest node of the path locked each round | killed | LP22, LP15 |
| Q01 | M.reaches counts every path again | killed | SW25 |
| Q02 | M.reaches leaves the superset itself out | killed | AT51 |
| Q03 | M.reaches walks from any node the header points to | survived | Left 2 |
| Q04 | reachedBy's one-MATCH EXISTS again | killed | SW25 |
| Q05 | reachedBy takes any node that points to the superset as a header | survived | Left 2 |
| Q06 | reachedBy asks for no header | survived | Left 2 |
| Q07 | reachedBy leaves out an element directly in a superset | killed | LW4 to LW7, 23 in all |
| Q08 | search's one-MATCH EXISTS again | killed | SW25 |
| Q09 | search's concept need not be the one over the superset found | killed | SR19 |
| Q10 | search's walk may end at a node that is no superset | survived | Left 2 |
| Q11 | search leaves out an element directly in the superset | killed | SR19 |
| Q12 | the enumeration reads' one-MATCH EXISTS again | killed | SW25 |
| Q13 | held when any node above holds the value | killed | CE52 |
| Q14 | held only for a value in a set below the superset | killed | EN4, EN7 |
| Q15 | held only for a value directly in the superset | killed | CE51 |
| W01 | a new file with `[:${T.PROP}*0..]` | killed | SW24 |
| W02 | a new file with `[r:${T.PROP}*0..]` | survived | finding 2: SW24 |
| W03 | a new file with `[:${T.PROP}\|${T.TERM}*1..]` | survived | finding 2: SW24 |
| W04 | a new file with `[:${T.TERM}\|${T.PROP}*1..]` | survived | finding 2: SW24 |
| W05 | a new file that calls S.ancestors | killed | SW24 |
| W06 | a new file that walks down with S.childrenOf | survived | finding 2: SW24 |
| W07 | a new file with `[:${rel().PROP}*0..]` | survived | finding 2: SW24 |
| W08 | a new file under src/lib with a variable-length path | survived | finding 2 |
| W09 | a listed file gains a second variable-length path | survived | finding 2: SW24 |
| W10 | the sweep's call of graph search taken out | killed | SW8, SW24 |
| W11 | a new file that calls reachedBySuperset under another name for `_sets.js` | killed | SW24 |
| H01 | link-set's description doesn't say a set may go under its own subset | killed | LP24 |
| H02 | the catalog's link-set row doesn't name loop | killed | LP25 |
| H03 | the skill doesn't name loop or graph unlink-set | killed | LP25 |
| H04 | unlink-set's description says nothing of a loop | killed | LP24 |
| H05 | firmware-prunes' `when` says nothing of a loop | survived | finding 9: LP24 |
| H06 | the catalog's unlink-set row says nothing of a loop | killed | LP25 |
| H07 | loop's description says the first ten are named | survived | finding 9: LP24 |
| H08 | the description says link-set refuses a cycle | killed | LP24 |
| H09 | note's description doesn't say what it holds for a loop | survived | finding 9: LP24 |
| F01 | meanwhile's `after` becomes the committed graph too | killed | LP14 |
| F02 | the transaction goes on over `graph`, not `after` | killed | LP14, LP15 |
| F03 | a transaction that wrote throws, `after` or not | killed | LP14, LP15 |
| F04 | `atLock` ignored | killed | SR0, SR18, SR19 |
| F05 | `at` ignored | killed | LP14, LP15 |
| F06 | the engine's EXISTS ignores the WHERE after WITH | survived | finding 9: `graph-fake.test.js` |
| F07 | the path fake's EXISTS ignores the WHERE after WITH | killed | CE52 |
| F08 | the engine's EXISTS ignores the MATCH after WITH | survived | finding 9: `graph-fake.test.js` |
| F09 | the path fake's EXISTS ignores the MATCH after WITH | killed | SR19 |

Of the 26 survivors, two change no answer (L06, U07), two are killed by chance (U08, U09, finding 1), seven are SW24's (finding 2), four are older than the story (Left 2), and eleven want a test or a sentence (finding 9).

## Verdict

**PASS WITH FIXES**

link-set runs no rule and links every loop the fifteen rules allow. The one loop it refuses is the one a firmware reinstall would empty, and the refusal reaches no further on the side that matters. The answer names the loop. unlink-set locks the path it relies on and reads again, the loop of locks ends, and the Knot race gives one `unlinked` and one `not-empty` in the fake and in the saved Neo4j runs. The four statements return the rows they returned, and each old one fails SW25. The engine's fourteen answers came out as the ADR records them. None of the six paths the epic may not change is in the diff.

Before the story is Done:

- Finding 1: fixed keys for the path's sets, so the lock order is held on every run.
- Finding 2: SW24's patterns and a pinned count, and its limits said.
- Finding 3: the ADR on a deadlock with no loop; the chain pair tried or named untried.
- Finding 4: the note's last sentence.
- Findings 5 and 6: Decision 13's two rows, the Consequence, AC15's sentence.

Findings 7 to 11 are tests and sentences. They can follow.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once findings 1 to 6 are closed as the Verdict lists them.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review. Four commits and the closing one: `73708c064` (the tests), `20bf4bdb3` (the code: the loop's note when the link is what reaches the set), `213df1351` (`graphFake.js`'s text on `atLock`), `58c87ca62` (ADR 0102, the story, the test plan, and the two runs on Neo4j saved under `engineering-team/audits/link-set-allows-a-loop/`), then the commit that adds this section and closes the story. `loops` has 27 tests and the sweep 26, all passing; `graph-fake` 36, `link-set` 32, `unlink-set` 21, `sets-reached` 25, `create-set` 35, `add-to-concept` 60, `remove-from-concept` 36, `move-element` 44, the three `list-misfits` suites, `search` 34, `enumerate` 31, `walk` 11, the six `describe-*` suites, `list-sets` 14, `delete-set` 31, `delete-concept` 57, `slug-may-repeat` 42, the 23 suites under `test/operations/rules/`, `help-matches-answers` 23 and `catalog-counts` 15 pass, each run alone; `scripts/harness-lint.sh` is clean with the story Done. The full gate was left to the branch's owner. Mutations on the fixed build, on a copy of the tree, each file put back after its run: L10 fails LP2, LP5 and LP26; L11 fails LP1; S06 fails LP27; S09 and S13 fail LP21; H05, H07 and H09 fail LP24; U08 and U09 fail LP22 and LP15; F06 and F08 fail F33; W02, W03, W04, W06, W07 and W09 fail SW24, and so does a new file that calls `conceptsReaching`. One more, the note's undo sentence kept for an unreached set, fails LP26. S10 still survives: while the rows of each level are sorted (S09), the next level comes out in key order without its own sort. W08 still passes, a limit SW24's header now states.

| Finding | Fix | Commits |
|---|---|---|
| 1 | Top, Mid, a new set Lower between Mid and Low, and Low have fixed keys in the order Mid, Top, Lower, Low. Cut from Cats, Low's path is Lower, Mid, Top, and the locks go Mid, Top, Lower, which is neither the path's order nor its reverse. LP22 and LP15 assert the lock statement's keys in that order; LP23 now cuts Low from Lower. | `73708c064` |
| 2 | SW24's path pattern takes an optional variable, a list of types and any expression ending in `PROP`; the walk calls add `childrenOf` (by its import, so `_properties.js`'s own `childrenOf` is left out) and `conceptsReaching`. Each listed file pins its count of variable-length paths. The test's header says what it can't see. It found three more readers, `create-set.js`, `describe-node.js` and `move-element.js`; they joined the list, and create-set got a sweep call (SW26), with the set concept's schema added to the sweep's seed for it. SW24b holds the patterns against W02 to W07. ADR 0102 Decision 16 says the same. | `73708c064`, `58c87ca62` |
| 3 | ADR 0102 Option C, Decision 10 and Consequences say any two unlink-sets whose locks cross can be ended and run again, loop or no loop. The chain pair was run on a fresh `neo4j:5.26` community container: with the first call ahead, the second was ended by `DeadlockDetected` and run again in all five runs, and both callers got `unlinked`; with equal waits or none, twenty runs, nothing was ended. The Measured section has the table and the saved output. The PROFILE run the review missed is saved beside it, and its `M.reaches` figures, lower than the build's by 227 hits on each case, replace the build's in the table, with the difference named. The trial paragraph says the Knot race ran twenty times. | `58c87ca62` |
| 4 | The code: when no superset reached `set` before the link, the note says so, names the unlink-set as refused until `set` is under another parent a superset reaches, and names `graph link-set` as the way on. link-set reads the reach before the MERGE only when the link closes a loop of two sets or more. LP26 probes the review's case. ADR 0102 Decision 4, AC4, the description and the note's schema say the same. | `73708c064`, `20bf4bdb3`, `58c87ca62` |
| 5 | The ADR was corrected; delete-set is sound. Decision 13's delete-set row and the Consequence say an empty set under itself is deleted, and a dry run answers `would-delete`; a loop of two sets or more is refused. | `58c87ca62` |
| 6 | The ADR and the story were corrected; check-brain is sound. AC15 and the row say no finding names a set, and that `word-types-hold-concept-keys` names the elements of a loop of two concepts. SW19 asserts those rows by key: Nemo and Coral for each concept. Robin left both concepts at SW14, so it isn't among them. | `73708c064`, `58c87ca62` |
| 7 | SW10 asserts one link from Ring B to the new element; SW6 one self-link out and one in; SW9 cat's placement, `under-none` with an empty chain; SW5 the elements by key. The two `>= 0` checks the review named are index lookups whose next clause holds the answer, and are left. | `73708c064` |
| 8 | The ADR was corrected; describe-node is sound. Decision 13's row says the self-link is listed once out and once in. SW6 asserts both. | `73708c064`, `58c87ca62` |
| 9 | LP1 reads the note; LP2 and LP5 read the command with `--set` and `--parent` in order; LP21 adds Low under Ring A and Box, reached through two tops at one level, and asks each case again with every statement's rows given last first; LP27 holds the order of `firmware-prunes`' list; LP24 reads `firmware-prunes`' `when`, `loop.sets`' "first 12" and the note's description; F33 runs `cypherEngine.js`'s `EXISTS { … WITH … }` branch with and without its `WHERE` and second `MATCH`. | `73708c064` |
| 10 | The comment on the loop read says it comes before the MERGE with the other reads of the graph as it was, and that a read after the MERGE would answer the same, since the new link adds nothing above `parent`. The ADR's Implementation notes and LS31's row say the transaction walks above `parent` five times and shares no walk. | `20bf4bdb3`, `58c87ca62` |
| 11 | The trial paragraph's count (finding 3). `graphFake.js`'s `atLock` text says a transaction that has written goes on over `after` when it is given and throws when it isn't. The story's status is Done. | `213df1351`, `58c87ca62`, and the closing commit |
