# ADR 0140: `create-concept` and `link-set` are steps of `graph batch`

**Status:** Proposed
**Date:** 2026-12-31
**Story:** `engineering-team/stories/graph-operations-first-slice/140-a-batch-makes-and-places-a-concept.md`
**Builds on:** ADR graph-operations-first-slice/0079 (graph batch), 0016 and 0132 (create-concept), 0028, 0101 and 0102 (link-set and unlink-set), 0027 (create-set)
**Read at:** staging 4057e887

## Context

1. `KINDS` in `_batch.js` is a table: a row is a declaration and `made`, which reads the key of the node the step made. Both operations are writes for the owner and admins, and neither refuses a code another kind refuses at a different status.
2. A new concept has two keys a builder uses next: its header, which `create-element` takes, and its superset, which `link-set` takes. A label names one key.
3. A whole `create-concept` answer is about 5,000 characters. Most of it is keys of nodes a builder never names, and the change entry.
4. `create-concept` builds thirteen entries of the Tapestry LMDB after its commit. The last is *property*'s superset, whose entry names every property on the instance.

## Decisions

### Decision 1. Two rows
`create-concept`, whose label names the concept's header, and `link-set`, which takes no label. Every step still runs through `writeStep`, so nothing about guards, protected concepts or change entries is new.

### Decision 2. A concept header stands for its superset in `link-set` and `unlink-set`

- **A. The batch turns a label into the header or the superset, by the input it is in.** No change to `link-set`. But a label would then name two nodes, `labels` in the answer could give only one, and a concept already there would still need its superset looked up.
- **B. Two labels a step.** Every caller must know which to use where.
- **C. `link-set` takes a header for its superset (chosen).** One key for a concept, in a batch or out of one. It changes story 28's AC3, which refused a header and named the superset to pass. `unlink-set` takes one too, since its words say the same `set` and `parent` take a link out again.

The answer's `link` and the change entry name the superset, the node the link is on. The lock is taken on the node given, as before, then on the superset, and the ends are read again under it. A header with no superset is refused `not-a-set` or `not-a-parent`.

`create-set` still refuses a header as `parent`. The owner settled that on 2026-11-16 (story 27, open question 3), and it isn't a step. So ADR 0027 Decision 4's rule, that the two read a parent alike, has one exception.

### Decision 3. A `create-concept` step answers less than its own call
A row may have `short`, run after the commit's work. For `create-concept` it keeps `outcome`, `concept` (`conceptHeader`, `nodes.superset`, `names`, `slug`, `key`, `firmware`), `differs`, `similar` (each entry's `concept`, `names`, `own`, `firmware`, `match`), `moreSimilar`, `note` on `already-exists`, `cacheOutOfDate` and `cacheNotRebuilt`. Each is at the path the single call has it, so one reader reads both. This departs from ADR 0079 Decision 7, that a step answers what its call answers; the kinds it was written for are as they were.

An input that asks for the short form was left out: a caller who doesn't know of it would pay for the long one.

### Decision 4. A node several steps owe is built once
A row may have `sharesRefresh`. A node on several such steps' `cacheNotRebuilt` is left to the last of them. Every step is committed by then, so one refresh is right for all. If it fails, the node goes back on each step's list.

### Decision 5. A number to aim for, and no new cap
The words say about 25 concepts a call, fewer on a small instance. The cap stays 500 steps. See "Measured".

## Consequences

- A batch that makes concepts holds the lock on the concept-header concept until it commits, so another `create-concept` waits for the whole batch. A `link-set` step may then wait on a set another write holds while that write waits for a concept: Neo4j ends one of the two, and the driver runs it again, as ADR 0079 Decision 10 describes.
- `create-concept`'s advice is to read `similar` before writing anything else. A batch doesn't stop there, so the words say to look the names up first and to read `similar` after.
- **Firmware reinstall required?** No.

## Measured

On 2026-12-31, on two throwaway instances of this branch, 4 GB each, on a busy machine, one run each:

| | Firmware v2 | Firmware v1 |
|---|---|---|
| 10 concepts, 9 of them placed: 19 single calls | 4.9 s, 38,079 characters answered | 3.2 s, 46,071 |
| the same in one batch | 1.3 s, 11,988 | 1.4 s, 14,466 |
| 25 concepts placed, and an element (50 steps) | 3.9 s, 36,300 | 3.5 s, 44,461 |
| 100 concepts placed, and an element (200 steps) | 13.6 s, 155,783 | 13.3 s, 191,619 |

A repeat changed nothing. A batch whose last step was refused left nothing. Two batches at once, each placing concepts under the other's, beside a single link between those two, all landed. No broken end on v2, and no rule names a concept made here on either. On a hosted instance a call's fixed cost is larger, so the saving should be too; that wasn't measured.
