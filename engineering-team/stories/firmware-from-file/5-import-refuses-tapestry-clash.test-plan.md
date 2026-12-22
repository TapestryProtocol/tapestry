# Test Plan: Story 5 — `import file` refuses a clash between two tapestries

**Story:** `engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.md`
**ADR:** `engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md` (Amendment 2, Proposed)
**Date:** 2026-12-21

## What these tests prove

On `origin/staging`, importing a second tapestry that defines a concept with the same key as an already-installed tapestry answers `200` and silently overwrites the first tapestry's concept. These tests prove that after the change:

1. Two different tapestries sharing one concept, three concepts, or seven concepts (56+ clashing nodes) refuse the second import with `409` `held-by-another-tapestry`, list every single clash with no cap, and leave node, relationship and change-entry counts and graph state identical before and after.
2. A second tapestry bringing an own concept with the same concept key at a different (nonce) address is likewise refused `409` `held-by-another-tapestry` with `reason: 'concept-key'`.
3. `--dryRun` returns the exact same refusal and writes nothing.
4. Re-importing or upgrading the same tapestry — including a tapestry carrying internal sub-tapestries — behaves byte-for-byte as before, and an unrelated second tapestry installs cleanly beside it.
5. Another author's node shared by two different tapestries is still reused untouched (`already-here-reused`).

## Test infrastructure

- Stack-free harness (`test/helpers/fileImportFixtures.js`, `test/helpers/fileExportFixtures.js`, `test/helpers/cypherGraphFake.js`) over generic made-up tapestries exported by the real `export file` operation.
- Suite file: `test/operations/import/file-clash.test.js` (auto-discovered by `test/operations.test.js`).
- Same-tapestry byte-for-byte comparison against `origin/staging`: run with an external comparison script over identical seeded graphs for both re-import and upgrade.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| Declaration & catalog exposure | `FC1`: `held-by-another-tapestry` declared at `409` in `file.js` and listed by `GET /api/tapestry/operations` | `file-clash.test.js` | integration |
| AC1, AC2 (one clashing concept) | `FC2`: Alpha Pack then Beta Pack sharing `quantity`; refused `409`, all 8+ nodes listed with key, name, `conceptKey`, Alpha Pack & Beta Pack; zero graph/count changes; non-clashing `bolt` absent | `file-clash.test.js` | integration |
| AC1, AC2 (three clashing concepts) | `FC3`: Trio Pack A then Trio Pack B sharing `amber`, `beryl`, `coral`; all 3 headers and 24+ core nodes listed; zero writes; `quartz` absent | `file-clash.test.js` | integration |
| AC3 (`--dryRun`) | `FC4`: dry run of 1-concept and 3-concept clashes matches real import refusal verbatim and writes nothing | `file-clash.test.js` | integration |
| AC2 (50+ clashes, no truncation) | `FC5`: 7 concepts (56+ nodes) clashing; all listed in `body.clashes` and `body.error`, no `and N more`; zero writes | `file-clash.test.js` | integration |
| AC1, AC2 (concept-key clash at different address) | `FC6`: Nonce Pack carrying `quantity~1` with concept key `quantity`; refused `409` in dry run and real import with `reason: 'concept-key'`; zero writes | `file-clash.test.js` | integration |
| AC4, AC6 (nested sub-tapestries, upgrade, unrelated pack) | `FC7`: Outer Release containing Inner Sub re-imports and upgrades cleanly; Garden Pack installs beside it; Intruder Pack refused and attributed once to Outer Release | `file-clash.test.js` | integration |
| AC5 (other author reused) | `FC8`: Cat Pack One and Cat Pack Two both include another author's `cat` header; second pack succeeds with `counts.reused === 1` and `cat` untouched | `file-clash.test.js` | integration |
| AC6 (docs & records) | `FC9`: `docs/TAPESTRY_GRAPH_FILE.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`, and ADR 0002 Amendment 2 document `held-by-another-tapestry`, full clash shape, exemptions and boundaries | `file-clash.test.js` | unit |
| AC4 (unchanged nodes & layered tapestries) | `FC10`: four install-order rows for layered tapestries and identical concepts pass 200 with 0 changed in dry run and real; altered base refused 409 | `file-clash.test.js` | integration |
| AC1, AC2 (hand-made concept protection) | `FC11`: hand-made concept belonging to no tapestry refused 409 when changed or key-clashed (`existingTapestry: null`, `"belongs to no tapestry"`), passes 200 when unchanged; dry run and real agree | `file-clash.test.js` | integration |
| AC4, AC6 (placeholder & seeded firmware exemptions) | `FC12`: bare placeholder filled in and firmware arriving over a seeded instance pass 200; hand-made concept on the same seeded instance still refused 409 | `file-clash.test.js` | integration |
| AC1 (second check inside write transaction) | `FC13`: mid-transaction concept-key and address clashes injected after `tapestryLock` via `meanwhile` are refused 409 and rolled back | `file-clash.test.js` | integration |
| Regression | Existing `import/*` (with `FO3` re-aimed for hand-made concept protection), `export/*`, `firmware*`, `help-matches-answers`, `catalog-counts`, `failure-answers-scan`, `no-task-ids-in-operation-texts`, `scripts/harness-lint.sh` | existing suites | full gate |
