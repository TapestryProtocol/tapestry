# Test Plan: Story 104, a concept's superset goes under word's (R10)

**Story:** `engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0104-a-concepts-superset-goes-under-words.md`
**Date:** 2026-12-11

Stack-free. Two new suites found by `test/operations.test.js`, each of which also runs alone with `node`:

- `test/operations/graph/word-link.test.js` runs the real catalog through the harness (`test/helpers/graphOpsSuite.js`) over `test/helpers/graphFake.js`.
- `test/operations/lifecycle/word-over-concepts.test.js` runs the migration's entry and `lifecycle migrate` and `lifecycle status`.

One new helper, `test/helpers/r10.js`, and one seed option. Existing suites that change are listed below.

`rules check-brain` doesn't run R10, so no operation judges the story's graphs by it. The helper does (ADR 0104 Decision 17), and WL0 holds the helper to the engine's own answers.

Not checked when this plan was written:

- that `graphFake.js` or `test/helpers/cypherEngine.js` runs the migration's walk down from word's superset in the form the build gives it;
- that `test/helpers/lifecycleFakes.js`, whose graph database answers the queries of the two migrations it knows, can answer a third. The plan below runs the entry's `plan` and `apply` over a `system` whose `cypher` is `cypherEngine.js` on a concept seed, and keeps the lifecycle fake for what the operation itself does (the listing, the order, the note);
- that the fake can stand for a concept deleted between the migration's plan and one of its batches.

The test designer adds what is missing and says here what was added.

## The helper

**`test/helpers/r10.js`: `r10Breaks(graph, { word, jsonSchema, nodes })`.** It reads the fake graph's nodes and relationships and answers which of `nodes` break R10 as `engine.js:102-107` judges it:

- a node is in word when a path runs from word's header by `IS_THE_CONCEPT_FOR`, down any number of `IS_A_SUPERSET_OF` links, each node once, then by `HAS_ELEMENT` to it;
- a node is in another kind when the same holds from a header other than word's whose JSON schema node, the start of its `IS_THE_JSON_SCHEMA_FOR` link, the JSON schema concept doesn't reach in that way, or that has no such node;
- a node breaks R10 when it is in both or in neither.

It judges only the nodes it is given. Firmware's own nodes fall short of R10 on firmware 1.0.0 (ADR 0104 Context 10), and the seeds copy that.

## The graphs

**SEED, `conceptGraph.js`'s `seedConcepts()`,** as it is: the twelve firmware concepts a new concept's nodes join, word among them, and the own concepts `beagle`, `cat`, `bird` and the rest, none under word's superset. Those own concepts are the "concepts made before" of the migration's tests. The test designer checks which of them have a JSON schema node under the JSON schema concept, gives one to those the tests need it for, and says here which.

**WORDS, a seed option added to `conceptGraph.js`** (`{ wordLinks: true }`), over SEED:

- `pet` and `kitten`, own, each with a link from word's superset; `kitten`'s superset also under `pet`'s;
- `mug` and `cup`, own, each with a link from word's superset and under nothing else;
- `stray`, own, its superset under `pet`'s only, with one element, Tabby;
- `nested`, own, its superset under a plain set `Shelf`, which is under `pet`'s superset and under firmware `set`'s superset;
- `bare`, own, with a header, a superset and one element, and no JSON schema node;
- `odd`, own, whose JSON schema node is an element of no concept, with one element;
- `theirs`, another author's concept with a JSON schema and one element;
- a firmware concept outside word's superset, as `dog` is in firmware 1.0.0, with one element;
- a plain set `Loose` directly under word's superset;
- 300 own concepts under word's superset with nothing in them, for WL13, built only for that test.

**The runs.** MAIN: one harness run over SEED, in the order the tests name. WORDS: one over the option. RACE: runs over copies with `failures.meanwhile`, as `concept-writes-take-header-lock.test.js` builds its races.

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| the helper, AC19 | **WL0** a table of small graphs, one for each of W1 to W14 and W18 of ADR 0104 Context 3, built as plain nodes and relationships. For each, `r10Breaks` names the nodes the engine named, and none where the engine found no rule broken. The table holds the engine's answers as the ADR records them, word for word in a comment. It fails before the build because there is no helper. |
| AC1 | **WL1** over MAIN: `graph create-concept` named `lamp` answers `created`. One `IS_A_SUPERSET_OF` runs from word's superset to lamp's superset, and no other class-thread link ends at lamp's superset. The answer has the keys it had, and the change entry is `concept-created` with eight nodes and no ninth field. Fails today: no link. **WL2** (**guard**) `lamp` again answers `already-exists`, and the transaction holds no MERGE. **WL3** (**guard**) `cat`, made by SEED without the link, answers `already-exists`, and still no link runs to its superset. It stops a build that mends on a repeat. **WL4** (**guard**) over a seed without word, create-concept is refused `not-installed` naming word, as CC12 holds. |
| AC2 | **WL5** after WL1, `graph create-element` makes Anglepoise in lamp, and `graph create-set` makes Desk lamps under lamp's superset with an element Banker in it. `r10Breaks` over lamp's eight nodes, the set and the two elements answers none. Fails today: both elements (W4, W5). **WL6** the same graph with the link deleted by the test: `r10Breaks` names both elements and nothing else. It holds that WL5 passes for the link and not for some other reason. |
| AC3 | **WL7** in WL1's committed transaction the first statement is the concept lock, and no statement of `lockNode`'s shape names word's superset or word's header. A **guard** for the lock, and it fails a build that locks word's. **WL8** RACE: `kettle` is made over a copy of SEED; then `teapot` is asked over SEED with `failures.meanwhile` holding the copy's graph at the lock. Both concepts exist, each with its link. Fails today on the links. |
| AC4 | **WL9** `graph delete-concept` of `lamp`, emptied first, with `dryRun`: `would-delete`, the link from word's superset among `relationships`, and `reasons` empty. Without `dryRun`: `deleted`; no relationship of the graph ends at a node that is gone; none of lamp's nodes is left; word's superset keeps its other links; `r10Breaks` over the nodes that stay names none (W9). Fails today only for want of the link to list. By the reviewer: the diff of `delete-concept.js` touches its description only. No test holds a file to its text on the base, since a later story may change it. |
| AC5 | **WL11** over WORDS: `graph link-set` with `pet`'s superset as `parent` and `mug`'s as `set`, both under word's, answers `linked`; word's link to mug's superset is in the graph; `concepts` names pet. Fails today as soon as create-concept writes the link: `firmware-prunes`. On the base it passes for want of the link, so it is asserted with WL1 in one run. **WL12** the same two levels down: `cup` under `kitten`, which is under `pet`. `linked`, and word's links to all three stay. **WL14** `graph link-set` with `pet`'s superset as `parent` and `Loose` as `set` is refused `firmware-prunes`, naming word's superset and Loose, as today's words have it. A **guard**: it stops a build that leaves every child of word's superset out. |
| AC6 | **WL13** `graph link-set` of one plain set under another inside `pet`, run once over WORDS and once over WORDS with the 300 more concepts. The two committed transactions hold the same number of reads. Fails after create-concept's link without Decision 7's change: one walk more for each concept. |
| AC7 | **WL15** over WORDS: `graph link-set` with `pet`'s superset as `parent` and word's superset as `set` is refused 409 `firmware-prunes`; no link runs from pet's superset to word's. The same with `Shelf` as `parent`. With story 102 merged this is its LP13's case with a real word link. If story 102 isn't on the branch when the tests are written, the test designer says so here and the test waits for the rebase. |
| AC8 | **WL16** `graph unlink-set` with word's superset as `parent` and `pet`'s as `set`: 409 `word-link`, the message naming both nodes, R10 and `graph delete-concept`; the link is still there; no change entry. Fails today: `unlinked`. **WL17** the same for `kitten`, which also sits under `pet`: `word-link`. It stops a build that refuses only the last way down. **WL18** (**guard**) word's superset and firmware `set`'s superset: `firmware-link`, as today. **WL19** word's superset over the superset of `odd`, linked by the test: `unlinked`, `wordLink: null`. It stops a build that refuses for any superset. **WL20** the order: an unknown `set` is `unknown-node`, a `set` that is an element is `not-a-set`, and a pair with no link answers `already-unlinked` with `wordLink: null`, each for word's superset as `parent`. |
| AC9 | **WL21** `graph unlink-set` of `stray` from `pet`: `unlinked`, `reached: true`, `wordLink: 'restored'`. A link runs from word's superset to stray's. The change entry holds `set-unlinked` from pet's superset and `set-linked` from word's. `r10Breaks` for Tabby answers none, where the same removal on the base leaves W8. Fails today: no `wordLink`, and Tabby breaks R10. **WL22** `graph unlink-set` of `kitten` from `pet`: `wordLink: null`, one `set-unlinked`, and the transaction holds no MERGE. **WL23** the same call as WL21 again: `already-unlinked`, `wordLink: null`, nothing written. **WL24** `graph unlink-set` of `Shelf` from `pet`'s superset, a plain set: `wordLink: null`. `nested` is then outside word's superset, the case Decision 11 names, and WM9 shows the migration mends it. **WL25** over a seed without word: `graph unlink-set` of one own superset from another answers `unlinked`, `wordLink: null`, and writes no link. **WL26** from `GET /api/tapestry/operations`: `wordLink` is in unlink-set's result, required, nullable, with the one value; `word-link` is among its refusals with status 409. |
| AC10 | **WM1** `lifecycle status` lists three migrations in order, the third `word-over-concepts` with `requires: ['tapestry-keys']`. **WM2** asked while `tapestry-keys` isn't applied, it is refused `run-tapestry-keys-first` naming it, and nothing is written. **WM3** an unknown migration's refusal names all three. Each fails today: there is no third entry. |
| AC11 | **WM4** the entry's `plan` over SEED's own concepts: `applied: false`, `changes.links` the number of own concepts with a JSON schema that aren't firmware's, `needsBackup: true`, the first twenty by name. **WM5** `apply` over the same: each of those supersets has one link from word's; the report's `linked` is that number; `r10Breaks` over every element of those concepts answers none, where before the run it named each. **WM6** over WORDS: `stray` gets no link, since word's superset reaches it through pet's, and the plan doesn't count it (W6). **WM7** through `lifecycle migrate` on the lifecycle fake: the answer is `done`, a backup is named, and `note` gives the count in words. |
| AC12 | **WM8** over WORDS: after `apply`, no link runs from word's superset to the superset of `bare`, `odd`, `theirs` or the firmware concept. The report counts `firmware: 1` and `no-json-schema: 2`. `plan` then answers `applied: true`. `r10Breaks` for `odd`'s element answers none before and after (W12), and would name it with a link (W11, held in WL0). |
| AC13 | **WM9** after WM5, `plan` answers `applied: true` with `changes.links: 0` and `needsBackup: false`; `lifecycle migrate` answers `already-applied`, `backup: null`, `runId: null`, and the fake's log holds no write. Then WL24's graph, where `nested` fell outside: `plan` answers `applied: false` with one link to add, and `apply` adds that one. **WM10** `lifecycle status` after the run shows it applied, with its last run. |
| AC14 | **WM11** `apply`'s statements, read from the fake's log: each batch's lock statement names the supersets of that batch in tapestryKey order and comes before the batch's read and its MERGE. With 1,200 unreached supersets there are three batches. **WM12** a concept deleted after the plan and before its batch: the run ends `done`, `linked` is one fewer, and no link ends at a missing node. **WM13** a superset given its link after the plan, by the test: it is counted in `alreadyReached`, and it has one link and no second. |
| AC15 | **WM14** over a seed without word: `plan` answers `applied: true` with `details.word: null`; `lifecycle migrate` answers `already-applied`, and its `note` names `lifecycle seed-firmware`; nothing is written. **WM15** with no assistant key: the same. |
| AC16 | **WL27** `S.reachedBySuperset` for lamp's superset, for Desk lamps and for a node under nothing, over the graph with word's links and over a copy without them: the same answers and the same number of reads each. With story 102 merged, the same `path`. **WL28** (**guard**) `sets-reached.test.js`'s counts of unlink-set's reads for a set 1, 5 and 15 levels down hold on a seed whose concept sits under word's superset. |
| AC17 | **WL29** over WORDS and MAIN's lamp, one call each: `graph list-concepts` with `placement` reads lamp `reaches-word` with the chain `[word]`, and `cup`, under `kitten` under `pet`, with the shortest chain to word, which is `[word]`; `graph describe-concept` of lamp lists word's superset in `under`, and of word lists lamp's superset in `sets`; `graph list-sets` of lamp names word's superset in the superset row's `inside`; `graph list-elements` of word holds Anglepoise once; `graph describe-node` of Anglepoise lists lamp and word; `graph create-element` in lamp lists word in `concepts`, with `fits: null, waiting: true` on the suites' word schema, and is `created`; `graph remove-from-concept` of Anglepoise from lamp, while it is also in `pet`, names lamp in `left` and not word, and refuses nothing for word. Fails today on each line that names word. **WL30** `export nostr` of lamp's concept graph has the scope it had: lamp's nodes, sets and elements, and nothing of word's. A **guard**. |
| AC18 | **WL31** `rules check-brain` and `rules check`, in a child process over `cypherEngine.js` as story 103's SR16 runs them, over WORDS and over a copy with every link from word's superset to an own concept taken out: the same findings by rule, code, subject and tapestryKey, and R10 in `notRun` as `not-built` both times. A **guard**: it stops a build that touches what the rules read. |
| AC20 | **WL32** the words: create-concept's description names word's superset; link-set's says word's link stays and names the refusal for word's superset below a concept; unlink-set's names `word-link` and `wordLink`; migrate's summary, description and `migration` input name `word-over-concepts`; the catalog's four rows and the skill's two paragraphs say the same. None of the new text holds a task id. `help-matches-answers.test.js` gains a row for each backticked name the skill gains. |
| AC21 | No test. The reviewer runs `git diff --name-only` against staging over the six protected paths. |
| AC22 | By the reviewer: the five ADRs each have an Amendment that points to ADR 0104, and `git diff` shows no line above it changed. |
| AC23 | By the reviewer: ADR 0104's Measured holds each figure its list names, and the first is dated before the build's first code commit. |

## Existing tests, and what each becomes

The tester runs each suite against the build and names here every line that changed. Expected:

**`test/operations/graph/create-concept.test.js`.** CC1 and CC2 count a new concept's relationships and compare its wiring with what today's route signs. Each gains the one link, named as the difference from the route. CC12 gains nothing: word was already one of the twelve. CC13 and CC14 pass as they are.

**`test/operations/graph/delete-concept.test.js`, `delete-concept-agent-through-cli.test.js`.** Where a test deletes a concept that create-concept made in the same run, its `relationships` and counts gain the link. A concept the seed made is as before.

**`test/operations/graph/link-set.test.js`, `sets-agent-through-cli.test.js`.** A test that links one made concept under another now passes through Decision 7. LS31's count of link-set's statements changes by the one read of word's superset's plain children; the test designer gives the new count and why. The `firmware-prunes` tests on firmware's own supersets pass as they are.

**`test/operations/graph/unlink-set.test.js`, `sets-reached.test.js`.** Each `unlinked` and `already-unlinked` answer gains `wordLink: null`. A test that takes a made concept's superset out from under another made concept, where the lower one has its own word link, is as before otherwise.

**`test/operations/graph/list-concepts-placement.test.js`.** Its seeds hold no word or build their own headers, so it is expected to pass. LP6 holds the graph with no word.

**`test/operations/graph/loops.test.js`, `loops-sweep.test.js`** (story 102). The sweep's seed builds its concepts itself. Where it makes one with create-concept, that concept is under word's superset, and a loop that reaches word's superset is refused. The tester rebases on story 102 and names what moved.

**`test/operations/lifecycle/migrate.test.js`, `status.test.js`.** M11 and M16 name the migrations and now name three. The fake answers the third entry's plan.

**`test/operations/help-matches-answers.test.js`, `test/operations/catalog-counts.test.js`.** The first gains WL32's rows. The second passes as it is unless it counts refusals, since no operation is added; the tester says which.

**The suites of the protected paths** (`test/operations/rules/`, `test/operations/brain-rules/`, the seed-firmware suites) don't change and pass untouched.

## Mutation targets for the review

1. No link written by create-concept: WL1, WL5.
2. The link written the wrong way round, or with the element type: WL1, WL5, WL29.
3. The link written on a repeat: WL2, WL3.
4. A lock on word's superset or header: WL7.
5. The link made a reason that blocks delete-concept, or left behind by it: WL9.
6. `firmwarePrunes` unchanged: WL11, WL12, WL13.
7. Every child of word's superset left out, plain sets too: WL14.
8. The children filtered after the walk: WL13.
9. The loop through word's superset let through: WL15.
10. `word-link` dropped, or only for the last way down: WL16, WL17.
11. `word-link` for any superset under word's: WL18, WL19.
12. No link given back, or one given back when the superset has its own: WL21, WL22.
13. A link given back to a superset that isn't owed one, or with no word in the graph: WL19, WL25.
14. The migration linking firmware's, another author's or a concept with no JSON schema: WM8.
15. The migration linking a superset word's already reaches: WM6.
16. `applied` read from a record and not from the graph: WM9.
17. A batch that writes without its locks, or doesn't read again: WM11, WM12, WM13.
18. The migration refusing, or writing, with no word concept: WM14.
19. The helper wrong about R10: WL0.
20. A file under a protected path changed: no test; the reviewer's diff.

## Not covered here

A live instance. What word's schema says of an element of a new concept on a real install, by either install route, was ADR 0104's first open question and is the first figure of its Measured; the owner's ruling (Decision 20) and the tests of section Question 1's ruling hold the answer in the harness. Word's verdict by install route on Neo4j is left to the owner, as Measured says.

Two transactions at once on Neo4j itself: WL8 and WM12 stand for them in the fake.

The old install's prune, which the suites don't run. WL21 builds the graph it leaves.

What the migration's plan costs on a large graph, and that one statement holds its locks through the read that follows: ADR 0104's Measured.

## How to run

```
node test/operations/graph/word-link.test.js
node test/operations/lifecycle/word-over-concepts.test.js
node test/operations.test.js
```

## Verification

Run on 2026-12-11 against 8d75bb770 (the design, with ADR 0104 accepted; no code changed), one suite at a time:

- `word-link.test.js`: 10 passed, 22 failed. The guards pass: WL2, WL3, WL4, WL14, WL15, WL18, WL27, WL28, WL30, WL31. WL0, WL5, WL6, WL9 and WL21 fail on `test/helpers/r10.js` not existing yet. WL1, WL7, WL8 and WL29 fail on the missing link (WL7 after its lock checks pass), WL11 and WL12 on `firmware-prunes` naming word's link, WL13 on the reads (84 without the 300 concepts, 684 with them), WL16 and WL17 on `unlinked` where `word-link` is wanted, WL19 to WL26 on `wordLink` missing, WL32 on the words.
- `word-over-concepts.test.js`: 0 passed, 15 failed. WM1 to WM3 and WM7 and WM10 fail on the route not knowing the migration; the rest on the entry not existing yet.

What the suites add, and where they differ from the plan above:

- `conceptGraph.js`'s WORDS (`{ wordLinks: true, many }`). It also puts the seed's firmware concepts under word's superset as firmware 1.0.0 does, with the JSON schema concept standing for validation-tool, so that only `dog` is a firmware concept word's superset doesn't reach. The 300 concepts of WL13 are its `many`.
- SEED's own concepts with a JSON schema in the JSON schema concept are `beagle`, `cat`, `bird`, `mouse` and `goal`; none needed one added.
- `lifecycleFakes.js`'s fake system runs a query that names `IS_THE_CONCEPT_FOR` or `IS_A_SUPERSET_OF` through `cypherEngine.js` over the graph's `concepts`, and answers no rows when there are none. `failures.beforeConceptWrite` stands for another write committing before the first batch (WM12, WM13). The migration suite calls the entry's plan and apply directly, in a child process over that fake system.
- MAIN makes Desk lamps by hand: `graph create-set` refuses `no-schema` on SEED, whose firmware `set` has no JSON schema node.
- `cypherGraphFake.js` has no `failures.meanwhile`, so WL8 runs on `graphFake.js`, as `slug-may-repeat.test.js`'s race does.
- WL28 compares unlink-set's reads and locks after its delete with word's links in place and with them taken out, for 1, 5 and 15 levels, in place of `sets-reached.test.js`'s figures, which come from another seed.
- WL31 runs `rules check-brain` and `rules check` in a child process over `cypherEngine.js`, as `slug-may-repeat.test.js`'s SR16 does.
- WM11 reads each batch as one statement, the lock, then the reach read again, then the MERGE (Decision 12); with SEED's five owed concepts besides the 1,200, the batches hold 500, 500 and 205.
- WM15 runs the entry alone: a lifecycle instance always has an assistant key.
- There is no WL10: the number was left out when the plan was written, and the tests keep their numbers.

## After the review

The review of the build (`engineering-team/reviews/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.md`) asked for these tests, each written to fail before its fix where it holds a change of behaviour.

| Finding | Tests |
|---|---|
| 1, 2 | **WM16** every statement the plan and apply send takes each node once after a variable-length walk (`DISTINCT`), tests no `EXISTS` over one, and matches a key or an address on `TapestryNode`. **SW28** in `loops-sweep.test.js`: over the word graph with a ring and a knot under pet's superset and a loop above the set that holds mug's JSON schema node, unlink-set and link-set of owed supersets answer inside five seconds, mug is still owed (`word-link`), and the migration's plan and apply end and link each unreached superset. The sweep's list names `graph link-set` and `graph unlink-set` for `_concepts.js` and `lifecycle migrate` for `_migrations.js`. The Neo4j figures are in ADR 0104's Measured. |
| 3 | **WL34** over the review graph: `graph link-set` of firmware set's superset under pet's superset is refused `firmware-prunes`, naming word's superset and set's, and word's link to set's superset stays. WL13 runs with the 300 concepts owed the link, as R10's are. |
| 4 | **WL33** over SEED: word's superset under cat's, cat's under beagle's, then unlink-set of cat from beagle answers `wordLink: null` and a `note`, with no link written. **WM17** cat's superset above word's superset is left out as `would-loop`, in the plan and in a batch that finds it there. |
| 5 | **WL36** over the review graph: unlink-set of theirs from word's superset and from pet's, of dog from pet's, and of a superset whose header has no header label each answer `unlinked` with `wordLink: null` and give nothing back; unlink-set of mug from word's superset, with mug's JSON schema node in a set below the JSON schema concept's superset, is refused `word-link`. |
| 6 | **WL35** `graph link-set` of firmware superset's superset under Rack, a plain set under set's superset, is refused `firmware-prunes`. |
| 7 | **WL21** also holds that `set-unlinked` comes before `set-linked` and that no lock on word's superset follows the delete. WM11's order of locks before reads rests on the Neo4j trial, where the lock statements sit under the `collect` (Measured). |
| 8 | **WL37** word with a second superset keyed after its first: create-concept links lamp under the first, and unlink-set of lamp from it is refused `word-link`. **WL38** with no assistant key, unlink-set of kitten from pet answers `wordLink: null` and reads no JSON schema. |
| 9 | **WI1 to WI3** in `word-link-installs.test.js`: on `seededState()`, `todayState()` and `seededOverTodayState()`, what create-element, describe-node and list-misfits answer for Anglepoise in lamp, and what the migration's plan counts. Changed with the ruling on question 1: see section Question 1's ruling. **WL39** Shelf under pet's superset and dog's, not set's: unlink-set of Shelf from pet leaves nested outside word's superset with `wordLink: null`. |
| 10 | No test: ADR 0104 Decision 2 and `test/helpers/r10.js`'s header say what each reads on a graph with no JSON schema concept. |
| 11 | **WM18** a word schema with an allowed list of two: `allowedWordTypes: 2`, `misfitsOfWord: 2`, and a note; with no list, both null and no note. WI2 and WI3 gave the count on the old install's seed: 1. Both changed with the ruling on question 1: see section Question 1's ruling. |
| 12 | **WL32** and **HM24** hold firmware-prunes' `when`, run-tapestry-keys-first's `when` and delete-concept's sentence. **WM19** holds the report's words, `no-superset` for a header with no superset, the first twenty and "and more", and progress to the end. WL32 holds that the skill's unlink-set sentence follows the description. |

## Question 1's ruling

The owner ruled on 2026-12-11 that the fit readers set word's allowed list of `wordTypes` aside (ADR 0104 Decision 20). Each test below was written to fail before `_schemas.js` changed, and was run so: WI1 to WI3 and WI5 failed on the old routes, WI1 on the plan's keys, DF3 and DF4, WM18, and SA1, SA2 and SA5. WI4, WI6, SA3, SA4 and SA6 are guards that passed before the change and hold its edges.

| Suite | Tests |
|---|---|
| `word-link-installs.test.js` | **WI1 to WI3**, one route each: Anglepoise created, word `fits: null, waiting: true` with no problem in create-element's `concepts` (a write's JSON has no graphContext yet), `fits: true` in describe-node; list-misfits over the whole graph, by word and by lamp names it nowhere; the migration's plan has no `allowedWordTypes`, no `misfitsOfWord` and no note. **WI4** on each route, `rules check` over Anglepoise lists `element-fits-schema` in `notRun` as `no-scan`, refuses it by name `not-checkable`, and finds no violation of Anglepoise. **WI5** on each route, word's schema with `wordTypes` at most one item and `slug` one of a list: Anglepoise is a misfit of word at `word.slug` and `word.wordTypes` alone, in describe-node and in list-misfits by word, read page by page. **WI6** on each route, lamp's schema with the same allowed list at word's own path: Anglepoise is a misfit of lamp at `word.wordTypes.1`. |
| `describe-node-fits.test.js` | PET's seed gives word a JSON schema whose allowed list holds none of Rex's types. **DF3** Rex fits word before and after add-to-concept, and add-to-concept's own `concepts` lists word with no problem. **DF4** list-misfits on word answers and passes Rex over, before and after, and agrees with describe-node. |
| `word-over-concepts.test.js` | **WM18** with word's list and without it, the plan is the same, with no `allowedWordTypes`, `misfitsOfWord` or note. |
| `word-types-list-set-aside.test.js` (new) | The judge, called by itself over `conceptGraph.js`'s seed with word's schema given the list and other constraints. **SA1** types off the list fit word as a node stands, as a write's JSON and through `fits`; with no graphContext a write waits with no problem, and a node as it stands has only graphContext's; no answer carries the judge's `word` or `validate`. **SA2** `wordTypes` not an array, an item not a string, more than three, `slug` off its own list, and an item off a second list under `allOf` (an enum at another schema path) are each kept, with none of the list's problems beside them. **SA3** another author's concept named word, with the slug tag word and the same schema: the list is enforced. **SA4** an own concept with the list at word's path: enforced. **SA5** the rule `element-fits-schema` over a write's item finds nothing for word and the list's problem for cat, over a write's item and over a node as it stands. **SA6** with no assistant key the list is enforced. **SA7** the descriptions of list-misfits, describe-node and create-element, and the catalog's list-misfits row, say the list is set aside. |

The mutation review of the change is in the review file, section Round 2.
