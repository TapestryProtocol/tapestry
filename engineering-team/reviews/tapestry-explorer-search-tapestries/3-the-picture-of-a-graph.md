# Review: Story 3, The picture of a graph

**Reviewer:** Carbon (acting as Reviewer)
**Date:** 2026-12-12
**Diff:** `git diff 4a3b204eb...18f35266d` (commit `18f35266d`)

## Quality gates (run by reviewer)

- [x] **Full `npm test`, run `20261212T214836Z-8485-d250`.** `npm run gate:status` reads: `20261212T214836Z-8485-d250 started 2026-12-12T21:48:36.406Z on 18f35266 — FAIL, exit 1, 12117 passed, 3 failed, 670 skipped, 640/640 suites; failed: router-stream-limit-on-connect`.
  - **`router-stream-limit-on-connect`** (`P1`, `P2`, `P3`, 3 failed of 26): spawns `patches/strfry-router/apply-patches.sh`, which runs GNU `sed -i 's|...|...|'`. As `test/router-stream-limit-on-connect.test.js:14` states, that suite requires GNU `sed` (as in the Linux container build), whereas this macOS host carries BSD `/usr/bin/sed`. The diff touches zero strfry or router files; CI runs it on Ubuntu with GNU `sed`.
  - **Every other suite (639 of 640)** passed (609 passed, 30 live-stack suites skipped cleanly with zero live container touched, `~/.tapestry/lmdb` absent before and after).
  - **Story and cross-cutting suites** (passed / failed / skipped):
    - `operations/graph/picture`: 5 / 0 / 0 (`GP1` to `GP5`)
    - `operations/graph/loops-sweep`: 34 / 0 / 0 (`SW24` and `SW33` included)
    - `operations/catalog-counts`: 15 / 0 / 0
    - `operations/help-matches-answers`: 24 / 0 / 0
    - `external-cli`: 55 / 0 / 0
    - `openapi-coverage` and `openapi-document`: 0 failed
    - `tapestry-explorer-picture-lib`: 6 / 0 / 0 (`PL1` to `PL6`)
    - `tapestry-explorer-picture`: 8 / 0 / 0 (`PP1` to `PP8`)
    - `tapestry-explorer-wiring`: 11 / 0 / 0 (`S1` to `S7`)
    - `tapestry-explorer-tokens`: 9 / 0 / 0 (`T1` to `T8`)
    - `tapestry-explorer-lib`: 8 / 0 / 0
    - `tapestry-explorer-nodes`: 30 / 0 / 0 (`NP1` to `NP30`)
    - `tapestry-explorer-page`: 37 / 0 / 0 (`P0` to `P37`)
    - All remaining `tapestry-explorer-*` suites (`gate`, `menu`, `table-lib`, `table`, `concept-lib`, `concept`, `word-lib`, `word`, `nodes-lib`): 0 failed
- [x] `npm run test:playwright`: skipped (no live stack running; UI and routing verified stack-free through `test/helpers/jsxRender.js`).
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] _Lint, typecheck and standalone build scripts are unconfigured at the root._

## Spec adherence

- [x] Every acceptance criterion has passing tests:

  | Criterion | Passing tests |
  |---|---|
  | AC-1: `"Picture"` tab (`X172`), `/explorer/picture` address, history push, `K1` head, `"Picture"` card head + `X185` | `PP1`, `NP1`, `NP2`, `P12`, `PL1`, `S2`, `S4` |
  | AC-2: Reading-size 5-column layout, focusable `L8` scroll region (`--picture-max-h`), pairs, lone headers, omitted orphan supersets, 70-char name cut, `pov=everyone` | `GP2`, `PL3`, `PL5`, `PP2` |
  | AC-3: Orthogonal gutter lines, dashed joins (property `ENUMERATES`, JSON Schema `ENUMERATES`, nested sets), `X186` choice buttons, `X184` own-concept button (`L24`), `RT3`/`RT4`/`RT5`/`L10` accessible names | `GP3`, `PL3`, `PL4`, `PL5`, `PP2`, `PP3`, `PP4` |
  | AC-4: `"Filter these concepts by name"` (`X79[0]`) mutes in place, pair selection toggles both cards, `X184` and line target selection, fixed host DOM and `Tab` order | `PL3`, `PP3`, `PP4`, `PP5` |
  | AC-5: `"Fit all"` (`L11`), `ceil(sqrt(2 * n))` plot, 3 mark looks, selected 24 px name band, zoom buttons, drag pan, focused-only wheel zoom, foot order (`X182`, `X181`, `X180`, `L9` + `X186`, `X188` + `"Open Concepts"`) | `PL6`, `PP6`, `PP7` |
  | AC-6: Label-anchored Cypher on large graphs and cyclic class threads, reading state (`X189` + 3 still bars), failure state (`X45` + `"Open Concepts"` + `"Try again"`), empty graph (`L16` + `"Open Concepts"`), `401`/`403` gate handoff, token-only CSS | `GP1`, `GP4`, `GP5`, `SW24`, `SW33`, `PP8`, `T8` |

- [x] No criterion is silently dropped. Owner-instance check-figure geometry (`98` concepts: `92` pairs and `6` lone headers producing `1944 x 6624 px` reading size and `14 x 7` / `1096 x 396 px` `"Fit all"` plot) is verified in `PL5` and `PL6`.
- [x] No behavior added beyond the story. The Phase 4 commit (`18f35266d`) touches zero files under `test/`.

## ADR adherence

- [x] Files changed in `18f35266d` match ADR `0001-the-picture-of-a-graph.md`'s Implementation notes 16 for 16 with zero unplanned files.
- [x] Layering and module boundaries respected: `src/operations/catalog/graph/picture.js` sits in the graph catalog, `src/lib/explorerPicture.js` is dependency-free CommonJS (zero `require` and zero `import`) aliased in `ui/vite.config.js`, and `GraphPicture.jsx` reads through `readAll.js`'s `useReadOne`.
- [x] No new dependencies added.

## Concept-graph integrity

- [x] Handles stay in `kind:pubkey:slug` form via runtime key resolution (`reads.js` and `_concepts.js`'s `rel()`). No file holds a hardcoded 64-character hex key.
- [x] No concept or firmware definition changed; no firmware reinstall is required.
- [x] `graph picture` reads installed relationship names through `_concepts.js`'s `rel()` and `reads.js` conventions (`C2` and `C3`).

## Things tests can't catch

- [x] No secrets, no leftover debug logging or `console.log`, and no commented-out code.
- [x] **Cypher 5 and cyclic class threads:** Every opening `MATCH` in `src/operations/catalog/graph/picture.js` anchors on `:ConceptHeader|ListHeader` or `:Superset`. `propagationStatement` (`picture.js:42-54`) deduplicates `a` immediately after `[:${T.PROP}*0..]->(a)` with `WITH DISTINCT a` and `R.trust('a')` before expanding `(a)-[:${T.PROP}]->(b)`, matching `_conceptParts.js` and `SW29`, and `computeSetOwners` (`picture.js:91-132`) performs a bounded minimum-depth BFS that stops at paired superset boundaries.
- [x] **Security and injection:** Relationship type names come solely from `_concepts.js`'s `rel()`, and user-supplied `pov` is validated against `R.POV_INPUT`'s schema and `R.resolvePov` before parameterized execution. `filterText` runs purely in client memory via lowercase `includes`.
- [x] **Concurrency and stale responses:** `GraphPicture.jsx` delegates fetching and retry numbering to `readAll.js`'s `useReadOne`, whose cleanup drops stale responses and forwards `401` and `403` to `onReadStatus`.
- [x] **Accessibility and motion:** Every CSS rule under `.explorer-picture-*` uses design tokens (`T8`), sets zero transitions or animations (`B35`), keeps `44 px` minimum target height (`--control-h` / `TARGET_H`), scopes wheel zoom strictly to `el.contains(document.activeElement)` (`PictureCanvas.jsx:59`, `FitAllPlot.jsx:52`), and keeps host DOM order fixed (`lines`, `cards`, `labels`, `ownButtons`, `targets`).

## House rules check

- [x] Concept Graph API authority respected; protected rulebook and firmware paths untouched.
- [x] No new lint, typecheck or build tooling introduced.

## Product-guide adherence

- [x] Copy matches `product-team/guides/tapestry-explorer-design-words.md` verbatim across all 17 added ids (`RT3`, `RT4`, `RT5`, `L8`, `L9`, `L10`, `L11`, `L24`, `X45`, `X180`, `X181`, `X182`, `X184`, `X185`, `X186`, `X188`, `X189`) plus `FILLS.theWholeGraph`, `K1`, `L4`, `L16`, `X33`, `X79`, `X84`, `X172`, and `X183`.
- [x] Design-guide patterns honored: token-only SVG strokes and `currentColor` arrowheads, designed reading, failed, and empty states (`B34`), and exact wireframe metrics (`R3-GraphPicture` and `R3-GraphPictureAll`).

## Findings

### Blocking

None.

### Non-blocking

1. **`ui/src/pages/explorer/explorer.css:1063-1069` — equal-specificity ordering when a selected pair is also muted by the name filter.** `.explorer .explorer-picture-node-muted .explorer-picture-node-btn` (`1067`) follows `.explorer .explorer-picture-node-selected .explorer-picture-node-btn` (`1063`) at equal specificity. When a reader selects a concept and then types a filter string that excludes it, both cards keep the `2 px` `--text-link` outline and `semibold` weight while the button text takes `--text-muted`. That visual combination is coherent (selected outline + filtered-out text), though swapping the two rules is a two-line option if `--text-body` should take precedence on selected muted cards.
2. **`ui/src/pages/explorer/GraphPicture.jsx:102-105` — card state when a future caller re-reads in place.** Today `GraphPicture` issues one read per mount (or on `"Try again"` from the failed state), so `read.state === READING` only occurs before any picture has rendered or after a failure. When queue story 20 or 22 switches the graph in view, mounting `GraphPicture` keyed by graph id will preserve this clean transition into the reading skeleton.

### Harness friction

1. None.

## Verdict

**PASS**

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place (`engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.md`).
- [x] Completion detection performed against `engineering-team/audits/tapestry-explorer-first-version/book.md` and recorded in chat.
