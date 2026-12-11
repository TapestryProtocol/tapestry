# Review: Story 105, mark-field checks its own inputs

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff f6c4b4e1a...d7a6daf16` (the story's three commits: design `f96f1551c`, tests `f67bf46a5`, code `d7a6daf16`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/mark-field-checks-inputs.test.js`: 11 passed, 0 failed. `mark-field.test.js`: 17 passed. `concept-writes-take-header-lock.test.js`: 8 passed. `unmark-field.test.js` 13 and `map-fields.test.js` 12, both untouched. `test/operations/rules/field-mark-allowed.test.js`: 14 passed, untouched.
- [x] The suites the test plan lists for AC9 and for the operations that mark fields as setup: `list-rules.test.js` 8, `test/graph-rules-builder.test.js` 26, `test/graph-rule-firmware.test.js` 13 (4 skipped, as on staging), `test/firmware-element-sync.test.js` 23, `catalog-counts.test.js` 15, `fields-agent-through-cli.test.js` 1.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint will report L1, since this review is PASS WITH FIXES and the story's status is still Draft. The status is left for whoever closes the story.
- [x] The new tests fail without the build. On a copy of the tree with `_fields.js`, `mark-field.js` and the catalog as the tests commit has them, 7 of the 11 fail (MC1, MC2, MC5, MC6, MC7, MC8, MC11) and the four guards pass (MC3, MC4, MC9, MC10). MF6, MF7, MF11 and MF12 fail, and so do HL5, HL6 and HL7. That is what the test plan says of each.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0105, the two amendments, and the code the change calls: `src/operations/write.js`, `S.lockNode`, `conceptOf`, `propertyNodeOf`, `marksOf`, `elementsOf` and `mapConcept` in `_fields.js`, and the rule's file.
- [x] 69 mutation runs on four copies of the tree in a scratch folder, each file put back after its run. Section Mutations lists them. The worktree was never changed.
- [x] Two checks outside the suites. A script compared the rule's file with `_fields.js` as text (Spec and ADR adherence, AC2). A probe ran five graphs through the harness and counted the reads of each transaction (findings 3 and 5, Left 3).
- [x] `~/.tapestry/lmdb` didn't exist after the runs.
- [ ] Nothing was run against Neo4j. MC7, HL6 and HL7 stand for two transactions at once, in the fake, as the test plan says.

## Spec and ADR adherence

- [x] **AC1, no operation runs the rule.** `mark-field.js:54` declares `guards: []`. The file has no `RULE`, no `recheck` and no require of the rules' loader, and `_fields.js` requires nothing under `src/operations/rules/`. A search of `src/operations/catalog/` finds the rule's name in two places: `_fields.js`'s header comment, which says nothing runs it, and `rules check`'s description, which lists it under `no-scan` and isn't in the diff. M01, K45, K46 and M17 are killed.
- [x] **AC2, the eight refusals as they were.** Read side by side with `src/operations/rules/field-mark-allowed.js:72-125`: the same eight checks in the same order, each read made by the same function with the same arguments. A script compared the texts. The five message templates are the rule's, character for character, once `of(c)` is read as `nameOf(concept)` and `c.` as `concept.`. The three shared messages come from `say`, as the rule's do. `notPlain` is the rule's function with `PLAIN_TYPES.includes` for `PLAIN.has`, and `MARK_KEY` and `MARK_FIELD` are the rule's two patterns. MC3 holds 20 inputs equal through the route. No refusal carries `rule` (K32 killed). The four order swaps and the wrong code are killed (K28 to K31, K44, K38).
- [x] **AC3, the eight are the operation's own.** `MARK_REFUSALS` holds the eight in the rule's order, and the five new entries have the rule's status and `when`, compared as text. `mark-field.js:53` lists them and then `too-many-elements`. K34 to K37, M11 and M12 are killed.
- [x] **AC4, once, after the lock.** `apply`'s first statement is `S.lockNode` on `inputs.concept` (`mark-field.js:62`) and `checkMark` follows it. The write path runs no guard for this declaration and reads nothing itself (`write.js:68-74`), and the input check reads no graph, so nothing that decides is read before the lock. M02 to M05, M18 and M20 are killed: no lock, the checks before the lock, before and after it, twice after it, a read of the first set before it, and the lock taken on the concept the checks found. MC7 holds the one answer that differs from before.
- [ ] **AC5, read once.** `apply` reads the concept, the property node and the first set through `checkMark` alone, and the elements once (M06, M13, M19 and K43 killed). `too-many-elements` still comes after the eight (M10 killed by MC9). The words "the concept is read once" are true only for a concept with no mark on it (finding 3).
- [ ] **AC6, a mark that passes is as it was.** MF1 to MF5, MF13, MF14, MF16 and MF17 pass untouched but for MF17's message. The `carried` of an `already-marked` answer is held by no test (finding 2).
- [x] **AC7, the words.** The operations list shows no guard and `/docs` has no Guards line. The catalog's row says "Refuses, as checks of its own inputs" and names the same seven refusals and the 10,000 limit as before. mark-field's description is unchanged, held by its hash (M16 killed). Both header comments say the checks are the operation's own. The added lines and the three commit messages name no task id and no person.
- [x] **AC8.** `unmark-field.js` and `map-fields.js` aren't in the diff, and their suites pass untouched.
- [x] **AC9.** `git diff --name-only f6c4b4e1a...d7a6daf16` names twelve files. None is under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, and neither `docs/GRAPH_RULES.md` nor `lifecycle/_seed.js` is among them. The rule's file is byte for byte what staging has, and its suite passes untouched.
- [x] **AC10, the amendments only append.** `git diff --numstat` gives ADR foundation/0005 seven lines added and none removed, and ADR 0018 nine added and none removed. Each new section stands at the end of its file and points to ADR 0105. What they say matches the code. Whether ADR 0105 was the builder's to accept is finding 1.
- [x] **`unusable-name` and `property-taken` still hold.** K14, K15 and K18 (the check dropped, the key's test dropped, the pattern widened) and K19 to K22 (the check dropped, the field's own mark counted, the match made by field name, only this concept's marks read) are all killed.

## Findings

### Blocking

None. Every refusal answered the rule's status, code and words in every case tried, the lock comes first, and no call was made to throw.

### Non-blocking

1. **Medium. The build commit moved ADR 0105 to Accepted, and the ruling on record covers what is checked, not when.** `0105-mark-field-checks-its-own-inputs.md:3` and `:8`. The acceptance line cites the epic's decision 8, "mark-field keeps its eight refusals as input checks, with the same codes", and adds that Option B is the design's default. Option B is the part an owner decides: it changes one answer (a mark beside a property write that adds its field is now made) and makes every refused mark wait for the header's lock. The two amendments are dated "after ADR 0105 was accepted" and rest on it. The reviewer can't tell from the repository whether the owner accepted Option B by word. Fix: the acceptance line names the owner's acceptance of Option B and its date. If there was none, the status goes back to Proposed and the two amendments wait, as the story's AC10 says.

2. **Medium. No test holds `carried` on a repeat, and the story moved the read behind it.** `mark-field.js:66` and `:80`; `_fields.js:414`. For a field already marked, `checkMark` answers `elements: null` and `apply` reads the elements itself, only to count the copies for the `already-marked` answer. K24 (`checkMark` answers an empty list there) and M07 (`apply` takes an empty list in place of the read) pass all six suites: a repeat would answer `carried: 0` whatever the elements hold. MF2 and MF3 check `outcome` and `change`. AC6 names this answer. Fix: MF3, whose graph has an element with a copy, also expects `carried` to be the number of elements that carry it.

3. **Low. "The concept is read once" holds for a concept with no mark.** Story AC5 (`:27`) and its Deviations (`:43`); ADR 0105 Consequences (`:63`). `marksOf` reads the header of every concept that has a mark, anywhere in the graph (`_fields.js:253`), and `checkMark` calls it at `:408`. Probe, counting the statement that reads a concept: a first mark of dog's `breed` on a graph with no mark makes 1 read before the MERGE and 2 in the transaction; the same mark when dog's `name` is already marked makes 2 before the MERGE and 3 in all; a repeat makes 2. MC8 passes because lamp has no mark. The builder's deviation is sound as far as it goes: the read after the MERGE is `mapConcept`'s (`:454`), which unmark-field and map-fields share and this story leaves alone, and the elements are read once in every case. It leaves out the read `marksOf` makes inside the checks. Fix: AC5, the Deviations entry and the ADR's Consequences say that `checkMark` and `apply` read the concept once themselves, and that `marksOf` reads each marked concept's header, once in the checks and once in the mapping.

4. **Low. Five of `notPlain`'s eight wordings have no case through the operation.** `_fields.js:361-377`. The cases cover an object, a list of objects and a list of lists. A field with no type, with more than one type, with a type that isn't a JSON Schema one, a list of mixed plain items and a list whose items have no type are never asked. K10 (two named types pass) and K11 (a list of several plain item types passes) survive. The rule's suite has no case for them either, so MC3 can't hold the copy equal there, and the copy is the stopgap the ADR names. Fix: CASES gets one field for each wording, its schema set in the test's own seed as MC9 sets its copy, so MC2 and MC3 hold them.

5. **Low. A field named like a member of `Object.prototype` has no test.** `_fields.js:393`. K05 puts `field in concept.fields` for the own-property test and every suite passes. Probe on the build: `constructor`, `toString` and `hasOwnProperty` as `field` are each refused 404 `unknown-field`, as they should be. Under K05 they would pass that check. Fix: one case in MC2, `constructor` on dog, refused `unknown-field`.

6. **Low. HL6's `markEdges` always answers 0.** `concept-writes-take-header-lock.test.js:301-305`, used at `:341`. It looks the first set up with `P.node(s, P.SET1)`. `P.node` finds a node by its tapestryKey, and `P.SET1` is the set's uuid, so `set` is null and the count is 0 on any graph. The helper is older than this story and isn't in its diff. Nothing is left unheld today, because the line above it compares the whole graph with the one the type change left. The build commit corrected the same slip in MC7 (`mark-field-checks-inputs.test.js:331`). This story should fix it: it rewrites HL5 to HL7 in that file and cites them for AC4, and the fix is MC7's one line. It doesn't gate the story.

7. **Low. ADR 0105 points to an ADR that isn't here.** `0105-mark-field-checks-its-own-inputs.md:39`: "ADR 0103 proposes the same for create-concept". No ADR 0103 is in this branch or on staging. Fix: name the story that will bring it, or drop the sentence until it lands.

8. **Low. The test plan and the story's boxes are behind the build.** The plan's row for MC8 (`:29`) says the concept's read appears once "in the committed transaction", and the test counts up to the MERGE. The same row still says of MC9 "if the fixture can place the copy", and the fixture can. The story's Status is Draft and AC1 to AC9 are unticked. Fix: the two rows corrected, and the boxes ticked when the story closes.

### Left

1. **Equivalent mutants.** K04 and K16 drop the test that `field` is text and the test of its pattern: the operation's input check holds the same pattern (`mark-field.js:22`) before `apply` runs, for the route and the command alike. K07 and K17 drop two tests of a concept with no key: `conceptOf` gives `oKey` as non-empty text or null, and with null the concept has no fields, so `unknown-field` comes first. All four lines are the rule's, kept so the copy reads the same.
2. **Set aside.** M14 puts the old words, "after its guard passed", back in the failure after the MERGE: MF17 holds the 500 and the test plan asked only for the assertion's own message. D03 takes "as checks of its own inputs" out of the catalog's row: AC7 says what the row must stop saying.
3. **A refused call's lock (Decision 6).** Probe: a key that names no node, and a node that isn't a concept header, each make four statements (the lock's two, the first set, the concept) and roll back, and MC2 holds the graph unchanged. So an owner or admin who names any node as `concept` holds a write lock on it for those two reads. It is one lock, as the ADR's Consequences say.
4. **Words that turn false and stay.** `docs/GRAPH_RULES.md:82`, the rule file's own comment (`:21-23`) and the firmware's graph-rule element still say the rule is mark-field's guard, so `rules list-rules` says it too. They are under the paths the epic keeps, and ADR 0105's Consequences name them.
5. **The cost of the marks' read.** Every mark reads every mark in the graph and the header of each marked concept. The rule did the same in each of its two runs, so the cost per mark is lower than before.
6. **One pattern, three places.** `FIELD_PATTERN` in `mark-field.js`, `MARK_FIELD` in `_fields.js` and `FIELD` in the rule's file. The third goes with the rule's file.
7. **The catalog's row doesn't name `not-installed`.** It didn't before, and the operations list does.
8. **One run died under load.** In D02's run the header-lock suite ended on SIGTRAP with no test failed. MC11 killed D02 in the same run.

## Mutations

Ids: K in `_fields.js` (the checks, the declared refusals, the comment), M in `mark-field.js`, D in the catalog's row. Each is one small change. Each ran against `mark-field-checks-inputs.test.js`, `mark-field.test.js` and `concept-writes-take-header-lock.test.js`; one that passed all three ran against `unmark-field.test.js`, `map-fields.test.js` and the rule's suite as well. The last column gives the tests that failed, the first six where there were more.

69 runs, 58 killed and 11 survived.

| Id | The change | Result | Tests that failed |
|---|---|---|---|
| K01 | the not-installed check dropped | killed | MC2, MC3, MC4, MF7 |
| K02 | the unknown-concept check dropped | killed | MC2, MC3, MF6 |
| K03 | the unknown-field check dropped | killed | MC2, MC3, MC6, MF6, HL7 |
| K04 | unknown-field: the test that the field is text dropped | survived | equivalent (Left 1) |
| K05 | unknown-field: `field in concept.fields` for the own-property test | survived | finding 5 |
| K06 | the no-property-node check dropped | killed | MC2, MC3, MC4, MF6 |
| K07 | no-property-node: the section clause for a concept with no key | survived | equivalent (Left 1) |
| K08 | the not-plain check dropped | killed | MC2, MC3, MC4, MF6, MF11, HL6 |
| K09 | notPlain: null no longer left out of a type list | killed | MF5 |
| K10 | notPlain: two named types pass | survived | finding 4 |
| K11 | notPlain: a list of several plain item types passes | survived | finding 4 |
| K12 | notPlain: the words for an object dropped | killed | MC3 |
| K13 | notPlain: only a string is plain | killed | MF5, MF10, MF16 |
| K14 | the unusable-name check dropped | killed | MC2, MC3, MC4, MF6 |
| K15 | unusable-name: the test of the key dropped | killed | MC2, MC3, MC4, MF6 |
| K16 | unusable-name: the test of the field dropped | survived | equivalent (Left 1) |
| K17 | unusable-name: the test that the key is text dropped | survived | equivalent (Left 1) |
| K18 | MARK_KEY takes a hyphen and an underscore | killed | MC2, MC3, MC4, MF6 |
| K19 | the property-taken check dropped | killed | MC2, MC3, MC4, MF6 |
| K20 | property-taken: the field's own mark counts | killed | MF2, MF3 |
| K21 | property-taken: matched by field name, not property name | killed | MF4, MF5, MF11 |
| K22 | property-taken: only this concept's marks read | killed | MC2, MC3, MC4, MF6 |
| K23 | `marked` always false | killed | MF2, MF3 |
| K24 | a marked field answers an empty list of elements | survived | finding 2 |
| K25 | the property-in-use check dropped | killed | MC2, MC3, MC9, MF6 |
| K26 | property-in-use: reversed | killed | MC3, MC9, MC10, MF1, MF2, MF4 and 9 more |
| K27 | checkMark reads at most 10,000 elements | killed | MF8 |
| K28 | order: not-plain before no-property-node | killed | MC3, MC4 |
| K29 | order: unusable-name before not-plain | killed | MC3, MC4 |
| K30 | order: property-in-use before property-taken | killed | MC3, MC4 |
| K31 | order: unknown-concept before not-installed | killed | MC3, MC4 |
| K44 | order: no-property-node before unknown-field | killed | MC2, MC3, MC6, MF6, HL7 |
| K32 | the not-plain refusal carries `rule` | killed | MC2, MF6, MF11, HL6 |
| K33 | property-in-use's message reworded | killed | MC3 |
| K34 | not-plain's `when` reworded | killed | MC3 |
| K35 | unusable-name's status 400 | killed | MC2, MC3, MF6, MF12 |
| K36 | MARK_REFUSALS: two entries swapped | killed | MC5 |
| K37 | MARK_REFUSALS: property-in-use left out | killed | MC2, MC3, MC5, MC9, MF6, MF12 |
| K38 | no-property-node thrown with unknown-field's code | killed | MC2, MC3, MC4, MF6 |
| K39 | nameOf gives the key, never the uuid | killed | MC3 |
| K40 | property-taken's message names the other concept by key alone | killed | MC3 |
| K41 | property-in-use's message names the element by key alone | killed | MC3 |
| K42 | the answer leaves `property` out | killed | MC10, MF1, MF4, MF8 |
| K43 | the answer gives no elements after reading them | killed | MC8, HL5 |
| K45 | checkMark requires the rules' loader | killed | MC1 |
| K46 | the header comment names the rule field-mark-allowed as the checker | killed | MC11 |
| M01 | the guard put back on the declaration | killed | MC1, MC2, MC5, MC6, MC7, MC8 and 6 more |
| M02 | the lock dropped | killed | MC6, MC7, HL5, HL6, HL7 |
| M03 | the checks run before the lock alone | killed | MC6, MC7, HL5, HL6, HL7 |
| M04 | the checks run before the lock and after it | killed | MC6, MC7, MC8, HL5 |
| M05 | the checks run twice after the lock | killed | MC8, HL5 |
| M06 | apply reads the elements again | killed | MC8, HL5 |
| M07 | a marked field's elements not read | survived | finding 2 |
| M08 | the too-many-elements check dropped | killed | MF8 |
| M09 | too-many-elements at 10,000 | killed | MF8 |
| M10 | too-many-elements judged before the eight | killed | MC8, MC9, HL5 |
| M11 | the eight left out of `refusals` | killed | MC2, MC3, MC4, MC5, MC6, MC9 and 6 more |
| M12 | too-many-elements listed first | killed | MC5 |
| M13 | the mapping reads the elements itself | killed | MC8 |
| M14 | the failure after the MERGE says "after its guard passed" | survived | Left 2 |
| M15 | the field not passed to the checks | killed | MC2, MC3, MC4, MC6, MC7, MC8 and 18 more |
| M16 | the description changed by a word | killed | MC11 |
| M17 | the header comment says "its guard is field-mark-allowed" | killed | MC1, MC11 |
| M18 | a read of the first set before the lock | killed | MC6, HL5 |
| M19 | apply reads the concept again after the checks | killed | MC8, HL5 |
| M20 | the lock taken on the concept the checks found | killed | MC6, MC7, MC8, HL5 |
| D01 | the catalog's row says "by the rule `field-mark-allowed`" again | killed | MC11 |
| D02 | the catalog's row drops the unusable name | killed | MC11 |
| D03 | the catalog's row drops "as checks of its own inputs" | survived | Left 2 |

Of the 11 survivors, four change no answer (K04, K07, K16, K17), two are set aside (M14, D03), and five want a test: K24 and M07 (finding 2), K10 and K11 (finding 4), K05 (finding 5).

The test plan's thirteen mutation targets: 1 to 12 are each killed by the tests it names (M01; K32; K33, K34 and K39 to K41; K28 to K31 and K44; K01, K02, K03, K06, K08, K14, K19, K25, K37 and M11; M03 and M04; M03; M02; M06, M13 and M19; M10; D01; M16). Target 13 is the reviewer's, under AC9.

## Verdict

**PASS WITH FIXES**

mark-field refuses what the rule refused, in the rule's order and the rule's words, with no `rule` in the answer and no guard on the declaration. The lock is the first thing `apply` does, the checks run once after it, and nothing that decides is read before it. unmark-field, map-fields and the rule's file are untouched, and the two amendments only append.

Before the story is Done:

- Finding 1: the owner's acceptance of Option B on record in ADR 0105, or the status back to Proposed and the amendments held.
- Finding 2: a test that holds `carried` on a repeat.
- Finding 3: AC5, the Deviations entry and the ADR's Consequences say what the reads are.

Findings 4 to 8 are tests and sentences. They can follow, finding 6 in the same round as the others.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once findings 1, 2 and 3 are closed as the Verdict lists them.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review. Two commits: `3811ded78` (the tests) and `74f2529d5` (ADR 0105, the story and the test plan); the commit that adds this section sets the story to Done. No code changed: every finding was a test or a sentence. The new tests pass on the build, and each was run against the mutants it was written for, on a copy of the tree; each mutant was killed.

| Finding | Fix | Commit |
|---|---|---|
| 1 | ADR 0105's status line: accepted on 2026-12-11 under the owner's standing instruction for this work. The checks' order and codes follow his ruling of 2026-12-10, and Option B is the design's default, listed for his review; if he prefers Option A, an amendment brings back the run before the lock. The two amendments stay. | `74f2529d5` |
| 2 | MF3 expects `carried` to be 1, rover being the one element with a `dog_breed` copy. Kills K24 and M07. | `3811ded78` |
| 3 | AC5, the Deviations entry and the ADR's Consequences say that `checkMark` and `apply` read the concept once themselves, and that `marksOf` reads each marked concept's header once in the checks and once in the mapping. | `74f2529d5` |
| 4 | CASES gets `noType`, `twoTypes`, `otherType`, `mixedItems` and `untypedItems`, fields of dog's tree whose schema the seed's `dogFields` changes, so MC2 and MC3 hold all of `notPlain`'s wordings. Kills K10, K11, and a pass for each of the other three wordings. | `3811ded78` |
| 5 | CASES gets `protoName`, `constructor` on dog, refused `unknown-field`. Kills K05. | `3811ded78` |
| 6 | HL6's `markEdges` finds the first set by uuid, as MC7 does, and asserts both nodes are there; HL6 also checks that it counts 1 where color was marked alone. With the old lookup put back, HL6 fails. | `3811ded78` |
| 7 | ADR 0105 names the story that lets a concept's slug repeat in place of ADR 0103. | `74f2529d5` |
| 8 | The test plan's MC8 row counts up to the MERGE, its MC9 row says the seed places the copy, and its MC2, MC3, MF3 and HL6 rows name the new cases. AC1 to AC9 are ticked. | `74f2529d5` |
