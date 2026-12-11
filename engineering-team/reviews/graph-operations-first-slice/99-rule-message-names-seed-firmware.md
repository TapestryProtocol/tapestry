# Review: Story 99, the relationship-type-allowed rule's message names lifecycle seed-firmware

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff 81599aa3d..430484157` (three commits from the branch's merge-base with `staging`: the story commit `4ce27543d`, the failing test `97fdcf436`, the fix `430484157`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [ ] `node test/operations.test.js`, the whole of it: not run by this review. The test plan asks for one run, and its result belongs in the story or the pull request.
- [x] `node test/operations/rules/relationship-type-allowed.test.js` at `HEAD`: 11 passed, 0 failed, 0 skipped.
- [x] Failing first: `src/` at `97fdcf436` is `src/` on `staging`, and the rule's file with its message put back to the `staging` words (mutation M01) fails R6 and no other case. R11 passes there, as the plan says.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` doesn't exist after any run, so there is no `~/.tapestry/lmdb`. `git status` in the worktree was empty before this file.
- [x] The reviewer read the whole diff, the story, its test plan, the rule's file, its suite, `lifecycle seed-firmware` and `lifecycle status`, `graph add-relationship` and `remove-relationship`, the guard step in `src/operations/write.js`, `rules check` with `_rules.js`, and `graph adopt` with `_adopt.js`.
- [x] 66 mutation runs, one at a time, on the rule's file in the worktree, the file put back after each run and its sha256 compared with the original. `git diff --stat` and `git status` were empty at the end. Section Mutations lists them.
- [x] Three checks outside the suite:
  - `buildTarget` over the active firmware, with the suite's assistant key, has no problems and holds the header `39998:<TA>:relationship-type` with the labels `ListHeader` and `ConceptHeader`, a superset labelled `Superset`, and `IS_THE_CONCEPT_FOR` from the header to it. Those are what the rule's two reads look for.
  - The rule run in a child process with `TA_PUBKEY` unset, on the suite's seeded graph with the concept and on the one without it, answers the same sentence both times: `CITES isn't declared: this instance's relationship type concept isn't in the graph, so it declares no types. Install the firmware first with lifecycle seed-firmware.`
  - `git diff --stat origin/staging` over `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` is empty. Over `src/operations/rules/` it is one file, one line.

## Spec and ADR adherence

- [x] **AC1, the message names seed-firmware.** Line 165 of the rule's file ends `Install the firmware first with lifecycle seed-firmware.` The diff under `src/` is that one line, and the only characters it adds are ` with lifecycle seed-firmware`.
- [x] **AC2, a test holds the whole sentence.** R6 runs the rule in a child process on the seed with no relationship type concept, compares the message with the sentence built from `HANDLE`, and checks it doesn't contain `/api/firmware/install`. Twenty-seven changes to the keyed sentence were killed by R6 (M01 to M23, M26, M27, M29, M30). The keyless form of the same sentence is not run (finding 2).
- [x] **AC3, nothing else changes.** The diff shows it. R11 holds the other `undeclared-type` message and `HAS_ELEMENT`'s `reserved-type` message whole (O01 to O06, V01 to V05 killed), and R1 holds the codes and statuses (K03, K04, K05, K08 killed). The `when` texts and the logic are held by the diff alone, as the plan says (Left 2).
- [x] **Is the sentence true, with an assistant key?** Yes. `lifecycle seed-firmware` has the same access as the three operations that can answer the sentence (owner and admins), and it installs under either setting of local trust. The firmware it carries has the relationship type concept, and the target it builds holds the header and superset the rule reads, so after it runs the rule finds the concept. The caller's type is still undeclared then, since firmware declares only its own fourteen types and all of them are reserved. The next refusal is the other message, which says to declare the type. "first" in the advice fits that: there is a second step. When seed-firmware can't run (firmware files unreadable, another lifecycle run holding the lock, the graph down, the address held), its own refusal names the cause.
- [x] **The Decision on the keyless form.** Sound, with one gap. With no assistant key the sentence says the concept isn't in the graph whatever the graph holds (the second check above), and seed-firmware refuses `no-assistant`. The caller is refused twice, and the second refusal names the real cause. Before this story the advice named no operation, so the caller had nothing to run. The owner's word covers one change, and a different ending for the keyless form would be a second one, so leaving it to the follow-up is right. The gap is that no test runs the keyless form (finding 2).
- [x] **The Decision to stop after the operation's name.** The conclusion holds. Its stated reason is wrong (finding 1).
- [x] **Hard rules.** No person's name is in the added lines or the three commit messages. One board id is in the story (finding 3).

## Findings

### Blocking

None.

### Non-blocking

1. **`rules check` doesn't report this rule, and the story says twice that it does.** The Background says "`rules check` reports it, so a caller of any of the three can meet this sentence", and the first Decision gives `rules check`'s report as the reason to leave out "then try again". The rule declares no `scan`. `rules check` runs only rules with one: its description lists relationship-type-allowed under `no-scan`, and naming the rule in `rules` is refused `not-checkable` (`_rules.js` line 93). `rules check-brain` doesn't run it either. The suite's own header speaks of `rules check` calling the rule in the future tense.

   The third caller today is `graph adopt`. Its set-up check (`_adopt.js` line 99) runs the rule on `SOURCED_FROM` and puts the message into its `not-set-up` refusal, after "the relationship type SOURCED_FROM (sourced from) can't be used:", in a list of the pieces the instance lacks. "then try again" in the middle of that list would read badly, so the Decision's wording is still the right one.

   Severity: low. The code is right, and the story is the record of why.

   Fix: in the story's Background, replace the `rules check` clause with `graph adopt`'s set-up check, and say that `rules check` doesn't run the rule today because it declares no scan. In the first Decision, give `graph adopt`'s refusal as the place the sentence is read with no retry, and a later scan as a second place.

2. **The keyless form of the changed sentence is never run.** AC1 changes the ending of both forms, since they share it. R6 runs only the keyed one. Four changes to the keyless form pass the suite: it gains "(no assistant key)" (M24), it alone keeps the old ending (M25), it alone names `/api/firmware/install` (M28), and with no assistant key the rule answers the other message, "Declare it first, as an element of the relationship type concept (null)" (L03). M28 is the case AC2's second check exists to stop. The plan says no case pins the keyless form because its wording waits for a follow-up. A pin would make the follow-up's change show in a test.

   Severity: medium. This is the one branch of the changed line that no case reaches.

   Fix: a case R12 that runs the rule with `TA_PUBKEY` taken out of the child's environment, on the seed with no concept, and compares the message with `CITES isn't declared: this instance's relationship type concept isn't in the graph, so it declares no types. Install the firmware first with lifecycle seed-firmware.`, character for character, with the `/api/firmware/install` check beside it. `runRule` needs a way to drop the key from `S.childEnv(dir)`. The plan's line "No case pins the keyless form" changes to name R12.

3. **Small things.**
   - The story's Background, line 9, calls the session by a task board's id. The repo is public. Fix: "a graph-operations session", or drop the clause.
   - The story's `**Status:**` is `Draft` and its three criteria are unticked. Both change on this PASS.
   - R11's title says the two messages "are as they were", and the suite's header comment says they "are held whole". The header's words say what the case does. Fix: use them in the title.
   - R6's check for `/api/firmware/install` can't fail once the comparison before it passes. AC2 asks for it, so it stays.

### Left

1. **No test runs the sentence through a caller.** `write.js` hands a guard's first violation to the refusal unchanged, and `_adopt.js` puts it into `not-set-up`. Both were read here. No suite of `add-relationship`, `remove-relationship` or `adopt` holds the words `declares no types`.
2. **What the diff alone holds.** A reworded `when` for either refusal (K06, K07) and a reworded `summary` (K09) pass the suite. The plan says review holds the `when` texts. R1 asks only that the summary isn't empty.
3. **Only one reserved type's message is held whole.** R11 holds `HAS_ELEMENT`'s. For the others R2 holds a pattern, so "the second brain goals" for `SERVES` (V06) and a second operation named for `IS_A_PROPERTY_OF` (V08) pass. The shared frame of the message is held through `HAS_ELEMENT`.
4. **Two gaps in the suite's hold on the rule's reads, older than this story.** The first read without its `ConceptHeader` filter (L05), and the class thread walked from one set below the superset instead of from the superset (L11), both pass. The story changes no logic.
5. **`graph adopt`'s refusal has two full stops in a row when the rule complains.** It joins the missing pieces and adds a full stop, and the rule's message, always the last piece, ends in one. Read from `adopt.js` line 156, not run. The old message ended in a full stop as well.
6. **With no assistant key, `graph adopt` names the real cause beside the rule's sentence** ("this instance's assistant key isn't known"). `add-relationship` and `remove-relationship` give the rule's sentence alone. That is the follow-up's ground.
7. **A node at the concept's address without the `ConceptHeader` label.** The rule would say the concept isn't in the graph. Whether seed-firmware puts the label on such a node was not checked.

## Mutations

All in `src/operations/rules/relationship-type-allowed.js`, each run against `node test/operations/rules/relationship-type-allowed.test.js`. Ids: M changes the sentence the story changes; O the other `undeclared-type` message; V the `reserved-type` message or the words that fill it; K a code, a status, a `when` or the declaration; L the rule's logic.

66 runs, 55 killed and 11 survived.

| Id | Mutation | Result |
|---|---|---|
| M01 | the sentence back to `Install the firmware first.` | killed, R6 |
| M02 | `POST /api/firmware/install` in place of the operation | killed, R6 |
| M03 | ", then try again" added | killed, R6 |
| M04 | "lifecycle" dropped | killed, R6 |
| M05 | "seed firmware", no hyphen | killed, R6 |
| M06 | the operation in backticks | killed, R6 |
| M07 | the last full stop dropped | killed, R6 |
| M08 | "Install it first" | killed, R6 |
| M09 | a lower-case first letter | killed, R6 |
| M10 | "first" dropped | killed, R6 |
| M11 | "no type" for "no types" | killed, R6 |
| M12 | a semicolon for the colon after "isn't declared" | killed, R6 |
| M13 | "the instance's" for "this instance's" | killed, R6 |
| M14 | "is not in the graph" | killed, R6 |
| M15 | the address dropped from the keyed form | killed, R6 |
| M16 | the address's conditional turned round | killed, R6 |
| M17 | square brackets round the address | killed, R6 |
| M18 | the space before the address dropped | killed, R6 |
| M19 | the type dropped from the start | killed, R6 |
| M20 | a space after the last full stop | killed, R6 |
| M21 | the route added after the operation | killed, R6 |
| M22 | two spaces before "with" | killed, R6 |
| M23 | "Lifecycle" with a capital | killed, R6 |
| M24 | the keyless form gains "(no assistant key)" | survived |
| M25 | the keyless form alone ends with the old words | survived |
| M26 | the two `undeclared-type` messages swapped | killed, R6 and R11 |
| M27 | "relationship-type concept" with a hyphen | killed, R6 |
| M28 | the keyless form alone names `POST /api/firmware/install` | survived |
| M29 | "Install firmware first" | killed, R6 |
| M30 | "using" for "with" | killed, R6 |
| O01 | "Declare it", no "first" | killed, R11 |
| O02 | ", then add relationships of it" dropped | killed, R11 |
| O03 | the address without its brackets | killed, R11 |
| O04 | "the graph" for "this graph" | killed, R11 |
| O05 | "an item of" for "an element of" | killed, R11 |
| O06 | the seed-firmware advice added to it | killed, R11 |
| V01 | a semicolon for the colon after "is reserved" | killed, R11 |
| V02 | ", with the checks it needs" dropped | killed, R11 |
| V03 | "the owner declares" | killed, R11 |
| V04 | remove-relationship dropped from the second sentence | killed, R11 |
| V05 | `HAS_ELEMENT`'s makers joined by "or" | killed, R11 |
| V06 | `SERVES`'s maker reworded | survived |
| V07 | the nostr category's maker reworded | killed, R2 |
| V08 | `IS_A_PROPERTY_OF`'s maker gains an operation | survived |
| K01 | the undeclared violation's code renamed | killed, R4, R6, R7 |
| K02 | the reserved violation's code renamed | killed, R2, R7, R8, R9 |
| K03 | `undeclared-type` declared as 400 | killed, R1 |
| K04 | `reserved-type` declared as 400 | killed, R1 |
| K05 | the declared `undeclared-type` code renamed | killed, R1 |
| K06 | `undeclared-type`'s `when` reworded | survived |
| K07 | `reserved-type`'s `when` reworded | survived |
| K08 | `refuses: false` | killed, R1 |
| K09 | the summary reworded | survived |
| K10 | the rule renamed | killed, R1 to R9 and R11 |
| L01 | a declared type refused, an undeclared one passed | killed, R3 to R7, R11 |
| L02 | a reserved type goes on to the declared check | killed, R2, R8, R9 |
| L03 | with no assistant key the concept counts as found | survived |
| L04 | with no header the concept counts as found | killed, R6 |
| L05 | the header read without its `ConceptHeader` filter | survived |
| L06 | a graph with the concept answers `found: false` | killed, R11 |
| L07 | the code-made types no longer reserved | killed, R2, R9 |
| L08 | the concept's address under kind 39999 | killed, R3, R5, R6, R7, R11 |
| L09 | the concept's slug changed | killed, R2, R3, R5 to R9, R11 |
| L10 | the declared type read from `slug`, not `alias` | killed, R4 |
| L11 | the class thread walked from one set below the superset | survived |
| L12 | the undeclared violation without its item | killed, R7 |

Survived (11):
- Finding 2, the keyless form (4): M24, M25, M28, L03.
- Left 2, held by the diff alone (3): K06, K07, K09.
- Left 3, the other reserved types' words (2): V06, V08.
- Left 4, the suite's hold on the reads (2): L05, L11.

R11 is the only case that kills L06 and the eleven changes O01 to O06 and V01 to V05, so it holds what the plan says it holds.

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. The code change is one line, the sentence it makes is true for an instance with an assistant key, and R6 holds that sentence character for character. The fixes are a correction to the story (finding 1: `rules check` doesn't run this rule, `graph adopt` does), one test for the keyless form of the changed line (finding 2), and the small things of finding 3.

## On PASS

- [x] Story `**Status:**` flipped to `Done` and its criteria ticked, with the fixes.

## Fixes

1. **Finding 1, `rules check`.** The story's Background says `graph adopt`'s set-up check runs the rule and puts its message in its own refusal, and that `rules check` doesn't run it. The first Decision gives `graph adopt` as the reason the message stops after the operation's name.
2. **Finding 2, the keyless form.** R12 runs the rule with `TA_PUBKEY` unset, on a graph with no relationship type concept and on one with it, and compares the whole keyless sentence, with the `/api/firmware/install` check. `runRule` takes `{ keyless: true }`. The plan lists R12 and its criteria table names it under AC1 and AC2. Commit `c7bfeeaec`.
3. **Finding 3, small things.** The Background no longer names a board id. R11's title uses its header's words. The story is Done and its criteria are ticked. R6's route check stays, as AC2 asks.

**Mutations, rerun.** The review's 66 mutations, unchanged, on the suite at `c7bfeeaec`: 59 killed, 7 survived. M24, M25, M28 and L03 are killed by R12. The survivors are K06, K07 and K09 (Left 2), V06 and V08 (Left 3), and L05 and L11 (Left 4).

**Gates.** The rule's suite alone at `c7bfeeaec`: 12 passed, 0 failed, 0 skipped. `bash scripts/harness-lint.sh` clean. `~/.tapestry` doesn't exist after any run.
