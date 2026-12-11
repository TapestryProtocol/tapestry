# Review: Story 104, a concept's superset goes under word's (R10)

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11
**Diff:** `git diff 1b3388e1c..bdd3d4023`, the story's four commits: the design (`56ad967aa`), the ADR's status and the measurement of question 1 (`8d75bb770`), the failing tests (`a71bf1aad`), the code (`bdd3d4023`). `1b3388e1c` is story 102's code commit, which this branch sits on.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] The two new suites, on the build: `graph/word-link` 32 passed, 0 failed; `lifecycle/word-over-concepts` 15 passed.
- [x] The suites the story changed or leans on, each run alone with `node`, all passing. Under `graph/`: `create-concept` 46, `delete-concept` 57, `link-set` 32, `unlink-set` 21, `loops` 25, `loops-sweep` 24, `sets-reached` 25, `list-concepts` 20, `list-concepts-one` 15, `list-concepts-placement` 14, `list-concepts-agent-through-cli` 1, `describe-concept` 21, `list-sets` 14, `list-misfits` 25, `list-misfits-whole-graph` 33, `list-misfits-agent-through-cli` 1, `create-element` 41. Under `lifecycle/`: `migrate` 27, `migrate-job` 6, `status` 10, `status-firmware` 25, `seed-firmware` 40, `seed-firmware-target` 34. `help-matches-answers` 23. All 23 suites under `rules/`, 0 failed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports one, L1: this review is PASS WITH FIXES and the story's status is Draft. The status stays as it is while the merge is held, and is left for whoever closes the story.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0104 and the five amendments, and the code the change calls or races: `S.lockNode`, `S.lockNodes`, `S.linkUnder`, `S.firmwareLoops`, `S.reachedBySuperset` and `S.kindOf` in `_sets.js`, `K.supersetsOf`, `K.ownConcepts` and `K.isFirmware` in `_concepts.js`, delete-concept's locks and `_removal.js:410-430`, `lifecycle/_system.js:90-93`, `src/lib/neo4j-driver.js:92-107`, `_schemas.js:252-356`, `src/api/normalize/index.js:5997-6260`, and ADR 0102's Context 6 and Measured.
- [x] The firmware specification's engine was run again over the fifteen cases of ADR 0104's Context 3. Each answer is the one the table records. The manifest's figures in Context 10 were counted again from `firmware/versions/v1.0.0/manifest.json`: seventeen supersets directly under word's, 26 concepts reached, the fourteen named outside.
- [x] 77 mutation runs on a copy of the tree in a scratch folder, one suite at a time, each file put back after its run and compared with the worktree at the end. Section Mutations lists them. The worktree was never changed.
- [x] Question 1's measurement was taken again, on the build, in the harness. Section Question 1 holds it.
- [x] Four probes outside the suites, named in the findings that use them.
- [x] After every run `~/.tapestry/lmdb` didn't exist.
- [ ] Nothing was run against Neo4j, by the build or by this review. Findings 1 and 2 say what that leaves untried.

## Spec and ADR adherence

- [x] **AC1, AC2.** create-concept merges one `IS_A_SUPERSET_OF` link from word's superset to the new superset, after the memberships and in the same transaction (`create-concept.js:147`). A repeat writes nothing (WL2, WL3). K01, C01, C02, C05 and C06 are killed. WL5 and WL6 hold R10 with the link and its breach without.
- [x] **AC3.** No lock is added. C03, a lock on word's superset, is killed by WL7.
- [x] **AC4.** `delete-concept.js` changes in its description only. WL9 holds the dry run, the delete and that nothing dangles. Read from the code: delete-concept locks the header and then its supersets before it reads the parts (`delete-concept.js:100-111`), so it sees a link unlink-set gave back a moment earlier.
- [x] **AC5, AC6.** link-set takes a concept under another and leaves word's link (WL11, WL12); S01, S03, S04 and S05 are killed. A plain set under word's superset is still judged (WL14; S06 killed). The change reaches further than a person's concepts (finding 3), and no test holds it to word's superset alone (finding 6).
- [x] **AC7.** `S.firmwareLoops` is not in the diff. S07, which leaves word's superset out of it, is killed by WL15. Two other writes can close the same loop (finding 4).
- [x] **AC8.** `word-link` comes after `firmware-link` and the peer's claim and before the delete (`unlink-set.js:104-108`). U01, U02, U04, U14, U16 and U18 are killed. Who is owed the link is held for one case of four (finding 5).
- [x] **AC9.** U05 to U13 and U17 are killed. The order of the two changes and the absence of a lock on word's superset are not held (finding 7).
- [x] **AC10 to AC13, AC15.** The entry is third, requires `tapestry-keys`, reads as applied on a second run and with no word concept. M01 to M16, M19, M23 and G01 are killed.
- [ ] **AC14.** WM12 and WM13 hold the two races through the fake. That every lock is taken before the read is held by the statement's text alone (finding 7), and the statement has never met Neo4j (findings 1 and 2).
- [x] **AC16.** WL27 and WL28. U03, word's superset read for a plain set, is killed by `sets-reached`'s RS12.
- [x] **AC17.** WL29 and WL30 hold the readers of Decision 16's table that they call. Probe: `lifecycle seed-firmware` run again over a seeded graph with a concept under word's superset answers 460 unchanged and leaves the link. WL29 no longer says what word's verdict is (finding 9).
- [x] **AC18, AC19.** WL31 and WL0. The helper parts from the engine in one case no test reaches (finding 10).
- [x] **AC20.** The descriptions, the catalog and the skill say what the answers are. No added line and no commit message names a task id or a person. Seven sentences are held by no test (finding 12).
- [x] **AC21.** `git diff --name-only 1b3388e1c..HEAD` names nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `src/firmware/target.js` calls `K.conceptNodes`, whose answer gained `under`; it doesn't read it, and `seed-firmware-target` passes, 34 of 34.
- [x] **AC22.** ADRs 0016, 0028, 0101, 0102 and graph-operations-foundation/0003 each gain four lines at their end and lose none.
- [ ] **AC23.** Not met. Measured holds question 1 from the harness and none of the five figures the criterion asks for on Neo4j 5.26 (finding 2).

## Question 1

The merge is held for the owner on ADR 0104's first open question. This review doesn't rule on it. It checked the measurement, and lists what each way out touches.

**The measurement is right.** Taken again on 2026-12-11 on the build, where create-concept writes the link itself, through the real catalog over `cypherEngine.js` with `seedFirmwareFixtures.js`'s `runSeed`. On each install: `graph create-concept` of `lamp`, `graph create-element` of Anglepoise, `graph describe-node`, `graph list-misfits` over the whole graph, by word and by lamp. Then the same with the link cut by hand.

| Install | Word's schema, `word.wordTypes` | create-element's `concepts` | describe-node | list-misfits |
|---|---|---|---|---|
| `lifecycle seed-firmware` on an empty graph | no allowed list | lamp fits; word `fits: null, waiting: true` | lamp fits, word fits | Anglepoise in none |
| the old install, with the harness's two stand-in values | a list of 2 | word `fits: false`, `word.wordTypes.0` and `.1` | word `fits: false` | named over the whole graph and by word, `element-fits-schema`, `invalid-fields`; not by lamp |
| the old install with the 41 keys the real step collects | a list of 41, `word` among them | word `fits: false`, `word.wordTypes.1` | word `fits: false` | the same |
| `lifecycle seed-firmware` over the old install | the old install's list, kept | as on the old install | word `fits: false` | the same |

Every row agrees with ADR 0104's table. Without the link Anglepoise's only concept is lamp on every row, and it fits. `graph create-element` answered `created` on every row.

**Which installs are affected.** An instance whose word schema holds `items.enum` under `word.wordTypes`. By the harness that is an instance `POST /api/firmware/install` set up, and one where `lifecycle seed-firmware` later ran over that install. An instance `lifecycle seed-firmware` set up on an empty graph is not affected. One case the ADR doesn't name: the seeded graph holds five `ENUMERATES` relationships, and `POST /api/normalize/apply-enumerations` writes the list wherever it finds one that ends at word's schema (`src/api/normalize/index.js:6003-6260`), so that route run on a seeded instance would make it an affected one. Read from the code; not run. No live instance was read, so which route set up each hosted brain is not known here.

**What each reader shows there,** for each element of a concept under word's superset: `graph create-element`, and by the code the other writes that answer `concepts` (`graph add-to-concept`, `graph move-element`, `graph update-node`), list word with `fits: false` and the problem at `word.wordTypes.<n>`, and still write. `graph describe-node` shows word `fits: false`. `graph list-misfits` names the element over the whole graph and with word as `concept`, and not with its own concept. `rules check`'s `element-fits-schema` judges through the same `X.judge` (`src/operations/rules/element-fits-schema.js:61-63`), so it should find the same; that was read and not run. No write is refused. On such an instance the migration turns every element of every own concept into a misfit of word in one run, and its plan and report say nothing of it.

**Two things the Measured section could add.** On the seeded install `graph list-misfits` by word already names 44 nodes, firmware's own, with and without the link. On the old install the whole-graph list already names lamp's primary property before any element is made. Neither comes from this story, and both are what a reader of those lists will see beside the new entries.

**The ways it could be resolved, and what each touches.** `src/operations/catalog/lifecycle/_seed.js` and `firmware/` may not change in this epic.

1. **The fit readers set word's allowed list aside.** `src/operations/catalog/graph/_schemas.js`, in `check`, beside the errors about `graphContext` it already sets aside: an `enum` error under `/word/wordTypes/`, when the concept judged is word. It covers the writes' `concepts`, describe-node, list-misfits and `rules check`, since all go through that file, and touches no protected path. It is a ruling on what word's schema means, so it wants an ADR and tests over `todayState()`. The list stays in the graph, and readers outside the operations still see it.
2. **The writes keep the list true.** create-concept and the migration add a concept's key to the list where word's schema has one, and delete-concept takes it out. It touches `create-concept.js`, `delete-concept.js` and `_migrations.js`, and writes the JSON of a firmware node, which every operation refuses today (`firmware-concept`). Whether a later `lifecycle seed-firmware` leaves the edited schema alone is in `_seed.js` and was not read here.
3. **A migration takes the list out.** A new entry in `_migrations.js`, or a step of this one, that puts word's `wordTypes.items` back to the firmware file's. It touches `_migrations.js` alone and also writes a firmware node. A reinstall by the old route puts the list back, and `lifecycle status` would then show the migration as not applied, as it does for the others.
4. **The old step refreshes the list.** `POST /api/normalize/apply-enumerations` builds it from the elements of the concept-header concept, and create-concept makes each header one. It touches no code. It has to run again after every new concept, it reads each header's entry in the tapestry-store and falls back to the header's name, which is not the key for a name of two words, and it is one of the routes the operations replace. Read from the code; not run.
5. **The install stops writing the list.** The manifest's `concept-headers` enumeration, `src/firmware/install.js`, or `lifecycle seed-firmware` putting word's schema back on contact. Each is a protected path, so it is another task's, and instances already set up still need way 3.
6. **The link waits where the list is.** create-concept, unlink-set's restore and the migration write no link on a graph whose word schema holds the list, and `lifecycle status` says why. It touches `create-concept.js`, `unlink-set.js` and `_migrations.js`. R10 stays broken on those instances from a concept's first element (W4), and the operations then behave differently by install route.
7. **Merge as built.** The elements read as misfits of word on those instances and no write is refused. It touches the catalog and the skill, which would have to say so, and the migration's plan, which should at least count what it is about to turn into misfits.

## Findings

### Blocking

None in the code against ADR 0104 as accepted. The merge is held by question 1, and by finding 2's trial, which the ADR's own Measured and AC23 ask for.

### Non-blocking

1. **Medium. A batch reads the reach with the one shape ADR 0102 measured as slow, and the sweep was told it needn't run it.** `_migrations.js:429`; `loops-sweep.test.js:494` and `:480`; ADR 0102 Context 6 and Decision 14. The batch tests each superset with `EXISTS { MATCH (w)-[:IS_A_SUPERSET_OF*0..]->(s) }`. ADR 0102 found on Neo4j 5.26 that an `EXISTS` over a variable-length path is not pruned: where it finds nothing it tries every route, 22.7 seconds for one test under five sets that are each under the other four, and it was ended at 60 seconds with six. The supersets of a batch are the unreached ones, so finding nothing is the usual case, up to 500 times in one transaction that holds 500 locks. Story 102 lets link-set make such loops, and after this story every concept made hangs under word's superset, so word's thread is where they will be. Decision 14 of ADR 0102 rewrote four statements for this reason and Decision 16 added a sweep so that a new reader would be caught. The build put `_migrations.js` on the sweep's list with no operation and the reason that the match "takes each relationship once on a loop", which is the cost Context 6 describes. The entry for `_concepts.js` still says its path is text "which no operation runs"; since this story `owedWordLink` (`_concepts.js:889`) runs one in every unlink-set of a superset. The plan's two reads end in `RETURN DISTINCT`, the shape ADR 0102 measured as pruned. Read from the code and from ADR 0102's figures; not measured here. Fix: read the reach once a batch in the pruned shape (the supersets below word's, each once, then `s IN` that list); name `graph unlink-set` for `_concepts.js` and give the migration a call in the sweep over a loop under word's superset; profile the three statements in finding 2's trial.

2. **Medium. Nothing of the migration or of unlink-set's new reads has run on Neo4j, and AC23 asks for five figures from it.** ADR 0104 Measured (`:159-167`); the story's AC23; `_migrations.js:420-431`; `src/lib/neo4j-driver.js:92-107`. What is untried:
   - whether Neo4j 5.26 takes the batch statement at all: a `SET` and `REMOVE`, a `collect`, a second `MATCH`, `EXISTS { … }` in a `WITH`, and a `MERGE` inside `FOREACH`. Each form is documented Cypher. Only `cypherEngine.js` has run them together.
   - whether every lock is taken before the first read. The statement relies on `collect` being eager. By Neo4j's rules a lock a `SET` takes is held to the end of the transaction, and `writeCypher` runs one statement as one transaction, so the claim is likely to hold.
   - what `linked` and `alreadyReached` count when a batch holds a superset and one below it. The fake reads every reach before any merge. Neo4j may or may not, and either leaves R10 kept (W7).
   - what a deadlock does. `writeCypher` calls `session.run`, with no retry, where the graph writes go through `executeWrite`. A batch ended by `DeadlockDetected` fails the job with the earlier batches committed. A second run finishes the work, since the migration reads the graph each time.
   - the statements' plans. `_migrations.js:370`, `:374`, `:423` and `:427`, and `_concepts.js:889`, name `Superset` or no label where the key's rule and the address index are on `TapestryNode`. `(jh {uuid: $js})` has no label at all, and `lifecycle status` runs it on every call. Every other statement in these files names `TapestryNode`.

   A trial on a throwaway Neo4j 5.26 is needed before the merge. It is small: the plan and one apply over a few concepts, one of them under another and one under a dense loop, with `PROFILE`. Story 102 made such a trial and recorded it. Fix: make it, record it under Measured, add `TapestryNode` to the five statements, and either take AC23's remaining figures or rewrite AC23 and Measured to say which are left and to whom.

3. **Medium. link-set no longer protects firmware's own links from word's superset.** `_sets.js:206`, `:466`; ADR 0104 Decision 7; ADR 0028 Decision 6. The plain read leaves out every superset under word's, firmware's among them. Probe, over WORDS: `graph link-set` with firmware set's superset as `set` and pet's superset as `parent` answers `linked`. With the plain filter taken out it is refused `firmware-prunes`, "would leave the earlier link from" word's superset, as before the story. The link from word's superset to set's is one firmware's manifest makes, and the old install's prune deletes it once set's superset is also below word's through pet. Decision 7's words allow this: "a link from word's superset to any superset is never a reason". R10 needs less: only the links to concepts owed one. The same widening lets a caller link an own superset straight under word's when it is already below it, which is the mend the migration makes and is wanted. Fix: the owner rules whether Decision 7 means any superset. If it means the owed ones, the plain read leaves out the supersets whose link from word's is not firmware's own (`S.isFirmwareLink`), and WL14 gains the probe's case.

4. **Low. unlink-set's restore and the migration can close the loop through word's superset that link-set refuses.** `unlink-set.js:144-147`; `_migrations.js:431`; ADR 0104 Decision 8. Probe, over SEED, where cat has no link from word's: `graph link-set` with word's superset as `set` and cat's superset as `parent` answers `linked`, since no firmware superset is above cat's. Then, with cat's superset also under beagle's, `graph unlink-set` of cat from beagle answers `wordLink: 'restored'`, and the graph holds word's superset over cat's and cat's over word's. `graph link-set` asked for that same link is refused `firmware-prunes`. The migration's test is whether word's superset reaches the superset, so it writes the same link. It needs word's superset put under a concept made before this story, which nobody is known to have done. The engine breaks no rule on it (W14); the harm is the old install's prune (ADR 0102 Context 8). Fix: both leave out a superset that is above word's superset, the migration counts it as a fourth kind, and Decision 11 names it.

5. **Low. Who is owed the link is held for one case of four.** `_concepts.js:887-893`; WL19. K03 (another author's concept taken as owed), K04 (a firmware concept), K06 (the JSON schema node counted only directly in the JSON schema concept's superset) and K09 (the header labels dropped) all pass every suite. The code is right in the two that could be probed: over WORDS, unlink-set of theirs from word's superset and from pet's answers `unlinked` with `wordLink: null`, and of firmware dog's superset from pet's the same, with no link written. unlink-set refuses a firmware concept under word's as `firmware-link` first, so K04 shows only in the restore. Fix: WL19 gains theirs under word's superset; a test of the restore asks dog and theirs taken from under pet; a concept whose JSON schema node is in a set below the JSON schema concept's superset is refused `word-link`.

6. **Low. No test holds the plain read to word's superset.** `_sets.js:466`. S02 and S08 read every covered firmware superset for plain sets only, and `word-link`, `link-set`, `loops` and `loops-sweep` pass. Under them a link that leaves a superset redundant under set's or graph's superset would be taken. Fix: a link-set test with a superset under firmware set's superset made redundant, refused `firmware-prunes`.

7. **Low. Four claims about locks and order rest on nothing a mutant can fail.** U20 adds a lock on word's superset to the restore and passes; Decision 10 says it takes none beyond the set's. M20 drops the `collect`, so each reach is read as its own lock is taken, and passes; M21 locks in descending order and passes: WM11 looks at where three words stand in the statement's text (`word-over-concepts.test.js:329-334`). U15 records `set-linked` before `set-unlinked` and passes. Fix: WL21 looks for a lock statement after the delete and finds none, and holds the order of the two changes; WM11's fake logs the order in which the statement's clauses ran, or the trial of finding 2 stands for it and the test plan says so.

8. **Low. Word with two supersets, and an instance with no assistant key.** `_concepts.js:865-873`, `:883`. K08 takes the last of word's supersets where create-concept's `supersetsOf` takes the first, and passes: no seed gives word two. K10 lets `owedWordLink` read with no assistant key and passes. Fix: one seed with a second superset for word, or a sentence in Decision 1 that word has one; WL25 run with no assistant key.

9. **Low. Question 1's answer is in the ADR and in no suite, and two tests were loosened in the code commit.** `word-link.test.js:659-688` (WL29), `:550-555` (WL24). WL29 asked for word `fits: null, waiting: true` in the failing-tests commit and now asks only that word is not a misfit, since SEED's word has no JSON schema node; the story's Notes say so. WL24's title lost "nested is then outside word's superset": in WORDS Shelf is also under firmware set's superset, so the case Decision 11 names is made by hand in WM9. Whatever the owner rules on question 1 will be a change to what the four installs answer, and `seededState()`, `todayState()` and `seededOverTodayState()` are there to hold it. Fix: a suite of the four rows above, to be changed with the ruling; WL24 over a Shelf under pet's superset alone.

10. **Low. With no JSON schema concept in the graph, the helper and `owedWordLink` read the other way from the engine.** `test/helpers/r10.js:71`; `_concepts.js:883`; `engine.js:103-106`, `:138`. The engine reads every intension as a JSON schema until that concept is in. The helper reads none as one: probe, a graph of word, cat under word's superset and one element, with no JSON schema concept, and `r10Breaks` names the element where the engine names nothing. `owedWordLink` answers that no concept is owed. create-concept refuses `not-installed` on such a graph, and no seed is one. Fix: the helper's header and Decision 2 say so, or both follow the engine.

11. **Low. The migration's report can't say how many of its links made misfits, and its plan doesn't look.** Section Question 1. Whichever way question 1 goes, a plan that reads whether word's schema holds a list costs one read and lets `lifecycle status` and the report say it. Fix: with the ruling.

12. **Low. Seven sentences and counts held by no test, and two that say a little less than the code does.** L01 (the `when` of `firmware-prunes` without word's link), G04 (`run-tapestry-keys-first`'s `when`), D01 (delete-concept's sentence), M18 (the report's "Left out" sentence), M22 (the report's twenty names), M24 (`no-superset` counted as `no-json-schema`) and M26 (no progress reported) pass every suite run. The skill says unlink-set links a superset under word's again when it leaves "the only parent that put it under word's" (`clients/cli/skill/SKILL.md`); the code gives the link back whenever no direct link is left, also when another parent still reaches it and when word's never reached it. unlink-set's own description has it right. Fix: WL32 and `help-matches-answers` take the three sentences; WM8 asks the report's words and a concept with no superset; the skill's sentence follows the description.

13. **Low. The story's papers.** Its Status is Draft and its criteria unticked, which is right while the merge is held. The test plan and the suite have no WL10. ADR 0104's Implementation notes end with three things "Not checked"; the story's Notes answer the first and third, and the second, whether the fakes run the walk in the plan's form, is answered by WM4 to WM9 passing.

### The story's Notes

Each deviation was read against the code and the suites.

- **WORDS with firmware's links, MAIN's set made by hand, WL8 on `graphFake.js`, WL28's comparison:** sound. WORDS as built is what makes finding 3's probe and WL18 possible.
- **WL29:** sound as a reason, with finding 9.
- **unlink-set reads word's superset only for a superset:** sound, and U03 is killed.
- **`S.firmwarePrunes` tells word's superset by its descriptors:** sound, no read more; S04 is killed. Findings 3 and 6 are about what it then leaves out.
- **The plan's `details` and `note`; apply reads the graph again:** sound. The plan the job passes to `apply` is unused, which is why WM12 and WM13 can stand for a change between the plan and a batch.
- **A batch is one statement:** findings 1, 2 and 7.
- **Existing suites:** the four describe-concept tests, `status` P2, the five rows of `help-matches-answers` and SW24's entry were read. Each change follows from the link, except SW24's reason (finding 1).
- **The lifecycle fake:** it sends every query that names a class-thread type through `cypherEngine.js`, and answers no rows on a graph with no `concepts`. The older lifecycle suites pass, so nothing they asked went that way before.

### Left

1. **The restore under concurrency.** unlink-set holds the set's lock from its first statement. Every operation that writes or deletes a link ending at that superset takes the same lock first: link-set, another unlink-set, the migration's batch, delete-concept. So two restores can't both merge, and a restore can't cross a delete of the concept. `owed` is read before the delete from the header and the JSON schema node, which the call doesn't lock; a delete-concept that began meanwhile waits at the superset and then reads the restored link with the rest. The old routes, `import nostr` and the old install's prune take no lock, as Decision 11 says. Read from the code; no test runs two calls at once on unlink-set's restore.
2. **Whether a relationship made at word's superset queues behind others there.** Option B is about the locks the code takes. Neo4j takes its own when it adds a relationship to a node, and word's superset will hold one for every concept. Nothing here depends on it, and the trial of finding 2 can time two create-concepts beside a batch.
3. **Equivalent or unreachable mutants.** M17 lets the survey go on with no assistant key: `wordSuperset` then answers null and the plan says the same with other words. M25 lets apply go on with no word concept: the job never calls apply for a plan that reads as applied.
4. **Decision 16's rows no test calls:** `graph add-to-concept`, `graph move-element` and `graph update-node` listing word; `graph delete-set` and `graph delete-node`; the class-thread pull; the cached JSON. The first three share `create-element`'s reader.
5. **Open questions 2 to 7** take the defaults the ADR lists. The engine puts every concept whose intension is a JSON schema under word's, firmware's too: its own graph has 28 concepts and none outside. Decision 2 leaves firmware's fourteen out, which is question 2.

## Mutations

Ids: K in `_concepts.js`, C in `create-concept.js`, S in `_sets.js`, L in `link-set.js`, U in `unlink-set.js`, M in `lifecycle/_migrations.js`, G in `lifecycle/migrate.js`, D in `delete-concept.js`. Each is one small change. K ran against `word-link` and `unlink-set`, with `word-over-concepts` or `create-concept` and `describe-concept` where the change could reach them; C against `word-link` and `create-concept`; S against `word-link`, `link-set` and `loops`, S02 and S08 also `loops-sweep`; U against `word-link` and `unlink-set`, U03 also `sets-reached` and `loops`; M against `word-over-concepts`, with `status` and `migrate` where named; G, L and D also against `help-matches-answers`. A run stopped at the first suite that failed.

77 runs, 56 killed and 21 survived.

| Id | The change | Result | First tests that failed, or where the survivor is taken up |
|---|---|---|---|
| K01 | create-concept names no superset to go under (UNDER empty) | killed | WL1, WL5, WL6, WL7 |
| K02 | wordSuperset answers null always | killed | WL12, WL16, WL17, WL21 |
| K03 | owedWordLink takes another author's concept as owed | survived | finding 5 |
| K04 | owedWordLink takes a firmware concept as owed | survived | finding 5 |
| K05 | owedWordLink asks only for a JSON schema node, not that the JSON schema concept reaches it | killed | WL19 |
| K06 | owedWordLink counts a JSON schema node only directly in the JSON schema concept's superset | survived | finding 5 |
| K07 | owedWordLink answers every key given | killed | WL19 |
| K08 | wordSuperset takes the last of word's supersets by key | survived | finding 8 |
| K09 | owedWordLink drops the header labels | survived | finding 5 |
| K10 | owedWordLink reads with no assistant key or JSON schema address | survived | finding 8 |
| C01 | the link runs from the new superset up to word's | killed | WL1, WL5, WL6, WL8 |
| C02 | the link is HAS_ELEMENT, not IS_A_SUPERSET_OF | killed | WL1, WL5, WL6, WL7 |
| C03 | create-concept locks word's superset before it links | killed | WL7 |
| C04 | create-concept's description doesn't say the superset goes under word's | killed | WL32 |
| C05 | the link ends at the new JSON schema node | killed | WL1, WL5, WL6, WL8 |
| C06 | a second class-thread link, from set's superset, beside word's | killed | WL1, WL5, WL6, WL9 |
| S01 | firmwarePrunes reads word's supersets as before (the plain filter gone) | killed | WL11, WL12, WL13 |
| S02 | every covered firmware superset is read for plain sets only | survived | finding 6 |
| S03 | the plain read applies to every covered superset but word's | killed | WL11, WL12, WL13 |
| S04 | wordDescriptor names set's superset | killed | WL11, WL12, WL13 |
| S05 | under word's superset only supersets are judged | killed | WL11, WL12, WL13, WL14 |
| S06 | word's superset is left out of the prune's test whole | killed | WL14 |
| S07 | firmwareLoops leaves word's superset out | killed | WL15 |
| S08 | with an assistant key, every covered superset is read for plain sets only | survived | finding 6 |
| L01 | firmware-prunes' `when` doesn't name word's link | survived | finding 12 |
| L02 | link-set's description loses its three sentences on word | killed | WL32 |
| U01 | the word-link refusal is gone | killed | WL16, WL17, WL22 |
| U02 | word-link refuses any superset under word's, owed or not | killed | WL19 |
| U03 | word's superset is read for a plain set too | killed | RS12 |
| U04 | the refusal tests the set, not the parent | killed | WL16, WL17, WL22 |
| U05 | the link is merged and reported restored whenever the set is owed | killed | WL22 |
| U06 | no link is ever given back | killed | WL21, WL23 |
| U07 | the link is given back and wordLink stays null | killed | WL21 |
| U08 | no set-linked change beside the set-unlinked | killed | WL21 |
| U09 | the set-linked change has its ends swapped | killed | WL21 |
| U10 | the link given back is the one just taken out | killed | WL21, WL23 |
| U11 | already-unlinked answers no wordLink | killed | WL20, WL23 |
| U12 | wordLink is not required in the result | killed | WL26 |
| U13 | wordLink declares a second value | killed | WL26 |
| U14 | word-link is a 400 | killed | WL16, WL17, WL26 |
| U15 | set-linked is recorded before set-unlinked | survived | finding 7 |
| U16 | every superset is taken as owed once the graph has word | killed | WL19 |
| U17 | unlinked always answers wordLink null | killed | WL21 |
| U18 | word-link is judged before the peer's claim | killed | WL16 |
| U19 | the description doesn't say the link is given back | killed | WL32 |
| U20 | the restore locks word's superset | survived | finding 7 |
| M01 | a batch is 5,000 supersets | killed | WM11 |
| M02 | three names shown, not twenty | killed | WM4 |
| M03 | a superset word's already reaches is judged like the rest | killed | WM4, WM6, WM8, WM9 |
| M04 | a firmware concept outside word's superset is linked | killed | WM4, WM6, WM8 |
| M05 | a concept with no JSON schema for an intension is linked | killed | WM6, WM8 |
| M06 | the plan always reads as applied | killed | WM1, WM4, WM7, WM9 |
| M07 | the plan never asks for a backup | killed | WM4, WM7, WM9 |
| M08 | with no word concept the plan reads as not applied | killed | WM14, WM15 |
| M09 | a batch takes no lock | killed | WM11 |
| M10 | a batch doesn't read the reach again | killed | WM11, WM13 |
| M11 | the migration's link runs from the concept's superset up to word's | killed | WM5, WM8, WM9, WM10 |
| M12 | the supersets are taken in descending key order | killed | WM11 |
| M13 | alreadyReached is never counted | killed | WM13 |
| M14 | another author's concept is surveyed too | killed | WM4, WM8 |
| M15 | word-over-concepts requires no migration first | killed | WM1, WM2 |
| M16 | the plan counts only a direct link as reaching | killed | WM6, WM8, WM9 |
| M17 | the survey goes on with no assistant key | survived | changes no answer (Left 3) |
| M18 | the report's words leave out what was left out | survived | finding 12 |
| M19 | every firmware concept is counted as left out, reached or not | killed | WM4, WM8 |
| M20 | a batch reads each superset's reach as it locks it, not after every lock | survived | finding 7 |
| M21 | a batch locks in descending key order | survived | finding 7 |
| M22 | the report names every linked concept | survived | finding 12 |
| M23 | the survey asks only for a JSON schema node, not that the JSON schema concept reaches it | killed | WM1, WM4, WM5, WM6 |
| M24 | a concept with no superset is counted as no-json-schema | survived | finding 12 |
| M25 | apply goes on with no word concept | survived | no suite reaches the line (Left 3) |
| M26 | apply reports no progress | survived | finding 12 |
| G01 | already-applied doesn't add the plan's note | killed | WM14 |
| G02 | migrate's summary doesn't name word-over-concepts | killed | WL32 |
| G03 | migrate's input doesn't name word-over-concepts | killed | WL32 |
| G04 | run-tapestry-keys-first's `when` doesn't name word-over-concepts | survived | finding 12 |
| D01 | delete-concept's description doesn't name word's link | survived | finding 12 |

Of the 21 survivors, two change no answer or can't be reached (M17, M25). Nineteen want a test: K03, K04, K06 and K09 (finding 5), S02 and S08 (finding 6), U15, U20, M20 and M21 (finding 7), K08 and K10 (finding 8), and L01, G04, D01, M18, M22, M24 and M26 (finding 12).

## Verdict

**PASS WITH FIXES, and the merge stays held**

create-concept writes word's link in its own transaction under the concept lock alone, and nothing on a repeat. delete-concept takes it with the concept. link-set puts one concept under another and leaves the link. unlink-set refuses to take it from an owed concept and gives it back after any other removal that leaves the superset without one, under the set's lock. The migration links what word's superset doesn't reach, leaves out firmware's concepts and those with no JSON schema, and does nothing on a second run. The engine's fifteen answers came out as the ADR records them. None of the six protected paths is in the diff.

Before the merge:

- Question 1: the owner's ruling. The measurement stands, and section Question 1 lists seven ways with what each touches.
- Finding 2: the trial on a throwaway Neo4j 5.26, recorded under Measured, with `TapestryNode` named in the five statements.
- Finding 1: the batch reads the reach in the pruned shape, and the sweep runs the migration and unlink-set's new read over a loop.
- Finding 3: the owner's word on whether Decision 7 covers firmware's own links from word's superset; the code and WL14 follow.
- Finding 4: the restore and the migration leave out a superset above word's.
- Finding 5: the three tests of who is owed the link.

Findings 6 to 13 are tests and sentences. They can follow, finding 9's suite with the ruling on question 1.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once question 1 is ruled on and findings 1 to 5 are closed as the Verdict lists them. Done in Round 2.

## Fixes

Made on 2026-12-11 on the story's branch after it was rebased onto story 102's final branch (`386df1790`, `b602fd614`, `185535cd5`). Each behaviour fix has a failing-tests commit before it. The story stays Draft.

- **Question 1** waits for the owner. Nothing here rules on it. `word-link-installs.test.js` (WI1 to WI3) holds what each install route answers today, to be changed with the ruling, and the migration's plan now counts what a run would make misfits of word (finding 11).
- **Question 1, after the rebase over story 110.** `describe-node-fits.test.js` DF3 and DF4 join WI1 to WI3 as tests that change with the ruling. On list-misfits' seed, word has no JSON schema node, so Rex's entry for word is `fits: null` and `graph list-misfits` on word is refused `no-schema`. Whether Rex reads as a misfit of word depends on whether the seed holds word's allowed list.
- **Finding 1.** A batch reads word's reach once, after its locks, in the pruned shape, and owedWordLink walks up from the JSON schema node in the same shape: `0b9495d8c`, tests in `143b33fea` (WM16). The sweep runs graph unlink-set, graph link-set and the migration over loops in word's thread and above a JSON schema node, and its list names those operations: `abc4bdf62` (SW30).
- **Finding 2.** The trial ran on a throwaway Neo4j 5.26 (5.26.35), and its output is under `engineering-team/audits/a-concepts-superset-goes-under-words/`. ADR 0104's Measured records it, with the figures left for the owner: `022578d22`. Every key and address is matched on `TapestryNode`, the lock match names one label so the planner seeks the key's rule, and owedWordLink finds each superset by its key: `0b9495d8c`, `c34df7dc5`.
- **Finding 3.** Under word's superset firmwarePrunes leaves out only the supersets of owed concepts, so firmware's own links are judged again, and Decision 7, the description, `firmware-prunes`' `when`, the catalog and ADR 0028's amendment say so: `9a636b0dd`, `022578d22`, tests in `d4e629617` (WL34). WL13's 300 concepts are now owed the link, as R10's are. The graph fake had sent owedWordLink's read to story 4's declared-types route, which answered other rows, so link-set refused `firmware-prunes` in `list-misfits-whole-graph.test.js` (LW3, LW21) once the prune read used it; the fake now sends a read with an `EXISTS` subquery to the path reader: `ea547ba86`.
- **Finding 4.** unlink-set's restore merges no link to a superset above word's superset, and answers `wordLink: null` with a `note`; the migration counts that superset as `would-loop`: `9a636b0dd`, `0b9495d8c`, tests in `d4e629617` (WL33) and `143b33fea` (WM17). Decisions 8, 10 and 11 name it: `022578d22`.
- **Finding 5.** WL36 covers another author's concept, a firmware concept, a node with no header label, and a JSON schema node in a set below the JSON schema concept's superset: `d4e629617`.
- **Finding 6.** WL35 covers a link under a plain set below firmware set's superset: `d4e629617`.
- **Finding 7.** WL21 holds the order of the two changes and that no lock on word's superset follows the delete: `fe9421268`. The order of locks before reads rests on the trial's profile, as the test plan says: `022578d22`.
- **Finding 8.** WL37 (word with two supersets) and WL38 (no assistant key): `d4e629617`. Decision 1 says which superset is taken: `022578d22`.
- **Finding 9.** WI1 to WI3 and WL39: `fe9421268`, `d4e629617`.
- **Finding 10.** Decision 2 and `test/helpers/r10.js`'s header say what each reads on a graph with no JSON schema concept: `022578d22`.
- **Finding 11.** The plan reads word's schema for an allowed list of `wordTypes` and counts the elements the run would make misfits of word (`allowedWordTypes`, `misfitsOfWord`, and a note): `0b9495d8c`, tests in `143b33fea` (WM18). On the harness's old-install seed, after lamp and Anglepoise with word's link cut, the plan counts a list of 2 and 1 misfit (WI2).
- **Finding 12.** WL32 and HM24 hold the three sentences, WM19 the report's words, `no-superset`, the first twenty and progress, and the skill's unlink-set sentence follows the description: `fe9421268`, `143b33fea`, `0b9495d8c`.
- **Finding 13.** The test plan says why there is no WL10 and lists the tests added after the review; ADR 0104's implementation notes say what was checked: `022578d22`.

## Round 2: question 1's ruling

The owner ruled on question 1 on 2026-12-11: on a graph the old install set up, word's JSON schema keeps its allowed list of `wordTypes`, and the readers that judge an element's fit set that list aside, in `src/operations/catalog/graph/_schemas.js`, beside graphContext. ADR 0104 Decision 20 records it, and ADR 0042 has an amendment that points to it. Commits: `e6efdbf93` (the design), `fb075e9e0` (failing tests), `33cd7fcc0` (the code), `977ebb62f` (descriptions, story and test plan), and the tests this round added.

### What was checked

- **One judge.** `_schemas.js`'s `judge(read).check` keeps, with each compiled schema, whether the schema is firmware's word: the concept header's address against `installedFirmware.conceptAddress('word')`, never the name or slug. It drops only the errors with keyword `enum`, schema path `#/properties/word/properties/wordTypes/items/enum` and an instance path of one item of `/word/wordTypes`, on every reading, before graphContext's are set aside for a write.
- **Every caller.** `fits` (create-element, create-set, add-to-concept, update-node) and the rule `element-fits-schema` (`findingsOf`, `checkElements`, `tolerateFindings`, in both its write form and its node form) call that `check`. The misfit readers (graph describe-node, graph list-misfits by concept and over the whole graph) judge through `findingsOf` with the rule, and the whole walk sorts concepts with `judge`. The derive step's schema verdicts call `judge`. `validatorOf` and `problemsOf` are only called with a concept's own schema, which can't be firmware's word. `src/operations/rules/element-fits-schema.js` judges through `X.judge(read).check` and does not judge on its own; nothing under the protected paths changed.
- **rules check.** `element-fits-schema` declares no scan, so `rules check` lists it in `notRun` as `no-scan` and refuses it by name `not-checkable`. WI4 holds that on each route.
- **What isn't covered.** The old Health Audit (`src/api/audit/index.js`) compiles its own validator and still reports the list. It is not a graph operation, and the story leaves it out.

### Mutations

Thirty-four mutants on a scratch copy, each run against the suites that should catch it. The first pass had five survivors; three new assertions killed three of them, and two are equivalent.

| Mutant | Result |
|---|---|
| X01 the list never matched | killed (SA1, SA2, SA5) |
| X02 schema path not checked | survived, then killed by SA2's second list under `allOf` |
| X03 keyword not checked | survived: equivalent, since that schema path ends in `enum` and no other keyword's error carries it |
| X04 instance path any under `/word/wordTypes` | survived: equivalent, since `items/enum` errors always sit at one item |
| X05, X06 any enum under `/word/`, anything under `/word/wordTypes` | killed (SA2) |
| X07 the wrong schema path | killed (SA1, SA2, SA5) |
| X08 every schema is word's | killed (SA3 to SA6) |
| X09 word told by an address ending in `:word` | killed (SA3, SA6) |
| X10 word told by name | killed (SA3, SA6) |
| X11 no schema is word's | killed (SA1, SA2, SA5) |
| X12 another firmware concept's address | killed (SA1, SA2, SA5) |
| X13 the schema node's address for the header's | killed (SA1, SA2, SA5) |
| X14, X15 set aside only on a write, only on a read | killed (SA1, SA2, SA5) |
| X16 no early answer once nothing is left | killed (SA1) |
| X17, X18 that answer waiting, or fits null | killed (SA1, SA5) |
| X19 keep only the list's errors | killed (SA1, SA2, SA5) |
| X20 the set-aside removed | killed (SA1, SA2, SA5) |
| X21 the set-aside after graphContext's | killed (SA1) |
| X22 `fits` judging a node as it stands | killed (SA1) |
| X23 the judge's `word` left in each answer | survived, then killed by SA1's check of the answer's keys |
| C01 create-element's `concepts` judged by a bare validator | killed (WI2, WI3) |
| C02 the rule's node form judged by a bare validator | survived, then killed by SA5's node form |
| C03, C04 the plan's old keys or note back | killed (WM18) |
| C05 the rule's write form judged by a bare validator | killed (SA5); as C05b, killed by DF3, DF4 |
| C06 add-to-concept's `concepts` judged by a bare validator | survived, then killed by DF3's check of add-to-concept's answer |
| D01 to D04 the three descriptions and the catalog row | killed (SA7) |

Of the 34, 32 were killed and 2 survived, both equivalent.

### Verdict

**PASS**

The ruling is in the code as Decision 20 says, through the one judge, with no reader judging on its own. The story is Done.

