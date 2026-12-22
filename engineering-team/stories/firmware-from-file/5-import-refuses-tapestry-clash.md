# Story 5: `import file` refuses a clash with another tapestry or hand-made own node

**Status:** Proposed
**Created:** 2026-12-21
**Type:** Feature

## Background

Story 3 allowed `import file` to update any of this instance's own nodes already at an address in the file, assuming the existing node came from an earlier version of the same tapestry. When an instance holds one tapestry and imports a second, *different* tapestry that brings a concept with the same key — and therefore the same address under this instance's assistant pubkey — `import file` treats the existing concept and its core nodes as an older version of the arriving tapestry and overwrites them.

One author holds no two concepts with the same key (`concept-slug-unique`, `docs/GRAPH_RULES.md`). Because imported tapestries install as the instance's own nodes under its assistant key, two different tapestries sharing a concept key cannot both own that concept. The import must refuse the second tapestry cleanly before writing anything, while continuing to update a newer version of the same tapestry and reuse another author's nodes unchanged.

## User-facing description

As an instance owner importing tapestry files, I want `import file` (and `--dryRun`) to refuse a file when any of its own nodes would change an existing own node belonging to a different tapestry or belonging to no tapestry (other than a bare placeholder), or bring a concept whose key an existing own concept outside this tapestry already holds at another address, naming every clash and writing nothing, while allowing unchanged nodes (such as an installed base tapestry carried whole by a layered tapestry) to pass cleanly.

## Acceptance criteria

- [ ] **AC1: Clash with another tapestry or hand-made own node refuses all writes.**
  - **Given** an instance that holds an own node outside the arriving tapestry's scope (belonging to another tapestry or to no tapestry, including seeded firmware, other than a bare placeholder), **when** a file arrives that would change that node, or bring an own concept with the same concept key at a different address, **then** `import file` refuses the whole file with HTTP 409 `held-by-another-tapestry` and writes nothing: node, relationship and change-entry counts and graph state are identical before and after.
- [ ] **AC2: Every clash is listed, never truncated.**
  - The refusal names every clash — whether one, three, or fifty or more — in both its error text (ending `Nothing was imported.`) and its structured `clashes` list: each clash carries `address`, `key` (`tapestryKey`), `name`, `conceptKey` (for concept headers), `reason` (`'address'` or `'concept-key'`), `incomingAddress` (when `reason` is `'concept-key'`), `existingTapestry` (`{ address, key, name }` or `null` when the node belongs to no tapestry) and `incomingTapestry`.
- [ ] **AC3: `--dryRun` matches.**
  - Calling `import file` with `dryRun=true` on a clashing file returns the exact same `409` `held-by-another-tapestry` refusal and writes nothing.
- [ ] **AC4: Unchanged nodes, re-import, upgrade, and bare placeholders still work.**
  - An own node whose content would not change is never a clash (layered tapestries carrying an unchanged base pass in either install order; links from the layer's own node to a base node stay allowed, while removing/altering a base link, adding a link between two base nodes, or changing a base node is refused on first and every later import because a tapestry carried in `graph.imports` is not counted as the arriving file's own). Re-importing or upgrading the same tapestry — including inner tapestries in `graph.nodes`, or when a pre-existing duplicate concept key already sits at another address — succeeds. Bare placeholders (no content, no `created_at`) are filled in, receive `created_at`, and stay protected afterwards, and filled placeholders are treated as live nodes consistently via shared `isBarePlaceholder`. Seeded firmware nodes are not exempt from clash checks; firmware reaches an instance via `lifecycle seed-firmware` until signed files exist.
- [ ] **AC5: Other authors' nodes are still reused.**
  - A node authored by another pubkey at the same address across two different tapestries is still reused untouched and reported `already-here-reused`.
- [ ] **AC6: Ownership and exemptions are graph-structural.**
  - How the graph decides tapestry ownership (`export/_scope.js` excluding imported tapestries), bare placeholders, seeded firmware, and the remaining boundaries are recorded in ADR `firmware-from-file/0002` Amendment 2.

## Concepts touched

No concept definitions are added or changed. The change applies to `import file` (`src/operations/catalog/import/file.js`, `_file.js`, and `src/operations/refusal.js`).

## Out of scope

- Interactive reconciliation or merging two clashing tapestries.
- Renaming concepts or rewriting keys at import time.

## Linked artifacts

- ADR: `engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md` (Amendment 2, Proposed)
- Test plan: `engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.test-plan.md`
- Docs: `docs/TAPESTRY_GRAPH_FILE.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`
