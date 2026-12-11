# Story 79: `graph batch` runs a list of element and relationship writes in one transaction

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

## Background

An agent that builds a graph through the operations makes one call for each element and one for each link. On a hosted instance each call is a round trip and a transaction of its own, so a graph of a few thousand nodes takes hours. One call that holds many writes takes minutes.

What the code does today:

- **The write path runs one write.** `applyWrite` in `src/operations/write.js` opens one transaction, runs the declaration's guards, calls its `apply`, records one change entry when `apply` answered changes, and commits. A first attempt that fails with Neo4j's `EntityNotFound` runs once more from the start.
- **`graph create-element`'s guards run inside `apply`.** It declares `element-fits-schema` and `enumerated-value-allowed` with empty items, so the path's own guard loop finds nothing for them. `apply` runs both on the JSON it builds, after it takes the lock on the concept's header (`src/operations/catalog/graph/create-element.js`).
- **`graph add-relationship`'s guard runs before `apply`.** `relationship-type-allowed` judges the items the declaration gives from the inputs (`src/operations/catalog/graph/add-relationship.js`).
- **A write through the path takes a JSON body.** `src/operations/declaration.js` leaves out a declaration that has `apply` and a file body, and a test over the shipped catalog holds that every graph write has `apply`.
- **The external CLI sends flags.** `clients/cli/src/operations.js` types a write's flags with the instance's own rules and posts them as the JSON body. A flag given once for a list input becomes a list of one, and a repeated flag becomes a list. It reads nothing from standard input.
- **`fields` already takes an object or its JSON text,** so a command line can give it (`_elements.js`, `FIELDS_INPUT`).
- **A refusal keeps a fixed set of extra fields:** `rule`, `input`, `candidates`, `more` and `concepts` (`src/operations/refusal.js`). The route answers a refusal at the status its declaration lists for the code, and a code the declaration doesn't list is a failure.

## User-facing description

As an admin agent or the owner building a graph, I want to send a list of elements to make and relationships to add in one call, with a later step able to name a node an earlier step made, so that the build takes one round trip. I want the whole list refused when any step is refused, with the step named, so that a failed call leaves nothing half made.

## Acceptance criteria

- [ ] **AC1: Declared once.** `src/operations/catalog/graph/batch.js` declares `graph batch`: a write, for the owner and admins, through the write path, safe to repeat by `steps`. It answers at `POST /api/tapestry/graph/batch`, and its entry in the operations list, its internal command and its /docs entry come from the declaration. No shared file lists it.
- [ ] **AC2: The steps.** `steps` is required: a list whose entries are steps, or JSON text of a step, or JSON text of a list of steps. Text is parsed and a list inside it takes its place in order, so `--steps "$(cat steps.json)"` and one `--steps` for each step both work. A step is `{ op, as?, inputs }`: `op` names the step's operation in the graph group, `as` is a label for the node the step makes, and `inputs` are that operation's inputs, as its own call takes them.
- [ ] **AC3: The step kinds.** `op` is `create-element` or `add-relationship`. One table in `_batch.js` holds the kinds, each with how to read the key of the node it makes, or nothing when it makes none. Any other `op` is refused `step-not-allowed`, naming the kinds. A test holds that each kind is a loaded write through the write path with the batch's own access.
- [ ] **AC4: Each step runs as its own operation runs.** Each step's inputs pass that operation's own input checker. Inside the batch's one transaction, in order, each step runs through `writeStep` in `src/operations/write.js`: the operation's declared guards over its items, then its `apply` with the shared transaction, then its change entry. `applyWrite` runs a single write through the same function. `batch.js` and `_batch.js` hold no Cypher, call no guard and call no helper of the step operations. So a step passes every guard its own call passes, the ones `create-element` runs inside `apply` after its lock included, and a step sees what the steps before it made.
- [ ] **AC5: Labels and references.** `as` is a label: a letter, then letters, digits, `_` or `-`, at most 64 characters. In a step input that takes a tapestryKey (`concept` and `set` of `create-element`, `from` and `to` of `add-relationship`), `{ "ref": "<label>" }` names the node the earlier step with that label made, and is replaced by its tapestryKey before the step runs. A label on a `create-element` step that answers `already-exists` names the element that was there. A label twice, a label on a step that makes no node, or a label of the wrong form is refused `bad-label`. A reference to a label no earlier step has is refused `unknown-label`. Anywhere else, such as inside `fields`, an object with a `ref` key is plain data.
- [ ] **AC6: All or nothing.** When a step is refused, the batch is refused and nothing is written: no node, no relationship and no change entry, the steps before it included. The refusal is the step's own, with its `code`, `error`, `rule` and `input` unchanged, at the status the step's operation declares for the code, plus `step: { index, op, as }`. `index` counts from 0, and `as` is null when the step has no label. A step whose inputs its operation's checker refuses is refused the same way, with the checker's `unknown-input`, `missing-input` or `invalid-input`.
- [ ] **AC7: The batch's own refusals.** Before any graph statement: `steps-too-large` (413) for steps over 5,000,000 characters as JSON text; `bad-steps` (400) for text that doesn't parse, an entry that is no object, an empty list, a step key other than `op`, `as` and `inputs`, or `inputs` that is no object; `too-many-steps` (413) for more than 500 steps; then, step by step, `step-not-allowed`, `bad-label`, `unknown-label` and the step's own input refusals. Each of the batch's own refusals names `input: steps`, and `step` when it is about one step. Every step is checked this way before the first one runs.
- [ ] **AC8: Change entries.** Each step that changes the graph records the entry its own call would record: `operation` is `graph create-element` or `graph add-relationship`, with the same `changes` and the same `by`. Beside them, each holds `batch: { id, index }`: one UUID for the whole batch, made again when the batch runs again, and the step's index from 0. It is stored as `batchId` and `batchIndex`, and `graph history` answers it as the write does. An entry a single call records has no `batch` key. A step that changes nothing records none. The batch records no entry of its own, and its `change` is always null. Each entry's `at` is later than the entry of the step before it, so `graph history` lists a batch's entries in step order.
- [ ] **AC9: The answer.** `{ steps, labels, counts, change }`. `steps` has one entry for each step, in order: `{ index, op, as, data }`, with `data` the answer the step's own call gives, its `change` included. `labels` maps each label to the tapestryKey it names. `counts` is `{ steps, changed, unchanged }`.
- [ ] **AC10: Safe to repeat.** The same steps sent again change nothing and record nothing: each `create-element` answers `already-exists`, each label names the element that was there, and each `add-relationship` answers `already-there`. `counts.changed` is 0.
- [ ] **AC11: The retry and a failure.** When a step meets `EntityNotFound`, the whole batch runs once more from the start in a new transaction, as a single write does. A step's failure fails the batch with the step named in the words, and nothing is written.
- [ ] **AC12: A single write is unchanged.** Every answer, refusal and change entry of a write called on its own is what it is today. `test/operations/write-path.test.js` and the step operations' own suites pass unchanged.
- [ ] **AC13: Through the external CLI, unchanged.** An admin agent with its own key makes a set of elements and the links between them in one `tapestry graph batch` call, is refused a batch with one bad step and finds nothing written, and repeats the first call to find nothing changed. Nothing under `clients/cli` changes.
- [ ] **AC14: The words.** The summary and description say what a batch is, the step shape, labels and references, the two caps, that one refused step refuses all, what the refusal's `step` holds, that each step leaves its own change entry, and both command-line forms. They hold no task ids and no names of people. The catalog has a row for `batch`.

## Concepts touched

The handles use this instance's assistant pubkey (`GET /api/assistant/pubkey`).

- Whatever concepts the steps name: each `create-element` step writes an element of its concept as that operation does.
- `39998:<TA>:relationship-type` (read): each `add-relationship` step's guard.
- No firmware concept's definition changes.

## Out of scope

- Any other step kind: concepts, sets, properties, updates, moves and deletes.
- A change to `clients/cli`. Reading an input from a file or standard input there is a follow-up for every input (ADR 0079, the owner's ruling 4).
- A filter by batch in `graph history`.
- A dry run of a batch.
- Using one batch's label in the next. The answer's `labels` gives the keys to use.
- Anything under `src/operations/rules/`, `src/firmware/`, `firmware/` or `docs/GRAPH_RULES.md`. This story changes none of them.

## Open questions

None. The owner ruled on ADR 0079's four on 2026-12-10. Change entries hold a batch field, built in AC8. The two caps stand and are measured on the first large real use. The refusal's shape stays as built. Standard input in the external CLI is a follow-up for every input. The ADR's Owner's rulings section has each ruling.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0079-graph-batch.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/79-graph-batch.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-foundation/0004-the-write-path.md` (Decisions 1 to 3, 5 and 8); ADR `engineering-team/decisions/graph-operations-first-slice/0020-create-element.md` (Decisions 1, 6, 7 and 12); ADR `engineering-team/decisions/graph-operations-first-slice/0026-delete-node.md` (Decision 6, the retry); ADR `engineering-team/decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md` (Decision 6)
