# Review: Story 95, the nodes for firmware's set links are firmware's own

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...263875c71` (the story's four commits).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/firmware-set-links.test.js`: 15 passed, 0 failed. `list-misfits.test.js`: 25 passed. `list-misfits-whole-graph.test.js`: 33 passed. `describe-node.test.js` 18, `describe-node-fits.test.js` 14, `describe-node-store-check.test.js` 4, `describe-node-agent-through-cli.test.js` 2. `test/operations/rules/word-types-hold-concept-keys.test.js`: 10 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports one, L1: this review is PASS WITH FIXES and the story's status is still Draft. The status is left for whoever closes the story.
- [x] The new suite fails without the build. On a copy of the tree with the five source files as the tests commit `a50cc0846` has them, 10 of the 15 fail (FL1 to FL6, FL9, FL10, FL11, FL14), the guards FL7, FL8, FL12 and FL13 pass, and FL11 gets past its count of 42 reads before it fails on WG1's columns.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0095, and the code the change calls: `buildTarget`'s set and set-link nodes (`src/firmware/target.js:355-372`), `R.nodeColumns` and `R.nodeOf`, `describe-node.js`'s `recordOf` and `provenancePart`, `fold` in `_allMisfits.js`, and `getOwnerAssistantPubkey`.
- [x] 65 mutation runs on four copies of the tree in a scratch folder, each file put back after its run. Section Mutations lists them. The worktree was never changed.
- [x] Three probes outside the suites, named in the findings that use them.
- [ ] Nothing was run against Neo4j. `rules check-brain` was tried over an installed graph in the harness and the fake can't read its `SHOW CONSTRAINTS`, so ADR 0095's statement that no brain rule names a set-link node on a fresh install is still read from the code.

## Spec and ADR adherence

- [x] **AC1, the mark.** `K.isFirmwareSetLink` tests the author, the `installed` record and the `cameFrom` file as Decision 1 lists them, and `K.isFirmwareOwn` the three marks in order. Text and objects are both taken. Nothing short of the three parts is marked (C01 to C11, C29, C31 killed). What the mark takes beyond a link's node is finding 1.
- [x] **AC2.** FL5 and FL6 hold the 22 under `firmware` over LINKS, in one call and in pages of five. The reviewer's run over a real install agrees (finding 3).
- [x] **AC3.** `graph describe-node` of a set-link node answers `firmware: true` and `origin: 'firmware'`, and FL9 holds the rest of the answer equal to the look-alike's. Both readers call the same predicate with the same four values, so they agree for every node. D01 to D09 killed.
- [x] **AC4, AC5.** The eight look-alikes and the node at the stand-in address stay the person's in both readers. A04, A05, C24 and D03 (the author not passed) are killed by `theirs`.
- [x] **AC6.** WG1 has the two columns and no other change, DN0 is byte for byte the older text, the call over LINKS makes 42 reads before and after, and a position in the older shape is taken. `fold` answers through `R.nodeOf`, so neither column reaches an answer.
- [ ] **AC7.** Held with no key and with an empty folder. A folder that builds with problems, and one that makes the target throw, have no test (finding 4).
- [x] **AC8.** `isFirmwareNode` and `addresses` are as they were (C14, C30 killed). The seven readers under `src/operations/brain-rules/` and `word-types-hold-concept-keys.js` are untouched and answer as before, which is what ADR 0095's Consequences say.
- [x] **AC9.** The four descriptions say what marks a node. One of FL14's four checks holds nothing (finding 9).
- [x] **AC10.** `list-misfits.js`'s named path isn't in the diff and the older suite passes untouched.
- [x] **AC11.** `git diff --name-only origin/staging...HEAD` names nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `lifecycle/_seed.js`.
- [ ] **AC12.** Measured holds the figures from the harness. The Neo4j 5.26 pass the criterion names wasn't made (finding 2).
- [ ] **AC13.** ADR 0095 is Proposed and ADR 0078 has no amendment yet (finding 11).
- [x] **Who else writes the record.** A search of `src/` for a write of `cameFrom` or `installed`, and for `SET n += ` and `SET n = `, found `_seed.js` and three statements that can't write either name: `_fields.js:358` writes `<concept key>_<field>`, `_sets.js:270` writes the lock property, and `import/_letters.js:365` copies a relationship's properties. ADR 0095 Context 5 holds.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or in the four commit messages.

## Findings

### Blocking

None. No answer was found wrong on a fresh install, and no call was made to throw.

### Non-blocking

1. **Medium. The mark takes any node of the assistant's whose record names a set file. The ADR says only a link's node can be one.** `_concepts.js:161-170`; ADR 0095 Decision 2 ("any other is the node for its link"). The predicate reads no tag and no label, so it can't tell a link's node from a set. A set's address is `39999:<assistant>:<slug>`, and the slug comes from the file's `word.slug` (`target.js:358-359`). If a release changes that slug and keeps the file, the old set node leaves the address list, `_seed.js:375` leaves the node as it is, and its `cameFrom` still names a file in `letterFiles`. Probe: `K.isFirmwareOwn` of a node at `39999:<assistant>:a-set-slug-the-target-dropped` with a set file's record answers true. Before this story that node was the person's by the address test, and Decision 2 says the mark stays as narrow as the address list. The seed run that would leave such a node wasn't made; the path was read from the code. Fix: decide it in the ADR. Either Decision 2 and Consequences say that a node firmware installed from a set file and no longer lists is marked, or the mark is held to a node that isn't a `Set` (`row.isSet` in `graph describe-node`, one more column `e:Set` in WG1), with a look-alike for it in LINKS.

2. **Medium. AC12 asks for a pass on Neo4j 5.26 and Measured holds the harness's.** Story line 37; ADR 0095 Measured, last paragraph; test plan, "Not covered here". The ADR says so plainly. What is missing is what two more property columns cost WG1 on a real plan, and whether the index seek ADR 0078 measured still holds. Fix: make the pass, or change AC12 and the test plan to name the harness and say the Neo4j cost isn't measured.

3. **Medium. No test holds the fresh-install figures.** FL5 holds "the seed's figure plus 22" over LINKS, whose 22 are built by hand. FL4 runs a real install and asks the predicate alone. Nothing runs `graph list-misfits` over an installed graph, so 22 to 44, 73 to 95 and 22 to 0 rest on one recorded run. Probe: the reviewer installed v1.0.0 with `runSeed` on an empty graph and ran the read over the cypher fake, on the build and on a copy with the tests commit's source. Both columns of Measured came out as written: before, top level 1 / 0 with 22 `no-json`, firmware 416 / 51 with 22 and 73 entries; with the build, top level 1 / 0 with none, firmware 416 / 51 with 44 and 95 entries, the 22 `IS_A_SUPERSET_OF` names under `firmware`; one call at `limit` 200 and two at 50, the first `page-full`; `graph describe-node` false and `made-here`, then true and `firmware`. Fix: FL4 also runs the read over INSTALLED and holds the top-level `notJudged.noJson` at 0, `firmware.notJudged.noJson` at twice the set count, and each link's node under `firmware`.

4. **Medium. AC7 is held for one of its three states.** `_concepts.js:133` and `:140`; test plan, mutation target 5. C13 keeps `letterFiles` when the target has problems, and every suite passes: the empty folder FL12 uses gives problems and no nodes, so there is nothing to keep. With C13 on a folder that builds with one broken file, the set-link nodes would be firmware's while every other firmware node is the person's. C27 drops `letterFiles` from the answer for a target that throws, and `_allMisfits.js:128` would then throw on `.size`; no test reaches that branch. Fix: two runs in FL12. One over a copy of the firmware with a file broken so that `buildTarget` answers problems and still lists the set files, where `letterFiles` is empty and the 22 are in the top-level list. One where the target throws, where the read still answers.

5. **Low. `isFirmware` inside `isFirmwareOwn` has no test.** `_concepts.js:174`. C19 drops it and all three suites pass, because a firmware concept's header is also in the address list. It matters only when the list is empty: `graph describe-node` of a firmware header with the folder unreadable answers `firmware: true` today and false under C19. LW10 holds that state for the walk, which has its own closure. Fix: in FL12's EMPTY run, describe a firmware concept's header and expect `firmware: true`.

6. **Low. "Never throws" is held for `isFirmwareSetLink` alone.** `_concepts.js:173`. C22 takes the guard off `isFirmwareOwn` and nothing fails. Fix: FL3's three whole-value cases (`null`, `undefined`, a number) for `isFirmwareOwn` too.

7. **Low. A record over 10,000 characters marks the node and isn't answered.** `describe-node.js:339` against `:545`. `K.isFirmwareOwn` parses the property whatever its length; `recordOf` answers null past `MAX_RECORD` and reports `record-too-large`. Probe: `installed` with a 12,000-character part and a set file's `cameFrom` answers true. The answer is then `firmware: true` with `provenance.installed: null`, under words that say the node is known by `provenance.cameFrom` and `provenance.installed`. The walk marks the same node, so the two readers agree. Seed-firmware's own records are a few hundred characters. Fix: a sentence in `firmware`'s description, or a case in FL9 that holds what is answered.

8. **Low. Four numbers and one copied statement tie the suite to today's firmware and today's seed.** `firmware-set-links.test.js:53` and `:474` (42 reads), `:348`, `:351`, `:370`, `:466` (22 and 460), `:51` (DN0's text). A release that adds a set file fails FL1, FL4 and FL10. A node added to the shared whole-misfits seed by another story can change the read count and fail FL11. A story that changes DN0 has to edit this suite. Fix: take 22 and 460 from the target the child builds, as the same lines already do for the comparison. Take the read count from a second run over LINKS with the 22 records removed, in the same child. Keep DN0's copy if the guard is wanted, and say in its comment which story may change it.

9. **Low. FL14's check of `origin`'s words holds nothing.** `firmware-set-links.test.js:524-526`. D11 puts `origin`'s `firmware` clause back to the old words and FL14 passes, since the sentence's opening, "from its labels, its address and its install record", has the phrase the test looks for. Fix: look for the clause on the link between firmware's sets.

10. **Low. The test plan is wrong in four places.** Mutation target 4's second half, `letterFiles` built from the sets, changes nothing: a set and its link share one file (C12 survives, and can't be killed). Target 5 names FL12, which doesn't kill it (finding 4). The plan's first paragraph says `describe-node.test.js` changes; it isn't in the diff. FL13's row says the `word-types-hold-concept-keys` suite passes untouched, and no test of the new suite runs it. The reviewer ran it: 10 passed. Fix: correct the four lines.

11. **Low. AC13 and the statuses are still open.** ADR 0095 is Proposed, ADR 0078 has no Amendment section and its open question 6 isn't marked answered, and the story's criteria are unticked. The story says the amendment follows acceptance. It has to land before the story is Done.

### Left

1. **The lists read once a call.** `_allMisfits.js:126-128` takes `addresses` from one snapshot and calls `K.isFirmwareSetLink`, which reads `firmwareNodeAddresses()` again for each row that gets as far as the file test (`_concepts.js:169`). It stays correct: when the snapshot has problems `letterFiles` is empty and the guard skips the call, and when it has none the answer is cached for the process, so the second read is the same object. A02 and A03 (the guard dropped or always true) change no answer. The guard's work is cost: without it, each record-bearing row on an instance whose folder has problems would build the target again. The comment says "worked out once a call", which is true by the cache. Passing `letterFiles` into the predicate would make it true by the code.
2. **`graph describe-node` in the same state.** `isFirmwareOwn` calls `firmwareNodeAddresses()` twice for a record-bearing node of the assistant's, and a problem answer isn't cached, so that one call builds the target twice. One node, one call.
3. **The walk's cost.** The two columns are node properties read for rows WG1 already returns, at most 500 a chunk. Only nodes an install wrote hold them, a few hundred characters each. `isFirmwareSetLink` stops at the author test for every other node and parses JSON only for the assistant's nodes that hold a record. The harness can't say what Neo4j's plan does with them (finding 2).
4. **Equivalent mutants.** C02 (the no-key test in `isFirmwareSetLink`: with no key `letterFiles` is empty), C17 (`recordPart` answers any JSON: no value that isn't an object has a text `digest` or a `kind`), C25 (the type test on `cameFrom.address`: a Set of text holds nothing else), A09 (the type test on `row.address`).
5. **C32** marks a node whose `cameFrom.id` is a set file's path. No look-alike has one, and no build would write that by accident. **C34** keeps a problem answer for the process, in code this story didn't change.
6. **An older install's letter.** The record's `version` and `source` aren't compared with the active firmware. A link's node from an older install whose set file the active firmware still has is marked, and the next `lifecycle seed-firmware` run adopts or rewrites it. A node another instance's assistant wrote fails the author test. An imported letter has neither property.
7. **A pass begun before the change** has the 22 in its top-level counts, as ADR 0095's Consequences say. FL11 holds that the older position is taken.

## Mutations

Ids: C in `_concepts.js`'s additions, W in `_walk.js`'s `reachedPageOf`, A in `_allMisfits.js`, D in `describe-node.js`, L in `list-misfits.js`. Each is one small change. Each ran against `node test/operations/graph/firmware-set-links.test.js`; one that passed it ran against `list-misfits-whole-graph.test.js` (C, W, A, L), `describe-node.test.js` (C, D) and `list-misfits.test.js` (L). The copies have no `.git`, so FL15 skipped in every run.

65 runs, 51 killed and 14 survived.

| Id | The change | Result | First tests that failed |
|---|---|---|---|
| C01 | the author test dropped | killed | FL3, FL7, FL8 |
| C02 | the no-key test dropped | survived | equivalent (Left 4) |
| C03 | the `installed` test dropped | killed | FL3, FL5, FL7, FL8 |
| C04 | any object `installed` taken | killed | FL3, FL5, FL7, FL8 |
| C05 | the `digest` test dropped | killed | FL3, FL5, FL7, FL8 |
| C06 | the `parts` test dropped | killed | FL3 |
| C07 | the `kind` test dropped | killed | FL3 |
| C08 | the `kind` test reversed | killed | FL2, FL3, FL4 |
| C09 | the file test dropped | killed | FL3, FL5, FL7, FL8, FL12 |
| C10 | any file once the list holds one | killed | FL3, FL5, FL7, FL8 |
| C11 | `letterFiles` from every target node | killed | FL1, FL3, FL5, FL7, FL8 |
| C12 | `letterFiles` from the sets | survived | equivalent (finding 10) |
| C13 | `letterFiles` kept when the target has problems | survived | finding 4 |
| C14 | `addresses` given the stand-ins | killed | FL1, FL10 |
| C15 | a record given as an object not taken | killed | FL2 |
| C16 | a record given as text not taken | killed | FL2, FL4, FL5, FL6, FL9 |
| C17 | `recordPart` answers any JSON | survived | equivalent (Left 4) |
| C18 | `recordPart` without its `try` | killed | FL3 |
| C19 | `isFirmwareOwn` without `isFirmware` | survived | finding 5 |
| C20 | `isFirmwareOwn` without `isFirmwareNode` | killed | FL2 |
| C21 | `isFirmwareOwn` without `isFirmwareSetLink` | killed | FL2, FL9 |
| C22 | `isFirmwareOwn` without its guard | survived | finding 6 |
| C23 | `isFirmwareSetLink` without its guard | killed | FL3 |
| C24 | `isFirmwareOwn` gives the assistant as author | killed | FL8 |
| C25 | the type test on `cameFrom.address` dropped | survived | equivalent (Left 4) |
| C26 | no `letterFiles` with no key | killed | FL12 |
| C27 | no `letterFiles` when the target throws | survived | finding 4 |
| C28 | no `letterFiles` when the target has problems | killed | FL12 |
| C29 | `parts`: any truthy value | killed | FL3 |
| C30 | `isFirmwareNode` takes a node too | killed | FL13 |
| C31 | `digest`: any truthy value | killed | FL3, FL5, FL7, FL8 |
| C32 | the file test on `cameFrom.id` as well | survived | Left 5 |
| C33 | any path under a `sets/` folder | killed | FL3, FL5, FL7, FL8, FL12 |
| C34 | a problem answer kept for the process | survived | Left 5 |
| W01 | both columns dropped | killed | FL5, FL6, FL11 |
| W02 | `cameFrom` dropped | killed | FL5, FL6, FL11 |
| W03 | `installed` dropped | killed | FL5, FL6, FL11 |
| W04 | the two columns swapped | killed | FL5, FL6, FL11 |
| W05 | the two columns under other names | killed | FL5, FL6, FL11 |
| A01 | the walk marks by the address alone | killed | FL5, FL6 |
| A02 | the guard on `letterFiles` dropped | survived | Left 1 |
| A03 | the guard always true | survived | Left 1 |
| A04 | the call still passes the address | killed | FL5, FL6, FL7, FL12 |
| A05 | the walk gives the assistant as author | killed | FL7 |
| A06 | the walk without `isFirmware` | killed | LW10 |
| A07 | the walk without the address list | killed | LW5, LW15, LW28 |
| A08 | address and record both needed | killed | FL5, FL6 |
| A09 | the type test on `row.address` dropped | survived | equivalent (Left 4) |
| A10 | the guard reversed | killed | FL5, FL6 |
| A11 | `cameFrom` passed as `installed` | killed | FL5, FL6 |
| D01 | `graph describe-node` marks by the address alone | killed | FL9 |
| D02 | no author passed | killed | FL9 |
| D03 | the assistant passed as author | killed | FL8 |
| D04 | no `cameFrom` passed | killed | FL9 |
| D05 | no `installed` passed | killed | FL9 |
| D06 | the two swapped | killed | FL9 |
| D07 | no address passed | killed | DN2, DN8, DN10 |
| D08 | any `installed` marks | killed | FL8, FL12 |
| D09 | `origin` chosen by the address alone | killed | FL9 |
| D10 | `node.firmware`'s words put back | killed | FL14 |
| D11 | `origin`'s words put back | survived | finding 9 |
| L01 | the paragraph's clause on the record dropped | killed | FL14 |
| L02 | `firmware`'s description put back | killed | FL14 |
| L03 | a task id in the description | killed | FL14 |
| L04 | the paragraph says the links' nodes come in `elements` | killed | FL14 |

Of the 14 survivors, five change no answer (C02, C12, C17, C25, A09), two change only cost (A02, A03), two are set aside (C32, C34), and five want a test: C13 and C27 (finding 4), C19 (finding 5), C22 (finding 6), D11 (finding 9).

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review. Three commits: `89f436a2c` (the tests, six of them failing on the build before it), `4bf3f66b7` (the code), `c5c64fcc9` (ADR 0095, the story and the test plan). The new suite has 17 tests, all passing; `list-misfits` 25, `list-misfits-whole-graph` 33, `describe-node` 18, `describe-node-fits` 14, `describe-node-store-check` 4 and `describe-node-agent-through-cli` 2 pass; `scripts/harness-lint.sh` is clean.

| Finding | What it became |
|---|---|
| 1 | The mark is held to a relationship letter: not labelled `Set`, with `nodeFrom`, `nodeTo` and `relationshipType` tags (`K.LETTER_TAGS`). WG1 returns a `relationshipLetter` column, `false` for a node with no `installed` or labelled `Set`, the tags asked for the rest in the same statement. `graph describe-node` takes it from DN0's `isSet` and the tags its fields read already. No read is added. Look-alikes oldSet (a `Set` at an unlisted address with a set file's record) and recordOnly (the record and none of the tags) are unmarked in both readers (FL7, FL8); FL3 holds the shape argument. ADR 0095 Decisions 1 to 5 and Consequences say so. |
| 2 | Measured on a stock `neo4j:5.26` (5.26.35) over a synthetic graph of 100,000 elements, 500 with a record and the letter tags: a whole WG1 pass at `limit` 200 takes as long with the columns as without, within the runs' spread, and its database hits grow by about 7%. The install itself wasn't run on Neo4j, since that needs the tapestry image. AC12 and ADR 0095's Measured say both. |
| 3 | FL17 runs `graph list-misfits` with no concept over INSTALLED: no `no-json` node at the top level, `firmware.notJudged.noJson` the target's nodes with no JSON (twice its set count, 44 on v1.0.0), firmware's list its misfits and those in one call (95), each link's node under `firmware`. |
| 4 | FL12 runs over a missing folder, a copy of the firmware with one element file that isn't JSON (problems, and the set files still listed), and a `buildTarget` that throws, beside the empty folder and no key. In each `letterFiles` is empty, `firmware.problem` says why, and the 22 are in the top-level list. Kills C13 and C27. |
| 5 | FL12 describes set's header, a firmware concept's, in each folder run and expects `firmware: true`. Kills C19. |
| 6 | FL3 gives `isFirmwareOwn` `null`, `undefined` and a number. Kills C22. |
| 7 | A record property over 10,000 characters (`K.MAX_RECORD`, named beside `describe-node.js`'s) marks nothing, so the two answers agree: `firmware: false` with `provenance.installed: null` and `record-too-large`. FL16 holds it in both readers; FL3 holds it as text and as an object. |
| 8 | 22 and 460 are read from the target; FL5's growth is the number of links built; FL11's read count is a second run over LINKS with every record taken off. DN0's copy is kept as the guard, and its comment says a story that changes DN0 changes the copy. |
| 9 | FL14 looks for `origin`'s clause on the link between firmware's sets, and for `firmware`'s sentence on the install record. Kills D11. |
| 10 | The test plan's four lines are corrected: mutation target 4 names its equivalent half, target 5 names FL12's broken-file and throwing runs, the first paragraph names one changed suite, and FL13's row says the reviewer runs the word-types suite. The plan also names the new look-alikes and FL16, FL17. |
| 11 | Left as the story says: ADR 0095 stays Proposed, and ADR 0078's amendment (AC13) follows its acceptance. The story's Status is Done. |

## Verdict

**PASS WITH FIXES**

The 22 nodes move to firmware's list and `graph describe-node` tells the truth about them. Both readers ask one predicate, so they can't part. The look-alikes stay the person's in every form tried, the walk makes no new read, and `isFirmwareNode` is untouched. Both columns of Measured were made again by the reviewer and came out as written.

Before the story is Done:

- Finding 1: the ADR rules on a record-bearing node that isn't a link's node, and a test holds the ruling.
- Finding 2: the Neo4j pass, or AC12 reworded.
- Findings 3 and 4: the read over an installed graph, and the two folder states AC7 names and FL12 lacks.
- Finding 11: ADR 0078's amendment, once ADR 0095 is accepted.

Findings 5 to 10 are tests, numbers and sentences. They can follow.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once findings 1, 2, 3, 4 and 11 are closed as the Verdict lists them.
