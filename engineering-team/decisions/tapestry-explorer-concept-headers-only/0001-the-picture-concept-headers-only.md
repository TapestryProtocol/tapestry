# ADR 0001: The picture "Concept headers only": a graph-operations read that works out the lines, and a layout in the Explorer

**Status:** Accepted
**Date:** 2026-12-19
**Story:** `engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`

## Context

The story adds a second picture to a graph's tab "Picture", on the whole graph and on a tapestry: one card for each concept header in the graph in view, joined by three kinds of line that the Explorer works out from the graph each time the picture opens and never stores (PRD D63). Its eight criteria cover the two pictures and their addresses, the lines and their rules, the hubs that fold, the layout, selecting and the previews, "Fit all", the keyboard order, and the states and speed. The design guide's entries "Count on a card" and "Concept headers only", B22 and B14, and the words file's §5.21, RT14 to RT17 and L26 to L30 bind it. The clickable page `product-team/guides/tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html` was laid out by the rules from a saved read of the owner's instance on 2026-12-19; the story's check figures come from that read.

D63 leaves one call to this ADR: whether the lines come from a new read in the graph operations, which agents and hand-written tools could then use too, or from the Explorer alone.

### The graph the lines come from

Oriented on the local agent-memory instance's `/api/concept-graph/summaries` (read only): `concept-header`, `superset`, `set`, `property`, `json-schema`, `tapestry` and `relationship-type` are all there. Each handle is `39998:<SBA>:<slug>`, the assistant key resolved at runtime. The relationship types are firmware's, through `rel()` in `src/operations/catalog/graph/_concepts.js` (`src/lib/installedFirmware.js`): `INIT` IS_THE_CONCEPT_FOR, `PROP` IS_A_SUPERSET_OF, `TERM` HAS_ELEMENT, `ENUM` ENUMERATES, `MEMBER` IS_A_PROPERTY_OF, `PRIMARY` IS_THE_PRIMARY_PROPERTY_FOR and `SCHEMA` IS_THE_JSON_SCHEMA_FOR. A concept's property tree is its primary property and every Property that reaches it by IS_A_PROPERTY_OF (`propertiesWalk`, `_conceptParts.js:86`).

The three kinds of line, by B22:

- **SUBSUMES** from A to B: A's superset sits above B's through IS_A_SUPERSET_OF, and no other concept's superset lies between them on at least one route.
- **HAS_INSTANCE** from A to B: B's concept header is an element, through HAS_ELEMENT, of A's superset or of a set under it, and no other concept's superset lies between them on at least one route.
- **PROVIDES_VALUES_FOR** from A to B: A's superset ENUMERATES a property in B's property tree, or B's JSON Schema node. No rule of nearest.
- **Inside a tapestry** "another concept" means one of the tapestry's own concepts (D66). A concept the tapestry does not hold does not count as lying between two that it holds, so a tapestry can draw a line the whole graph does not.

### Scale

Staging holds about 3.9 million nodes, every one a TapestryNode, 3.1 million of them NostrUser, with about 370,000 sets of web-of-trust score cards (ADR `tapestry-explorer-nodes/0001`, Measured again). Supersets there hold millions of elements. The concept structure stays small: about a hundred concept headers and supersets, a few hundred properties. So a walk that goes *down* from a superset, through its sets or its elements, can reach hundreds of thousands of nodes, and a walk that goes *up* from a concept header or a superset reaches a handful. The brief and B22 ask that the HAS_INSTANCE read start from the HAS_ELEMENT that arrives at each concept header. The first picture's read, `graph picture` (`src/operations/catalog/graph/picture.js`), walks down from each paired superset through IS_A_SUPERSET_OF (statement 3, `picture.js:42`); no measure of it on staging is recorded, and this ADR does not change it.

### What the codebase gives

- **`graph picture`** (ADR `tapestry-explorer-search-tapestries/0001` Decision 1): one unpaged read for the first picture, six label-anchored statements, `access: 'owner-and-admins'`, `pov` input, and the answer `{ pov, kept, leftOut, pairs, relationships, joins }`. Its first two statements (keyed concept headers with their trust verdict; their supersets) are the ones this picture needs too.
- **A tapestry's own concepts** come from `readTapestryScope` in `src/operations/catalog/graph/_tapestry.js:153`: the concept headers named in the tapestry's own list (`memberHeaderKeys`). The function also walks every member concept's core nodes, property tree, sets and elements, which this picture does not need.
- **The first picture's pieces** (ADR `tapestry-explorer-search-tapestries/0001` Decisions 2 to 4): the pure module `src/lib/explorerPicture.js` (geometry, routing, Fit all, zoom), and `PictureCard.jsx`, `PictureCanvas.jsx`, `FitAllPlot.jsx`, `PictureFoot.jsx`, `GraphPicture.jsx` and `PicturePage.jsx` under `ui/src/pages/explorer/`. The preview panel is `PreviewPanel.jsx` with `PanelsContext` (`tapestry-explorer-finish` #1).
- **Explorer boundaries** (`test/tapestry-explorer-wiring.test.js`, `-tokens.test.js`, `-lib.test.js`): pure logic in plain CommonJS under `src/lib/explorer*.js` with no `require` and no `import`, aliased `@tapestry/*` in `ui/vite.config.js`; every `/api/...` route called from `ui/src/pages/explorer/` written as a whole literal string, sent as GET with `pov=everyone`, 401 and 403 forwarded to `onReadStatus`; every word verbatim by id from `src/lib/explorerWords.js`; CSS under `.explorer`, tokens only, no color literal, no transition or animation.
- **The stand-in Cypher engine** (`test/helpers/cypherEngine.js`) runs MATCH, OPTIONAL MATCH, WITH DISTINCT, UNWIND, var-length patterns both ways (`<-[:T*a..b]-`), EXISTS and COUNT subqueries. Every statement must run there and on Neo4j 5.26.
- **The reference scripts** in the main checkout's `tmp/concept-headers-only-design/` (`layout.mjs`, `gen.mjs`, `reads.mjs`, `reads.json`) laid out the clickable page. They are a reference, not code to ship, and they skip D66.

## Options considered

### Option A: a new graph-operations read, `graph concept-integration`, that works out the lines; the layout in a pure Explorer module

Add `GET /api/tapestry/graph/concept-integration` (`src/operations/catalog/graph/concept-integration.js`), a read for the owner and admins with `pov` and an optional `tapestry`. It reads the concept headers in view, their supersets, the class threads *above* them and the ENUMERATES from their supersets, every statement starting from the concept headers or their supersets, and works out the three kinds of line with the nearest-only rule for the scope asked: every concept on the whole graph, the tapestry's own concepts inside a tapestry. Each line carries the relationships behind it, route by route. The rule lives in one pure function the operation calls. The Explorer folds the hubs, lays the picture out, places the line targets and builds the previews in a new pure module, `src/lib/explorerHeadersPicture.js`, and draws it with new pieces beside the first picture's.

- **Pros.** The rules live in one place, the natural home D63 names, and agents get them through the CLI and MCP as `graph concept-integration`, with the routes that say why each line is there. The tapestry rule (D66) is worked out where the routes are, so a tapestry's line and its preview agree. Every statement walks up from a few hundred nodes, so staging's millions never enter a read. The rule and the layout are each a pure function, tested stack-free against the saved read's figures. `graph picture` and the first picture are untouched.
- **Cons.** One more catalog operation: its documentation row, the catalog's counts (107 operations, 43 graph reads), the CLI skill's Read row, and the count bumps that parallel stories merge silently. A second read of the concept headers when a reader switches pictures. Folding is not in the answer, so an agent that wants counts folds for itself.

### Option B: add the three kinds of line to `graph picture`

Give `graph picture` a new answer field, `integration`, or an input `view: 'headers'` that answers the lines in place of the pairs.

- **Pros.** No new operation, and the first two statements are shared for free.
- **Cons.** Every open of the first picture, and every `describe-tapestry` (which calls `picture.js`), would pay for three more walks it does not use, or the operation would answer two unrelated shapes behind one input. Its tapestry filter happens after the fact (`_tapestry.js` filters `pairs`, `relationships` and `joins` to the member headers), which cannot give D66's lines: a line through a concept the tapestry does not hold exists only when the walk itself knows the scope. And `graph picture`'s own downward walk (statement 3) is the shape this picture must avoid on staging.

### Option C: the Explorer alone

A raw read of the class threads above the concept headers (the sets, the IS_A_SUPERSET_OF and HAS_ELEMENT among them, the ENUMERATES), with the three rules, the tapestry rule and the routes worked out in the browser.

- **Pros.** The read stays a thin projection of what the graph holds, and the rules stay next to the picture that draws them.
- **Cons.** The rules of the three integration types would live in the UI, where no agent or hand-written tool can use them, which is the gap D63 names. The answer is every set node above the concept headers, which is more to send than the lines. And a second consumer would copy the rules.

## Decision

We chose **Option A**. The lines are facts about the graph that agents want as much as the picture does, and the rules belong beside the other graph reads, where the scope and the routes are known. The picture itself, its counts, its layout and its words, is the Explorer's, in a pure module of its own. We trade one more catalog operation and its documentation for one home of the rules, and for reads that never leave the concept structure.

### Decision 1: `graph concept-integration` (`src/operations/catalog/graph/concept-integration.js`)

Declare `group: 'graph'`, `name: 'concept-integration'`, `kind: 'read'`, `access: 'owner-and-admins'`. Not paged: a graph holds tens to hundreds of concepts, so one answer holds every line, as with `graph picture`.

- **Inputs.** `pov: R.POV_INPUT` (the owner's by default; the Explorer sends `everyone`). `tapestry`: optional, `{ type: 'string', pattern: KEY_PATTERN }` from `./_nodes`, as `graph search-explorer` takes it.
- **Refusals.** `R.UNKNOWN_POV`, and `UNKNOWN_TAPESTRY` from `./_tapestry` for a tapestry that names no node of the graph.
- **The concept headers in view.** With no `tapestry`: every keyed concept header (`ConceptHeader|ListHeader`, `TapestryNode`, `tapestryKey` text other than `''` and `'{}'`) that the point of view keeps, the first statement of `graph picture`. With a `tapestry`: the kept concept headers that the tapestry's own list names. `kept` and `leftOut` count as `graph picture` counts them, over the headers the scope starts from.
- **Statements.** Each opens on the label `ConceptHeader|ListHeader` or `Superset`, a hundred nodes or so on any instance, filtered by key, and walks up, never down a class thread. None relies on an index of `tapestryKey`, so the plan is the same on an instance that has not run the tapestry-keys migration:
  1. **Concept headers**, with their trust verdict (`graph picture` statement 1).
  2. **Their supersets** through IS_THE_CONCEPT_FOR (`graph picture` statement 2), every kept superset of each header, not only the first by name. A concept's lines start from and end at each of its supersets.
  3. **HAS_ELEMENT arriving at a concept header in view:** `MATCH (h:ConceptHeader|ListHeader) WHERE h.tapestryKey IN $headers MATCH (x)-[:${T.TERM}]->(h)`, `x` keyed and kept, returning `x`'s key and name, its labels and `h`'s key.
  4. **The class threads above them,** in two statements whose rows merge:
     - 4a, above the supersets: `MATCH (st:Superset) WHERE st.tapestryKey IN $supersets MATCH (st)<-[:${T.PROP}*0..]-(z) WITH DISTINCT z MATCH (y)-[:${T.PROP}]->(z)`;
     - 4b, above the nodes that hold a concept header: `MATCH (h:ConceptHeader|ListHeader) WHERE h.tapestryKey IN $headers MATCH (h)<-[:${T.TERM}]-(x) MATCH (x)<-[:${T.PROP}*0..]-(z) WITH DISTINCT z MATCH (y)-[:${T.PROP}]->(z)`;

     each with `y` keyed and kept, returning each IS_A_SUPERSET_OF from `y` to `z` with both keys and names. Together they are every IS_A_SUPERSET_OF among the nodes above the scope's supersets and above the sets that hold its concept headers. The walks go up only: a set's parents, never its children or its elements.
  5. **ENUMERATES into a property tree:** `MATCH (s:Superset)-[:${T.ENUM}]->(p:Property)-[:${T.MEMBER}*0..]->(pp:Property)-[:${T.PRIMARY}]->(h:ConceptHeader|ListHeader) WHERE s.tapestryKey IN $supersets AND h.tapestryKey IN $headers`, `p` keyed and kept, returning `s`, `p` (key and name) and `h`'s key. It walks up from each enumerated property to its primary property. `*0..` keeps a primary property that is enumerated itself, which B22's "a property in B's property tree" includes (the first picture's `*1..` does not).
  6. **ENUMERATES into a JSON Schema node:** `graph picture` statement 6, returning `s`, `js` and `h`'s key.

  In a tapestry, `$headers` holds the member headers and `$supersets` their supersets. The walks of statement 4 still pass through the supersets of concepts the tapestry does not hold, because Cypher stops nowhere: only the rule's stop set (Decision 2) knows the scope.
- **The rule** (Decision 2) turns those rows into lines, and the operation answers:

  ```
  { pov, kept, leftOut,
    tapestry: null | { tapestryKey, name },
    concepts: [R.NODE],                                     // the concept headers in view, in nameOrder
    lines: [{ type: 'SUBSUMES' | 'HAS_INSTANCE' | 'PROVIDES_VALUES_FOR',
              from, to,                                     // concept tapestryKeys; equal for a concept to itself
              properties,                                   // PROVIDES_VALUES_FOR: distinct Property targets (RT16's n); 0 elsewhere
              routes: [[{ type, from: NODE_REF, to: NODE_REF, toKind? }]],
              routesLeftOut }] }
  ```

  A route lists the relationships that make the line, from the top down: for SUBSUMES each IS_A_SUPERSET_OF from A's superset down to B's; for HAS_INSTANCE the same chain down to the set that holds B's header, then that HAS_ELEMENT (a route of one HAS_ELEMENT where A's superset holds B's header directly); for PROVIDES_VALUES_FOR one route for each ENUMERATES, with `toKind` `'property'` or `'schema'`. `NODE_REF` is `{ tapestryKey, name }` as in `graph picture`. Lines are ordered by the from-concept's place in `concepts`, then SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR, then the to-concept's place, which is the order B22 gives the lines' targets; routes by length, then by their keys in order.
- **Documentation.** `docs/GRAPH_OPERATIONS_CATALOG.md`: the "At a glance" count and the graph reads' list (recounted at merge, since parallel stories' bumps merge silently), and a §1 row. `clients/cli/skill/SKILL.md`: `graph concept-integration` in the Read row of the jobs table and a line under `## Read`. The description names the three types, the nearest-only rule, the tapestry rule, the route cap and that nothing is stored or written.

### Decision 2: the rule, a pure function (`src/operations/catalog/graph/_integration.js`)

`integrationLines({ concepts, supersetsOf, arrivals, upEdges, enumerations, scope })` with no `require` and no I/O, so tests call it directly.

- **The stop set:** each superset of a concept in scope, mapped to its concepts. On the whole graph every concept is in scope; in a tapestry only its own (D66). A superset of a concept outside the scope is an ordinary set on a route.
- **SUBSUMES.** For each concept B in scope and each of B's supersets: walk up the IS_A_SUPERSET_OF edges of statement 4, each route a simple path. Where a route reaches a node in the stop set, each of its concepts A other than B gets a SUBSUMES to B with that route, and the route goes no further up. Elsewhere it goes on. A superset of B above another of B's supersets makes no line.
- **HAS_INSTANCE.** For each concept B in scope and each node `x` that holds B's header through HAS_ELEMENT: if `x` is in the stop set, each of its concepts A gets a HAS_INSTANCE to B with the route `[HAS_ELEMENT x→B]`; otherwise walk up from `x` as above, and each stop reached gives its concepts a HAS_INSTANCE to B, the route ending with the HAS_ELEMENT. A equal to B is a concept that has itself as an instance (X258).
- **PROVIDES_VALUES_FOR.** For each ENUMERATES of statements 5 and 6 whose superset belongs to a concept A in scope and whose target belongs to a concept B in scope: one route. `properties` counts the distinct Property targets. A equal to B is a concept that provides values for itself (X184, which counts properties only; a self ENUMERATES into its own JSON Schema alone makes nothing, as in the first picture and the story's planning note 2).
- **Lines are unique** by `(type, from, to)`; their routes merge.
- **The route cap.** A line keeps at most 25 routes, the shortest first, and `routesLeftOut` counts the rest, without listing them, within one budget for the read, shared fairly between the concepts in view and their lines (Amendment 1). On the owner's instance no line had more than two. The cap keeps a graph whose sets form a lattice from multiplying routes; the description says so, and the Explorer shows the routes it has.

### Decision 3: shared reads, kept behavior

- **`_conceptHeaders.js`** (new, `src/operations/catalog/graph/`): `headersStatement()` and `supersetsStatement(T)`, moved from `picture.js` unchanged, with a helper that runs statement 1 and returns the kept headers in `nameOrder` with `kept` and `leftOut`. `picture.js` imports them; its answer does not change (its suite, `test/operations/graph/picture.test.js` GP1 to GP5, guards it).
- **`readTapestryMembers(read, tapestryKey, pov)`** (new, in `_tapestry.js`): the first part of `readTapestryScope`, the tapestry's node (refusing `UNKNOWN_TAPESTRY`), its stored JSON, its listed entries resolved by uuid with their trust, and the member header keys. `readTapestryScope` calls it and goes on as before; `describe-tapestry` and `search-explorer` do not change. `graph concept-integration` calls only `readTapestryMembers`, so it walks no element of a member concept.

### Decision 4: the picture, a pure module (`src/lib/explorerHeadersPicture.js`)

Plain CommonJS, no `require` and no `import`, aliased `@tapestry/explorerHeadersPicture` in `ui/vite.config.js`. It takes the operation's answer and the reader's state and returns everything the pieces draw. It ports the design guide's entry "Concept headers only", with `layout.mjs` as the reference and the clickable page's figures as the check:

- **`foldHubs(concepts, lines)`** (D65, D71, D73): for each kind and each end, the lines of that kind leaving, or arriving at, one concept fold when they number more than a quarter of the concepts in view and at least 10, self-lines not counted. Both look at every line; a line that either end folds is not drawn. Each count carries its words (X252 or X253, `{n}` the lines that fold), the cards it stands for, and the concepts it leaves out: for SUBSUMES, those in view not under (leaving) or not over (arriving) the concept at any depth through the SUBSUMES lines before folding, and for the other kinds those with no such line, the concept itself apart; a line of names (X254 to X257) when 5 or fewer, none past 5.
- **`layoutHeadersPicture({ concepts, lines, folds, ... })`**: cards (72 px, plus 36 px for each count, own-line button and line of names in the order of "Count on a card", 32 px for a line of names), groups, families, gutters and lanes, the routed lines with their dash and head, the band (X259, X260, or X261 with no line at all), the host's width and height. It keeps every card's place whatever the filter, the selection or the kinds pressed, which change only looks.
- **`placeTargets(lines, layout)`**: the line target rule of the entry, in the order of the lines' Tab order.
- **`fitScale(hostWidth, boxWidth)`**: the scale of "Fit all", `min(1, boxWidth / hostWidth)`, and the plot's marks and 1 px lines with no head (D72).
- **`lightOf(state)`**: which lines light and which cards mute or take the tint, for a selected concept, line or count.
- **Names and previews:** L26 to L29 for the pieces, and the preview payloads of B14: a concept's block X265 to X267, a line's X264 with RT14 to RT17 and its rows under X268 (type as stored, a link named L30 to `/explorer/relationship/{TYPE}/{from}/{to}`, sentence RT1 to RT4), a count's L27 title and its concepts, X184's properties and X258's HAS_ELEMENT rows.
- **`tabOrder`**: the cards in name order (name, counts, own-line buttons), then the targets ordered as the lines are.

### Decision 5: the screens

- **The choice links and the address.** `PictureCard.jsx` takes an optional row of two choice links (X248), 44 px, the one in view plain, semibold and `aria-current="page"`, and the line under them (X185 or X249). `explorerAddress.js` gains `pictureChoiceOf(search)` and a `picturePath(graphKey, choice)` that adds `picture=headers` and keeps `graph`; choosing pushes a history entry, and an address with no picture opens "Concepts with their supersets". `PicturePage.jsx` reads the choice and mounts the first picture unchanged, or the new one.
- **New pieces** under `ui/src/pages/explorer/`: `HeadersPicture.jsx` (reads `GET /api/tapestry/graph/concept-integration?pov=everyone`, with `&tapestry={key}` inside a tapestry, through `useReadOne`, and holds the filter, selection, kinds pressed, mode and zoom), `HeadersCanvas.jsx` (the host in the fixed order: lines, cards with their counts and own-line buttons, targets), `HeadersFitAll.jsx` (one SVG image named L29, its width from the box through a `ResizeObserver`). `PictureFoot.jsx` takes the legend X250, the choice buttons X251 (all pressed as it opens) and X263 in place of X182, X186 and X188.
- **The previews.** `PreviewPanel.jsx` gains the kinds `headers-concept` (the concept's preview, then X265's block), `headers-line`, `headers-count` and `headers-self-instance`, and the existing `own-properties` takes links in this picture. Each has "Close" and no "Open" (X194), except `headers-concept`, which has both (Amendment 2).
- **Words.** X248 to X268, RT14 to RT17 and L26 to L30 join `src/lib/explorerWords.js` verbatim.
- **CSS** (`explorer.css`, under `.explorer`, tokens only): HAS_INSTANCE `stroke-dasharray: 2 4`, PROVIDES_VALUES_FOR `6 6` (the dashed join's rule, `explorer.css:1218`), a lit line `--text-link` at `--line-3`, the others while a concept is selected `--border-hairline`, the tint `--tone-brand-bg` with `--tone-brand-border`, no transition and no animation.
- **States.** As the first picture's: X189 over three bars while it reads; X262 with "Open Concepts" and "Try again" (X33) on failure; X190 for a tapestry with no concept; L16 for a whole graph with none; X261 over every card when no line is drawn.

### Decision 6: the measure before Review

Before Review, and only with the owner's yes before anything runs on staging:

- **On staging, read only.** Through the admin key, `docker exec tapestry cypher-shell --access-mode read`, the operation's statements with the parameters a run on staging would send (taken from statements 1 and 2's own answers there), each as `PROFILE`, twice, recording the time and the database hits. Each plan must open on the `ConceptHeader`, `ListHeader` or `Superset` label, and none may scan `TapestryNode`, `Set` or `NostrUser`. If staging holds a tapestry that lists concepts, the same for one. Nothing is written.
- **In Node.** `foldHubs`, `layoutHeadersPicture` and `placeTargets` on the saved read of 2026-12-19 (92 concepts, 244 lines before folding), timed cold and warm.
- **On the owner's instance, read only, on the owner's yes.** The operation's own `run`, its `graph.read` pointed at david.tapestry.ninja's public read endpoint and its write made to throw, through the safe wrapper (as A11.14's check did). Its answer must give the story's figures, 92 concepts, 88 SUBSUMES, 101 HAS_INSTANCE and 55 PROVIDES_VALUES_FOR, or each difference is explained by a change to that graph since 2026-12-19. This checks the statements and the rule on a real graph, which the fixture, made from the design round's own reads, does not.
- **The bound.** The statements' times, the layout's and an allowance for the request together stay within 2 seconds (D60). If they do not, Implementation stops and brings the figures to the owner.
- The figures go in a "Measured" section of this ADR, and the scripts and output in the worktree's `tmp/`, copied to the main checkout's `tmp/` before the worktree goes.

## Consequences

- Agents and the CLI get the three kinds of line, with their routes, from any instance through `graph concept-integration`, whether or not it holds the three relationship type elements. Hand-written queries still cannot `MATCH` them, as D63 accepted.
- The 237 one-off edges on david.tapestry.ninja change nothing: no statement reads SUBSUMES, HAS_INSTANCE or PROVIDES_VALUES_FOR. Their removal stays the owner's call (OPEN.md row `2026-12-20-remove-oneoff-concept-integration-edges`).
- The first picture, its read and `describe-tapestry` keep their answers. Two helpers move (Decision 3), with their suites as guards.
- The catalog grows to 107 operations. A story merged meanwhile that adds an operation edits the same lines; the merge needs a recount (`test/operations/catalog-counts.test.js`).
- The layout is large: groups, families, lanes and target placement. It is pure and tested on the saved read's figures, but a graph shaped unlike the owner's may find cases those figures do not cover. The budget bounds the work of finding, counting and listing routes on such a graph, and the routes the answer lists, and keeps a floor for every concept and line (Amendment 1). About 70 concepts added under one shared superset can still leave some of the owner's lines with no route. The walks up the class threads and the gathering of direct routes stay outside it, and nothing bounds the number of lines or cards; the whole graph's box scrolls (OPEN.md row `2026-12-20-concept-integration-grows-with-concepts`).
- **Follow-ups:** whether `graph picture`'s downward walk (its statement 3) answers within 2 seconds on staging is unmeasured; this story's measure does not cover it. Whether firmware declares the three types stays the owner's (OPEN.md row `2026-12-20-integration-types-in-firmware`).
- **Firmware reinstall required?** No. No concept definition changes, and nothing is written.

## Implementation notes

- `src/operations/catalog/graph/concept-integration.js`: the declaration and `run`, as Decision 1. Read through `graph.read` only; no write transaction, no signing.
- `src/operations/catalog/graph/_integration.js`: `integrationLines`, as Decision 2, no requires.
- `src/operations/catalog/graph/_conceptHeaders.js`: the two statements and the kept-headers helper moved from `picture.js` (Decision 3). `picture.js` imports them.
- `src/operations/catalog/graph/_tapestry.js`: `readTapestryMembers`, called by `readTapestryScope` and by the new operation.
- `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`: as Decision 1.
- `src/lib/explorerHeadersPicture.js` and its alias in `ui/vite.config.js`: as Decision 4. Port the reference scripts' rules, not their code: they take names where the build takes keys, and they leave D66 to the read, where Decision 2 now does it.
- `src/lib/explorerWords.js`: the new strings. `src/lib/explorerAddress.js`: the choice in the Picture tab's address.
- `ui/src/pages/explorer/`: `HeadersPicture.jsx`, `HeadersCanvas.jsx`, `HeadersFitAll.jsx`; changes to `PicturePage.jsx`, `PictureCard.jsx`, `PictureFoot.jsx`, `PreviewPanel.jsx`, `explorer.css`. The route string `'/api/tapestry/graph/concept-integration'` stands whole in `HeadersPicture.jsx`.
- **The fixture.** The Tester turns the saved read of 2026-12-19 (`reads.json`, in the main checkout's `tmp/concept-headers-only-design/`) into the operation's answer shape, with made-up keys, under `test/fixtures/`, with the member lists of the tapestries bot team and physics as the clickable page has them. The pure module's check figures run on it. The fixture holds names and made-up keys only.
- **Gates.** Scoped suites only, through the safe wrapper; never the whole `npm test` on this Mac. The UI is built (`vite build`) and previewed, not served by `vite dev`. After any CSS merge conflict, rebuild and count braces.
- No hardcoded assistant key, and no Cypher alias spelled `set`, which the query guard reads as a write.

## Measured (2026-12-20, at Implementation)

Decision 6's three measures, on the owner's yes ("Yes, run both"). Nothing was written anywhere. The scripts and their output are in the worktree's `tmp/a11-35-measure/`, to be copied to the main checkout's `tmp/` before the worktree goes.

**On the owner's instance, read only.** `check.js` ran the operation's own `run` from this branch, its `graph.read` pointed at david.tapestry.ninja's public read endpoint and its writes made to throw, through the safe wrapper: the whole graph, then each of the instance's 7 tapestries. `compare.js` set the answers beside the saved read of 2026-12-19, by name.

- **Lines: as the story says.** 244: 88 SUBSUMES, 101 HAS_INSTANCE and 55 PROVIDES_VALUES_FOR, no route left out. By name, all 236 lines between two concepts and all 8 from a concept to itself are the saved read's. So are bot team's (6 concepts, 9 lines and 3 to itself) and physics's (3 concepts, 2 lines and 2 to itself).
- **Concepts: 98, not 92.** The 6 more are second copies of tag, tag pinning, nostr relay, nostr user tag, nostr event tagging and tagging with specific tag: nodes labelled `ListHeader` and not `ConceptHeader`, from the nostr import, signed by two other authors, made between June and November 2026. So they are not a change to the graph since 2026-12-19. The design round's read matched `ConceptHeader` alone (`reads.mjs`, line 13, in the main checkout's `tmp/concept-headers-only-design/`), and this read matches `ConceptHeader|ListHeader`, as `graph picture`'s statement 1 does (Decision 1, unchanged), so "Concepts with their supersets" already shows them. None has a line, so they stand in the band. They also add to what two counts leave out (corrected at review round 1). Being in view and joined to nothing, they are left out by word's SUBSUMES count (9 left out where the saved read had 3) and by concept header's HAS_INSTANCE count (6 where it had none). A count that leaves out more than 5 shows no line of names, so "Not under word: graperank, ruling, web of trust" and "Every other concept here is an instance of concept header." no longer show. The whole graph's box is 5,304 by 3,912 against the saved read's 3,856: the band grows by 120 px, and the two lines of names take away 64. Decision 6 allows a difference only for a change to the graph. This one comes from the rule, so it went to the owner, who kept the copies (2026-12-20, "Keep them, 98"), and kept them again once told of the two lines of names (review round 1, "Still keep them"). So both pictures and the Concepts table show the same concept headers. The story's check figures, 92 cards with both lines of names, stay the saved read's.
- Timed this way, the whole graph took 2.5 s. That includes a round trip and the endpoint's own EXPLAIN for each of its 7 statements, so it is not the bound's figure.

**On staging, read only.** `check.js` ran the same way against staging's public read endpoint, recording each statement with the parameters it sent. The whole graph has 57 concept headers and 106 lines: 43 SUBSUMES, 58 HAS_INSTANCE and 5 PROVIDES_VALUES_FOR. Staging holds 4 tapestries, the largest, "Tapestry for Cat", with 4 concepts and 2 lines. `profile.js` replayed the whole graph's 7 statements and that tapestry's 10 through `staging-shell.sh` (the admin key, `docker exec tapestry cypher-shell --access-mode read`), each as `PROFILE`, twice. Times in ms are Neo4j's own, first pass then second; hits are database hits, the same on both passes.

| Statement | Whole graph: ms | hits | rows | Tapestry for Cat: ms | hits | rows |
|---|---|---|---|---|---|---|
| the tapestry's own reads (3) | — | — | — | 16, 3 · 11, 1 · 24, 3 | 10 · 14 · 40 | 1 · 1 · 4 |
| 1, the concept headers | 33, 7 | 618 | 57 | 21, 5 | 618 | 57 |
| 2, their supersets | 35, 7 | 1,523 | 50 | 34, 2 | 263 | 4 |
| 3, HAS_ELEMENT arriving | 40, 6 | 1,487 | 58 | 29, 3 | 255 | 4 |
| 4a, above the supersets | 37, 10 | 3,693 | 43 | 31, 4 | 480 | 4 |
| 4b, above the holders | 40, 4 | 3,893 | 4 | 37, 3 | 473 | 1 |
| 5, ENUMERATES into a property tree | 38, 2 | 11 | 0 | 30, 3 | 11 | 0 |
| 6, ENUMERATES into a JSON Schema node | 31, 3 | 131 | 5 | 28, 1 | 11 | 0 |
| **Total** | **254, 39** | | | **261, 28** | | |

- **No plan scans `TapestryNode`, `Set` or `NostrUser`.** `NostrUser` is reached only by its unique index on `pubkey` (the trust test), and `TapestryNode` only by its index seeks on `tapestryKey` and `uuid`, in the tapestry's own reads.
- **Statements 1 to 4b open on `ConceptHeader|ListHeader` or `Superset`, as Decision 6 asks. Statements 5 and 6 open on the `ENUMERATES` relationship type instead** (`DirectedRelationshipTypeScan`), at 11 to 131 hits. The planner chose it because enumerations are few. It never reaches a set's members, so it keeps the rule's purpose, but not its wording.

**In Node.** `layout-timing.js` ran `foldHubs`, `layoutHeadersPicture` and `placeTargets` together, the first call in a fresh process cold, then 20 warm runs (median, largest), on this Mac.

| Answer | Concepts, lines | Box | Cold | Warm |
|---|---|---|---|---|
| The saved read of 2026-12-19 | 92, 244 | 5,304 by 3,856 | 46.5 ms | 34.8 ms, 64.1 ms |
| The owner's instance, 2026-12-20 | 98, 244 | 5,304 by 3,912 | 52.6 ms | 35.5 ms, 67.6 ms |
| Staging, 2026-12-20 | 57, 106 | 2,040 by 3,504 | 11.7 ms | 2.9 ms, 15.7 ms |

**The bound.** On staging, the statements take 254 ms cold and the layout at the owner's size 53 ms. Even allowing a full second for the request and the browser, the total stays under the 2 s of D60.

## Amendment 1 (2026-12-20, at Review round 1, revised at rounds 2, 3 and 4, for the owner's ratification at round 5's gate): the read's work and its answer are bounded, and the budget is shared fairly

Review round 1 found that Decision 2's cap bounded the answer but not the work. The walk listed every simple route before the cap kept 25, so k levels of a lattice (two sets per level that join again below) cost 2^k routes: 16 levels took 1.7 s and 20 levels 45 s, while the read held the control panel's one thread. Round 2 found the first fix bounded each start's work but not the read's: one walk and one listing budget for each set that holds a header, so 100 such sets above one loop took 1.7 s and 546 MB, and 2,000 ran the control panel out of memory. A set that is its own superset was enough to start that mode. And the answer's size had no bound: 499 relationships gave 2,500 lines of 401 steps each, a 180 MB answer. Round 3 found that the one budget, served first come first served, let one line spend all of it. 92 relationships under two concepts whose names sort first left every one of the owner's 244 lines with no route, and 55 or 101 relationships in other shapes did the same. Round 4 found three things. The tests pinned little of the share. About 100 concepts sharing one superset placed above all of the owner's left some of the owner's lines with no route again, and the amendment gave no such figure. And each line's direct routes were gathered and sorted outside the budget: 3,000 concepts sharing a superset that enumerates 3,000 of a concept's properties took 18 s and 1.27 GB. No share keeps every line's route once enough concepts are added, so the owner chose to keep round 3's share and have its limit stated plainly (2026-12-20, "State it plainly"). The direct routes are now bounded. Anyone may publish such sets (principle 2), and the Explorer reads from everyone's point of view. Decision 2 changes as follows; its rule of lines and the answer's shape do not.

- **The input.** An IS_A_SUPERSET_OF whose two ends are one node is dropped: no simple route can use it. Each node's steps are taken in key order, so the answer never depends on the order Neo4j returns rows in.
- **One walk for each concept and kind, not one for each start.** For each concept B in scope, one breadth-first walk goes up the IS_A_SUPERSET_OF steps from all of B's starts at once. For SUBSUMES the starts are B's supersets. For HAS_INSTANCE they are the nodes that hold B's header and are not stops; a stop that holds B's header gives its line directly, as before. The walk never goes on past a stop, and for HAS_INSTANCE never into B's header. The stops it reaches are the far ends of B's lines: exactly the stops some simple route reaches. A walk from several starts could get one case wrong: a superset of B reached only by a loop back to itself. A check that each node knows up to two starts below it rules that case out, so such a superset makes no line. The walk records each node's fewest steps down to a start. Both of B's walks are held while B's lines are served, and dropped after.
- **Counts by a sum where no loop lies below.** A sum from the starts up gives each node its count of routes down to a start, exact up to 2^53 − 1, where it stays. A node on a loop, or above one, gets no sum.
- **Routes: the first 25 in the answer's order, found in order.** For each line, a best-first search goes down from all its far ends at once. It orders its entries by length so far plus fewest steps left, then by the route's keys from the top, and never meets a node twice. The fewest steps left never overstate a route's length, so the routes come out in the answer's order, loop or not, and the search stops at the 25th. That order is by length, then by the steps' keys from the top; tapestryKeys are uuids, all one length, so it is the order of the joined keys Decision 1 gives. Each entry points to the one it came from rather than copying the route so far, and two entries compare in steps logarithmic in their length. A HAS_INSTANCE route that reaches one holding set may end there, with its HAS_ELEMENT, or go on down to another, as Decision 2's simple routes do; a superset of B, for SUBSUMES, is always a route's end.
- **Where a loop lies below a far end,** a depth-first listing counts its simple routes, adding a node's sum wherever no loop lies below that node, in at most 10,000 steps for each line.
- **Direct routes, gathered once and kept by selection.** A stop that holds B's header gives each of its concepts a one-step HAS_INSTANCE route. A superset that ENUMERATES into B gives each of its concepts a one-step PROVIDES_VALUES_FOR route for each ENUMERATES. B's holders are put in order once, and so are each superset's ENUMERATES into B, however many concepts share that superset. A line takes the first 25 of its supersets' routes in that order and counts the rest, so it never holds more than 25 of them. Its `properties` are the distinct Property targets over all of its supersets. Where it has two or more such supersets, their union is counted once for each different set of supersets, a step for each property of every superset but the one with the most.
- **One budget for the read, shared fairly.** A budget of 1,000,000 steps covers the work of finding, counting and listing routes: each search entry added, each step comparing or looking back along entries, each step of a loop's listing, and 20 steps for each relationship of a route kept, direct or found. So the answer lists at most 50,000 relationships. It does not cover the walks or the gathering of direct routes ("What stays unbounded"). `integrationLines` takes a second argument, `{ stepBudget }`, so that tests can work out the shares by hand on a small budget; the operation never passes it. Lines are served by their to-concept's place, then SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR, then their from-concept's place, an order the tests pin. The budget is shared so that no line can take a floor kept for another:
  - Each concept in scope, in turn, may spend what is left of the budget less a floor kept back for each concept after it. The floors are half the budget, in equal parts.
  - Each of that concept's lines, in turn, may spend what is left of the concept's part less a floor kept back for each of its lines after it. These floors are half the concept's part, in equal parts.
  - A part is charged what it spent, never more than its steps, so one that runs over takes nothing from those after it.

  So each concept gets at least 1,000,000 ÷ (2 × the concepts in scope) steps, and each line at least its concept's part ÷ (2 × the concept's lines). A concept or line served early can take much of what is left when it needs it, but never a floor kept for another, and what any of them leaves passes on to those after it. A line lists its direct routes while its part pays for them. Then, if what is left pays for listing its shortest route, it searches and lists a loop's routes; if not, it spends nothing more. Its routes are still the first in order, and it is in the answer even with none. On the owner's saved read, each structure round 3 found, under concepts whose names sort first, leaves all 244 of the owner's lines as they were.
- **How little leaves a line with no route.** The share keeps every floor, but a floor can be small. A line's floor is about 1,000,000 ÷ (4 × the concepts in scope × the lines into its concept). One superset placed above all of the owner's supersets gives each concept added under it a line into every one of the owner's concepts. So both factors grow together, and the floor falls with the square of the concepts added. Measured on the owner's saved read, from everyone's point of view, with the added concepts named to sort first:
  - **Sharing one superset** that sits over a set H above every owner superset, with a cluster of 9 sets on H that only leads back: 60 added concepts (335 relationships) leave all 244 owner lines as they were. 70 (345) leave 86 owner lines with no route, 100 (375) leave 100, 150 (425) leave 200, and 200 (475) leave 150, all 55 PROVIDES_VALUES_FOR lines among them. With no cluster, 300 (485) leave 77 and 500 (685) leave 162.
  - **Each on a superset of its own** over H: 100 with the cluster (382) leave 9, and 300 with no cluster (692) leave 18.

  Each read took under 130 ms. The added concepts also draw about 92 lines each (9,200 at 100), so the attack shows in the picture. In the Explorer the loss shows in the previews, most of all PROVIDES_VALUES_FOR's. A reader through the CLI or MCP loses the routes themselves.

  Two more things can leave a line with no route, or with fewer routes than it could keep:
  - **The check prices listing, not searching.** A line searches if its part pays for listing its shortest route. The search first adds the other branches under each set it passes, so a line can pass the check, spend its part searching and keep nothing. With 8,000 concepts in view, 7,999 of 8,000 lines had 61 steps, enough to list their 2-step route, and kept none (round 4's review).
  - **Floors are never handed back.** Steps kept back for a later concept or line that it does not need pass on to those after it, never back to an earlier one. So a read can end with steps left while an earlier line keeps fewer routes than it could. 1,500 concepts sharing a superset that enumerates 30 properties ask for 750,000 steps, under the budget, and list 25,025 relationships, where round 1's rule lists 37,500.

  Serving every line's shortest route before any line's further routes would keep more lines, but not all once enough concepts are added, and each concept's walks would have to be made twice. The owner kept this share. The Explorer draws a line with no route as any other, but its preview then lists nothing. "Behind this line" (X268) is empty, a line to itself (X258) shows only its title, and X184 shows an empty list under its "· {n} properties". The design guide has no words for that case, so it goes to the owner with the residuals below.
- **`routesLeftOut`.** Where no loop lies below a line's far ends, it is exact: the sum less the routes kept, held at 2^53 − 1. Where a loop lies below, it is exact if the listing finished within its steps and the line's part. If not, it is a lower bound: the routes the listing found, less the routes kept. A line has at least one route, so one that keeps none has a `routesLeftOut` of at least 1. The read's description says both.
- **What stays unbounded.** The walks, which the budget does not cover: two for each concept in scope, each linear in the relationships above that concept's starts. Their cost is the concepts in scope times the sets above their starts, and anyone can raise it with no new concept and no new line. One chain of 30,000 sets above all of the owner's 98 supersets took 2.5 s and 400 MB, and a chain of 100,000 took 14 to 16 s and 550 to 680 MB; neither drew a line, and the read held the control panel's one thread throughout. Statement 4's walk in Neo4j grows the same way. Sharing the walks between concepts whose starts sit under the same sets, in the rule and in statement 4, is the fix for this; paging and a cap on the concepts in view are not. The gathering of direct routes, which the budget does not cover either: a step for each superset of a line's concept that gives it direct routes, and, where it has two or more, the step for each property counted above. 300 concepts sharing 300 supersets, each superset enumerating one property of each of 100 other concepts, gave 30,000 lines in 1.8 s and 302 MB. With HAS_ELEMENT in place of ENUMERATES, the same took 0.75 s and 148 MB. 44,850 concepts, each on its own pair of 300 supersets that each enumerate the same 1,000 properties of one concept (390,000 relationships), took 6.4 s and 912 MB. The lines: at most three for each ordered pair of concepts in view, as Decision 1 has it. As they grow, each concept's and each line's floor shrinks, so a line can again end with no route. All three are the owner's question (OPEN.md row `2026-12-20-concept-integration-grows-with-concepts`).
- **Measured** (this rule's code, on the reviewers' shapes, in one Node process on this Mac):

  | Shape | An earlier rule | This rule |
  |---|---|---|
  | 100 holding sets under a 20-level lattice with one back edge | Round 2's: 1.7 s, 546 MB | 4 ms |
  | 1,000 of them | Round 2's: 18.4 s, 2.8 GB | 6 ms |
  | 2,000 of them, or a self-loop in place of the back edge | Round 2's: out of memory under 2 GB | 9 ms, 72 MB |
  | 10,000 holding sets, with the back edge | | 34 ms, 115 MB |
  | 1,000 holding sets under a chain of 3,000 sets | Round 2's: 18 s, 1.55 GB | 13 ms |
  | 50 concepts above a chain of 400 sets and 50 under it | Round 2's: a 180 MB answer | a 7 MB answer, 79 ms, all 2,500 lines |
  | The owner's saved read, with a cluster of 9 sets that only leads back (92 relationships) under two concepts named first | Round 3's: none of the owner's 244 lines keeps a route | all 244 as they were, 17 ms |
  | The same with a 13-level lattice that only leads back (55 relationships) | Round 3's: the same | all 244 as they were, 10 ms |
  | The same with 10 concepts above a looped lattice and 10 under it (101 relationships) | Round 3's: the same | all 244 as they were, 22 ms |
  | 50 lattices that only lead back, each under its own two concepts | Round 3's: 49 of the 50 lines keep no route | all 50 keep theirs, 29 ms |
  | 1,000 concepts under one chain of 3,000 sets | Round 3's: 1.5 s, 209 MB | 1.6 s, 209 MB, 8 lines with their route: the residual above |
  | One chain of 30,000 sets above the owner's 98 supersets | Round 3's: 2.6 to 2.8 s | 2.5 s, 395 MB, no line: the residual above |
  | 2,000 concepts sharing one superset that enumerates 2,000 of one concept's properties | Round 4's: 6.7 s, 601 MB | 58 ms, 80 MB |
  | 3,000 of each | Round 4's: 18 s, 1.27 GB | 72 ms, 93 MB |
  | 300 concepts sharing 300 supersets that all hold one concept's header | Round 4's: 0.3 s, 80 MB | 0.2 s, 66 MB |
  | 4,950 concepts, each on its own pair of 100 supersets that each enumerate the same 1,000 properties | Round 4's: 15.5 s, 1.13 GB | 0.9 s, 416 MB |
  | 30,000 lines from 300 concepts sharing 300 supersets that each enumerate one property of each of 100 concepts | Round 4's: 7.4 s, 416 MB | 1.8 s, 302 MB |
  | The same with HAS_ELEMENT in place of ENUMERATES | Round 4's: 7.6 s, 378 MB | 0.75 s, 148 MB |

  The sizes in MB are the process's resident memory, about 50 MB of which is Node's own. Against round 1's rule, which listed every route, this rule's answers were the same on 15,000 random graphs from one generator, 5,522 of them with a loop (`fuzz.js`, 3,000 graphs for each of seeds 1 to 5; the scripts and their settings are in the worktree's `tmp/a11-35-measure/rule-checks/`). On 10,000 from the round 3 reviewer's generator, which covers every shape round 3 listed (`fuzz3.js`, 2,000 graphs for each of seeds 1 to 5, up to 13 nodes), 338 answers differed. Each of those differed only in a loop's `routesLeftOut`, a lower bound once its listing's 10,000 steps ran out; no route differed. Thirty shuffles of the rows of a looped lattice of 12 levels gave one answer, where round 2's rule gave 25 different answers, and 29 at 16 levels; CI10d's shapes are other lattices, where round 2's rule gave 23. On the owner's whole graph and on staging's, every route is one step: 244 and 106 relationships in all. The owner's firmware tapestry lists 95 on its 93 lines. No read there left a route out, so every one stays exact.
- **The tests.** CI9 keeps its cases. CI10: 2,000 holding sets under a 20-level lattice with one back edge answer within 1 s in a process with a 256 MB heap, and so does the same with a self-loop in place of the back edge. The self-loop's answer equals the answer without it, and shuffled rows give one answer. CI11: a looped lattice of 8 levels keeps the first 25 routes of a full listing of its simple routes, and counts the rest exactly. CI12: 50 concepts above a chain of 400 sets and 50 under it give all 2,500 lines and list at most 50,000 relationships. Each line's routes plus its `routesLeftOut` make 1, every route kept is whole, and at least one line keeps its route; which lines do follows the shares, and CI12 no longer pins it. CI13: a superset of B reached only by a loop back to itself makes no line. CI14: on the owner's saved read, each of round 3's three structures, under concepts whose names sort first, leaves every one of the owner's 244 lines as it was, within 1 s under a 256 MB heap. CI15: a line that keeps no route has a `routesLeftOut` of at least 1, with a loop below it and without. CI16 closes the gaps round 3 found, where seven changes to the rule failed no test. A seeded differential against a full listing of simple routes runs over small random graphs with loops, holding sets that are stops, routes through one holding set to another and headers in the class threads. Hand cases cover the cap at 2^53 − 1 and a lattice that only leads back answering within its time. CI17 closes the gaps round 4 found, where seven changes to the share failed no test. Under an added concept's cluster that only leads back, an owner concept's lines keep their routes, which pins the line floors. 3,000 concepts sharing a superset that enumerates 30 properties list at most 50,000 relationships, which pins the charge for direct routes. On a small budget given for the test, whose shares are worked out by hand, cases pin the charge cap, the check before a search, the stop after a failed check, and the serving order. A fan-out of 10,000 sets answers within its time, which pins the stop inside a search's expansion. 3,000 concepts sharing a superset that enumerates 3,000 properties answer within 1 s under a 256 MB heap. A line's first 25 direct routes, its count and its `properties` are what a full listing gives, over one superset and over several. CI2 to CI6, CI8 and the loops sweep keep their answers.

## Amendment 2 (2026-12-20, at Review round 1, the owner's answer "Yes, follow the guide"): a selected concept's preview has "Open"

Decision 5's sentence "Each has 'Close' and no 'Open' (X194)" went wider than the design guide, which binds at review. The guide's Preview panel entry takes "Open" away only from the previews of a line, a count and an own-line button, and B14 makes a selected concept's preview "the same as a concept", whose preview has "Open". The clickable page draws it too. So in this picture `headers-concept` has "Open" (AN4) and "Close", and `headers-line`, `headers-count`, `headers-self-instance` and `own-properties` have "Close" and no "Open". The story's AC-5.4 says the same. As built, a card's name selects and nothing opened the selected concept's page.

## Out of scope

- Any change to "Concepts with their supersets", `graph picture`'s answer, its downward walk, or `describe-tapestry`.
- Storing the lines, or a refresh command (D63 chose to work them out).
- Folding in the operation's answer: counts are the picture's.
- Removing the one-off edges, and firmware's declaration of the three types.
