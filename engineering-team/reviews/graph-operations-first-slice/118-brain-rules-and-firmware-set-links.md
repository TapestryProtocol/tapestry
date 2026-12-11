# Review: Story 118, no brain rule gives a way on for a firmware set-link node on a fresh install

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` (four commits over `35e6e8b03`: the story and test plan `c52e61399`, the suite `02c38c3c0`, the measuring script `646c3ca3b`, the Measured section `e8535cf5b`).

## Quality gates

- [ ] `npm test` and the whole of `node test/operations.test.js`: not run here, on a machine with a load average over 100. Read from the code, both fail on this branch (finding 1).
- [x] `node test/operations/rules/check-brain-set-links.test.js`: 5 passed, 0 failed, 0 skipped, in 1 minute 51 seconds.
- [ ] `node test/operations/rules/check-brain.test.js` and `node test/operations/graph/firmware-set-links.test.js`: not run. No file they load changed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] The run on Neo4j: not repeated. The container is gone, as the story says, and the reviewer starts none. The script was read against the code instead.
- [x] 19 mutation runs in the worktree, one at a time, each file put back with `git checkout` after its run. `git status --short` was empty after the last. Section Mutations lists them.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0095's Consequences and open questions, the seven readers, `_concepts.js`'s three marks, `brain-rules/index.js`, `_thread.js`, both copies of `word-types-hold-concept-keys.js`, the walk in `src/operations/catalog/rules/_rules.js`, `scripts/measure/list-misfits/env.js` and `container.sh`, and how `test/operations.test.js` and the gate load a suite.

## Spec and ADR adherence

- [x] **The seven readers and their lines.** `r1.js:70`, `r3.js:35`, `r5.js:61`, `r6.js:39`, `_sorts.js:90`, `enumerated-value-allowed.js:185` and `tapestry-link-names-a-node.js:191` each call `isFirmwareNode` on the `_concepts.js` module object (`concepts().isFirmwareNode`, `Kc.isFirmwareNode`). A search of `src/` finds one other caller, `src/operations/rules/word-types-hold-concept-keys.js:129`.
- [x] **Each is called only for a finding, with the finding's node.** The call sites are `r1.js:177`, `r3.js:85`, `r4.js:81`, `r5.js:118`, `r6.js:130`, `r7.js:113`, `r9.js:75`, `enumerated-value-allowed.js:316` and `tapestry-link-names-a-node.js:330`, each inside the object a finding is built from. Three of them don't ask for every finding: R1 answers for a structural label first (`r1.js:69`), `byNode` for a section kept beside the node first (`enumerated-value-allowed.js:181`), and `tapestry-link-names-a-node` asks only when a dead link is in the node's JSON (`:190`). None of that touches the story's claim.
- [x] **`word-types-hold-concept-keys`.** `viewOf` answers `no-json` at `:95`, and `violations` pushes the unjudged entry and continues at `:195` to `:198`, before `choiceFor` at `:200`, which holds the call at `:129`. The copy under `brain-rules/` hands every item to that file.
- [x] **The R2 difference.** `setup/neo4jConstraintsAndIndexes.sh:82` makes a constraint on `TAGS` relationships, which gives Neo4j the type with no link of it. R2 lists what `db.relationshipTypes()` gives (`r2.js:116`) and holds for a type no link has. The suites' engine lists only the types of links the graph holds (`test/helpers/cypherEngine.js:1133`). So one item more on Neo4j, and `judged` 1,769 there against 1,768 in the harness, is what the code gives.
- [x] **AC2, AC4.** R1's scan lists every keyed node that isn't left out (`r1.js:120`), `tapestry-link-names-a-node`'s every keyed node (`:53`), and the old word-types scan every node a class thread reaches. R3 to R9 list by links started or by the instances of four concepts (`_thread.js:68` to `:83`), none of which a set-link node is on a fresh install. R0, R2 and R8 have no node items. BS3 holds each of these.
- [x] **AC3, AC5.** BS2 holds that no finding names a set-link node, which is the claim, and the mutations that make a rule name one are killed (S4, S5). BS5 holds R1's ask and today's way on. The wrap's second use, showing that the readers ask the module, is weaker than the test plan says (finding 2).
- [x] **AC6.** Four files, none under `src/`, `firmware/` or `docs/`.
- [x] **AC7, the script.** It counts the graph's nodes before it writes to the graph and stops on any (`fresh-install.js:28`). `env.js` points it at `127.0.0.1` on `MEASURE_PORT` with auth off, so an instance with a password refuses it. It follows the cursor to the end, counts findings by the key of `f.node`, and finds a set-link node as the suite does: a TapestryNode, not a Set, with the three tags. Step 3 hands each rule's whole scan to its own `violations`. No bug found. Nothing tests the refusal (Left 1).
- [x] **ADR 0095.** The story answers open question 2 for the fresh install and leaves the damaged graph as the ADR's Consequences describe it. BS5 runs the first of those paths.
- [x] **No test compares HEAD with origin/staging.** The suite spawns only `node` on a script it writes.
- [ ] **Hard rules.** No person's name is in the added files or the four commit messages, and no board id in its written form. The story does hold the board id with its dot dropped (finding 3).

## Findings

### Blocking

1. **The suite exports no `run()`, so the gate fails on it, and alone it exits 0 with failing cases.** `check-brain-set-links.test.js:243` ends with a bare `run();` and the file sets no `module.exports`. Every other suite under `test/operations/` ends as `firmware-set-links.test.js` does, with `module.exports = { run }` and `if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));`.
   - `test/operations.test.js:1246` answers "exports no run()" for such a file and counts a failure, and the gate does the same (`test/helpers/gateUnit.js:125`). Requiring the file also starts its five cases as a promise nobody waits for. This was read, not run.
   - Run alone, the process ends 0 whatever the cases answer. Every one of the 16 killed mutants below printed `FAIL` lines and exited 0.
   - The file's header and the test plan both say `test/operations.test.js` finds and runs it.

   Fix: end the file with those two lines in place of `run();`, then run `node test/operations.test.js`, or the gate's unit for this file, once.

### Non-blocking

2. **BS2's last check doesn't show that a reader asked.** The test plan says it "stops a wrap that is never called, or readers that stop asking the module". It stops the first (T1). It doesn't stop the second: with R5's `wayOf` reading `firmwareNodeAddresses().addresses` itself and never calling `isFirmwareNode`, all five cases pass (S2). The asks BS2 finds for R5's nine supersets come from `word-types-hold-concept-keys`, whose `choiceFor` asks about every node it judges that has JSON, finding or not: a check makes about 426 asks for nine findings. The same change to R3 passes too (S3), as it must while R3 finds nothing. Only R1's ask is held, by BS5, where the node has no JSON and so the other rule never asks about it.

   Fix: record who asked. In the wrap, keep the calling file from `new Error().stack` beside the address, and in BS2 look for an ask from the finding's own rule file. Or judge R5's finding items alone, as BS3 runs a rule, with the list emptied first. Then the test plan's sentence is true for R5 and R1, and it should say that the other five readers' asks can't be seen while their rules find nothing on a fresh install.

3. **The story holds the board id in another spelling.** The container name in the three commands of Measured and in the `docker ps` line at its end is the id of this work with its dot dropped, four times. The rule's pattern doesn't match it, and a reader who knows the board reads it at once.

   Fix: a name that says what the container is for, such as `check-brain-measure`.

4. **Small things.**
   - The story cites `K.isFirmwareOwn` at `_concepts.js:186`. That line closes `isFirmwareSetLink`; the function is at `:188`.
   - The cases' titles and the test plan give different criteria: BS3 is `[AC2, AC4]` in the suite and `[AC4]` in the plan, BS4 `[AC2]` and `[AC3]`. BS1 is `[AC1]` in both, and AC1 is the run on Neo4j, which no case makes.
   - The story says moving the readers would add three columns to each judging read, and ADR 0095's open question 2 says two. The story's count follows the ADR's implementation notes (two properties and the letter test). One of the two wants the other's number.
   - BS2 asks that every finding of a reader's rule was asked about. A later R1 finding on a structural node, or an enumerated value kept beside a node, has no ask by design and would fail that line for a reason that has nothing to do with set-link nodes.

### Left

1. Nothing tests that the script refuses a graph with nodes in it. The list-misfits measuring scripts beside it have no tests either, and the check is one line read before any write.
2. `onNodes` reads a finding's `node` only. A finding that named a set-link node in `concepts` or another field would not be seen. No reader chooses a way on from those fields, so the story's claim doesn't need it.
3. T4 shows that with no set-link node found, BS2 to BS4 pass on nothing, and only BS1 fails. That is what BS1 is for.
4. S13, R1's placeholder test without its no-letter condition, survives. A set-link node has more labels than one, so nothing about it changes, and the placeholder count belongs to R1's own suite.
5. The engine's comment at `cypherEngine.js:1133` says Neo4j 5 lists the types in use. The story's run shows it also lists a type a constraint names. The comment could say so; the file is outside this story.

## Mutations

One at a time in the worktree, the suite run alone after each, the file put back with `git checkout`. S is a change under `src/`, T a change to the suite.

| Id | Change | Result |
|---|---|---|
| S1 | `r1.js` `wayOf`: `isFirmwareOwn({ address })` in place of `isFirmwareNode(address)` | killed, BS5 |
| S2 | `r5.js` `wayOf`: reads `firmwareNodeAddresses().addresses` itself, past the module's function | survived (finding 2) |
| S3 | `r3.js` `wayOf`: the same | survived, R3 finds nothing on a fresh install (finding 2) |
| S4 | `r1.js` judging read: the class thread from one set down, so a superset's own elements aren't reached | killed, BS2, BS3, BS4 |
| S5 | old `word-types-hold-concept-keys.js`: no `no-json` answer | killed, BS2, BS3, BS4 |
| S6 | `r3.js`: its items also take in every node a `HAS_ELEMENT` link ends at | killed, BS3 |
| S7 | `tapestry-link-names-a-node.js`: its scan lists supersets and headers only | killed, BS3 |
| S8 | `r1.js`: the instance's own way on reworded | killed, BS5 |
| S9 | `_concepts.js`: `isFirmwareNode` true of any address | killed, BS1, BS5 |
| S10 | `_concepts.js`: `isFirmwareSetLink` false of a relationship letter | killed, BS1 |
| S11 | `brain-rules/index.js`: `enumerated-value-allowed` taken off the list | killed, BS2, BS3 |
| S12 | `_rules.js` walk: a page that fills between subjects marks the next subject done | killed, BS4 |
| S13 | `r1.js` `leftOutOf`: a placeholder without the no-letter test | survived (Left 4) |
| S14 | `r4.js`: its items also take in every node a `HAS_ELEMENT` link ends at | killed, BS3 |
| S15 | `r1.js`: its scan lists headers, supersets and sets only | killed, BS3, BS5 |
| T1 | the wrap records nothing | killed, BS2, BS5 |
| T2 | `checkBrain` makes one call and follows no cursor | killed, BS4 |
| T3 | BS5 takes out every `HAS_ELEMENT` link but the victim's | killed, BS5 |
| T4 | the set-link nodes looked for among nodes labelled Set | killed, BS1, BS5 (Left 3) |

19 runs: 16 killed, 3 survived.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review: the suite in `47c9b6608`, the story and test plan after it.

| Finding | What it became |
|---|---|
| 1 | The suite ends with `module.exports = { run }` and `if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));`. Requiring it gives `run` as a function, and S2 run alone now exits 1. `npm test` runs it through `test/operations.test.js`. |
| 2 | The wrap keeps, beside each address, the file under `src/operations/` that asked, read from the stack. BS2 holds that for each rule with findings, its own reader file asked about one of its findings' nodes, and that no reader file asked about a set-link node; BS5 holds that the ask about the victim came from `brain-rules/r1.js`. S2 is killed: `r5's way on, in brain-rules/r5.js, asked ... asks from that file: 0`. The test plan says the readers of rules that find nothing on a fresh install ask nothing there, so their asks are held by review, and BS5 holds R1's. |
| 3 | The commands in Measured name the container and port as `<name>` and `<port>`, as the script's header does. |
| 4 | `isFirmwareOwn` is cited at `:188`. The cases' criteria match the test plan: BS1 and BS4 `[AC3]`, BS3 `[AC4]`. The story's Decisions say which columns would be added: the two record properties ADR 0095 counts, and the relationship-letter test `K.isFirmwareOwn` also takes. BS2 asks one ask a rule, not one a finding. |
| Left | Left as the review says. |

## Verdict

**FAIL**

One thing blocks the merge: the suite exports no `run()`, so the gate counts it a failure, and run alone it can't fail a build. The fix is two lines.

The measurement itself stands. Each of the story's claims about the code holds: the seven readers and their lines, that each is called for a finding only, the `no-json` answer before `choiceFor`, and why R2 has one item more on Neo4j. The measuring script has no bug the reviewer could find. The suite kills every change that makes a rule list or name a set-link node. With finding 1 fixed this is a PASS WITH FIXES, and finding 2 is the one worth making first, since the test plan promises a guard the suite doesn't have.
