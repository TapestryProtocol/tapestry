# Story 3: Import a newer version of a tapestry

**Status:** Approved
**Created:** 2026-12-10
**Type:** Feature

## Background

The operator, Avi and David build firmware concepts on their own instances and pass them to each other as tapestry files. Story 1 exports such a file, and story 2 imports it. But story 2 refuses a file if any of its nodes are already here. So once David has imported Avi's tapestry, Avi's next version of it is refused. Sharing work back and forth is the main loop, so this story makes it work.

**The rule (operator, 2026-12-10):** the file's version replaces yours, nodes and links, all or nothing. You see what will change before you confirm.

**Lighter process (operator, 2026-12-10).** This story has no separate design document or test plan. The approach is written below, the operator approves it here, the Implementer builds it with tests, and one review closes it.

## User-facing description

As one of the people sharing firmware, I want to import a newer version of a tapestry I already imported, and see what it changes first, so that my instance has the latest version.

## Acceptance criteria

- [ ] **AC1: A newer version updates.**
  - **Given** an instance that already holds nodes at some of the file's addresses, **when** the file is imported, **then** each of those nodes ends up with exactly the file's labels, properties and tags.
  - Nodes in the file but not here are created, as in story 2.
  - The import is no longer refused `already-here` for this instance's own nodes.
- [ ] **AC2: Keys stay put.**
  - A node that was already here keeps its tapestryKey.
  - Links to it, from inside the file or from anywhere else on the instance, still name it.
- [ ] **AC3: Relationships match the file.**
  - Between two nodes the file holds, the relationships are exactly the file's: missing ones are added, ones the file no longer has are removed, and properties are set to the file's.
  - Relationships to nodes outside the file are left alone, apart from story 2's restored links.
- [ ] **AC4: Nothing is deleted.**
  - A node an earlier version brought, but this version doesn't hold, stays as it is and is reported "no longer in the file".
  - Deleting it is left to the person.
- [ ] **AC5: The preview says what changes.**
  - Before anything is written, the preview counts the nodes it would create, change and leave unchanged, and the relationships it would add and remove.
  - It names each node it would change.
  - Importing the same file twice changes nothing the second time and says so.
- [ ] **AC6: Other people's nodes aren't overwritten.** Another author's node already here is reused, as in story 2, and never changed.
- [ ] **AC7: All or nothing,** as in story 2: a refusal or a failure leaves the graph as it was.
- [ ] **AC8: The page.** The Import from file dialog shows the counts and the list of nodes it would change, then Import or Cancel.

## Approach (in place of an ADR)

**Matching.** Matching is by address, after the key swap and the address recomputing, exactly as story 2 computes them. A node of this instance's own at a file address is changed, not refused.

**Changing a node,** in story 2's single transaction:
- set its properties to the file's, removing any others the file's list of kept properties covers;
- set its labels to the file's, removing kept labels the file doesn't list;
- replace its tags, deleting its old tag nodes and writing the file's, the way seed-firmware rewrites a node;
- keep its key, `created_at` and every relationship to nodes outside the file.

A node whose properties, labels and tags already equal the file's is left untouched and counted unchanged.

**Relationships between two file nodes:**
- add the ones the file has that are missing;
- delete the ones not in the file;
- set the properties of the rest.

`HAS_TAG` is never touched this way.

**Bookkeeping.**
- The change entry gains `nodes-changed { count, nodes }` and `relationships-removed { count }`.
- The value-store copies are re-derived after commit for every created or changed node.

**Code.** The work is in `src/operations/catalog/import/file.js` and `_file.js`. Story 2's `already-here` refusal for own nodes goes, and the refusal code stays declared for another author's node arriving mid-import.

**The page.** It adds the changed list and the create/change/unchanged counts to `ImportFromFile.jsx`, with the changed nodes first.

**Docs.** It updates `docs/TAPESTRY_GRAPH_FILE.md`'s reading section and the catalog row.

**Tests.** Extend `test/operations/import/`:
- import the dummy into world B, change it on A, re-export and re-import;
- the same file twice (no changes);
- a removed relationship;
- a node dropped from the file (kept, reported);
- a node edited locally on B (overwritten);
- another author's node untouched;
- a failure mid-update rolls back.

Story 2's overlap tests that expect `already-here` for own nodes are re-aimed to expect an update.

## Out of scope

- Deleting nodes the file no longer holds.
- Merging, where both sides keep their edits.
- Import from a URL; a fresh clone reporting firmware installed. Those stay later stories.
- The known limits of story 2 (ledger `2026-12-10-import-file-known-limits`).

## Open questions

None. The rule is the operator's, 2026-12-10.

## Linked artifacts
- ADR: none; the approach is above (lighter process, operator 2026-12-10)
- Test plan: none separate; the tests are listed above
- Review: (filled in after Review phase)
