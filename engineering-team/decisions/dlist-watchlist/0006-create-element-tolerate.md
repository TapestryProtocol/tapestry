# ADR 0006: `graph create-element --tolerate` — the write collects rules 7 and 10's findings as add-to-concept does, alone and as a step of `graph batch`

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/dlist-watchlist/6-create-element-tolerates-a-misfit.md`

## Context

Story dlist-watchlist #6 asks for `tolerate` on `graph create-element` and on its step in `graph batch`, the same way `graph add-to-concept` has it (story 1, ADR 0001). ADR 0001 left create-element strict, by the owner's choice of 2026-12-05, and named the trade (Decision; Out of scope). On 2026-12-15 the owner reversed that part of the trade for create-element: a rebuild of a brain from its export met 88 elements that don't fit their concepts' schemas, and every batch holding one was refused whole.

ADR 0001 built tolerance from shared pieces in `_schemas.js` (`tolerateFindings`, `TOLERATED_ITEM`, the `wayOn` option of `checkElements` and `checkRule`) and in `_memberships.js` (`say.toleratedNote`), which update-node reuses (ADR 0002 Decision 8). create-element already runs both rules on the JSON it builds, at step 8 of its write.

## Options considered

### Option A — A `tolerate` input on create-element; step 8 collects the two rules' findings, as add-to-concept's does (chosen)

- **Pros:** the same pieces, the same answer shape, the same change, so a reader of one write's tolerate knows the other's. `graph batch` checks a step's inputs against its operation's declaration and runs the operation's own write, so the batch step takes `tolerate` with no change to batch. `graph adopt`, which calls create-element's write with no `tolerate`, is unchanged.
- **Cons:** create-element's strictness, which ADR 0001 kept, now depends on a default.

### Option B — Tolerance in `graph batch` alone

A batch-level `tolerate` that sets aside its create-element steps' misfits.

- **Cons:** a single call couldn't do what a batch step does, and a batch's flag would change what its steps do. The owner asked for both.

## Decision

We chose **Option A**.

### Decisions

1. **The input.** `tolerate`, a boolean, `false` by default, not required, worded as add-to-concept's. `repeatKey` stays `concept` and `name`: a tolerated element, made again, is `already-exists`, and checks no fields, as any repeat does.
2. **What it lets through.** Only the two misfits: `invalid-fields` (rule 7) and `value-not-allowed` (rule 10). `tolerateFindings` throws any other finding (`no-schema`), and every refusal before step 8 runs as before.
3. **Without it.** Each of the two refusals ends with a sentence naming `tolerate` as the way on, through the `wayOn` option, which adds it only when every finding named is one tolerate lets through. The sentence says "makes the element", where add-to-concept's says "adds the node", so it is create-element's own. `invalid-fields` keeps its `input` (story graph-operations-first-slice #67, AC3).
4. **The answer.** `tolerated`, required, each item `TOLERATED_ITEM`, rule 7's first: empty on a repeat, for an element that fits, and without `tolerate`. The note adds `toleratedNote` with the verb "made".
5. **The entry.** One `misfit-tolerated` change for each misfit, after `element-created` and the marks' changes, with `node`, `concept`, `rule` and `problems`, the shape add-to-concept records.
6. **`graph batch`.** No change: its create-element step takes `tolerate` from the declaration, and its `data` is create-element's answer, `tolerated` included.
7. **The docs.** The description gains a paragraph on `tolerate`, naming both rules, `tolerated`, `graph history` and `graph list-misfits`, as add-to-concept's does. BIBLE §10's *Intentional Violations* and the catalog's create-element row name it. The rulebook's rules 7 and 10 are the rulebook owner's to change, and wait on that (story, Out of scope).

## Consequences

- A rebuild or an import can make a misfit with one call, or in a batch, and find it later with `graph list-misfits` and `graph history`.
- The rulebook's rules 7 and 10 name add-to-concept and update-node as the writes whose tolerated misfits are reported. Until the rulebook owner adds create-element, the rulebook understates where tolerated misfits come from.
