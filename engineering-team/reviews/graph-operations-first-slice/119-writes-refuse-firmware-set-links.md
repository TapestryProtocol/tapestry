# Review: Story 119, graph delete-node and graph update-node refuse a set-link node firmware installed

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...d2b0e4fcc` (the story's two commits: `5469ad42a`, the tests, then `d2b0e4fcc`, the code).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/writes-refuse-set-links.test.js`: 7 passed, 0 failed. `delete-node.test.js`: 40 passed. `update-node.test.js`: 46 passed. `update-node-beside.test.js`: 27 passed. `update-node-shared.test.js`: 13 passed. `firmware-set-links.test.js`: 17 passed. `delete-node-agent-through-cli.test.js` 1, `update-node-agent-through-cli.test.js` 1.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports one, L1: this review is PASS WITH FIXES and the story's status is still Draft. The status is left for whoever closes the story.
- [x] The new suite fails without the build. On a copy of the tree with the three source files and the catalog as the tests commit `5469ad42a` has them, 6 of the 7 fail (WR1 to WR4, WR6, WR7) and the guard WR5 passes.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0119, ADR 0095 and story 95, and the code the change calls: `K.isFirmwareSetLink` and `firmwareNodeAddresses`, `N.factsOf`, `N.whoseNode` and `N.U0`, `M.keptIn` and `M.readNode` with its U1, `X.firmwareElementOf`, and WG1's `relationshipLetter` column and `graph describe-node`'s `letterTags`, which make the same mark.
- [x] 39 mutation runs on four copies of the tree in a scratch folder, each file put back after its run and compared with the worktree's at the end. Section Mutations lists them. The worktree was never changed.
- [x] Two probes outside the suites, in the suite's own harness, on the build and on the before copy. The findings that use them name them.
- [ ] Nothing was run against Neo4j, as the story's Out of scope says.

## Spec and ADR adherence

- [x] **ADR 0119 Context 3, the behaviour before.** Made again on the before copy. `graph delete-node` of two set-link nodes answers 200 `deleted` twice and the next seed-firmware run counts `added` 2 and `unchanged` 458. `graph update-node` with a name, a description, fields, and a name with a description answers 409 `unreadable-json`, "it has no json tag". `graph add-to-concept` answers `added`, `kept: 'json-tag'`; then update-node with a description and `tolerate` answers `updated`, and with a name and no `tolerate` 400 `invalid-fields`, naming `nodeFrom`, `relationshipType` and `nodeTo`. The last step, `kept` 1 at the next seed run, was made on the build, where the json tag stays: `kept` 1, the node's `json` part.
- [x] **AC1.** Each of the 22 deletes is refused 409 `firmware-node`, input `node`, in the firmware element's sentence with the node's label and its set's file. D1, D3 and D8 killed.
- [x] **AC2.** A rename gets a firmware element's rename words. A description, fields, the name it has, and a description with `tolerate` get the same opening and close and Decision 3's middle. A name with a description gets the rename words. What the middle words say is finding 2.
- [x] **AC3.** The probe's second seed run on the build counts `unchanged` 460 and nothing else.
- [x] **AC4.** After add-to-concept wrote the json tag, both update calls and the delete are refused `firmware-node`, and the json tag holds no description.
- [x] **AC5.** The six look-alikes are never refused `firmware-node`. Four more the reviewer made (the owner's key with the whole record, `cameFrom` with no `installed`, `installed` with no `cameFrom`, a record over 10,000 characters) are deleted by delete-node on the build as on the before copy. Two of them belong in the suite (finding 4).
- [x] **AC6.** The six older suites pass untouched, and none is in the diff.
- [ ] **AC7.** `K.firmwareSetLinkOf` reads nothing or U1 once, as WR6 holds (K1 to K6, K8, K9 killed). The second half, that each write makes the reads it made, is true by the probe and held by no test (finding 1).
- [x] **AC8.** Both `when` texts, both descriptions and both catalog rows say it, and the six sentences add no task id. The lines keep the ids they had. D5, D6, D7, U12, U13, G1, G2 killed.
- [x] **AC9.** `git diff --name-only origin/staging...HEAD` names eight files, none under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `lifecycle/_seed.js`. `_concepts.js` only gains lines, so `isFirmwareNode` and `isFirmwareSetLink` are as they were. `_elements.js` and `_memberships.js` aren't in the diff. No test diffs the branch against staging.
- [x] **Decision 1, one mark.** `firmwareSetLinkOf` asks `isFirmwareSetLink` with the node's own author and record, then the `Set` label, then each of `LETTER_TAGS` among the node's `HAS_TAG` tags. WG1's column and `graph describe-node` test the same three things, so a node the two reads call firmware's set link is one these writes refuse.
- [x] **Decision 2, the order in delete-node.** `not-own-node`, then `made-elsewhere`, then `firmware-node`, then `not-an-element`, for an element and a set-link node alike. The element's file is asked first and costs no read.
- [ ] **Decision 3, the order in update-node.** The check sits right after `made-elsewhere`, and a call that names a concept the node isn't in, or word's, is refused `firmware-node` (probe). No test holds the place (finding 3).
- [x] **Hard rules.** No person's name, no private path and no new task id is in the added lines or in the two commit messages.

## Findings

### Blocking

None. On a fresh install no call was found that deletes or changes a set-link node, and none that refuses a look-alike.

### Non-blocking

1. **Medium. AC7's second half has no test: the writes can read more on every call and all suites pass.** `update-node.js:226`, `:244`; `delete-node.js:181`; story AC7, last sentence; ADR 0119 Consequences, "One more read". WR6 counts the reads of `K.firmwareSetLinkOf` alone. U9 has update-node read the node twice (`N.whoseNode`, then U0) and U17 has it read the tags of every node it is called on; both survive the new suite and the three update-node suites. Probe: the build is right today. From the run's log, update-node of a look-alike with no record runs 8 statements and delete-node of it 38, on the build and on the before copy, and a refused call on a set-link node runs 6, one of them `_memberships.js`'s U1. Fix, tests first and no code: a test over ALIKE's run that takes each call's transaction from the state's `log`. The refused update of `alike` holds `N.U0` once and no statement that returns `n.tapestryOwnSections AS own`; the delete of `alike` holds none of that statement; a refused update and a refused delete of a set-link node in REFUSE each hold it once.

2. **Medium. The words for a call that isn't a rename say two things that aren't so.** `update-node.js:114`, `:118`; ADR 0119 Decision 3; story AC2. Probe, the refusal of a description: "… so its name and its JSON, every section in it, are the file's. update-node changes only this instance's own section kept beside a node, in its tapestryOwnSections property. Nothing changed. …". First, the sentence on a section kept beside the node reads as a way on, and Option B was chosen because nothing keeps a section beside a set-link node: every call is refused, one that follows that hint too. Second, in AC4's state the JSON isn't the file's. The file holds no JSON for the node. The json tag is `{"relationship":{"name":…,"slug":…}}`, which `graph add-to-concept` wrote for the owner, and the next seed run reports that `json` part as differing from the source. WR2 looks only for the phrase, so U16, which drops the sentence on sections kept beside, survives. Fix, tests first: WR2 holds that the four refusals don't say "kept beside", and WR4 that the description's refusal doesn't call the JSON the file's. Then ADR Decision 3, AC2 and `theirs` take a middle that is true in both states, with the opening and close as they are. For example: "so the whole node is firmware's, its name, its tags and any JSON on it, and this instance keeps no section beside it."

3. **Low. The place of update-node's check isn't held, and the test plan says it is.** `update-node.js:244-245`; test plan, mutation target 5 ("after step 6 or after the JSON read: WR2"). U5, the check after the JSON read, is killed by WR2. U18, the check after step 6, survives every suite: no test call names a concept, and a set-link node of one concept passes step 6. Under U18 a call with `concept` naming another concept is refused `not-its-concept`, which tells the caller to use `graph add-to-concept`, the write Option A was turned down for. Fix, tests first: REFUSE gains an update with a description and `concept` naming a firmware concept the node isn't in (node-type's header serves), refused `firmware-node` in the same words as the description alone. Correct target 5.

4. **Low. Two look-alikes are missing, and one of them leaves a line of the new function untested.** `_concepts.js:204`; `writes-refuse-set-links.test.js:152-159`. K7 gives `isFirmwareSetLink` a made-up `installed` in place of the node's, and every suite passes: no look-alike has `cameFrom` without `installed`. And `theirs` is another author's, which delete-node refuses `not-own-node` before the mark is asked; the one author besides the assistant whose node reaches the mark in a write is the owner. Probe: on the build both are deleted, as before. Fix: ALIKE gains `noInstalled` (the assistant's, the three tags, `cameFrom` alone) and `ownerRec` (the whole record and tags under the owner's key). WR5 holds that delete-node deletes both, and WR6 that each answers null with no read.

5. **Low. Three comments in `update-node.js` still describe the code before this story.** The header, lines 16 to 23, says one of the instance's own nodes "is changed in its json tag, as it always was" and lists the kinds refused, with no set-link node among them. `theirs`' comment opens "for a node kept beside", and the comment at line 130 says the firmware branch is for a node kept beside that is the instance's own; a set-link node reaches both and isn't kept beside. Fix: one sentence in each.

6. **Low. Two lines of the test plan's mutation targets are wrong.** Target 1 says the `Set` test dropped shows as "`oldSet` reads once"; it also answers the set's file, which is what fails first. It says the letter-tag test dropped leaves `recordOnly` "deleted or refused other than `firmware-node`" in WR5; it is refused `firmware-node`, and that is why WR5 fails (K2, K3). Target 5 is finding 3. Fix: correct the two lines.

7. **Low. The statuses, and ADR 0095's open question 3.** The story is Draft with its criteria unticked and ADR 0119 is Proposed. ADR 0095's open question 3 asks what this story answers, including "Whether they take one today was not tried", and nothing there points to ADR 0119. Fix: a line under that question naming ADR 0119, when the story is closed.

### Left

1. **"One of firmware's own elements, which its file … defines".** For a set-link node the file named is its set's, which defines the set and the link. AC1 and Decision 2 choose the element's sentence with the file swapped, both declarations say the refusal names the set's file, and the node is an element of `relationship`. The words send the reader to the right file.
2. **A second node with a set-link node's whole record.** Probe: a copy of one at another address, the assistant's, with the record and the three tags, is refused by both writes; before the build delete-node deleted it. That is ADR 0095's mark, which goes by the record, and no operation writes that record but seed-firmware. If a restore or a hand edit ever leaves such a twin, these two writes won't remove it.
3. **The json tag add-to-concept writes stays.** After AC4's calls the node keeps the tag and each seed run reports it `kept`. Neither write can take it off now. ADR 0119 says so in Consequences and leaves the membership writes to open question 1.
4. **Mutants that change no answer.** K10 (the guard on the node: both callers pass an object). U7 (the guard on `beside`: a node kept beside is another author's, a firmware element, a firmware header, a person node or a placeholder, and none carries a set file's record under the assistant's key in any graph an install makes). U14 (the check after `not-an-element` and the header locks: a set-link node is an element of `relationship`). D4 (delete-node asks only for a node of more than one concept: every set-link node is in two, word's counted, so the mutant changes nothing for them).
5. **K11** counts a tag whose value is `nodeFrom`, `nodeTo` or `relationshipType`. No look-alike has one and no build would write that test by accident.
6. **A firmware folder with problems.** `firmwareNodeAddresses` doesn't keep a problem answer, so in that state each call of either write on a node that carries an install record builds the target once more. One call, one build, and both writes already take firmware's elements in that state (ADR 0119 Consequences).

## Mutations

Ids: K in `_concepts.js`'s `firmwareSetLinkOf`, D in `delete-node.js`, U in `update-node.js`, G in the catalog's two rows. Each is one small change. Each ran against `node test/operations/graph/writes-refuse-set-links.test.js`; one that passed it ran against `firmware-set-links`, `delete-node`, `update-node` and `update-node-beside` (K), `delete-node` (D), or `update-node`, `update-node-beside` and `update-node-shared` (U).

39 runs, 29 killed and 10 survived.

| Id | The change | Result | First tests that failed |
|---|---|---|---|
| K1 | the `Set` test dropped | killed | WR6 |
| K2 | the letter-tag test dropped | killed | WR5, WR6 |
| K3 | any one letter tag is enough | killed | WR5, WR6 |
| K4 | the tags read before the record test | killed | WR6 |
| K5 | the assistant given as author | killed | WR6 |
| K6 | answers `cameFrom`'s kind, not its address | killed | WR1, WR2, WR6 |
| K7 | the node's `installed` not passed | survived | finding 4 |
| K8 | labels read from the wrong property | killed | WR6 |
| K9 | `relationshipLetter` not passed | killed | WR1, WR2, WR3, WR4, WR6 |
| K10 | the guard on the node dropped | survived | equivalent (Left 4) |
| K11 | a tag whose value is a letter tag's name counts | survived | Left 5 |
| D1 | delete-node without the set-link file | killed | WR1, WR3, WR4 |
| D2 | delete-node without the element's file | killed | WR1, WR2, WR3 |
| D3 | delete-node passes the facts, not the node | killed | WR1, WR3, WR4 |
| D4 | asked only for a node of more than one concept | survived | no change for a set-link node (Left 4) |
| D5 | the `when` without its sentence | killed | WR7 |
| D6 | the description without its clause | killed | WR7 |
| D7 | a task id in the `when`'s sentence | killed | WR7 |
| D8 | the words don't name the set's file | killed | WR1 |
| U1 | update-node without the check | killed | WR2, WR4 |
| U2 | the check only on a rename | killed | WR2, WR4 |
| U3 | never the whole words | killed | WR2 |
| U4 | the whole words on a rename too | killed | WR2 |
| U5 | the check after the JSON read | killed | WR2 |
| U6 | `theirs` without the set's file | killed | WR2 |
| U7 | the guard on `beside` dropped | survived | equivalent (Left 4) |
| U8 | update-node passes the facts, not the node | killed | WR2, WR4 |
| U9 | the node read twice | survived | finding 1 |
| U10 | the name it has counts as a rename | killed | WR2 |
| U11 | the whole words don't name its name | killed | WR2 |
| U12 | the `when` without its sentence | killed | WR7 |
| U13 | the description without its sentence | killed | WR7 |
| U14 | the check after `not-an-element` and the header locks | survived | equivalent (Left 4) |
| U15 | `tolerate` lets the call past the check | killed | WR2, WR4 |
| U16 | the whole words without the sentence on sections kept beside | survived | finding 2 |
| U17 | the tags of every node read | survived | finding 1 |
| U18 | the check after step 6, before the JSON read | survived | finding 3 |
| G1 | the catalog's update-node row without its sentence | killed | WR7 |
| G2 | the catalog's delete-node row without its clause | killed | WR7 |

Of the 10 survivors, four change no answer (K10, U7, U14, D4), one is set aside (K11), and five want a test: U9 and U17 (finding 1), U16 (finding 2), U18 (finding 3), K7 (finding 4).

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review: `46500c2a0` (the tests, two of them failing on the build before it), `10bff0b2c` (the code), and a docs commit (ADR 0119, ADR 0095, the story, the test plan and this table). The new suite has 8 tests, all passing; the delete-node, update-node, update-node-beside, update-node-shared, firmware-set-links and the two agent-through-CLI suites pass.

| Finding | What it became |
|---|---|
| 1 | WR8 runs STATEMENTS over ALIKE and reads each call's transaction from the state's log: the update of `alike` reads U0 once and no U1, its delete no U1, and each refused call on a set-link node reads U1 once and rolls back. The mutant that reads the tags before the record test fails WR6 and WR8. |
| 2 | update-node's words for any call but a rename are now the rename's opening and close with "the whole node is firmware's: its name, its tags and any JSON on it." between them, and no "kept beside". WR2 holds the whole text for five calls and the absence of "kept beside"; WR4 holds that the description's refusal after add-to-concept doesn't call the JSON the file's. ADR 0119 Option B and Decision 3, and AC2, say so. |
| 3 | REFUSE adds a description with `concept` a firmware concept the node isn't in, refused `firmware-node` in the description's words (WR2). ADR 0119 Decision 3 says the check comes before the concept is resolved, and why; the test plan's target 5 is corrected. |
| 4 | ALIKE adds `noInstalled` (`cameFrom` alone) and `ownerRec` (the whole record under the owner's key). WR5 holds that delete-node deletes both, WR6 that each answers null with no read. AC5 names both. |
| 5 | update-node's header, `theirs`' doc comment and the comment in its firmware branch name the set-link node, which isn't kept beside. |
| 6 | The test plan's targets 1 and 5 are corrected, and target 7 names WR8. |
| 7 | ADR 0095's open question 3 says ADR 0119 answers it. ADR 0119 stays Proposed. The story's Status is Done. |

## Verdict

**PASS WITH FIXES**

Both writes now refuse each of the 22 nodes, before and after add-to-concept, and the next seed-firmware run finds nothing to do. The mark is the one story 95's two reads use. Every look-alike tried, the suite's six and the reviewer's four, stays the person's. An ordinary call runs the statements it ran before. The before behaviour in ADR 0119 came out as written.

Before the story is Done:

- Finding 1: the test that holds the reads of the two writes.
- Finding 2: the ADR rules on the middle words, and WR2 and WR4 hold the ruling.
- Finding 3: the call that names another concept, and test plan target 5.

Findings 4 to 7 are two look-alikes, comments and lines of text. They can follow.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once findings 1, 2 and 3 are closed as the Verdict lists them.
