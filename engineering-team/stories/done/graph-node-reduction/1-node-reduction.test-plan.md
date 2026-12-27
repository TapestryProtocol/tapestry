# Test Plan: Story 1 — Node Reduction

**Story:** `engineering-team/stories/graph-node-reduction/1-node-reduction.md`
**ADR:** `engineering-team/decisions/graph-node-reduction/0001-one-set-of-rules-a-hundred-words-at-a-time.md`
**Date:** 2026-12-26

## Coverage map

Three new suites: the read (RS, `test/operations/graph/check-reduction-states.test.js`), the words, counts and order (RL, `test/graph-node-reduction-lib.test.js`), and the drawn tab (RU, `test/graph-node-reduction.test.js`). PP1a and PP1c, in `test/tapestry-explorer-picture.test.js`, open it by its address in the whole page.

| Criterion | The read | Words, counts and order | The drawn tab |
|---|---|---|---|
| AC1, four states | RS1 | RL1, RL2 | RU1, RU2 |
| AC2, the same answer as the word's own tab | RS2, RS10 | — | — |
| AC3, what is in the way | RS3, RS4 | RL4, RL9 | RU2, RU3 |
| AC4, the table | RS5 | RL5 | RU2 |
| AC5, out of date | RS5 | RL3 | RU2, RU3 |
| AC6, the link to the picture | — | RL6 | RU4 |
| AC7, finding words | — | RL7 to RL9, RL13 | RU5, RU6 |
| AC8, while it checks | — | RL10 | RU7, RU8, RU12 |
| AC9, how long it takes | RS6 | — | RU1; timed on the owner's instance before the review |
| AC10, failing | — | RL10 | RU9, RU10, PP1c |
| AC11, what stays | RS7 | RL12 | RU11, PP1c; Node Status and the Overview by their own suites, unchanged |

RS8 and RS9 hold the read's inputs, who may call it, its shape, its command and its place in the catalog.

**Existing tests that change:**
- `tapestry-explorer-picture` PP1a and PP1c: Node Reduction is no placeholder for the whole graph, and still is for one tapestry.
- `tapestry-explorer-wiring` and `operations/catalog-counts`: the new read.
- `operations/graph/loops-sweep`: SW50 calls the new read over a graph whose sets loop, and SW24 lists it.
- `check-reduction-readiness` and `check-reduction-readiness-verdict` export their seeds. No test in them changes.

## Names this plan fixes

- The words HA57 to HA74, in the lib suite's table. The Implementer adds them to the words file with the code (`tapestry-explorer-lib` W2).
- `src/operations/catalog/graph/_reductionState.js` exports `stateOf` and `REASONS`. `src/lib/explorerNodeReduction.js` exports `reductionOf`, `reasonWords` and `tableOf`. The suites' headers say what each gives.
- `ui/src/pages/explorer/NodeReduction.jsx` takes `onReadStatus`. "What is in the way" is a table named by its heading, and the four states are the items of the one list outside the tables.
- A table's second filter is `also`, in the spec, the view and the address.
- `check-reduction-states` sends at most 12 statements, and a few more for each word that has Atoms.

**Settled here:**
- The mockup's words stand, with one change: out of date reads "no longer match its data or its JSON Schemas", because AC5 counts either. The mockup said "its data" alone.
- Seven reasons don't occur on the owner's instance, so the mockup didn't show them. Their words are the last seven of HA64 to HA66.
- "The rest of a row opens the word's own tab" (AC6) is its name's link, as in every Explorer table (ADR Decision 4). A row takes no press.

## Edge cases

- [x] A word with Atoms that would not be ready today is still reduced.
- [x] A part of a concept known by its label, by its relationship, or by both.
- [x] A word whose Tapestry JSON is missing, unreadable, or gone since it was reduced.
- [x] A JSON Schema with no Tapestry JSON, one that doesn't compile, one that fails its own, and one with none to check it.
- [x] A row that waits for another gives no reason of its own; every word that isn't ready has one.
- [x] More than three names; a concept with no name; one reason from two JSON Schemas of one concept.
- [x] The same key twice; a key that is no word's; a word with no tapestryKey, or one too long to send; two words with one tapestryKey.
- [x] An address that asks for a state, a reason or a page, opened while the words are checked.
- [x] One of three requests fails while others are out; the page is left meanwhile.
- [x] No words; more than 50,000.
- [x] **By eye, at implementation:** light and dark, 1360 and 760 px, beside the mockup. Done 2026-12-26 in Chromium, on the built app over the owner's real rows: checking, done, stopped and tried again. (Results under Verification.)
- [x] **On the owner's instance, before the review, read-only:** the time for every word (AC9), and the answers beside each word's own tab. (Results under Verification.)

## Test infrastructure

Node's built-in runner, `test/helpers/jsxRender.js`, `test/helpers/cypherEngine.js`, and the graphs of three existing suites, 129 words in all, so the new read is held to the same cases as the old one. Two lines in `test/registry.js`. Stack-free: no instance and no firmware install.

## How to run

```
node test/operations/graph/check-reduction-states.test.js
node test/graph-node-reduction-lib.test.js
node test/graph-node-reduction.test.js
```

## Verification

Red on 2026-12-26, for the operation, the words, the module, the table's filter or the tab that doesn't exist yet:

```
operations: graph check-reduction-states: 0 passed, 10 failed
graph-node-reduction-lib: 0 passed, 13 failed
graph-node-reduction: 0 passed, 13 failed
tapestry-explorer-picture: 9 passed, 2 failed         red: PP1a PP1c
tapestry-explorer-wiring: 10 passed, 1 failed         red: S4
operations: the catalog's counts: 14 passed, 1 failed red: CC7
operations: loops-sweep: 48 passed, 2 failed          red: SW24 SW50
```

**They can be met.** A throwaway build outside the repository passes all of them, and every other Explorer and graph-health suite with them.

**They notice faults.** The build was broken 46 ways, one at a time, and 42 are noticed. One of those was missed at first, and is noticed since four parts of a concept that no label names became words of the first graph. The four still missed change no answer: a json tag's row that this read doesn't report, a store that only saves time, a sort that an earlier step already does, and which concept a part belongs to, which this answer doesn't give.

The full `npm test` was not run in this phase.

**The build on the owner's graph, 2026-12-26, read-only.** The branch's operation ran in a container over david.tapestry.ninja, with the words' Tapestry JSON copied to a store of its own.

- All 3,253 words in 11.7 s: 33 requests, three at once, median 0.9 s, slowest 1.9 s, 331 statements. AC9 allows 30 s.
- 1 reduced, 48 ready, 1,696 not ready, 1,508 parts. Every state is the one `check-reduction-readiness` gave that word on 2026-12-25, and every word not ready has a reason.
- In Chromium, `?choice=not-ready&also=list&page=3` kept its page while the words were checked, then showed 51 to 75 of 1,184. The tests can't see looks, and the first drawing had names run into the text under them, a small headline and two wrong colours. These now match the mockup, and nothing overflows at 760 px.
