# Story 2: `batch` takes `remove-relationship` steps

**Status:** Done
**Created:** 2026-12-14
**Type:** Feature
**Loom:** A12.3 (https://loom.brainstorm.world/t/A12.3)

## Background

`graph batch` runs a list of steps in one transaction: all of them, or none. Each step goes through its own operation's input check, guards and write, and records the change entry its own call would, with `batch: { id, index }` beside it (story graph-operations-first-slice #79, ADR graph-operations-first-slice/0079). Its step kinds are a table in `src/operations/catalog/graph/_batch.js`, and today it holds two: `create-element` and `add-relationship`. ADR 0079 left other kinds out of scope and said how to add one: a row in the table and its tests (Decision 11).

The Explorer's Phase 2 needs a third. Moving one end of a relationship is a removal and an addition. Run as two calls, a failure between them leaves the relationship removed and its replacement not made. Run as one batch, the move happens whole or not at all. Loom A12.10, "Add and remove a relationship, and move one of its ends", waits on this story.

## User-facing description

As the owner or an admin of an instance, I want a batch to remove a relationship as one of its steps, so that I, or the Explorer, can move one end of a relationship in one call that never stops halfway.

## Acceptance criteria

- [ ] **AC1 (a removal step runs as its own call does).** Given a relationship from one node to another of a type the graph allows, when a batch has the step `{ op: "remove-relationship", inputs: { from, to, type } }`, then the step answers what `graph remove-relationship` answers (`relationship`, `outcome: "removed"`), the relationship is gone, and the step records the change entry the single call would record, under `graph remove-relationship`, with `batch: { id, index }`.
- [ ] **AC2 (a move, all or nothing).** Given a relationship from A to B, when a batch removes it and adds the same type from A to C, then afterwards the graph has A to C and not A to B, with one entry for each step. When the addition is refused (for example, C names no node), then the batch is refused with the addition's refusal and its `step`, and A to B is still there: nothing is written, the removal included.
- [ ] **AC3 (references).** A removal step's `from` and `to` take a reference (`{ ref: "<label>" }`) to a node an earlier `create-element` step made, as an `add-relationship` step's do. A removal step makes no node, so it takes no label: `as` on it is refused `bad-label`.
- [ ] **AC4 (its refusals and guards are the single call's).** A removal step is refused as `graph remove-relationship` would refuse it, with `step` added: a key that names no node (`unknown-node`), and a type its rule refuses (`relationship-type-allowed`: an undeclared type, or one reserved for another operation or the import). It holds an admin's write on a protected concept as the single call does. The batch's list of refusals and rules gains remove-relationship's, each code once.
- [ ] **AC5 (repeat safety).** A removal step for a relationship that isn't there answers `outcome: "already-gone"`, changes nothing and records no entry, as the single call does; the batch's `counts` count it unchanged. The same batch sent twice changes nothing the second time.
- [ ] **AC6 (it is declared and documented).** The batch's summary, description, result description and `step-not-allowed` refusal name the three kinds; `bad-label`'s says a removal step takes no label. `/docs`, the catalog's §2 row for `batch` (`docs/GRAPH_OPERATIONS_CATALOG.md`) and the CLI skill's line for `graph batch` (`clients/cli/skill/SKILL.md`) name `remove-relationship` steps.

## Concepts touched

None: this story adds a step kind to one graph operation. A removal step reads and writes what `graph remove-relationship` reads and writes.

## Out of scope

- **Other step kinds** (`delete-node`, `add-to-concept`, a property's change). Each waits on a screen that needs it.
- **Keeping a relationship's properties when one of its ends moves.** `add-relationship` sets none, so the relationship a move makes is bare. One made by `add-relationship` has none to lose, but an older path may have set some on a relationship of the same type; A12.10 decides what its screen says about one that has them.
- **A dry run of a batch.** ADR 0079 left it out; this story doesn't add one.
- **The Explorer's move screen.** Loom A12.10 builds it on this.

## Open questions

None.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestry-explorer-change/0002-batch-remove-relationship.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/2-batch-remove-relationship.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/2-batch-remove-relationship.md`
