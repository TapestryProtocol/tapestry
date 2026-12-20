# Test Plan: Story 1 — The picture "Concept headers only"

**Story:** `engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md`
**Date:** 2026-12-19

Three new suites and three changed ones, all stack-free. The check figures come from the saved read of the owner's instance made on 2026-12-19, which also laid out the clickable page. The Tester turned it into a fixture with made-up keys (ADR, Implementation notes):

- `test/fixtures/concept-headers-only/owner-2026-12-19.json`: the 92 concept headers by name; the 88 SUBSUMES and 101 HAS_INSTANCE lines, each with the route of supersets and sets that makes it; the 55 PROVIDES_VALUES_FOR rows, each with its superset, its target and whether the target is a property or a JSON Schema node; and the member lists of the tapestries bot team, physics and reading list, as the clickable page has them. It holds names only, with no keys and no pubkeys.
- `test/helpers/conceptHeadersFixture.js` reads it and gives two things:
  - `answer(view)`: the operation's answer for the whole graph or one of those tapestries, in Decision 1's shape and order.
  - `graphState(options)`: a graph-fake state rebuilt from the routes' own relationships. That state is a subgraph of the owner's graph that holds every nearest route, so the real operation, run over it, must give the same lines and routes. Its options add the stored one-off edges, thousands of elements, or thousands of NostrUser and Set nodes.
  - Keys come from an md5 of each name, shaped as a UUID.

## Names this plan fixes

The ADR names the pieces. This plan fixes the shapes the tests read, so the Implementer builds to them.

**`src/lib/explorerHeadersPicture.js`** (plain CommonJS; no `require`, no `import`):

- `foldHubs(concepts, lines)` returns `{ counts, drawn, own }`.
  - `counts`: one per fold, in the name order of their cards, then by end (`leaving` before `arriving`), then by kind. Each is `{ concept, type, dir: 'leaving'|'arriving', n, stands, leftOut }`:
    - `stands`: the keys of the cards it stands for.
    - `leftOut`: the keys left out, in name order; `[]` when none is left out; `null` when more than 5 are.
  - `drawn`: the lines no count folds and that do not run to their own concept, in the answer's order.
  - `own`: one `{ concept, type, properties, line }` for each line from a concept to itself, in name order, HAS_INSTANCE before PROVIDES_VALUES_FOR on one card.
- `layoutHeadersPicture({ concepts, lines, folds })` returns `{ width, height, cards, lines, band }`.
  - `cards`: `{ key, x, y, w, h, band }`.
  - `lines`: one for each of `folds.drawn`, in order, each `{ type, from, to, points, head, dash }`.
    - `points` start on the card's edge. The last point is the tip, 1 px short of the card it points at.
    - `head` gives the three corners of the filled head.
    - `dash` is `''`, `'2 4'` or `'6 6'`.
  - `band` is `null` when no card stands in it; otherwise `{ top, rule, caption, noLines }`:
    - `top`: the y of the rule, or of X261's heading.
    - `rule`: a hairline rule over it, unless no line is drawn at all.
    - `caption`: X260, when a count folds any line.
    - `noLines`: X261 in the place of X259.
- `placeTargets(lines, layout)` returns one `{ line, x, y, w: 44, h: 44 }` for each line, in the lines' order.
- `lightOf({ selection, folds, layout })` returns `null` when nothing is selected; otherwise `{ lit, unmuted, tinted }`:
  - `lit`: indexes into `layout.lines`.
  - `unmuted`: the card keys that keep their names.
  - `tinted`: the card keys a count tints.
  - `selection` is one of:
    - `{ kind: 'concept', key }`
    - `{ kind: 'line', index }`
    - `{ kind: 'count', concept, type, dir }`
    - `{ kind: 'own', concept, type }`
- `fitScale(hostWidth, boxWidth)` returns `min(1, boxWidth / hostWidth)`.

**`src/lib/explorerAddress.js`:**

- `pictureChoiceOf(search)` returns `'headers'` for `picture=headers`, else `'supersets'`.
- `picturePath(graphKey, choice)` gives `/explorer/picture`, with `graph` when a tapestry is in view and `picture=headers` for the new picture. With no choice, or with `'supersets'`, it gives today's address.

**The screens** (`ui/src/pages/explorer/`):

- The two choice links carry `explorer-picture-choice`. The one in view carries `aria-current="page"` and is no button. The other is a link to its address.
- The scroll box is the focusable element named L8. Inside it:
  - `explorer-headers-host` carries the layout's width and height in its `style`.
  - `explorer-headers-card` carries `left`, `top`, `width` and `height` in its `style`, and holds its name as a toggle button.
  - `explorer-headers-line` is one element for each drawn line, in the layout's order, with `data-type` set to its type.
  - `explorer-headers-count` is on each count button.
  - `explorer-headers-target` is on each line target.
  - `explorer-headers-band-rule` is on the band's rule.
- A selection adds these classes:
  - `is-lit` and `is-dim` on lines.
  - `is-muted` and `is-tinted` on cards.
- Fit all: the SVG named L29 holds `explorer-headers-fit-mark` for each card and `explorer-headers-fit-line` for each line, a lit line with `is-lit`, and no `explorer-headers-head` and no `marker`.
- The foot is `explorer-picture-foot`, as in the other picture. X251's buttons carry `mono`.
- CSS: the picture's rules sit under `.explorer`. The dashes go on `[data-type="HAS_INSTANCE"]` (`2 4`) and `[data-type="PROVIDES_VALUES_FOR"]` (`6 6`).

**`graph concept-integration`:** `src/operations/catalog/graph/concept-integration.js` holds its two upward walks: statements 4a and 4b, the two variable-length IS_A_SUPERSET_OF paths. The loops sweep lists the file with `paths: 2`. If the Implementer puts the statements in another file, the sweep's list moves with them.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 The two pictures and their addresses | HL3: `pictureChoiceOf` reads `picture=headers`, and `picturePath(graphKey, choice)` writes it beside `graph`; with no choice it is today's address | `test/tapestry-explorer-headers-picture-lib.test.js` | unit |
| AC-1 | HP1: two choice links (X248); the tab opens on "Concepts with their supersets" and reads graph picture; choosing "Concept headers only" pushes `picture=headers` and reads concept-integration (with `&tapestry=` in a tapestry); Back returns; the address reopens it; X249, X79 and L8 | `test/tapestry-explorer-headers-picture.test.js` | component |
| AC-2 Cards and three kinds of line | CI1: the declaration, its inputs (`pov`, `tapestry`), its refusals, `/docs`, 401, 403, admin as owner | `test/operations/graph/concept-integration.test.js` | integration |
| AC-2 (rules 1 to 3, 5) | CI2: the three rules over a hand-seeded graph, every case named below; the stored SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR never read; every author from everyone, the owner's leaving out | same | integration |
| AC-2 (rule 4, D66) | CI3: inside a tapestry only its own concepts count as between: written content SUBSUMES draft nip and HAS_INSTANCE reviewer through custom nip's superset | same | integration |
| AC-2 check figures | CI4: 92 concepts, 88 / 101 / 55, 7 to themselves (named), concept header's own HAS_INSTANCE, each line's routes as read; bot team and physics; the 237 one-off edges stored and ignored | same | integration |
| AC-2 (writes nothing) | CI6: read-only, schema-valid, signs nothing; the route cap of 25; no 64-hex literal, no alias `set`; the description | same | integration |
| AC-2 | CI7: the catalog row and count, SKILL.md, the CLI | same | integration |
| AC-2 (the rendering) | HP2: 92 cards with X183, 84 lines by kind, X184 (L24) on seven cards, X258 (L28) on concept header | `test/tapestry-explorer-headers-picture.test.js` | component |
| AC-3 Hubs fold | HL4: `foldHubs` on the owner's read (word 61, concept header 91, 84 drawn as 27/9/48, eight own) and on made-up graphs (the quarter, the 10, arriving, either end, a line to itself, any depth, past 5) | `test/tapestry-explorer-headers-picture-lib.test.js` | unit |
| AC-3 | HP3: the counts as toggle buttons named L27 over X254 and X255; none arriving; the rows' order on concept header's card | `test/tapestry-explorer-headers-picture.test.js` | component |
| AC-4 The layout | HL5: the whole graph 5,304 by 3,856, card heights by their rows, dashes, right-angled segments that cross no card, where each kind meets a card, tips 1 px short, lines run down, lanes 16 px apart, the band | `test/tapestry-explorer-headers-picture-lib.test.js` | unit |
| AC-4 | HL5b: bot team 1,224 by 456; physics 816 by 444 with its two lines at the upper and lower thirds (D77) and physics stub alone in the band; no line at all, 1,128 by 240 | same | unit |
| AC-4 | HP2: the hosts' sizes, the band's X259 and X260 and its rule; the CSS dashes, tokens only, no transition or animation | `test/tapestry-explorer-headers-picture.test.js` | component |
| AC-5 Selecting, previews, filter, foot | HL7: `lightOf` for a concept, a lonely concept, a line, a count and an own-line button, and nothing selected | `test/tapestry-explorer-headers-picture-lib.test.js` | unit |
| AC-5 (1 to 4) | HP4: lit, dimmed, muted and tinted; the previews X265 (links), X266, X267; X264 with RT14, RT15, RT16 and RT17 and X268 rows (L30 links to the relationship page, RT1 to RT4); the count's L27 and its 61 links in name order; X184's and X258's previews; "Close" on every preview, and "Open" only on a selected concept's (ADR Amendment 2) | `test/tapestry-explorer-headers-picture.test.js` | component |
| AC-5 (5, 6) | HP5: the filter mutes in place; the foot's order; X251 pressed and `mono`; X263 with "Open Concepts"; unpressing HAS_INSTANCE hides its lines, its count with its names and X258, and every card keeps its place and size | same | component |
| AC-6 Fit all | HL7: `fitScale` | `test/tapestry-explorer-headers-picture-lib.test.js` | unit |
| AC-6 | HP6: one image named L29, a mark for each card, a line for each line, no head, no control, lit lines, the selected name; "Reading size" returns | `test/tapestry-explorer-headers-picture.test.js` | component |
| AC-7 Keyboard order and names | HL6: `placeTargets`: one 44 by 44 target for each line, on its own line, touching no card and no other target | `test/tapestry-explorer-headers-picture-lib.test.js` | unit |
| AC-7 | HP7: the Tab order of all 186 stops on the whole graph, each named (card names, L27, L24, L28, then L26 for every line); no positive tabIndex | `test/tapestry-explorer-headers-picture.test.js` | component |
| AC-8 States and speed | HP8: X189 over three bars; X262 with "Open Concepts" and "Try again", which reads again; X190; L16; X261 with no rule; 403 to the gate | same | component |
| AC-8 (never scans every node) | CI5: a graph padded with thousands of nodes answers the same; every statement opens on `ConceptHeader\|ListHeader` or `Superset`, and a tapestry's adds only look-ups by key or uuid | `test/operations/graph/concept-integration.test.js` | integration |
| AC-8 (loops) | SW42: over the six loops it answers in time, each line once, bird SUBSUMES fish and fish SUBSUMES bird, no concept SUBSUMES itself, every route a simple path. SW24 lists the file and its two paths | `test/operations/graph/loops-sweep.test.js` | integration |
| AC-8 (2 s on staging) | Not a test: ADR Decision 6's measure, read only and on the owner's yes, before Review | — | manual |
| Words | HL2: X248 to X268, RT14 to RT17 and L26 to L30 verbatim | `test/tapestry-explorer-headers-picture-lib.test.js` | unit |
| Wiring | S2: the alias `@tapestry/explorerHeadersPicture`. S4: an Explorer file names `/api/tapestry/graph/concept-integration`, and the Explorer sends only GETs to listed reads | `test/tapestry-explorer-wiring.test.js` | static |

CI2's cases, over one hand-seeded graph of eleven concepts (animal, bird, breed, cat, colour, dog, group, kind, mammal, pet, and rumour, an outsider's):

- **SUBSUMES:**
  - Direct (animal to mammal).
  - Through an ordinary set (animal to pet, through tame animals).
  - Nearest-only with at least one route clear: animal to cat through felines, though the other route runs through mammal's superset.
  - Stopped: no animal to dog, whose only route runs through mammal's superset.
  - A concept with two supersets: bird's.
- **HAS_INSTANCE:**
  - Direct (group to cat).
  - Through a set (kind to pet, through kinds of pet).
  - Stopped at a nearer concept: no kind to cat.
  - A concept as an instance of itself (kind).
- **PROVIDES_VALUES_FOR:**
  - Into a property two levels down a property tree (colour to dog).
  - Into a primary property (colour to cat).
  - Into a JSON Schema node, with no property (breed to dog, properties 0).
  - To itself with two properties (dog, two routes in key order).
  - Not to itself when the only target is its own JSON Schema node (cat).
- **What makes no line:** an orphan superset, a keyless header and an ordinary element.
- **The order:** lines, routes and the answer's keys.
- **Ignored:** the stored SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR.

## Edge cases

- [x] Empty input: a tapestry that lists no concept (CI3, HP8), a whole graph with no concept (HP8), concepts and no line (HL5b, HP8).
- [x] A tapestry whose list names a set and a uuid the graph lacks (CI3): neither becomes a card.
- [x] Loops in the class thread (SW42) and a superset above another superset of the same concept (CI2, bird).
- [x] A lattice of 30 parallel routes (CI6): 25 kept, the shortest first, 5 counted in `routesLeftOut`.
- [x] Unknown tapestry 404, a malformed key 400, cursor and limit refused (CI1). The read is not paged.
- [x] The stored one-off edges, in the hand-seeded graph (CI2) and in the owner's (CI4).
- [x] Concurrent calls: no test. The read is one GET with no state.
- [x] Concept Graph API unavailable: the read fails (HP8, X262 and "Try again"); 403 reaches the gate (HP8).
- [x] Concept handle not found: no handle is resolved; the picture reads labels and relationships. No firmware precondition.
- [ ] Contrast and colour in a browser: not in this plan. The tokens come from the Explorer's theme, and HP2 checks that the picture's rules hold tokens only. The Implementer's build-and-preview check looks at both themes.

## Test infrastructure

- Test framework: the repo's own runners (`node test/<file>.test.js`); the operation suite is found by `test/operations.test.js`. Results are read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Operation suites: `test/helpers/operationsHarness.js` with `engine: 'cypher'` (`test/helpers/cypherEngine.js`) and `firmwareList: false`. The graph-fake log records each statement's first 200 characters, which CI5 reads to check how each statement opens.
- Explorer suites: `test/helpers/jsxRender.js`.
  - The screens' suite mounts the whole `ExplorerPage`, with its graph in view, panels and preview panel, as `test/tapestry-explorer-panels.test.js` does, and copies that suite's stand-in router and window.
  - Its fetch serves:
    - `user-classification`;
    - `list-graphs` and `describe-tapestry`;
    - `picture`, for the first picture;
    - `concept-integration`, from the fixture;
    - `list-concepts`, for the concept's preview.
- Concept Graph API: not used. Firmware state: none needed.
- Fixtures: `test/fixtures/concept-headers-only/owner-2026-12-19.json` and `test/helpers/conceptHeadersFixture.js`, as above.

## How to run

**Never run the whole `npm test` on this Mac.** It writes to the live agent-memory instance. Run each suite alone through the safe wrapper (stubbed `curl` and `docker` first on `PATH`, a `BRAINSTORM_CONF_PATH` that points at a dead Neo4j, dead endpoints, `TAPESTRY_CONTAINER` unset):

```
safe-run.sh test/operations/graph/concept-integration.test.js
safe-run.sh test/tapestry-explorer-headers-picture-lib.test.js
safe-run.sh test/tapestry-explorer-headers-picture.test.js
safe-run.sh test/tapestry-explorer-wiring.test.js
safe-run.sh test/operations/graph/loops-sweep.test.js
```

The suites the Implementer's moves touch also run alone, since Decision 3 moves two helpers:

- `test/operations/graph/picture.test.js` and `test/operations/graph/describe-tapestry.test.js`;
- `test/stack-free-npm-test.test.js` and `test/gate-side-by-side.test.js`, for the registry;
- `test/operations/catalog-counts.test.js`, for the count of 107.

The UI is built with `vite build` and previewed, not served by `vite dev`.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-19 at commit `890004783`, each suite alone through the safe wrapper, with no stub refusals (`safebin:` 0 in every log):

```
operations: graph concept-integration: 0 passed, 7 failed, 0 skipped
  CI1 to CI7: src/operations/catalog/graph/concept-integration.js does not exist yet (ADR tapestry-explorer-concept-headers-only/0001 Decision 1)

tapestry-explorer-headers-picture-lib: 0 passed, 8 failed
  HL1, HL4 to HL7: src/lib/explorerHeadersPicture.js does not exist yet
  HL2: 30 of 30 new ids differ from the words file (X248: want ["Concepts with their supersets","Concept headers only"], got undefined; …)
  HL3: src/lib/explorerAddress.js does not export pictureChoiceOf() yet

tapestry-explorer-concept-headers-only #1: the picture "Concept headers only"
  0 passed, 8 failed
  HP1 to HP8: the picture "Concept headers only" needs src/lib/explorerHeadersPicture.js, ui/src/pages/explorer/HeadersPicture.jsx,
  ui/src/pages/explorer/HeadersCanvas.jsx, ui/src/pages/explorer/HeadersFitAll.jsx, which do not exist yet

tapestry-explorer-wiring: 9 passed, 2 failed
  S2: no alias '@tapestry/explorerHeadersPicture'; build.commonjsOptions.include holds no pattern that matches /repo/src/lib/explorerHeadersPicture.js
  S4: no Explorer file names /api/tapestry/graph/concept-integration

operations: the sweep of every class-thread reader over loops: 40 passed, 2 failed, 0 skipped
  SW42: sw42 must answer 200; got 404 "Cannot GET /api/tapestry/graph/concept-integration"
  SW24: listed files that don't exist: ["src/operations/catalog/graph/concept-integration.js"]

test/stack-free-npm-test.test.js and test/gate-side-by-side.test.js (registry): pass
```

Checked behind the failures, so they fail for the right reason:

- **The screens' suite** mounts and reaches its first behavioural assertion in every test, run once as a throwaway copy with its missing-file check removed. HP1 stops at the missing choice links; HP2 to HP7 at the missing host and cards; HP8 at the missing X189.
- **The hand-seeded graphs** read as the suite expects through today's operations:
  - `graph picture` sees the zoo's eleven concepts, with rumour left out from the owner's point of view (10 kept, 1 left out).
  - `graph describe-tapestry` sees nip work's three concepts, with its set left out and the uuid the graph lacks listed as missing.
  - The owner's rebuilt graph gives `graph picture` 92 concepts.
- **A plain-JS rendering of B22's rules**, written for this check and not shipped, agrees with every expected line of CI2 and CI3. Run over the rebuilt owner's graph, it gives back the saved read's 88, 101 and 55 lines exactly, routes included.
- **The design's reference layout** gives every layout figure HL4 to HL6 assert: the sizes, card heights, band places, drawn lines by kind, the physics thirds and the target rule. In those figures no line crosses a card or turns off a right angle, no two lanes run closer than 16 px, no point falls on a fractional pixel, and every target lies on its own line.

## Corrections made in Implementation

Two slips in the screens suite's own setup came to light once the screens existed. Neither changes what a test asserts, and the Tester's role made both changes, apart from the code:

- **The stand-in router had no `navs` and no `back()`.** HP1 reads both. They were lost when the router was copied from `test/tapestry-explorer-panels.test.js`, whose router has neither. The suite now records each navigation and steps back as `test/tapestry-explorer-picture.test.js`'s router does.
- **`noOpen` looked for "Close" by accessible name.** The preview panel's Close button is named AN5 ("Close the preview"), with "Close" as its visible text, and an Open link is named AN4 ("Open {name}"). HP4 now looks for both by their visible text, X194, which is the rule the ADR states ("Close" and no "Open").

## Added at review round 1

Review round 1 found the route walk's work unbounded, a preview missing "Open", and gaps in what the suites assert. The tests below were written and committed before the fixes, and each fails on the code as reviewed unless marked a gap, which only pins what the code already does.

- **CI8** (`test/operations/graph/concept-integration.test.js`; Non-blocking 2 and 3). A gap. A tapestry read from the owner's point of view keeps its trusted concept and counts the listed outsider's in `leftOut`, which no test asserted before. One holding set, reached by a clear route and by one blocked at a nearer concept's superset, gives HAS_INSTANCE to both concepts above it, each by its own clear route.
- **CI9** (the same suite; Blocking 1, ADR Amendment 1). The lattice cases call `integrationLines` in a child process with a 10-second limit, so the code as reviewed fails by timing out rather than hanging the suite:
  - 6 levels: the 25 routes and `routesLeftOut` 39 must equal a full listing's, for SUBSUMES and for HAS_INSTANCE.
  - 20 levels: an answer within 1 s, with `routesLeftOut` 1,048,551.
  - 20 levels with a loop: within 1 s, 25 valid routes in order.
- **HP4, changed** (`test/tapestry-explorer-headers-picture.test.js`; Blocking 2, ADR Amendment 2). A selected concept's preview has one "Open" link (X194), named by AN4 with the concept's name, leading to its concept page. A line, a count, X184 and X258 keep "Close" and no "Open".
- **HP7, extended** (Non-blocking 9). A gap. The DOM order of the picture's controls equals `tabOrder`, worked out from the same answer.
- **HP9** (Non-blocking 5). The previews of a line and of X258 carry no kind caption; the count's, already without one, is checked beside them.
- **HP10** (Non-blocking 7). X265's block and its rows stand in a selected concept's preview while the concept's own read is held, beside X195, and after it answers 500, beside X43. `openApp` gains the option `concept`: a response, or a `hold()`.
- **HP11** (Non-blocking 8). Grok bot's line to itself gains a route into its JSON Schema node. Its X184 preview must still list one row per property, each a link, and none for the schema node.
- **HP12** (Non-blocking 4). The foot's three samples carry `explorer-headers-legend-sample`, and explorer.css gives that class `stroke-linecap: butt` in a rule that beats the round one.
- **HP13, HP14, HP15** (Non-blocking 10). Gaps:
  - HP13: arriving counts, from two made-up answers. One gives X253 over X256's names, the other X257.
  - HP14: RT16's plural in a target's name and its preview, and X184's plural on a button.
  - HP15: the whole graph's box is 640 px high (`--picture-max-h`) and scrolls, while a tapestry's box takes no maximum; the wheel zooms only while focus is inside the box, as PP7 checks in the first picture. The suite's stand-in `contains()` now follows `__parentDom`, as that suite's does.
- **HL8 and HL9** (`test/tapestry-explorer-headers-picture-lib.test.js`; Non-blocking 8 and 6). On a concept's line to itself, `routeRows` keeps only what makes the line: the ENUMERATES into properties for PROVIDES_VALUES_FOR (HL8), the HAS_ELEMENT for HAS_INSTANCE (HL9). Between two concepts it keeps every step.

## Added at review round 2

Review round 2 found the read's work bounded for each start but not for the whole read, and the answer's size unbounded. The ADR's Amendment 1 was revised to answer both (commit `29d591949`), and its "The tests" bullet is the contract for the cases below. They were written from the amendment before the fixes. Each fails on the code as reviewed unless marked a gap, which only pins what the code already does.

The new cases in `test/operations/graph/concept-integration.test.js` call `integrationLines` directly, in a child process started with `--max-old-space-size=256` and stopped at 10 s, as CI9's lattice cases do. So a slow rule fails by timing out, and a rule that runs out of memory fails with the message "must answer within a 256 MB heap", instead of hanging the suite. Each case times the call alone, inside the child. The inputs are built in the test with made-up keys (`FX.keyOf`); no stack and no graph state are needed.

- **CI10a** (Blocking 1). 2,000 sets under the last join of a 20-level lattice, each holding bottom's header, with the back edge j15 → l3. The case must answer within 1 s. Its one line, top HAS_INSTANCE bottom, keeps the first 25 routes in the answer's order. Every route is one length here, and no simple route can use the back edge, so those 25 take the smaller key of l(i) and r(i) at every level, then the 25 holding sets with the smallest keys. A brute-force listing of 8- and 10-level lattices with 30 and 40 holding sets agreed with that construction (a scratch check, not shipped). `routesLeftOut` is a whole number above 0, and at most 2,000 × 2^20 less 25: the lower bound the amendment allows once a loop's listing runs out of steps. **Fails:** the child runs out of its 256 MB heap.
- **CI10b** (Blocking 1). The same, with a self-loop at j10 in place of the back edge. It must answer within 1 s, with the same 25 routes. The amendment drops a step whose two ends are one node, so no loop lies below, and `routesLeftOut` is exact: 2,097,151,975. The answer equals the answer with no self-loop. **Fails:** out of memory, as CI10a.
- **CI10c** (Blocking 1; the review's 14-level measure). Over 14 levels, a self-loop at j10 gives the answer as JSON with no self-loop, for SUBSUMES and for HAS_INSTANCE from three holding sets. Each answer with no loop is checked first: 25 routes, with `routesLeftOut` 16,359 and 49,127. **Fails:** SUBSUMES's `routesLeftOut` is 16,359 without the self-loop and 2,471 with it, and other routes are kept. HAS_INSTANCE, not reached, gives 49,127 and 7,463 (checked in scratch).
- **CI10d** (round 2's Non-blocking 2). 30 shuffles of `upEdges` and `arrivals`, by a fixed-seed shuffle (mulberry32, seed 20261220), each give the first answer. Two shapes: a 12-level lattice for SUBSUMES with the back edge j7 → l3, and a 16-level one for HAS_INSTANCE with five holding sets and the back edge j11 → l3. Each first answer must have the line, with 25 routes. **Fails:** 29 of the 30 shuffles of the 12-level lattice give another answer, 23 answers in all.
- **CI11** (the routes in order with a loop; round 2's Non-blocking 6, many starts in loop mode). CI9's 8 levels, with three changes. A shortcut, top-sup → j3, makes the first 25 routes hold two lengths. A loop that routes can use, l5 → r5 and r5 → l5, adds routes one step longer. CI9's back edge, j3 → l3, is one no route can use. The test lists every simple route itself, back edges allowed and no node met twice, ordered by length and then by joined keys. That gives 544 routes for SUBSUMES, and 816 for HAS_INSTANCE from one holding set under j7 and one under j6. The line's 25 routes must equal the listing's first 25, and `routesLeftOut` must equal the listing's count less 25: 519 and 791. The listing is small, so the amendment's count is exact. **A gap:** round 2's rule passes, because its listing of each start finishes within 10,000 steps here.
- **CI12** (Blocking 2). 50 concepts whose supersets are each a parent of c0, a chain c0 → … → c399, and 50 concepts whose supersets are each a child of c399: 499 IS_A_SUPERSET_OF. The checks:
  - All 2,500 SUBSUMES lines are present, and no other line.
  - The routes list at most 50,000 relationships in all.
  - On each line, its routes plus its `routesLeftOut` make 1.
  - Every route kept is the whole 401 steps, top down.
  - The lines that keep their route are the first served, by to-concept's place and then from-concept's place, and at least one line keeps its route.
  - The case answers within 2 s.

  Here the child sends each route as its nodes' names, since round 2's whole answer is 180 MB. **Fails:** the routes list 1,002,500 relationships.
- **CI13** (the amendment's case of a walk from several starts). Concept beta has supersets s1 and s2, and s1 is also alpha's. s1 → v and v → s1, with v a plain set. The answer has no line at all, so alpha does not subsume beta. In its positive twin, v → s2 is added. The answer is then exactly one line, alpha SUBSUMES beta, by the one route s1 → v → s2, with `routesLeftOut` 0. **A gap:** round 2's rule walks from each start alone, so it gets both right.
- **CI9, changed wording only.** The message of its loop case named "a budget of 10,000 steps per start". It now names the revised amendment: routes found in order, a loop's listing within 10,000 steps for each line, and one budget of 1,000,000 steps for the read. Its cases and figures are unchanged, since the revision does not contradict them.
- **HL9b** (`test/tapestry-explorer-headers-picture-lib.test.js`; round 2's Non-blocking 7). The test takes a concept's HAS_INSTANCE line to itself with three routes: one to a holding set, then two that reach another holding set through different sets. It gives two rows, each HAS_ELEMENT once, in the order of the routes, and no two rows share a link name. Between two concepts nothing changes: all eight steps of the three routes stay, route by route. **Fails:** the shared HAS_ELEMENT gets a row for each route that reaches it, three rows where two are wanted. The between-concepts half already passes.

Also fixed at this round: the coverage row for HP4 now says "Close" on every preview, and "Open" only on a selected concept's (round 2's Non-blocking 8, ADR Amendment 2).

### Verification at review round 2

Confirmed on 2026-12-20 at commit `29d591949`, with the tests added and the code as reviewed. Each suite ran alone through the safe wrapper, with `safebin:` 0 in both logs:

```
operations: graph concept-integration: 11 passed, 5 failed, 0 skipped
  PASS  CI1 to CI9, CI11, CI13
  FAIL  CI10a  2,000 holding sets under 20 levels with a back edge must answer within a 256 MB heap; the child ran
               out of memory (… Amendment 1, revised at round 2: one budget for the read, so the work cannot grow with
               the starts); FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap
               out of memory
  FAIL  CI10b  2,000 holding sets under 20 levels with a self-loop at j10 must answer within a 256 MB heap; the child
               ran out of memory (…); FATAL ERROR: … JavaScript heap out of memory
  FAIL  CI10c  SUBSUMES over 14 levels: the answer with a self-loop at j10 equals the answer without it (… "An
               IS_A_SUPERSET_OF whose two ends are one node is dropped: no simple route can use it"); without it
               routesLeftOut 16359, with it 2471, and other routes kept
  FAIL  CI10d  SUBSUMES over a lattice of 12 levels with the back edge j7 → l3: 30 shuffles of the rows must each give
               the first answer (… "Each node's steps are taken in key order, …"); 29 of 30 gave another, 23 answers
               in all
  FAIL  CI12   the answer lists at most 50,000 relationships across all its routes (… one budget of 1,000,000 steps
               for the read, 20 steps for each relationship of a route kept); it listed 1,002,500

tapestry-explorer-headers-picture-lib: 10 passed, 1 failed
  FAIL: HL9b  X258's preview lists each HAS_ELEMENT that makes the line once, in the order of the routes, though two
              routes reach some route as (…); want ["HAS_ELEMENT some route bs > route a","HAS_ELEMENT some route as >
              route a"], got ["HAS_ELEMENT some route bs > route a","HAS_ELEMENT some route as > route a","HAS_ELEMENT
              some route as > route a"]
```

The suite takes about 14 s against the code as reviewed, most of it the two cases that run out of memory, and about 4 s before this round.
