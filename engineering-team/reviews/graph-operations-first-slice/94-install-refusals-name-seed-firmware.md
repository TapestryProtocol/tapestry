# Review: Story 94, the graph operations' "install it first" refusals name lifecycle seed-firmware

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff beeaf7dc8..af0cd746f` (four commits from the branch's merge-base with `staging`: two story commits, the failing tests `3dfa10f35`, the fix `af0cd746f`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [ ] `node test/operations.test.js`, the whole of it: not run by this review. A run of it was under way elsewhere on the same machine, and its result belongs to whoever started it.
- [x] The twelve suites the test plan names, each run alone on a copy of `HEAD`: `install-refusals-name-seed-firmware` 2 passed, `add-property` 15, `create-element` 41, `add-to-concept` 60, `create-concept` 46, `create-set` 35, `delete-concept` 57, `delete-node` 40, `mark-field` 17, `remove-from-concept` 36, `update-node` 46, `memberships-shared` 26. None failed or skipped.
- [x] Failing first: on a copy of `3dfa10f35`, IR1 and IR2 fail, and so do MF7 in `mark-field` and CC12 in `create-concept`, the two operation suites tried.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` doesn't exist after any run, so there is no `~/.tapestry/lmdb`. `git status` in the worktree was empty before this file.
- [x] The reviewer read the whole diff, the story, its test plan, each of the twelve sentences in its file with the code that reaches it, `src/firmware/install.js` lines 1190 to 1236, `src/firmware/target.js` (its header and lines 470 to 495), `lifecycle seed-firmware`'s `no-assistant` refusal, `lifecycle status`'s sentence, and the handler in `src/api/concept/pullClassThread.js` up to the refusal.
- [x] 74 mutation runs, one at a time, on two copies of `HEAD` in a scratch folder (`git archive`), each file put back after its run and both copies compared with `HEAD` at the end. Section Mutations lists them.
- [x] One check outside the suites: for each of the ten changed files under `src/`, the file at `beeaf7dc8` with the three substitutions of AC1 and AC4 applied is the file at `HEAD`, byte for byte. The substitutions land twelve times, once for each sentence.

## Spec and ADR adherence

- [x] **AC1, the advice names seed-firmware.** Ten sentences read `Install it first with lifecycle seed-firmware, then try again.` and the one in `_fields.js` reads `Install the firmware first with lifecycle seed-firmware, then try again.` The byte comparison above shows nothing else in any of the ten files changed, so each sentence's diagnosis, addresses and `Nothing changed.` are as they were. The suites hold the advice and not the rest of the sentence (finding 1).
- [x] **AC2, each sentence is held by running it.** Each of S1 to S14 is asserted on a run that reaches its own sentence. A mutation of one sentence alone, or of one branch of a shared builder alone, failed the case listed for it and no other: S1 and S2 apart in AP12 (R01, R02, W01, W02), S4 and S5 apart in CC12 (R04, R05, and CC12 checks each refusal's own clause), S6 and S7 apart (B01, B02), S8 and S9 apart (B03, B04), S11 and S12 apart (B05, B06). The keyless runs take `TA_PUBKEY` out of the child's environment, and the refusal comes back through the operation's route. No case reads the source.
- [x] **AC3, the sweep.** IR1 reads every `.js` file under `src/operations/catalog/graph/` at any depth and names file and line. A comment in a file outside the table, a comment in a table file, a new file in a subfolder and a caller with no S case were each caught (I01 to I04).
- [x] **AC4, the class-thread refusal.** IR2 runs the handler in a child process and compares the whole `error` with the sentence. Ten changes to its words, its status or `success` were killed (R12, C01 to C07, C09 to C11). A key added to the body survives (finding 4).
- [x] **AC5, nothing else changes.** The diff under `src/` is twelve lines in ten files, each a message. No `code`, `status` or `when` is in it. `git diff --stat` over `src/firmware/`, `src/operations/rules/`, `firmware/`, `docs/` and `src/operations/catalog/lifecycle/` is empty. In the test diff every existing assertion stands: the changes to existing lines are AP12's title and its line in the header comment, and the rest are additions.
- [x] **The story's facts.** The twelve line numbers of its table are right at `beeaf7dc8`. `install.js` 1197 to 1233 is the block that fetches the community Superset from the reference's relay hints, publishes it, imports it and labels it `Superset`. `target.js` 478 to 492 writes the header's `b` pointer and its `REFERENCES` claim and no superset, and its header says it asks no graph, relay or key. `lifecycle seed-firmware` refuses `no-assistant` 409 on an instance with no assistant key. `lifecycle status` says "lifecycle seed-firmware installs it". Seven sentences fire on a missing assistant key, as the Decisions say.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the four commit messages.

## Findings

### Blocking

None.

### Non-blocking

1. **Only the advice is held; the rest of each sentence can change with every suite green.** AC1 says the rest of each sentence is as it was, character for character. That is true of this diff, and nothing keeps it true. Twenty changes outside the advice survive: `Nothing changed.` dropped from S1, S2, S6 and S7, S8 and S9, S13 and S14 (T01 to T06) or added to S3 (T07); the diagnosis reworded or cut in S1, S2, S3, S6 and S7, S8, S10, S11 and S12, S13, S14 (T08 to T10, T14, T15, T17 to T21); S9 without its address (T16); and the two halves of `_memberships.js`'s `add` swapped, so add-to-concept says what remove-from-concept should and the other way round (T13). The test plan's criteria table gives S1 to S14 as holding AC1's words, which claims more than the cases check.

   Fix: in each S case, compare the whole message with the sentence, the address filled in from the seed, as IR2 does for the class-thread sentence. For S6 and S7 that pins which half each operation gets.

2. **The keyless half of the concept-header sentence is never run.** `_concepts.js` line 766 adds `, and the instance has no assistant key` when there is none. CC12 reaches the sentence with a key. Dropping the clause (T12), or giving that branch advice that names no operation (B07), passes `create-concept` and `delete-concept`.

   Fix: CC12 gains a run with `TA_PUBKEY` unset on the seed without the concept-header concept, asserting the clause and the advice.

3. **No test holds a declared `when` of not-installed.** AC5 leaves this to the diff, and the diff is clean. A reworded `when` in `_memberships.js` (K03, which MS21 doesn't notice), `_fields.js` (K04) or `create-set.js` (K05) survives.

   Fix: either say in the test plan that the `when` text is held by review alone, or have each of those suites compare the declared `when` with its text.

4. **IR2 doesn't hold the body's keys.** AC4 says the body's shape is as it was. A `code` added beside `success` and `error` survives (C08).

   Fix: IR2 asserts the body's keys are `success` and `error` and no other.

5. **Small things.**
   - The story's `**Status:**` is `Designed` and its five criteria are unticked. Both change on this PASS.
   - The test plan's "Runs" asks for `node test/operations.test.js` once. Its result should be written into the story or the pull request, since this review didn't run it.

### Left

1. **What a caller is still misled by.** On an instance with no assistant key, seven sentences (the runs S1, S3, S6, S7, S8, S11, S13 and S14 of the plan) say the firmware isn't installed and send the caller to `lifecycle seed-firmware`, which refuses `no-assistant`. The caller is refused twice, as before this story, and the second refusal names the real cause. The story names this in its Decisions and Follow-up. It should be the next story, because the advice in those seven is now uniform and wrong in the same way.
2. `src/operations/rules/relationship-type-allowed.js` line 165 ends "Install the firmware first." and names no way to do it. It doesn't name the route, so it isn't in this story's table, and the folder is one AC5 protects.
3. IR1 is a search for one string. The route joined from two strings (I05), or described in words with no path (I06), passes it. A test can't close that; the S cases close it for the eleven sentences they run.
4. IR1 would also flag `/api/firmware/install-status` in a graph file, since the route's path is a prefix of it. No graph file names it today.
5. The class-thread sentence was checked against the code, and what it says is true under either setting of local trust. With local trust off nothing on the instance can make the community Superset, which the story's Follow-up says.
6. `delete-set`, `move-element`, `map-fields` and the property operations other than add-property reach the same builders and have no case of their own for the advice. A mutation of a builder is caught through the operation that does have one.

## Mutations

Ids: R puts one sentence back to the route; W changes a word of the advice; B changes one branch of a shared builder; T changes the sentence outside the advice; I adds the route under `src/operations/catalog/graph/`; C is in `src/api/concept/pullClassThread.js`; K changes a code, a status or a `when`. Each ran against the suite of the operation it touches, alone; R and I also ran against the new suite.

74 runs, 47 killed and 27 survived.

Killed (47): R01 to R12; W01 to W11; B01 to B06; T11; I01 to I04; C01 to C07, C09 to C11; K01, K02, K06.

What the killed ones were:
- R: each of the eleven graph sentences back to `(POST /api/firmware/install)`, caught by its S case and by IR1; the class-thread sentence back to its old text.
- W: "lifecycle" dropped; "Install first"; "then retry"; "seed firmware"; `_fields.js` worded as the others; "and try again"; the operation in backticks; a lower-case first letter; the full stop dropped; the words reordered.
- B: in `_memberships.js` the advice without the operation for the remove half alone, then the add half alone; in `_removal.js` and in `create-set.js`, each of the two causes given its own sentence without the operation.
- T11: "which a new concept's nodes join" reworded, which CC12 checks to tell S4 from S5.
- I: the route in a comment in `describe-node.js` and in `_concepts.js`; a new file in a subfolder that names it; `map-fields` answering with the old sentence.
- C: `TAPESTRY_LOCAL_TRUST=on`; "does not fetch"; "superset" in lower case; a hyphen for the dash before it; a full stop for the semicolon; seed-firmware offered as a second way; the last clause dropped; the status 409; `success: true`; the address dropped.
- K: `_properties.js`'s not-installed as 400; `update-node`'s code renamed; `delete-node`'s status as 503.

Survived (27):
- Finding 1 (20): T01 to T10, T13 to T21.
- Finding 2 (2): B07, T12.
- Finding 3 (3): K03, K04, K05.
- Finding 4 (1): C08.
- Left 3 (2): I05, I06.

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. The code change is twelve messages and nothing else, proved by substitution. Each of the eleven graph sentences is asserted on a run that reaches it, the sweep keeps the route out of the folder, and the class-thread sentence is held whole. The fixes are tests: finding 1 makes AC1's "character for character" something a suite holds, finding 2 runs the one branch no case reaches, and findings 3 and 4 tighten two checks.

## On PASS

- [x] Story `**Status:**` flipped to `Done` and its criteria ticked, with the fixes.

## Fixes

1. **Finding 1, only the advice pinned.** Each of the runs S1 to S14 also compares the whole message to the sentence it expects, built from the seed's keys and addresses, character for character. The checks on the advice stay. Commit `bde2cbe47`.
2. **Finding 2, the keyless branch of the concept-header sentence.** CC12 has a run with `TA_PUBKEY` unset on the seed without the concept-header concept, holding the clause ", and the instance has no assistant key" and the whole sentence. The plan lists it as S15. Commit `bde2cbe47`.
3. **Finding 3, the declared `when` texts.** Not pinned. The plan's AC5 row says that review reads the diff for them and no test holds them.
4. **Finding 4, IR2's body.** IR2 checks that the body's keys are `success` and `error` and no other. Commit `bde2cbe47`.
5. **Finding 5, the story and the plan.** The story's status is Done and its criteria are ticked. Its Follow-up names the rule's sentence in `relationship-type-allowed.js` (Left 2). The plan's criteria table says S1 to S15 hold AC1 by whole sentences.

**Mutations, rerun.** The review's 74 mutations, unchanged, on a fresh `git archive` of `bde2cbe47` in a scratch folder: 69 killed, 5 survived. The survivors are I05 and I06, the limits of a text sweep (Left 3), and K03 to K05, the `when` texts that review alone holds (finding 3).

**Gates.** Each touched suite alone at `bde2cbe47`: add-property 15, add-to-concept 60, create-concept 46, create-element 41, create-set 35, delete-concept 57, delete-node 40, mark-field 17, remove-from-concept 36, update-node 46, install-refusals-name-seed-firmware 2, all passed. `node test/operations.test.js`, the whole of it, once at `af0cd746f`: 2402 passed, 0 failed, 20 skipped. `~/.tapestry` doesn't exist after any run.
