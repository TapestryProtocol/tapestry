# Test Plan: Story 2 of tapestry-explorer-validation: "Check every word" meets its 4 s bound

**Story:** `engineering-team/stories/tapestry-explorer-validation/2-check-every-word-meets-its-bound.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md`, Amendment 3 (Decisions 9 and 10), with ADR `tapestry-explorer-read/0007` Amendment 4
**Date:** 2026-12-21

The change is in one module, `_check.js`, that five reads share. The tests join the two suites that already hold its rules, so no suite is registered:
- `test/operations/graph/check-nodes.test.js` (CN12 to CN14, new): what "Check every word" sends, whole.
- `test/operations/graph/check-elements.test.js` (CE14, changed; CE16 to CE21, new): the check itself, one JSON Schema at a time.

Every test is stack-free. No test times anything: the reads and compiles are counted, and the times are measured apart (criterion 4).

## Coverage map

| Criterion | Test | What it holds | Now |
|---|---|---|---|
| 1. Each JSON Schema is worked out once | CN12 | 101 JSON Schemas in use, every word, 100 a call. Round 1 reads and compiles each once. Round 2 reads and compiles none. Round 3, after a change, works out only what changed. | fails |
| 1 | CE14 (changed) | One text, checked twice or under two nodes, is read once and compiled once. | fails |
| 1 | CE18 | A JSON Schema that doesn't compile is read once and compiled once, too. | fails |
| 1, the work a later check is spared | CE20 (review round 1) | Once a json tag has been met, a check by it that passes parses no JSON and writes none. | passes |
| 2. The marks do not change | CN13 | Every word has its hand answer, in round 1 and again in round 2, for all five kinds: passes, fails, no Tapestry JSON, Tapestry JSON that can't be read, JSON Schema that can't be used. Round 2's entries are round 1's, field for field. | passes |
| 2 | CE17 | A problem names the JSON Schema node and concept it was read for, and never another's. | passes |
| 2, on the word page | `check-node.test.js` CK1 to CK22, unchanged | The word page's checks, by hand. | passes |
| 2, in the Elements table and on the Nodes tab | CE12 and CN4, unchanged | Both give the word page's checks. | passes |
| 3. A changed JSON Schema counts at once | CN14 | After a json tag, a store entry a json tag names, and a word's Tapestry JSON change, the next round's marks follow each. Every other entry is as it was. | passes |
| 3 | CE19 | An LMDB reference follows the store at every check, the tag the same. | passes |
| 3 | CE21 (review round 1) | A long json tag changed in one letter, its length the same, at its start, its middle or its end, is checked as it is. | passes |
| 3, its limit | CE14 (changed), CE16 | 256 are held, by the text and by the schema's own JSON, and the least recently used goes. | fails |
| 3, nothing kept about a word or in the store | CN14 (the changed word) and CN8, unchanged | A changed word gives a new mark. The store and the graph are the same after every call. | passes |
| 4. It meets the bound on the owner's instance | no test | Read by hand (below). | open |

**Why CN13, CN14, CE17 and CE19 pass today.** Today's code works every JSON Schema out again, so it can't give a stale mark. These four hold what remembering a JSON Schema could break. "Verification" shows a wrong build that each of them catches.

## Criterion 4, by hand (ADR Decision 10)

1. **Before Review,** the Implementer runs the story's measure on the finished code: `tmp/explorer-nodes-validation/speed/bench5.js` in the main checkout, with its in-memory changes taken out. It must show 67 compiles in the first full check and none in the next, and the same hash over every answer as staging's code gives.
2. **After the merge,** once david.tapestry.ninja has taken the code in its nightly update, "Check every word" is pressed twice there, signed in. Each press is held to 4 s, and the counts must add up to its words. This needs the owner's yes each time.

## Edge cases

- [x] More JSON Schemas in one check than the old limit, and than the owner's 67: CN12.
- [x] Past the new limit: the answers are the same, worked out again: CE14, CE16.
- [x] A JSON Schema node with no json tag, torn JSON, a list, or a jsonSchema section that is a list: CE17, CN13. These are read for each check, as today, so CN12 leaves them out of its count.
- [x] An LMDB reference with no entry, whose entry is put later: CE19.
- [x] A check that changes the JSON Schema it was given: CN13's second round.
- [x] The older-schema test reads firmware's own `word` schema for each failing word, as today (the ADR's "Left as it is"). CN12 counts the graph's json tags only.
- **Calls at the same time.** The page sends three at once. A check runs from start to end with no `await`, so two calls can't meet inside one. No test is written for it.

## Names this plan fixes

None. The tests reach the check through what exists: `checkOf`, `validatorFor`, `check-nodes`' `run`, and `_schemas.js`'s `readSchema` and `validatorOf`, which they count. The count needs `_check.js` to go on taking those two from `_schemas.js`, as the ADR says.

## Changed and added files

- `test/operations/graph/check-elements.test.js`: CE14's limit is 256, not 32 (ADR `tapestry-explorer-read/0007` Amendment 4), and it counts reads beside compiles. CE16 to CE19 are new, and CE20 and CE21 came at review round 1's fixes.
- `test/operations/graph/check-nodes.test.js`: CN12 to CN14 are new. CN1 to CN11 are as they were.
- `test/helpers/nodeMarksSeeds.js`: `addKinds`, `addReferredKind` and `kindSchema`, for a seed with more JSON Schemas than the owner's. The seeds the other suites use are as they were.

## Test infrastructure

- **Framework:** the repo's own runner. The two suites run under `test/operations.test.js`.
- **The graph:** `test/helpers/marksGraph.js`'s seed with 81 concepts added, on `test/helpers/cypherEngine.js`. No live graph, no firmware install, no Concept Graph API.
- **The store:** a Tapestry LMDB of the run's own.
- **CN12 to CN14 share one child,** so one server's memory is what they judge.

## How to run

One suite at a time:

```
node test/operations/graph/check-nodes.test.js
node test/operations/graph/check-elements.test.js
```

On the owner's Mac, only through the safe wrapper with an empty HOME, since the local stack is a live instance. Never the full `npm test` there.

## Verification

Confirmed on 2026-12-21 at commit `ec0ecafb4`, with the tests in the working tree. Four tests fail, each for what the code does today:

```
operations: graph check-nodes: 13 passed, 1 failed, 0 skipped
  FAIL  CN12  round 1 reads each JSON Schema's text once; read more than once: 87 (… concept of words: 10 …)
              round 2 reads no JSON Schema's text again; read: 100
              round 2 compiles none; compiled: 102
              round 3 reads the one changed json tag, once; got 100
              round 3 compiles the two changed JSON Schemas …, each once; got 102

operations: graph check-elements: 16 passed, 3 failed, 0 skipped
  FAIL  CE14  step 2: the same text checked twice …, so 0 read(s) and 0 compile(s); got [[1,0]]
              step 6: the first text, after 255 other texts, is still held …; got [[1,1]]
  FAIL  CE16  the first schema's is the same after 255 others: false …, want true, true, false
  FAIL  CE18  one read and one compile at the first check, none after; got [[1,1],[1,0],[1,0],[1,0]]
```

`check-node` (22) and `check-reduction-readiness` (18) pass, unchanged.

**The tests can pass, and they catch wrong builds.** Each build below was made in a throwaway copy of the repo and the two suites run on it. None is in this branch.

| Build | Fails |
|---|---|
| Decision 9 as written | none: 19 and 14 pass |
| Only the limit raised to 256 | CE14, CE18, CN12 |
| An LMDB reference remembered by its text | CE19, CN12, CN14 |
| A text that can't be read remembered with its problem | CE17 |
| A schema that doesn't compile remembered with the node's name in its problem | CE17 |
| Remembered by the JSON Schema node, not the text | CE14, CE18, CN12, CN14 |
| No limit | CE14 |
| The first put in dropped, not the least recently used | CE14 |
| A limit of 255 | CE14 |
| `validatorFor`'s limit left at 32 | CE16, CN12 |
| A mark remembered | CE14, CE19, CN12, CN14 |
| A check that changes the remembered schema | CE6, CE7, CE10, CE12, CN2, CN4, CN6, CN12, CN13, CN14 |

**Review round 1's fixes, 2026-12-21.** The review found two wrong builds that passed every test, and one word with no hand answer. CE20 and CE21 are new, CN13 now has an answer for all 186 words and fails if one is missing, and the two suites run again on throwaway copies:

| Build | Fails |
|---|---|
| The code as committed (`972be5be0`) | none: 21 and 14 pass |
| The schema remembered, but `validatorFor` called for every check | CE20 |
| Remembered by the text's first 200 characters and its length | CE21 |
| By its last 200 and its length | CE21 |
| By its first 2,000, its last 2,000 and its length | CE21 |
| The code before the story (`37a9cbfce`) | CE14, CE16, CE18, CE20, CN12 |

**Review round 2's fix, 2026-12-21.** CE21 passed its four long tags as one command argument, which Linux refuses at 131,072 bytes and this Mac does not. The child now reads them from a file, and `checkChild` fails, on any machine, on a script that long. Both suites pass with Linux's limit stood in for, and each build above still fails the same tests.
