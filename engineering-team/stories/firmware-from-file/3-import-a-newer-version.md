# Story 3: Import a newer version of a tapestry

**Status:** Done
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

## Deviations

Logged by the Implementer, 2026-12-10.

- **"No longer in the file" (AC4), the rule chosen.** When the file's root is already here, the import takes the scope `export file` would take of that tapestry on this instance, before writing: what its graph lists and imports, their concepts' nodes and the instance's own property trees. Every node in that scope that the file doesn't hold is kept and reported `no-longer-in-file`, with its address, key and name.
  - When the root is new here, nothing is reported.
  - A node someone added to the tapestry on this instance is reported the same way. It too is "in this tapestry here, not in the file", and it is kept.
  - A node an earlier version brought that nothing in the tapestry here reaches any more isn't reported. Only the graph says what the tapestry holds; there is no record of earlier imports.
  - To share export's reading, `propertyTreesOf` moved from `export/file.js` into `export/_scope.js`. Export's behaviour is unchanged, and its suites pass.
- **Relationships between another author's nodes (AC3, AC6).** "Exactly the file's" applies between two of the file's nodes here when at least one of them is this instance's own. Between two of another author's nodes, a missing relationship is added, and nothing is removed or changed. Removing one would change what another author's letters say, which AC6 rules out.
- **`graphContext` is set aside when comparing tags.** A json tag's `graphContext` is local by definition (BIBLE §21), and export strips it, so no file carries one. So a node that differs only by it counts as unchanged, and keeps it. A changed node's tags are replaced by the file's, without it, and the value-store copy is re-derived after the commit. Without this, a file read back into the instance that made it would "change" every node that had one.
- **`already-here` now means only "arrived mid-import".** A node of this instance's own or of another author's that arrives at a file address between the import's read and its write refuses the file, since the keys its links were given would be stale. The story named another author's node; an own node arriving is refused the same way, and FO7 stays as it was. The words now say to import the file again.
- **Left-out links already here** are neither restored nor reported. Before, each import re-`MERGE`d them and reported `link-restored`, so the same file twice would have said it restored links.
- **Relationship properties.** A relationship here whose properties differ from the file's is set to them. It is counted in `counts.relationshipsChanged` and, when nonzero, in a `relationships-changed { count }` change entry, so that write is recorded too.
- **Relationships are compared as a set** by start, type and end, between two nodes held here. Two copies of one relationship here are both removed, or both updated. A relationship the file lists twice between two held nodes is written once. To a node made by the import, story 2's behaviour stands.
- **`landed`** still counts only the nodes made, as in story 2. Changed nodes are in `counts.changed` and `changed`.
- **The answer** gains `counts.changed`, `counts.unchanged`, `counts.relationshipsRemoved` and `counts.relationshipsChanged`. It also gains `changed`, each `{ address, key, name, what }`, with `what` naming `labels`, `properties` and `tags` as they differ. `counts.relationships` and `relationshipsByType` count only the relationships made, which for a first import is all of the file's.
- **The page** keeps story 2's tables by label and by type, which count what is made. It adds a summary line above them (nodes to create, change and leave unchanged; relationships to add and remove), and the list of changed nodes. When nothing would change, the line says so. `no-longer-in-file` is its own report group.
- **Re-aimed story-2 tests** (`test/operations/import/file-overlap.test.js`):
  - FO1 (the same file twice) now expects all unchanged and the graph as it was.
  - FO2 (back into the instance that made it) now expects nothing to make or change, and the graph unchanged.
  - FO3 (B's own widget header already here) now expects that node changed to the file's version, keeping its key, and named alone as changed.
  - FO4 (a bare placeholder) now expects it filled, keeping its key.
  - FO7 and the rest are unchanged.
- **The test engine** (`test/helpers/cypherEngine.js`) can't read `x.props.k`. So the update statement sends each kept property as a field of its row, null where the file has none. Neo4j reads both forms alike.
- **A known limit.** An own node already here with no `tapestryKey` (`lifecycle migrate` gives every node one) gets the import's new key when it changes. If it is unchanged and a new relationship reaches it, that write finds no node by key, and the whole import rolls back.

## Linked artifacts
- ADR: none; the approach is above (lighter process, operator 2026-12-10)
- Test plan: none separate; the tests are listed above
- Review: engineering-team/reviews/firmware-from-file/3-import-a-newer-version.md
