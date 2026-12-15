# Test Plan: Story 2 — `batch` takes `remove-relationship` steps

**Story:** `engineering-team/stories/tapestry-explorer-change/2-batch-remove-relationship.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0002-batch-remove-relationship.md`
**Date:** 2026-12-14

## Coverage map

The new handles are in `test/operations/graph/batch-remove-relationship.test.js` (BR); three handles of `test/operations/graph/batch.test.js` (GB) change to read three kinds. All run stack-free: BR1 to BR6, BR8 and BR9 over the batch suite's seed on `test/helpers/graphFake.js`, BR7 over `test/helpers/protectedGraph.js`'s world on the Cypher engine.

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 | BR1 a removal step answers what graph remove-relationship answers, and records its entry with batch | batch-remove-relationship | integration |
| AC2 | BR2 a move (make, remove, add) lands whole, an entry for each step, one batch id | batch-remove-relationship | integration |
| AC2 | BR3 a move whose addition is refused is refused with that step, and the removal is not kept | batch-remove-relationship | integration |
| AC2, AC4 | BR9 the refused batches wrote nothing | batch-remove-relationship | integration |
| AC3 | BR4 a removal step's from and to take a reference to a node an earlier step made | batch-remove-relationship | integration |
| AC3 | BR5 as on a removal step is refused bad-label, naming the step | batch-remove-relationship | integration |
| AC4 | BR6 unknown-node, undeclared-type and reserved-type are the single call's, plus step | batch-remove-relationship | integration |
| AC4 | BR7 an admin's removal out of a protected node is held as the single call is; the batch's ruling lets it through | batch-remove-relationship | integration |
| AC4 | GB18 the batch lists every code the step kinds list, at the step's status, each once | batch | integration |
| AC5 | BR8 a removal of nothing is already-gone, no entry, counted unchanged; the same move again changes nothing | batch-remove-relationship | integration |
| AC6 | BR10 the table, the words, the catalog's row and the CLI skill's line name the third kind | batch-remove-relationship | unit (declaration, docs) |
| AC6 | GB3 the table of kinds: each a loaded graph write of the batch's access | batch | unit |
| AC6 | GB4 any other op is step-not-allowed, naming every kind | batch | integration |

AC → handles: AC1 → BR1 · AC2 → BR2, BR3, BR9 · AC3 → BR4, BR5 · AC4 → BR6, BR7, BR9, GB18 · AC5 → BR8 · AC6 → BR10, GB3, GB4.

## Edge cases

- [x] The move's addition names a node made in the same batch, by a reference (BR2): the removal and the addition sit between a `create-element` and its use.
- [x] A batch that adds and then removes the same relationship (BR4) leaves the graph without it, with an entry for each step.
- [x] Added at review: a batch that adds, removes and adds the same relationship again (BR4) leaves it there once, with an entry for each step.
- [x] The refused move (BR3) comes before the move that succeeds in the same run, so BR2's removal answering `removed` shows the refused one kept nothing.
- [x] The batch's own `ruling` stands for a removal step that cites none (BR7), as ADR graph-operations-first-slice/0100 says of every step.
- Not covered: a removal step's transient error or EntityNotFound. The batch's retry is the same for every kind (GB32 to GB34, GB40, GB51) and runs no kind-specific code.

## Test infrastructure

- Node's built-in runner through `test/helpers/graphOpsSuite.js`. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- No live stack. Fixtures: `E.seedCreateElement` (rover, lucky, beagle, the relationship type concept), with OWNS declared and rover → lucky OWNS added by the real operations; `W.world()` (toy protected, teddy in toy, oak in shelf, CITES declared, toyRuling).

## How to run

```
node test/operations/graph/batch-remove-relationship.test.js
node test/operations/graph/batch.test.js
```

Both run in the gate as suites of their own (`test/registry.js`, `expand: 'operations'`).

## Verification

Before the code (2026-12-14, on `A12.3-batch-remove-relationship` at the ADR commit):

- `batch-remove-relationship.test.js`: BR1 to BR10 fail. BR1 to BR8 fail because a `remove-relationship` step is refused `step-not-allowed`; BR9 fails because those batches answered no data; BR10 fails because the table has no `remove-relationship` row.
- `batch.test.js`: 48 pass; GB3, GB4 and GB18 fail on their new expectation of a third kind.
