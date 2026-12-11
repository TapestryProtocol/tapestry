# Review: Story 78, `graph list-misfits` over the whole graph

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...69fb3903c` (the story's seven commits, and story 77's `judgePairs` commit cherry-picked under them).

## Quality gates

- [ ] `npm test`: not run here. A full run was going in the worktree while this review was written, and the pull request's CI runs it.
- [x] `test/operations/graph/list-misfits-whole-graph.test.js`: 24 passed, 0 failed. `test/operations/graph/list-misfits.test.js`: 25 passed.
- [x] The suites that read the declaration: `list-misfits-agent-through-cli` 1, `catalog-counts` 15, `describe-concept` 21. All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0078, the spec's section for this story, ADR 0072 Question 4, and the code the new file calls: `Sch.judge`, `schemaOf`, `findingsOf`, `conceptsOf`, `R.trust`, `R.trustParams`, `R.nodeOf`, `R.decodeCursor`, `K.isFirmware`, `K.firmwareNodeAddresses`, and `conceptUuid` in `src/api/normalize/firmware.js`.
- [x] 98 mutation runs on six copies of the review tree in a scratch folder, each file put back after its run. Section Mutations lists them. The review tree and the worktree were never changed.
- [x] Nine probes outside the suites, over the story's seed with cases added by hand. They are named in the findings that use them.
- [ ] Nothing was run against Neo4j by the reviewer. ADR 0078's Measured is the builder's. Its numbers were checked against each other.

## Spec and ADR adherence

- [x] **Done-when.** LW3 builds `pet` and `pet dog` through the real operations, links the supersets with `graph link-set`, and one call with no concept names Rex and Fido, each with `pet` a misfit and `pet dog` fitting. `graph add-to-concept` mends Rex and the next call names Fido alone. LW5 holds firmware's misfits in their own list with their own counts. A named concept answers as before (AC8 below).
- [x] **ADR 0072, Question 4, answer B.** Each concept that reaches a node judges its own section, the node's JSON is read once, and a misfit is reported and refuses nothing. LW6 holds a node failing two concepts, named once with findings for each.
- [x] **AC1, AC2.** The answer has the ten keys and the four new ones. Each node is judged against every usable concept that reaches it. LW4 compares the whole pass with the single-concept calls over every header, from both points of view, finding for finding.
- [ ] **AC3, firmware apart.** True for the mark the story defines. On a real install the mark misses 22 of firmware's nodes, and the description tells an agent otherwise (finding 2).
- [x] **AC4.** A concept with no schema node is judged against nothing. A broken schema is named in `conceptsNotJudged` and refuses nothing. The caps of 50 hold and say when they cut (A19, A20, A45 killed). The cap on a node's concepts has no test where the count equals the cap (finding 11).
- [x] **AC5.** `no-json` and `unreadable-json` are named apart and counted in `notJudged` (A35, A40, A41, A48, A58, A59 killed).
- [x] **AC6, paging.** Probe G followed the cursors through `walkAll` for eight mixes of `limit` (1 to 9), read size (2 to 500) and item bound (5 to 20,000), from both points of view. Every mix named what one call of 200 names, each node once, in order, with the same two sets of counts on its last page, and no page held more than `limit` in either list. The page-full test is on the node's own list (A30 to A33 killed). Both sets of counts are in the cursor (A08, A09, A22 killed). Each mode refuses the other's cursor, and each point of view the other's (L01, L02, L14 killed).
- [ ] **AC7, the point of view.** It is applied to the nodes walked and to `kept` and `leftOut` (A49, W05, W12, L08 killed). It is applied to no concept (finding 1).
- [x] **AC8, a named concept.** The fixture's `run` is `origin/staging`'s `run`, line for line, with one `require` path changed. Probe H ran the declaration beside the fixture for every header of the seed, a key that is no header and a key no node has, from both points of view, at `limit` 200 and at `limit` 3 following each cursor: 236 calls over 53 headers, each answer and each refusal the same string. N01 (every call sent to the whole walk) fails 14 of the older suite's 25 tests and LW19.
- [x] **AC9, the declared result.** Every answer of both modes validates. The schema has no `additionalProperties`, so it holds what is there and can't hold what is missing (L11 survives). The words have four small faults (findings 3 and 13).
- [x] **AC10.** A read. LW23 compares the graph whole and finds the signing spy empty.
- [x] **AC11, Measured adds up.** 6,160 and 3,993 are the 10,153 pairs. 1,157 headers less 144 is the 1,013 schema nodes shape B adds, and each brings a tag node and two links: 119,344 nodes and 137,962 links. 6,630 reached nodes less 6,160 is 470, which is firmware's 416 judged and 22 with no JSON, the 22 set-link nodes, and the ten more judged. Shape B's 19,248 reads are 10,863, 8,331, three times 15, 3, and 6 for the point of view and WG2. 414 named nodes in the top-level list are 9 calls at `limit` 50 and 3 at 200, as the table has it.
- [ ] **AC12.** `judgePairs` and `judgeChunk` are as story 77's commit leaves them. The story's last commit does change `_misfits.js`, by one comment (finding 14).
- [x] **Hard rules.** `git diff --stat` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `catalog/lifecycle/_seed.js` and `clients` is empty. No person's name, task id or private path is in the added lines.

## Findings

### Blocking

None. No answer was found wrong, and no call was made to throw.

### Non-blocking

1. **Medium. The point of view chooses the nodes and no concept.** `_walk.js:81` (`reachedBy`), `_walk.js:137` (`conceptsOf`), `_allMisfits.js:179` to `:185`. A header's author is never put to the trust test, nor is the author of any link on the thread. Probe: gadget's header given an author who is neither the instance's own nor scored. From the owner's point of view Both is still named with gadget a misfit, and `misfits` is 8, as before. With a concept named this costs nothing, since the caller picks the concept. With none, every header in the graph whose thread reaches one of the owner's nodes adds a concept to it, and a schema the node can't fit puts it on the owner's list. Whether a letter from another author can put the owner's node under that author's superset is the import's policy. I didn't run an import to see. Fix: decide it in the ADR. Either a concept is judged only when the point of view keeps its header, with a fifth outcome in a node's `concepts` for one it leaves out, or AC7's sentence that the point of view is applied to the nodes walked goes into the description so an agent knows. A test either way: a header by an unscored author, from both points of view.

2. **Medium. Firmware's 22 nodes for its sets' links come in the person's list, and the description says firmware's nodes are apart.** `_allMisfits.js:120` and `:121`, `_concepts.js:124` (the address list leaves out a node with `letter`), `list-misfits.js:92` and `:127`. `buildTarget` over firmware 1.0.0 gives 460 nodes, 22 of them with `letter`. Measured says the same 22 are judged against `relationship` and come in the top-level list as `no-json`. So an instance with nothing of a person's answers `notJudged.noJson: 22` and 22 nodes in `elements`, under words that say "Firmware's own nodes, those the active firmware installs, are counted and listed apart". The ADR's open question 6 keeps the mark for the firmware's owner. The words are this story's. Fix: the description and `firmware`'s own description say that the nodes firmware installs for the links between its sets aren't marked yet and come in `elements` as `no-json`. A test with one such node holds what the read does with it today, so a later change to the mark shows.

3. **Low. `firmware.problem`'s words are wrong about the headers.** `list-misfits.js:133` says that when firmware's nodes can't be told apart "they are in elements". A firmware concept's header stays under `firmware`, since `K.isFirmware` needs no address list, and LW10 holds that. The second cause the words name, no assistant key, has no test. Fix: "then all but firmware's concept headers are in elements", and a run with no assistant key.

4. **Medium. No test holds the top-level `judged`.** A39 takes out `fold`'s return for a node none of whose concepts can be judged against (`_allMisfits.js:223`). Every such node is then counted in `judged`, and both suites pass. A60 counts no fitting node at all and only `firmware.judged >= 4` in LW5 fails. LW14 and LW16 compare a pass with another pass, so a wrong total agrees with itself. The test that should kill A39: over the seed, `judged` equals the count by hand of the kept nodes with at least one usable concept and readable JSON, less firmware's own; and `kept` less both `judged` and both `notJudged` equals the nodes with no usable concept, the sum Decision 5 states.

5. **Medium. Decision 1's last rule, a schema that changes between the sorting and the judging, has no test.** A16 (the `nodes.length` test in `unsort` reversed, `_allMisfits.js:147`), A17 (`unsort` never called, `:191`) and A51 (`fold` keeps the `no-schema` entries, `:222`) all survive. Probe: gadget's schema swapped for one that doesn't compile on the walk's first JSON read. The code does what the ADR says: gadget joins `conceptsNotJudged` with rule 7's words, Both is named for beagle alone with gadget `no-schema`, and nothing throws. One thing it shows: Firmware No Json is still counted and named `no-json`, though its one concept could no longer be judged against, which AC5 rules out. That is `judgePairs` answering `no-json` before rule 7 runs, and it is story 77's to weigh, since `graph describe-node` will report such a pair the same way. The test that should kill A16, A17 and A51: `walkAll` over a `read` that rewrites one concept's schema after the sorting, once to a broken schema and once with the schema node gone.

6. **Medium. The test plan says LW3 kills "`waiting` treated as not usable". It doesn't.** A13 drops `!r.waiting` at `_allMisfits.js:134` and both suites pass. In the seed and in LW3 every schema refuses `{}` for a field of its own, so the judge never answers `fits: null` with `waiting` true. With the mutant, a concept whose schema asks nothing of `{}` but graphContext is named in `conceptsNotJudged` and none of its nodes is judged. The test that should kill A13: a concept whose schema requires only `graphContext`, with one element that fails a field: the element is named and the concept isn't in `conceptsNotJudged`.

7. **Low. The thread's shape is held only for the seed's shape.** W04 and W08 (a header that is only a `ListHeader`, in WG0 and WG1), W10 and W15 (the `:Superset` label on the first node), W13 and W14 (two or more propagations cut to one) and A03 (WG2's label test) survive. The test plan's lines 5 and 12 name LW2 and LW11 for the first and the last. Every header the seed adds holds both labels, and no misfit sits under a set of a set. Probe: gadget left with `ListHeader` alone is still judged and counted, so the code is right. The tests that should kill them: a concept that is only a `ListHeader`, with a schema and a misfit; a misfit under a set of a set of a usable concept; a thread whose first node isn't a superset, not walked.

8. **Low. A node that goes between two reads has no test.** A38 (`fold`'s `gone` test dropped, `_allMisfits.js:221`) survives. Probe: Both deleted on the first JSON read. It is named nowhere and counted nowhere, and the call answers. The test that should kill A38: that probe, as a child run.

9. **Low. Three cursor checks have no test.** A04 (`isWholePosition` takes an `after` that is no key), A07 (it takes a position with keys it didn't give) and L15 (the declaration answers a cursor only for `page-full`). LW16 holds `item-limit` and `time-limit` on `walkAll`'s `next`, never on the declaration's `cursor`, since the declaration takes no bounds. The tests that should kill them: two crafted cursors refused in LW17, and the declaration run in a child with `WALK` shrunk, its cursor followed to the end.

10. **Low. A key that isn't a UUID stops the pass.** `_allMisfits.js:57` and `:165`. The walk answers the last key handled as `after` and `isWholePosition` refuses any `after` that isn't a UUID. Probe: Firmware A's key given a 37th character, `limit` 1. Page 1 stops `page-full` with that key as `after`, and its cursor is refused `invalid-cursor`. The call with no cursor gives the same cursor again, so the pass can't go on. WG0 also counts a key that isn't text, which WG1's range never returns. A named concept's walk has the same check (`_misfits.js:60`) and is older. This walk reads every keyed node any thread reaches, so one such node anywhere is enough. WG1 guards against `'{}'`, so odd keys have existed. Fix: `isWholePosition` takes any text that isn't empty as `after`, since WG1 only compares it.

11. **Low. `conceptsMore` when the count equals the cap, and `pov`, have no test.** A46 (`>` to `>=` at `_allMisfits.js:245`) survives: LW21 shrinks the cap to 1 for a node with two concepts and never to 2. L19 (`pov` answered with `observer`, `cutoff` and `scored` null) survives: LW1 reads `pov.name` alone. The tests: the cap at 2 gives two concepts and `conceptsMore` false; `pov` with no concept is the same object a named call answers.

12. **Low. WG2 counts links where the judge counts nodes.** `_allMisfits.js:43`: `count(js)` is 2 for a header with two `IS_THE_JSON_SCHEMA_FOR` links from one schema node. `schemaOf` takes its schema nodes by key, finds one, and judges against it. Probe: a second link from gadget's schema node. `concepts.withSchema` falls from 23 to 22 while gadget is still judged and Both still fails it. Fix: `count(DISTINCT js)`. A02 (`NOT h:GraphChange` dropped) also survives here and needs a change entry labelled as a header, which nothing makes.

13. **Low. Three places where the words and the answer part.** `list-misfits.js:92` uses `concepts` for two things in one paragraph, a node's list and the graph's counts, and its sentence on a node's concepts leaves out `not-judged`, the fourth outcome. `reads.js:67`, the `limit` input, still says "How many items a page holds", and a page here holds up to twice that. `list-misfits.js:159` survives L16: no test reads the number in `stopped`'s description. Fix: name the first "each node's `concepts`", add the fourth outcome, and give the declaration its own words for `limit`.

14. **Low. The story's last commit edits `_misfits.js`.** The ADR's Implementation notes and AC12 say the build changes nothing there. Commit `69fb3903c` rewrites a comment in `judgePairs`. It moves `judgeChunk` and `walk` down a line, so the ADR's `_misfits.js:136` and `:156` are now `:137` and `:157`. If story 77 merges first, the rebase conflicts on that line. Fix: give the comment to story 77's branch, or say in the notes that one comment changed.

### Left

1. `judgePairs` as this story uses it: the pairs are built in each node's concept order, each node's entries come back in that order, and the walk reads `row`, `concept`, `keptIn`, `outcome`, `findings`, `problem` and `gone` and nothing else. One note for story 77 is in finding 5. No other defect was found in it.
2. A25 (the two bound tests swapped) changes only which stop is named when both bounds are passed at once. A29 (a broken concept's pairs sent to `judgePairs`) changes no answer, since `unsort` names the concept again; it costs the JSON reads Decision 1 set out to save, which no test counts.
3. L11 (`problem` left out of `firmware`'s required list) and the like can't be killed by validating answers. Only a test of the declared lists would hold them, as LW21 does for the top level.
4. The time bound is looked at between chunks, and `started` is taken after WG0 and WG2. A call never stops `time-limit` inside a chunk: it finishes the chunk or stops `page-full` in it. The ADR says a call can pass 20 seconds by one chunk's work. At `limit` 1 each call judges a chunk to name one node, which Decision 4 states. The description could tell an agent that a larger `limit` costs fewer calls.
5. `conceptsNotJudged` holds the concepts of every node a call read, some of which the next call handles. It is what the ADR says: what one call met.
6. LW10 loads firmware's relationship types and then points `firmwareDir` at an empty folder. A real instance with an empty firmware folder couldn't load the types, so no read would answer. The case the test stands for is a folder that loads and that `buildTarget` reports problems for.
7. WG1's `> $after` with `''`: no text key is `''` or sorts before it, so the first chunk starts at the first key. LW16 holds that every WG1 read sends text and that the statement has no `$after IS NULL` (A28 fails 17 tests). Probe: a change entry and a node keyed `'{}'` put under gadget, a concept with a schema, change neither `kept` nor `judged`. Whether Neo4j seeks the index from `''` is Measured's.

## Mutations

Ids: A in `_allMisfits.js`, W in `_walk.js`'s `reachedBy`, `reachedCountOf` and `reachedPageOf`, L in `list-misfits.js`'s whole-graph path and its declaration, N in the named path and two late ones. Each is one small change. Each ran against `node test/operations/graph/list-misfits-whole-graph.test.js` and `node test/operations/graph/list-misfits.test.js`.

98 runs, 75 killed and 23 survived.

Killed (75), with the first test that failed:

- WG2 and the cursor's shape: A01 (`schemas >= 1`, LW11), A05 (a negative count taken, LW17), A06 (no check of `firmware`'s counts, LW17).
- Counts across calls: A08, A09 (the cursor's counts not restored, LW14), A22 (`next` holds the wrong counts, LW14), N11 (every count restored as `judged`, LW14).
- The firmware mark: A10 (`isFirmware` dropped, LW10), A11 (the address list dropped, LW5), A21 (`problem` always null, LW10), A36 (firmware counted with the rest, LW5).
- Sorting concepts: A12 (no concept is `none`, LW11), A14 (no memory in the call, LW8), A15 (a broken concept not listed, LW12), A54 (no pair dropped, LW4), A57 (a listed concept's name null, LW12).
- `conceptsNotJudged`: A18 (reversed, LW12), A19 (not cut, LW12), A20 (`>=` the cap, LW12).
- The bounds: A23 (`>` items, LW16), A24 (`>` ms, LW16), A26 (looked at before the first read, LW16), A27 (the read size not cut to what is left, LW16), A52 (item-limit a chunk late, LW16), A53 (a passed-over node not counted in `handled`, LW16), A37 (`<=` ends the pass early, LW8).
- WG1's `$after`: A28 (null for the first chunk, LW1).
- Page-full: A30 (`> limit`, LW14), A31 (the top-level list tested for both, LW14), A32 (both lists together, LW14), A33 (`after` moved before the test, LW14).
- Counting: A34 (a misfit not counted in `judged`, LW3), A35 (`no-json` and `unreadable-json` swapped, LW5), A60 (a fitting node not counted, LW5).
- Folding: A40 (`unreadable-json` not found, LW4), A41 (no `not-judged`, LW13), A42 (`no-schema` given as `fits`, LW11), A43 (`keptIn` fixed, LW4), A44 (the first concept's findings only, LW4), A45 (a node's concepts not cut, LW21), A47 (`own` worked out from no keys, LW4), A48 (`problem` null, LW4), A50 (a misfit only when every concept fails, LW3), A58 (`outcome` always `misfit`, LW4), A59 (every unreadable node counted `no-json`, LW13), A56 (`next` on the last page, LW1).
- The trust filter: A49 (the walk reads as everyone, LW4), W05 (`WHERE counts` dropped, LW4), W12 (`kept` counts every node, LW2), L08 (the count reads as everyone, LW2).
- WG0 and WG1: W01 (WG0 counts change entries, LW2), W02 (no `DISTINCT`, LW2), W03 (WG0 counts `'{}'`, LW2), W06 (WG1 walks change entries, LW16), W07 (`>=`, LW14), W09 (no `ORDER BY`, LW3), W11 (WG1 walks `'{}'`, LW16), W16 (`*1..`, LW4).
- The declaration: L01 (the scope without the point of view, LW17), L02 (no shape check on the position, LW17), L03 (`leftOut` is `seen`, LW2), L04 (the cursor ignored, LW14), L05 (`notJudged` from firmware's counts, LW13), L06 (firmware's counts from the rest, LW5), L07 (`withSchema` is `seen`, LW11), L09 (`concept` not nullable, LW21), L10 (the top-level items without `concepts`, LW21), L12 and L13 (one of the description's sentences dropped, LW20), L14 (the scope's first part changed, LW17), L20 (`kept` is `seen`, LW2), L21 (WG2 not read, LW11).
- The named path: N01 (every call takes the whole walk: LM1 and 13 more of the older suite, and LW3, LW4, LW7, LW17 and LW19), N02 (a named concept's scope made the whole graph's: LW19 alone, by the cursor's bytes; the older suite passes), N05 (`not-judged` dropped from the enum, LW21).

Survived (23):

- Finding 4 (1): A39.
- Finding 5 (3): A16, A17, A51.
- Finding 6 (1): A13.
- Finding 7 (7): A03, W04, W08, W10, W13, W14, W15.
- Finding 8 (1): A38.
- Finding 9 (3): A04, A07, L15.
- Finding 11 (2): A46, L19.
- Finding 12 (1): A02.
- Finding 13 (1): L16.
- Left 2 and 3 (3): A25, A29, L11.

## Verdict

**PASS WITH FIXES**

The read does what the spec asks. The done-when case is held through the real operations, firmware's misfits have their own list and counts, and a named concept answers the same string for 236 calls beside the code before the story. Paging across the two lists held for every mix tried. No finding blocks on a wrong answer.

Before the story is Done:

- Finding 2: the description stops saying that every node firmware installs is listed apart, with a test for a set-link node.
- Finding 1: the ADR rules on the point of view and concepts, and the description says so.
- Findings 4, 5 and 6: three tests, for the top-level `judged`, for a schema that changes in a call, and for a schema that only waits. They hold Decision 1 and Decision 5, and today a mutant of each passes.

Findings 3 and 7 to 14 are sentences, one `DISTINCT`, one looser check and tests. They can follow.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once findings 1, 2, 4, 5 and 6 are closed as the Verdict lists them.

## Fixes

Every finding is fixed, none rejected, in `df9d88cbb` (the failing tests) and `a4b479f02` (the code and the docs). The new tests are LW25 to LW33; LW1, LW17, LW20 and LW21 gained checks. Before `a4b479f02`, LW17, LW20, LW32 and LW33 failed on the code as it was. After it, `node test/operations.test.js` ran once in full: 2,310 passed, 0 failed, 20 skipped. The whole-graph suite passes 33, and `list-misfits` 25, `list-misfits-agent-through-cli` 1, `describe-node` 18, `catalog-counts` 15 and `describe-concept` 21. `~/.tapestry/lmdb` doesn't exist after any run. `scripts/harness-lint.sh` reports one violation, L1: this review is PASS and the story's status is still Draft. The status is left for whoever closes the story. Five runs hold the new cases: PROBE, a copy of SEED with `wholeMisfitsGraph.js`'s new `addProbes`; AUTHOR; CHANGE and NOKEY, in children; and SHRUNK, a child over PROBE with `WALK` cut to one node a call.

1. **The point of view picks nodes, never concepts.** The behaviour stays. ADR Decision 1 has a paragraph saying so: every concept whose thread reaches a kept node judges it, whoever wrote the header or the links, as a named concept is judged whoever wrote it. The description says it in one sentence, and AC7 says it too. LW25 is the reviewer's probe: gadget's header by an author who is neither the instance's own nor scored. From both points of view, both is named with gadget a misfit, and each answer is the one before, byte for byte.
2. **Firmware's nodes for its sets' links.** The description, `firmware`'s description, AC3 and ADR Decision 3 say what is true: firmware's own nodes are its concepts' headers and the nodes its install definition lists. The nodes it installs for the links between its sets aren't on that list yet (open question 6), so they come in `elements`, as `no-json` while they have no JSON. LW26 puts a node at an address firmware's install gives a set's relationship letter (read from `buildTarget` by the seed helper's child) in gadget with no json tag. It is named in the top-level list, `no-json`, and counted there, not under `firmware`. A later change to the mark will fail LW26.
3. **`firmware.problem`'s words.** They now give each cause: with no assistant key every node is in `elements`, firmware's concepts' headers too, since `K.isFirmware` needs the key as well; when firmware's definition can't be read or installed, all but its concepts' headers are. The harness can run the no-key case. LW27 runs the declaration in a child with `TA_PUBKEY` empty and no other source of the key, from everyone's point of view, because the owner's keeps none of the assistant's nodes without the key. `firmware.problem` is "this instance has no assistant key", and the two firmware nodes and the header are in `elements`. ADR Decision 3 says the same.
4. **The top-level `judged`.** LW28 counts by hand over SEED, from both points of view: the kept nodes a usable concept reaches whose JSON reads, firmware's own apart, and the rest by why, mirroring `readJson` (json tags that differ, JSON that doesn't parse or isn't an object, an LMDB reference, `tapestryOwnSections` that isn't JSON of an object). `kept`, less both lists' `judged` and `notJudged`, equals the kept nodes no usable concept reaches. A39 is killed.
5. **A schema that changes between the sorting and the judging.** LW29 runs `walkAll` in a child over a `read` that changes the graph at the walk's first JSON read. With gadget's schema made one that doesn't compile, gadget joins `conceptsNotJudged` in rule 7's words. With gadget's schema node gone, it doesn't. Either way both is named for beagle alone with gadget `no-schema`, and Firmware A, which gadget alone reaches, is passed over. A16, A17 and A51 are killed. The note for story 77, Firmware No Json still counted `no-json`, is unchanged here.
6. **`waiting`.** PROBE's `waits` has a schema that asks of the whole JSON only `graphContext`, so an empty JSON waits and fails nothing else. LW31: its element whose size isn't an integer is named, a misfit of waits, and waits isn't in `conceptsNotJudged`. A13 is killed. Test plan line 15 now names LW31 and says why LW3 can't.
7. **The thread's shape.** PROBE adds List Only One, under a header that is only a `ListHeader`; Deep One, in a set of a set of gadget's superset; and Stray One, under a concept whose initiation leads to a node that isn't a superset. LW32 checks `kept` and `leftOut` against the hand count from both points of view, the first two named as misfits, Stray One named nowhere, and `concepts.seen` counting the `ListHeader` alone. LW33 checks that every cursor's `after` is a kept node a thread reaches, which kills W15: WG1 is the only read that would hand Stray One out. W04, W08, W10, W13, W14, W15 and A03 are killed. Test plan lines 5 and 12 now name LW32.
8. **A node gone between reads.** LW30 deletes both at the walk's first JSON read: both is named nowhere, `judged` and `misfits` are each one less than the unchanged pass, the other counts are the same, and the call answers. A38 is killed.
9. **Cursor checks.** LW17 refuses a position whose `after` is empty or not text, and one with a key the walk didn't give. LW33 replaces `_rules.js`'s `WALK` with one node a call before the declaration loads and follows its cursors to the end. Every call but the last stops `item-limit` with a cursor, the calls together name what one call names, and the last gives the totals. A04 (the `after` check dropped), A07 and L15 are killed. The reviewer's A04, an `after` that is no key taken, is now the intended behaviour (finding 10). Its stand-in, an empty `after` taken, is killed.
10. **A key that isn't a UUID.** `isWholePosition` takes any text that isn't empty as `after`. LW17 takes a crafted `after` of plain text. PROBE adds a gadget misfit whose key is 37 characters, and LW33 has a call stop after it and the next carry on. The named walk's `isPosition` (`_misfits.js:56`) is left as it is; ADR Decision 2 says it is older and out of this story's scope. WG0 counting a key that isn't text, which WG1's range never returns, is left as the review notes it.
11. **The cap at 2, and `pov`.** LW21 shrinks the cap to 2: both lists its two concepts and `conceptsMore` is false. LW1 checks that `pov` with no concept is the object a call with a concept answers. A46 and L19 are killed.
12. **WG2 counts schema nodes.** `count(DISTINCT js)`. PROBE links gadget's one schema node to its header twice; LW32's hand count counts distinct schema nodes and `withSchema` includes gadget. PROBE also holds a change entry labelled `ConceptHeader`, so A02 is killed too.
13. **The words.** The description names "each node's `concepts`" and all four outcomes, `not-judged` among them, and says that with no concept `limit` is the size of each of the two lists, so a page holds up to twice `limit`. `reads.js`'s shared `limit` text is unchanged. LW20 checks those words and the numbers in `stopped`'s description. L16 is killed.
14. **`_misfits.js`'s comment.** The ADR's Implementation notes and AC12 say that the one change to `_misfits.js` on this branch, the `viewOf` comment in `judgePairs`, is story 77's own commit, taken so both branches hold the same file. The line numbers are now after it: `walk` at `:157`, `judgeChunk` at `:137`, and the bounds at `:181` and `:182`.

### Mutations after the fixes

The 23 that survived were rerun, each against `list-misfits-whole-graph.test.js` and, if that passed, `list-misfits.test.js`, on a clone of the tree after `a4b479f02`, with three new mutants: 95 of the review's 98 are now killed, and the three new ones.

- Killed (20 of 23): A39 (LW28, LW29); A16, A17, A51 (LW29); A13 (LW31); W04, W08, W10, W13, W14, A03, A02 (LW32); W15 (LW33); A38 (LW30); A04, A07 (LW17); L15 (LW33); A46 (LW21); L19 (LW1); L16 (LW20).
- New, killed (3 of 3): an empty `after` taken (LW17); `after` held to a UUID again (LW17, LW33); WG2 back to `count(js)` (LW32).
- Still surviving (3): A25 and A29, as Left 2 says: one changes only which stop is named when both bounds pass at once, the other only the JSON reads a broken concept costs. L11 was not rerun; as Left 3 says, validating answers can't hold a declared required list.
