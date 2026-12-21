# Test Plan: Story 2 — `list-elements` says which take-outs and moves the operations always refuse: each membership's lock reason

**Story:** `engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.md`
**ADR:** `engineering-team/decisions/concept-sets-workspace/0002-list-elements-lock-reasons.md` (with Amendment 1)
**Date:** 2026-12-20

## Coverage map

Every test is in `test/operations/graph/list-elements-lock-reasons.test.js` (LR), run by `test/operations.test.js`. Each is an integration test: the harness, over the graph fake.

| Criterion | Test | Level |
|---|---|---|
| AC1: each set an element is in gives a take-out reason and a move reason, which can differ for one set | LR2. Examples: another author's element in beagle and pet, whose `z` names beagle, gives `author-claim` for the take-out and nothing for the move. Pet's header in beagle is taken by a take-out and never moved. | integration |
| AC2: the reasons are the operations' own | LR2: 19 hand rows, each first checked against the operations. LR3: all 121 rows of five listings checked against the operations. | integration |
| AC3: the firmware reason follows the safety switch | LR4: three listings and json-data-type's dry runs with safety off, compared with safety on | integration |
| AC4: the concept-wide add refusal is add-to-concept's | LR5: six concepts, each checked against `add-to-concept`; none for a set's listing or a listing without `sets` | integration |
| AC5: a page of 200 in bulk, within the ADR's bound | LR6, with 200 more elements in agility beagles | integration |
| AC6: nothing else changes, and the reasons are the same from every point of view | LR7. Also LR3's set listing, and the re-aimed `list-elements-sets.test.js` ES1–ES13 | integration |
| AC7: declared and documented, on the command line | LR1 (the declaration and /docs), LR8 (the catalog row, the skill's line, the command, schema validation) | integration, doc |
| ADR Decision 7: one place for the checks | LR9 | source |
| ADR Decision 6's statements over loops in the class thread (ADR graph-operations-first-slice/0102 Decision 16) | `test/operations/graph/loops-sweep.test.js` SW24 (`_locks.js` on its list, 2 paths) and SW44 (`list-elements` with `sets` of cat, Ring A and Self) | integration |

**LR2's hand rows.** Each row is [take-out reason, move reason], with safety on.

| Listing | Element in set | Take-out | Move |
|---|---|---|---|
| beagle | `filer` in the superset | `last-concept` | null |
| beagle | `setItem` in show beagles | null | null |
| beagle | `peerItem` in the superset (another author's element in beagle and pet; its `z` names beagle) | `author-claim` | null |
| beagle | `peerInSet` in show beagles (its `n` names show beagles) | `author-claim` | `author-claim` |
| beagle | `peerInSet` in the superset | `last-concept` | null |
| beagle | `toCommon` in a held card set | `not-a-set` | `not-a-set` |
| beagle | a tag node in the superset | `tag-node` | `tag-node` |
| beagle | `toContext` in beagle's Properties Set | null | `properties-set` |
| beagle | pet's concept header in the superset | `last-concept` | `made-elsewhere` |
| beagle | the property node in the superset | `made-elsewhere` | `made-elsewhere` |
| json-data-type | `fwInteger` in numeric types | `firmware-membership` | `firmware-membership` |
| json-data-type | `fwInteger` in the superset | `last-concept` | `firmware-membership` |
| json-data-type | `fwNumber` in the superset | `firmware-membership` | `firmware-membership` |
| json-data-type | `fwString` in numeric pets | `last-concept` | null |
| pet | `fwNumber` in the superset | null | null |
| pet | `peerShared` in shared set | `last-concept` | null |
| word | `inCommon` in common set | `reserved-key` | null |
| word | `wordOnly` in the superset | `reserved-key` | null |
| concept header | the concept-header concept's header in its superset | `made-elsewhere` | `made-elsewhere` |

Each row's guards ask the operations themselves:
- the dry-run take-out from story 1, with the listed concept and the set;
- `list-element-moves` for the node;
- for a move reason other than null, `move-element` into a set that keeps the node's concepts, as ADR Decision 3 says.

The guards pass today.

**LR4, safety off.** `fwInteger` in numeric types and `fwNumber` in the superset become [null, null]. `fwInteger` in the superset becomes [`last-concept`, null]. Every other row is as with safety on.

**LR5.**
- beagle: null, since `add-to-concept` answers `already-element`;
- word and graphContext: `reserved-key`;
- the concept-header and set concepts: `made-elsewhere`;
- a header-only widget: `no-superset`.

**LR6.**
- A concept's page of 1 and its page of 200 read the same number of statements, at most 9 more than without `sets`.
- A set reached by one concept reads at most 10 more.
- An empty page reads at most 3 more.
- Every statement is a read.

**Re-aimed suites.** The ADR adds statements and fields that these suites pinned exactly. Each still passes today.
- `list-elements-sets.test.js`:
  - `setsById` compares each set as `{ tapestryKey, name }`, for ES2–ES5 and ES8;
  - ES10 allows at most 8 more statements for the reasons, beside the sets' one.
- `list-node-concepts.test.js` NC5 compares its sets with `list-elements`' sets taken as `{ tapestryKey, name }`.

## Edge cases

- [x] Codes that only a graph the operations didn't build can show (a tag node, a card set and a Properties Set, all held by beagle) are covered by `fresh()`'s five memberships.
- [x] A concept header as an element of an ordinary concept: a take-out takes it, a move doesn't (LR2).
- [x] A take-out refused `last-concept` before `author-claim` or `firmware-membership` would be judged (LR2, LR3; ADR Amendment 1).
- [x] A target that leaves a concept, so that `move-element` refuses for that target's own sake: the move reason doesn't count it (ADR Decision 3; the guards move only into sets that keep the node's concepts).
- [x] Word's rows: `list-element-moves` gives them no row, so LR2 skips that guard for them, and LR3 compares only the rows it gives.
- [x] A set listing gives the reasons its concept's listing gives (LR3).
- [x] A set two concepts reach, commonSet (beagle and word): a refusal of the concept itself counts only when both give it, and the cost is 2 statements for each concept (LR3, LR6; review round 1, finding 2).
- [x] An empty page, for a header with no superset (LR5, LR6).
- [x] A reason the set doesn't carry is never taken for null (`ABSENT` in `reasonsOf`).
- [ ] `unkeyedN`, whose `n` tag has no tapestryKey: a take-out answers 500 until lifecycle migrate runs. It is left out of LR3, as `list-element-moves`' suite leaves it out.

## Test infrastructure

- **Runner:** the operations suites' own (`test/helpers/graphOpsSuite.js`). A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- **No live stack.** The real catalog runs over `test/helpers/graphFake.js` with `test/helpers/moveElementGraph.js`'s seed, and the installed-firmware list `MG.firmwareListOf` gives.
- **The safety switch** is set in a settings file each run writes for itself (`TAPESTRY_SETTINGS_PATH`): on for runs 1 and 2, off for run 3.
- **The oracle** is the operations themselves: story 1's dry-run take-out, `move-element` (refused moves only), `list-element-moves` and `add-to-concept` (refused adds, and one `already-element`). Nothing in run 2 changes the graph.
- **Three runs over one graph (MAIN).** The second and third change nothing, so each goes to the harness in parts sized by cost (`runReads`): a `list-element-moves` call counts as 16 dry runs, and a part holds at most 160. No part then nears the harness's 100-second limit on CI's runners. LR6 uses its own graph, with 200 more elements in agility beagles. LR7 adds three runs for the pages.
- **Firmware state:** no install needed.
- **Time:** about 90 seconds on this Mac, most of it MAIN's second run (about 280 requests) and LR6's nine counting runs.

## How to run

Never run the full `npm test` on this Mac, because it writes to the live agent-memory instance. Run through the safe wrapper:

```bash
/private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/operations/graph/list-elements-lock-reasons.test.js
```

The suites this story re-aims, and the operations whose answers are the oracle:

```bash
/private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/operations/graph/list-elements-sets.test.js
```

```bash
/private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/operations/graph/list-node-concepts.test.js
```

```bash
/private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/operations/graph/list-element-moves.test.js
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-20 at commit 0bf865443 with this plan's test files in the tree:

```
FAIL  LR1  each set declares removeRefused (ADR concept-sets-workspace/0002 Decision 9); got the fields ["tapestryKey","name"]
FAIL  LR2  … beagle: filer in beagleSuperset: want removeRefused "last-concept", moveRefused null; got undefined, undefined; …
FAIL  LR3  121 of 121 rows disagree with the operations …: beagle: twinNonced in beagleSuperset: removeRefused is undefined, …
FAIL  LR4  … safety off, fwInteger in numericTypes: want [null,null], got ["(absent)","(absent)"]; …
FAIL  LR5  … beagle: want addRefused null; got no addRefused; word: want addRefused "reserved-key"; got no addRefused; …
FAIL  LR6  every set of the page of 200 carries removeRefused and moveRefused, from one call …; 200 elements lack them
FAIL  LR7  with sets a concept's listing adds addRefused alone; got ["concept","cursor","direct","elements","kept","leftOut","pov","set"]
FAIL  LR8  the catalog's §1 list-elements row names `removeRefused` …
FAIL  LR9  src/operations/catalog/graph/_locks.js exists (ADR concept-sets-workspace/0002 Decision 7)
operations: graph list-elements, lock reasons (concept-sets-workspace #2): 0 passed, 9 failed, 0 skipped
```

**Every guard passes.** LR2's 19 rows, LR4's three, and LR5's six were each checked against the operations before the read. Each test fails at the read, the documents or the missing module, never at a guard.

**Unchanged:** `list-elements-sets.test.js` passes, 13 of 13, and `list-node-concepts.test.js` passes, 10 of 10, with the re-aims in the tree.

**Changed during Test Design.** The ADR gained Amendment 1, for ratification at this gate.
- The take-out reason judges `last-concept`, the rule `node-has-a-concept`'s refusal. The rule runs before the take-out's step 6, so most take-outs here are refused `last-concept` before `author-claim` or `firmware-membership` is judged.
- The move reason speaks for targets that keep the node's concepts.
- The hand rows above follow the amended ADR.

**Changed after Test Design.**
- **The loops sweep (during Implementation).** The scoped gate's `loops-sweep` SW24 failed: `_locks.js` walks a class thread, through L2's and L4's variable-length paths and `conceptsReaching`, and wasn't on the sweep's list. This plan had left the sweep out. Its rule is that a new path joins the sweep, with a call that runs it over the loops, before its count is listed. So the sweep's `READERS` lists `_locks.js` under `graph list-elements` with its 2 paths, and SW44 calls `list-elements` with `sets` of cat, Ring A and Self over the six loops. Each answers inside the sweep's 5 seconds with the elements it lists without `sets`, each set once, each with both reasons. At the merge with staging, which had given SW42 and SW43 to tapestry-explorer-validation #1, this test became SW44.
- **Review round 1, finding 2.** No listing was of a set that more than one concept reaches, so two things never ran: the rule that a refusal of the concept itself counts only when each concept gives it (ADR Decision 2, item 2), and the set bound's "plus 2 for each concept". LR3 now lists commonSet, which beagle and word both reach, and takes each row out naming each concept. A row gives `reserved-key` (or another step-3 code) only when both dry runs give it, and otherwise what the concept that doesn't refuse it gives. A guard asserts that some row is refused `reserved-key` by word alone. LR6 counts commonSet's page of 1 and page of 200, at most 12 statements more than without `sets`. The suite passes against the implementation. With the rule changed so that one concept's refusal is enough, LR3 fails on each of commonSet's rows.
- **MAIN's read-only runs in parts.** With commonSet's dry runs added, MAIN's second run held over 300 requests in one harness run. At a load average of 49 it hit the harness's 100-second limit before LR2's first request answered. Its second and third runs, which change nothing, now go to the harness in parts of at most 80 requests and are read back as one answer.
- **The parts sized by cost (after Review).** PR #534's first CI run failed LR3 with "request o-lm-0 never ran". One part of 80 held 65 of the oracle's `list-element-moves` calls. Those took 52 s locally, about 0.8 s each against 0.05 s for a dry run, and CI ran the suite about 2.3 times slower, so that part passed the harness's 100-second limit. Parts are now sized by cost: a `list-element-moves` call counts as 16, a part holds at most 160, and the longest part takes 9 s locally. A request no part answered now names each part that stopped and why; before, it named only the last part's error. No assertion changed. OPEN.md row `2026-12-20-lock-reasons-ci-harness-timeout`.
