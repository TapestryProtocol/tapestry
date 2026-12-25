# Story 5: `import file` refuses a clash with another tapestry, installed firmware, or hand-made own node

**Status:** Proposed
**Created:** 2026-12-21
**Type:** Feature

## Background

When an instance holds tapestries, seeded firmware, or hand-made own concepts, `import file` must check ownership from what the instance holds before writing anything. One author holds no two concepts with the same key (`concept-slug-unique`, `docs/GRAPH_RULES.md`). Two different tapestries sharing a concept key cannot both own that concept, seeded firmware changes only through `lifecycle seed-firmware`, and a file must only update a tapestry rooted at an existing tapestry node on this instance.

At the same time, layered tapestries built on an installed base (through `graph.imports`) carry the base unchanged, layers own links with at least one end among their own nodes, and another author's nodes stay reused unchanged.

## User-facing description

As an instance owner importing tapestry files, I want `import file` (and `--dryRun`) to validate the root and installed-firmware record, refuse duplicate concept keys within one file, refuse claims on another tapestry's nodes and changes to another tapestry's, firmware's, or hand-made nodes, leave non-own left-out links unmade and reported, and report every tapestry added or updated and every hand-made concept taken over.

## Acceptance criteria

- [ ] **AC1: Root, installed-firmware record, duplicate-key, and clash checks refuse all writes.**
  - A root naming an existing non-tapestry node is refused `409 not-a-tapestry`; a root that is absent or a bare placeholder is allowed.
  - A file holding a node at the installed-firmware record address is refused `409 firmware-record` (with or without the record present); `export file` omits it and reports `left-out-installed-firmware`.
  - A file holding two concept headers by the same author with the same concept key is refused `400 bad-record`; different authors sharing a concept key are accepted.
  - Any file giving a tapestry (in the file or already here) a new direct hold on another tapestry's node or changing which tapestry wins ownership of a node (even unchanged), creating or filling a missing or bare-placeholder node at a seeded firmware address in state `listed`, changing an existing own node belonging to another tapestry, installed firmware, or no tapestry (other than a bare placeholder), adding/changing/removing a link with neither end among the file's own nodes, or introducing a duplicate concept key at another address is refused `409 held-by-another-tapestry` with zero graph changes.
- [ ] **AC2: Every clash is listed, never truncated.**
  - The refusal names every clash — whether one, three, or fifty or more — in both its error text (ending `Nothing was imported.`) and its structured `clashes` list: `{ address, key, name, conceptKey?, reason, incomingAddress?, existingTapestry, firmware?, claim?, incomingTapestry }`. Seeded firmware refusals state the node is part of the installed firmware, never "belongs to no tapestry".
- [ ] **AC3: `--dryRun` matches.**
  - Calling `import file` with `dryRun=true` returns the exact same refusals, `tapestries.{added,updated}`, and `takenOverConcepts` as a real run and writes nothing.
- [ ] **AC4: Layered tapestries, layer links, left-out links, hand-made takeovers, and bare placeholders.**
  - Layered tapestries carrying an installed base via `graph.imports` unchanged pass in either install order; a layer may add, change, and remove its own links to base nodes, while links with neither end among the file's own nodes are refused in `relationships` and reported `link-not-restored` when carried in `left-out-link` reports.
  - `tapestries.added` and `tapestries.updated` name every tapestry the file adds or updates (unchanged carried bases are neither); `takenOverConcepts` names every hand-made concept belonging to no tapestry that a tapestry comes to hold unchanged (listed or reached through a set, plain graph, or restored link).
  - Bare placeholders (`NostrEvent` with no `created_at`, no name, no text and no tags) are recognised identically across every reader via shared `isBarePlaceholder` / `barePlaceholderCypher`; once filled, they receive `created_at` and stay protected.
  - Seeded firmware nodes are never a file's own (listing unchanged passes for live nodes; creating or filling a missing or bare-placeholder seeded address in state `listed`, or any change, is refused as part of the installed firmware; ownership walks do not follow firmware concepts' sets; `unlisted`/`unread` refuses changes with a working next step).
- [ ] **AC5: Other authors' nodes are still reused.**
  - A node authored by another pubkey at the same address across two different tapestries is reused untouched and reported `already-here-reused`.
- [ ] **AC6: Ownership rules, docs, and stopgaps are recorded.**
  - How ownership, the tie-breaker stopgap, the same-root stopgap, bare placeholders, and firmware rules work are recorded in ADR `firmware-from-file/0002` Amendment 2, `docs/TAPESTRY_GRAPH_FILE.md`, and `docs/GRAPH_OPERATIONS_CATALOG.md`.

## Concepts touched

No concept definitions are added or changed. The change applies to `import file` and `export file` (`src/operations/catalog/import/file.js`, `_file.js`, `export/file.js`, `export/_scope.js`, and `src/operations/refusal.js`).

## Out of scope

- Interactive reconciliation or merging two clashing tapestries.
- Renaming concepts or rewriting keys at import time.
- Signed tapestry files or a per-node provenance record of which tapestry brought each node.

## Linked artifacts

- ADR: `engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md` (Amendment 2, Proposed)
- Test plan: `engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.test-plan.md`
- Docs: `docs/TAPESTRY_GRAPH_FILE.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`
