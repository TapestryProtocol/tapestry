# ADR 0001: `delete-node` takes `dryRun`

**Status:** Accepted
**Date:** 2026-12-14
**Story:** `engineering-team/stories/tapestry-explorer-change/1-delete-node-dry-run.md`
**Amends:** `engineering-team/decisions/graph-operations-first-slice/0026-delete-node.md`, Decisions 1, 2 and 11 (its input, its steps and its answer). Every other decision of ADR 0026 stands.

## Context

`graph delete-node` (`src/operations/catalog/graph/delete-node.js`, ADR graph-operations-first-slice/0026) deletes one of the instance's own elements in one transaction, through the write path (`src/operations/write.js`, `writeStep`). Its steps (ADR 0026 Decision 2):

1. `not-installed` with no assistant key.
2. Lock the node (`S.lockNode`).
3. Read whose it is (`U0`): no node is the repeat (`already-gone`) or `unknown-node`; then `N.refuseUnlessOwn` (`person-node`, `placeholder-node`, `not-own-node`).
4. Its concepts and kind: `made-elsewhere`, `firmware-node`, `not-an-element`, then `holds-elements` from `D2` (the nodes a class-thread link runs to from it).
5. Lock its concepts' headers.
6. Count its relationships (`D3`): `too-many-relationships` over 10,000.
7. Read it whole (`N.wholeNodeOf`) and make the record (`Removal.recordsOf`).
8. Delete its tags and it (`D6_TAG`, `D6_NODE`), and answer `deleted` with the node, its concepts, the relationships removed, the tag count, `letterRemains`, `cacheRemains`, `deletion: null` and a note.

The write path records a change entry only when `apply` answers changes (`data.change = changes.length ? recordChange(…) : null`), so an `apply` that answers `changes: []` writes nothing and answers `change: null`.

`delete-set` and `delete-concept` take `dryRun` through `_removal.js`: `INPUTS.dryRun`, `carryOut` (no locks, no delete, `changes: []`), the outcomes `would-delete` and `blocked`, and `reasons`, each `{ code, kind, count, nodes, message, clearedByWithLinks }` (`REASON`). A dry run there is still refused for what the node is (`not-a-set`, `not-own-node`, `firmware-node`, `too-many-relationships`); only what is in its way becomes a reason.

The Explorer's confirm card (Loom A12.1, PR #465, guide section "Confirm before a destructive change") reads the dry run's answer: one row for each relationship and tag that goes, and, on `blocked`, a failure panel listing each thing in the way with its way on. A12.11 and A12.13 build the same card on `delete-set` and `delete-concept`, so the three answers should read alike where they overlap.

## Options considered

### Option A — `dryRun` in delete-node's own steps
`delete-node` keeps its steps and answer, and branches on `dryRun` at three points: it takes no lock (steps 2 and 5), it answers `blocked` where it would refuse `holds-elements` (step 4), and it deletes nothing and answers `changes: []` (step 8). Its answer gains `reasons`, shaped as `_removal.js`'s `REASON`.

- Pros: the answer without `dryRun` is unchanged but for an empty `reasons`, so every caller and the handles of `test/operations/graph/delete-node.test.js` (DN0 to DN39) stand. The dry run runs the same reads as the delete, so its list is what the delete takes (AC2). The reason reads like `delete-set`'s, so the Explorer's failure panel takes both.
- Cons: two dry-run paths in the catalog, `_removal.js`'s and this one, that a later change must keep alike.

### Option B — Move delete-node onto `_removal.carryOut`
Give `delete-node` the shared steps: `gather`, `reasonsOf`, `carryOut`, and `_removal.js`'s `RESULT`.

- Pros: one dry-run path for all three deletes.
- Cons: `reasonsOf` adds checks `delete-node` lacks today (`claimed`, `still-linked`, `in-use`), so the real delete would start refusing nodes it deletes now, which the story puts out of scope. The answer would change shape (`nodes` and `counts` in place of `node` and `tags`), breaking every caller of `delete-node`. `holds-elements` has no place in `reasonsOf`'s kinds.

### Option C — A separate read, `describe-delete-node`
A read operation that answers what `delete-node` would take, leaving `delete-node` as it is.

- Pros: no change to a write.
- Cons: a fourth operation for what `delete-set` and `delete-concept` do with an input. Its reads would be a copy of `delete-node`'s, which can drift apart from them, so AC2 would hold only by care.

## Decision

We chose **Option A**, because it is the only option that leaves the real delete as it is today, while the dry run reads the same statements the delete reads.

**1. The input.** `delete-node` takes `dryRun` (optional boolean), declared as `{ schema: { type: 'boolean' }, description: 'true: change, lock and record nothing, and answer what the same call would take (would-delete), or what is in its way (blocked)' }`, the wording of `_removal.js`'s `INPUTS.dryRun`. It does not take `INPUTS.withLinks`: `delete-node` takes every relationship with it already. `repeatKey` stays `['node']`; a dry run changes nothing, so it is safe to repeat too.

**2. The steps with `dryRun: true`.** Only `inputs.dryRun === true` is a dry run.
- Step 1 as today.
- Step 2: no lock.
- Step 3 as today: no node is `already-gone` (with the deletion's entry) or `unknown-node`; the own refusals as today.
- Step 4: `made-elsewhere`, `firmware-node` and `not-an-element` refuse as today. Where `D2` finds nodes below, the dry run answers `blocked` (Decision 3) and goes no further: a dry run stops where the real call stops, so it never answers `too-many-relationships` for a node whose real call says `holds-elements`.
- Step 5: no lock.
- Steps 6 and 7 as today: `too-many-relationships` refuses as today; the node is read whole and the record made, so the relationships listed are those the delete would remove.
- Step 8: nothing is deleted. The answer is `would-delete` (Decision 4), with `changes: []`.

**3. `blocked`.** The answer: `outcome: 'blocked'`, `node` and `concepts` as a delete answers them, `relationships: []`, `tags: 0`, `letterRemains` and `cacheRemains` from the node's facts, `deletion: null`, and `reasons`, one reason:

```
{ code: 'holds-elements', kind: 'elements-through', count: <how many D2 found, at most CAP + 1>,
  nodes: <the first 20 by tapestryKey, as R.nodeOf answers them>,
  message: "<n> node(s) are elements through it: <the first five, as the refusal names them>. The way on: graph remove-from-concept takes a node out of a concept, and graph remove-relationship takes a class-thread link out",
  clearedByWithLinks: false }
```

Its fields are `_removal.js`'s `REASON` fields, so one reader takes reasons from all three deletes. Its `code` is `holds-elements` and its `kind` is `elements-through`, which `delete-node` declares itself (`REASON` in `delete-node.js`, `code` enum `['holds-elements']`, `kind` enum `['elements-through']`); `_removal.js`'s enums are left as they are. When `D2` finds more than `CAP` nodes, `count` is `CAP + 1` and the message says "more than 10,000", as the refusal does. The note: `Nothing changed: a dry run. <label> can't be deleted until everything in reasons is out of the way.`

For `R.nodeOf`, `D2` returns the author too: its `RETURN` becomes `R.nodeColumns('m')` (`m.tapestryKey AS tapestryKey, coalesce(m.tapestryValue, m.name) AS name, m.uuid AS address, m.pubkey AS author`). The real call's refusal message reads only `tapestryKey` and `name`, so it is unchanged.

**4. `would-delete`.** The answer a delete gives, with `outcome: 'would-delete'`, `reasons: []`, `deletion: null`, and the note in the conditional: `Nothing changed: a dry run. The same call without dryRun deletes <label>, with <n> relationships and <m> tags.`, then the letter and cache sentences as the delete's note says them, with "would stay" for "stays". `change` is `null`, from the write path.

**5. The answer's schema.** `outcome`'s enum becomes `['deleted', 'already-gone', 'would-delete', 'blocked']`. `reasons` is added and required: an array of `REASON`, empty unless `blocked`. `relationships`' description adds "empty for already-gone and blocked". The description's paragraphs gain one, after the first: call it with `dryRun: true` first; it changes nothing and answers `would-delete` with what would go, or `blocked` with what is in its way; the refusals are the same with or without it.

**6. Without `dryRun`.** Every step and refusal as ADR 0026 has them; the answer adds `reasons: []`.

## Consequences

- The Explorer's confirm card (A12.14) can read one call for its list, and its failure panel can read `reasons` from all three deletes.
- `test/operations/graph/delete-node.test.js` DN13 (the declaration: inputs, refusals) and DN2 (the answer) change: the inputs now name `dryRun`, and the answer has `reasons`. Phase 3 updates them.
- The catalog's §2 row for `delete-node` (`docs/GRAPH_OPERATIONS_CATALOG.md`) and `clients/cli/skill/SKILL.md`'s Remove section change; the `/docs` entry follows from the declaration.
- Two dry-run implementations now exist. A later story that moves `delete-node` onto `_removal.js` (if `claimed` and `still-linked` come to `delete-node`) would merge them; this ADR names that as a possible follow-up, not a task.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- `src/operations/catalog/graph/delete-node.js`:
  - `inputs`: add `dryRun` as Decision 1.
  - `D2`: `RETURN DISTINCT ${R.nodeColumns('m')} ORDER BY tapestryKey LIMIT ${CAP + 1}`.
  - A `REASON` constant as Decision 3, and the `result.schema` changes of Decision 5. The `description` paragraph of Decision 5.
  - `apply`: `const dryRun = inputs.dryRun === true;`. Wrap the two `S.lockNode` calls in `if (!dryRun)`. At `holds-elements`, when `dryRun`, return the `blocked` answer of Decision 3 with `changes: []`. Skip the delete loop (`D6_TAG`, `D6_NODE`) and its count check when `dryRun`; return the `would-delete` answer of Decision 4 with `changes: []`. Add `reasons: []` to the `deleted` answer and to `repeatOf`'s.
  - Its header comment names this story and ADR beside ADR 0026.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the §2 row for `delete-node` names `dryRun`, `would-delete`, `blocked` and `reasons`, and this ADR.
- `clients/cli/skill/SKILL.md`: the Remove section's first line stays true ("Each delete takes `dryRun`"), and the `delete-node` bullet says what its dry run answers. If PR #464 has merged by then, this replaces its sentence.
- The CLI takes `--dryRun true` from the declaration, as it does for `delete-set`; no client code changes.
- `test/helpers/graphFake.js` may need to run `D2` with its new `RETURN`: if it does not, the Tester extends it in Phase 3.

## Out of scope

- New reasons for the real delete to stop (`claimed`, `still-linked`, `in-use`): the story's out of scope.
- `withLinks` on `delete-node`.
- Moving `delete-node` onto `_removal.js`.
- The Explorer's confirm card (Loom A12.14).
