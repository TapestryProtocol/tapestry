# Review: Story 97, the graph operations' no-assistant-key refusals say what makes the key

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff 81599aa3d..0e189bf00` (three commits from the branch's merge-base with `staging`: the story commit `d7559465e`, the failing tests `d15c833e0`, the fix `0e189bf00`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [ ] `node test/operations.test.js`, the whole of it: not run by this review.
- [x] The suites the test plan names, each run alone at `HEAD`: `install-refusals-name-seed-firmware` 4 passed, `add-property` 15, `create-element` 41, `add-to-concept` 60, `remove-from-concept` 36, `move-element` 44, `delete-concept` 57, `delete-set` 31, `create-set` 35, `update-node` 46, `delete-node` 40, `create-concept` 46, `mark-field` 17, `memberships-shared` 26. None failed or skipped.
- [x] Failing first: on a copy of `d15c833e0`, KR1 and KR2 fail, and so does the keyless case in each of the nine operation suites tried (AP12, CE31, AT44, RM42, ME44, CS31, UN38, DN30, CC12), one case in each. `delete-concept` and `delete-set` were not tried there.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` doesn't exist after any run, so there is no `~/.tapestry/lmdb`. `git status` in the worktree was empty before this file.
- [x] The reviewer read the whole diff, the story, its test plan, each keyless sentence in its file with the code that reaches it, `setup/create_nostr_identity.sh`, `docker/entrypoint.sh` lines 256 to 259, `scripts/run-from-checkout.js` (`up`) and `scripts/run-from-checkout/assistant-key.js`, `src/operations/catalog/lifecycle/restore.js`, `_identity.js` and the restore job in `_jobs.js`, and `lifecycle status`'s firmware sentence.
- [x] 86 mutation runs, one at a time, on three copies of `HEAD` in a scratch folder (`git archive`), each file put back after its run with its hash checked, and each copy's `src/` compared with the worktree's at the end. Section Mutations lists them.
- [x] Two checks outside the suites. Every write operation of the graph folder was called with `TA_PUBKEY` unset on the field suites' seed, and each answer read (finding 2). `_identity.readIdentity({ forSafety: true })`, the first thing the restore job asks of the instance's key, was called on an instance with no key (finding 1).

## Spec and ADR adherence

- [x] **AC1, one sentence.** `NO_ASSISTANT_KEY` in `_concepts.js` holds the sentence as the story writes it, and it is the folder's only copy (KR2; I02 put a second copy in and was caught). Thirteen changes to its words were each caught by KR2 and by every operation suite run against them; C12 ran against all eleven and failed one case in each.
- [x] **AC2, the keyless sentences.** Each of the seven files' sentences keeps its words up to the old colon, drops the diagnosis and the install advice, and ends with the constant, and with `Nothing changed.` where it had it. `lock` says the concept-header concept has no address here when there is no key, and what it said before when there is one.
- [x] **AC3, the other causes.** The lines that hold S2, S4, S9's builder and S12's builder aren't in the diff. S5 with a key is the old sentence with the keyless clause's ternary taken out, which gives the same characters. Eleven changes to the kept sentences were each caught (S01 to S11).
- [x] **AC4, held by running.** K1 to K11 each compare the whole message on a run with `TA_PUBKEY` out of the child's environment. A change to one sentence failed its own case and no other: the two halves of `_memberships.js` apart (K07, K08, K09), `_removal.js` through both of its operations (K12 to K14), each branch of `lock` (B01 to B04). No case reads the source for a sentence.
- [x] **AC5, the sweep.** KR1 reads every `.js` file of the folder, counts the literals that name "no assistant key", and fails on one that also holds the advice (I01, I06, and the old sentence put back in five files). It reads one literal at a time (finding 3).
- [x] **AC6, nothing else.** The diff under `src/` is eight files: the constant, its export, one `require` in `_elements.js`, two comments, and the messages. No `code`, `status` or `when` is in it. `git diff --stat` over `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` is empty. In the suites, the story 94 assertions on the keyless sentences are replaced by the whole new sentence and a check for the install words; the kept sentences' assertions stand as they were.
- [ ] **The story's facts.** Two of the Background's statements are wrong, and the sentence of AC1 puts the first into every refusal: `lifecycle restore` does not give an instance with no key a key (finding 1), and eight refusals fire for want of a key, where the table has seven (finding 2).
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the three commit messages.

## Findings

### Blocking

1. **`lifecycle restore` refuses on an instance with no assistant key, and the sentence sends the caller there.** The constant says "lifecycle restore puts a backup's in place". On an instance that has a key, that is true: `restoreIdentity` stores the backup's key under the instance's master key. On an instance with none, the restore job never gets that far. After pausing the writers it takes its safety backup, and the first step of that is `identity.readIdentity({ forSafety: true })` (`_jobs.js` line 356), which throws "the assistant's key isn't in" the keys folder when `tapestry-assistant.json` or `.master-key` is missing, and "the instance names no assistant" when neither `TA_PUBKEY` nor the conf names one (`_identity.js` lines 87 to 91). Both were run here and both threw. `restoreIdentity` also throws when the instance has no `.master-key` (line 174). The graph operations call an instance keyless on the same test, no `TA_PUBKEY` and no conf line, so every instance that gets this sentence is one where restore fails. A caller who follows the third way is refused a second time, which is the fault the story set out to remove, now for a restore in place of an install.

   Severity: high. The build matches AC1 to the character; the fault is in the story's Background and in AC1's text.

   Fix: take the restore clause out of the sentence, in AC1, in `NO_ASSISTANT_KEY` and in `MAKES_KEY` of `test/helpers/graphOpsSuite.js`, and correct the Background's third bullet. One wording that is true of each part:

   `The assistant key is made when an instance is set up: setup/create_nostr_identity.sh makes one each time a container starts with none in secure storage, and node scripts/run-from-checkout.js up makes one for each run from a checkout. lifecycle restore swaps in a backup's key only on an instance that already has one. lifecycle status says when an instance has none.`

   If the team would sooner have restore work on a keyless instance, that is a change to the restore job and a story of its own; until it lands the sentence can't promise it.

### Non-blocking

2. **mark-field and map-fields still send a keyless caller to an install.** Called with `TA_PUBKEY` unset, both answer `_fields.js`'s `say.notInstalled`: "This graph has no set of neo4j properties that are also fields (39999:<TA>:the-set-of-neo4j-properties-that-are-also-fields), which every mark starts from: the firmware's concept of neo4j properties isn't installed. Install the firmware first with lifecycle seed-firmware, then try again." With no key the first set has no address, so `firstSetOf` finds nothing and this refusal fires for want of a key, as the seven of the table do. The story's table and its count leave it out, and its words don't say "no assistant key", so KR1 can't see it (I06 shows KR1 does catch it once the words are there). unmark-field answers 200 on the same instance, since nothing is marked.

   Severity: medium. It is the same misdirection in two operations, outside the story's table.

   Fix: `_fields.js` checks for the key before `firstSetOf` in mark-field and map-fields, or `say.notInstalled` takes whether there is a key, and with none says `This instance has no assistant key, so the set of neo4j properties that are also fields, which every mark starts from, has no address here.` followed by the constant. MF7 gains a keyless run that holds it whole. If it is left for later, the story's Follow-up names it and the Background's count says eight.

3. **KR1 reads one literal at a time, so it misses a keyless refusal built from two.** The builder's note is right. Before this story `_removal.js` passed its keyless words to `notInstalled(what)`, whose template holds the advice, and `create-set.js` did the same with `notInstalled(missing)`. Each put back as it was passes KR1 (K14, K16), and so does the advice joined on as a second literal (I03). DC50, DS25, CS31 and UN38 catch those three, because they run the sentence. A new file that builds a keyless refusal this way, with no case of its own, passes everything (I04). So AC5's promise, that a keyless refusal added later can't bring the advice back, holds for a refusal written as one literal and for the eleven runs K1 to K11, and no further.

   Severity: low. The operation cases hold every keyless sentence there is today.

   Fix: KR1 also counts, file by file, the literals that hold the install advice (`Install it first with lifecycle seed-firmware` or `Install the firmware first with lifecycle seed-firmware`) and compares with a table in the test: `_properties.js` 1, `_concepts.js` 2, `_removal.js` 1, `create-set.js` 1, `_fields.js` 1, every other file 0. A new advice sentence anywhere in the folder then fails until someone reads it and changes the table. The test plan's KR1 paragraph says what the sweep can and can't see.

4. **The sentence's wording.** It is grammatical throughout. Three places read worse than they need to:
   - "puts a backup's in place" leaves "key" to be supplied from the subject of the sentence, 34 words back, with "one" standing for it twice in between. A reader has to stop and work out what the backup's is. If any restore clause stays, it says "a backup's key".
   - "is made as an instance is set up" can be read as "while" or as "because". "when an instance is set up" has one reading.
   - "makes one when a container starts" is true only when secure storage has none, which the story's Background says and the sentence drops. A caller on a container with no key has already been through a start. "each time a container starts with none in secure storage" tells them a restart is the thing to try.

   Severity: low. The wording in finding 1's fix takes all three.

5. **`lifecycle status` says the instance has no key; it doesn't say when it has one.** The last sentence reads "says whether this instance has one". Status says "this instance has no assistant key" in its firmware note when there is none, and with a key the note is about the firmware alone and no other part of the report names the key. A caller can still tell, from the sentence being gone.

   Severity: low. Fix: "lifecycle status says when an instance has none", as in finding 1's wording.

6. **No test holds a declared `when` of not-installed.** The diff changes none, and AC6 leaves them to review. Three reworded `when` texts survive (W01 to W03), as they did in story 94's review. The story's Follow-up already names the `when` texts as the next change.

   Severity: low. Fix: none here beyond the test plan's AC6 row saying review alone holds them, which it does.

7. **Small things.**
   - Seven added assertions start at column 0 where the lines around them are indented two spaces: the `assert(S.installAdviceIn(` line in AT44, CE31, CS31, DC50, DN30, RM42 and UN38. Indent them.
   - The story's `**Status:**` is `Draft` and its six criteria are unticked.
   - The test plan's "Runs" asks for `node test/operations.test.js` once. Its result should be written into the story or the pull request, since this review didn't run it.

### Left

1. `setup/create_nostr_identity.sh` does make the key at a container's start when secure storage has none: `docker/entrypoint.sh` runs it at every start, and it exits early only when `tapestry-assistant.json` is there. `node scripts/run-from-checkout.js up` makes one in every run it starts. Both clauses are true. `up` starts a new run each time, so it doesn't repair an old run folder that lost its key.
2. update-concept, declare-shared, defer-sharing and wire-to-shared take `lock` first and now answer its keyless sentence. Its words, "whose header every concept write locks first", are true of each. Only create-concept has a case for it; a change to `lock` is caught there.
3. The property operations other than add-property reach `requireInstalled` and have no keyless case of their own. AP12 holds the sentence.
4. add-relationship and remove-relationship on a keyless instance answer the rule's "Install the firmware first." The folder is protected and the story's Follow-up names it.
5. `graph adopt` on a keyless instance answers `not-set-up`, "this instance's assistant key isn't known", with no install advice. It could end with the constant too; nothing misleads there today.
6. A comment that names "no assistant key" and seed-firmware passes KR1 (I05). A comment is no refusal, so that is as it should be.
7. The export of the constant written as `NO_ASSISTANT_KEY: NO_ASSISTANT_KEY + ""` passes (I07). It changes nothing a caller sees.

## Mutations

Ids: C changes the constant's words; K changes one keyless sentence outside the constant; S changes a kept sentence; B changes a conditional; X changes a code or a status; W changes a declared `when`; I adds or moves a sentence for the sweeps. "sweeps" is `install-refusals-name-seed-firmware`. Each suite ran alone. No case timed out, so nothing was rerun.

86 runs, 80 killed and 6 survived.

| Id | Mutation | Suites run | Result |
|---|---|---|---|
| B01 | lock: the keyless test inverted | create-concept | killed: CC12 |
| B02 | lock: "if (rows.length) return" inverted | create-concept | killed: 36 cases of create-concept |
| B03 | lock: the keyless branch never taken | create-concept | killed: CC12 |
| B04 | lock: the keyless branch always taken | create-concept | killed: CC12 |
| B05 | `_removal`: the keyless test inverted | delete-concept, delete-set | killed: 52 cases of delete-concept; 28 cases of delete-set |
| B06 | `_removal`: the keyless test never true, so the concept-header cause answers | delete-concept, delete-set | killed: DC50; DS25 |
| B07 | create-set: the keyless test inverted | create-set | killed: 25 cases of create-set |
| B08 | create-set: the keyless test never true | create-set | killed: CS31 |
| B09 | `_properties`: the keyless test never true | add-property | killed: AP12 |
| B10 | add-to-concept: the keyless test never true | add-to-concept | killed: AT44 |
| B11 | remove-from-concept: the keyless test never true | remove-from-concept | killed: RM42 |
| B12 | move-element: the keyless test never true | move-element | killed: ME44 |
| B13 | create-element: the keyless test never true | create-element | killed: CE31 |
| B14 | delete-node: the keyless test never true | delete-node | killed: DN30 |
| B15 | update-node: the keyless test never true | update-node | killed: UN38 |
| C01 | constant: "as an instance is set up" to "when an instance is set up" | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C02 | constant: the script named with hyphens | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C03 | constant: "when a container first starts" | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C04 | constant: "node " dropped before the checkout command | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C05 | constant: "for a run from a checkout" to "for a checkout" | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C06 | constant: "puts a backup's key in place" | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C07 | constant: the status sentence dropped | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C08 | constant: status sentence names seed-firmware | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C09 | constant: last full stop dropped | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C10 | constant: lower-case first letter | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C11 | constant: the install advice added to its end | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| C12 | constant: "says whether" to "tells whether", run on all eleven suites | sweeps, add-property, create-element, add-to-concept, remove-from-concept, move-element, delete-concept, delete-set, create-set, update-node, delete-node, create-concept | killed: KR2; AP12; CE31; AT44; RM42; ME44; DC50; DS25; CS31; UN38; DN30; CC12 |
| C13 | constant: the restore clause dropped | sweeps, remove-from-concept, create-set, update-node | killed: KR2; RM42; CS31; UN38 |
| I01 | a new file under the folder with one literal that names no assistant key and the install advice | sweeps | killed: KR1 |
| I02 | delete-node writes the sentence out a second time in place of the constant | delete-node, sweeps | killed: KR2 |
| I03 | update-node: the install advice joined on as a second literal | update-node, sweeps | killed: UN38 |
| I04 | a new file whose keyless refusal is built from two literals, as _removal.js was | sweeps | **survived** |
| I05 | a comment in link-set.js that names no assistant key and seed-firmware | sweeps | **survived** |
| I06 | `_fields`: its keyless address written "no assistant key" in the sentence beside the advice | sweeps | killed: KR1 |
| I07 | the constant kept under another name in _concepts.js alone (export alias) | sweeps, update-node | **survived** |
| K01 | `_properties` keyless: "these writes make" to "a write makes" | add-property | killed: AP12 |
| K02 | `_properties` keyless: "Nothing changed." dropped | add-property | killed: AP12 |
| K03 | `_properties` keyless: the old sentence back | add-property, sweeps | killed: AP12; KR1, KR2 |
| K04 | `_elements` keyless: "can be made" to "can be created" | create-element | killed: CE31 |
| K05 | `_elements` keyless: "Nothing changed." added | create-element | killed: CE31 |
| K06 | `_elements` keyless: the old sentence back | create-element, sweeps | killed: CE31; KR1, KR2 |
| K07 | `_memberships` keyless: the add half reworded | add-to-concept, remove-from-concept | killed: AT44 |
| K08 | `_memberships` keyless: the remove half reworded | remove-from-concept, move-element, add-to-concept | killed: RM42; ME44 |
| K09 | `_memberships` keyless: the two halves swapped | add-to-concept, remove-from-concept, move-element | killed: AT44; RM42; ME44 |
| K10 | `_memberships` keyless: "Nothing changed." dropped | add-to-concept, remove-from-concept, move-element | killed: AT44; RM42; ME44 |
| K11 | `_memberships` keyless: the old sentence back | add-to-concept, remove-from-concept, move-element, sweeps | killed: AT44; RM42; ME44; KR1, KR2 |
| K12 | `_removal` keyless: "or the firmware's own" | delete-concept, delete-set | killed: DC50; DS25 |
| K13 | `_removal` keyless: "Nothing changed." dropped | delete-concept, delete-set | killed: DC50; DS25 |
| K14 | `_removal` keyless: as it was before the story, through notInstalled() | delete-concept, delete-set, sweeps | killed: DC50; DS25 |
| K15 | create-set keyless: "can be made" to "can be created" | create-set | killed: CS31 |
| K16 | create-set keyless: as it was before the story, through notInstalled() | create-set, sweeps | killed: CS31 |
| K17 | create-set keyless: "Nothing changed." added | create-set | killed: CS31 |
| K18 | update-node keyless: "its own nodes" to "its nodes" | update-node | killed: UN38 |
| K19 | update-node keyless: the old sentence back | update-node, sweeps | killed: UN38; KR1, KR2 |
| K20 | update-node keyless: "Nothing changed." dropped | update-node | killed: UN38 |
| K21 | delete-node keyless: "another author's" to "an author's" | delete-node | killed: DN30 |
| K22 | delete-node keyless: the old sentence back | delete-node, sweeps | killed: DN30; KR1, KR2 |
| K23 | delete-node keyless: the constant left out | delete-node, sweeps | killed: DN30; KR2 |
| K24 | lock keyless: "has no address here" reworded | create-concept | killed: CC12 |
| K25 | lock keyless: the old sentence back | create-concept, sweeps | killed: CC12; KR1, KR2 |
| K26 | lock keyless: the address dropped | create-concept | killed: CC12 |
| K27 | lock keyless: "Nothing changed." added | create-concept | killed: CC12 |
| S01 | `_properties`, no property concept: the advice names no operation | add-property | killed: AP12 |
| S02 | `_properties`, no property concept: the diagnosis reworded | add-property | killed: AP12 |
| S03 | `_concepts`, a concept with a superset: "nodes join" to "nodes will join" | create-concept | killed: CC12 |
| S04 | `_concepts`, a concept with a superset: the advice dropped | create-concept | killed: CC12 |
| S05 | lock with a key: "whose header" to "which" | create-concept | killed: CC12 |
| S06 | lock with a key: given the keyless ending | create-concept | killed: CC12 |
| S07 | `_removal`, no concept-header concept: the advice reworded | delete-concept | killed: DC50 |
| S08 | `_removal`, no concept-header concept: "This graph" to "The graph" | delete-concept | killed: DC50 |
| S09 | create-set, no set concept: "can be made" to "can be created" | create-set | killed: CS31 |
| S10 | create-set, no set concept: the advice dropped | create-set | killed: CS31 |
| S11 | `_fields`, no first set: "Install the firmware first" to "Install it first" | mark-field | killed: MF7 |
| W01 | `_elements`: the declared when reworded | create-element, sweeps | **survived** |
| W02 | update-node: the declared when reworded | update-node, sweeps | **survived** |
| W03 | `_removal`: the declared when reworded | delete-concept, sweeps | **survived** |
| X01 | lock keyless: code no-assistant | create-concept | killed: CC12 |
| X02 | `_concepts` `NOT_INSTALLED`: status 400 | create-concept | killed: CC12 |
| X03 | `_properties` `NOT_INSTALLED`: status 400 | add-property | killed: AP12 |
| X04 | `_elements` `NOT_INSTALLED`: status 503 | create-element | killed: 38 cases of create-element |
| X05 | `_memberships` `NOT_INSTALLED_ADD`: code no-assistant | add-to-concept | killed: AT19, AT44 |
| X06 | `_memberships` `NOT_INSTALLED_REMOVE`: status 400 | remove-from-concept, move-element | killed: RM16, RM42; ME19, ME44 |
| X07 | `_removal` `NOT_INSTALLED`: status 400 | delete-concept, delete-set | killed: DC20, DC50; DS25, DS27 |
| X08 | create-set keyless: code no-assistant | create-set | killed: CS31 |
| X09 | update-node NOT_INSTALLED: status 400 | update-node | killed: UN11, UN38 |
| X10 | delete-node NOT_INSTALLED: code renamed | delete-node | killed: DN13, DN30 |

Where "sweeps" is among the suites run and the result names only an operation's case, the sweeps passed: K14, K16 and I03.

Survived (6):
- Finding 3 (1): I04.
- Finding 6 (3): W01, W02, W03.
- Left 6 (1): I05.
- Left 7 (1): I07.

## Verdict

**FAIL**

The build does what the six criteria ask, and its tests are strong: every change to the constant, to a keyless sentence, to a kept sentence, to a conditional, a code or a status was caught, most by exactly the case the plan lists for it. What fails is the sentence the criteria prescribe. One of its three ways to a key, `lifecycle restore`, fails on every instance that receives the sentence, so the refusal still sends a keyless caller to a command that turns them away. That needs AC1's text changed, then the constant and the helper's copy, which is one line in each. Finding 2 is best taken in the same pass, since the constant is being touched and two operations still give the old advice. Findings 3 to 7 are tests and tidying.

## On PASS

- [x] Story `**Status:**` flipped to `Done` and its criteria ticked, with the fixes.

## Fixes

1. **Finding 1, `lifecycle restore`.** The sentence leaves restore out: `The assistant key is made when an instance is set up: setup/create_nostr_identity.sh makes one when a container starts with none in secure storage, and node scripts/run-from-checkout.js up makes one for each run from a checkout. lifecycle status says when an instance has none.` AC1, the constant, its comment and the tests' copy say it. The story's Background says why restore isn't a way to a first key. Commit `3f743b8ec`.
2. **Finding 2, mark-field and map-fields.** `_fields.js`'s `say.notInstalled()` gives, with no key, `This instance has no assistant key, so the set of neo4j properties that are also fields, which every mark starts from, has no address here.` and the constant; with a key its sentence is as it was. MF7 and MP6 each gained a keyless run that holds the whole sentence. The story's table names `_fields.js` as the eighth file, and its Decisions say the fields rule passes the words on with no change in the rules folder. KR2's list of files that must use the constant names `_fields.js` too (the rerun's F06). Commits `3f743b8ec`, `ba27899c1`.
3. **Finding 3, KR1.** KR1 also pins how many literals in each file hold the install advice: `_concepts.js` 2, and `_fields.js`, `_properties.js`, `_removal.js` and `create-set.js` 1 each, every other file 0. Its header and the plan say what it can't see. Commit `3f743b8ec`.
4. **Findings 4 and 5, the wording.** "when an instance is set up", "with none in secure storage" and "says when an instance has none" are in the sentence of fix 1.
5. **Finding 6.** No test holds a `when` text; the plan says so.
6. **Finding 7.** The seven `assert(S.installAdviceIn(` lines are indented. The story is Done and its criteria are ticked. Commit `3f743b8ec`.

**Mutations, rerun.** On a `git archive` of `3f743b8ec`: the 86 mutants, the thirteen on the constant rewritten for its new words, and fifteen more (F01 to F10 on `_fields.js`'s keyless branch, I08 to I12 on KR1's counts), 101 runs. 94 killed, 7 survived. I04 is now killed by KR1's counts. The survivors: I10 (a new file that sends to an install in other words, the limit of a text sweep), I11 (a refusal that reuses `notInstalled(missing)` on a path no case runs, which KR1's comment names), W01 to W03 (the `when` texts, finding 6), I05 (a comment) and I07 (an equivalent mutant). F06, killed then by MF7 and MP6 alone, is also held by KR2 since `ba27899c1`.

**Gates.** Each touched suite alone at `3f743b8ec`: add-property 15, create-element 41, add-to-concept 60, remove-from-concept 36, move-element 44, delete-concept 57, delete-set 31, create-set 35, update-node 46, delete-node 40, create-concept 46, mark-field 17, map-fields 12, memberships-shared 26, install-refusals-name-seed-firmware 4, all passed; the last again at `ba27899c1`. `node test/operations.test.js`, the whole of it, once at `3f743b8ec`: 2477 passed, 0 failed, 20 skipped. `~/.tapestry` doesn't exist after any run.
