# ADR 0079: `graph batch` runs each step through its own operation, in one transaction

**Status:** Accepted
**Amended by:** graph-operations-first-slice ADR 0115 (2026-12-10): Decision 12's "No change to `clients/cli`" no longer holds. Both commands take `--steps-file <path>` and `--steps-file -`, which carry a list longer than one argument. The two command lines of Decision 12 still work.
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/79-graph-batch.md`
**Builds on:** ADR graph-operations-foundation/0004 (the write path: Decisions 1 to 3, the change entry in Decision 5, JSON bodies in Decision 8), 0001 (one declaration, every surface), 0006 (the external CLI, Decision 6); ADR graph-operations-first-slice/0020 (`create-element`: `fields` as JSON text in Decision 1, the repeat in Decision 6, the lock in Decision 7, the guards inside `apply` in Decision 12), 0026 (Decision 6 and Amendment 2, the retry)

## Context

1. **What is asked.** One write that takes a list of `create-element` and `add-relationship` steps and runs them in one Neo4j transaction, all or nothing. A build through the operations today is one HTTP call and one transaction for each element and each link. The batch must never be a way around a guard, and it must leave the change entries the single calls would leave.
2. **The write path.** `attempt` in `src/operations/write.js` opens a transaction, takes `at`, runs each declared guard as `rule.violations(guard.items(inputs), tx.read)`, calls `apply(inputs, { ...context, tx })`, checks the changes' names, and calls `recordChange` when there are changes. `applyWrite` runs `attempt` once more when the first one fails with `Neo.ClientError.Statement.EntityNotFound`.
3. **Where the two step operations guard.** `add-relationship` declares `relationship-type-allowed` with real items, so the path's loop judges it before `apply`. `create-element` declares `element-fits-schema` and `enumerated-value-allowed` with empty items and runs both inside `apply`, on the JSON it builds from the graph after `lockNode` on the concept's header. Its other checks (the name, the fields, the concept, the set, the repeat, the address) are in `apply` too. A batch that ran anything less than the declared guards and the whole `apply` would skip a check.
4. **What a declaration may hold.** A write with `apply` must have a non-empty `repeatKey` of its own inputs and a result schema that declares `change`, and may not take a file body (`declaration.js`, `writePathProblems`). `write-path.test.js` W1 holds that every graph write in the shipped catalog has `apply`. So a batch is a write through the path with a JSON body.
5. **How a refusal gets its status.** `callOperation` in `index.js` answers a thrown refusal at the status the operation lists for its code, from its own `refusals`, its guards' rules and the built-in ones. A code the operation doesn't list is a 500. `Refusal` keeps only `rule`, `input`, `candidates`, `more` and `concepts` from `extra`.
6. **Change entries.** `recordChange(tx, { at, caller, operation, changes })` writes one `GraphChange` node. `graph history` orders entries by `at`, then by tapestryKey, which is random. The change log is to be read as concepts later, entry by entry.
7. **The external CLI.** `bodyOf` in `clients/cli/src/operations.js` types a write's flags with ajv and `coerceTypes: 'array'`, then posts them as JSON. For an input whose schema is a list of objects or strings, one `--steps <text>` arrives as `["<text>"]` and repeated flags as a list of texts. This was run against ajv with the instance's two checkers while this ADR was drafted: the text checker and the CLI's typer both make the list, and the body checker takes it. The CLI reads no standard input, and another branch is changing `clients/cli` now.
8. **Limits outside the instance.** `bin/control-panel.js` parses JSON bodies up to 100 MB. Linux caps one command-line argument at 131,072 bytes and the whole command line near 2 MB; macOS caps the whole line at 1,048,576 bytes. The external CLI's call times out after 300 seconds by default.
9. **Locks.** `create-element` holds the lock on its concept's header until its transaction ends. In a batch that is the end of the batch, so another write to the same concept waits for the whole batch.

## Options considered

### Q1. A cap on steps and on size

- **A. No cap.** A batch of any length holds its locks and its transaction's memory until it ends. One long call can stall every other write to the concepts it touches and outlast a proxy's timeout.
- **B. A cap in the input's schema (`maxItems`).** The built-in `invalid-input` refuses it. It can't count steps given as JSON text, which is how a command line gives them.
- **C. Caps checked by the batch, with refusals of its own (chosen).** 500 steps a call, and 5,000,000 characters for the steps as JSON text. Both are constants in `_batch.js`, stated in the description. Over either is refused 413: `too-many-steps` or `steps-too-large`. The built-in `too-large` is kept for file bodies, so the batch can't use it.

Why 500: a `create-element` step is about 20 statements. At 30 to 60 ms a step on a hosted instance, 500 steps are 15 to 30 seconds, inside a 60-second proxy timeout and far inside the CLI's 300 seconds. 500 links are about 65,000 bytes of JSON, which fits one command-line argument on Linux. Why 5,000,000 characters: one `create-element` may hold JSON of 1,000,000 characters, and 500 of those would be a transaction of half a gigabyte. The owner kept both numbers, to be measured on the first large real use (the owner's ruling 2).

### Q2. How a step runs

- **A. The batch calls the step operations' helpers itself.** It would copy `create-element`'s order of checks. A later check added to `create-element` would be missing from the batch until someone copied it.
- **B. The batch calls each step's `apply` with its transaction.** That skips the path's guard loop, so `relationship-type-allowed` would never run for an `add-relationship` step. It would also need its own copy of the change entry's write.
- **C. One function in `write.js` that both paths call (chosen).** The body of `attempt` inside the transaction becomes `writeStep(tx, op, inputs, context, at)`: the guard loop, `apply`, the check of the changes' names, `recordChange`, and the data with `change`. `attempt` is `graph.writeTransaction((tx) => writeStep(tx, op, inputs, context, at))` with `at` taken as now. The batch's `apply` calls `writeStep` for each step with its own transaction. A batch can't skip a guard, because there is no second way to run a step.
- **D. `ctx.step(op, inputs)` handed to every `apply`.** The same function, reachable from every write. Nothing else needs it, and it would let any operation run another. Left out.

### Q3. The refusal for a refused step

- **A. A wrapper code, `step-refused`, with the step's refusal nested inside.** One status for every cause, so a client loses the step's own status, and every client must unwrap it.
- **B. The step's own refusal, plus `step` (chosen).** `code`, `error`, `rule`, `input` and the other extras are the step's, unchanged, and the status is the one the step's operation declares. `step: { index, op, as }` says where. A client that handles `invalid-fields` from `create-element` handles it from a batch with no new code.

B has one cost: `input` then names an input of the step's operation, such as `fields`. `step` being present is what says so, and the description says it.

### Q4. Naming a node an earlier step made

- **A. No references.** The caller would make the elements in one batch and the links in a second, after reading the keys. Two calls, and the pair is no longer all or nothing.
- **B. A text form, `"$rover"`.** An element can be named `$rover`, so the rule would have to say which inputs it applies to anyway, and a text that fails the key pattern reads as a typing mistake.
- **C. `{ "ref": "<label>" }` in an input that takes a tapestryKey (chosen).** A key input never takes an object, so the form can't collide with a value. Which inputs take a key is read from the step operation's declaration: an input whose schema's `pattern` is `_nodes.js`'s `KEY_PATTERN`. No hand-kept list.

### Q5. Change entries

- **A. One entry for the batch,** with every step's changes. `graph history` filtered by operation would miss elements made in a batch, an entry could hold thousands of changes, and a later reader of the log would have two shapes for one kind of change.
- **B. One entry for each step, as the single call records it.** `operation` is the step's. The same graph has the same log whichever way it was built, but nothing on an entry says which writes were made together.
- **C. B, with a `batch` field on each entry (chosen by the owner, ruling 1).** The entries differ from the single calls' by one optional field, and `ENTRY` in `changes.js` gains it. The tie can't be added to an entry after it is written, which is why it is made now.

### Q10. How the external CLI sends a long list

- **A. A file body read from standard input.** The write path refuses a file body, and the external CLI reads no standard input today. It needs a change to `clients/cli` while another branch is in it.
- **B. JSON text in the flag, as `fields` is given (chosen).** It works with the CLI as it is (Context 7).
- **C. One flag for each step.** Also works today, and no single argument is long. Kept beside B: the same input takes both.

## Decisions

### Decision 1. The declaration

`src/operations/catalog/graph/batch.js`: group `graph`, name `batch`, kind `write`, access `owner-and-admins`, with `apply`.

- **Input.** `steps`, required: `{ type: 'array', minItems: 1, items: { oneOf: [{ type: 'object' }, { type: 'string' }] } }`.
- **`repeatKey`:** `['steps']`.
- **`guards`:** each distinct rule the step kinds' declarations name, with `items: () => []`, as `create-element` lists its own. The list and /docs then show the rules a batch can refuse by, and `index.js` lists their refusals. The path's loop finds nothing for them; each step's real guards run in `writeStep`.
- **`refusals`:** the batch's own (Decision 4), then every refusal the step kinds declare, one for each code. Two kinds may share a code only at one status, and a test holds it. The `when` of a shared code names the operations that refuse it.
- **Result:** Decision 7, with `change` declared and always null.

`_batch.js` holds the table of kinds, the caps, the label rule and the parsing. It requires the step kinds' declaration files, which open nothing at load.

### Decision 2. The caps

`MAX_STEPS` is 500. `MAX_CHARS` is 5,000,000, measured as the length of `JSON.stringify(steps)` on the input as it came. Size is checked first, then the text is parsed, then the steps are counted. `steps-too-large` and `too-many-steps` answer 413, name `input: steps`, and say the cap and what was sent.

### Decision 3. The steps

A step is `{ op, as, inputs }`.

- `op`: required, the name of a kind in the table.
- `as`: optional, a label matching `^[A-Za-z][A-Za-z0-9_-]{0,63}$`.
- `inputs`: the step operation's inputs, an object. Left out, it is `{}`, and the operation's checker says what is missing.

`inputs` is nested so that the step's own keys never meet an operation's input names.

Each entry of `steps` that is text is parsed as JSON. A list from the text takes the entry's place, in order. After that every entry must be an object.

### Decision 4. Two passes, and the batch's own refusals

**Pass 1 needs no graph.** It runs at the top of the batch's `apply`, before any statement:

1. `steps-too-large`.
2. `bad-steps`: text that doesn't parse, an entry that is no object, no steps at all, a key other than `op`, `as` and `inputs`, or `inputs` that is no object.
3. `too-many-steps`.
4. Then each step in order, and within a step in this order:
   - `step-not-allowed`: `op` missing, or naming no kind. The words list the kinds.
   - `bad-label`: `as` of the wrong form, used by an earlier step, or on a kind that makes no node.
   - `unknown-label`: a reference to a label that no earlier step has. A later step's label and the step's own are refused the same way.
   - The step operation's checker, `checkInputs(op, inputs, 'body')`, with each reference replaced by a stand-in key of the right form. Its `unknown-input`, `missing-input` or `invalid-input` is the step's refusal.

The first refusal found is the answer. `bad-steps`, `step-not-allowed`, `bad-label` and `unknown-label` answer 400. Each names `input: steps`, and `step` when it is about one step.

**Pass 2 runs the steps,** in order, in the transaction. For each step:

1. Each reference is replaced by the tapestryKey its label names.
2. The inputs go through the step operation's checker again. What the guards and `apply` get is always that checker's output, defaults applied.
3. `writeStep(tx, op, inputs, ctx, at)` runs the step.
4. When the step has a label, the table's reader takes the made node's key from the step's data: `data.element.tapestryKey` for `create-element`.

The step's operation is the loaded one, found with `findOperation('graph', op)`, the object the route runs. A kind the loader left out fails the batch.

### Decision 5. References

A value is a reference when it sits in a key input of the step's operation (Q4, option C) and is an object with exactly one key, `ref`, whose value is text. Today the key inputs are `concept` and `set` of `create-element` and `from` and `to` of `add-relationship`.

- An object of any other shape in a key input is no reference. The operation's checker refuses it `invalid-input`, naming the input.
- An object with a `ref` key anywhere else, such as in `fields`, is the caller's data and is passed as it came.
- A label on a `create-element` step that answers `already-exists` names the element found. That is what makes a repeated batch's links land on the same nodes.
- Only a `create-element` step can have a label today, so a label names an element. A reference in `concept` or `set` then reaches `create-element` as an element's key, and that operation refuses it as it would the same key in a single call. The two inputs take references so that a kind added later, one that makes a set or a concept, needs no change here.
- A label lives for one call. The answer's `labels` gives each key.

### Decision 6. All or nothing, and the refusal

A step's refusal is caught by the batch and thrown again with the same code, the same words and the same extras, plus `step: { index, op, as }`. `index` counts from 0. `as` is null with no label. The transaction rolls back, so nothing of any step is kept, change entries included.

`refusal.js` gains `step` among the extras it keeps: an object with a whole-number `index`, a text `op` and an `as` that is text or null.

The status is the step operation's own for that code, because the batch declares each code at that status (Decision 1). An answer for a refused step:

```json
{
  "success": false,
  "error": "The element's JSON doesn't fit the JSON schema of dog: ...",
  "code": "invalid-fields",
  "rule": "element-fits-schema",
  "input": "fields",
  "step": { "index": 3, "op": "create-element", "as": "rover" }
}
```

Steps 0 to 2 passed their checks in that run and were rolled back with the rest. The answer lists no step data: nothing it could list was kept.

A step's failure, any throw other than a refusal, is the same error thrown on, with the step named at the front of its message. Its class, its `code` and the driver's `retriable` stay, so `applyWrite` still sees `EntityNotFound` and the driver still runs the work again after a deadlock (Amendment 4).

### Decision 7. The answer

```json
{
  "steps": [
    { "index": 0, "op": "create-element", "as": "rover", "data": { "outcome": "created", "element": { "tapestryKey": "..." }, "change": { "id": "...", "operation": "graph create-element", "changes": [] } } },
    { "index": 1, "op": "add-relationship", "as": null, "data": { "outcome": "added", "relationship": {}, "change": {} } }
  ],
  "labels": { "rover": "..." },
  "counts": { "steps": 2, "changed": 2, "unchanged": 0 },
  "change": null
}
```

- `steps[i].data` is what the step's own call answers as `data`, whole, with its `change`. The result schema describes it as an object and names the two operations whose result schemas it follows.
- `counts.changed` counts the steps whose `change` is an entry, and `unchanged` the rest.
- `change` is null. The batch's `apply` answers no changes of its own, so the path records nothing for it.

### Decision 8. Change entries

Each step's entry is written by `writeStep`, with `operation` `graph create-element` or `graph add-relationship`, the caller's `by`, and the step's changes, as the single call records it, and one field more: `batch: { id, index }` (the owner's ruling 1).

- **`id`** is a UUID the batch's `apply` makes once, before its first step runs. Every entry one batch records holds the same id. `apply` runs inside the attempt's transaction, so a run again (Decision 10) makes a new id, and the first run's entries roll back with everything else it wrote.
- **`index`** is the step's index in `steps`, from 0. A step that changes nothing records no entry, so a batch's entries can skip an index, and each still names its own step.
- **Stored** on the `GraphChange` node as two plain properties, `batchId` (text) and `batchIndex` (an integer, sent as `neo4j.int`), since Neo4j holds no nested map.
- **Answered** by `recordChange` and by `entryOf`, so the write's `change` and `graph history` give it alike. `ENTRY`'s schema declares `batch` as optional. `graph history` has no filter by batch yet.
- **A single call** passes no batch to `writeStep`. Its entry has no `batch` key, and its statement, parameters and stored node are as they were.

**`at`.** The batch takes the time when each step starts, as a single write does. When that time is no later than the step before it, it is set one millisecond later. A batch's entries then have rising `at` values, and `graph history` lists them in step order, newest first.

### Decision 9. Repeat safety

The batch adds no repeat rule. Each step answers by its own: `create-element` by concept and name (`already-exists`, with `differs`), `add-relationship` by from, to and type (`already-there`). The same steps sent again answer every step unchanged, record nothing, and give the same `labels`.

Two steps in one batch that make the same element answer `created` then `already-exists`, since the second reads what the first wrote in the transaction.

A repeat can change the graph when the graph changed in between. A step refused now refuses the repeat, and an element deleted since is made again.

### Decision 10. The retry

Nothing new. The batch is one write to `applyWrite`. A step's `EntityNotFound` leaves the batch's `apply` with its code kept (Decision 6), the first transaction rolls back, and the whole batch runs once more from the start in a new one: pass 1, then every step, with new labels, new `at` values and a new batch id (Decision 8). A second failure is thrown. The driver's own retry of a transient error, such as a deadlock, runs the batch's work again the same way. The batch keeps nothing outside its `apply`.

### Decision 11. The step kinds, and adding one

The table in `_batch.js` today:

| Kind | The node its label names |
|---|---|
| `create-element` | `data.element.tapestryKey` |
| `add-relationship` | none: a label is refused |

A kind is added by one row and its tests. A test over the table holds what every kind must be:

- a loaded operation of the graph group with `apply`;
- of the batch's own access, so a batch never opens an owner-only write to admins;
- one that leaves no work for after the answer and writes nothing outside its transaction.

A kind's refusals and guards reach the batch's declaration through the table, so nothing else is edited.

### Decision 12. The command lines

No change to `clients/cli`. With `steps.json` holding a JSON list of steps:

```bash
tapestry graph batch --steps "$(cat steps.json)"
```

The list as one argument fits up to 131,072 bytes on Linux. Past that, one flag for each step, which the same input takes:

```bash
args=()
while IFS= read -r step; do args+=(--steps "$step"); done < <(jq -c '.[]' steps.json)
tapestry graph batch "${args[@]}"
```

That form holds about 1 MB on macOS and 2 MB on Linux. A longer list goes in more than one call, or straight to the route as a JSON body. The command inside the instance takes the same flags.

A `steps.json`:

```json
[
  { "op": "create-element", "as": "rover", "inputs": { "concept": "<dog's header key>", "name": "Rover", "fields": { "breed": "beagle" } } },
  { "op": "create-element", "as": "ann", "inputs": { "concept": "<person's header key>", "name": "Ann" } },
  { "op": "add-relationship", "inputs": { "from": { "ref": "ann" }, "to": { "ref": "rover" }, "type": "OWNS" } }
]
```

## Consequences

- A build of 500 writes is one round trip and one transaction where it was 500 of each.
- A batch can't skip a guard: a step has one way to run, the way its own call runs.
- A batch's entries read as the single calls' would, with `batch` beside them, so the log says which writes were made together.
- **Locks are held longer.** A batch holds the lock on each concept header it makes elements in until it ends. Other writes to those concepts wait up to the batch's length. The cap on steps bounds it.
- **A refused step costs the whole call.** The steps before it ran and were rolled back. An agent mends the step named and sends the list again.
- **`change` is always null on a batch,** which reads oddly beside every other write. The description says where the entries are.
- **`write.js` changes.** The single write's behaviour is the same statement for statement, and W1 to W12 hold it.
- **`refusal.js` gains one extra.** No other refusal has `step`.
- **Debt.** The external CLI can't send a list past the command line's size in one call. Reading an input from a file or standard input is a follow-up for every input (the owner's ruling 4).
- **Protected paths.** Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js` changes or needs to.
- **Firmware reinstall required?** No. No firmware file changes.

## Out of scope

- Other step kinds.
- A dry run.
- Labels that last past one call.
- A change to `clients/cli`.
- A filter by batch in `graph history`.

## Owner's rulings (2026-12-10)

1. **A batch field on change entries: yes.** Each entry a batch records holds `batch: { id, index }`, a UUID made once for each run of the batch and the step's index from 0, stored as `batchId` and `batchIndex`. An entry a single call records has no `batch` key, and `graph history` answers the field as the write does, with no filter by batch for now (Decision 8).
2. **The caps stand: 500 steps and 5,000,000 characters.** They are measured on the first large real use through a hosted instance. Raising a cap later breaks no caller and lowering one would, so they start modest.
3. **The refusal's shape stays as built:** the step's own code, words, status, `rule` and `input`, plus `step: { index, op, as }` (Decision 6).
4. **Standard input in the external CLI is a separate follow-up,** generic to every input (`--<input> @file`, with `@-` for standard input), and not part of this story.

## Open questions, answered

1. A batch field on change entries: yes, the owner's ruling 1, built in Decision 8.
2. The caps: they stand, to be measured on the first large real use, the owner's ruling 2.
3. Standard input in the external CLI: a follow-up for every input, outside this story, the owner's ruling 4.
4. The refusal's shape: as built, the owner's ruling 3.

## Implementation notes

- **`src/operations/write.js`:** export `writeStep(tx, op, inputs, context, at, batch)`, the body of today's `attempt` from the guard loop to the returned data, `batch` given only by a batch. `attempt` calls it. Keep the opening comment true.
- **`src/operations/changes.js`** (the owner's ruling 1): `recordChange` takes an optional `batch` and stores it; `entryOf` answers it when the row holds `batchId`; history's read returns both properties; `ENTRY` declares `batch`. No other caller of `recordChange` passes one.
- **`src/operations/refusal.js`:** keep `step` from `extra` when it has the shape in Decision 6. Add it to the opening comment.
- **`src/operations/catalog/graph/_batch.js`:** `KINDS`, `MAX_STEPS`, `MAX_CHARS`, `LABEL`, the refusals' declarations and words, `parseSteps`, `keyInputsOf(op)`, `checkSteps` (pass 1) and `resolve` (pass 2's references). No Cypher.
- **`src/operations/catalog/graph/batch.js`:** the declaration and `apply`: pass 1, then for each step `resolve`, `checkInputs`, `at`, `writeStep`, the label. It requires `../../write`, `../../inputs` and `../../index` inside `apply`, never at load.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** the row is added with this ADR, as New. The build sets its Today column to Built with the route.
- **The measurements** are taken on the first large real use through a hosted instance (the owner's ruling 2): 500 `create-element` steps in one batch and as 500 single calls; 250 elements with 250 links between them; and a batch of 500 elements of 10,000 characters each. Each with its time and the transaction's peak memory, written into the Measured section here.
- **Tests:** `test/operations/graph/batch.test.js` and `test/operations/graph/batch-agent-through-cli.test.js`, as the test plan lists them. `test/helpers/graphFake.js` already keeps a transaction's writes only when its work resolves.

## Measured

The caps are not measured yet. This build used no Neo4j 5.26: every test runs over the graph fake. The three runs the Implementation notes ask for are still to be made:

1. 500 `create-element` steps in one batch, and the same 500 as single calls.
2. 250 elements with 250 links between them, in one batch.
3. One batch of 500 elements of 10,000 characters each.

Each is to record its time and the transaction's peak memory. The owner ruled on 2026-12-10 that the caps stand as reasoned from Context 8 and 9, and that they are measured on the first large real use through a hosted instance (the owner's ruling 2). The runs above are what to record then.

## Amendment 1 (2026-12-10, at Implementation): the input's own schema refuses a typed entry that is neither object nor text

Decision 1 declares `steps` as a list of at least one entry, each an object or text, and Decision 4 gives `bad-steps` to "an entry that is neither". The operation's input check runs before `apply`, so a typed entry such as `5`, or a typed empty list, never reaches `bad-steps`. The input check refuses it as `invalid-input` naming `steps` (400). That is the smallest sound answer: keeping the schema keeps /docs and the list true about what `steps` takes.

- `bad-steps` covers what the schema can't see: text that isn't JSON, text that reads as anything but a step or a list of steps (`"5"`), text holding an empty list (`"[]"`), a stray key and `inputs` that aren't an object.
- GB21 expects `invalid-input` for a typed `5` and a typed `[]`, and `bad-steps` for the rest.
- `bad-steps` carries `step` when it is about one entry it can point to (no object, a stray key, `inputs` of the wrong shape), and none for text that doesn't parse or an empty list.

## Amendment 2 (2026-12-10, at Implementation): `step.op` and `step.as` may be null

Decision 6 gives `step` as `{ index, op, as }` and says `as` is null for a step with no label. It is silent on `op` when the step gave none. `step-not-allowed` is the refusal for a missing `op` or one that isn't text, so `step.op` is null there; `step.as` is null whenever `as` is missing or isn't text (a `bad-label` for `as: 5` says null). An explicit `as: null` means no label. `refusal.js` keeps `step` only of this shape: a whole `index` from 0, and `op` and `as` each text or null.

## Amendment 3 (2026-12-10, at Implementation): XB2 and GB36 read this story's commits, not a diff

The test plan's XB2 and GB36 check that the build leaves `clients/cli` and the single writes' suites (`write-path`, `create-element`, `add-relationship`) as they were. A plain diff against the branch's base would fail once other work on those paths lands on the branch, which another branch changing `clients/cli` makes likely. The tests list the commits after the branch's base that touch those paths, `git log --format=%s <base>..HEAD -- <paths>`, and fail on any whose subject starts with `story 79`. They need the full history, which CI fetches.

## Amendment 4 (2026-12-10, at review round 1): the failure is the step's own error, the caller's text is cut, and a kind's access is checked when a batch runs

- Decision 6 now says a step's failure is the error it threw, the step named at the front of its message. A new plain error lost the driver's error class and `retriable`, so `session.executeWrite` didn't run a batch again after a deadlock, where it runs a single write again.
- Where a refusal repeats an `op`, a label, a stray key or a reference's label the caller sent, it gives the first 80 characters and an ellipsis, in the words and in `step`. A refusal names at most five stray keys. Up to the size cap, an answer could otherwise send a long text back twice.
- Pass 1 compares each step kind's loaded access with the batch's own and fails the batch, the step named, when they differ. Decision 11's rule then holds when a batch runs, as well as in the tests.
