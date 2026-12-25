# Test Plan: Story 2 — Node Status

**Story:** `engineering-team/stories/graph-health-overview/2-node-status.md`
**ADR:** `engineering-team/decisions/graph-health-overview/0002-node-status-one-read-for-the-rows-and-one-for-validation.md`
**Date:** 2026-12-24

## Coverage map

Four new suites: the read of the rows (NS, `test/operations/graph/list-node-status.test.js`), the read that validates (CV, `test/operations/graph/check-validation.test.js`), the words, counts and order (NL, `test/graph-node-status-lib.test.js`), and the drawn tab (NU, `test/graph-node-status.test.js`). PP1a and PP1c, in `test/tapestry-explorer-picture.test.js`, open it by its address in the whole page.

| Criterion | The reads | Words, counts and order | The drawn tab |
|---|---|---|---|
| AC1, the four checks | NS1, NS2, NS5, NS6 | NL1 to NL6 | NU2, PP1a |
| AC2, the table | NS3, NS4, NS5, NS7, NS8 | NL7, NL8, NL13 | NU2, NU10 |
| AC3, what validation checks | CV1 to CV3 | NL3, NL8 | NU1, NU2 |
| AC4, while it checks | — | NL4, NL11 | NU3 |
| AC5, buttons, sorting and filters | — | NL9, NL10, NL12 | NU4, NU5, and JU5 for the JSON Schemas table's count line |
| AC6, opening a node | — | — | NU6 |
| AC7, reading and failing | — | NL4 | NU7, NU8, PP1c |
| AC8, it changes nothing, and who sees it | NS9, CV5, CV6 | NL14 | NU9, PP1c |

NS10 and CV7 hold each read's shape, its command and its place in the catalog. CV8 holds the step the two validating reads share.

**Existing tests that change:**
- `graph-health-audit` JU5: the count line's new words.
- `tapestry-explorer-picture` PP1a and PP1c: Node Status is no placeholder for the whole graph, and still is for one tapestry.
- `tapestry-explorer-wiring` and `operations/catalog-counts`: the two new reads.
- `helpers/fulltextFake.js` and `helpers/graphFake.js` answer `SHOW CONSTRAINTS`.

## Names this plan fixes

- The words HA40 to HA54, in the lib suite's table. The Implementer adds them to the words file with the code (`tapestry-explorer-lib` W2).
- `src/lib/explorerNodeStatus.js` exports `wordKeys`, `statusOf` and `tableOf`; the lib suite's header says what each gives.
- `ui/src/pages/explorer/NodeStatus.jsx` takes `onReadStatus`. The four checks are the items of its one ordered list, each named in a heading.
- The operations' answers, as the ADR gives them. `list-node-status` sends at most 14 statements and `check-validation` 6.

## Edge cases

- [x] A person, a tag and a placeholder that a set holds are no orphans. An Atom and a value are neither orphans nor words.
- [x] A score card with both score card labels counts once.
- [x] A tapestryKey that is missing, empty or `{}`; one shared by a word and a tag; one shared by three words; no uniqueness rule in the database, on a small graph and on a large one.
- [x] More than 200 nodes with one key problem; more than 50,000 rows; more than 50,000 nodes but few rows.
- [x] The two copies of a JSON Schema differ, either way round, or the Tapestry LMDB has none, or it can't be used.
- [x] A word that fails one concept and can't be checked against another; two JSON Schemas on one concept; no Tapestry JSON; an unreadable one; a relationship record with and without a JSON document.
- [x] One of three requests fails while the others are still out; all three fail; the page is left meanwhile.
- [x] A node with no name, a concept with no name, and a node whose tapestryKey opens no page.
- [x] **By eye, at implementation:** light and dark; 1360 and 760 px. Done 2026-12-24 in Chromium, on the built app over the owner's real rows: checking, done, stopped and tried again. Nothing overflows the page at 760 px.
- [x] **On real graphs, before the review, read-only:** the numbers on the owner's instance beside those in the ADR, and the time each read takes on staging. (Results under Verification.)

## Test infrastructure

Node's built-in runner, `test/helpers/jsxRender.js`, `test/helpers/cypherEngine.js` and a new seed, `test/helpers/nodeStatusGraph.js`, with its answers worked out by hand. Two lines in `test/registry.js`. Stack-free: no instance and no firmware install.

## How to run

```
node test/operations/graph/list-node-status.test.js
node test/operations/graph/check-validation.test.js
node test/graph-node-status-lib.test.js
node test/graph-node-status.test.js
```

## Verification

Red on 2026-12-24, for the operations, the words, the module or the tab that doesn't exist yet:

```
operations: graph list-node-status: 0 passed, 10 failed
operations: graph check-validation: 0 passed, 8 failed
graph-node-status-lib: 0 passed, 14 failed
graph-node-status: 0 passed, 10 failed
graph-health-audit: 13 passed, 1 failed          red: JU5
tapestry-explorer-picture: 9 passed, 2 failed    red: PP1a PP1c
tapestry-explorer-wiring: 10 passed, 1 failed
operations: the catalog's counts: 14 passed, 1 failed
```

**They can be met.** A throwaway build outside the repository passes all eight.

**They notice faults.** The build was broken 41 ways, one at a time, and 40 are noticed. Two of those were missed at first, and the seed gained a tag with no tapestryKey that a set holds, and a JSON Schema on the concept atom. The one still missed gives two table rows the same React key, which the stand-in renderer doesn't see; NL14 holds that each row has an id of its own.

**What else the build turned red:** 153 suites were run over it, every Explorer suite among them. What failed is the Implementer's, with the code: `tapestry-explorer-lib` W2 (the words file) and `operations/help-matches-answers` HM23 (the CLI skill's table names each operation). One more read git's history, which a copy doesn't have. The full `npm test` was not run.

**On the real graphs, read-only,** the build's counting statements gave the ADR's numbers: 28,038 orphans on the owner's instance, 15 of them listed, and 15 listed on staging. One was slow on staging: looking for missing tapestryKeys in a single pass took 5 to 6 s. Counting the nodes that have one through the database's index, and taking that from the total, takes 1.5 s, so the build should do that.

**The build on the real graphs, 2026-12-24.** The branch's two operations ran in a container over each instance's graph, read-only, with the words' Tapestry JSON copied to a store of its own. The times include the network.

| | The owner's instance | Staging |
|---|---|---|
| Nodes | 31,309 | 3,898,217 |
| Words | 3,253 | 555 |
| Orphans, of them listed | 28,038, 15 | 3,897,662, 15 |
| Words that don't validate | 562 | 195 |
| Reduced | 1 | 0 |
| tapestryKeys missing, shared | 0, 0 | 0, 0 |
| `list-node-status` | 0.9 to 2.0 s, 679 KB | 3.5 to 4.2 s, 110 KB |
| `check-validation`, every word | 6.6 s in 33 requests | 2.9 s in 6 requests |

Missing tapestryKeys are now counted through the index, as said above. Nodes without the label TapestryNode are looked at one by one, and neither instance has any.

**Added at Implementation, 2026-12-24:** SW48, in `test/operations/graph/loops-sweep.test.js`. The first full run, on `7ee60d08`, failed on SW24 alone (14672 passed, 1 failed; gate record `20261224T231935Z-1884-0441`): each file that walks a class thread must be on the sweep's list, and this plan had left the new one out. Both operations are now listed, and SW48 calls them over a graph whose sets loop. The product code did not change.

**Green, 2026-12-25,** on `76c5d043`: `npm test` PASS, 14674 passed, 0 failed, 665 skipped, 813/813 suites (gate record `20261225T000541Z-31783-8fa7`).

**Added at the review, 2026-12-25:** NL15, NU11 and NU12, for its findings. NL9 and CV4 changed with ADR Amendment 1: the two choices that read validation wait while it runs, and a key that is no word's says `no-word`. Each fix was undone in turn, ten in all, and a test noticed each. In Chromium, over the owner's rows, `?choice=fails&page=3` kept its page and its rows until the end, then showed 51 to 75 of 562.
