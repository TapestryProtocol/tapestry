# Test Plan: Story 1 — can-this-word-be-reduced

**Story:** `engineering-team/stories/done/node-reduction-verdict/1-can-this-word-be-reduced.md`
**ADR:** `engineering-team/decisions/done/node-reduction-verdict/0001-can-this-word-be-reduced.md` (Amendment 1 holds the small points these tests settle)
**Date:** 2026-12-21

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1, the answer first | RV1, RV2 (counts by hand), RV3 (recounted from the rows, for 25 nodes) | `test/operations/graph/check-reduction-readiness-verdict.test.js` (new) | the operation, over a fake graph and a real store |
| | RX11 | `test/tapestry-explorer-reduction-lib.test.js` | unit |
| | RP16 (its mark, and that it stands above the first row) | `test/tapestry-explorer-node-reduction.test.js` | rendered page |
| AC2, the word's own data | RV4 (row 1), RV5 (row 2), RV6 (row 3), RV7 (row 4), RV8 (what is left out), RV9 (nothing readable, and row 5) | the new suite | operation |
| | RX12, RX13, RX16; RP17, RP18 | the two Explorer suites | unit, page |
| AC3, "It has a property tree" | RV10; RX14; RP6, RP7 | all three | all three |
| AC4, "Its property tree and it match" | RV11 (differences), RV12 (no section, blocked), RV13 (loops, unreadable nodes); RX15, RX16; RP6, RP18 | all three | all three |
| AC5, rows as in step 1 | RV1; RX3 to RX9 and RP1 to RP5, RP8 to RP15 unchanged; RP18 (folds), RP19 ("Check again") | all three | all three |
| AC6, nothing changes, agents get the same | RV14 (reads only, the store included; the declared result), RP19 (every request a GET); CR12, CR13 | the new suite, the page suite, `check-reduction-readiness.test.js` | operation, page |
| ADR Decision 7, the words | RX1, RX2 | the Explorer's unit suite | the words file against the guide |

Three existing tests change what they expect: CR12 pinned that the answer has no property tree row, RX8 and RP7 pinned the two placeholders. CR13 follows CR12. `test/tapestry-explorer-advanced.test.js` only gains the new members in its stand-in answer.

## Edge cases

- [x] Every `json` tag and every property node's Neo4j name in the seed is stale, so a row that reads a value from the graph gives a wrong answer.
- [x] 1,978 bytes passes and 1,979 fails; 990 two-byte characters fail, so bytes are counted and not characters.
- [x] A concept with two JSON Schema nodes; one with no JSON Schema node but a property tree; one with no property tree; a word of no concept.
- [x] Two property nodes for one field; types named in another order; no type on either side; both sides empty.
- [x] A loop in a property tree; a node under it that is no `Property`, or has no tapestryKey.
- [x] No Tapestry JSON, or an unreadable one, for the word, a JSON Schema node and a property node.
- [ ] **Not covered: a null value.** Two real words hold one. The checks pass it, and story 2 settles what its value node is (ADR, Consequences).
- [x] **By eye, at implementation (2026-12-21).** The built page over real answers from david.tapestry.ninja: the answer is 32 px and nothing else on the card is over 20 px; it reads well in light and dark, and holds at 760 px, the narrowest window the Explorer supports.
- [x] **On a real graph, before the review (2026-12-21).** The new code ran on the owner's Mac, its reads answered by david.tapestry.ninja, read-only. Over the 92 JSON Schemas, "It has a property tree" passes 92 times, and "Its property tree and it match" passes 45 times and fails 47 (44 differ, 3 have no section), as the ADR found. The property tree statement took 38 to 187 ms from the Mac, where an empty query takes 39 to 133. Seven words were read whole, in 17 to 22 statements each.

## Test infrastructure

- Node's built-in runner; no new tooling. The new suite is found by `test/helpers/discoverSuites.js`, so it needs no line in `test/registry.js`.
- Stack-free: `test/helpers/graphFake.js` and an LMDB in a temporary folder. No instance, no firmware install.

## How to run

Never the full `npm test` on the owner's Mac: its local instance is the agent-memory instance. Run the four suites one by one, with `curl` and `docker` stubbed and `BRAINSTORM_CONF_PATH` pointing at a dead address:

```
node test/operations/graph/check-reduction-readiness-verdict.test.js
node test/operations/graph/check-reduction-readiness.test.js
node test/tapestry-explorer-reduction-lib.test.js
node test/tapestry-explorer-node-reduction.test.js
```

## Verification

Red on 2026-12-21 over commit `02b891203`, each for a member, word or row that doesn't exist yet:

```
check-reduction-readiness-verdict: 0 passed, 14 failed
  red: RV1 RV2 RV3 RV4 RV5 RV6 RV7 RV8 RV9 RV10 RV11 RV12 RV13 RV14
check-reduction-readiness: 16 passed, 2 failed
  red: CR12 CR13
tapestry-explorer-reduction-lib: 8 passed, 8 failed
  red: RX1 RX2 RX11 RX12 RX13 RX14 RX15 RX16
tapestry-explorer-node-reduction: 13 passed, 6 failed
  red: RP6 RP7 RP16 RP17 RP18 RP19
tapestry-explorer-advanced: 11 passed, 0 failed
```

**The hand answers can be met.** A throwaway build outside the repository, kept out of this branch, passes all four suites. Breaking it 22 ways, one rule at a time, made at least one test fail each time: characters for bytes, lists walked, the install record kept, `json` tags read, an unjoined primary property counted, and so on.

**Green on 2026-12-21, with the implementation.** The new suite passes 14 of 14, step 1's 18 of 18, the Explorer's two 16 of 16 and 19 of 19, and `tapestry-explorer-advanced` 11 of 11. So do all 202 suites that name a file this change touches or a module it uses, each through the safe wrapper. `safe-to-merge-check` ran with the real `curl`, which it needs for its own server on 127.0.0.1. The full `npm test` wasn't run here; CI runs it on the pull request. The finished code was then broken 22 ways, one rule at a time, and the new suite caught each; an unbroken copy passed.

## Review round 1

Added on 2026-12-21, after round 1 asked for changes. The rules are ADR Amendment 2's.

| Finding | Tests |
|---|---|
| A stray set, superset, property or JSON Schema passes row 1 | RV15; RX12 |
| A section whose concept has no property tree passes row 2 | RV16 |
| Fields inside a list are compared | RV17 |
| The walk can use up the server's memory | RV21; RX13, RX15 |
| Very large data makes the read throw | RV22 |
| X294 can be untrue | RX1, RX13, RX15 |
| Rules no test held | RV18 (32 levels), RV19 (two concepts with one key), RV20 (a tapestryKey of `{}`) |

RV21's last cases and RV22 call `_reduction.js` directly, because a graph that large would make the suite slow. The two remaining findings are records, not rules: ADR Decision 5's count of statements, and the ledger row for `definition`.

Red before the fixes, over commit `57e0cff19`:

```
check-reduction-readiness-verdict: 17 passed, 5 failed
  red: RV15 RV16 RV17 RV21 RV22
tapestry-explorer-reduction-lib: 12 passed, 4 failed
  red: RX1 RX12 RX13 RX15
```

RV18, RV19 and RV20 passed at once: the code already did as they say. Breaking those three rules shows that they now hold it (below).

**Green on 2026-12-21, with the fixes:** 22 of 22 and 16 of 16. RV21's last case was changed after the red run. It used forty levels, which without the limit would hang the suite. It now uses sixteen and counts the places the walk looks at, so it fails instead.

**The fixed code was broken 48 ways, one rule at a time,** and the new suite caught each: round 1's 22 ways, fitted to the new code, and 26 for the rules above. An unbroken copy passed. On david.tapestry.ninja's real graph, read-only, the 92 JSON Schemas read as before the fixes: 45 match, 44 differ and 3 have no section.

## Review round 2 (ADR Amendment 2, points 2 and 3 as corrected)

Round 2 found that the rule for lists went too far, and that two concepts with one key shared only the top level of their trees. Two tests hold what it found:

| Finding | Tests |
|---|---|
| A field that may be an object or a list was treated as a list | RV23 (new) |
| A field inside an object that two trees hold was looked for in one of them | RV19 (extended) |

**Red on 2026-12-21, before the fixes:** 19 passed, 4 failed: RV19, RV21, RV22 and RV23. RV21 and RV22 failed only because their direct calls now give `dataRows` a list of trees.

**Green on 2026-12-21, with the fixes:** 23 of 23. Broken 56 ways, one rule at a time, the suite caught each, and an unbroken copy passed. On about 90,000 different random cases, the rules agree with the code from before round 1's fixes wherever no field is a list, and with a plain version written from the ADR where some are. david.tapestry.ninja's 92 JSON Schemas read as before.

## Review round 3 (ADR Amendment 2, points 2 and 4)

Round 3 passed, with four small points. One test, RV24 (new), holds the two that are about the code and its tests:

| Finding | Test |
|---|---|
| A property node that can't be read, held by two trees, counted twice | RV24: `chick` through the operation, and the rules alone |
| No test had two trees of which only one can't be checked | RV24: a tree that can't be read and one that is too large, each before and after a readable one |

**Red on 2026-12-21, before the fix:** 21 passed, 3 failed: RV21, RV22 and RV24. RV21 and RV22 failed only because a tree now gives the ids of its nodes that can't be read, where it gave their number.

**Green on 2026-12-21, with the fix:** 24 of 24. Of 70 ways to break the rules, one at a time, the suite caught 69. The other changes no answer: it forgets that an earlier section's tree was too large, and any later section that gets that far decides the row by itself. An unbroken copy passed. On about 38,600 different random cases with up to three trees and shared nodes, the outcome, the cause, the fields and the count all matched a plain version. david.tapestry.ninja's 92 JSON Schemas read as before.
