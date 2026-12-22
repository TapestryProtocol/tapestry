# Test Plan: Story 5 — `import file` refuses a clash with another tapestry or hand-made own node

**Story:** `engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.md`
**ADR:** `engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md` (Amendment 2, Proposed)
**Date:** 2026-12-22

## What these tests prove

On `origin/staging`, importing a second tapestry that defines a concept with the same key as an already-installed tapestry or hand-made concept answers `200` and silently overwrites the existing concept. These tests prove that after the change:

1. Two different tapestries sharing one concept, three concepts, or seven concepts (56+ changing nodes) refuse the second import with `409` `held-by-another-tapestry`, list every single changing clash with no cap, and leave node, relationship and change-entry counts and graph state identical before and after.
2. A second tapestry introducing an own concept with the same concept key at a different (nonce) address is likewise refused `409` `held-by-another-tapestry` with `reason: 'concept-key'`, while re-importing or upgrading an existing tapestry whose concept keeps its key still succeeds even when a duplicate concept key already sits at another address.
3. `--dryRun` returns the exact same refusal and writes nothing.
4. Re-importing or upgrading the same tapestry — including a tapestry carrying inner tapestries in `graph.nodes` — succeeds (bringing a previously dropped `no-longer-in-file` node back changed is refused `409` as a standalone node), and an unrelated second tapestry installs cleanly beside it.
5. Layered tapestries carrying an installed base unchanged pass `200` in either order, links from the layer's own node to a base node pass `200` on first and second import, and altering a base node, removing or changing a base link, or adding a link between two base nodes is refused `409` on first and every later import in any order, as is an older layer arriving after a base upgrade.
6. Hand-made own concepts and seeded firmware nodes belonging to no tapestry are refused `409` when changed (both ordinary files and firmware's own file over seeded firmware) or key-clashed; bare placeholders receive `created_at` when filled and stay protected afterwards, and filled placeholders are treated as live across `import file`, `update-node`, `delete-node`, `export nostr`, `import nostr`, and `describe-tapestry`.
7. Another author's node shared by two different tapestries is still reused untouched (`already-here-reused`).

## Test infrastructure

- Stack-free harness (`test/helpers/fileImportFixtures.js`, `test/helpers/fileExportFixtures.js`, `test/helpers/cypherGraphFake.js`) over generic made-up tapestries exported by the real `export file` operation.
- Suite files: `test/operations/import/file-clash.test.js` (auto-discovered by `test/operations.test.js`), plus placeholder-unification checks in `update-node-shared.test.js` (`SN14`), `nostr-letters.test.js` (`EL13`), `nostr-own.test.js` (`IW8`), and `describe-tapestry.test.js` (`DT6`).

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| Declaration & catalog exposure | `FC1`: `held-by-another-tapestry` declared at `409` in `file.js` and listed by `GET /api/tapestry/operations` | `file-clash.test.js` | integration |
| AC1, AC2 (one clashing concept) | `FC2`: Alpha Pack then Beta Pack sharing `quantity` with differing content; refused `409`, changing clash(es) listed with key, name, `conceptKey`, Alpha Pack & Beta Pack; zero graph/count changes; non-clashing `bolt` absent | `file-clash.test.js` | integration |
| AC1, AC2 (three clashing concepts) | `FC3`: Trio Pack A then Trio Pack B sharing `amber`, `beryl`, `coral` with differing content; all 3 changing concept headers listed; zero writes; `quartz` absent | `file-clash.test.js` | integration |
| AC3 (`--dryRun`) | `FC4`: dry run of 1-concept and 3-concept clashes matches real import refusal verbatim and writes nothing | `file-clash.test.js` | integration |
| AC2 (50+ clashes, no truncation) | `FC5`: 7 concepts (56+ changing nodes) clashing; all listed in `body.clashes` and `body.error`, no `and N more`; zero writes | `file-clash.test.js` | integration |
| AC1, AC2 (concept-key clash at different address) | `FC6`: Nonce Pack carrying `quantity~1` with concept key `quantity`; refused `409` in dry run and real import with `reason: 'concept-key'`; zero writes | `file-clash.test.js` | integration |
| AC4, AC6 (inner sub-tapestries, upgrade, unrelated pack) | `FC7`: Outer Release containing Inner Sub in `graph.nodes` re-imports and upgrades cleanly; Garden Pack installs beside it; Intruder Pack refused and attributed once to Outer Release | `file-clash.test.js` | integration |
| AC5 (other author reused) | `FC8`: Cat Pack One and Cat Pack Two both include another author's `cat` header; second pack succeeds with `counts.reused === 1` and `cat` untouched | `file-clash.test.js` | integration |
| AC6 (docs & records) | `FC9`: `docs/TAPESTRY_GRAPH_FILE.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`, and ADR 0002 Amendment 2 document `held-by-another-tapestry`, full clash shape, `graph.imports` rule, seeded firmware refusal and signed files, bare placeholder recognition, and remaining boundaries | `file-clash.test.js` | unit |
| AC4 (unchanged nodes, layered tapestries, first-import link guards) | `FC10`: four install-order rows for layered tapestries and identical concepts pass 200 with 0 changed in dry run and real; altered base node, removed base link, changed base link, and added link between two base nodes refused 409; added link from layer's own node to base node passes 200 | `file-clash.test.js` | integration |
| AC1, AC2 (hand-made concept protection) | `FC11`: hand-made concept belonging to no tapestry refused 409 when changed or key-clashed (`existingTapestry: null`, `"belongs to no tapestry"`), passes 200 when unchanged; dry run and real agree | `file-clash.test.js` | integration |
| AC4, AC6 (placeholder protection & seeded firmware refusal) | `FC12`: bare placeholder filled in receives `created_at` and stays protected afterwards; undated filled placeholder (`NostrEvent`, null `created_at`, real content) also protected, key-checked, and exported; both ordinary file and firmware's own file changing seeded firmware refused 409 (dry & real) with nothing written and no node left held by ordinary file; hand-made concept on seeded instance refused 409 | `file-clash.test.js` | integration |
| AC1 (second check inside write transaction) | `FC13`: mid-transaction concept-key and address clashes injected after `tapestryLock` via `meanwhile` are refused 409 and rolled back | `file-clash.test.js` | integration |
| AC4 (pre-existing duplicate concept key) | `FC14`: re-importing (dry and real) and upgrading (dry and real) Alpha Pack succeeds 200 when another `quantity~1` concept with key `quantity` already sits in the graph | `file-clash.test.js` | integration |
| AC4 (second-import base guards, any order, older layer after base upgrade) | `FC15`: second import of layer altering base node or adding/removing/changing base links refused 409 dry & real with nothing written; unchanged second import 200 with 0 changed; second import adding layer->base link 200; reverse order (layer first, base, altered layer) 409; older layer after base upgrade 409 with base upgrade intact | `file-clash.test.js` | integration |
| AC4 (shared `isBarePlaceholder` across operations) | `SN14`, `EL13`, `IW8`, `DT6`: filled placeholder treated as live while bare placeholder keeps placeholder semantics in `update-node`, `delete-node`, `export nostr`, `import nostr`, and `describe-tapestry` | respective suites | integration |
| Regression | Existing `import/*` (with `FO3` re-aimed for hand-made concept protection), `export/*`, `firmware*`, `help-matches-answers`, `catalog-counts`, `failure-answers-scan`, `no-task-ids-in-operation-texts`, `scripts/harness-lint.sh` | existing suites | full gate |
