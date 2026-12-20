# ADR 0001: `remove-from-concept` takes `dryRun`, run in full and rolled back

**Status:** Accepted
**Date:** 2026-12-20
**Story:** `engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.md`
**Amends:**
- `engineering-team/decisions/graph-operations-first-slice/0022-add-to-concept-and-remove-from-concept.md`: remove-from-concept's input, its last step and its answer. Every other decision stands.
- `engineering-team/decisions/graph-operations-foundation/0004-the-write-path.md`, Decision 3: the path gains a rolled-back answer. Every other step stands.

## Context

`graph remove-from-concept` (`src/operations/catalog/graph/remove-from-concept.js`, ADR graph-operations-first-slice/0022) runs through the write path (`src/operations/write.js`, `writeStep`):

- **The guard.** Before `apply`, the path runs the guard `node-has-a-concept`, which refuses `last-concept` (`write.js:101-106`).
- **`apply`'s steps** (`remove-from-concept.js:86-248`):
  1. `not-installed`.
  2. The locks: the node, then the concept's header (`M.lockOrder`, `S.lockNode`).
  3. The node, the concept and the anchor: `unknown-node`, `tag-node`, `made-elsewhere`, `unknown-concept`, `reserved-key`, `no-superset`, `not-a-set`, `not-in-class-thread`.
  4. M1, every way the anchor reaches the node (`M.waysIn`). None is the repeat, `already-removed`.
  5. The concepts it would leave.
  6. `firmware-membership`, `author-claim`, `other-concept`.
  7. The node's JSON: `unreadable-json`.
  8. The writes: the links pair by pair, every copy; the sections and `wordTypes`; the tags; the marked copies; then the field mapping (`F.mapNodes`).
  9. The re-check: the rule `node-has-a-concept` again, for another write that took the node's other concept away meanwhile.
  10. The answer and its changes.
- **After `apply`.** For an admin's write, the path judges the keys the changes name against the owner's protected concepts. It reads the protected state again after `apply`, so a write that moves a protected concept's place is caught (`write.js:113-117`, `protected.js` `judge`). Then it records the change entry when there are changes, and commits.

The story asks for a dry run whose answer is the real call's in every field but the outcome, the note and the change entry (AC2, David's open question 1). It also asks that every refusal be the same with `dryRun` as without (AC4). Several of the answer's fields are known only once the writes have run:

- `links` names each pair, from the links the deletes removed.
- `copies` comes partly from `F.mapNodes`, which brings the node's copies in line with the concepts it stays in. It reads the node's JSON as it is after the sections go, and writes as it reads (`_fields.js:455`, `:544`).
- The re-check, and the protected judgement of a concept header taken out of a concept, judge the graph as the writes leave it.

The catalog's dry runs read and don't write, except one:

- `delete-node`, `delete-set`, `delete-concept`, `remove-property` and `export nostr` take no locks. Each branches inside its own steps and answers `changes: []` (ADR tapestry-explorer-change/0001).
- `graph adopt` runs an item's real writes and then throws an `Answer` from inside the transaction, so everything rolls back (`_adopt.js:42`, `:284`). Its caller, `adopt.js:204`, catches the `Answer` around `applyWrite` and answers its data. ADR dlist-watchlist/0004 chose that for the same reason as here: "A dry run is the same transaction, rolled back", and it is the only kind "whose dry run can show the real outcome". It has run on every instance since 2026-12-09.

The graph seam rolls back on any throw (`graph.js:8-10`, `session.executeWrite`). The test fake does the same: it works on a copy and saves it only when the work resolves (`test/helpers/graphFake.js:11`, `:768`).

## Options considered

### Option A — A read-only branch inside remove-from-concept's steps

This is `delete-node`'s pattern. A dry run skips the locks and the writes, and works out each field by reading:

- the copies of each pair, counted;
- the sections, `wordTypes` and tags, from what steps 5 to 7 read;
- the marked copies, from `F.marksOf`;
- the field mapping, from a new planning half of `F.mapConcept` that answers what it would write without writing.

The re-check is skipped. The protected judgement runs inside `apply`, on the would-be changes, with the state before as the state after.

- Pros:
  - It takes no locks and opens no write transaction.
  - It is the pattern of five of the six dry runs.
- Cons:
  - AC2 holds only by care. Ten steps would each have a written path and a read path, and a later change to one must be made to the other.
  - `F.mapConcept` is shared by every field mapping. Splitting it touches code that `map-fields`, the property operations and the element writes all run.
  - The protected judgement can't see the state after a concept header leaves a concept. So an admin's dry run of that take-out could answer `would-remove` where the write refuses `protected-concept`.
  - The re-check's race can't be shown, though that matters least.

### Option B — Run the take-out in full, then roll it back through the write path

This is `adopt`'s pattern, moved into the path so any write can use it. With `dryRun: true`, `apply` runs every step as today, writes included, builds the answer and its changes, and returns them marked as a dry run. `writeStep` then:

- checks the changes' names, as for any write;
- runs the protected judgement on those real changes and the real state after;
- records no change entry;
- throws a `RolledBack` carrying the answer, so the transaction rolls back.

`applyWrite` catches it and answers its data.

- Pros:
  - AC2 and AC4 hold by construction: one code path, so the dry run is the take-out, rolled back. That covers `last-concept`, both from the guard and from the re-check; `protected-concept`, with or without a ruling; A12.15's firmware switch; and the field mapping's `copies`.
  - The operation gains about ten lines and no second path.
  - `adopt` has run this way in production since 2026-12-09 (ADR dlist-watchlist/0004).
- Cons:
  - A dry run takes the locks the take-out takes and opens a write transaction. Its locks go when it rolls back, a few milliseconds later. Two calls on one node, dry or not, go one at a time, as two take-outs do today.
  - The write path, which every write runs, gains a branch. It is reached only when an `apply` returns `dryRun: true`, which no operation does today.
  - The catalog gets a second style of dry run beside the read-only one. `adopt` already has it, but inside its own caller.

### Option C — The operation throws the rolled-back answer itself

As `adopt` does: `apply` throws a sentinel at its end, and only `applyWrite` learns to catch it.

- Pros: `writeStep` doesn't change.
- Cons:
  - The throw comes before `writeStep`'s protected judgement, so an admin's dry run on a protected concept answers `would-remove` where the write refuses `protected-concept`. That breaks AC4.
  - The changes' names go unchecked.

## Decision

We chose **Option B**. It is the only option where the dry run is the take-out itself, so the preview can't drift from the call it previews, and every refusal the take-out gives, the dry run gives.

**1. The input.** `remove-from-concept` takes `dryRun`, an optional boolean, declared as:

```js
dryRun: { schema: { type: 'boolean' }, description: 'true: change and record nothing, and answer what the same call would take out (would-remove); a dry run holds the locks the take-out holds until it answers' }
```

Only `inputs.dryRun === true` is a dry run. `repeatKey` stays `['node', 'concept', 'set']`: a dry run changes nothing, so it is safe to repeat.

**2. The steps with `dryRun: true`.**
- The guard and steps 1 to 9 run exactly as today, locks and writes included. So every refusal is the take-out's: the guard's `last-concept`, each of `apply`'s, and the re-check's. A12.15.b's firmware switch, which changes only step 6's check, reaches the dry run with no code of its own.
- Both `already-removed` answers return as today, with `changes: []`, and the path commits them as today. One is step 4's, the other is step 8's raced removal.
- Step 10 builds the answer and its changes as today. When `dryRun` is true, `apply` returns `{ data: <the would-remove answer, Decision 4>, changes, dryRun: true }`.

**3. The rolled-back answer in the write path** (amends ADR 0004 Decision 3). `write.js` exports `RolledBack`, a plain class whose instance carries `data`, as `_adopt.js`'s `Answer` does.

In `writeStep`, after the changes' names are checked and after the protected judgement, when `out.dryRun === true`:
- inside a batch (`batch` given), it throws an `Error`: `<operation> answered a dry run inside a batch, which can't roll back one step alone`. No step kind does this today, since `remove-from-concept` isn't one (`_batch.js` `KINDS`). A later step kind must decide first.
- otherwise it records no change entry and throws `new RolledBack({ ...data, change: null })`. The seam rolls back everything `apply` wrote.

In `applyWrite`, a `RolledBack` from either attempt is answered with its `data`. It is not a vanished node, so it isn't run again. `afterCommit` never runs for it, since nothing was committed. `index.js`, `http.js` and `cli.js` never see it.

**4. `would-remove`.** The answer is the take-out's, except:
- `outcome` is `'would-remove'`;
- `note` is reworded, as below;
- `change` is `null`.

The note starts `Nothing changed: a dry run. The same call without dryRun takes out each link in links`. When `left` isn't empty, it goes on `, and takes the node out of each concept in left`, then a full stop. It then gives the take-out's letters and cache sentences in the conditional: "would still state", and "readers of the cache may see the old JSON until cache rebuild (to come)". It leaves out the change-entry sentence. For a node kept beside, it says only the instance's own sections, kept in `tapestryOwnSections`, would be taken out.

**5. The answer's schema and words.**
- `outcome`'s enum becomes `['removed', 'already-removed', 'would-remove']`, and its description adds "or, for a dry run, would-remove".
- The descriptions of `links`, `left`, `concepts`, `copies`, `letterOutOfDate`, `cacheOutOfDate` and `note` add "or would" where they say what the call did.
- The declaration's description gains a paragraph after the first: "Call it with `dryRun: true` first. It runs the take-out and rolls it back, so it changes and records nothing, and answers `would-remove` with exactly what the same call would take out: each link, the concepts the node would leave and stay in, and the rest of the answer. Every refusal is the same with `dryRun` as without. A dry run holds the take-out's locks until it answers."

**6. Without `dryRun`**, or with `dryRun: false`, every step, refusal and answer is as ADR 0022 has them.

## Consequences

- **What this enables:**
  - The workspace's take-out confirm (Loom A12.16.e) reads one dry run for its list, and it is exactly what the take-out will do.
  - An agent can try a take-out first.
- **One code path,** so a later change to the take-out reaches its dry run unasked.
- **A dry run is a write transaction that rolls back.** It waits for, and briefly holds up, writes to the same node and concept header. It costs what a take-out costs, which is one node's memberships.
- **The write path can roll back any write's answer.** `adopt` could move onto `RolledBack` and drop its own catch. That is a possible tidy-up, not a task.
- **Two dry-run styles.** Read-only: `delete-node`, `delete-set`, `delete-concept`, `remove-property` and `export nostr`. Rolled back: `adopt` and `remove-from-concept`. A later operation picks by whether its answer can be read without writing.
- **A12.15.b edits the catalog's `remove-from-concept` row too,** which is one line of the table. Whichever branch merges second resolves that line. Neither touches the other's lines of `remove-from-concept.js`. That was checked against `origin/A12.15.b-safety-switch`, and the parent session agreed on 2026-12-20.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- `src/operations/write.js`:
  - `class RolledBack { constructor(data) { this.data = data; } }`, exported beside `applyWrite` and `writeStep`.
  - In `writeStep`, after the `passedBy` block and before `recordChange`: when `out && out.dryRun === true`, build `data` as today, then:
    - with `batch`, throw the `Error` of Decision 3;
    - otherwise, throw `new RolledBack({ ...data, change: null })`.
  - In `applyWrite`, catch `RolledBack` around each `attempt` and return `e.data`, without `afterCommit`.
  - The header's numbered list gains the step: "when apply answers `dryRun: true`, it records no entry and throws RolledBack, so the transaction rolls back, and applyWrite answers its data". Cite this ADR.
- `src/operations/catalog/graph/remove-from-concept.js`:
  - `inputs.dryRun` as Decision 1, and `const dryRun = inputs.dryRun === true;` at the top of `apply`.
  - At step 10, build the answer once. When `dryRun`, return `{ data: { ...answer, outcome: 'would-remove', note: <Decision 4> }, changes, dryRun: true }`. Otherwise return as today.
  - Change nothing in steps 1 to 9. In particular, leave line 26's requires and step 6's firmware check as they are: A12.15.b changes those two lines.
  - The schema and description changes of Decision 5. The header comment names this story and ADR beside ADR 0022.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the §2 row for `remove-from-concept` names `dryRun`, `would-remove` and this ADR.
- `clients/cli/skill/SKILL.md`: the Remove section's bullet "A node out of one concept or set, the node kept: `graph remove-from-concept`" adds that its `dryRun` answers `would-remove` with each link that would go and the concepts the node would leave.
- The `/docs` entry follows from the declaration. The CLI takes `--dryRun true` from it, as it does for `delete-node`, with no client change.
- **Phase 3, the Tester's:**
  - the dry-run suite on the fake graph, which rolls back on a throw;
  - a write-path case for `RolledBack`, including the batch `Error`;
  - any existing assertion on remove-from-concept's inputs or outcome enum that now changes.

  Per the story, no test flips the firmware safety switch.

## Out of scope

- Moving `adopt`, or any read-only dry run, onto `RolledBack`.
- A dry run of a batch step.
- Dry runs for `add-to-concept`, `move-element` and `create-set` (the story's out of scope).
- New refusals, and a `blocked` answer.
