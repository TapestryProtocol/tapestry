# Review: Story 100, the owner's protected concepts are held on the write path

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...8f7b0ae79` (three commits: failing tests `69b818bc8`, code `eaf720ca0`, CLI documents `8f7b0ae79`). Round 1.

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here. The builder's run was going in the worktree while this review was written.
- [x] `test/operations/graph/protected-concepts.test.js`: 19 passed.
- [x] `write-path.test.js` 13, `graph/batch.test.js` 51, `catalog-counts.test.js` 15, `help-matches-answers.test.js` 23, `change-entry-fields.test.js` 7, `graph/create-element.test.js` 41, `graph/create-set.test.js` 35, `graph/delete-node.test.js` 40, `rules/repair.test.js` 16, `graph/adopt.test.js` 68. All passed.
- [x] The reviewer read the story, its test plan, ADR 0100, the whole diff, `write.js`, `batch.js`'s `apply`, `adopt.js`'s call of `applyWrite`, and `ownConcepts` and `headerOf` in `_concepts.js`.
- [x] 73 mutations, each on a copy of `8f7b0ae79` outside the worktree, the file put back from the clean copy after its run: 52 killed, 21 survived. Section Mutations lists them.
- [x] Four probes outside the suites, on the same copy, over the suite's own WORLD graph on the Cypher engine: 43 admin writes the suite doesn't make (P-A); rulings used past what they name, read counts and batch edges (P-B); failing reads and an unknown assistant key (P-C); a marked header with no superset (P-D).
- [x] No protected path is in the diff: nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, and neither `docs/GRAPH_RULES.md` nor `catalog/lifecycle/_seed.js`.
- [x] No person's name and no task id in an added line or a commit message.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] **AC1, for a concept with a superset.** P-A: an admin's `link-set` under toy's superset, `unlink-set` of ball from toy, `declare-shared`, `defer-sharing`, `update-concept`, `add-to-concept` of Oak into toy and of Teddy into shelf, `remove-relationship` out of Teddy and `delete-node` of an outside node linked to Teddy are each refused 403 `protected-concept` naming toy, and nothing is kept. Finding 3 is the concept with no superset.
- [x] **AC2.** PC4 and P17.
- [ ] **AC3 and AC4.** A ruling that names the concept passes and the entry names it (PC5; C1 to C4, W9, W12 killed). A ruling can be used on a protected concept it doesn't name (findings 1 and 2).
- [x] **AC5.** The owner and a local caller run the statements they ran before: 13 reads for the owner's `create-element` against 23 for an admin's (P-B). A caller with no role is held by the code and by no test (finding 5).
- [x] **AC6.** PC8; P28 and P29 killed.
- [x] **AC7.** PC10, PC11. P-A adds: an admin's `link-set` of shelf under `ruling`'s or `protected`'s superset, `add-to-concept` of Oak into `ruling`, a relationship out of a ruling, and `update-concept` of shelf to the slug `protected` are refused. `create-concept` named `Protected` answers `already-exists` with no change.
- [x] **AC8.** PC13; W1, W2, W10 killed. P-B: a reference in `ruling` is `invalid-input`, a batch's ruling doesn't open a control concept, and a step that links out of Teddy to a node an earlier step made is refused.
- [x] **AC9.** PC1, PC14.
- [x] **AC10.** PC18; I1, I2, D1 to D3, B1 killed. P-B: `ruling` given as other text or as null is `invalid-input` (the pattern itself has no test: finding 9).
- [x] **AC11.** PC19. The skill, the README, the input's description and the refusal's `when` say the same thing. The skill's sentence "A ruling opens only the concepts it names and the concepts below them" is the one findings 1 and 2 break.
- [x] **Decision 4, item 7.** PC16 fails the read after `apply`. P-C fails the first read and the ruling's read: each answers 500 `failed` and keeps nothing.
- [x] **Decision 5, `graph adopt`.** By reading: each item goes through `applyWrite` with the caller, and a refusal becomes the item's `failed` with `reason: protected-concept`. No test runs it (finding 8).
- [x] **The refusal.** 403, `protected-concept`, `concepts` sorted, the words name each concept and say how to get a ruling; in a batch it has `step`.
- [x] **The fourteen changed suites.** Twelve compare `ownInputs`, the listed inputs without `ruling`, and PC18 holds `ruling` on all 29 writes, so nothing is lost there. CE12 and CS14 lost something (finding 6).

## Findings

### Blocking

1. **A ruling on one protected concept can be made to open another, with `graph link-set`.** `protected.js:187` to `:195` (`changedKeys`) and `:222` to `:231` (`judge`). `link-set`'s change names the parent alone in `from`; the set that goes under it is only `to`. The parent's concept is the only one judged, and afterwards the child's concept is below the parent's, so the parent's ruling opens it. P-B, with the owner having marked shelf as well as toy, the admin citing shelfRuling each time:
   - `create-element` in toy: 403, "doesn't name it".
   - `link-set` of toy's superset under shelf's: 200, entry with `ruling`.
   - `create-element` in toy, `update-concept` of toy's description, `delete-node` of Teddy: 200 each, entries with `ruling`.

   So AC4's "a ruling that names other concepts is refused" doesn't hold for an admin who holds any ruling. The same gap with no ruling at all: an admin's `link-set` of toy's superset under free shelf's passes (P-A), and every element of toy is then an element of shelf too, while `add-to-concept` of one toy element into shelf is refused. `link-set` of `ruling`'s superset under shelf's passes the same way. **Fix:** count the `to` of `set-linked` (and of `set-unlinked`) as a changed key, since the set's place in the class thread changes; and judge it by finding 2's rule. **Tests:** the three steps above, with the link refused naming toy; an admin's `link-set` of toy's superset under a free concept's refused with no ruling; the same for `ruling`'s superset, refused as a control concept.

2. **A node of two protected concepts is opened by a ruling on either, and the write itself may add the second.** `protected.js:224` to `:229`. `judge` joins the node's concepts from before and after the write, joins their openers, and passes when the ruling names any one. P-B:
   - shelf marked too, toyRuling cited: `add-to-concept` of Oak (shelf's element) into toy answers 200. Oak gained a section and no ruling named shelf.
   - ballRuling cited: `add-to-concept` of Teddy (toy's own element) into ball answers 200. AC3 says a ruling on the subconcept doesn't open the parent's nodes.

   A later `update-node` or `delete-node` of the same node is refused in both cases, since those changes also name the first concept's header. **Fix:** a changed node passes only when the ruling opens every protected concept it belonged to before the write, by the `up` read before the write, and every one it belongs to after. A concept that another of the node's concepts is below needs no opener of its own (Red is in ball and, through the thread, in toy; ballRuling still opens Red). **Tests:** the two cases above, each refused and naming the concept the ruling leaves out; Red still opened by ballRuling.

3. **A marked header with no superset is not protected, and nothing says so.** `protected.js:123` to `:136`. The statement that finds the protected concepts needs `(m)-[:IS_THE_CONCEPT_FOR]->(ms:Superset)`. A marked header without one gives no row, so the header itself is not in the state. P-D: the owner adds a header-only concept (another author's `widget`, as the seed has twelve) to `protected`, 200; an admin's `add-relationship` out of that header then answers 200 with no ruling, where the same write out of toy's header is 403. AC1 names the header first among a protected concept's nodes. **Fix:** every marked header is a protected concept whether or not the walk from its superset answers (add each `m` to `up` before the superset steps, with an `OPTIONAL MATCH` or a statement of its own). **Test:** P-D, refused naming the header.

### Non-blocking

4. **No test changes a protected concept's superset, a set, a core node or a property tree node alone.** Mutations P4, P6 and P8 drop the core nodes, the class thread's nodes and the property tree from `nodesOf` and all 19 tests pass: every write the suite makes also names the header in `concept` or an element. WORLD's seed has no schema node for firmware's `set` and `property`, so `create-set`, `add-property` and the other property writes answer `no-schema` there and can't be tried (P-A). The ADR's "What was checked", item 2, rests on these writes naming the header, and no test holds that. **Fix:** tests for `link-set` under toy's superset (kills P6), a relationship out of a core node of toy such as its JSON schema node (P4) and one out of a property of toy (P8); and a seed on which an admin's `create-set` and `add-property` on toy run and are refused.

5. **A caller with no role is held by no test.** `protected.js:54`. Mutation P3 holds only `admin` and survives. Decision 3 says every caller other than the owner and a local one is guarded. **Fix:** an in-process test of `isGuarded` over `owner`, `local`, `admin`, `signed-in`, `{}`, `null` and `undefined`.

6. **CE12 and CS14 no longer hold the lock-first rule for a read of the own concepts.** `test/operations/graph/create-element.test.js:426`, `create-set.test.js:404`. The new filter drops every leading read that `guardRead` matches, in every transaction, whoever the caller. Mutation X1 makes `create-element`'s `apply` call `ownConcepts` before its lock, and CE12 passes; before this story its first two entries had to be the lock. **Fix:** drop one leading guard read at most, and only in a transaction of an admin's call; an owner's or local caller's transaction starts with the lock, as before.

7. **A batch reads the whole protected state twice for every step, and the ADR's cost line doesn't say so.** `write.js:80` and `:97`. P-B: three `create-element` steps cost an admin 74 reads against the owner's 39: five for the batch's own call, which changes nothing, and ten a step. At the cap of 500 steps that is about 5,000 reads, each answering every node of every protected and control concept. The state after step n is the state before step n+1. **Fix:** `writeStep` takes the state the step before it read last, through the context, and the batch's own call reads none; add the batch's cost to the ADR's Reads line. A test that counts the statements of a three-step batch.

8. **`graph adopt` under the guard has no test and no word in its help.** Decision 5 says an agent's adoption into a protected concept is refused. The code does it item by item, and the answer is 200 with the item `failed`, `reason: protected-concept`. **Fix:** one test in `adopt.test.js` over a watched, protected concept, as an admin and as a local caller; a sentence in `adopt`'s description.

9. **Smaller gaps the survivors show.**
   - P41: an entry names any ruling cited, needed or not, and no test fails. Decision 4 says an entry of a write that cited a ruling it didn't need has no `ruling`. Test: an admin's write into shelf citing shelfRuling, with shelf unmarked.
   - W7, W8: `apply` and the declared guards are handed `ruling` among the inputs and no test fails. Decision 2 says `apply` never sees it. Test: a fixture write whose `apply` answers the names of its inputs.
   - P20: the rulings left out of the control nodes. PC10's writes all name `ruling`'s header too. Test: an admin's relationship out of a ruling (P-A has it refused).
   - P33, P34, P35, P37: `judge` reading the control or protected nodes from one state only, either one, and the openers from the state before only. W4 and W5 show both reads are needed, and no test says for what. Tests in process, as PC17 is: `judge` over hand-made states for a node only the state before holds (a delete), one only the state after holds, and a concept only the state after puts below another. And one run: an admin's `delete-concept` of an emptied `ruling`, refused.
   - P18: a ruling on the middle of three levels. WORLD has two. Test: a concept below ball, opened by ballRuling and by toyRuling.
   - P47: the input's key pattern. Test: `ruling: "x"` is `invalid-input`.
   - C5, C6: `recordChange`'s refusal of a ruling that isn't text, and the entry schema's `ruling` line. A unit test for the first; for the second, `help-matches-answers` or `change-entry-fields` should compare an answered entry with `ruling` against the schema.

### Left

1. **The assistant's key not known.** `ownConcepts` answers no concepts then, so the guard reads an empty state. P-C ran five admin writes that way and each refused on its own (`not-installed`, `undeclared-type`). The guard doesn't hold this by itself; a line in `stateOf`'s header would say so.
2. **Every admin write pays, wherever it writes.** With a control concept, ten reads a write whether or not it touches anything protected (P-B: 23 against 13), and two of them answer every element of every protected concept. The ADR says this is to be measured on first use. Reading only what the changed keys reach would cost less; no change asked here.
3. **Two writes at once.** The state before `apply` is read before the write's lock. An owner's mark that commits while an admin's write runs is seen by the read after `apply` or not at all, as for any two transactions. No finding.
4. **Mutations that change no answer.** P15 (`up` always holds a concept above itself, since the pairs include each concept with itself), P19 (control concepts are judged first, so the filter decides nothing), P26 (an unreadable JSON gives no view, so the `if` decides nothing; no test has an unreadable ruling) and W6 (a write that changed nothing has no keys to judge; the cost is one read). P19 and P26 are code that could go.
5. **An admin may rename a free concept to the name `ruling`** when its slug tag stays as it was (P-A). The slug decides, as the ADR has it.
6. **The story's criteria are ticked while its status is In Progress.** AC1, AC3 and AC4 don't hold as written until findings 1 to 3 are fixed.

## Mutations

73 run, 52 killed, 21 survived. One more, P27, was a control that changes no behaviour and is not counted.

| Id | Mutation | Result | First test to fail |
|---|---|---|---|
| P1 | `isGuarded`: the owner is held | killed | PC2 |
| P2 | `isGuarded`: a local caller is held | killed | PC3 |
| P3 | `isGuarded`: only `admin` is held | survived | |
| P4 | `nodesOf`: core nodes left out | survived | |
| P5 | `nodesOf`: the header left out | killed | PC7 |
| P6 | `nodesOf`: superset and sets left out | survived | |
| P7 | `nodesOf`: elements left out | killed | PC5 |
| P8 | `nodesOf`: property tree left out | survived | |
| P9 | `nodesOf`: the thread from one step down | killed | PC5 |
| P10 | `stateOf`: empty with no `protected`, though `ruling` exists | killed | PC11 |
| P11 | `stateOf`: empty unless both control concepts exist | killed | PC11 |
| P12 | the mark concept's slug changed | killed | PC2 |
| P13 | the ruling concept's slug changed | killed | PC5 |
| P14 | `up`: the concept above not recorded | killed | PC7 |
| P15 | `up`: the concept itself not recorded | survived | |
| P16 | `up`: above and below swapped | killed | PC7 |
| P17 | pairs: no walk down to subconcepts | killed | PC7 |
| P18 | pairs: only the marked concept is "above" | survived | |
| P19 | a control concept may also be a protected one | survived | |
| P20 | the rulings are no control nodes | survived | |
| P21 | no element of `ruling` is a ruling | killed | PC5 |
| P22 | `byNode`: elements left out | killed | PC8 |
| P23 | `byNode`: header, core, thread and tree left out | killed | PC7 |
| P24 | no section key for a ruling | killed | PC5 |
| P25 | `rulingOf`: any node may be cited | killed | PC6 |
| P26 | `rulingOf`: an unreadable JSON is still read | survived | |
| P28 | `changedKeys`: `from` left out | killed | PC8 |
| P29 | `changedKeys`: `to` counted | killed | PC8 |
| P30 | `changedKeys`: `nodes` left out | killed | PC17 |
| P31 | `changedKeys`: `concept` left out | killed | PC7 |
| P32 | `judge`: controls from the state before only | killed | PC11 |
| P33 | `judge`: controls from the state after only | survived | |
| P34 | `judge`: protected nodes from the state before only | survived | |
| P35 | `judge`: protected nodes from the state after only | survived | |
| P36 | `judge`: a ruling on the concept above doesn't open | killed | PC7 |
| P37 | `judge`: openers from the state before only | survived | |
| P38 | `judge`: an opened key is still closed | killed | PC5 |
| P39 | `judge`: any ruling opens any protected concept | killed | PC6 |
| P40 | `judge`: a ruling opens the control concepts | killed | PC10 |
| P41 | `judge`: the entry names any ruling cited | survived | |
| P42 | the two bad-citation wordings swapped | killed | PC6 |
| P43 | `namesOf`: no names | killed | PC2 |
| P44 | a protected concept's refusal has no `concepts` | killed | PC2 |
| P45 | a control concept's refusal has no `concepts` | killed | PC10 |
| P46 | the refusal's status 409 | killed | PC2 |
| P47 | the `ruling` input has no pattern | survived | |
| P48 | the refusal names only the first closed concept | killed | PC4 |
| P49 | only the first concept of a closed key is named | killed | PC9 |
| W1 | `write.js`: a step never takes its batch's ruling | killed | PC13 |
| W2 | the batch's ruling stands over the step's | killed | PC13 |
| W3 | no write is guarded | killed | PC2 |
| W4 | no read before `apply` | killed | PC5 |
| W5 | no read after `apply` | killed | PC11 |
| W6 | a write that changed nothing is judged | survived | |
| W7 | `apply` gets `ruling` among its inputs | survived | |
| W8 | the declared guards get `ruling` among the inputs | survived | |
| W9 | the entry never names the ruling | killed | PC5 |
| W10 | the context hands no ruling to a batch's steps | killed | PC13 |
| W11 | the ruling is never read | killed | PC5 |
| W12 | `passedBy` never set | killed | PC5 |
| C1 | `changes.js`: `ruling` not stored | killed | PC5 |
| C2 | `recordChange`: `ruling` not answered | killed | PC5 |
| C3 | `entryOf`: `ruling` not answered by history | killed | PC5 |
| C4 | `readHistory`: `ruling` not read | killed | PC5 |
| C5 | `recordChange`: a ruling that isn't text is taken | survived | |
| C6 | the entry schema has no `ruling` (also run: `change-entry-fields`, `help-matches-answers`) | survived | |
| I1 | `index.js`: every operation takes `ruling` | killed | PC18 |
| I2 | no operation takes `ruling` | killed | PC3 |
| D1 | `declaration.js`: every operation lists `protected-concept` | killed | PC18 |
| D2 | a declared `ruling` input is no problem | killed | PC18 |
| D3 | no operation lists `protected-concept` | killed | PC2 |
| B1 | `_batch.js`: `keyInputsOf` counts `ruling` (run: `graph/batch.test.js`) | killed | GB10 |
| X1 | `create-element.js`: `ownConcepts` read before the lock (run: `graph/create-element.test.js`) | survived | |

Survivors by finding: P4, P6, P8 are finding 4. P3 is finding 5. X1 is finding 6. P18, P20, P33, P34, P35, P37, P41, P47, W7, W8, C5, C6 are finding 9. P15, P19, P26, W6 are Left 4.

## Verdict

**CHANGES_REQUESTED**

The guard holds every write the suite and probe P-A made with no ruling, a failed read fails the write, and a batch's steps are held one by one. Three things stop it. An admin with a ruling for one protected concept can put another under it and then change that one (finding 1). A ruling on one of a node's two protected concepts opens the node (finding 2). A marked header with no superset is not protected (finding 3). Findings 4 to 9 are tests, one fix to two existing tests, and the batch's read cost.

## After the fixes

- [ ] Findings 1 to 3 fixed with their tests; findings 4 to 9 settled.
- [ ] The story's status and criteria are left as they are until the next round.

## Fixes

1. **Finding 1, a moved set.** `changedKeys` counts the `to` of `set-linked` and `set-unlinked`. PC20 holds the review's three steps (the link under shelf's superset refused naming toy, and toy still closed to shelf's ruling after it), toy's superset and `ruling`'s refused under free shelf's, shelf's under toy's needing toy's ruling, and the unlink of toy's superset from shelf's refused without toy's ruling. PC17 expects the `to`. Failing tests `c5699cdae`, fix `89de41d74`.
2. **Finding 2, a node of two protected concepts.** A changed node passes only when the ruling opens every protected concept the node is in, in the state before the write and in the state after it, each by its own `up`, leaving out a concept another of the node's concepts is below. PC21: Oak into toy citing toy's ruling refused naming shelf; Teddy into shelf citing shelf's ruling refused naming toy; a ruling on both passes; Teddy into ball citing ball's ruling refused naming toy; Red still opened by ball's ruling. Same commits.
3. **Finding 3, a marked header with no superset.** The pairs statement takes each marked header first and walks from its superset with `OPTIONAL MATCH`, so every marked header is in `up`. PC22 marks a seed `widget` header: a relationship out of it is refused naming it, one into it passes. Same commits.
4. **Finding 4.** PC23: a relationship out of toy's JSON schema node, its superset, a set under it and a property under its primary property, each alone, refused naming toy. The set and the property are built by hand (`protectedGraph.js`'s `withParts`), since WORLD's seed gives firmware's set and property concepts no schema. A seed on which an admin's `create-set` and `add-property` on toy run was not built; that stays open with the ADR's change-key follow-up. Commit `a2fde2270`.
5. **Finding 5.** PC24 holds `isGuarded` over `owner`, `local`, `admin`, `signed-in`, `{}`, `null` and `undefined`. Commit `a2fde2270`.
6. **Finding 6.** The guard's first read is a statement of its own, `OWN_READ` in `protected.js`, with the same rows as `ownConcepts`. `guardRead` knows it by its text, and `withoutGuardRead` leaves it out of CE12's and CS14's transactions only when it comes first, one at most. X1 rerun on a copy of the tree: CE12 fails. Commit `a2fde2270`.
7. **Finding 7.** The ADR's Consequences give the batch's cost with the review's numbers (74 reads against 39 for three steps; about 5,000 at 500 steps). A step taking the state the step before it read is named as a follow-up in Out of scope; the cheaper design is not built.
8. **Finding 8.** AD69 in `graph/adopt.test.js`: with beagle marked, an admin's adoption of Lionhead fails with reason `protected-concept` and records nothing, and a local caller's adopts it. `graph adopt`'s description says an admin's adoption into a protected concept fails that way. Commit `a2fde2270`.
9. **Finding 9.** PC25 (P18, three levels), PC26 (P20 a relationship out of a ruling, P41 a ruling not needed isn't recorded, P47 `ruling: "x"`), PC27 (P33 to P37, `judge` over hand-made states, and an admin's `delete-concept` of the emptied `ruling` concept refused), PC28 (W7, W8, `writeStep` over a fixture write), PC29 (C5 `recordChange`'s check; C6 every key of an answered entry described in `ENTRY`). Commit `a2fde2270`.

**Left 1 and 4.** `stateOf`'s header says what happens with no assistant key. The code behind P19 (the control concepts filtered out of the protected ones) and P26 (the branch on an unreadable JSON) is gone. Commit `a2fde2270`.

**Mutations, rerun.** The fifteen survivors this round answers (P3, P4, P6, P8, P18, P20, P33, P34, P35, P41, P47, W7, W8, C5, C6), each on its own copy of the tree at `a2fde2270`, run against `protected-concepts.test.js`: 15 killed. P37 was written against the old `judge`, which now reads the openers from each state in the same loop; PC27's case of a concept only the state after puts below another stands for it. X1 against `create-element.test.js`: killed (CE12).

**The story and the ADR.** The story's status is Done. ADR 0100 has Amendment 1, and Decisions 1, 2, 4 and 5 and its Consequences say what changed. The plan lists PC20 to PC29 and AD69. The skill says a node in two protected concepts needs a ruling that names both.

## Round 2

**Diff:** `8f7b0ae79..628f3ed18` (failing tests `c5699cdae`, fix `89de41d74`, the other findings `a2fde2270`, documents `628f3ed18`). Checked on a copy of `628f3ed18` outside the worktree, over the suite's WORLD graph on the Cypher engine.

**Gates.** `protected-concepts.test.js` 29 passed. `graph/create-element` 41, `graph/create-set` 35, `graph/adopt` 69, `graph/batch` 51, `write-path` 13, `graph/link-set` 32, `graph/unlink-set` 21, all passed. `npm test` and a real Neo4j were not run here.

### The three blocking findings

1. **Finding 1, a moved set: closed as reported, open at one remove (finding 10).** With shelf marked too and shelf's ruling cited, `link-set` of toy's superset under shelf's is 403 naming toy, and `create-element` in toy, `update-concept` of toy and `delete-node` of Teddy stay 403 after it. With no ruling, toy's, ball's, `ruling`'s and `protected`'s supersets under free shelf's are each 403; shelf's under `ruling`'s is 403. A hand-made set of toy under shelf's superset is 403 with no ruling and with shelf's, 200 with toy's. `unlink-set` of toy's superset from free shelf's (the owner had linked it) is 403 with no ruling and with shelf's; ball's from toy's is 403 with ball's ruling and 200 with toy's. With both marked and toy under shelf by the owner, the unlink is 403 with either ruling alone, since the set is judged in both states.
2. **Finding 2, a node of two protected concepts: closed.** Shelf marked: `add-to-concept` of Oak into toy is 403 naming shelf with toy's ruling and 403 naming toy with shelf's; into ball with ball's ruling, 403 naming shelf. Teddy into ball with ball's ruling is 403 naming toy, and Red into toy with ball's ruling is 403 naming toy. With the owner having put Oak in toy as well, a relationship out of Oak is 403 with either ruling alone. `move-element` can't cross concepts (`joins-concept`, `leaves-concept`, `different-concepts` answer first); inside toy, Teddy to a set of toy is 403 with no ruling, ball's or shelf's, and 200 with toy's.
3. **Finding 3, a marked header with no superset: closed.** With `widget` marked, a relationship out of it is 403 naming it with no ruling and with toy's, and `add-to-concept` of it into shelf is 403. A relationship into it is 200, and one out of it with a ruling that names it is 200. Toy and ball are held and opened as before.

**In a batch.** A step's op is `create-element` or `add-relationship` only, so `link-set` and `add-to-concept` can't be steps (`step-not-allowed`). With the ops there are: a batch citing shelf's ruling with a step in toy that cites none is 403 at that step; the same step citing toy's ruling passes, and the next step, in shelf, passes by the batch's. A batch citing toy's ruling with a step in toy citing shelf's is 403: the step's own stands. A batch citing a ruling on both passes steps in toy and in shelf that cite none. A step that makes an element in toy by toy's ruling, then a step with a relationship out of that element citing shelf's ruling or none: 403 at the second step. A relationship out of Oak citing toy's ruling after a toy step: 403 naming shelf. A step's `ruling: null` is `invalid-input`.

### New findings

**Blocking**

10. **A ruling on one protected concept still opens another, when the owner's graph has a free concept above the marked one.** `protected.js:226` (`changedKeys`) and `:274` (`judge`). The moved set is judged; the protected concepts below it are not, and their place in the thread changes with it. Probe: the owner links toy's superset under free shelf's (toy is marked, shelf is not), makes and marks crate, and writes a ruling that names crate alone. The admin cites that ruling each time:
    - `create-element` in toy: 403 naming toy.
    - `link-set` of shelf's superset under crate's: 200, entry with `ruling`. Shelf was free before and is opened by crate's ruling after, so both changed keys pass.
    - `create-element` in toy, `update-concept` of toy's description, `delete-node` of Teddy: 200 each, entries with `ruling`.
    - `unlink-set` of shelf's superset from crate's: 200, and the thread is as it was.

    A marked concept whose parent is not marked is an ordinary graph, so AC4 fails there as it did in round 1. **Fix:** after a write, every protected concept whose `up` differs between the state before and the state after, or that only one state holds, must be opened by the ruling in each state that holds it, by that state's `up`. Toy's `up` goes from toy alone to toy, shelf and crate, and crate's ruling doesn't open toy before, so the link is refused naming toy. A free concept linked under toy with toy's ruling still passes, and so does ball's superset under a free concept's with ball's ruling, where no `up` changes. **Tests:** the four steps above, the link refused naming toy; the unlink from crate refused without a ruling that opens toy.

**Non-blocking**

11. **No test has a node in two protected concepts, neither below the other, in one state.** Mutation R10 lets a ruling on any one of a node's concepts in a state open it, and all 29 tests pass: PC21's refusals each come from the state before, where the node is in one concept. On `628f3ed18` the code is right (the Oak probe under finding 2 above; with R10 both answer 200). **Fix:** that probe as a test.
12. **A node the owner put in a concept and in its subconcept is opened by the subconcept's ruling.** With Teddy added to ball by the owner, a relationship out of Teddy citing ball's ruling is 200; a write that names toy's header (Teddy's toy section, `delete-node`) is still 403. An admin can't make that state. Decision 2 allows it as written, but its reason, "in toy only through ball", isn't true of Teddy, and the state can't tell an element of toy's own from one that reaches toy through ball. **Fix:** say so in Decision 2, or keep a concept's own elements apart in `nodesOf` and need an opener for each concept whose own element the node is.

**Nothing refused that the design leaves free.** For an admin with no ruling: a relationship from Oak into Teddy, toy's superset, toy's header, a ruling and `protected`'s header, each 200; `create-element` in shelf, `create-concept`, `update-concept` of shelf, `update-node` of Oak, removing the relationship into Teddy, and `link-set` then `unlink-set` of a new free concept under shelf, each 200. A write in shelf citing toy's ruling records no `ruling`.

**CE12 and CS14.** `withoutGuardRead` leaves out one leading read, and only the guard's own statement, which differs from `ownConcepts`' text inside the 200 characters the log keeps. `create-element` reading `ownConcepts` before its lock fails CE12, and so does `create-element` running `OWN_READ` itself before its lock. The helper doesn't look at the caller; an owner's transaction never starts with that statement unless a write runs it, so nothing is lost today.

### Mutations

10 on `protected.js`, each on a copy, against `protected-concepts.test.js`: 9 killed, 1 survived.

| Id | Mutation | Result | First test to fail |
|---|---|---|---|
| R1 | `needed`: a concept another is below still needs its own opener | killed | PC7 |
| R2 | `needed`: keeps the higher concept and drops the lower | killed | PC7 |
| R3 | `judge`: a node's concepts from the state before only | killed | PC20 |
| R4 | `judge`: a node's concepts from the state after only | killed | PC20 |
| R5 | `judge`: openers always by the state after's `up` | killed | PC20 |
| R6 | `MOVES_TO`: `set-unlinked` left out | killed | PC17 |
| R7 | `MOVES_TO`: `set-linked` left out | killed | PC17 |
| R8 | pairs: the marked header not added to `up` by itself | killed | PC22 |
| R9 | pairs: the step to the marked header's superset not `OPTIONAL` | killed | PC22 |
| R10 | `judge`: a ruling on any one of a node's concepts in a state opens it | survived | |

### Verdict, round 2

**CHANGES_REQUESTED**

Findings 2 and 3 are closed, and finding 1 is closed for the moved set itself. Finding 10 is the same way past the guard at one remove: a ruling on crate opens toy once a free concept above toy is put under crate. Findings 11 and 12 are a test and a sentence or a small change.

## Fixes, round 2

10. **Finding 10, a protected concept moved at one remove.** After a write, every protected concept whose `up` differs between the state before and the state after, or that only one state holds, must be opened by the ruling in each state that holds it, by that state's `up`; one below another such concept needs nothing more. PC30 reproduces the probe: with marked toy under free shelf and a ruling on crate alone, `create-element` in toy, `link-set` of shelf's superset under crate's, `create-element` in toy again and `update-concept` of toy are each 403 naming toy, and shelf isn't linked. Shelf's superset under a free concept's passes with no ruling, and ball's under it passes with ball's ruling. A ruling on toy and crate links shelf under crate. The unlink, which takes crate's protection away from toy, is held too: 403 naming toy with crate's ruling, 403 naming toy among others with none, 200 with the ruling on both. Failing test `a0f4cf85e`, fix `f14872a0a`.
11. **Finding 11.** PC31: shelf marked and Oak put in toy by the owner, a relationship out of Oak is 403 naming shelf with toy's ruling and 403 naming toy with shelf's. R10 rerun on a copy of `f14872a0a`: killed (PC31). Commit `a0f4cf85e`.
12. **Finding 12.** Decision 2 says that when the owner has put a node directly in a concept and in its subconcept, a ruling on the subconcept opens a write that names only that node, and why that is accepted. One correction to the review's reason: an admin can make that state, but only with a ruling that opens the parent, since `add-to-concept` of toy's own element into ball needs one (PC21's Teddy into ball passes with toy's ruling and is refused with ball's). So the state comes from the owner or from a ruling the owner gave on the parent, and a write that names the parent's header stays held. Amendment 2 records findings 10 and 12.

**Mutations, rerun.** R10, and three on the new check (R11 no moved concepts, R12 the state before only, R13 the state after only), each on its own copy of `f14872a0a` against `protected-concepts.test.js`: 4 killed (R10 by PC31, R11 to R13 by PC30).

## Round 3

**Diff:** `b93b94dde..42a914982` (failing tests `a0f4cf85e`, fix `f14872a0a`, documents `42a914982`). Checked on a copy of `42a914982` outside the worktree, over the suite's WORLD graph on the Cypher engine.

**Gates.** `protected-concepts.test.js` 31 passed. `graph/link-set` 32, `graph/unlink-set` 21, `write-path` 13, `graph/batch` 51, `graph/create-element` 41, `graph/create-set` 35, `graph/adopt` 69, all passed. `npm test` and a real Neo4j were not run here.

### The round 2 findings

10. **Finding 10, a protected concept moved at one remove: closed.** Round 2's probe, citing the ruling on crate alone: `link-set` of shelf's superset under crate's is 403 naming toy, and `create-element` in toy, `update-concept` of toy and `delete-node` of Teddy stay 403. Every other answer of the round 2 probes is as it was.
11. **Finding 11: closed.** PC31 holds the Oak probe, and R10 is killed by it.
12. **Finding 12: closed by Decision 2's words.** The correction is right: an admin can put toy's own element in ball, but only with a ruling that opens toy (Teddy into ball is 200 with toy's ruling and 403 with ball's). `create-element` of a Teddy in ball with ball's ruling makes a new node and doesn't touch toy's Teddy. So the state comes from the owner or from a ruling the owner gave on the parent, as Decision 2 now says, and a write that names toy's header is still 403.

### Variants

- **A deeper chain.** The owner has free attic above free shelf above marked toy; crate is marked. Attic's superset under crate's is 403 naming toy with crate's ruling, 403 naming attic and crate with toy's, 403 with none, and 200 with a ruling on toy and crate. Shelf's under crate's with crate's ruling is 403 naming toy. After the ruled link, toy is below crate and crate's ruling opens it, as a ruling on a marked concept opens what is below.
- **Moving out from under.** After that link, with crate's ruling: attic from crate, shelf from attic and toy from shelf are each 403 naming toy; attic from crate is 403 with toy's ruling and 200 with the ruling on both. With toy under marked shelf by the owner, toy from shelf is 403 with shelf's ruling, with toy's and with none, and 200 with a ruling on both.
- **An admin marking.** `add-to-concept` of free shelf's header into `protected` is 403 naming `protected` with no ruling, with toy's and with shelf's. `remove-from-concept` of toy's header and `create-element` in `protected` are 403 the same way, the last as a batch step too.
- **As batch steps.** No allowed step makes these moves. `add-relationship` with `IS_A_SUPERSET_OF`, `HAS_ELEMENT` or `IS_THE_CONCEPT_FOR` answers `reserved-type`, called by itself or as a step.

**Nothing refused that the design leaves free.** With marked toy below them, an admin with no ruling links attic's superset under a free concept's and unlinks it, unlinks shelf's from attic's and links it back, and makes an element in attic: 200 each. Round 2's free writes answer as they did.

### Mutations

8 on the new check in `judge`, each on a copy, against `protected-concepts.test.js`: 6 killed, 2 survived. Both survivors change no answer.

| Id | Mutation | Result | First test to fail |
|---|---|---|---|
| S1 | `sameSet`: a set that only grew counts as the same | killed | PC30 |
| S2 | `sameSet`: a concept only one state holds counts as not moved | survived | |
| S3 | a concept below another moved one is judged too | killed | PC20 |
| S4 | every moved concept is skipped | killed | PC30 |
| S5 | a ruling on a concept above doesn't open a moved one | killed | PC20 |
| S6 | the new check closes nothing | killed | PC30 |
| S7 | opening a moved concept doesn't record the ruling | survived | |
| S8 | the ruling must name every concept above | killed | PC20 |

S2 and S7 were run against every probe of rounds 2 and 3: the answers are the same but for the order of `concepts`. A concept only one state holds gets there by a link, an unlink, a delete or a mark, and the set, the concept or the control concept is a changed key already; a write that moves a concept always names a set the same ruling must open. "Or that only one state holds" in Amendment 2 is true and decides nothing today.

### Verdict, round 3

**APPROVED**

Findings 1 to 3 and 10 to 12 are closed. No new finding. Not run here: `npm test` and a real Neo4j.

## Round 4

**Diff:** `4f2a3cd62..8c44809ac` (suites from staging `731cd7882`, the loop fix `8c44809ac`). The branch has since been rebased and pushed as `5c90e7f8c`; against `8c44809ac`, `protected.js`, `write.js`, the two suites, the other changed suites and ADR 0100 are the same, and `firmware-from-list.test.js` differs only by the newer staging's change to FH7's title and its `want`. Checked on a copy of `8c44809ac` outside the worktree, over the suite's WORLD graph on the Cypher engine.

**Gates.** `protected-concepts.test.js` 31, `loops-sweep.test.js` 29, `firmware-from-list.test.js` 33, `slug-may-repeat.test.js` 42, `rules/retired-rules.test.js` 16, all passed. `npm test` and a real Neo4j were not run here.

### The fix

Before it, `needed` left out a concept when another of the node's concepts was below it, and on a loop each is below the other, so both were left out and the node needed no ruling. Now a concept is left out only when another is strictly below it, and the moved check skips one only when another is strictly above it. Off a loop, strictly below and below are the same, so nothing else changes. Without the `WITH DISTINCT` clauses SW28 still passes, in time, on the Cypher engine (mutations L8 to L10), so only SW29's reading of the source holds them; what they save on Neo4j isn't measured here.

### Probes

Rounds 2 and 3, rerun (`probes2/r2.js` to `r5.js` over this copy): every answer is as it was. The only differences are the random keys and, where a refusal names several concepts, their order, which follows the keys.

The loops (`probes4/loops.js`). Toy is marked, ball is below toy, the owner's rulings name toy, ball and shelf. Each line is an admin's write.

- **L0, no loop, for comparison.** Shelf marked and under toy (the owner's link). With shelf's ruling, `update-concept` of toy, a relationship out of Teddy and `create-element` in toy are 403 naming toy. With toy's ruling, `create-element` in shelf is 200.
- **L1, two marked concepts on one loop the owner made.** Shelf marked; toy's superset under shelf's and shelf's under toy's. With no ruling, `create-element` in toy and a relationship out of Teddy are each 403 naming shelf and toy; before the fix the relationship was 200 with no ruling, which is the hole Amendment 3 names. With shelf's ruling alone: `create-element` in toy, `update-concept` of toy, a relationship out of Teddy and `delete-node` of Teddy are 200. With toy's ruling alone: `create-element` in shelf, `update-concept` of shelf and a relationship out of Oak are 200. Ball's ruling on toy: 403. `unlink-set` of toy from shelf is 403 naming toy with shelf's ruling, 403 naming both with none, and 200 with toy's.
- **L2, a marked concept on a loop with a free one.** The owner loops toy with free shelf. `create-element` in shelf with no ruling is 403 naming shelf and toy. With shelf's ruling, written for a concept that was free, `create-element` in shelf, `update-concept` of toy and `delete-node` of Teddy are 200.
- **L3, a loop the write makes.** Toy and shelf marked, unrelated: toy's superset under shelf's, and shelf's under toy's, are each 403 naming shelf with toy's ruling. Shelf under toy by the owner: closing the loop (toy's superset under shelf's) is 403 with shelf's ruling and 200 with toy's; after it, shelf's ruling opens toy (`update-concept`, `create-element`, `delete-node` of Teddy, 200 each), where before the link it was 403. The same with ball: toy's superset under ball's is 200 with toy's ruling, and then ball's ruling opens toy's header and Teddy. The owner then deletes toy's ruling: toy's ruling is refused as no ruling, and ball's still opens toy. With free shelf: shelf's superset under toy's, then toy's under shelf's, each 200 with toy's ruling; shelf's ruling then opens toy.
- **L4, as batch steps.** The loop is the owner's; no allowed step can make one. Steps of `create-element` and `add-relationship` follow L1: a batch citing shelf's ruling makes an element in toy; a step citing shelf's ruling adds a relationship out of Teddy; a batch citing toy's ruling adds one out of Oak; each 200. A batch with no ruling, or citing ball's, is 403 at step 0 naming shelf and toy. With no loop, a batch citing shelf's ruling with a step in toy is 403 naming toy.

### Findings

**Blocking**

13. **On a loop, a ruling on one concept opens the others, and an admin can make the loop with the higher concept's ruling alone.** `protected.js:296` and `:311` (a ruling opens `c` when it names any concept in `up(c)`), with `needed` and the moved check now keeping each concept on a loop. L1 is the rule Amendment 3 writes. On a loop the owner made, it follows from Decision 2's words, since each concept is above the other. L3 is the trouble. Toy's ruling opens ball, since ball is below toy, so an admin holding it may put toy's superset under ball's; from then on ball's ruling opens toy's header and toy's own elements, and it still does after the owner deletes toy's ruling. Decision 2 says a ruling on a subconcept opens "not its parent's own nodes", and that sentence wasn't amended. With no loop this can't be done: a ruling on toy alone can't make ball's ruling open toy, and round 3's ruled link of toy under crate needed a ruling that named both. The same holds for a free concept: a ruling the owner wrote for free shelf opens toy once an admin holding toy's ruling has looped them. **Fix:** a ruling opens `c` when it names `c`, or names a protected concept strictly above `c` (above it and not below it). Then a node of concepts on one loop needs a ruling that names each of them; closing a loop needs a ruling that names every protected concept on it; and a concept strictly above the loop still opens it. On a copy with that change at the two lines: `protected-concepts.test.js` 31 passed; the loop probes answer 403 for every L1, L2 and L3 write above that passes with one concept's ruling, a ruling on toy and shelf both still closes and opens the loop, and toy's ruling still opens toy's header. The one test that changes is SW28's ruled Nemo move, which then needs a ruling that names bird as well as fish (or expects 403 naming bird). Amendment 3's item 1 and Decision 2's "What it opens" say the new rule. **Tests:** L1 with one concept's ruling refused, naming the other; L3's closing link refused with toy's ruling alone, naming ball; the same link passing with a ruling on toy and ball.

**Non-blocking**

14. **FH7's new check binds four files for a reason that held one story's diff, and misses where that story's message lives.** `test/operations/graph/firmware-from-list.test.js` FH7. Story 110's AC4 says no new code, field or message uses the word "protected". The merge-base check held that while its branch was open; on staging it checks nothing, and on any later branch that adds the word under `src/` it fails, so it had to go. Its replacement forbids the word in `_concepts.js`, `_elements.js`, `_memberships.js` and `_sets.js` from now on, which AC4 never asked, and doesn't look at `index.js`, `declaration.js` and `src/lib/installedFirmware.js`, where `firmware-unlisted` and its words are. **Fix:** hold AC4 by what the story made: the words of `firmware-unlisted` as GT1 answers them, and the `when` of the six firmware codes as the list answers them, hold no "protected". Then the four files' check can go.
15. **No test has two moved protected concepts on one loop.** Mutation L3 (the moved check keeps the old, non-strict skip) survives. SW28's `link-set` of Box under Fish moves toy alone; bird and fish stay as they were. **Test:** a link that makes a loop of two marked concepts, with a ruling that names one, refused naming the other (under finding 13's rule) or passing (under Amendment 3's).

GT7 holds what its story meant. AC6's "write.js is unchanged" was a scope line of that story's own diff; what it guarded, that `firmware-unlisted` isn't refused inside `writeStep`, is the text check GT7 keeps and the answers GT1 to GT6 hold. SR6 and RF8 compare `ownInputs`, as the twelve earlier suites do, and PC18 holds `ruling` on every write.

### Mutations

10 on the changed lines of `protected.js`, each on a copy, against `protected-concepts.test.js` and `loops-sweep.test.js`: 8 killed, 2 survived.

| Id | Mutation | Result | First test to fail |
|---|---|---|---|
| L1 | `strictlyBelow` is below, loop or not (the code before the fix, in both places) | killed | SW28 |
| L2 | `needed` uses below, loop or not; the moved check stays strict | killed | SW28 |
| L3 | the moved check uses below, loop or not; `needed` stays strict | survived | |
| L4 | `needed` keeps the higher concept and drops the lower | killed | PC7 |
| L5 | the moved check judges the lower moved concept and skips the higher | killed | PC20 |
| L6 | `upOf` answers an empty set for a concept with no `up` | survived | |
| L7 | `strictlyBelow`'s second clause tests a concept against itself, so nothing is left out | killed | PC7 |
| L8 | pairs: no `WITH DISTINCT` after the walk from the marked superset | killed | SW29 |
| L9 | `nodesOf`: no `WITH DISTINCT` after the thread walk | killed | SW29 |
| L10 | every `WITH DISTINCT` becomes `WITH` | killed | SW29 |

L3 is finding 15. L6 changes no answer: `needed` takes its concepts from `byNode` and the moved check from `up`, so every concept `upOf` is asked about is in `up`, and the fallback is never used. L8 to L10 are killed by SW29 alone.

### Verdict, round 4

**CHANGES_REQUESTED**

The fix closes the hole it names: on a loop of two protected concepts a write needs a ruling, and every probe of rounds 2 and 3 answers as before. Finding 13 is the rule it chose. A ruling on any concept on a loop opens them all, and an admin holding only the higher concept's ruling can close a loop, after which a subconcept's ruling, or a ruling written for a free concept, opens the parent's own nodes. What the admin opened that way outlives the parent's ruling. A ruling that opens a concept named on it, or one strictly above it, keeps Decision 2 true on loops; the alternative is the owner ruling that Amendment 3 stands, with its consequence written into it. Findings 14 and 15 are tests.

## Fixes, round 4

13. **Finding 13, a ruling on one concept of a loop opened the others.** A ruling now opens a protected concept when it names it, or names a protected concept strictly above it: above it and not also below it (`opens` in `protected.js`, at the two opener lines). A node of concepts on one loop needs a ruling that names each of them; closing a loop of protected concepts needs one that names every concept on it, or a protected concept strictly above the loop. Failing tests first: PC32 (toy's superset under ball's is 403 naming ball with toy's ruling, 403 naming toy with ball's, 200 with a ruling on both), PC33 (once the owner loops toy under ball, ball's ruling is refused on toy's header, a new element in toy and a relationship out of Teddy, naming toy; toy's ruling is refused in ball, naming ball; a ruling on both opens toy) and PC34 (L2: once the owner loops toy with free shelf, shelf's ruling is refused naming toy and toy's in shelf naming shelf). Each failed before the change at 200. SW28's move of Nemo citing the fish ruling is now 403 naming bird, and a ruling on bird and fish moves it. Decision 2's "What it opens" and Amendment 3 say the rule; Amendment 3 is rewritten, and its old item 1 is gone. Commit `516fd148e`.
14. **Finding 14.** FH7's four-file ban is gone. It now checks the words `firmware-unlisted` answers to GT1's eight writes and its command, and the `when` of `firmware-unlisted` and the six firmware codes as the list route answers them, each code listed at least once. Adding the word to `firmware-prunes`' `when`, on the worktree and put back, fails FH7. FH7's other asserts stay. Story 110's test plan says so. Commit `ab306f22a`.
15. **Finding 15.** PC35: toy and ball on one loop under free shelf, under marked crate; `unlink-set` of shelf from crate moves both, and neither is in a changed key's concepts. Crate's ruling is 403 naming ball and toy; a ruling on crate, toy and ball is 200. Mutation L3 (the moved check skips on below, not strictly below), on the worktree and put back: killed by PC35. Commit `516fd148e`.

**Gates.** Each run alone: `protected-concepts.test.js` 35, `loops-sweep.test.js` 29, `firmware-from-list.test.js` 33, `write-path.test.js` 13, `graph/batch.test.js` 51, `graph/link-set.test.js` 32, `graph/unlink-set.test.js` 21, all passed; `harness-lint.sh` clean; the full `node test/operations.test.js` 3146 passed, 0 failed, 20 skipped. `~/.tapestry/lmdb` absent afterwards.

## Round 5

**Diff:** `526318d39..cc882a656` (the ruling's opener `516fd148e`, FH7 `ab306f22a`, the answers `cc882a656`). Checked on a copy of `cc882a656` outside the worktree, over the suite's WORLD graph on the Cypher engine.

**Gates.** `protected-concepts.test.js` 35, `loops-sweep.test.js` 29, `firmware-from-list.test.js` 33, all passed. `npm test` and a real Neo4j were not run here.

### The round 4 findings

13. **Closed.** `opens` lets a ruling open a concept it names, or one a concept it names is strictly above; on a loop, naming one concept opens nothing of the other's. Round 4's loop probes, rerun, answer as the copy with that rule did in round 4, line for line: on L1 and L2 one concept's ruling is 403 naming the other; L3's closing link with toy's ruling alone is 403, naming the lower concept, ball or shelf, so ball's and shelf's rulings never come to open toy; L4's batch steps follow L1. A ruling on toy and shelf closes the loop and opens both, and toy's ruling still opens toy's header. Decision 2 and Amendment 3 say the rule, and Amendment 3 item 3 names the consequence for closing a loop.
14. **Closed.** FH7 checks the words `firmware-unlisted` answers to GT1's eight writes and its command, and the `when` of the seven codes the list answers; the four-file ban is gone. A copy whose `firmware-unlisted` message says "Nothing protected changed" fails FH7, and GT1, which holds the words as written.
15. **Closed.** PC35 moves two concepts of one loop. Round 4's mutation L3 (the moved check without the strict skip), rerun: killed by PC35.

### Probes

Rounds 2 and 3, rerun: every answer is as it was, but for the random keys and the order of a refusal's concepts, which follows them.

New loop variants (`probes4/v5.js`). Toy and ball are on one loop; crate is marked, created by the owner with free attic and bin.

- **V1, a concept strictly above a loop that is on a second loop.** Toy's and ball's loop is under crate, and crate is on a loop with attic, all by the owner. A relationship out of Teddy is 403 naming ball and toy with no ruling, 403 naming ball with toy's ruling, and 200 with crate's, with attic's, or with one on toy and ball. `update-concept` of toy is 200 with crate's or attic's ruling and 403 with ball's. `update-concept` of crate is 403 with attic's ruling and 200 with crate's; of attic, 403 with crate's. A relationship out of crate's superset, a node of both crate and attic, is 403 naming attic with crate's ruling and 200 with a ruling on both. Breaking crate's loop is the same: 403 naming attic with crate's ruling, 200 with both.
- **V2, the second loop built by an admin.** Toy under marked crate. Attic's superset under crate's is 200 with crate's ruling. Closing the loop (crate's under attic's) is 403 naming attic with crate's ruling, 403 naming crate with attic's, and 200 with a ruling on both. After it, attic's ruling opens toy, since attic is now strictly above toy, and still doesn't open crate. That is round 3's standard: a ruling naming both concepts may put one above the other.
- **V3, a concept strictly above a loop closed into it.** Crate's superset under ball's is 403 naming ball and toy with crate's ruling, 403 naming crate with a ruling on toy and ball, and 200 with a ruling on all three. After it, crate's ruling no longer opens toy (403 naming toy).
- **V4, a loop moved out from under.** `unlink-set` of toy from crate is 403 naming ball and toy with crate's ruling, 403 naming crate with a ruling on toy and ball, and 200 with a ruling on all three.
- **V5, a superset under itself.** Toy's superset under itself, by the owner. Toy's ruling opens Teddy; ball's ruling opens Red and not toy's header; Red with no ruling is 403 naming ball.

No new finding. In every variant, an admin closed or broke a loop of protected concepts only with a ruling that named each of them; a ruling on a concept strictly above the whole loop should do the same by the rule, and wasn't probed.

### Mutations

6 on `opens`, each on a copy, against `protected-concepts.test.js` and `loops-sweep.test.js`: 5 killed, 1 survived.

| Id | Mutation | Result | First test to fail |
|---|---|---|---|
| O1 | naming the concept itself doesn't open it | killed | PC5 |
| O2 | only the concept named opens; none above it does | killed | PC7 |
| O3 | any concept above opens, loop or not (round 4's rule) | killed | PC32 |
| O4 | the strict test turned round: a concept strictly below opens | killed | PC7 |
| O5 | `every` for `some`: the ruling must name every concept in `up` | killed | PC7 |
| O6 | the strict test keeps only its second clause (not below) | survived | |

O6 changes no answer: `opens` walks `upOf(s, c)`, so each `o` it tries is already above `c`, and the first clause of `strictlyBelow(s, c, o)` is always true there. L3 from round 4, rerun: killed (PC35).

### Verdict, round 5

**APPROVED**

Findings 13 to 15 are closed. On a loop a ruling opens only the concepts it names, a concept strictly above the loop opens all of it, and in every variant tried an admin closed or broke a loop of protected concepts only with a ruling that named each of them. Not run here: `npm test` and a real Neo4j.
