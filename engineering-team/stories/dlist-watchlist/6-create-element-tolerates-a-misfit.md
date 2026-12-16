# Story 6: `graph create-element` tolerates a misfit, alone and as a step of `graph batch`

**Status:** In review
**Created:** 2026-12-15
**Type:** Feature

## Background

Story 1 gave `graph add-to-concept` an input, `tolerate`: with it, a node whose JSON doesn't fit the concept's schema (`invalid-fields`) or holds a value an enumerated field doesn't allow (`value-not-allowed`) is added anyway, every problem listed in `tolerated` and recorded as a `misfit-tolerated` change. Story 2 gave `graph update-node` the same input. Story 1 kept `graph create-element` strict, at the owner's choice of 2026-12-05 (story 1, Out of scope; ADR 0001, Option B).

A rebuild of a whole brain from its export, on 2026-12-15, met the other side of that choice. The rebuild makes each element with `graph create-element`, a hundred at a time in `graph batch`. The export held 88 elements whose JSON doesn't fit their concepts' schemas today: they were made before a schema grew a required field, or they came in by import, which the rulebook reports and never refuses (D15). Since create-element refused each one, every batch holding one was refused whole, and each misfit had to be made alone and then left out. The memberships and links of the elements left out were lost with them.

On 2026-12-15 the owner ruled that the rebuild carries those misfits over as they are, with `tolerate`, and lists them in its record, and that create-element and its step in `graph batch` take `tolerate` the same way add-to-concept does. Four facts shape this story:

- **create-element runs the same two rules.** Before anything is written, it checks the element's JSON against the concept's JSON Schema (rule 7, `element-fits-schema`), then each enumerated field (rule 10, `enumerated-value-allowed`), the same pieces add-to-concept runs (`_schemas.js`).
- **A batch step is the operation's own call.** `graph batch` checks each step's inputs against its operation's declaration and runs the step's own write, so an input create-element declares is an input its batch step takes.
- **adopt's first path relies on a strict create-element.** `graph adopt` calls create-element's write with no `tolerate` and, on a misfit, falls back to its item path. A default of `false` leaves that as it is.
- **The rest is in place.** `graph list-misfits` lists a concept's elements that don't fit, and `graph update-node --tolerate` fills them in a step at a time.

## User-facing description

As the owner, or an admin agent working for him, I want to make an element even when its JSON doesn't fit the concept's schema, when I say so, alone or as a step of a batch, with every problem recorded, so that a rebuild or an import can carry a graph's misfits over as they are and fix them later.

As the same person, I want the call to refuse a misfit as it does today when I don't say so, so that no one makes a misfit by accident.

## Acceptance criteria

- [ ] **AC1 — A misfit is made when tolerated.** Given the owner or an admin is signed in, when they call `POST /api/tapestry/graph/create-element` with `concept`, `name` and `tolerate: true`, and the element's JSON doesn't fit the concept's schema (`invalid-fields`), or holds an enumerated value that isn't allowed (`value-not-allowed`), or both, then the element is made as one that fits is. No value is made up for a field left out. The answer has `outcome: created`, lists every problem in `tolerated` as add-to-concept's answer lists them, and its verdict for the concept says the element doesn't fit.
- [ ] **AC2 — A step of `graph batch` takes it.** A `create-element` step whose inputs hold `tolerate: true` makes a misfit as AC1 does, and the step's `data` lists what was tolerated. The same batch without it is refused whole, at that step, and writes nothing.
- [ ] **AC3 — Nothing else changes.**
  - Without `tolerate`, or with `tolerate: false`, a misfit is refused as today: nothing is made, no entry is recorded, and the refusal still names the input that mends it. It also says that `tolerate` makes the element anyway.
  - With `tolerate: true`, an element that fits is made as today, and `tolerated` is empty.
  - `tolerate` never lets through any other refusal: `no-schema`, `bad-fields`, `made-elsewhere`, and a `tolerate` that isn't a boolean among them.
  - A tolerated element, made again, is `already-exists`, as any repeat is: nothing changes, nothing is recorded, `tolerated` is empty.
  - `graph adopt`, which calls create-element with no `tolerate`, works as before.
- [ ] **AC4 — Findable later.** The change entry of a tolerated create records a `misfit-tolerated` change for each misfit, with the same problems as the answer. `graph history`, asked by the concept or by the element, finds it.
- [ ] **AC5 — Written down, and reaching agents.** The operation's `/docs` entry and its listing for agents describe `tolerate`, both made from its declaration. `tapestry graph create-element … --tolerate true` works with no sign-in from a shell inside the instance, and through the external CLI, which reads the listing. BIBLE §10's *Intentional Violations* and the catalog's create-element row name it.

## Concepts touched

None changes its definition. Any concept, through its header, superset and JSON schema (read): the concept a tolerated element is made in.

## Out of scope

- **The rulebook's text.** Rules 7 and 10 in `docs/GRAPH_RULES.md`, and firmware's copies of them, name add-to-concept's and update-node's `tolerate` as the writes whose misfits are reported, not refused. Adding create-element there is the rulebook owner's call, and waits on it.
- **`tolerate` on create-set and the property operations.** They stay strict.
- **Tolerating a concept with no readable schema** (`no-schema`). That is the concept to fix.

## Open questions

None open. Answered by the owner on 2026-12-15: create-element and its batch step take `tolerate` the same way add-to-concept does.

## Linked artifacts
- ADR: `engineering-team/decisions/dlist-watchlist/0006-create-element-tolerate.md`
- Test plan: `engineering-team/stories/dlist-watchlist/6-create-element-tolerates-a-misfit.test-plan.md`
