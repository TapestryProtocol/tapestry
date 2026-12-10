# Review: Story 79, `graph batch` runs a list of element and relationship writes in one transaction

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff 53781dd6b..aa18b84bb` (four commits whose subjects start `story 79`: the design, the failing tests, the build, and the words for a step's shape). Round 1.

## Quality gates

- [ ] `npm test` and `node test/operations.test.js`: not run here. The pull request's CI runs them.
- [x] `test/operations/graph/batch.test.js`: 38 passed, 0 failed. `test/operations/graph/batch-agent-through-cli.test.js`: 2 passed.
- [x] `test/operations/write-path.test.js`: 13 passed. `create-element.test.js`: 41 passed. `add-relationship.test.js`: 13 passed. `catalog-counts.test.js`: 15 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [ ] Tests first: the failing-tests commit was not run on its own.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0079 with its three amendments, and the code a batch runs through: `callOperation` in `index.js`, `operationHandler` in `http.js`, `checkInputs` in `inputs.js`, `writeTransaction` in `graph.js`, the two step declarations, and the driver's retry test in `neo4j-driver-core` 5.28.1.
- [x] 75 mutation runs, one at a time, in the worktree, each file put back with `git checkout` after its run. Section Mutations lists them.
- [x] Two probes outside the suites, on a `git archive` copy of `aa18b84bb`. They are named in findings 1 and 5.
- [x] `~/.tapestry/lmdb` doesn't exist after the runs. `git status` in the worktree is clean but for this file.
- [ ] Nothing was run against Neo4j, and no Docker. Every transaction here is the fake's.

## Spec and ADR adherence

- [x] **A batch is no way around a guard (AC4, Decision 2).** A step has one way to run: `writeStep`, the same function `attempt` calls for a single write. It runs the step operation's declared guards over their items, its whole `apply` and its change entry, with the batch's transaction. Mutants that skip the guard loop (1, 2, 74), call `apply` directly (86) or give each step its own transaction (85) all fail. `batch.js` and `_batch.js` hold no Cypher and require no rule (GB6).
- [x] **References.** A reference is resolved before the checker in both passes: to a stand-in key in pass 1, to the made key in pass 2. The value that replaces it is a key a `create-element` step answered, and it goes through the key pattern again in pass 2. A reference with a second key, a label that isn't text, a reference in an input that takes no key, and a step's own label are each refused or left as data (37, 38, 39, 34 killed). An `op` of `constructor` is `step-not-allowed`, and an `inputs` key of `__proto__` is the checker's `unknown-input`.
- [x] **Inputs a step operation doesn't take.** The step operation's own checker refuses them, with `step` (GB17; 35, 63, 65 killed).
- [ ] **The same checker as the single call.** The code checks each step as a JSON body, as the route checks a single call. No test holds that (finding 2). Pass 2's check has no test of its own (finding 4).
- [x] **Access.** The batch and both kinds are for the owner and admins, and GB3 holds that for every row of the table. Nothing compares them when a batch runs (finding 7).
- [x] **What a single call does outside `writeStep`.** `http.js` gates access and the content type, and the batch's own route does both. `callOperation` checks the inputs, hands `afterAnswer`, and maps a refusal to its declared status. The batch runs the step's checker itself, hands its own context on, and declares every step code at the step's status (GB18; 46, 59 killed). Neither kind leaves work for after the answer, and neither has an input with a default.
- [x] **All or nothing (AC6, AC11).** A refused step, a plain throw, a second `EntityNotFound` and a change entry that can't be written each leave the graph and the history as they were (GB15, GB16, GB33, GB34, GB35; 48 killed). A failure answers 500 with the step named (44 killed).
- [x] **Change entries (AC8).** One for each step that changed the graph, under the step's operation, with the single call's `changes` and the caller's `by`, and none for the batch (GB24, GB25, GB27; 3, 4, 9, 49, 70 killed). `at` rises a millisecond a step with the clock held still (50, 51 killed).
- [x] **A single write is unchanged (AC12).** `writeStep` is `attempt`'s old body, line for line. `at` is taken in the same place. W1 to W12 and the two step suites pass with no edit.
- [x] **The refusal (Decision 6, Amendments 1 and 2).** The step's code, words, `rule` and `input`, at the step's status, plus `step` (GB15 holds the body whole; 41, 42, 45 killed). `refusal.js` keeps `step` only of its shape (11 to 15 killed). Each of the batch's own refusals has a test at its status with `input: steps`.
- [x] **The caps (AC7).** Both are checked before any statement, and GB23 holds that the refused calls' transactions hold none. Off by one either way fails (18, 19, 20), and GB19 pins 500 and 5,000,000 (16, 17).
- [ ] **The retry (AC11, Decision 10).** `EntityNotFound` from a step runs the whole batch once more (GB32; 5, 6, 43 killed). The driver's own retry of a transient error doesn't reach a batch (finding 1).
- [ ] **Implementation notes, the measurements.** The ADR has no Measured section (finding 3).
- [x] **Hard rules.** `git diff --stat 53781dd6b..HEAD` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `catalog/lifecycle/_seed.js` and `clients` is empty. No person's name, task id or private path is in the added lines.

## Findings

### Blocking

None. No batch was found to write anything a single call would refuse, and no refused or failed batch kept a write.

### Non-blocking

1. **High. A deadlock in a step is no longer tried again by the driver.** `_batch.js:184` to `:189` (`onStep`), `graph.js:47`. `session.executeWrite` runs the work again only when the error thrown is a `Neo4jError` whose `retriable` is true. `onStep` throws a new plain `Error` and copies `code` alone. Probe: a `Neo4jError` with the code `Neo.TransientError.Transaction.DeadlockDetected` is retriable by the driver's own test, and what `onStep` makes of it is no `Neo4jError` and is not retriable. So a single write that meets a deadlock is run again, and a batch that meets one answers 500. ADR 0079 Decision 10 says the driver's retry "runs the batch's work again the same way", and Consequences says a batch holds its locks longer, which is when deadlocks come. The fake throws plain errors with a `code`, so no test can see it. Fix: keep the error the step threw. Put the step at the front of its `message` and throw the same object, so its class, `code` and `retriable` stay. Tests: `onStep` given a `Neo4jError` with a transient code answers an error that `neo4j-driver-core`'s `isRetriableError` takes, that is the same class, and whose words name the step; and GB33's error stays the object the step threw. Decision 6's sentence "thrown on with the step named at the front of its message and its `code` kept" should say the same error is thrown.

2. **Medium. No test holds that a step is checked as a JSON body.** `_batch.js:176`, `batch.js:99`. Mutants 56 and 57 give one pass the checker for text, which turns `5` into `"5"` and one value into a list of one. Each survives, since the other pass still refuses. Mutant 69 gives both passes that checker and all three suites pass. With it a batch takes `name: 5` and `from: ["<key>"]`, which the single call's route refuses `invalid-input`. That is a batch taking what its step's own call refuses, so it needs a test. The test that should kill 69: one batch each for a `create-element` step with `name: 5` and an `add-relationship` step whose `from` is a list of one key, the bad step second. Each answers 400 `invalid-input` naming that input, with `step` and the words the single call gives for the same body, and no statement is opened.

3. **Medium. The caps are not measured.** ADR 0079's Implementation notes ask the builder for three runs on a throwaway Neo4j 5.26 (500 `create-element` steps in one batch and singly, 250 elements with 250 links, and 500 elements of 10,000 characters), each with its time and the transaction's peak memory, in a Measured section. The test plan says the review checks them against the caps. The ADR has no such section, and open question 2 waits on it. Fix: the three runs and the section, or a line in the ADR and the story saying who put them off and until when.

4. **Low. Pass 2's check has no test.** `batch.js:99` and `:105`. Mutant 64 drops the refusal when pass 2's check fails, and 36 hands `writeStep` the inputs before the checker instead of its output. Both survive: pass 1 has refused everything pass 2 would, and neither kind's inputs have a default. Decision 4 says what the guards and `apply` get is always the checker's output. The tests that should kill them: a preload that makes `create-element` answer an element key that is no key, with a later step referring to it, refused `invalid-input` naming the input, with `step` and nothing written (64); and in GB7's preload, `checkInputs` wrapped to remember the objects it answered, with each `writeStep` call's inputs being one of them (36).

5. **Low. A refusal repeats the caller's text whole.** `_batch.js:155`, `:163`, `:110`, and `stepFacts` at `:80`. Probe: an `op` of 100,000 characters answers `step-not-allowed` with words of 100,096 characters and a `step.op` of 100,000. A bad label does the same in the words and in `step.as`, and so does a stray key. Up to the size cap, that is megabytes sent back twice. Story 77 cut its problems' text at a fixed length for the same reason. Fix: cut `op`, `as` and a stray key at a fixed length (80 characters is past any real kind or label) in the words and in `step`, and say so in the description. A test with an `op` longer than the cut.

6. **Low. Two failures the build added have no test.** Mutant 66 drops `stepRefusals`' throw for a code two kinds refuse at two statuses. Mutant 68 drops the failure for a labelled step that answers no key. GB18 holds the statuses for today's two kinds only, so the guard for the next kind is unheld. The tests that should kill them: `stepRefusals` given a table (a parameter that defaults to `KINDS`) of two made-up declarations with one code at 400 and 409 throws, naming the code; and a preload that makes `create-element` answer no `element` for a labelled step gives 500, the step named, nothing written.

7. **Low. The access rule for a kind is held by a test alone.** `_batch.js:158`. Decision 11 says a batch never opens an owner-only write to admins. GB3 holds it for each row of the table. When a batch runs, nothing compares the step operation's access with the batch's. One line in `checkSteps`, beside the "isn't loaded" failure, would make a wrong row fail every batch with a reason, whatever the tests say: the loaded operation's `access` must be the batch's own. A test with a preload that sets a kind's loaded `access` to the owner's alone.

### Left

1. Mutant 8 drops `writeStep`'s check of a change's name, and all three suites pass. The check is older than this story and `write-path.test.js` never held it. It is not this story's to mend. A W test that an `apply` answering `{ change: 'Bad Name' }` fails would hold it.
2. The size cap is read inside `apply`. By then `callOperation` has copied and checked the whole body, which the instance parses up to 100 MB. The cap bounds the transaction, as Decision 2 means it to, and not the parse.
3. Pass 1 runs inside the write transaction, so a batch refused for its shape opens a transaction and rolls it back with no statement in it. That is what Decision 4 says, and GB23 holds it.
4. `at` for a step is the clock's, or one millisecond after the step before. A batch whose steps each take under a millisecond ends with entries a few milliseconds ahead of the clock, and a single write straight after could record an earlier `at`. On Neo4j a step takes many milliseconds, so this was left.
5. Through the instance's own command, `--steps` itself is read as text, and the steps inside it are JSON and are checked as a body. A single `create-element` through the same command has its flags coerced. A step is held to the route's rule, the stricter of the two, and the description says a step's inputs are as its own call takes them. Finding 2's test would pin which.
6. GB3 reads each kind's own file for `afterAnswer`. A helper the kind requires could leave work for after the answer and GB3 would pass. Neither kind's helpers do today.
7. ADR 0079 is still Proposed, with four open questions for the owner. Question 2 waits on finding 3.

## Mutations

Ids 1 to 10 and 74 are in `write.js`, 11 to 15 in `refusal.js`, the rest in `_batch.js` and `batch.js`; 69 changes both. Each is one small change. Each ran against `node test/operations/graph/batch.test.js`, then `batch-agent-through-cli.test.js`, then `write-path.test.js`, stopping at the first suite that failed.

75 runs, 67 killed and 8 survived.

| Id | The change | Result |
|---|---|---|
| 1 | `writeStep` runs no declared guard | killed (GB8, GB15, GB16) |
| 2 | a guard's violation is not thrown | killed (GB8, GB15, GB16) |
| 3 | no change entry recorded | killed (GB23, GB24) |
| 4 | the entry's operation name altered | killed (GB24) |
| 5 | no second run on `EntityNotFound` | killed (GB32) |
| 6 | a second run on any error | killed (GB34, GB35) |
| 7 | `attempt` passes no `at` | killed (GB5, GB27) |
| 8 | the check of a change's name dropped | survived (Left 1) |
| 9 | every entry's caller the owner | killed (GB25) |
| 10 | `writeStep` hands `apply` no transaction | killed (GB1 and 11 more) |
| 11 | `step` kept with any index | killed (GB37) |
| 12 | `step` dropped for index 0 | killed (GB2 and 8 more) |
| 13 | `step` kept with any `op` | killed (GB37) |
| 14 | `step` kept with any `as` | killed (GB37) |
| 15 | a refusal never keeps `step` | killed (GB2 and 11 more) |
| 16 | `MAX_STEPS` 501 | killed (GB19) |
| 17 | `MAX_CHARS` ten times larger | killed (GB19) |
| 18 | the size cap refuses at the cap | killed (GB19) |
| 19 | the step cap refuses at the cap | killed (GB20) |
| 20 | the step cap lets one more through | killed (GB20) |
| 21 | the size cap not enforced | killed (GB19, GB22) |
| 22 | the step cap not enforced | killed (GB20) |
| 23 | the size cap passes over steps given as text | killed (GB19) |
| 24 | no steps at all not refused | killed (GB21) |
| 25 | a stray step key not refused | killed (GB21, GB22) |
| 26 | `inputs` that is a list not refused | killed (GB21) |
| 27 | an entry that is no object not refused | killed (GB21) |
| 28 | a label of 65 characters allowed | killed (GB12) |
| 29 | a label may start with a digit | killed (GB12, GB22) |
| 30 | any loaded graph operation allowed as a kind | killed (GB4, GB23) |
| 31 | a label allowed on `add-relationship` | killed (GB12) |
| 32 | a label twice allowed | killed (GB12) |
| 33 | an unknown label not refused in pass 1 | killed (GB13) |
| 34 | a step may refer to its own label | killed (GB13) |
| 35 | pass 1 skips the step's input check | killed (GB23) |
| 36 | pass 2 runs the step on inputs from before the checker | survived (finding 4) |
| 37 | a reference may hold other keys | killed (GB14) |
| 38 | a reference's label may be of any type | killed (GB14) |
| 39 | references replaced in every input | killed (GB11) |
| 40 | only the first key input takes a reference | killed (GB2 and 11 more) |
| 41 | a step's refusal loses `step` | killed (GB8, GB9, GB15, GB16) |
| 42 | a step's refusal loses `rule` and `input` | killed (GB9, GB15, GB16) |
| 43 | a step's failure loses its code | killed (GB32) |
| 44 | a step's failure doesn't name the step | killed (GB33, GB34, GB35) |
| 45 | the step's index one too high | killed (GB2 and 7 more) |
| 46 | the batch declares no guard rules | killed (GB1, GB15, GB18) |
| 47 | a text holding a list not spread | killed (GB2, GB20) |
| 48 | a refused step stops the batch and keeps the steps before | killed (GB8 and 7 more) |
| 49 | the batch records an entry of its own | killed (GB23, GB24) |
| 50 | `at` never moved on | killed (GB26) |
| 51 | `at` moved on only when earlier, not when equal | killed (GB26) |
| 52 | a label kept only for a step that changed the graph | killed (GB2, GB29, GB30) |
| 53 | `counts.changed` counts every step | killed (GB28, GB29) |
| 54 | `counts.unchanged` always 0 | killed (GB28) |
| 55 | a step run on the table's declaration, not the loaded operation | killed (GB7) |
| 56 | pass 1 checks with the checker for text | survived (finding 2) |
| 57 | pass 2 checks with the checker for text | survived (finding 2) |
| 58 | the batch for the owner alone | killed (GB1, GB3) |
| 59 | the batch lists no step refusals | killed (GB9, GB16, GB18) |
| 60 | `steps-too-large` answers 400 | killed (GB18, GB19) |
| 61 | pass 2 never replaces a reference with the made key | killed (GB2 and 9 more) |
| 62 | `unknown-label` loses `input: steps` | killed (GB13) |
| 63 | a step's checker refusal loses its `input` | killed (GB14, GB17) |
| 64 | pass 2 lets a failed input check through | survived (finding 4) |
| 65 | pass 1's input check passes everything | killed (GB23) |
| 66 | two statuses for one step code not caught at load | survived (finding 6) |
| 67 | a label on an `already-exists` step names nothing | killed (GB2, GB29, GB30) |
| 68 | a labelled step that answers no key is no failure | survived (finding 6) |
| 69 | both passes check with the checker for text | survived (finding 2) |
| 70 | each step runs as the owner, whoever called | killed (GB5, GB25) |
| 74 | guards judge no items | killed (GB8, GB15, GB16) |
| 76 | a text's list read last step first | killed (GB2) |
| 77 | the answer's `labels` empty | killed (GB7 and 6 more) |
| 85 | each step in a transaction of its own | killed (GB5, GB23 and 12 more) |
| 86 | each step's `apply` called directly | killed (GB5, GB6 and 11 more) |

Two notes on what the table shows. Mutant 35 (pass 1 skips the checker) and 65 fail GB23 alone: pass 2 still refuses the step, and only the statements opened before it give the change away. And finding 1 has no mutant, since no test has an error of the driver's class to lose.

## Verdict

**PASS WITH FIXES**

Nothing blocks on a wrong write. A step runs through the one function a single write runs through, with its own checker before it, and every mutant that skipped a guard, an entry or the rollback failed. The refusal is the shape the ADR gives, and the single write's path is the old code moved.

Before the merge:

- Finding 1: `onStep` throws the error the step threw, with the step named in its words, and a test with a `Neo4jError`. Today a batch that deadlocks answers 500 where the ADR says it runs again.

Before the story is Done:

- Finding 2: the test for a typed value of the wrong type and a list of one, so the batch's checker can't drift from the route's.
- Finding 3: the measurements, or the owner's word that they wait.

Findings 4 to 7 are four tests, one cut and one line. They can follow.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once findings 1, 2 and 3 are closed as the Verdict lists them.

## Fixes, by the builder

Findings 1 to 7 are fixed, in `489539973` (the new and tightened tests, failing) and `98801b063` (the fixes, and ADR 0079's Measured section and Amendment 4). Finding 3 is answered with a section that says the caps are not measured yet, not with the measurements. Left 1 now has a test. Left 2 to 7 stand as the review wrote them.

1. `onStep` throws the error the step threw, with the step at the front of its message, so a `Neo4jError` keeps its class, `code` and `retriable`. A throw that is no `Error`, or one whose message can't be set, becomes a new `Error` naming the step, with the old one as its `cause` and its `code`. Decision 6's sentence now says the same error is thrown. GB39 holds it on a `Neo4jError` with a deadlock's code and on a client error, both from `neo4j-driver-core`, and on a plain error with `EntityNotFound`'s code. GB40, in a new run (ROUND1), wraps the graph seam's `writeTransaction` to run the work again while the driver's own `isRetriableError` takes the error, as `session.executeWrite` does. A step that deadlocks once runs the whole batch again and it succeeds, each element once. A step that throws a client error answers 500, the step named, and runs once.
2. GB41: `name: 5` on a `create-element` step and `from: ["<key>"]` on an `add-relationship` step, each second after a sound step, are refused `invalid-input` naming the input, with `step` and the single call's words. They run in CAPS, so GB23 holds that neither opened a statement.
3. ADR 0079 has a Measured section: the caps are not measured yet, the three runs are named, and the caps are to be confirmed against a hosted instance before they are final. Open question 2 still waits on it.
4. GB42: in ROUND1, `create-element` answers a key that is no key for a labelled step, and the next step's `from` refers to it. It is refused `invalid-input` naming `from`, with `step` and the single call's words, and nothing is written. GB7's preload wraps `checkInputs` and records whether each `writeStep` call's inputs are an object the checker answered; each is.
5. `op`, `as`, a stray key and a reference's label are cut to 80 characters and an ellipsis, in the words and in `step`, and a refusal names at most five stray keys. The description says so. GB43 holds each, and an `op` that is no text.
6. `stepRefusals(kinds)` takes the table, `KINDS` by default. GB44 gives it two made-up kinds with one code at 400 and 409 and it throws, naming the code and both statuses; at one status it merges them. In ROUND1, a labelled `create-element` step that answers no `element` gives 500, step 0 and its label named, nothing written.
7. `checkSteps` fails a batch when a kind's loaded `access` isn't the batch's, naming the step and both. GB45, in a new run (ACCESS), sets `add-relationship`'s to `owner-only`: a batch with a link step answers 500 and writes nothing, and a batch of one element still runs.

Left 1: GB46, in ROUND1, has `create-element` answer a change named `Bad Name`. The batch answers 500, the step named, with "kebab-case" in the words, and nothing is written. The test is in this story's suite, so `write-path.test.js` stays as it was (GB36).

| Id | Mutation | Result |
|---|---|---|
| 8 | `writeStep`'s check of a change's name dropped | killed (GB46) |
| 36 | pass 2 runs the step on inputs from before the checker | killed (GB7) |
| 56 | pass 1 checks with the checker for text | killed (GB23) |
| 57 | pass 2 checks with the checker for text | survived |
| 64 | pass 2 lets a failed input check through | killed (GB42) |
| 66 | two statuses for one step code not caught | killed (GB44) |
| 68 | a labelled step that answers no key is no failure | killed (GB44) |
| 69 | both passes check with the checker for text | killed (GB23, GB41) |
| F1 | `onStep` makes a new plain error again | killed (GB39, GB40) |
| F5 | the caller's text not cut | killed (GB43) |
| F7 | the access check in `checkSteps` dropped | killed (GB45) |

Mutant 57 can't be killed by a test: pass 2 sees only inputs pass 1 took as a JSON body, with each reference replaced by a key that is text, and the checker for text takes the same values unchanged. Each mutation ran alone against `batch.test.js`, and each file was put back with `git checkout` after its run.

After the fixes, each of these suites ran alone with 0 failed and 0 skipped:

| Suite | Passed |
|---|---|
| `graph/batch` | 46 |
| `graph/batch-agent-through-cli` | 2 |
| `write-path` | 13 |
| `graph/create-element` | 41 |
| `graph/add-relationship` | 13 |
| `catalog-counts` | 15 |
| `help-matches-answers` | 7 |

`~/.tapestry/lmdb` doesn't exist after any run. `scripts/harness-lint.sh` finds one violation, L1: this review's verdict is final while the story is In Progress. It came with the review's commit, not with the fixes. Whoever moves the story on sets its status.
