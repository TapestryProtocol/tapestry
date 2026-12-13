# ADR 0001: The picture of a graph: one label-anchored read and reusable orthogonal picture pieces

**Status:** Accepted
**Date:** 2026-12-12
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.md`

## Context

Story 3 of `tapestry-explorer-search-tapestries` (queue story 21) adds `"Picture"`, the third tab of the whole graph (`X172`, `P3`, `B22`), alongside `"Concepts"` (`tapestry-explorer-read` #2) and `"Nodes"` (`tapestry-explorer-nodes` #1).

The story's six acceptance criteria require:
1. **The `"Picture"` tab and its address:** `"Tabs of Whole graph"` (`L4`, `K1`) links `"Concepts"`, `"Nodes"`, `"Picture"` (`X172`); `"Picture"` opens `/explorer/picture`, sets `aria-current="page"`, adds a browser history entry, and renders `K1`'s head, the tabs, and one picture card titled `"Picture"` with `X185` (`"Select a concept to see its lines to other concepts."`) under the title.
2. **Pairs, lone headers and reading-size layout:** opens at reading size (`D57`, call 48) inside a focusable scroll box named `"Picture of the whole graph"` (`L8`) capped at `640 px` (`--picture-max-h`). Every concept header from every author (`D2`, `pov=everyone`) stands in five columns in A to Z name order; headers with a superset pair `96 px` above their superset (`312 x 72 px` cards, role captions from `X183`, names over `70` characters cut to `69` + `"…"`); lone concept headers stand alone; supersets with no concept header in view are omitted (call 50).
3. **Solid lines, dashed joins, own-concept button and relationship-type choices:** orthogonal chains of horizontal and vertical segments in the gutters; three mono choice buttons under `"Relationship types"` (`L9`, `X186`: `"IS_THE_CONCEPT_FOR"` and `"IS_A_SUPERSET_OF"` pressed, `"HAS_ELEMENT"` unpressed, call 12); internal `IS_THE_CONCEPT_FOR` arrows (`RT5`, `144 px` label and `144 x 44 px` target) inside every pair while pressed; inter-pair lines drawn for the selected concept only (solid `IS_A_SUPERSET_OF` between supersets on bottom-edge thirds with `RT3`, solid `HAS_ELEMENT` from superset to concept header directly in it with `RT4` when pressed, and one dashed join line with `L10` and `44 x 44 px` target between concept headers joined by `ENUMERATES` into a `Property` or `JSONSchema` node or by non-superset set containment `D45`, wherever no drawn solid line already joins the two pairs); no self-loops, with own-concept property enumerations shown as `X184` (`L24`) at `(colX, rowY + 98)` (`144 px` wide, `44 px` min-height, call 49).
4. **Filtering by name, selection and keyboard order:** `"Filter these concepts by name"` (`X79[0]`) mutes non-matching pairs in place without moving cards; pressing either card of a pair toggles selection of that concept pair as a unit (outlining both cards `2 px` in `--text-link` with semibold `--text-body` name and `aria-pressed="true"`, drawing inter-pair lines at reading size, and outlining and naming the mark at `"Fit all"`); pressing `X184` selects that pair and marks `X184` pressed; pressing a line target marks that line selected (`3 px` `--text-link` stroke, `aria-pressed="true"`); host DOM order is lines, node cards, line labels, own-concept buttons, line targets, giving natural `Tab` order through node controls in name order and then line controls (`B22`, `B35`).
5. **`"Fit all"`, zoom, drag and foot:** foot shows `X182` legend, `X181` instructions, `X180` (`"Zoom in"`, `"Zoom out"`, `"Fit all"`, `"Reading size"` with active mode as current semibold span), `L9` + `X186`, and `X188` + `"Open Concepts"` link; `"Fit all"` draws one plot (`L11`, `cols = ceil(sqrt(2 * n))`, `56 x 16 px` header marks and `56 x 12 px` superset marks `8 px` below on `80 x 60 px` pitch, three token looks, `24 px` name band for selected concept); zoom buttons, pointer-drag pan, and wheel zoom active only while focus is inside the picture scroll region.
6. **Scale and designed states:** sub-2-second response even on a 3.9-million-node staging graph (`PRD §7.2`, `ADR tapestry-explorer-nodes/0001` Amendment 3); `X189` status caption over three `312 x 16 px` still bars while reading; `X45` alert with `"Open Concepts"` and `"Try again"` (`X33`) on failure; `L16` (`{graph}: "this graph"`) inside `NothingToShow` with `"Open Concepts"` when the graph holds zero concepts; passing token contrast and zero color literals or motion in Light and Dark.

### Concept Graph orientation and codebase constraints

- **Orientation (`AGENTS.md` §2, stack-absent ladder):** No local Tapestry container was probed or started in this isolated worktree off `origin/staging`. Orientation uses `src/lib/installedFirmware.js` (`KERNEL`, `rel()`), `src/operations/catalog/graph/_concepts.js`, `_conceptParts.js`, `_walk.js`, and `_enumerations.js`, which hold the runtime definitions of `concept-header`, `superset`, `set`, `property`, `json-schema`, `relationship-type`, and the class-thread and enumeration edges (`INIT`, `PROP`, `TERM`, `SCHEMA`, `PRIMARY`, `MEMBER`, `ENUM`).
- **Scale constraint (`ADR tapestry-explorer-nodes/0001` Measured again):** Staging holds ~3.88 million `TapestryNode`s (3.14M `NostrUser`s and 370k `Set:SetOfNostrUserWotMetricsCards` nodes), while `ConceptHeader|ListHeader` (~98 nodes), `Superset` (~96 nodes), `Property` (~470 nodes), and `JSONSchema` (~92 nodes) remain tiny. Every Cypher statement for the picture must anchor on `:ConceptHeader|ListHeader`, `:Superset`, `:Property`, or `:JSONSchema` (`NodeByLabelScan` / `UnionNodeByLabelsScan`), never scanning `:TapestryNode` or `:Set`.
- **Existing Explorer boundaries (`test/tapestry-explorer-tokens.test.js`, `test/tapestry-explorer-wiring.test.js`, `test/tapestry-explorer-lib.test.js`):**
  - Pure logic lives in plain CommonJS modules under `src/lib/explorer*.js` with zero `require` and zero `import`, exposed to `ui/` via `@tapestry/*` aliases in `ui/vite.config.js` (`S2`).
  - Every `/api/...` route called from `ui/src/pages/explorer/` must stand as a full literal string (`S4`), send `GET` with `pov=everyone` (`D2`, `D3`), and forward `401`/`403` to `onReadStatus`.
  - Every shown word comes verbatim by id from `src/lib/explorerWords.js` (`W1`, `W2`, `S7`).
  - Every CSS rule in `ui/src/pages/explorer/explorer.css` sits under `.explorer`, uses tokens only (zero hex/rgb/hsl color literals, so SVG strokes and arrowheads take `currentColor` from `color: var(--text-muted)` / `color: var(--text-link)`), defines `:hover` on every link rule, and sets no transitions or animations (`T8`).
- **Reuse by upcoming stories:** Queue story 22 (a tapestry's Picture, drawing all inter-pair lines at once in 1 to 3 columns), queue story 24 (one concept's three pictures: `"Main"`, `"Property tree"`, `"Set tree"`), and queue story 25 (the right-hand preview panel `B14` listing join relationships and `X184` own-concept properties) must consume the same picture data shapes and visual pieces without a rewrite.

## Options considered

### Option A: one dedicated label-anchored catalog read (`graph picture`), a pure layout/routing module (`src/lib/explorerPicture.js`), and reusable DOM/SVG picture pieces

Add `GET /api/tapestry/graph/picture` (`src/operations/catalog/graph/picture.js`, `access: 'owner-and-admins'`), which executes up to six small label-anchored read statements over `:ConceptHeader|ListHeader`, `:Superset`, `:Property`, and `:JSONSchema`, returning every concept header in name order paired with its superset (or `null`), its own-concept enumerated properties, the solid relationships (`IS_THE_CONCEPT_FOR`, `IS_A_SUPERSET_OF`, `HAS_ELEMENT`), and the cross-concept joins (both `ENUMERATES` shapes plus non-superset set containment) with their underlying relationship records. Put all deterministic pixel layout, orthogonal gutter lane routing, `"Fit all"` plot geometry, filtering, selection, and zoom/pan state helpers in `src/lib/explorerPicture.js` (zero dependencies, directly unit-tested in Node). Build reusable React pieces (`PictureCard.jsx`, `PictureCanvas.jsx`, `FitAllPlot.jsx`, `PictureFoot.jsx`, `PicturePage.jsx`) mounted at `/explorer/picture`.

- **Pros:** One HTTP round-trip loads the entire concept-level picture in tens of milliseconds even on a 4M-node graph because every query anchors on small concept-structure labels (`UnionNodeByLabelsScan` / `NodeByLabelScan`). Returning the underlying relationships behind each join and `X184` button lets stories 22 and 25 reuse `graph picture` directly (adding an optional `tapestry` filter in story 22). Keeping pixel layout and orthogonal routing in pure `src/lib/explorerPicture.js` makes every coordinate, lane, collision shift, and accessible name deterministic and stack-free testable in Node.
- **Cons:** Adds one new catalog read operation (`graph picture`), requiring catalog documentation (`docs/GRAPH_OPERATIONS_CATALOG.md`) and CLI skill listing (`clients/cli/skill/SKILL.md`, `HM23`).

### Option B: assemble the picture in the browser from existing catalog reads (`list-concepts`, `list-sets`, `list-properties`, `list-core-nodes`, `list-elements`)

Have `/explorer/picture` page through `graph list-concepts`, then fan out per concept across `list-core-nodes`, `list-properties`, `list-sets`, and `list-elements` to discover supersets, `ENUMERATES` links (including firmware `ENUMERATES` into `JSONSchema` nodes), set-in-set containment, and `HAS_ELEMENT` links to concept headers.

- **Pros:** No new server operation.
- **Cons:** Requires 300 to 400 HTTP requests for 98 concepts before the picture can draw, violating the 2-second interactive budget (`PRD §7.2`), and still misses firmware `ENUMERATES` edges into `JSONSchema` nodes unless `list-concept-relationships` is also called for all 98 concepts.

### Option C: extend `graph list-concepts` with a `picture=true` flag

Piggyback the picture's supersets, solid edges, and cross-concept joins onto `graph list-concepts`.

- **Pros:** Avoids a new operation file.
- **Cons:** `graph list-concepts` is a cursor-paged row read (`limit` 1..200), whereas a picture's relationships and joins connect concept pairs across the entire graph in view. Splitting nodes across pages while edges span pages breaks cursor semantics and bloats a general-purpose concept finder with picture-specific edge sets.

## Decision

We chose **Option A** because a single label-anchored read answers the complete concept-level picture in well under the 2-second budget regardless of total `TapestryNode` count, cleanly honors `reads.js` `C2`/`C3`/`C6` point-of-view rules, and gives stories 21, 22, 24, and 25 one modular foundation for server facts, pure orthogonal layout, and token-only UI rendering.

### Decision 1: `graph picture` (`src/operations/catalog/graph/picture.js`)

Declare `group: 'graph'`, `name: 'picture'`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Inputs:** `pov: R.POV_INPUT` (`owner` by default, `everyone` for the Explorer; `R.UNKNOWN_POV` refusal on invalid pov). Not paged: like `list-labels` and `describe-concept`, a graph holds tens to hundreds of concepts, so one answer holds the whole concept-level picture, and its description states that it is not paged.
- **Statements (all label-anchored, compatible with both Neo4j 5.26 and `test/helpers/cypherEngine.js`):**
  1. **Concept headers (`:ConceptHeader|ListHeader`):**
     Match `(h:ConceptHeader|ListHeader)` where `h:TapestryNode` and `h.tapestryKey` is non-null, non-empty, and `<> '{}'`, apply `R.trust('h')`, count `seen` and `kept`, and return `R.nodeColumns('h')` for kept headers. Sort headers in JavaScript with `_conceptParts.js`'s `nameOrder` (A to Z without case, then as written, then `tapestryKey`, null/empty name last, identical to `graph list-concepts`). When `kept === 0`, return immediately with empty `pairs`, `relationships`, and `joins`.
  2. **Paired supersets (`:Superset` via `T.INIT`):**
     Match `(s:Superset)<-[:${T.INIT}]-(h:ConceptHeader|ListHeader)` where `s:TapestryNode`, `s.tapestryKey` is valid, and `h.tapestryKey IN $headers`, apply `R.trust('s', ['hKey'])`, and return `R.nodeColumns('s')` with `h.tapestryKey`. For each kept header `h`, order its kept supersets by `nameOrder`; the first is `h`'s paired `superset` (`null` when `h` has none). Any superset whose concept header is not among kept headers is never matched (call 50). For each pair with a `superset`, emit one `IS_THE_CONCEPT_FOR` entry in `relationships` (`{ type: T.INIT, from: header.tapestryKey, to: superset.tapestryKey, fromConcept: header.tapestryKey, toConcept: header.tapestryKey }`). When no header has a superset, skip statements 3 to 6.
  3. **Class-thread set propagation (`T.PROP` down from `:Superset`):**
     Starting from `$supersets` (the paired supersets of `pairs`), match `(s:Superset)-[:${T.PROP}*0..]->(a)-[:${T.PROP}]->(b)` where `s.tapestryKey IN $supersets` and `a`, `b` are valid keyed `TapestryNode`s that pass `R.trust`. Using `_conceptParts.js`'s ownership rule (a node `x` belongs to concept `P` when a path down `T.PROP` from `P`'s paired superset reaches `x` without passing through another concept's paired superset):
     - If `a` is pair `A`'s paired superset and `b` is pair `B`'s paired superset with `A !== B`, emit a solid `IS_A_SUPERSET_OF` entry in `relationships` (`{ type: T.PROP, from: a.tapestryKey, to: b.tapestryKey, fromConcept: A, toConcept: B }`).
     - Otherwise, for every `(A, B)` with `A !== B` where `a` belongs to `A` and `b` is `B`'s paired superset or belongs to `B`, record a set-containment join item `{ kind: 'set', type: T.PROP, from: { tapestryKey: a.tapestryKey, name: aName }, to: { tapestryKey: b.tapestryKey, name: bName }, fromConcept: A, toConcept: B }` (same-concept set nesting `A === B` draws no line, `B22`).
  4. **Direct `HAS_ELEMENT` from paired supersets to kept concept headers (`T.TERM`):**
     Match `(s:Superset)-[:${T.TERM}]->(h:ConceptHeader|ListHeader)` where `s.tapestryKey IN $supersets AND h.tapestryKey IN $headers`. Emit `{ type: T.TERM, from: s.tapestryKey, to: h.tapestryKey, fromConcept: ownerOf(s), toConcept: h.tapestryKey }` in `relationships`.
  5. **`ENUMERATES` into `Property` nodes (`T.ENUM`):**
     Match `(s:Superset)-[:${T.ENUM}]->(p:Property)-[:${T.MEMBER}*1..]->(pp:Property)-[:${T.PRIMARY}]->(h:ConceptHeader|ListHeader)` where `s.tapestryKey IN $supersets AND h.tapestryKey IN $headers`, `p` is a valid keyed `TapestryNode`, and `p` passes `R.trust`. Let `sourceConcept = ownerOf(s)` and `targetConcept = h.tapestryKey`:
     - When `sourceConcept === targetConcept`, add `{ tapestryKey: p.tapestryKey, name: pName, superset: s.tapestryKey }` to that pair's `ownProperties` (deduplicated by `p.tapestryKey`, ordered by `nameOrder`).
     - When `sourceConcept !== targetConcept`, record a property join item `{ kind: 'property', type: T.ENUM, from: { tapestryKey: s.tapestryKey, name: sName }, to: { tapestryKey: p.tapestryKey, name: pName }, fromConcept: sourceConcept, toConcept: targetConcept }`.
  6. **Firmware `ENUMERATES` into `JSONSchema` nodes (`T.ENUM`, call 47):**
     Match `(s:Superset)-[:${T.ENUM}]->(js:JSONSchema)-[:${T.SCHEMA}]->(h:ConceptHeader|ListHeader)` where `s.tapestryKey IN $supersets AND h.tapestryKey IN $headers`, `js` is a valid keyed `TapestryNode`, and `js` passes `R.trust`. When `ownerOf(s) !== h.tapestryKey`, record a schema-enumeration join item `{ kind: 'schema', type: T.ENUM, from: { tapestryKey: s.tapestryKey, name: sName }, to: { tapestryKey: js.tapestryKey, name: jsName }, fromConcept: ownerOf(s), toConcept: h.tapestryKey }`.
- **Result shape:**
  `{ pov, kept, leftOut, pairs, relationships, joins }`:
  - `pairs`: ordered list of `{ concept: R.NODE, superset: R.NODE | null, ownProperties: [{ tapestryKey, name, superset }] }`.
  - `relationships`: ordered list of `{ type, from, to, fromConcept, toConcept }` (sorted by `type`, `from`, `to`).
  - `joins`: ordered list of `{ concepts: [conceptKeyA, conceptKeyB], items: [{ kind, type, from, to, fromConcept, toConcept }] }`, one entry per unordered concept pair `{A, B}` sorted in `pairs` index order (`indexA < indexB`, so `concepts[0]` is always the earlier concept in A to Z order for `L10` `"{a} and {b} are joined through a property or a set."`).
- **Catalog & CLI skill:** Document `picture` in `docs/GRAPH_OPERATIONS_CATALOG.md` ("At a glance" count `87` / `Graph reads (23)` and §1 row) and add `` `graph picture` `` to `clients/cli/skill/SKILL.md`'s `Read` row in the jobs table and `## Read` section (`HM1`..`HM3`, `HM23`).

### Decision 2: Pure picture geometry, orthogonal routing, and state helpers (`src/lib/explorerPicture.js`)

Create `src/lib/explorerPicture.js` (plain CommonJS, zero `require`/`import`, aliased as `@tapestry/explorerPicture` in `ui/vite.config.js`).

- **Constants (matching `tapestry-explorer-design-guide.md` and `R3-GraphPicture.dc.html` / `R3-GraphPictureAll.dc.html` pixel-for-pixel):**
  - `CARD_W = 312`, `CARD_H = 72`, `PAIR_GAP = 96`, `PAIR_H = 240`, `BASE_COL_GUTTER = 96`, `COL_LANE_STEP = 16`, `BASE_ROW_GUTTER = 96`, `ROW_LANE_FIRST = 36`, `ROW_LANE_STEP = 40`, `WHOLE_GRAPH_COLS = 5`, `LABEL_CHAR_W = 8`, `LABEL_H = 16`, `TARGET_H = 44`, `DASHED_TARGET_W = 44`, `OWN_BTN_W = 144`, `OWN_BTN_TOP = 98`.
  - `"Fit all"` constants: `FIT_MARK_W = 56`, `FIT_HEADER_H = 16`, `FIT_GAP_H = 8`, `FIT_SUPERSET_H = 12`, `FIT_COL_PITCH = 80`, `FIT_ROW_PITCH = 60`, `FIT_NAME_BAND_H = 24`.
  - `ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2]`, `DEFAULT_ZOOM = 1`.
- **Card name and filter rules:**
  - `cutCardName(name)`: trims nothing stored; if `name` is null/empty returns `''`; if `name.length > 70` returns `name.slice(0, 69) + '…'`; otherwise returns `name`.
  - `matchesPictureFilter(pair, filterText)`: true when trimmed `filterText` is `''`, or when `(pair.concept.name || '').toLowerCase().includes(filterText.trim().toLowerCase())`.
- **Visible lines rule (`visibleEdges`):**
  - Parameterized by `{ pairs, relationships, joins, pressedTypes, selectedConcept, scope }` (`scope: 'whole'` for story 21, `'tapestry'` for story 22):
    - Internal `IS_THE_CONCEPT_FOR` lines: included for every pair with a `superset` whenever `pressedTypes` includes `'IS_THE_CONCEPT_FOR'`.
    - Inter-pair (and same-pair `HAS_ELEMENT`) solid lines (`IS_A_SUPERSET_OF`, `HAS_ELEMENT`): included when `pressedTypes` includes `rel.type` AND (`scope === 'tapestry'` OR (`selectedConcept !== null` && (`rel.fromConcept === selectedConcept` || `rel.toConcept === selectedConcept`))).
    - Dashed join lines: for each entry `{ concepts: [a, b] }` in `joins`, included when (`scope === 'tapestry'` OR (`selectedConcept !== null` && (`a === selectedConcept` || `b === selectedConcept`))) AND **no currently included solid line** joins concepts `a` and `b` in either direction (`B22`).
- **Reading-size layout and orthogonal gutter lane routing (`layoutGraphPicture`):**
  - Places `pairs` into `cols` columns (`5` for whole graph; `1..3` passed by caller for story 22).
  - Assigns each visible inter-pair (or same-pair `HAS_ELEMENT`) edge a dedicated orthogonal lane sequence through column gutters (lanes spaced `16 px` apart) and row gutters (lanes at `36 px`, `76 px`, `116 px`, ... from the top of the row gutter, reserving `28 + 16 = 44 px` above a horizontal labeled segment when a solid label sits above it), widening each column gutter in steps of `16 px` beyond `96 px` and each row gutter in steps of `40 px` beyond `96 px` only when its lane count requires more space. With zero inter-pair lines (the initial whole-graph state) or a single adjacent-column dashed join (such as `dog` to `dog breed`), every gutter stays `96 px`, producing exact wireframe dimensions (`1944 x 6624 px` for 98 concepts in 5 columns).
  - Attachment points:
    - Internal `IS_THE_CONCEPT_FOR`: `(colX + 156, rowY + 72)` down to `(colX + 156, rowY + 167)` (`1 px` short of superset top `rowY + 168`), label at `(colX + 168, rowY + 112, 144, 16)`, target at `(colX + 168, rowY + 98, 144, 44)`.
    - Dashed joins: middle of left or right edge of concept headers (`y = rowY + 36`, `x = colX` or `colX + 312`), no arrowhead, running edge-to-edge. Its `44 x 44 px` target centers on the longest segment and shifts along that segment in `48 px` steps if needed to avoid overlapping another target, label, or card (`Line target`).
    - Solid `IS_A_SUPERSET_OF`: bottom edges of the two supersets on the thirds (`colX + 104` and `colX + 208`, `y = rowY + 240`, arrowhead tip stopping `1 px` short of the target superset's bottom edge at `y = rowY + 241`), with its `128 x 16 px` mono label (`8 px * 16`) `28 px` above its main horizontal gutter segment (or `12 px` right of its vertical gutter segment) and `128 x 44 px` target over the label.
    - Solid `HAS_ELEMENT`: from the source superset's bottom third (`colX + 104` or `colX + 208`, `y = rowY + 240`) through the row and column gutters into the target concept header's left or right middle (`y = rowY + 36`, tip `1 px` short of `colX` or `colX + 312`), with its `88 x 16 px` mono label (`8 px * 11`) and `88 x 44 px` target over the label. Even when `fromConcept === toConcept` (firmware's `concept header` anomaly), this outer gutter path never crosses a card or touches the pair's internal `IS_THE_CONCEPT_FOR` line or `X184` button.
  - Accessible names (`lineAccessibleName`):
    - `IS_THE_CONCEPT_FOR`: `RT5` filled with `{ superset, concept }` and bold markers stripped.
    - `IS_A_SUPERSET_OF`: `RT3` filled with `{ 'set B': heldName, 'set A': holderName }`.
    - `HAS_ELEMENT`: `RT4` filled with `{ node: headerName, set: supersetName }`.
    - Dashed join: `L10` filled with `{ a: conceptAName, b: conceptBName }`.
    - Placed on the last segment's `<svg role="img" aria-label={...}>` (while earlier segments of a multi-segment chain carry `aria-hidden="true"`) and on the line's `<button>` target.
- **`"Fit all"` plot layout (`layoutFitAll`):**
  - `cols = Math.ceil(Math.sqrt(2 * n))` (`rows = Math.ceil(n / cols)`), `plotWidth = (cols - 1) * 80 + 56`, `plotHeight = (rows - 1) * 60 + 36` (or `16` when a single row holds only lone headers, keeping `36` whenever any row has a superset), `hostHeight = plotHeight + 24` when a concept is selected or to reserve the `24 px` name band (`420 px` for 98 concepts, matching `R3-GraphPictureAll.dc.html`).
  - Each concept `i` stands at `x = (i % cols) * 80`, `y = Math.floor(i / cols) * 60`, with `look`: `'selected'` when `concept.tapestryKey === selectedConcept`, else `'matched'` when trimmed filter is non-empty and matches `concept.name`, else `'default'`. When a concept is selected, returns `selectedBand: { x, y: y + (hasSuperset ? 36 : 20), height: 24, name }`.

### Decision 3: Token-only SVG lines and arrowheads (`explorer.css`)

To satisfy `test/tapestry-explorer-tokens.test.js` (`T8`, zero color literals in CSS and zero hardcoded canvas hex values `#66707f`/`#7237ff`/`#a1a1aa`/`#a78bfa` in product code, design guide row 21):
- Every line segment `<svg>` carries class `explorer-picture-line` (plus `explorer-picture-line-selected` when selected, `explorer-picture-line-dashed` when dashed).
- In `explorer.css`:
  - `.explorer .explorer-picture-line` sets `color: var(--text-muted); stroke: currentColor; stroke-width: var(--line-2); fill: none;`
  - `.explorer .explorer-picture-line-selected` sets `color: var(--text-link); stroke-width: var(--line-3);`
  - `.explorer .explorer-picture-arrow` sets `fill: currentColor; stroke: none;`
- For a solid line's last segment, `explorerPicture.js` computes the 3-vertex arrowhead `<path className="explorer-picture-arrow" d={arrowPath} />` at the tip (pointing down, up, left, or right, stopping `1 px` short of the destination card edge), inheriting `currentColor` in both Light and Dark with no `<marker>` IDs and no hex literals.

### Decision 4: Addresses, tabs, and reusable React picture components

- **`src/lib/explorerAddress.js`:** Export `PICTURE_PATH = '/explorer/picture'`.
- **`ui/src/pages/explorer/GraphTabs.jsx`:** Add `PICTURE_PATH` as the third entry of `PATHS` (`[CONCEPTS_PATH, NODES_PATH, PICTURE_PATH]`), rendering all three strings of `WORDS.X172` (`"Concepts"`, `"Nodes"`, `"Picture"`).
- **`ui/src/pages/explorer/explorerRoutes.jsx`:** Mount `{ path: 'picture', element: <PicturePage /> }` alongside `concepts` and `nodes`.
- **Reusable UI components under `ui/src/pages/explorer/`:**
  - `PicturePage.jsx`: whole-graph `"Picture"` route (`K1` head, `GraphTabs`, and `GraphPicture` configured for `scope="whole"`).
  - `GraphPicture.jsx`: fetches `GET /api/tapestry/graph/picture?pov=everyone` via `readAnswer`, handles `401`/`403` through `onReadStatus`, and renders `PictureCard` with reading (`X189` + three `312 x 16 px` bars), failure (`X45` + `"Open Concepts"` link + `Button` secondary `"Try again"` `X33`), empty (`NothingToShow` with `L16` filled with `{ graph: FILLS.graph }` + `"Open Concepts"` link), `"Reading size"` (`PictureCanvas`), and `"Fit all"` (`FitAllPlot`) states.
  - `PictureCard.jsx`, `PictureCanvas.jsx`, `FitAllPlot.jsx`, `PictureFoot.jsx`: pure presentational/interactive pieces built so story 22 (tapestry picture) and story 24 (concept pictures) mount `PictureCard`, `PictureCanvas`, and `PictureFoot` directly.
- **Selection state (story Q2):**
  - Clicking a pair's header button or superset button toggles `selectedConcept` (`pair.concept.tapestryKey` or `null`), clearing any selected line or `X184` button. Both cards of the selected pair receive `aria-pressed="true"` and `.explorer-picture-node-selected` (`2 px` `--text-link` outline `2 px` off the card, semibold `--text-body` name).
  - Clicking a pair's `X184` button selects that `pair.concept.tapestryKey` (keeping its inter-pair lines visible) and toggles `selectedOwnConcept` (`pair.concept.tapestryKey` or `null`, reflected in `aria-pressed` on the `X184` button).
  - Clicking a line target toggles `selectedLineId` (reflected in `aria-pressed` on that target and `.explorer-picture-line-selected` `3 px` `--text-link` stroke on all segments of that line), while keeping `selectedConcept` so inter-pair lines on the whole graph remain drawn while one of them is selected!
- **Zoom, drag, and focused-scroll:**
  - `zoomIndex` into `ZOOM_STEPS` defaults to `2` (`1x`). `"Zoom in"` increments, `"Zoom out"` decrements (disabled at bounds). Switching between `"Fit all"` and `"Reading size"` resets `zoomIndex` to `2` (`1x`).
  - Pointer down + move on the scroll box (ignoring presses that start on a `<button>` or `<a>`) pans `scrollLeft` and `scrollTop`.
  - Wheel events inside the scroll box adjust `zoomIndex` and `preventDefault()` **only** when focus currently sits on the scroll box or a control inside it (`scrollBoxRef.current.contains(document.activeElement)`), letting the page scroll normally otherwise (`B22`).

### Decision 5: Words (`src/lib/explorerWords.js`)

Add verbatim from `product-team/guides/tapestry-explorer-design-words.md`:
- `RT3`: `'{set B} sits inside {set A}.'`
- `RT4`: `'{node} is directly in {set}.'`
- `RT5`: `'{superset} is the superset of the concept **{concept}**.'`
- `L8`: `'Picture of {name}'`
- `L9`: `'Relationship types'`
- `L10`: `'{a} and {b} are joined through a property or a set.'`
- `L11`: `'All {n} concepts of {name}, drawn small'`
- `L24`: `'{words}, {concept}'`
- `X45`: `['The Explorer could not draw this picture. {table} holds the same content.', 'Open {table}']`
- `X180`: `['Zoom in', 'Zoom out', 'Fit all', 'Reading size']`
- `X181`: `'Drag to move. Scroll or use the buttons to zoom. Select a node or a line to read about it. Tab moves between nodes.'`
- `X182`: `'Solid line: a relationship the graph holds. Dashed line: two concepts joined through a property or a set.'`
- `X184`: `['Takes values from itself · {n} properties', 'Takes values from itself · 1 property']`
- `X185`: `'Select a concept to see its lines to other concepts.'`
- `X186`: `['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF', 'HAS_ELEMENT']`
- `X188`: `'{table} holds the same content as a table.'`
- `X189`: `'Drawing the picture of {name}…'`
- `FILLS.theWholeGraph`: `'the whole graph'`

Every word ID above holds exact quoted strings from `WORDS_COLUMNS` in `tapestry-explorer-design-words.md`, so `test/tapestry-explorer-lib.test.js` `W2` requires zero `GAPS` entries.

## Consequences

- **Enables:** Fast, single-request rendering of the whole graph's `"Picture"` tab on graphs of any size (including 4M-node instances where WoT and tag nodes dominate), with deterministic pixel-accurate orthogonal layout, keyboard navigation, accessible names, `"Fit all"`, zoom/pan, and reusable data/UI contracts ready for queue stories 22, 24, and 25.
- **Constrains:** `graph picture` is an unpaged concept-structure read, suitable because concept headers and supersets number in the tens or hundreds rather than tens of thousands. If an instance ever held tens of thousands of concept headers, `"Fit all"` or progressive/viewport rendering would be revisited.
- **Follow-ups:**
  - Queue story 22 adds an optional `tapestry` input to `graph picture` (or filters pairs to a tapestry's listed concepts with `X187` list-membership flags) and mounts `GraphPicture` with `scope="tapestry"` and responsive column count (`1..3`).
  - Queue story 24 adds tree and 3-node `"Main"` layout functions in `src/lib/explorerPicture.js` and mounts `PictureCard`, `PictureCanvas`, and `PictureFoot` on `/explorer/concept/:key/pictures`.
  - Queue story 25 wires `selectedConcept`, `selectedLineId`, and `selectedOwnConcept` in `GraphPicture` to the right-hand preview panel (`B14`), consuming `joins[].items` and `pairs[].ownProperties` already returned by `graph picture`.
- **Firmware reinstall required?** No.

## Implementation notes

Test-file changes required by this ADR (`test/operations/graph/picture.test.js`, `test/tapestry-explorer-picture-lib.test.js`, `test/tapestry-explorer-picture.test.js`, `test/registry.js`, and the alias/address/tab updates in `test/tapestry-explorer-wiring.test.js`, `test/tapestry-explorer-nodes.test.js`, and `test/tapestry-explorer-page.test.js` if applicable) belong strictly to **Phase 3 (Test Design)** and must not be modified in Phase 4.

- **Server operation & docs:**
  - `src/operations/catalog/graph/picture.js` (new): `graph picture` read declaration and 6-statement label-anchored runner (Decision 1).
  - `docs/GRAPH_OPERATIONS_CATALOG.md`: bump counts (`87 operations`, `Graph reads (23)`), add `picture` to the Graph reads list, and add the `picture` row in §1.
  - `clients/cli/skill/SKILL.md`: add `` `graph picture` `` to the `Read` row of "The operations, by job" and to `## Read` (`HM23`).
- **Shared pure libraries (`src/lib/`, zero `require`/`import`, CommonJS):**
  - `src/lib/explorerAddress.js`: add `PICTURE_PATH = '/explorer/picture'` and export it.
  - `src/lib/explorerWords.js`: add `RT3`, `RT4`, `RT5`, `L8`, `L9`, `L10`, `L11`, `L24`, `X45`, `X180`, `X181`, `X182`, `X184`, `X185`, `X186`, `X188`, `X189`, and `FILLS.theWholeGraph` (Decision 5).
  - `src/lib/explorerPicture.js` (new): export geometry constants, `cutCardName`, `matchesPictureFilter`, `legendLines`, `ownConceptText`, `ownConceptLabel`, `lineAccessibleName`, `visibleEdges`, `layoutGraphPicture`, `layoutFitAll`, `stepZoom`, and `arrowHeadPath` (Decisions 2 and 3).
- **UI & build wiring (`ui/`):**
  - `ui/vite.config.js`: add `@tapestry/explorerPicture` -> `../src/lib/explorerPicture.js` in `resolve.alias` and `/src\/lib\/explorerPicture\.js/` in `build.commonjsOptions.include`.
  - `ui/src/pages/explorer/GraphTabs.jsx`: include `PICTURE_PATH` in `PATHS` so all three tabs of `WORDS.X172` render on Concepts, Nodes, and Picture.
  - `ui/src/pages/explorer/explorerRoutes.jsx`: add `{ path: 'picture', element: <PicturePage /> }`.
  - `ui/src/pages/explorer/PicturePage.jsx` (new): whole-graph Picture route (`K1` head + `GraphTabs` + `GraphPicture`).
  - `ui/src/pages/explorer/GraphPicture.jsx` (new): data read, selection/filter/type/mode/zoom state, and B34 states.
  - `ui/src/pages/explorer/PictureCard.jsx`, `PictureCanvas.jsx`, `FitAllPlot.jsx`, `PictureFoot.jsx` (new): reusable picture card, reading-size host canvas (fixed DOM order: lines, node cards, line labels, own-concept buttons, line targets; drag pan and focused-only wheel zoom), `"Fit all"` SVG plot, and picture foot.
  - `ui/src/pages/explorer/explorer.css`: add `.explorer-picture-*` rules under `.explorer` using tokens only (`currentColor` for SVG strokes and arrowheads, `--picture-max-h` for whole-graph reading-size scroll box, `--line-label-size` / `--line-label-leading` for line labels, `:hover` rules on links, and zero transitions/animations).

## Out of scope

- Persist picture zoom, pan offset, or selected node/line in the URL (`B24` explicitly excludes them from the address).
- The right-hand preview panel (`B14`) when a node, line, or `X184` button is selected (queue story 25).
- A tapestry's Picture page, variable column counts (`1..3`), `X187`, and `X190` (queue story 22).
- One concept's three pictures (`"Main"`, `"Property tree"`, `"Set tree"`, queue story 24).
- The context row above the page head (trail, `"Copy link"`, graph picker, search box: queue stories 7, 19, 20).
