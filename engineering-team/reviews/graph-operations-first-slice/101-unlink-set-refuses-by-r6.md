# Review: Story 101, unlink-set refuses by R6, and set-has-a-parent leaves rules check

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff 35e6e8b03...5eb8b3cc9` (the story's four commits: two of design, the failing tests, the code). `35e6e8b03` is the branch's merge-base with staging.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] The two new suites, on the build: `test/operations/graph/sets-reached.test.js` 24 passed, 0 failed; `test/operations/rules/check-retired.test.js` 9 passed.
- [x] The suites the story changed or leans on, each run alone with `node`, all passing: `unlink-set` 21, `link-set` 32, `create-set` 35, `create-element` 41, `add-to-concept` 60, `move-element` 44, `delete-set` 31, `remove-from-concept` 36, `sets-agent-through-cli` 1, `names-from-reader` 18, `help-matches-answers` 23; under `rules/`, `check` 11, `check-by-rule` 16, `check-not-run` 8, `check-brain` 66, `repair` 16, `list-rules` 8, `set-has-a-parent-check` 5, `set-has-a-parent` 12, `word-types-check-and-repair` 10, `rules-agent-through-cli` 2; under `lifecycle/`, `seed-firmware` 40, `seed-firmware-rules` 4, `seed-firmware-plan` 9, `seed-firmware-record` 9, `seed-firmware-target` 34, `seed-firmware-oracles` 8, `seed-firmware-agent-through-cli` 1. `seed-firmware-live` skipped its 4, since it wants a scratch stack.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports one, L1: this review is PASS WITH FIXES and the story's status is still In progress. The status is left for whoever closes the story.
- [x] The new suites fail without the build. On a copy of the tree with `src/` and the catalog as the tests commit `5d7d8545d` has them, 21 of `sets-reached`'s 24 fail and RS9, RS18 and RS19, three guards, pass; 8 of `check-retired`'s 9 fail and RT5, a guard, passes.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0101 and the four amendments, and the code the change calls or races: `S.parentsOf`, `S.ancestors`, `S.requireEnds`, `S.requireParent` and `S.lockNode` in `_sets.js`, `X.whereTo`, `M.lockOrder`, the locks of `delete-set.js`, `delete-concept.js`, `update-node.js`, `delete-node.js` and `remove-from-concept.js`, `graph.js`'s `writeTransaction`, `_seed.js:743-792`, and `import/_letters.js:574-636`.
- [x] The firmware specification's engine was run again over the seventeen cases of ADR 0101's Context 3 (its `check`, over the specification's own graph with a concept `cat` added). Each answer is the one the ADR's table records.
- [x] 109 mutation runs on a copy of the tree in a scratch folder, each file put back after its run and the copy compared with the worktree at the end. Section Mutations lists them. The worktree was never changed.
- [x] Three probes outside the suites, named in the findings and the notes that use them.
- [x] After every run `~/.tapestry/lmdb` didn't exist.
- [ ] Nothing was run against Neo4j. The level read (`UNWIND`, an `OPTIONAL MATCH` with its own `WHERE`, `EXISTS { MATCH … }` in the `RETURN`), `holdsOf`'s read and the four new locks were run by the harness's two fakes alone. Finding 2 is about the pass the ADR promised.

## Spec and ADR adherence

- [x] **AC1, reached.** `reachedBySuperset` reads no label, walks a level at a time and keeps a visited set (`_sets.js:621-647`). S01 (the label read), S03 (twelve levels), S04 (a direct parent counts), S09, S11, S12 and S13 are killed. S02, the walk with no visited set, never ends on Adrift A and the suite stops it. Probe: over the fake and over `cypherEngine.js`, the walk and `holdsOf` answer the same for each of REACH's 87 keyed nodes. That the walk follows every parent of a level is not held (finding 3).
- [x] **AC2.** RS3 to RS5 hold it: Empties leaves Cats with `reached: false`, keeps its labels, address, tags and its place in the set concept, goes under Shelf again and takes an element; Spare is deleted after its unlink.
- [x] **AC3.** RS7, RS8 and RS24 hold the six refused cases, the count and the first five, and a peer's element. U07 to U10, S14 to S20, S22 and S23 are killed.
- [x] **AC4.** RS10 holds the five allowed cases, with `reached` as the engine reads each.
- [x] **AC5.** `guards: []`; the lock is `apply`'s first statement (`unlink-set.js:77`); `firmware-link` and `peer-link` come before the delete (`:83-90`); the reach is read once, after the delete (`:103`), and a refusal there rolls the delete back. U01 (the reach read before the delete), U02 to U04 (the lock gone, late, or on the parent), U16 (the two older refusals after `not-empty`) and U18 (the old guard back) are killed. RS13 holds the race through `failures.meanwhile`.
- [x] **AC6.** `reached` is required and answered on both outcomes (U12, U13, U17, U19 killed). What the words say `false` means is not always so (finding 6).
- [x] **AC7.** create-set asks after step 5's repeat (`create-set.js:224`), link-set after `already-linked` (`link-set.js:122-124`), and link-set takes an unreached `set`. L05 to L09, C01 to C03 and C05 are killed.
- [x] **AC8.** RS19 holds the three refusals against a snapshot of the tests commit's answers. `create-element.js`, `add-to-concept.js` and `move-element.js` gain a lock each and no other line.
- [x] **AC9.** The four locks are where Decision 11 puts them, each before the read that decides: `create-element.js:129` before `whereTo`, `add-to-concept.js:128` before `theNode` and `whereTo`, `move-element.js:205` before any read, `link-set.js:116` before `requireEnds`. L01 to L03, E01 to E04, A01, A03, A04, M01 to M04 and C04 are killed. link-set's guard reads before the lock, as the story's Notes say; it judges cycles. A lock moved below link-set's first reads passes (finding 7). What the new orders can meet is finding 2.
- [x] **AC10, AC11, AC12.** `RETIRED` is one frozen list (`_rules.js:108`), read by `rulesAsked`, `coverageOf` and `listed`. R01, R04, R05, R07, R08, R10 to R16, R18, R19, K01 to K04, P01 to P03, T01 and T02 are killed. Two of `rulesAsked`'s lines are not held (finding 10).
- [ ] **AC13.** `rulesNamed` answers the same rules for every argument, and the install runs its three: R02 and R03 are killed by RT5, and the seven seed-firmware suites pass untouched. One sentence of one of its refusals changed, which the criterion and Decision 13 say doesn't happen (finding 5).
- [x] **AC14.** The descriptions, the two refusals' `when`, `why`'s five values and the five catalog rows say what the answers are. H01 to H05 are killed. No added line and no commit message names a task id or a person.
- [x] **AC15.** `git diff --name-only 35e6e8b03...5eb8b3cc9` names nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. No suite under `test/operations/lifecycle/` is in the diff, nor `set-has-a-parent.test.js`, `check-brain.test.js` or `clients/cli/skill/SKILL.md`.
- [x] **AC16.** Each case cites the engine, the engine was run again here, and RS6 and RS9 hold `rules check-brain`'s R6 over the same graphs.
- [x] **AC17.** ADRs 0027, 0028, 0050 and 0053 each gain four lines at their end and lose none (`git diff --numstat`: 4 added, 0 removed, each). One cites the wrong Decision (finding 12).
- [x] **AC18.** Probe: a counting reader over a chain of fifteen sets and a loop of fifty gives 1, 2, 6, 16 and 50 reads, the figures under Measured.
- [ ] **ADR 0101, Context 7 and Consequences.** The list of writes that put something under a set leaves one out (finding 1), and the Neo4j trial Consequences promises isn't recorded (finding 2).

## Findings

### Blocking

None. No answer was found wrong, and no call was made to throw.

### Non-blocking

1. **Medium. `import nostr` puts links under a set and takes them away, and ADR 0101 doesn't name it.** ADR 0101 Context 7 ("Which writes put something under a set. Read from the code"); `src/operations/catalog/import/_letters.js:574-576` and `:631-632`. For an imported letter, an `n` tag makes a `HAS_ELEMENT` from the set it names and an `s` tag a class-thread link from the parent it names. When a letter is replaced, the links its old tags claimed are taken out. The import asks nothing about reach and takes no set's lock. Before this story no operation left a set under no parent, so only an old route could give the import such a node. Now unlink-set leaves an empty one at its address, and a letter that names it puts an element under it. AC9's last sentence, "the graph holds nothing under an unreached node", is true of the six set writes and of nothing else. Read from the code; no import was run. Fix: Context 7 names the import, and Consequences says it records a letter's claims whatever reaches the node, that `rules check-brain`'s R6 is what finds the result, and which story, if any, takes it up.

2. **Medium. The Neo4j trial isn't recorded, and more pairs of calls than the one named take two locks in opposite orders.** ADR 0101 Consequences, "More locks" (`0101-unlink-set-refuses-by-r6.md:131`: "The build tries it once on Neo4j and records what the caller sees"); the test plan's "Not covered here", first item (`:204`); Measured (`:151`: "Neo4j wasn't measured"). The ADR names two add-to-concept calls that each give the other's node as `set`. Read from the code, two more:
   - create-element of concept C with `set` S locks C's header, then S (`create-element.js:110`, `:129`). add-to-concept, or remove-from-concept, with `node` S and `concept` C locks S, then the header (`add-to-concept.js:123-124`, `remove-from-concept.js:98`), and both lock before they refuse a set as their node.
   - move-element of A to B locks A, then B, and move-element of B to A the reverse (`move-element.js:204-205`), each before any read.

   Each pair needs a call that names a set as `node`, or an element as `to`: a mistaken call, which is refused, after it has its locks. No pair among delete-set, delete-concept, update-node, delete-node, create-set, link-set and unlink-set was found: the first two take a header before a set, as create-element does, update-node and delete-node refuse a set before they lock a header, and the last three take one lock. `src/operations/graph.js:8-9` says a write runs through `session.executeWrite`, which runs the work again on a transient error such as a deadlock, so the caller would see a slower answer and no error. Nobody has seen it. Fix: make the trial on a stock Neo4j and write what the caller saw, or take the promise out of the ADR and the plan. Either way, Consequences names the two pairs above and what `writeTransaction` does with a deadlock.

3. **Medium. No test holds that the walk follows every parent.** `_sets.js:644`; `sets-reached.test.js:226` and `:352`. S10 keeps only the first parent of each level, and all four suites pass. A set whose first-listed parent leads nowhere and whose second is under a superset would be read as unreached: unlink-set would refuse it, and create-set and link-set would refuse it as a parent. Probe: of REACH's sets with two parents, only Ghost and Hybrid list the dead end first (Old note, then Cats), and RS1 asks neither. House cats lists Cats before the card set. Fix: add Ghost and Hybrid to the names the child reads and to RS1's reached list.

4. **Low. `holdsOf` writes `HAS_ELEMENT` where the reader gives the name.** `_sets.js:659`, `:671`. `aliases()` returns `TERM` beside `PROP`, and the statement takes `PROP` from it and spells the other. Every other statement in the file reads its relationship types from the reader (ADR 0093). With a firmware that names the link otherwise, `holdsOf` counts no element, and unlink-set lets a set that holds elements go. `names-from-reader.test.js` passes, 18 of 18, so no suite holds a new statement to this. Fix: `TERM` in both places.

5. **Low. `rulesNamed` changed, where Decision 13 and AC13 say it doesn't.** `_rules.js:94`. Its `not-checkable` refusal for a rule with no scan now lists the rules a check runs less the retired one. The sentence is right, and the test plan asks for it (CK5, RP13); R17 puts the old list back and CK5 fails. But Decision 13 is headed "`rulesNamed` doesn't change", AC13 says it "answers what it answers today for every argument", and the story's Notes don't list the change. `_seed.js:779` names three rules that each have a scan, so the install never reaches that line. Fix: one sentence in Decision 13 and AC13, and a line in Notes.

6. **Low. `reached: false` is said to mean the set holds nothing.** `unlink-set.js:47` and `:62`. True after `unlinked`. On `already-unlinked` it can be false: a set an old route left unreached with elements answers `reached: false` to a call that names a parent it isn't under. In REACH, `graph unlink-set` of Lost from Cats would answer so, and Lost holds Waif and Lost child. RS15 asks Strays, which is empty. Read from the code. Fix: the description and the schema's words say "after `unlinked`, it holds nothing", and that a set an old route left unreached may hold something, which `graph link-set` mends.

7. **Low. link-set's lock is first in `apply`, and nothing holds it there.** `link-set.js:116`; ADR 0101 Decision 11 ("its first lock, before it reads anything"); `link-set.test.js:625` (LS31) and RS20. L04 moves the lock below `requireEnds` and the repeat's read, above the reach's, and every suite passes: both tests accept any reads before the first write. The read that decides still comes after the lock, so no answer changes, and L03, the lock below the reach's read, is killed by RS21. The guard reads before `apply`, which the header comment and the Notes say and Decision 11 doesn't. Fix: Decision 11 says "before anything in `apply` reads"; LS31 counts the reads before the lock and holds them at the guard's.

8. **Low. `superset` has no caller, and its tie rule no test.** `_sets.js:636-637`; Decision 2. No operation reads the key `reachedBySuperset` answers, and S06, which gives the highest key when one level holds two supersets, passes. Fix: a set under two concepts' supersets in REACH and a line in RS1.

9. **Low. A doubled link counts twice and is named once.** `_sets.js:669`. Decision 3 counts links. Older paths could make two copies of one link, which is why unlink-set's change entry has a count. For a set whose one element hangs by two copies the refusal says "2 elements" and names one. S21 counts nodes, and passes: no seed has a doubled link under a refused set. Fix: decide which the words should say, and seed one.

10. **Low. Two lines of `rulesAsked` are held by no test.** `_rules.js:117`, `:119`; `check-retired.test.js:125` (RT3), `:210` (RT9). R06 reads `RETIRED` where the function is given its own list, for a named rule; RT9 passes the list only with no names. R09 leaves the retired rule in the refusal's "Today a check runs …"; RT3 looks for the two rules and can't look for the absence of the third, which the sentence before it names. Fix: RT9 names `word-types-hold-concept-keys` with that list and expects `not-checkable`; RT3 matches the sentence "Today a check runs property-has-one-parent, word-types-hold-concept-keys."

11. **Low. "the first 5 by tapestryKey" is in the refusal and in no test.** `_sets.js:684`. S24 drops it and RS8 passes. Fix: RS8 looks for it.

12. **Low. Three small things in the documents.** ADR 0053's Amendment 1 (`0053-check-goes-rule-by-rule.md:148`) cites Decision 23 for the install's check; Decision 17 is the one that says it, and 23 is the stopgaps. The story's Notes, under "The seed" (`:64`), say RS18's create-set under Strays was refused `no-schema` before the build; that call is RS16's. The story's Status is In progress and its criteria are unticked.

### The story's Notes

Each deviation was read against the code and the suites.

- **One graph a harness run, RS5 on the Cypher engine, RS20's one spied file, RS12's reach read:** sound. RS5 also gives unlink-set its one run on the second engine.
- **The seed.** REACH's set concept has no JSON schema, so no create-set can succeed over it. RS16 and RS21 (e) want a refusal, and C01, which never asks the reach, is killed by both, so neither passes for the schema's sake. create-set under a reached parent is held by `create-set.test.js` over its own seed.
- **link-set's lock, create-element's and add-to-concept's:** sound, with finding 7. create-element reads the concept's header and superset before it locks the set, and RS20 holds that no read before the lock names the set.
- **CE12 passing before the build:** so it is a guard. E01 to E04 are killed by RS20 and RS21.
- **CR9 and BR10:** sound. With a rule on `RETIRED` that has code, `notRun` is never empty, so `complete` is never true over the real book, and the help says ten rules never run.

### Left

1. **The walk reads nodes the call holds no lock on.** unlink-set locks its set and reads every node above it. With no loop, nothing was found that cuts the remaining path between that read and the commit: an unlink-set of a node above is refused by what that node holds, and delete-set and delete-concept refuse a node with a set under it. The loop case is story 102's (Decision 22). The import is finding 1.
2. **The walk has no cap.** One read a level and each node once, so the reads end. Nothing bounds the levels or the rows of one read: a set under 5,000 parents makes two reads, the second of 5,000 keys. `S.ancestors` has the same shape. It runs inside a write transaction that holds a lock.
3. **`rulesAsked` looks for a retired name before an unknown one.** `rules: ['nope', 'set-has-a-parent']` answers `not-checkable`, where `rulesNamed` would say `unknown-rule` first. Either is true.
4. **Equivalent mutants.** S05 (the node itself not in the visited set at the start) costs one more read on a self-loop and changes no answer. S07 and S08 let a change entry stand as a parent or as the node: no `IS_THE_CONCEPT_FOR` link ends at one or above one, so nothing is reached through it. A02 locks `set` again when it is the node or the header, which the transaction holds already.
5. **U20** takes out `if (!removed) return already();` (`unlink-set.js:101`), the answer for an unlink that lost a race after its own read. The fake holds one transaction, so no suite reaches the line. It was there before this story.
6. **Board ids in older words.** `unlink-set.js:27` and `:85` each name one, and delete-set's description two. None is in this diff.
7. **`rulesNamed` reads `RETIRED` four lines above its `const`** (`_rules.js:94`, `:108`). It is read when the function is called, after the module has loaded, so it holds.

## Mutations

Ids: S in `_sets.js`, U in `unlink-set.js`, L in `link-set.js`, C in `create-set.js`, E in `create-element.js`, A in `add-to-concept.js`, M in `move-element.js`, R in `rules/_rules.js`, K in `rules/check.js`, P in `rules/repair.js`, T in `rules/list-rules.js`, H in the descriptions and the catalog. Each is one small change. S ran against `sets-reached`, then `unlink-set`, `link-set` and `create-set`; U against `sets-reached`, `unlink-set` and `sets-agent-through-cli`; L, C, E, A and M against `sets-reached` and the operation's own suite; R, K, P and T against `check-retired`, `check`, `check-not-run`, `check-by-rule`, `repair`, `list-rules`, `set-has-a-parent-check`, `word-types-check-and-repair`, `help-matches-answers` and `seed-firmware-rules`. A run stopped at the first suite that failed, one suite at a time.

109 runs, 97 killed and 12 survived.

| Id | The change | Result | First tests that failed |
|---|---|---|---|
| S01 | the Superset label read in place of the IS_THE_CONCEPT_FOR link | killed | RS1, RS12 |
| S02 | the walk with no visited set | killed | the suite never ends: RS1's child is stopped at its two minutes |
| S03 | the walk stopped after twelve levels | killed | RS10 |
| S04 | a direct parent counts as reaching | killed | RS1, RS7, RS10 |
| S05 | the node itself not in the visited set at the start | survived | changes no answer (Left 4) |
| S06 | the highest key answered as `superset` when a level holds two | survived | finding 8 |
| S07 | a change entry taken as a parent in the walk | survived | changes no answer the operations can meet (Left 4) |
| S08 | a change entry taken as the node in the walk | survived | changes no answer the operations can meet (Left 4) |
| S09 | the walk answers reached when it runs out of nodes | killed | RS1, RS3, RS5 |
| S10 | only the first parent of each level followed | survived | finding 3 |
| S11 | a superset met at the first level only (the node itself) | killed | RS1, RS10 |
| S12 | the walk follows the links down (child of, not parent of) | killed | RS1, RS23, RS4 |
| S13 | the IS_THE_CONCEPT_FOR link read in the other direction | killed | RS1, RS23, RS4 |
| S14 | holdsOf without the sets | killed | RS2, RS7 |
| S15 | holdsOf without the elements | killed | RS2, RS24, RS7 |
| S16 | holdsOf counts only the nodes of the set's own author | killed | RS2, RS24 |
| S17 | holdsOf leaves out a link from the node to itself | killed | RS2, RS7 |
| S18 | holdsOf counts a link to a change entry | killed | RS2 |
| S19 | six named, not five | killed | RS2, RS8 |
| S20 | the first five by tapestryKey, descending | killed | RS2, RS8 |
| S21 | the count is of nodes, not of links | survived | finding 9 |
| S22 | "no sets" left out of the words | killed | RS7 |
| S23 | "no elements" left out of the words | killed | RS7 |
| S24 | the words leave out that only the first five are named | survived | finding 11 |
| S25 | requireReached never refuses | killed | RS16, RS17, RS21 |
| S26 | requireReached refuses a reached node | killed | RS4, RS16, RS17 |
| S27 | unreached-parent is a 400 | killed | RS16, RS17, RS21 |
| S28 | unreached-parent carries no input | killed | RS16, RS17 |
| S29 | unreached-parent's words leave out graph delete-set | killed | RS16 |
| U01 | the judging read before the delete | killed | RS3, RS5, RS24 |
| U02 | no lock on the set | killed | RS12, RS13, RS21 |
| U03 | the lock taken just before the delete, after the reads | killed | RS12 |
| U04 | the lock on the parent, not the set | killed | RS12, RS13, RS21 |
| U05 | not-empty carries the old rule | killed | RS7 |
| U06 | the refusal keeps the code last-parent | killed | RS24, RS7, RS8 |
| U07 | refused only for elements | killed | RS7 |
| U08 | refused only for sets | killed | RS24, RS7, RS8 |
| U09 | refused whenever the set is left unreached, empty or not | killed | RS3, RS4, RS5 |
| U10 | never refused | killed | RS24, RS7, RS8 |
| U11 | what it holds judged though a superset still reaches it | killed | RS10, RS13, RS21 |
| U12 | already-unlinked always answers reached: true | killed | RS15 |
| U13 | already-unlinked answers whether the parent is reached | killed | RS15 |
| U14 | the judging asks whether the parent is reached | killed | RS3, RS5, RS24 |
| U15 | what the parent holds is read | killed | RS3, RS4, RS5 |
| U16 | firmware-link and peer-link judged after not-empty | killed | RS14 |
| U17 | reached not required in the result | killed | RS15 |
| U18 | the old guard put back | killed | RS3, RS4, RS5 |
| U19 | the unlinked answer always says reached: true | killed | RS3, RS5, RS10 |
| U20 | a delete that removed nothing goes on to the judging | survived | the fake can't run it (Left 5) |
| U21 | not-empty carries no input | killed | RS7 |
| L01 | no lock on the parent | killed | RS20, RS21 |
| L02 | the lock on the set, not the parent | killed | RS20, RS21 |
| L03 | the lock taken after the read of whether the parent is reached | killed | RS21 |
| L04 | the lock taken after requireEnds and the repeat, before the reach is read | survived | finding 7 |
| L05 | the reach asked before the repeat | killed | RS18 |
| L06 | the set must be reached too | killed | RS4, RS17 |
| L07 | the reach never asked | killed | RS16, RS17, RS21 |
| L08 | the reach asked of the set, not the parent | killed | RS4, RS16, RS17 |
| L09 | unreached-parent not declared | killed | RS17, RS21, RS22 |
| C01 | the reach never asked | killed | RS16, RS21 |
| C02 | the reach asked before the repeat | killed | RS18 |
| C03 | unreached-parent not declared | killed | RS16, RS21, RS22 |
| C04 | the parent's lock taken away | killed | RS21 |
| C05 | the refusal names the input set | killed | RS16 |
| E01 | no lock on the set | killed | RS20, RS21 |
| E02 | the concept's superset locked too | killed | RS20 |
| E03 | the lock taken after whereTo has read | killed | RS20, RS21 |
| E04 | the header's lock taken again in place of the set's | killed | RS20, RS21 |
| A01 | no lock on the set | killed | RS20, RS21 |
| A02 | the set locked though it is the node or the header | survived | changes no answer (Left 4) |
| A03 | the set's lock before the node's and the header's | killed | RS20 |
| A04 | the lock taken after whereTo has read | killed | RS20, RS21 |
| M01 | no lock on to | killed | RS20, RS21 |
| M02 | to's lock before the node's | killed | RS20 |
| M03 | from locked, not to | killed | RS20, RS21 |
| M04 | to's lock taken after the node is read | killed | ME20 |
| R01 | RETIRED holds no rule | killed | RT1, RT2, RT3 |
| R02 | rulesNamed, with no names, leaves the retired rules out | killed | RT5, RT9 |
| R03 | rulesNamed refuses a retired name | killed | RT5 |
| R04 | rulesAsked, with no names, keeps the retired rules | killed | RT1, RT2, RT4 |
| R05 | a retired rule named is run | killed | RT3, RT4, RT6 |
| R06 | rulesAsked reads RETIRED, not its argument, for a name | survived | finding 10 |
| R07 | rulesAsked reads RETIRED, not its argument, with no names | killed | RT9 |
| R08 | only the first name is looked at for a retired rule | killed | RT3 |
| R09 | the refusal's list of rules a check runs keeps the retired one | survived | finding 10 |
| R10 | the refusal for a retired rule carries no input | killed | RT3, RT6 |
| R11 | the refusal for a retired rule doesn't name rules check-brain | killed | RT3, RT6 |
| R12 | coverageOf calls a retired rule not-asked | killed | RT1, RT2, RT4 |
| R13 | retired comes before not-loaded and no-code | killed | RT4 |
| R14 | coverageOf reads RETIRED, not its argument | killed | RT4, RT9 |
| R15 | a retired rule left out of notRun | killed | RT1, RT2, RT4 |
| R16 | why's declared values without retired | killed | RT8 |
| R17 | rulesNamed's refusal for a rule with no scan lists the retired rule again | killed | CK5 |
| R18 | RETIRED not frozen | killed | RT4 |
| R19 | NOT_CHECKABLE's when says nothing of a retired rule | killed | RT8 |
| K01 | the check asks rulesNamed | killed | RT1, RT2, RT3 |
| K02 | the description counts three rules run | killed | RT8 |
| K03 | the description's retired sentence dropped | killed | RT8 |
| K04 | complete's description says nine | killed | HM10 |
| P01 | a violation id of a retired rule goes to rulesNamed | killed | RT6 |
| P02 | a retired rule named goes to rulesNamed | killed | RT6 |
| P03 | the refusal names the input rules, not violation | killed | RT6 |
| T01 | checked stays true for a retired rule | killed | RT7, RT9 |
| T02 | listed reads X.RETIRED, not its argument | killed | RT9 |
| H01 | the description says nothing of reached: false | killed | RS22 |
| H02 | the description doesn't name unreached-parent | killed | RS22 |
| H03 | the catalog's create-set row doesn't name unreached-parent | killed | RS22 |
| H04 | the catalog's check row doesn't say retired | killed | RT8 |
| H05 | the description names the old code again | killed | RS22 |

Of the 12 survivors, four change no answer (S05, S07, S08, A02), one can't be run by the fake (U20), and seven want a test: S10 (finding 3), L04 (finding 7), S06 (finding 8), S21 (finding 9), R06 and R09 (finding 10), S24 (finding 11).

## Verdict

**PASS WITH FIXES**

unlink-set refuses `not-empty` when the delete leaves the set unreached and holding an element or a set, a peer's included, and at no other time. It judges once, after the delete, under the set's lock. The walk ends on a loop nothing reaches. create-set and link-set refuse an unreached parent after their repeats. `rules check` and `rules repair` leave `set-has-a-parent` out, and the install still runs it. The engine's seventeen answers came out as the ADR records them. None of the six paths the epic may not change is in the diff.

Before the story is Done:

- Finding 3: Ghost and Hybrid in RS1, so the walk's every-parent rule is held.
- Finding 1: ADR 0101 names `import nostr` among the writes, and says what it leaves.
- Finding 2: the Neo4j trial, or the promise taken out; the two other lock pairs named.
- Finding 4: `TERM` in `holdsOf`.
- Findings 5 and 6: Decision 13 and AC13 on `rulesNamed`'s one sentence; the words on `reached: false`.

Findings 7 to 12 are tests and sentences. They can follow.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once findings 1 to 6 are closed as the Verdict lists them.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review. Three commits and the closing one: `e76bd9afe` (the tests: RS1, RS2, RS7, RS22 and the new RS25 failing on the build before it, the rest guards that kill a surviving mutant), `842a0f2cc` (the code), `c57ba6411` (ADR 0101, ADR 0053, the story and the test plan), then the commit that adds this section and closes the story. Each guard was checked against its mutant on the build, each file put back after: S10 now fails RS1 and RS10, S24 fails RS8, L04 fails LS31, R06 fails RT9 and R09 fails RT3.

| Finding | Fix | Commits |
|---|---|---|
| 1 | ADR 0101 Context 7 names `import nostr` and what its `n` and `s` tags do; Consequences says it records a letter's claims whatever reaches the node, that R6 in `rules check-brain` finds the result, and that no story takes it up yet. AC9 now promises nothing under an unreached node from the six set writes alone. | `c57ba6411` |
| 2 | The Neo4j trial is struck from Consequences and the test plan. Consequences names three lock-order pairs (two add-to-concept calls; create-element beside add-to-concept or remove-from-concept; two move-elements), what each needs to meet, and that `executeWrite` runs a transaction ended on a deadlock again, so the caller should see a slower answer, untried on Neo4j. It is named a stopgap, replaced by a trial in the story that lets link-set close a loop. | `c57ba6411` |
| 3 | RS1 reads Ghost and Hybrid, whose first parent leads nowhere, and expects both reached. | `e76bd9afe` |
| 4 | `holdsOf` reads `TERM` from `aliases()` in its statement and its filter. RS25 runs it over a firmware that names the element link `HOLDS`: the cypher engine runs it, so the test needed no change to the fake. | `e76bd9afe`, `842a0f2cc` |
| 5 | Decision 13 and AC13 say `rulesNamed` answers the same rules and codes, with one sentence of its no-scan refusal changed; the story's Notes say so. | `c57ba6411` |
| 6 | unlink-set's description and its result's `reached` say `false` means empty after `unlinked`, and that on `already-unlinked` it can be a set an old route left unreached with something in it, which `graph link-set` mends. RS15 asks Lost from Cats; RS22 holds the words. Decision 6 follows. | `e76bd9afe`, `842a0f2cc`, `c57ba6411` |
| 7 | LS31 holds the reads before link-set's lock at the guard's three. Decision 11 says "before anything in `apply` reads" and that the guard reads before `apply`. | `e76bd9afe`, `c57ba6411` |
| 8 | Nothing read `superset`, so `reachedBySuperset` answers `{ reached }` alone; RS1 holds the shape and Decision 2 says so. | `e76bd9afe`, `842a0f2cc`, `c57ba6411` |
| 9 | `holdsOf` counts distinct nodes, so a doubled link counts once and the count matches the names. REACH seeds a second copy of Holders' link to Tom; RS2 and RS7 count one element. Decision 3 says so. | `e76bd9afe`, `842a0f2cc`, `c57ba6411` |
| 10 | RT9 names `word-types-hold-concept-keys` with that list and expects `not-checkable`; RT3 matches "Today a check runs property-has-one-parent, word-types-hold-concept-keys." | `e76bd9afe` |
| 11 | RS8 looks for "the first 5 by tapestryKey". | `e76bd9afe` |
| 12 | ADR 0053's Amendment 1 cites Decision 17; the story's Notes name RS16 for the `no-schema` refusal; the criteria are ticked and the story is Done. | `c57ba6411`, and the closing commit |
