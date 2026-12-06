# Review: Story 52 — vanished nodes, and headers by their index

**Reviewer:** Claude Fable (acting as Reviewer; it wrote none of the diff)
**Date:** 2026-12-03
**Diff:** `git diff 8b514bcfb..049bfac96`. The commit after it holds the findings' fixes.

## Quality gates (run by the reviewer)

- [ ] `npm test`: not run here. The machine runs other Tapestry instances. The pull request's CI runs it.
- [x] `add-relationship` 13, `link-set` 22, `mark-field` 17, `headers-by-key` 2, on `049bfac96`.
- [x] Twelve mutations: eight caught, four survived (finding 6).

Run by the builder: every file under `test/operations/`, 123 of 123, 1,650 passed, 0 failed, 20 skipped, on `049bfac96`; 1,651 passed, 0 failed, 20 skipped on the commit with the fixes. Neo4j's plan for `headersByKey` was read on a throwaway Neo4j: the story's Notes. Not run on a live Neo4j: a `MERGE` that waits on a delete not yet committed.

## Spec adherence

- [x] AC1 to AC3 are met. `count(r)` always answers one row: 0 when a `MATCH` found no node, 1 or more when the link was made or was there.
- [x] The other six places that `MERGE` a link throw when it joins no nodes, as the story says.

## Findings

### Blocking

None.

### Non-blocking (fixed after `049bfac96`, unless it says otherwise)

1. The story's Notes said no other read finds a header with no label. One that walks to it can. Reworded.
2. The Notes left out `POST /api/tapestry-key/initialize`, which sets a key and no label. Named.
3. `add-relationship.test.js` started its run before AR13. Moved to the end.
4. The fake's comment said a `MERGE` of a relationship, and its code took any `MERGE`. The code now takes a relationship's alone.
5. HK2 read each folder's own files and one way to write such a read. It reads the folders inside them, and any `WHERE` after the `MATCH`.
6. Mutations that survived. LS23 covers `link-set`'s repeat that raced, and AR13, LS22 and MF17 now check that the deleted node stays gone. Left: which of the two inputs `link-set` names when both are gone, and `requireLink`'s last throw, which nothing reaches.
7. Both ledger rows were OPEN. Closed.

### Harness friction

1. none

## Verdict

**PASS**

## On PASS

- [x] Story `**Status:**` flipped to `Done`. The pull request's CI is still to come.
