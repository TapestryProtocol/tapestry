# ADR 0002: `batch` takes `remove-relationship` steps

**Status:** Accepted
**Date:** 2026-12-14
**Story:** `engineering-team/stories/tapestry-explorer-change/2-batch-remove-relationship.md`
**Amends:** `engineering-team/decisions/graph-operations-first-slice/0079-graph-batch.md`, Decision 11 (the table of step kinds) and its Out of scope ("Other step kinds"), for this one kind. Every other decision of ADR 0079 stands.

## Context

`graph batch` (`src/operations/catalog/graph/batch.js`, ADR graph-operations-first-slice/0079) runs its steps in one transaction. Pass 1 (`_batch.js`'s `parseSteps` and `checkSteps`) checks every step before any statement. Pass 2 runs each step through `write.js`'s `writeStep` in the batch's transaction: the step's input check, its declared guards, the protected-concepts hold, its `apply` and its change entry, with `batch: { id, index }`. A step's refusal is the batch's, with `step`; nothing is kept.

The step kinds are `_batch.js`'s `KINDS` table, one row each: the declaration, and `made`, how to read the key of the node the step made, or `null` for a kind that makes none (ADR 0079 Decision 11). Everything else reads the table: `stepRefusals()` gathers each kind's refusals, one for each code, and fails at load on a code two kinds give at two statuses; `stepGuards()` lists each kind's rules once; `keyInputsOf()` reads which inputs take a tapestryKey, so a reference works there; `checkSteps` fails any batch with a step whose kind's loaded access differs from the batch's.

`graph remove-relationship` (`remove-relationship.js`) has the inputs `from`, `to` and `type`, the refusal `unknown-node` (409) and the rule `relationship-type-allowed`, all three the same as `add-relationship`'s. Its access is `owner-and-admins`, the batch's. It writes only inside its transaction and leaves nothing for after the answer. It answers `{ relationship, outcome: 'removed' | 'already-gone' }`, with a change only when it removed something. So it meets every rule Decision 11 sets for a kind.

The words that name the kinds are written out by hand in some places: `batch.js`'s summary, description and result description; `_batch.js`'s `BAD_LABEL.when` ("on a step that makes no node (add-relationship)") and its `kindsInWords()`, which joins the kinds with " and ", and so would read "create-element and add-relationship and remove-relationship".

## Options considered

**A. One row in `KINDS`, and the words (chosen).** `remove-relationship` becomes a kind with `made: null`. Its refusals, rule and key inputs reach the batch through the table, as Decision 11 says. The hand-written words change to name three kinds.

**B. A `move-relationship` step kind.** One step that removes and adds. Rejected: it is a new operation with its own refusals and entry, where the batch already gives the move all or nothing from two existing kinds, each with the single call's checks and entry. A12.10 needs no more.

## Decision

**1. The table.** `_batch.js`'s `KINDS` gains `'remove-relationship': { declaration: require('./remove-relationship'), made: null }`, after `add-relationship`. Nothing else in pass 1 or pass 2 changes: a removal step runs through `writeStep` as every step does.

**2. What follows from the table, unchanged in code.** Its refusals join the batch's (`unknown-node` is shared with the other two kinds, at 409; its rule's `undeclared-type` and `reserved-type` are already `add-relationship`'s); its rule is already listed; `from` and `to` take references; `as` on it is refused `bad-label`, since `made` is `null`; its change entry is the single call's, under `graph remove-relationship`, with `batch`. A removal that removes nothing answers `already-gone`, records no entry, and counts in `counts.unchanged`.

**3. The words.** `kindsInWords()` joins a list of kinds as English does: "create-element, add-relationship and remove-relationship". `BAD_LABEL.when` says "on a step that makes no node (add-relationship or remove-relationship)". `batch.js`'s summary reads "Run a list of create-element, add-relationship and remove-relationship steps in one transaction, all or nothing"; its description's first paragraph names the three kinds and says `from` and `to` of a removal step take a reference as an addition's do; the result's `data` description adds `graph remove-relationship`'s answer. No Loom task id goes into these words.

**4. The docs.** The catalog's §2 row for `batch` names the three kinds, and says a removal and an addition in one batch move one end of a relationship, all or nothing. The CLI skill's line for `graph batch` (`clients/cli/skill/SKILL.md`, "Many elements and relationships at once") names `remove-relationship` steps and the move.

## Consequences

- A12.10 moves one end of a relationship with one batch of two steps: `remove-relationship` (A, B) and `add-relationship` (A, C). Either both land, each with its entry and the batch's id, or neither does.
- The batch's refusal and rule lists, which `/docs` and the command's help print, gain nothing new: each code a removal step can meet is one the batch lists already. `unknown-node`'s `when` names three kinds.
- Each further kind is still one row and its tests.

## Implementation notes

- `src/operations/catalog/graph/_batch.js`: the row, `kindsInWords()`, `BAD_LABEL.when`, its header's table comment.
- `src/operations/catalog/graph/batch.js`: its header comment, `summary`, the description's first and second paragraphs, and the `data` description.
- `docs/GRAPH_OPERATIONS_CATALOG.md` (§2 `batch` row) and `clients/cli/skill/SKILL.md` (the `graph batch` line).
- Tests: a new suite, `test/operations/graph/batch-remove-relationship.test.js`, over the batch suite's seed (`createElementGraph.js` with OWNS declared and rover → lucky OWNS) and the protected suite's world (`protectedGraph.js`). In `batch.test.js`, GB3 (the kinds), GB4 (step-not-allowed names every kind) and GB18 (every kind's refusals listed) change to read the three kinds; ADR 0079's other handles stand.

## Out of scope

- Other step kinds.
- A step that moves a relationship (Option B).
- A relationship's properties across a move: `add-relationship` sets none (the story's Out of scope).
