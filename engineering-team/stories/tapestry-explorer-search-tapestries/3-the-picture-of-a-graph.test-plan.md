# Test Plan: Story 3 of tapestry-explorer-search-tapestries: The picture of a graph

**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0001-the-picture-of-a-graph.md`
**Date:** 2026-12-12

Every suite in this plan is stack-free. The catalog read `graph picture` runs through `test/helpers/operationsHarness.js` over a hand-seeded graph executed by `test/helpers/cypherEngine.js`. The pure geometry, routing and words modules load directly under Node. The Explorer routes and Picture page render in Node through `test/helpers/jsxRender.js` with the stand-in router and fetch harness used by the Nodes and Concept page suites. Every expected UI string is parsed at run time from `product-team/guides/tapestry-explorer-design-words.md`.

## Names this plan fixes

### `graph picture` (`src/operations/catalog/graph/picture.js`, ADR Decision 1)

- **Declaration:** `group: 'graph'`, `name: 'picture'`, `kind: 'read'`, `access: 'owner-and-admins'`, route `GET /api/tapestry/graph/picture`, command `tapestry graph picture`.
- **Inputs:** `pov` alone (`R.POV_INPUT`). Not paged: `cursor` and `limit` are refused `unknown-input` (400), an invalid `pov` is refused `unknown-pov` (400), unauthenticated callers receive `401`, and non-admin callers receive `403`.
- **Answer:** `{ pov, kept, leftOut, pairs, relationships, joins }`, with those six keys and no other:
  - `pov`: `R.POV` (`owner` by default, `everyone` when `pov=everyone`).
  - `kept` and `leftOut`: integer counts of keyed `ConceptHeader|ListHeader` nodes kept and left out by `pov`.
  - `pairs`: ordered by `nameOrder` (name without case, then name as written, then `tapestryKey`, null or empty name last). Each item is `{ concept, superset, ownProperties }`:
    - `concept`: `R.NODE` (`address`, `author`, `name`, `own`, `tapestryKey`).
    - `superset`: `R.NODE` for the first kept `:Superset` linked from `concept` by `IS_THE_CONCEPT_FOR` under `nameOrder`, or `null` for a lone concept header. A `:Superset` whose concept header is absent from kept headers appears nowhere in `pairs`.
    - `ownProperties`: list of `{ tapestryKey, name, superset }` (ordered by `nameOrder`, deduplicated by `tapestryKey`) for kept `:Property` nodes of `concept` enumerated (`ENUMERATES`) by `concept`'s paired superset.
  - `relationships`: list of `{ type, from, to, fromConcept, toConcept }`, sorted by `type`, then `from`, then `to`:
    - `IS_THE_CONCEPT_FOR` from each pair's `concept.tapestryKey` to its `superset.tapestryKey` (`fromConcept === toConcept === concept.tapestryKey`).
    - `IS_A_SUPERSET_OF` between two distinct pairs' paired supersets (`fromConcept !== toConcept`).
    - `HAS_ELEMENT` from a pair's paired superset directly to any kept concept header (`fromConcept` and `toConcept` may match, as for firmware's `concept header` element of its own superset).
  - `joins`: list of `{ concepts: [keyA, keyB], items }`, one entry per unordered pair of distinct concepts `{keyA, keyB}` sorted by their index in `pairs` (`index(keyA) < index(keyB)`). `items` holds deduplicated `{ kind, type, from: { tapestryKey, name }, to: { tapestryKey, name }, fromConcept, toConcept }` sorted by `kind`, `type`, `from.tapestryKey`, `to.tapestryKey`, where `kind` is:
    - `'property'`: `(supersetA)-[:ENUMERATES]->(propertyB)` where `A !== B`;
    - `'schema'`: `(supersetA)-[:ENUMERATES]->(jsonSchemaB)` where `A !== B`;
    - `'set'`: `(setA)-[:IS_A_SUPERSET_OF]->(setB)` across concepts `A !== B` along `A`'s class-thread sets (without crossing another concept's paired superset), excluding direct paired-superset-to-paired-superset `IS_A_SUPERSET_OF` edges (which belong to `relationships`).
- **Scale and label anchoring:** Every Cypher statement executed by `graph picture` (aside from `reads.js`'s `NostrUser` probe on `pov=owner`) anchors its opening `MATCH` on `:ConceptHeader|ListHeader`, `:Superset`, `:Property`, or `:JSONSchema`. None opens with an unanchored `:TapestryNode` or `:Set` scan.
- **Read-only and key hygiene:** Opens only `graph.read`, writes no node or relationship, signs nothing, and holds no 64-character hex literal.

### `src/lib/explorerAddress.js` (ADR Decision 4)

- Exports `PICTURE_PATH = '/explorer/picture'` alongside existing exports (`CONCEPTS_PATH`, `NODES_PATH`, `NODE_PATH`, `TABS`, `conceptPath`, `tabOf`, `nodePath`).

### `src/lib/explorerWords.js` (ADR Decision 5)

- `WORDS` gains 17 ids verbatim from `product-team/guides/tapestry-explorer-design-words.md`:
  - Single strings: `RT3`, `RT4`, `RT5`, `L8`, `L9`, `L10`, `L11`, `L24`, `X181`, `X182`, `X185`, `X188`, `X189`.
  - Lists of strings: `X45` (2), `X180` (4), `X184` (2), `X186` (3).
- `FILLS` gains `theWholeGraph: 'the whole graph'`, keeping all earlier keys unchanged.

### `src/lib/explorerPicture.js` (new, pure CommonJS, zero `require` and zero `import`, alias `@tapestry/explorerPicture`; ADR Decisions 2 and 3)

- **Constants:** `CARD_W = 312`, `CARD_H = 72`, `PAIR_GAP = 96`, `PAIR_H = 240`, `BASE_COL_GUTTER = 96`, `COL_LANE_STEP = 16`, `BASE_ROW_GUTTER = 96`, `ROW_LANE_FIRST = 36`, `ROW_LANE_STEP = 40`, `WHOLE_GRAPH_COLS = 5`, `LABEL_CHAR_W = 8`, `LABEL_H = 16`, `TARGET_H = 44`, `DASHED_TARGET_W = 44`, `OWN_BTN_W = 144`, `OWN_BTN_TOP = 98`, `FIT_MARK_W = 56`, `FIT_HEADER_H = 16`, `FIT_GAP_H = 8`, `FIT_SUPERSET_H = 12`, `FIT_COL_PITCH = 80`, `FIT_ROW_PITCH = 60`, `FIT_NAME_BAND_H = 24`, `ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2]`, `DEFAULT_ZOOM_INDEX = 2`, `OPENING_TYPES = ['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF']`.
- **Functions:**
  - `cutCardName(name)`: returns `''` for null or empty input; returns `name` unchanged up to 70 characters; cuts strings over 70 characters to `name.slice(0, 69) + '…'`.
  - `shownNodeName(node, WORDS)`: returns `cutCardName(node.name)` when `node.name` is non-empty text, else `WORDS.X84`.
  - `matchesPictureFilter(pair, filterText)`: returns `true` when trimmed `filterText` is empty, else whether `(pair.concept.name || '')` holds trimmed `filterText` ignoring case.
  - `legendLines(x182)`: splits `WORDS.X182` into its two sentences `[solidLine, dashedLine]` without retyping them.
  - `ownConceptText(count, WORDS, fill)`: `WORDS.X184[1]` for `1`, `fill(WORDS.X184[0], { n })` with en-US commas for `count > 1`, `null` for `count <= 0`.
  - `ownConceptLabel(count, conceptName, WORDS, fill)`: `fill(WORDS.L24, { words, concept: conceptName })`, or `null` for `count <= 0`.
  - `lineAccessibleName(edge, nodesByKey, WORDS, fill)`: builds plain accessible text from `RT5` (bold markers stripped), `RT3`, `RT4`, or `L10`.
  - `visibleEdges({ pairs, relationships, joins, pressedTypes, selectedConcept, scope })`: returns `{ internal, solid, dashed }`. On `scope === 'whole'`, inter-pair edges draw only when `selectedConcept` is one of the edge's concepts. A dashed join between `A` and `B` is included only when no currently included solid edge in `solid` connects `A` and `B`.
  - `arrowHeadPath(x1, y1, x2, y2)`: returns a closed 3-vertex SVG `<path>` string at `(x2, y2)` aligned with the orthogonal segment `(x1, y1) -> (x2, y2)`.
  - `layoutGraphPicture({ pairs, relationships, joins, pressedTypes, selectedConcept, filterText, cols, scope, WORDS, fill })`: computes `{ width, height, cols, rows, colXs, rowYs, colGutters, rowGutters, cards, lines, labels, ownButtons, targets }` with orthogonal gutter lane routing where no segment is diagonal or crosses any card, solid tips stop `1 px` short of card edges, gutters widen in `16 px` (columns) and `40 px` (rows) steps when lane counts demand, and dashed `44 x 44 px` targets step by `48 px` along their segment to avoid overlap.
  - `layoutFitAll({ pairs, selectedConcept, filterText })`: computes `{ cols, rows, plotWidth, plotHeight, hostHeight, marks, selectedBand }` with `cols = Math.ceil(Math.sqrt(2 * n))`, `56 x 16 px` header marks, `56 x 12 px` superset marks `8 px` below (absent on lone headers), `80 x 60 px` pitch, `'default' | 'matched' | 'selected'` mark looks, and `24 px` name band below the selected mark.
  - `stepZoom(zoomIndex, delta)`: steps `zoomIndex` by `-1`, `0`, or `+1` clamped to `[0, ZOOM_STEPS.length - 1]`.

### UI components (`ui/src/pages/explorer/`, ADR Decision 4)

- `GraphTabs.jsx` links all three entries of `WORDS.X172` (`CONCEPTS_PATH`, `NODES_PATH`, `PICTURE_PATH`).
- `explorerRoutes.jsx` mounts `{ path: 'picture', element: <PicturePage /> }`.
- `PicturePage.jsx`, `GraphPicture.jsx`, `PictureCard.jsx`, `PictureCanvas.jsx`, `FitAllPlot.jsx`, and `PictureFoot.jsx` render the whole-graph Picture tab and its reading, failed, empty, `"Reading size"`, and `"Fit all"` states.

### Updates to earlier stories' suites in Phase 3

- `test/registry.js`: register `tapestry-explorer-picture-lib.test.js` and `tapestry-explorer-picture.test.js`.
- `test/tapestry-explorer-wiring.test.js`: add `'explorerPicture'` to `ALIASED_MODULES` (`S2`) and `'/api/tapestry/graph/picture'` to `ADDRESSES` (`S4`).
- `test/tapestry-explorer-nodes.test.js`: update `NP1` and `NP2` so `tabState(nav)` expects all three tabs of `X172` (`"Concepts"`, `"Nodes"`, `"Picture"`).
- `test/tapestry-explorer-page.test.js`: update `P12` and `P16` so `ConceptsPage`'s tab row under `"Whole graph"` includes `X172[2]` (`"Picture"`).
- `test/operations/graph/loops-sweep.test.js` (`SW24`, `SW33`): register `src/operations/catalog/graph/picture.js` in `READERS` (`paths: 1`, `ops: ['graph picture']`) and exercise `graph picture` (`pov=everyone`) over the six class-thread loops in `SW33`, verifying completion within `CALL_MS`, unique pairs/relationships/joins, both directions of the `Waters` superset loop, zero self-joins on same-concept loops, the `schema` join from `Fish` into `Cats schema`, and the `set` join through `Over` from `shelf` to `json-data-type`.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1: `"Picture"` tab, `/explorer/picture` address, history, `K1`, `"Picture"` card head + `X185` | `PP1`, `NP1`, `NP2`, `P12`, `PL1`, `S2`, `S4` | `test/tapestry-explorer-picture.test.js`, `test/tapestry-explorer-nodes.test.js`, `test/tapestry-explorer-page.test.js`, `test/tapestry-explorer-picture-lib.test.js`, `test/tapestry-explorer-wiring.test.js` | integration / unit |
| AC-2: Reading-size 5-column layout, `L8` focusable scroll region, pairs, lone headers, omitted orphan supersets, 70-char name cut, `pov=everyone` | `GP2`, `PL3`, `PL5`, `PP2` | `test/operations/graph/picture.test.js`, `test/tapestry-explorer-picture-lib.test.js`, `test/tapestry-explorer-picture.test.js` | integration / unit |
| AC-3: Orthogonal solid lines, dashed joins (property `ENUMERATES`, JSON Schema `ENUMERATES`, nested sets), `X186` relationship choices, `X184` own-concept button (`L24`), `RT3`/`RT4`/`RT5`/`L10` accessible names | `GP3`, `PL3`, `PL4`, `PL5`, `PP2`, `PP3`, `PP4` | `test/operations/graph/picture.test.js`, `test/tapestry-explorer-picture-lib.test.js`, `test/tapestry-explorer-picture.test.js` | integration / unit |
| AC-4: `"Filter these concepts by name"` (`X79[0]`) mutes in place, pair selection toggles both cards, `X184` and line target selection, fixed DOM / `Tab` order | `PL3`, `PP3`, `PP4`, `PP5` | `test/tapestry-explorer-picture-lib.test.js`, `test/tapestry-explorer-picture.test.js` | integration / unit |
| AC-5: `"Fit all"` (`L11`), `ceil(sqrt(2*n))` plot, 3 mark looks, selected name band, zoom buttons, drag pan, focused-only wheel zoom, foot order (`X182`, `X181`, `X180`, `L9` + `X186`, `X188` + `"Open Concepts"`) | `PL6`, `PP6`, `PP7` | `test/tapestry-explorer-picture-lib.test.js`, `test/tapestry-explorer-picture.test.js` | integration / unit |
| AC-6: Label-anchored Cypher on large graphs, reading state (`X189` + 3 still bars), failure state (`X45` + `"Open Concepts"` + `"Try again"`), empty graph (`L16` + `"Open Concepts"`), `401`/`403` gate handoff, token-only CSS | `GP1`, `GP4`, `GP5`, `SW24`, `SW33`, `PP8`, `T8` | `test/operations/graph/picture.test.js`, `test/operations/graph/loops-sweep.test.js`, `test/tapestry-explorer-picture.test.js`, `test/tapestry-explorer-tokens.test.js` | integration / unit |

## Edge cases

- [x] Empty graph (`0` concept headers): `graph picture` returns `{ kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] }` after statement 1 (`GP4`), and the card renders `NothingToShow` with `L16` (`{graph}: "this graph"`) and `"Open Concepts"` (`PP8`).
- [x] Orphan `:Superset` with no concept header in view (call 50), keyless or `{}`-keyed headers/supersets, and another author's unscored concept (`pov=owner` vs `pov=everyone`): excluded or counted in `leftOut` accurately (`GP2`).
- [x] Firmware `concept header` element of its own superset (`(superset)-[:HAS_ELEMENT]->(header)` within one pair): omitted when `HAS_ELEMENT` is unpressed, and routed cleanly through outer gutters without crossing cards or colliding with `IS_THE_CONCEPT_FOR` or `X184` when `HAS_ELEMENT` is pressed (`GP3`, `PL5`, `PP4`).
- [x] Both `ENUMERATES` shapes (`Superset -> Property` and firmware `Superset -> JSONSchema`, call 47) and nested set containment produce dashed joins, while direct superset-to-superset `IS_A_SUPERSET_OF` produces a solid relationship and suppresses any dashed join between the same two pairs while drawn (`GP3`, `PL4`, `PP3`).
- [x] Multi-lane congestion and target collision: multiple inter-pair edges sharing a column or row gutter widen that gutter in `16 px` or `40 px` steps without crossing cards, and adjacent dashed-line targets shift by `48 px` so no two targets overlap (`PL5`).
- [x] Large non-concept graph (>50,000 `TapestryNode` / `NostrUser` / `Set` nodes): `graph picture` executes only label-anchored statements on `:ConceptHeader|ListHeader`, `:Superset`, `:Property`, and `:JSONSchema` (`GP4`).
- [x] Wheel events over the scroll box when focus sits outside the picture region do not zoom or `preventDefault()`, whereas wheel events while focus sits on or inside the scroll region step zoom and call `preventDefault()` (`PP7`).
- [x] Stale in-flight responses and `401`/`403` responses on `/api/tapestry/graph/picture`: `401` and `403` forward to `onReadStatus` (`PP8`).

## Test infrastructure

- Test framework: Node runner (`node test/test.js`, or direct `node <suite-file>`). Full gate verdict is read via `npm run gate:status`.
- Concept Graph API: stack-free via `test/helpers/operationsHarness.js` and `test/helpers/cypherEngine.js` (`engine: 'cypher'`). No live Docker stack required.
- Firmware state: none required (`firmwareList: false` in `picture.test.js` so synthetic seeds control exact counts).
- Fixtures: synthetic concept-structure graph seeded inside `test/operations/graph/picture.test.js`, plus owner-instance check-figure geometry (`98` concepts: `92` pairs and `6` lone headers -> `1944 x 6624 px` reading size and `14 x 7` / `1096 x 396 px` `"Fit all"` plot) in `test/tapestry-explorer-picture-lib.test.js`.

## How to run

Targeted suites:
```
node test/operations/graph/picture.test.js
node test/tapestry-explorer-picture-lib.test.js
node test/tapestry-explorer-picture.test.js
node test/tapestry-explorer-wiring.test.js
node test/tapestry-explorer-nodes.test.js
node test/tapestry-explorer-page.test.js
```

Full gate:
```
GATE_LABEL=picture-of-a-graph npm test
npm run gate:status
```

## Verification

Confirmed on 2026-12-12 at commit `151b8fe95` (pre-implementation) that every new and updated test fails for the expected pre-implementation reason:

- `test/operations/graph/picture.test.js`: `GP1` to `GP5` fail because `src/operations/catalog/graph/picture.js` does not exist yet (and `GP5` also notes `docs/GRAPH_OPERATIONS_CATALOG.md` and `clients/cli/skill/SKILL.md` do not list `graph picture` yet).
- `test/tapestry-explorer-picture-lib.test.js`: `PL1` to `PL6` fail because `src/lib/explorerPicture.js` does not exist yet, `src/lib/explorerAddress.js` exports no `PICTURE_PATH`, and `src/lib/explorerWords.js` lacks the 17 new picture word ids and `FILLS.theWholeGraph`.
- `test/tapestry-explorer-picture.test.js`: `PP1` to `PP8` fail because `PicturePage.jsx`, `GraphPicture.jsx`, `PictureCard.jsx`, `PictureCanvas.jsx`, `FitAllPlot.jsx`, `PictureFoot.jsx`, and `src/lib/explorerPicture.js` do not exist yet, and `explorerRoutes.jsx` has no `picture` route.
- `test/tapestry-explorer-wiring.test.js`: `S2` fails on missing `@tapestry/explorerPicture` alias/include in `ui/vite.config.js`, and `S4` fails because no Explorer file names `/api/tapestry/graph/picture` yet (the other 9 tests pass).
- `test/tapestry-explorer-nodes.test.js`: `NP1` and `NP2` fail because `GraphTabs.jsx` renders 2 tabs rather than all 3 tabs of `X172` (the other 28 tests pass).
- `test/tapestry-explorer-page.test.js`: `P12` fails because `GraphTabs.jsx` does not render `"Picture"` between `"Nodes"` and `CP1` yet (the other 36 tests, including `P16`, pass).
