# Test Plan: Story 102, link-set allows a loop in a class thread

**Story:** `engineering-team/stories/graph-operations-first-slice/102-link-set-allows-a-loop.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0102-link-set-allows-a-loop.md`
**Date:** 2026-12-10

Stack-free. Two new suites found by `test/operations.test.js`, each of which also runs alone with `node`: `test/operations/graph/loops.test.js` (LP), for link-set, the reach's path and unlink-set's locks, and `test/operations/graph/loops-sweep.test.js` (SW), the sweep. They run the real catalog through the harness (`test/helpers/graphOpsSuite.js`, `operationsHarness.js` with the spy on) over `test/helpers/graphFake.js`. Existing suites that hold the `cycle` refusal change as the section Existing tests says. Three things are done by hand on Neo4j 5.26 and recorded in the ADR's Measured section, since the fake can't show them: the operator and hits of the four rewritten statements, the two unlink-sets at once, and a dense loop.

**Not checked while this plan was written:**

- Whether `graphFake.js` lets `failures.meanwhile` fire at a lock taken after this transaction's DELETE. It throws there today (`graphFake.js:742-748`). LP14 and LP15 need it. The test designer gives `meanwhile` a graph that already holds this transaction's delete, or says here why not and moves both to the by-hand list.
- Whether the harness can name the call in flight when a call never returns. The fake is synchronous, so a walk that never ends blocks the timer too. The designer has SW write each call's name to a progress file before it runs, runs the sweep's body in a child process with a 60-second kill, and reads the file on a kill. A second bound, 5 seconds a call, is checked after each call returns.
- Whether the harness can run the derive step (`src/lib/derivers/set.js`) and the class-thread pull over a fake graph. If not, SW22 and SW23 run in their own existing suites' way and say so.
- The exact rows of `rules check` after a loop of two concepts (SW20). ADR 0102 Decision 13 says which rule speaks. The designer pins the rows from a run on the built code and compares them with that row.
- `graph remove-from-concept` from one of two concepts on a loop (SW14). Decision 13's row was read from `_memberships.js`, not run. If the built code answers otherwise, the ADR's row is corrected before the build goes on.

## The engine's cases

ADR 0102 Context 3 has the engine's answers. The tests that hold each:

| Case | Tests |
|---|---|
| L1, L7, L12 | LP2, LP16, SW3, SW19 |
| L2 | LP1, LP17, SW19 |
| L3, L3b | LP4, SW19 |
| L4, L4b, L13 | LP5, SW5, SW19 |
| L5 | LP9 |
| L6 | LP3, SW3 |
| L8, L8b | LP14, SW19 (Adrift) |
| L9 | SW19 (Adrift) |

## The graphs

`loopGraph()`, a new builder in `test/helpers/classThreadSeed.js`. It seeds no loop a superset reaches: the suites make each with `graph link-set`. An arrow is `IS_A_SUPERSET_OF`, from the holder down.

```
cat    Cats ─▶ Ring A ─▶ Ring B                 Tom in Ring A; Rex, Odd in Ring B (Odd doesn't fit cat's schema)
       Cats ─▶ Self                             Felix in Self
       Cats ─▶ Tri A ─▶ Tri B ─▶ Tri C          Luna in Tri C
               Tri A ─▶ Side                    Milo in Side
       Cats ─▶ Knot A ─▶ Knot B, Cats ─▶ Knot B Max in Knot B
       Cats ─▶ Top ─▶ Mid ─▶ Lower ─▶ Low,      no element; Top, Mid, Lower and Low have fixed keys, in the order
       Cats ─▶ Low                              Mid, Top, Lower, Low (added after the review)
dog    Dogs                                     Tom, Rex, Max, Robin also in Dogs
bird   Birds                                    Robin in Birds
fish   Fish ─▶ Reef                             Nemo in Fish, Coral in Reef
toy    Toys ─▶ Box
       Adrift A ⇄ Adrift B                      under no superset, as an old route leaves them; Stray in Adrift A
firmware: one concept with a manifest.json and a set under its superset (as LS12 builds), one without (as LS14 builds)
```

The loops, each one `graph link-set` call:

| Name | `set` | `parent` | `loop` |
|---|---|---|---|
| Ring | Ring A | Ring B | 2: Ring A, Ring B |
| Self | Self | Self | 1: Self |
| Tri | Tri A | Tri C | 3: Tri A, Tri B, Tri C |
| Knot | Knot A | Knot B | 2: Knot A, Knot B |
| Toys | Toys' superset | Box | 2: Toys, Box |
| Waters | Birds' superset | Fish's superset, after Fish's superset is linked under Birds' | 2: Birds, Fish |

Cat has thirteen sets and seven elements. After the loops it has the same thirteen and the same seven.

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| AC1 | **LP19** link-set's definition: `guards` is empty, `refusals` has no `cycle`, and `findRule` isn't required by `link-set.js`. Fails today: the guard is declared. **LP20 (guard)** `src/operations/rules/class-thread-acyclic.js` is byte for byte the file at this story's base, by a hash written in the test. It stops a build that edits the rule. |
| AC2, AC3 | **LP1** Self under Self: `linked`, the link in the graph, `loop` `{ length: 1, sets: [Self] }`. **LP2** Ring: `linked`, `loop` length 2, Ring A then Ring B, each with `tapestryKey` and `name`. **LP3** Tri: length 3 in the order Tri A, Tri B, Tri C; Side isn't named. **LP4** Toys: a superset under its own set, length 2. **LP5** Waters: Fish under Birds answers `loop: null`; Birds under Fish answers length 2. **LP6** a chain of fourteen sets closed: `length` 14, twelve sets named, the first twelve from `set`. **LP7** a plain link, and the repeat of Ring: `loop: null`. All fail today: `cycle`, or no `loop` field. |
| AC4 | **LP1**, **LP2**, **LP5** also hold the note: it names `graph unlink-set --set <set> --parent <parent>`, in that order, comes after the sentence on `concepts` when both are there (LP5), and is null in LP7's plain link inside one concept. **LP26** (added after the review) Adrift A, over Ring A by an old route's link, under Ring A: the note says no superset reached Adrift A before, names the unlink-set it would refuse and `graph link-set` as the way on; that unlink-set is refused `not-empty`. |
| AC5 | **LP2** `concepts: []`. **LP5** Fish under Birds names bird; Birds under Fish names fish. |
| AC6 | **LP8** for a pair that would close a loop: an unknown `set`, an element as `set`, an element as `parent`, and Adrift A under Adrift B (`unreached-parent`, from story 101) each answer their refusal, and nothing is written. The repeat of Ring answers `already-linked` and takes no second MERGE. Fails today for the repeat, which can't be made. |
| AC7 | **LP9** the firmware concept with a manifest: its superset under its own set is refused `firmware-prunes`, 409, the words name the superset, the graph is as it was, no change entry. **LP10** a set of that concept under its own subset, a loop that doesn't pass through the superset: `linked`. **LP11** the firmware concept without a manifest: its superset under its own set is `linked`. **LP12** a superset already below itself in the seeded graph (seeded for this test): a second link that keeps it so isn't refused for it. **LP13** word's superset over Hats' superset, seeded as story 104 will write it; word's superset under Hats' superset is refused `firmware-prunes`. All fail today: `cycle`. **LP27** (added after the review) set's superset under superset's superset, a loop through both: refused, the words naming both in tapestryKey order. |
| AC8 | **LP21** `S.reachedBySuperset` called directly over the seeded graph: `path` `[]` for Cats' superset and for Ring A; `[Lower, Mid, Top]` for Low with its link from Cats taken out; `[Ring A]` for Ring B; null for Adrift A. Called twice, over a graph built in another insertion order, and with each statement's rows given last first, it answers the same. Low under Ring A and Box answers the set under the superset with the lower key. Fails today: no `path`. |
| AC9 | **LP22** unlink-set of Low from Cats: the spy sees the DELETE, a reach read, `lockNodes` on Mid, Top and Lower, in that order, tapestryKey order, which is neither the path's order nor its reverse; a second reach read, then the answer `unlinked`, `reached: true`. Neither superset is locked. **LP23** unlink-set of Low from Lower: Low is directly under Cats, and the transaction runs story 101's statements and no more, counted. **LP15** unlink-set of Low from Cats while another write moves Mid from under Top to under Ring A at Mid's lock: a third reach read, a lock on Ring A, `reached: true`. Fail today: no lock after the delete. |
| AC10 | **LP14** Knot made, then unlink-set of Knot A from Cats with `failures.meanwhile` at Knot B's lock, its graph without Cats ─▶ Knot B: refused `not-empty`, the words name Knot B as held, the graph is `meanwhile`'s graph, no change entry. Fails today: `reached: true` on a stale read. **By hand:** the same pair on Neo4j 5.26, two calls started together through the route, ten times. Each time one answers `unlinked` and one `not-empty`, and the pair is under Cats by one link. Recorded in Measured with what each caller saw. |
| AC11 | **LP16** Ring made; unlink-set of Ring A from Ring B: `unlinked`, `reached: true`, the graph as seeded. **LP18** Ring made; unlink-set of Ring B from Ring A: `not-empty`, naming Ring A as what Ring B would hold. **LP17** Self made; unlink-set of Self from Self: `unlinked`, `reached: true`; then Self from Cats is refused `not-empty`, naming Felix. Fail today: the loops can't be made. |
| AC12 | **SW1 to SW23**, the table below, **SW26**, **SW27** and **SW28**. The whole run is one child process, killed at 60 seconds with the call in flight named. |
| AC13 | **SW24** reads the source as ADR 0102 Decision 16 says and compares it with SW's list of files, operations and counts of paths. It fails when a file that holds a variable-length class-thread path, or calls `S.ancestors`, `S.parentsOf`, `S.reachedBySuperset`, `S.childrenOf` or `conceptsReaching`, isn't listed, when a listed file no longer matches or holds another count of paths, or when a listed operation has no SW call. **SW24b** holds the patterns against the shapes the review tried. Fails today: no list. |
| AC14 | Every existing test of `graph add-to-concept`, `remove-from-concept`, `move-element`, `list-misfits`, `search` and the enumeration reads passes with its answers unchanged (guards). **SW25** each of the four statements' text, read from the source, holds `DISTINCT` before its test or count. **By hand:** `PROFILE` of each on a ring of 50 and on six sets each under the other five; the operator and hits go in Measured. |
| AC15 | **SW19**. |
| AC16 | **LP24** link-set's description names `loop` and `graph unlink-set` and has no "cycle" and no `class-thread-acyclic`; the result schema declares `loop`. **LP25** the catalog's `link-set` row and the skill's paragraph, read from the files: the same. `help-matches-answers.test.js` holds the description against the answers. |
| AC17 | **LP20**, and the reviewer on the diff. `class-thread-acyclic.test.js` runs unchanged. |
| AC18 | The reviewer, on the three files. |

### The sweep

Every call runs after all six loops are made. "Once" means the answer is compared whole, so a node given twice fails it.

| Test | Call | Expected |
|---|---|---|
| SW1 | `graph walk` from Cats' superset, down `IS_A_SUPERSET_OF` | the thirteen sets once each: Ring A, Self, Tri A, Knot A, Knot B, Top and Low at 1; Ring B, Tri B, Side and Mid at 2; Tri C and Lower at 3 |
| SW2 | `graph walk` from Ring B, up | Ring A, then Cats' superset; Ring B isn't met again |
| SW3 | `graph list-elements` | concept cat: Tom, Rex, Odd, Felix, Luna, Milo, Max once each. Set Ring A, and set Ring B: Tom, Rex, Odd. Ring B `direct`: Rex, Odd. Set Tri B: Luna, Milo. Set Side: Milo. Set Self: Felix |
| SW4 | `graph list-sets` of cat | Cats' superset and the thirteen sets once each; `inside` of Ring A is Cats and Ring B, of Self is Cats and Self, of Tri A is Cats and Tri C |
| SW5 | `graph describe-concept` | cat: 7 elements, the seven by key; directly under its superset Ring A, Self, Tri A, Knot A, Knot B, Top, Low. bird and fish: 3 elements each, Robin, Nemo, Coral by key |
| SW6 | `graph describe-node` | Self: its `IS_A_SUPERSET_OF` to itself once among its outgoing relationships and once among its incoming ones. Tom: concepts cat and dog, once each. Robin: bird, fish and dog |
| SW7 | `graph list-misfits` | concept cat: Odd, once. No concept: Odd once for cat |
| SW8 | `graph search` for Rex with concept cat | Rex, once |
| SW9 | `graph list-concepts` with `placement` | bird and fish read `outside`; cat `under-none`, as before the loops |
| SW10 | `graph create-element` in cat, set Ring B | made, under Ring B by one link |
| SW11 | `graph add-to-concept` Nemo to cat, set Ring A | added |
| SW12 | `graph move-element` Tom from Ring A to Ring B | moved; Tom's concepts are cat and dog before and after |
| SW13 | `graph remove-from-concept` Rex from cat, set Ring A | Rex's link from Ring B goes; Rex stays in dog |
| SW14 | `graph remove-from-concept` Robin from bird | Robin leaves bird and fish, the answer names both, Robin stays in dog |
| SW15 | `graph delete-set` | Ring A: `not-empty`. Self: `not-empty`, naming Felix (its link to itself goes with it). Ring A as a dry run: `blocked` |
| SW16 | `graph delete-concept` bird | `not-empty` |
| SW17 | `graph link-set` Side under Tri B | `linked`, `loop: null`: Side was below Tri B already, and Tri B isn't below Side |
| SW18 | `graph unlink-set` Tri A from Tri C | `unlinked`, `reached: true`, with locks on none: Tri A is directly under Cats |
| SW19 | `rules check-brain` | no finding names a set of Ring, Self, Tri, Knot, Toys or Waters; R6 on Adrift A and on Adrift B; R1 and R10 on Stray; `word-types-hold-concept-keys` names Nemo and Coral for bird's key and for fish's |
| SW20 | `rules check` | it returns; no node is judged twice; `class-thread-acyclic` is in `notRun` as `retired` since the story that retires the five dropped rules (it was `no-scan` before) |
| SW21 | `export nostr` scoped to cat | each letter once; Ring A and Ring B go out together, by tapestryKey |
| SW22 | the class-thread pull of a peer's cat with Ring | each set fetched once, both loop links merged, `truncated: false` |
| SW23 | the derive step for Ring A | Ring A lists Ring B and itself among its indirect sets |
| SW26 | `graph create-set` Litter under Ring B (added after the review: SW24 found create-set walks a class thread) | created under Ring B; `threads` names cat once |
| SW27 | `rules list-rules`, over the graph-rule concept at firmware's address with its twelve rules in two sets on a loop (Graph rules ─▶ Rules ─▶ Rules A ─▶ Rules B ─▶ Rules A), seeded since the reader loads at the run's first call (added after the rebase onto story 111, whose F3 reads that thread) | ends inside the call's 5 seconds; `bookRead` true; the twelve rules by number, Rules B's words as the graph holds them |
| SW28 | the guard on the write path (story 100), in a run of its own: the owner's cat and bird protected, then an admin's writes over the loops | each answers in time; a write in cat or in Waters is refused naming the concepts it changes, bird and fish both; a ruling on fish alone is refused naming bird, and one on bird and fish opens Waters; a link-set that closes a loop in rope passes. **SW29** reads the guard's source: each of its four class-thread walks is followed by `WITH DISTINCT` |

## Existing tests

Each test that holds the `cycle` refusal, the guard or a count this story changes, and what it becomes. A test not named here passes untouched.

**`test/operations/graph/link-set.test.js`**

| Test | Today | Becomes |
|---|---|---|
| LS8 | a set under itself is refused `cycle` | `linked`, `loop` names the set; on a set of its own, since the link now stays |
| LS9 | a set under a set one or two below it is refused `cycle` with the chain | `linked` each, `loop` the same chain; on sets of its own |
| LS10 | a superset under a set of a concept below it is refused `cycle` | `linked`, `loop` the chain, `concepts` as ADR 0072 reads them |
| LS16 | uses LS8's call as its refused case | another refusal: an element as `parent` |
| LS18 | the command's refusal matched to the route's, on LS8's call | the same on `not-a-parent` |
| LS19 | listed with guard `class-thread-acyclic` and `cycle: 409` | no guard, no `cycle` |
| LS25, LS26 | `note: null` | the same, with `loop: null` |
| LS29 | the refused cases, two of them cycles | without the two |
| LS30 | the description and the declared result | the result declares `loop`; the description has no cycle sentence |
| LS31 | a fixed count of statements | the count with the loop read, which walks above `parent` on its own |
| the file's `RULE` constant | names the rule | goes |

**`test/operations/graph/sets-agent-through-cli.test.js`**

| Test | Today | Becomes |
|---|---|---|
| X3 | Classics under Novels is refused, a cycle | exit 0, `linked`, `loop` of two; the agent unlinks it again before the rest of the test |

**`test/operations/graph/unlink-set.test.js` and `sets-reached.test.js`**

| Test | Today (after story 101) | Becomes |
|---|---|---|
| a test that counts unlink-set's statements for a set two or more below its superset | story 101's count | the count with the path's locks and the second read |
| RS1 | `{ reached }` compared whole | with `path` |
| RS23 and any test over story 101's seeded Ring or Knot | `reached: true` on one read | the same answer, with the locks of Decision 8 |

**`test/operations/help-matches-answers.test.js`**: its spans for link-set's description and result follow LS30.

**`test/operations/graph-fake.test.js`**: F33 (added after the review) holds `test/helpers/cypherEngine.js`'s `EXISTS { MATCH … WITH DISTINCT … [WHERE …] [MATCH … [WHERE …]] }`: the WHERE after the WITH, the MATCH after it and that MATCH's WHERE each change the answer.

**Untouched, and why:** `test/operations/rules/class-thread-acyclic.test.js` CA1 to CA10 test the rule's file and its rulebook entry, which stay. `rules/check.test.js` and `rules/repair.test.js` use the rule as one with no scan, which it still is. `list-rules` tests read the rulebook. `walk.test.js` W7 and `test/community-class-thread-pull.test.js` already hold loops.

## Mutation targets for the review

1. The guard left declared, or the rule run after the MERGE: LP1, LP19.
2. `loop` read after the MERGE (every link then reads as a loop of itself): LP7.
3. `loop.sets` in the order from `parent` up: LP3.
4. No cap of twelve: LP6.
5. `firmwareLoops` without the manifest test: LP11. Without `before`: LP12. Asked of `set` only, not of the supersets above `parent`: LP13.
6. `path` taken in map order, not tapestryKey order: LP21.
7. unlink-set with no lock after the delete: LP14, LP22. With the lock and no second read: LP14. One round only: LP15.
8. The superset locked too: LP22.
9. A lock taken for a set directly under a superset: LP23.
10. A visited set dropped from any walk: the child process is killed and SW names the call.
11. `DISTINCT` dropped from a rewritten statement: SW25.
12. A new reader of a class thread with no sweep call: SW24.

## Not covered here

- What Neo4j prunes. The fake walks every route, so the four rewrites are held by their text (SW25), by unchanged answers, and by the hand run.
- A dense loop in the suites. Five sets each under the other four would take the fake minutes on every statement.
- Two writes truly at once. LP14 stands for the one that loses; the hand run shows the pair.
- The old install's prune. LP9 and LP13 hold the refusal that keeps its input from arising.
- `rules check-brain`'s cost on a dense loop, which ADR 0102 Decision 15 names as a stopgap.
