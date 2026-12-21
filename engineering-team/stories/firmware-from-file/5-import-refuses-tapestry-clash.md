# Story 5: `import file` refuses a clash between two tapestries

**Status:** Proposed
**Created:** 2026-12-21
**Type:** Feature

## Background

Story 3 allowed `import file` to update any of this instance's own nodes already at an address in the file, assuming the existing node came from an earlier version of the same tapestry. When an instance holds one tapestry and imports a second, *different* tapestry that brings a concept with the same key — and therefore the same address under this instance's assistant pubkey — `import file` treats the existing concept and its core nodes as an older version of the arriving tapestry and overwrites them.

One author holds no two concepts with the same key (`concept-slug-unique`, `docs/GRAPH_RULES.md`). Because imported tapestries install as the instance's own nodes under its assistant key, two different tapestries sharing a concept key cannot both own that concept. The import must refuse the second tapestry cleanly before writing anything, while continuing to update a newer version of the same tapestry and reuse another author's nodes unchanged.

## User-facing description

As an instance owner importing tapestry files, I want `import file` (and `--dryRun`) to refuse a file when any of its own nodes would overwrite a node belonging to a different tapestry already here, or bring a concept whose key another tapestry already holds, naming every clash and writing nothing, so that installing a second tapestry can never silently overwrite the first.

## Acceptance criteria

- [ ] **AC1: Clash between two tapestries refuses all writes.**
  - **Given** an instance that already holds a tapestry containing an own node at an address (or an own concept with a concept key), **when** a file for a *different* tapestry arrives carrying an own node at that address (or an own concept with that concept key), **then** `import file` refuses the whole file with HTTP 409 `held-by-another-tapestry` and writes nothing: node, relationship and change-entry counts and graph state are identical before and after.
- [ ] **AC2: Every clash is listed, never truncated.**
  - The refusal names every clash — whether one, three, or fifty or more — in both its error text (ending `Nothing was imported.`) and its structured `clashes` list: each clash carries the existing node's `key` (`tapestryKey`), `address`, `name`, `conceptKey` (for concept headers), `existingTapestry` (already there) and `incomingTapestry` (arriving).
- [ ] **AC3: `--dryRun` matches.**
  - Calling `import file` with `dryRun=true` on a clashing file returns the exact same `409` `held-by-another-tapestry` refusal and writes nothing.
- [ ] **AC4: Re-import and upgrade of the same tapestry are unchanged.**
  - Re-importing the same tapestry, or importing a newer version of it — including a tapestry that contains nested sub-tapestries — succeeds with the exact same answer and graph state as before.
- [ ] **AC5: Other authors' nodes are still reused.**
  - A node authored by another pubkey at the same address across two different tapestries is still reused untouched and reported `already-here-reused`.
- [ ] **AC6: Ownership is graph-structural.**
  - How the graph decides which tapestry owns an existing own node is recorded in ADR `firmware-from-file/0002` Amendment 2, using `export/_scope.js` rather than name heuristics, with explicit boundaries for standalone non-tapestry nodes and nested sub-tapestries.

## Concepts touched

No concept definitions are added or changed. The change applies to `import file` (`src/operations/catalog/import/file.js`, `_file.js`, and `src/operations/refusal.js`).

## Out of scope

- Interactive reconciliation or merging two clashing tapestries.
- Renaming concepts or rewriting keys at import time.
- Refusing standalone own nodes that belong to no tapestry (preserving story 3's standalone-node and bare-placeholder behaviour and firmware import over a seeded instance).

## Linked artifacts

- ADR: `engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md` (Amendment 2, Proposed)
- Test plan: `engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.test-plan.md`
- Docs: `docs/TAPESTRY_GRAPH_FILE.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`
