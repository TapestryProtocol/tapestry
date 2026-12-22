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
| AC-8 (loops) | SW45 (SW42 until the merge with staging at review round 4, where story tapestry-explorer-validation #1 had taken SW42 and SW43; SW44 until the merge with staging when PR 536 opened, where story concept-sets-workspace #2 had taken SW44): over the six loops it answers in time, each line once, bird SUBSUMES fish and fish SUBSUMES bird, no concept SUBSUMES itself, every route a simple path. SW24 lists the file and its two paths | `test/operations/graph/loops-sweep.test.js` | integration |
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
- [x] Loops in the class thread (SW45; SW42, then SW44, before the merges with staging) and a superset above another superset of the same concept (CI2, bird).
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

## Added at review round 3

Review round 3 found that one budget, served first come, first served, lets one line spend all of it: a few dozen relationships under concepts whose names sort first took the routes from every one of the owner's 244 lines (Blocking 1). It also found a line that could answer no route with a `routesLeftOut` of 0 (Non-blocking 3), and seven changes to the rule that failed no test (Non-blocking 2). The Architect revised Amendment 1 (commit `b121805aa`): the budget is now shared fairly, with a floor for each concept and, within it, for each line. Its bullet "The tests" is the contract for the cases below, which were written from the amendment before the fixes. Each fails on the code as reviewed (`01cc4a954`) unless marked a gap. A gap only pins what the code already does.

All of the new cases are in `test/operations/graph/concept-integration.test.js`. Like round 2's, they call `integrationLines` in a child process with a 256 MB heap, stopped at 10 s, and they time the call alone. Their inputs are built in the test with made-up keys (`FX.keyOf`). No stack and no graph state are needed.

- **CI12, changed** (the amendment: "which lines do follows the shares, and CI12 no longer pins it"). The assertion that the lines keeping their route are the first served is gone. Everything else stays: all 2,500 lines, at most 50,000 relationships listed, routes plus `routesLeftOut` making 1 on each line, whole routes of 401 steps, at least one line keeping its route, and 2 s. Its messages now quote the revised text. `chainInput` gains an option `back`, one more IS_A_SUPERSET_OF, for CI15. **A gap:** round 3's code passes. The prototype fails the dropped assertion: its 90 lines with a route are not the first 90 served.
- **CI14** (Blocking 1). The owner's saved read is rebuilt as the rule's input, the way round 3's reviewer rebuilt it (`review-r3/starve.js`). Each concept gets its own superset, and each relationship of each route becomes a row. As a check on the shape, the rule gives back the saved read's 244 lines exactly, as CI4 has them. Round 3's three structures are then added, one at a time, under concepts named "0 …", which sort before every one of the owner's:
  - **a cluster:** 0 x and 0 y with SY → P → SX, and 9 sets, each a child and a parent of P and of every other (92 relationships);
  - **a lattice:** the same two concepts with 13 levels under P, whose last join leads back only to P (55);
  - **a grid:** 10 concepts above a looped 20-level lattice and 10 under it (101).

  For each structure, the structure's own lines must be drawn (0 y SUBSUMES 0 x, or the grid's 100), so the read did take it in. Each of the owner's 244 lines must equal, as JSON, the same line in the answer without the structure, routes and `routesLeftOut` alike. Each read must answer within 1 s. The test checks all three structures before it fails, and names each one that fails. **Fails:** each of the three leaves all 244 of the owner's lines with no route.
- **CI15** (Non-blocking 3). CI12's chain, and the same chain with the back edge c300 → c100, which puts a loop below every line's far end that no simple route can use. In each, all 2,500 lines are present and every route kept is the whole 401 steps. As a check on the shape, some lines must keep no route: the 50,000-relationship bound allows at most 124 routes of 401 steps. Every line that keeps no route must have a `routesLeftOut` of at least 1. Every line's routes kept plus its `routesLeftOut` must make 1: exact with no loop below, and with a loop a lower bound that can't pass the routes not kept, yet at least 1. **Fails:** over the looped chain, 2,384 of the 2,390 lines with no route answer 0. **A gap:** the chain with no loop already passes.
- **CI16a** (Non-blocking 2). A seeded differential (mulberry32, seed 20261220) of 1,500 small random graphs against a full listing of their simple routes.
  - **The reference, `fullListing`,** is round 1's rule, which listed every route, written afresh in the test. SUBSUMES goes up from each superset of B. HAS_INSTANCE goes up from each node that holds B's header, and a stop that holds it gives its line directly. Each route is a simple path that stops at the first stop it reaches. A HAS_INSTANCE route never meets B's header above its holding set. PROVIDES_VALUES_FOR takes each ENUMERATES. The reference orders lines and routes, keeps 25 and counts the rest.
  - **Why CI11's `allSimpleRoutes` did not fit:** it lists one superset's routes to fixed ends. It has no direct routes from a holding stop and no bar on B's header, it would treat a holding stop as an end, and it has no idea of lines.
  - **The generator** draws 2 to 5 concepts with their supersets, some second or shared, and 2 to 6 sets. Sometimes concept headers sit in the class threads. In 4 cases of 10, layers of 2 or 3 sets run between two supersets, so lines have many routes. It adds back edges (loops), self-loops and repeated rows, and holding sets: some that are stops, some low in the layers, one perhaps on a loop. It also adds a set under another that holds the same header, B's header above a set that holds B, a header that holds itself, ENUMERATES, and sometimes a scope.
  - **Kept only where exact:** a graph is kept only where a plain depth-first listing from every stop, never past another stop, looks at no more than 2,000 steps, a fifth of a line's 10,000. So every loop's listing finishes, and every `routesLeftOut` must be exact. 43 drawn graphs were set aside to keep 1,500.
  - **What the 1,500 hold**, asserted as a check on the shape with floors of 300, 300, 300, 300 and 100:
    - 769 hold a loop;
    - 824 a holding set that is a stop;
    - 971 a holding set above another of the same header;
    - 796 a concept header in the class threads;
    - 296 a line of more than 25 routes, 283 of them above a loop (the most is 477 routes).

    There are 10,946 lines in all. 206 graphs have a scope, 164 a self-loop and 220 a header that holds itself.
  - **The check:** every answer must equal the reference's: the same lines in order, each with its `properties`, its first 25 routes in order (as their keys) and its `routesLeftOut`. **A gap:** round 3's code passes, as does the prototype. It fails on five of the seven changes (below).
- **CI16b** (Non-blocking 2, the cap). With no loop, a lattice of 52 levels gives `routesLeftOut` 2^52 − 25 exactly, and one of 54 levels (2^54 routes) gives 9,007,199,254,740,991, which is 2^53 − 1. **A gap:** round 3's code passes.
- **CI16c** (Non-blocking 2, the search's budget). 0 x and 0 y with SY → P → SX, and a 20-level lattice under P whose last join leads only back to P (83 relationships), alone. It must answer within 1 s under a 256 MB heap, with exactly one line: 0 y SUBSUMES 0 x by SY → P → SX, with `routesLeftOut` 0. That 0 is forced: a lower bound can't pass the true 0. **A gap:** round 3's code passes, in 13 ms here. With the search's budget ignored it takes 2,255 ms in the suite (2,265 ms in a bare run), and the round 3 reviewer measured 4,900 ms. The bound sits about 90 times above the prototype's 11 ms and about 2 times under that change's time on this Mac.
- **`test/helpers/conceptHeadersFixture.js`** exports `supersetNames()`, which `graphState` already used, so CI14 takes each concept's superset from the fixture rather than copying the rule. The other two suites that load the helper pass unchanged: headers-picture-lib 11 passed, headers-picture 15 passed.

### The seven changes round 3 named, and the test that now catches each

The round 3 reviewer's patterns (`review-r3/mutate.py`) were applied one at a time in scratch copies of the branch, never in the worktree: once to round 3's code and once to the r4 prototype. The prototype's text differs for three of them, so the same change was spelled for it there. For M14, "the search ignores the budget" means removing all four budget stops the prototype's search has. Each copy ran the whole suite once per mutant, with `safebin:` 0 in every log. Round 3's code already fails CI14 and CI15, and the prototype fails nothing.

| Change | Round 3's code fails, beyond CI14 and CI15 | The prototype fails | Why |
|---|---|---|---|
| M07: the loop listing no longer counts a start that lies on a loop | CI16a (217 of 1,500 differ) | CI16a | a looped line's `routesLeftOut` comes out low |
| M08: B's header is no longer barred from its HAS_INSTANCE walk | CI16a (388) | CI16a | an extra line, through B's own header |
| M09: a route no longer passes through one holding set to another | CI16a (642) | CI16a | the route through the first holding set is missing, and is counted as left out |
| M10: a start's sum doesn't pass on to the nodes above it | CI16a (39) | CI16a | `routesLeftOut` comes out low on lines of more than 25 routes |
| M13: no cap at 2^53 − 1 | CI16b | CI16b | 9,007,199,254,740,966 where 2^53 − 1 is held |
| M14: the search ignores the budget | CI16c | CI16c and CI14 | CI16c's lattice takes 2,255 ms on round 3's code and 2,247 ms on the prototype, past 1 s; on the prototype, CI14's cluster also runs out of its heap. *Added at round 4 (its Non-blocking 5):* round 3's version of this change, the search's loop condition alone (`!budget.spent` dropped from its `while`), now passes the whole suite, CI17 included, on the r5 prototype: three other stops back it up, the check before each far end is pushed, the check before looking back along the route, and the stop inside an expansion. M14 as written removes all four. |
| M15: the one-step routes of a holding stop are put after the search's | CI16a (254) | CI16a | the one-step route comes last, out of Decision 1's order |

### What the amendment left open, and how the tests read it

- **"Held at 2^53 − 1."** CI16b reads this as `routesLeftOut` itself being 2^53 − 1 once the routes reach 2^53, not the sum less the 25 kept. The read's description says "How many of the line's routes are not listed, held at 9007199254740991 (2^53 - 1)", and round 3's code does the same.
- **CI15's sum.** The amendment calls a looped line's count "a lower bound". A lower bound on the routes not kept can't pass the routes not kept. So on a chain where each line has one route, routes kept plus `routesLeftOut` make exactly 1 on every line, which CI15 asserts as well as "at least 1".
- **When CI16a's counts are exact.** The amendment makes a looped count exact only "if the listing finished within its steps and the line's part". The test can't see how an implementation counts its listing's steps. So it keeps only graphs where a plain listing looks at 2,000 steps or fewer. An implementation that charged a loop's listing more than five steps for each relationship it looks at could, in principle, give a lower bound where CI16a expects an exact count. Round 3's code and the prototype charge one.
- **Edge cases the amendment doesn't spell out,** settled as round 1's full listing settles them, on which round 3's code and the prototype agree in all 1,500 graphs:
  - a header that holds itself is a holding set like any other;
  - a holding set that is a stop gives only its one-step route and lies on no longer route;
  - B's header can be the holding set at the end of a HAS_INSTANCE route, but never lies above it.
- **CI12's "at least one line keeps its route".** The floors alone don't give it. Here a line's floor is 50 steps and a route costs 8,020. It holds because "a concept or line served early can take much of what is left", and the 50,000-relationship bound still lets up to 124 lines keep theirs.
- **The prototype against the amendment.** No disagreement was found in anything these tests touch: the floors and their order, direct routes first, searching only when the line can pay for its shortest route, exact sums where no loop lies below, and at least 1 when no route is kept.

### Verification at review round 3

Confirmed on 2026-12-20 at commit `b121805aa`, with the tests added and the code as reviewed (`_integration.js` as at `01cc4a954`). The suite ran alone through the safe wrapper, with `safebin:` 0 in the log:

```
operations: graph concept-integration: 19 passed, 2 failed, 0 skipped
  PASS  CI1 to CI13 (CI12 as changed), CI16a, CI16b, CI16c
  FAIL  CI14  each of the owner's 244 lines keeps the routes and the routesLeftOut it has without the structure, and
              each read answers within 1 s (… Amendment 1, revised at round 3: "On the owner's saved read, each
              structure round 3 found, under concepts whose names sort first, leaves all 244 of the owner's lines as
              they were"); the owner's saved read with the cluster (92 relationships): 244 of the owner's lines, 244
              changed, 244 with no route; first changed {"type":"HAS_INSTANCE","routes":0,"routesLeftOut":1,"was":
              {"routes":1,"routesLeftOut":0}} | … with the lattice (55 relationships): 244 of the owner's lines, 244
              changed, 244 with no route; … | … with the grid (101 relationships): 244 of the owner's lines, 244
              changed, 244 with no route; …
  FAIL  CI15  CI12's chain with the back edge c300 → c100, a loop below every line's far end: a line that keeps no
              route has a routesLeftOut of at least 1 (… "A line has at least one route, so one that keeps none has a
              routesLeftOut of at least 1"); 2384 of the 2390 lines with no route answer [0]
```

The same suite in a scratch copy with the r4 prototype (`scratchpad/r4/integration.js`) over `_integration.js`, run with the wrapper's environment: **21 passed, 0 failed**. The suite takes about 6.5 s, about 2 s more than at round 2's fixes, most of it CI16a's reference listing.

## Added at review round 4

Review round 4 found that the tests pinned little of the budget's share: seven changes to it passed all 21 tests (Blocking 1). It also found each line's direct routes gathered and sorted outside the budget, so that 3,000 concepts sharing a superset that enumerates 3,000 properties took 18 s and 1.27 GB (Blocking 3), and it asked the amendment to state how little leaves a line with no route (Blocking 2, a text change). The Architect revised Amendment 1 (commit `c8b3ccf0b`): direct routes gathered once and kept by selection, a second argument `integrationLines(input, { stepBudget })` that only tests pass, the serving order stated, and the limit stated with figures. Its bullet "The tests", in its CI17 sentences, is the contract for the cases below. They were written from the amendment and from the r5 prototype (`scratchpad/r5/integration.js`), which the Implementer will land byte for byte as `_integration.js`, before the fixes. Each fails on the code as reviewed (`76905c6f7`) unless marked a gap. A gap only pins what the code already does.

All of CI17 is in `test/operations/graph/concept-integration.test.js`. Like rounds 2 and 3, each case calls `integrationLines` in a child process with a 256 MB heap, stopped at 10 s, and times the call alone. Inputs are built in the test with made-up keys (`FX.keyOf`); no stack and no graph state are needed. Two children each gain an option that CI1 to CI16 never send: round 2's (`RULE_RUN`) can give routes as their keys (`keys`), and round 3's (`BATCH_RUN`) passes an input's `stepBudget` as the second argument.

### What CI17 covers, against round 4's findings

| Round 4's finding | The change it named | CI17 case |
|---|---|---|
| Blocking 1 | No line floors | CI17a (the reviewer's shape), CI17c |
| Blocking 1 | No charge cap | CI17d |
| Blocking 1 | No shortest-route check, or one priced at one step | CI17e |
| Blocking 1 | No "spends nothing more" gate | CI17e |
| Blocking 1 | Direct routes neither charged nor checked | CI17f, and CI17b to CI17d |
| Blocking 1 | No mid-expansion stop | CI17g |
| Blocking 1 | Serving order reversed | CI17b (the concepts), CI17c (the lines in one concept) |
| Blocking 3 | Direct routes built outside the budget | CI17h (bounded), CI17i (right) |
| Blocking 2 | The limit not stated | A text change. CI17d and CI17e show one of its residuals by hand: a line passes the check, searches, and keeps nothing. |

### The cases

- **CI17a** (Blocking 1, the line floors). The owner's saved read, rebuilt as CI14 rebuilds it, with one concept added, 0 x, which sorts before every owner concept. Its superset SX sits over a set H, H over one owner concept's superset, and a cluster of 9 sets on H leads only back: 92 IS_A_SUPERSET_OF and one concept, the shape of the round 4 reviewer's probe (`review-r4/fair.js`, `hubOne` with one concept and a cluster of 9; the review counts 95 relationships). 0 x's line is the first served into that concept, and after its one route its search walks dead ends with whatever part it gets. The case runs twice: over custom nip, whose two lines (a SUBSUMES and a HAS_INSTANCE) the reviewer saw emptied with no line floors, and over dog, which has a line of each kind. Each read must draw 0 x's one line, by SX → H → the owner's superset with `routesLeftOut` 0, and leave all 244 owner lines equal, as JSON, to the read without it, within 1 s. **A gap:** round 4's code passes. With no line floors, custom nip's two lines and dog's three keep no route.
- **CI17b to CI17e** (Blocking 1, the shares worked out by hand). Small graphs on a small budget given for the test, each with every line's routes and `routesLeftOut` stated, and each also run on the default budget as a check on the shape. The formulas, from the amendment: concept i of k (in their place) may spend `left − (k−1−i) × ⌊budget / 2k⌋`; line j of n under it may spend `mine − (n−1−j) × ⌊mine / 2n⌋`, `mine` being the concept's part at its start; a part is charged `min(lent, spent)`; each relationship of a route kept costs 20; a search spends 1 for each entry it pushes and a step for each step comparing or looking back. The comments in the test work out every figure.
  - **CI17b**, the concept floors and the concepts' order. Concepts a, b and c; a's superset ENUMERATES 25 of b's properties and 2 of c's. Budget 240, so floors of 40: a spends nothing of its 160; b's part is 200, so a PROVIDES_VALUES_FOR b keeps 10 routes, 15 left out; with the 40 left, a PROVIDES_VALUES_FOR c keeps both of its.
  - **CI17c**, the line floors and the lines' order in one concept. a2 SUBSUMES b by one step; a0 and a1 PROVIDES_VALUES_FOR b by 25 and 2. Budget 300, so b's three line floors are 50. The SUBSUMES line, served first though a2 is placed last, spends 23 on its one route; a0's line may spend 227 and keeps 11, 14 left out; a1's keeps both of its with the 57 left.
  - **CI17d**, the charge cap. a0 SUBSUMES b by 40 two-step routes, through 40 sets; a1 PROVIDES_VALUES_FOR b by 3. Budget 81: a0's line may spend 61, which pays for listing a route (40), so it searches. It pushes its far end's children one by one, 2 steps each after the first, reaches 62 at the 31st and stops with no route. It keeps none, 40 left out, and is charged its 61. With the 20 left, a1's line keeps one route, 2 left out.
  - **CI17e**, the check before a search, and the stop after it fails. a HAS_INSTANCE z by four routes over a loop (two of 3 steps and two of 4, the HAS_ELEMENT counted); c PROVIDES_VALUES_FOR z by 3. Budget 78: a's line may spend 59, short of the 60 its shortest route costs to list, so it neither searches nor counts the loop: no route, `routesLeftOut` 1, nothing spent, and c's line keeps all 3. Budget 80: a's line may spend 60, so it searches (13 steps) and counts the loop's four routes (10), but can't list one with the 47 left: no route, 4 left out, and c's line keeps 2 of its 3 with 57.

  **Fail:** all four, on the budgets worked out by hand. Round 4's rule takes no second argument, so every line keeps all its routes.
- **CI17f** (Blocking 1, the charge for direct routes). 3,000 concepts sharing a superset that ENUMERATES 30 of b's properties, once with b served first and once with b served last. Each answer must hold the 3,000 lines in order, each with properties 30, its routes the first of the 30 in key order, at most 25, and its routes kept plus `routesLeftOut` making 30; at least one line keeps 25, and at most 50,000 relationships are listed. The prototype lists 25,100 with b served first (b's part is half the budget plus one floor, 502,000 steps) and exactly 50,000 with b served last. **A gap:** round 4's code passes, with the same figures. With direct routes listed free, or charged without the check, both list 75,000.
- **CI17g** (Blocking 1, the stop inside a search's expansion). 2,000 concepts sharing a superset SA, and SA over 20,000 sets, f00000 … f19999, each over b's superset: 2,000 lines with one far end and 20,000 routes of 2 steps each. Every line's search starts by pushing SA's 20,000 children. With the stop, each stops once its part is spent, about 1,000,000 steps for the read; without it each pushes all 20,000, 40,000,000 entries in all. The case must answer within 1 s under a 256 MB heap, every line keeping the first of its routes in key order, its sum exact (routes kept plus `routesLeftOut` making 20,000), and at most 50,000 relationships listed. Measured on this Mac, the call alone in the test's child: the r5 prototype 159 to 177 ms over five runs; with the stop inside the expansion removed (S07 below), 5.6 to 7.3 s over three, and 6.0 s in the suite. So 1 s sits about 6 times above the first and about 6 times under the second, wide of the 1.9 times CI runners vary by. **A gap:** round 4's code passes, in 213 to 238 ms.
- **CI17h** (Blocking 3, direct routes bounded). 3,000 concepts sharing a superset that ENUMERATES 3,000 of b's properties must answer within 1 s under a 256 MB heap, with CI17f's checks. **Fails:** the child runs out of its heap. With no heap limit, round 4's code took 8.5 s and 1.3 GB here (the amendment measured 18 s and 1.27 GB); the r5 prototype answers in 27 to 30 ms.
- **CI17i** (Blocking 3, direct routes right). Three supersets, named by their keys' order K1 < K2 < K3, ENUMERATE b's properties: K1 10, K2 30 (5 of them K1's too) and K3 28 (none another's). Five concepts hold them as supersets: {K2}, {K1, K2} and {K1, K3} (two different sets of one size), {K2, K3}, and {K1, K2, K3}. And u has 30 supersets, each holding c's header; d1 holds the first of them too, so it HAS_INSTANCE c by one route. The rows come in a fixed-seed shuffle, each of K2's twice and 5 of the HAS_ELEMENT twice. The full listing (CI16a's `fullListing`) is checked first against figures worked out by hand: {K1, K2}, for one, has 40 routes and properties 35, and keeps K1's 10 routes then 15 of K2's, 15 left out; u keeps the 25 holders with the smallest keys, 5 left out. The answer must then equal the full listing. **A gap:** round 4's code passes.

### What the amendment left open at round 4, and how CI17 reads it

- **What a comparison costs.** The amendment counts "each step comparing or looking back along entries", and says two entries compare "in steps logarithmic in their length", with no figure. CI17d and CI17e count as the r5 prototype does: 1 step for two entries that hang from the same entry, 2 for an entry against one a level above it, and `depth + 1` to look back along a route. CI17d's 62 and CI17e's 13 rest on those counts. An implementation that priced a comparison otherwise could keep every bound and still give other figures there; the Implementer lands the prototype byte for byte, so the figures stand.
- **The search that passes the check and keeps nothing** (Amendment 1, "How little leaves a line with no route": "The check prices listing, not searching"). CI17d and CI17e (budget 80) pin it as the amendment states it: a line that passes the check, searches, and can't list a route keeps none. A later change that priced the search into the check would change those two figures, and the amendment with them.
- **CI17f's figures.** The brief gives the prototype's 25,100 relationships, which is b served first. Served last, b's part is the whole budget less nothing, and it lists exactly 50,000, the bound itself, so both are asserted against "at most 50,000" and neither is pinned as an exact figure.
- **CI17a's size.** The review counts the reviewer's structure as 95 relationships. Rebuilt from `review-r4/fair.js` (`hubOne`, one concept, a cluster of 9), it is 92 IS_A_SUPERSET_OF and one concept, and it gives the reviewer's result: with no line floors, both of custom nip's lines keep no route.
- **The prototype against the amendment.** No disagreement was found in anything CI17 touches: the floors and their order, the charge cap, direct routes charged and checked like found ones, the check before a search, nothing more spent after it fails, the serving order, and the direct routes gathered once, kept by selection, and counted over all of a line's supersets.

### The changes, and the case that catches each

The patterns (`scratchpad/tester-r4/mutants.py`) were applied one at a time to the r5 prototype in a scratch copy of the branch (`scratchpad/tester-r4/copy-proto`), never in the worktree, and the whole suite ran once for each, with `safebin:` 0 in every log. 33 changes are marked to fail, and all 33 fail at least one test; the 4 marked to report pass every test. Without CI17, 17 of the 33 fail no test: every S change but S01, S04, S10 and S19, and D04 and D05. Nine fail one test only: S03 (CI17d); S05, S06, S11 and S20 (CI17e); S07 (CI17g); S18 (CI17b); D04 and D05 (CI17i).

| Change | Fails |
|---|---|
| S01: no concept floors | CI14, CI17b |
| S02: no line floors | CI17a, CI17c, CI17d, CI17e |
| S03: no charge cap (a part charged all it spent) | CI17d |
| S04: a part charged in whole | CI12, CI17b to CI17h |
| S05: no check before a search | CI17e |
| S06: the check priced at one step | CI17e |
| S07: no stop inside a search's expansion | CI17g (6.0 s, past 1 s) |
| S10: no "at least 1" | CI15, CI17e |
| S11: a loop's routes counted after the check fails | CI17e |
| S12: a concept's lines served in reverse | CI17c, CI17d, CI17e |
| S13: concepts served in reverse | CI17b, CI17c, CI17d, CI17e |
| S14: direct routes listed free | CI17b to CI17f, CI17h (75,000 listed in CI17f) |
| S15: direct routes charged with no check | CI17b to CI17f, CI17h (75,000 listed in CI17f) |
| S16: line floors of 0 | CI17a, CI17c, CI17d, CI17e |
| S17: lines served from the concept's own part | CI17a, CI17c, CI17d, CI17e |
| S18: floors a quarter of the budget, not half | CI17b |
| S19: found routes listed free | CI12, CI17c |
| S20: the check leaves out the HAS_ELEMENT | CI17e |
| S21: `{ stepBudget }` ignored | CI17b, CI17c, CI17d, CI17e |
| D01: properties over several supersets summed | CI16a, CI17i |
| D02: properties of the largest superset only | CI16a, CI17i |
| D03: a line over several supersets takes its first routes from one | CI16a, CI17i |
| D04: a line over several supersets counts one's routes | CI17i |
| D05: unions shared by the number of supersets, not which | CI17i |
| D06: holding stops not put in key order | CI16a, CI17i |
| D07: a superset's ENUMERATES not put in key order | CI2, CI16a, CI17b, CI17c, CI17d, CI17f, CI17h, CI17i |
| D08: duplicated ENUMERATES rows kept | CI16a, CI17i |
| M07, M08, M09, M10 (round 3's) | CI16a |
| M13 (round 3's) | CI16b |
| M14 (round 3's, all four stops) | CI14, CI16c, CI17a, CI17g |

The four kept to report, each run like the others:

- **S08, no stop before a far end is pushed:** passes every test. The search pushes the line's other far ends after its part is spent, at least a step each, then stops at the check in its `while`. A part is charged no more than its steps, so the answer is the same; the work it adds is a push for each far end of the line, each a stop the walk already reached.
- **S09, no check before looking back:** passes every test. A search looks back along its route without first checking it can pay, so it can overspend by about a route's length for each child it looks back from before its next push stops it. The charge cap keeps that from later lines, and no route is listed unpaid. Over CI17e's graph and three looped cliques, at every budget from 1 to 3,000, its answers were the prototype's (`scratchpad/tester-r4/explore/s0809.js`, S08 too). By reading the code, the one thing it could move is a looped line's `routesLeftOut`, a lower bound: where the prototype stops before a look back it can't pay for, with steps left for its loop listing to count, S09 spends them first.
- **D09 and D10, direct routes gathered past 25:** pass every test, the same answer by construction, since a line stops taking routes at 25.

### Verification at review round 4

Confirmed on 2026-12-20 at commit `c8b3ccf0b`, with the tests added and the code as reviewed (`_integration.js` as at `76905c6f7`). The suite ran alone through the safe wrapper, with `safebin:` 0 in the log:

```
operations: graph concept-integration: 25 passed, 5 failed, 0 skipped
  PASS  CI1 to CI16c, CI17a, CI17f, CI17g, CI17i
  FAIL  CI17b  each line keeps the routes its share pays for, worked out by hand (… Amendment 1, revised at round 4, "One
               budget for the read, shared fairly": …); a budget of 240: want ["a PROVIDES_VALUES_FOR b: 10 routes, 15
               left out, properties 25","a PROVIDES_VALUES_FOR c: 2 routes, 0 left out, properties 2"], got ["a
               PROVIDES_VALUES_FOR b: 25 routes, 0 left out, properties 25", …]
  FAIL  CI17c  …; a budget of 300: want ["a0 PROVIDES_VALUES_FOR b: 11 routes, 14 left out, properties 25", …], got ["a0
               PROVIDES_VALUES_FOR b: 25 routes, 0 left out, properties 25", …]
  FAIL  CI17d  …; a budget of 81: want ["a0 SUBSUMES b: 0 routes, 40 left out, properties 0","a1 PROVIDES_VALUES_FOR b: 1
               route, 2 left out, properties 3"], got ["a0 SUBSUMES b: 25 routes, 15 left out, properties 0","a1
               PROVIDES_VALUES_FOR b: 3 routes, 0 left out, properties 3"]
  FAIL  CI17e  …; a budget of 78 (a's line may spend 59): want ["a HAS_INSTANCE z: 0 routes, 1 left out, properties 0", …],
               got ["a HAS_INSTANCE z: 4 routes, 0 left out, properties 0", …] | a budget of 80 (a's line may spend 60):
               want ["a HAS_INSTANCE z: 0 routes, 4 left out, properties 0","c PROVIDES_VALUES_FOR z: 2 routes, 1 left
               out, properties 3"], got ["a HAS_INSTANCE z: 4 routes, 0 left out, properties 0","c PROVIDES_VALUES_FOR
               z: 3 routes, 0 left out, properties 3"]
  FAIL  CI17h  3,000 concepts sharing a superset that enumerates 3,000 of b's properties must answer within a 256 MB heap;
               the child ran out of memory (… Amendment 1, revised at round 4, Direct routes: "each superset's ENUMERATES
               into B" are put in order once, "however many concepts share that superset", …); FATAL ERROR: Ineffective
               mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
```

CI17b to CI17e fail because round 4's rule takes no second argument, so on each small budget every line keeps all its routes; CI17h because each of the 3,000 lines builds all 3,000 of its direct routes. Neither is a typo or an import error: the same file passes in full on the prototype.

The same suite in a scratch copy with the r5 prototype (`scratchpad/r5/integration.js`) over `_integration.js`, run with the wrapper's environment: **30 passed, 0 failed**. The suite takes about 8.5 s, about 2 s more than at round 3's fixes, most of it CI17g's fan-out and CI17a's two reads of the owner's graph.

## Added at review round 5

Review round 5 (PASS) found one gap in the direct routes' tests (Non-blocking 2). `_integration.js` puts a line's routes and its properties in order once for each set of supersets that give it values, keyed by those supersets alone. If that cache were kept across value targets rather than for one, all 30 tests still passed, but a concept whose two supersets give values to two concepts got, on its second line, the first line's routes and property count. The shipped code keeps the cache for one value target, and is correct.

| Case | What it pins | Catches |
|---|---|---|
| CI17j | Concept a holds supersets K1 and K2, which both ENUMERATE properties of b1 (7 routes, 6 properties) and of b2 (3 routes, 2 properties). Each of a's two PROVIDES_VALUES_FOR lines keeps its own routes and properties, as a full listing gives them; the figures are worked out by hand in the test's comment and checked on the full listing first. | The cache for a set of supersets made once for the read instead of once for each value target (`const unions = new Map()` moved out of the loop over concepts) |

### Verification at review round 5

On 2026-12-20, at the round 5 head with CI17j added, the suite ran alone through the safe wrapper, with `safebin:` 0 in each log:

- On the shipped code: **31 passed, 0 failed**. CI17j passes, as a gap that pins what the rule does.
- In a scratch copy with the cache moved out of the loop over concepts: **30 passed, 1 failed**, CI17j alone.
