# Test Plan: Story 3 of tapestry-explorer-read: One concept: its overview, its elements and its sets

**Story:** `engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md`
**Date:** 2026-12-10

Every suite here is stack-free. The operations run through `test/helpers/operationsHarness.js` over hand-built graphs. The pure modules run under node. The page renders through `test/helpers/jsxRender.js` with a stand-in router and every request answered by a fake. No test reads a live graph, sends a request off the machine, or writes into the repository.

## Names this plan fixes

The ADR names the modules and sketches their functions. A test needs exact names and shapes, so this plan fixes the ones below. The Implementer builds to them.

**`graph list-concepts`** (Decision 1).

- Its inputs are `concept`, `counts`, `cursor`, `limit`, `placement` and `pov`. `concept` takes `list-elements`' concept schema, a tapestryKey, and is optional. `/docs` lists six parameters.
- With `concept`, a key no node has answers `unknown-node` (404), a change entry's key included. A node that is no concept header answers `not-a-concept` (409). Each refusal takes `list-elements`' exact `error` words for the same code and carries `input: 'concept'`. A malformed key, `{}` among them, answers `invalid-input`.
- Every row carries `names: { singular, plural }` and `hasSuperset`. Each form is a string or null, never `''`. `hasSuperset` equals `placement.reading !== 'no-superset'`.
- With `placement`, each row's placement is `{ reading, chain, steps }`. `steps` has `chain`'s length, and each step is `{ superset: { tapestryKey, name }, set: { tapestryKey, name } }`, either value null where the read cannot give it. The answer carries `word` with `placement` alone: the concept word's tapestryKey, or null.
- The full list's cursor is refused (`invalid-cursor`) with `concept`. A concept's answer has a null cursor.
- The command takes `--concept`, `--counts` and `--placement`.

**`graph list-elements`** (Decision 2). Its seventh input is `sets`, a boolean, false by default. With it, each element carries `sets`, a list of `{ tapestryKey, name }`. The read sends exactly one more read statement a page, for everyone and for the owner. The command takes `--sets`.

**`graph list-sets`** (Decision 3).

- Inputs `concept` (required), `cursor`, `limit` and `pov`, the last three with `reads.js`'s schemas. Refusals: `missing-input` (400) naming `concept`, `unknown-node`, `not-a-concept`, `unknown-pov`, `invalid-cursor`, `unknown-input`, `invalid-input`, and 401 and 403 from the route.
- A row is `R.NODE` with `superset`, `inside` and `elements`, in that key set and no other. The answer is `{ concept, pov, total, sets, cursor }`, with `concept` the key asked.
- `list-sets.js` takes `setsWalk` from `./_conceptParts`.

**`graph list-tapestries`** (Decision 4).

- Inputs `cursor`, `limit`, `lists` and `pov`. A row is `R.NODE`. The answer is `{ lists, pov, kept, leftOut, unread, tapestries, cursor }`, `lists` null without the input.
- `src/operations/catalog/export/_scope.js` exports `jsonOf` and `listed` unchanged. `listed([{ uuid: 'a' }, 'b', { uuid: '' }, { slug: 'c' }, null])` is `['a']`.
- `list-tapestries.js` requires `../export/_scope` and takes `firmwareUuid` from `./_concepts`, and holds no 64-character hex.
- Three choices the ADR leaves open, fixed here:
  - `unread` is 0 without `lists`, since the read then reads no JSON;
  - `unread` counts a tapestry with no json tag and one whose JSON does not parse alike;
  - with `lists`, `kept` and `leftOut` count the whole walk, as without it.

**The catalog.** Each operation's row in §1 names its inputs and its answer's new keys and cites `tapestry-explorer-read/0003`. `list-concepts` names `concept?`, `names`, `hasSuperset`, `steps` and `word`. `list-elements` names `sets?`. `list-sets` names `concept`. `list-tapestries` names `lists?`, `unread` and `graph.nodes`. `OC.countedProblems` finds no fault in "At a glance" with both new reads among the graph reads.

**`src/lib/explorerAddress.js`** exports `{ CONCEPTS_PATH, TABS, conceptPath, tabOf }`.

- `CONCEPTS_PATH` is `/explorer/concepts`. `TABS` is `['overview', 'elements', 'sets']`.
- `conceptPath(key)` and `conceptPath(key, 'overview')` give `/explorer/concept/{key}`. `'elements'` and `'sets'` add `/elements` and `/sets`.
- `tabOf(segment)` gives `'overview'` for undefined, `''` or null, the tab for `'elements'` or `'sets'`, and null for anything else, `'Elements'` and `'properties'` among them.

**`src/lib/explorerConcept.js`** exports six functions. Each that shows words takes `WORDS` as its last argument, since the module requires nothing.

- `countWords(which, n, WORDS)`: `which` is `sets`, `properties` or `elements`. X94 with `n` in en-US form, or W6 for one.
- `namesLine(names, WORDS)`: X93's second string with both forms; its half before or after ` · ` with one; null with none or no names.
- `underLines(placement, name, WORDS)`: a list of lines, each a list of parts `{ text, bold }`. One X96 line a step, then X97 for `outside` and `under-none`; X88 alone for `is-word`; none for `no-superset`. A name the read could not give reads X84. *Corrected in review round 1:* it takes a fourth argument, the placement answer's `word`, and each bold part that names another concept carries `key` (Review round 1 additions).
- `moreWords(names, WORDS)`: `names` is a list of strings or null. `''` for none, the names joined by `, ` for one or two, else the first two and X82 with the rest's number. A null reads X84.
- `pageOutcome(status, body)`: `concept`, `no-superset`, `not-found`, `other-kind`, `refused` or `failed`. A 200 with no row, a 404 without `unknown-node`, a 400, a 500 and status 0 are `failed`. *Corrected in review round 1:* a 400 with `invalid-input` on `concept` is `not-found` (Review round 1 additions).
- `byName(rows)`: a new list, by name A to Z without case, then as written, then by tapestryKey, a row with no name last. Its input stays as it was.

**`src/lib/explorerWords.js`.**

- `WORDS.X85` holds X85's four strings and `WORDS.X79` its six. The Concepts table takes the first of each.
- New ids, each verbatim: `K3` as `{ kind, sentence }`, `L4`, `W6`, `X49`, `X50`, `X51`, `X82`, `X93`, `X94`, `X95`, `X96`, `X97`, `X98`, `X100`, `X102`, `X107`, `X108`, `X121`, `X148`, `X177`, `X183` and `CP4`. A row with several strings is a list.
- `FILLS` gains `thisConcept`, `under`, `tapestries`, `elementsOf`, `setsOf`, and the nouns `elementThing`, `elementThings`, `setThing` and `setThings`. Story 1's and story 2's keep their values.
- `within(template, slot, inner)` puts `inner` in the slot as written, by split and join, so `$&` stays as typed.

**`src/lib/explorerConcepts.js`.** `sitsUnderParts(placement, WORDS, wordKey)` puts `key` on each bold part: a step's tapestryKey, or `wordKey` on the bold "word". A plain part carries none. With `wordKey` null, the bold "word" carries none. Its text stays `sitsUnderText`'s.

**How the page suites read the page.**

- The page's title is its one `h1`. On a concept, the kind line reads K3's kind line as one element's text.
- The tabs are links in a `nav` (or `role="navigation"`) whose `aria-label` is L4 filled with the title. The tab in view carries `aria-current="page"`, and no other does.
- A bold part is a `strong` or `b` element.
- Each failure stands in a `role="alert"` element that holds its sentence and the button "Try again".
- A skeleton bar is an empty element hidden from assistive technology, or under one that is.
- A card is the nearest ancestor of its title that holds more than the title's own words.
- In the Sets table, the caption "superset" stands in the name cell after the name, as a second string.
- "and {n} more" is a button in its cell. After a press the cell holds every name and a button that reads X70's "Show less".
- The tables follow story 2's rules for headings, the filter box, the total line, "Go to page" and the address (story 2's plan, "How the page suite reads the table"). An element's total on one page reads X94's or W6's form.
- The description clamps at six lines and shows X70's "Show all" when its measure overflows, as ADR 0002 Amendment 2 measures.

**The route table.** `ui/src/pages/explorer/explorerRoutes.jsx` exports the Explorer's child routes, a list of route objects, as its default export or as `explorerRoutes`. A route gives `element` (or `Component`), and `index`, `path` and `children` as React Router reads them. A `Navigate` or `Link` inside a splat route (`*`) gives an absolute address.

## The seeds

**`test/helpers/conceptPageGraph.js`** (new). `seedPage({ owner, ta })` builds the graph the four operation suites read, by hand, with ASCII names. Its header lists every node. In short:

- custom nip, whose superset sits inside written content's, with draft nip's and nostrhub nip's supersets, a loose set reached twice, a set keyed `{}` with a set under it, a keyless set, and a foreign set of another concept;
- eleven elements of custom nip: in one set or in two, one held by its superset directly, one by the low peer, one in the brace set and one under it, one also in the foreign set, and one in the keyless set. An element with no key is none;
- dog, image, a header whose names live in its JSON, a nameless header, a header with no superset, and one by the low peer;
- the firmware concept tapestry at `39998:<TA>:tapestry`, with eight tapestries: three that list, one by the low peer, one with broken JSON, one with no JSON, one with empty JSON, one that lists a bare string and one with imports alone; another author's concept named tapestry;
- a node with no address, a change entry, and seven tie cases for Decision 1's step order, all under one parent.

`seed.expected` holds the hand answers. `TIE_KEYS` fixes two keys so the lower is made second.

**`test/helpers/conceptPlacementGraph.js`** (story 2's) feeds LO8: each of its hand placements gains its steps.

## Story 1's and story 2's suites

Story 3 changes what the earlier suites expect in these places only:

- `test/operations/graph/list-concepts.test.js`: `ROW_KEYS` adds `hasSuperset` and `names`; `INPUTS` adds `concept`; `/docs` lists six parameters. The unknown-input request sends `set` and the refusal names it, since `concept` is now an input. LC1, LC4 and LC13 fail until the read changes.
- `test/operations/graph/list-concepts-placement.test.js`: `ROW_KEYS` adds `hasSuperset` and `names`. LP4 and LP12 compare `reading` and `chain` alone, through `readChain`. LP7 asks for `steps` in each placement and `word` on the answer with placement. LP7 fails until the read changes.
- `test/operations/graph/list-elements.test.js`: LE26's inputs and `/docs` add `sets`. LE26 fails until the read changes.
- `test/tapestry-explorer-lib.test.js`: W1 expects X85's four strings.
- `test/tapestry-explorer-table-lib.test.js`: TW1 expects X79's six strings.
- `test/tapestry-explorer-table.test.js`:
  - every row carries `names` and `hasSuperset`, and the placement answer carries `word`;
  - CT1 asks that each bold concept name in a "Sits under" cell be a link to its Overview, and the bold "word" a link to the word's (Decision 9);
  - CT20, new: a Name cell is a link when its row has a superset, plain text when not.
- `test/tapestry-explorer-page.test.js`: the react-router-dom stand-in's `Outlet` renders `ConceptsPage.jsx` with the outlet's context, and `useOutletContext` answers it. Every test reads the same page as before. It passes now and keeps passing once `ExplorerPage` renders `<Outlet>`.
- `test/tapestry-explorer-wiring.test.js`:
  - S1 asks for one top-level route `/explorer` rendering `<ExplorerPage />` with the imported `explorerRoutes` as its children, and no other route naming an explorer path;
  - S2 adds the aliases `@tapestry/explorerAddress` and `@tapestry/explorerConcept`;
  - S4's addresses add `list-elements`, `list-sets`, `list-tapestries` and `resolve`.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| Opening a concept: a Name link and a "Sits under" link open Overview; a press on the rest of the row does nothing; K3's kind line, the name and K3's sentence; the tabs X177 as links, the current one marked; X92's rows plain; X84 as a title | CG1, CG6; CT1, CT20, CT16; CA1; CS1 | `test/tapestry-explorer-concept.test.js`; `test/tapestry-explorer-table.test.js`; `test/tapestry-explorer-concept-lib.test.js` | page; unit |
| Addresses: each tab's own address, opened again; a tab press adds history; Back to the Concepts table with its view; each table's view in the address; X49, X50 and "Go to Concepts" | CG2, CG3, CG14; CA1; S1 | as named; `test/tapestry-explorer-wiring.test.js` | page; unit; source |
| Overview: Names and Description (X93), six lines and X70, no row without one; the counts (X94, W6, a comma); sets and elements link to their tabs, properties plain; a count equals its table's total; "Searching as" changes no count | CG6, CG7, CG11; CC1, CC2; LO2, LO3, LO7; story 1's S4 | as named; `test/operations/graph/list-concepts-one.test.js` | page; unit; operation |
| Under which concepts: X95; X96 a step, bold concept names, plain set names; X97; X88 | CG8; CC3; LO8, LO9 | as named | page; unit; operation |
| Tapestries that list this concept: by name A to Z, whoever wrote them, plain text; X98's empty line | CG9; CC6; LT2 to LT8 | as named; `test/operations/graph/list-tapestries.test.js` | page; unit; operation |
| Elements: every element reached, once, whoever wrote it; X102's headings; "Directly in these sets", the superset first, X82 and "Show less"; plain names; story 2's sort, filter and paging; X79; the total; 1,408 rows over 57 pages with "Go to page" | CG12, CG14; CC4; ES2 to ES9 | as named; `test/operations/graph/list-elements-sets.test.js` | page; unit; operation |
| Sets: CP4 and X121; every set the thread reaches, once; the caption "superset" on this concept's superset alone; "Sits inside" by name with X82, X148; "Elements directly in it"; the sorts; X79; the total; paging | CG13, CG14; LS2 to LS8 | as named; `test/operations/graph/list-sets.test.js` | page; operation |
| Designed states: X85 for the page read and its X43; each card's skeleton and X43; a count's bar and X40 under the strip; a table's caption over skeleton rows and its X43; each Try again alone; X107 and X108; X80 | CG7 to CG10, CG12, CG13; story 2's CT15 for X80 | as named | page |
| Designed states in Light and in Dark | the browser run | Manual checks | by hand |

### The ADR's seams with no criterion of their own

| Seam | Tests |
|---|---|
| Decision 1: `concept`, its two refusals and its place in the cursor's scope | LO1, LO4, LO5, LO6, LO11 |
| Decision 1: `word` with placement | LO10 |
| Decision 1: shapes, the command, read only | LO12, LO13, LO14, LO15 |
| Decision 2: `sets`, its order, a null key, one more statement a page, the cursor | ES1, ES2, ES4, ES5, ES9, ES10 |
| Decisions 3 and 4: listing, refusals, shapes, the command, read only, one source, the catalog | LS1, LS9 to LS14; LT1, LT9 to LT14 |
| Decision 5: the route table, the redirects with replace, the page read once across tabs, `<Outlet>` keyed with its context | CG1, CG2, CG15; S1 |
| Decision 6: every query with `pov=everyone`, by GET; every page of each read; a 401 or 403 to the gate | CG9, CG11, CG12, CG13; S4 |
| Decision 7: the four outcomes, the resolve read | CG3, CG4, CG5; CC5 |
| Decision 8: no choice row, no triangle, which cells are open stays out of the address | CG12 |
| Decision 9: the Concepts table's links | CT1, CT20, CG1; CS1 |
| Decision 10: the words, `within`, `FILLS` | CW1 to CW4; W1, TW1 |
| Implementation notes: the two modules as plain CommonJS with their aliases; the files the page holds | CL1, S2, CG15 |

## The tests by file

### `test/operations/graph/list-concepts-one.test.js` (LO), with `conceptPageGraph.js` and `conceptPlacementGraph.js`

Fifteen tests, LO1 to LO15, listed in the suite's header. LO3 compares each of eleven concepts' row alone with the full list's row, with and without counts and placement, from everyone and from the owner. LO8 checks hand steps over the placement seed: a set between, a passed superset, twins, three links and a parent left out. LO9 checks the seven tie cases over the page seed.

### `test/operations/graph/list-elements-sets.test.js` (ES)

Thirteen tests, ES1 to ES13. ES7 asserts that `sets` changes no row, order, count or page. ES10 counts the read statements with and without `sets`, for everyone and for the owner.

### `test/operations/graph/list-sets.test.js` (LS) and `list-tapestries.test.js` (LT)

Fourteen tests each, listed in each suite's header. LS2 checks that the total equals `list-concepts`' `counts.sets` for the same concept (D7). LT5 checks each odd tapestry against export's reading of a list.

### `test/tapestry-explorer-concept-lib.test.js` (CL, CA, CW, CC, CS)

Thirteen tests over the two new modules, the words and `sitsUnderParts`. Every expected string comes from the words file.

### `test/tapestry-explorer-concept.test.js` (CG)

Fifteen tests, CG1 to CG15, listed in the suite's header.

**The stand-in router.** The suite loads `explorerRoutes.jsx` and mounts it under one route `/explorer`, as App.jsx does. A stand-in for `ExplorerPage` renders `<Outlet context={{ onReadStatus }} />` and records each status. The stand-in follows React Router where the page can tell:

- routes match by React Router's ranking: a static segment over a `:param` over a splat, an index route over its parent;
- `Outlet` renders the next match with its `context`, and `useOutletContext` answers the nearest outlet's context, undefined when that outlet gave none;
- `useParams`, `useLocation` with a key for each navigation, `useNavigate`, and `useSearchParams`, whose setter records each write with its options;
- `Navigate` navigates in an effect, with `replace`;
- `Link` and `NavLink` draw an `a` whose press navigates: a push, or a replace for the address already shown. `NavLink` sets `aria-current="page"` when active and honors `end`.

A relative address resolves against its route's path. Inside a splat route a relative address fails the test.

**The fake.** It answers the five reads by path and query from `makeGraph()`, pages by `limit` and an index cursor, and lets a test hold, fail or refuse any read by its kind. A test may cap a read's page below its limit to prove the page follows every cursor. After each render, each element that takes a ref gets a stand-in node 20 px a line of 60 characters of its text, whose `clientHeight` stops at six lines.

At Test Design a throwaway route table, kept in the worktree's ignored `tmp/` and deleted after, proved the stand-in: the index redirect with replace, a link's push, `NavLink` with `end`, the params, the outlet's context, Back, a search write with its options, both splat redirects, a 404 and a 409 answered, and eight pages of 200 elements. Hand-built trees proved the card, bar and failure readers.

## Edge cases

- [x] Empty input: a concept with no elements (CG12); no tapestry lists it (CG9); a header with no superset (CG4, LO5, LS5); no firmware concept tapestry (LT8).
- [x] Concurrent reads: the page read before the rest (CG10); the three Overview reads side by side, each held alone (CG7, CG8, CG9); a tab's read held (CG12, CG13).
- [x] The graph read unavailable: each read fails and its Try again repeats it alone (CG5, CG7 to CG10, CG12, CG13).
- [x] Concept handle not found: a key with no node, a change entry's key, a node of another kind (CG3, CG5, LO6, LS9, LT9).
- [x] Names: case ties, the same name twice, as written, no name (CC6, LO9, CG6, CG9); a set keyed `{}` or with no key (ES5, LO9, LS3).
- [x] Paging: every page of each read (CG9, CG12, CG13, ES8, LS7, LT7); a cursor read with other inputs (LO11, ES9, LS8, LT9).
- [x] Odd JSON: broken, missing, empty, a bare string, imports alone (LT5).
- [ ] For a contrast or colour check in the browser: exempt elements, not containers (never an `a` or a `button`), and after a hover or click wait for transitions to finish before measuring. *(Ratified 2026-11-01, appearance-setting book close, reviews 4-R1/R2.)* Applies to the browser run below.

## Left to review

- Whether the bold concept names in "Under which concepts" are links. Decision 9 links them in the Concepts table. Neither the ADR nor B6 says so for this card, and the story's Q3 reads "Concept names ... are links now". No test asks for a link there or forbids one. The suites test that the set names stand as plain text. *Settled in review round 1:* they are links, by Q3 (Blocking 1). CC7 and CG8 test them.
- The top bar during the page read. `ExplorerFrame` holds it for every child route, and story 1's page suite tests the frame.

## Manual checks

The ADR leaves these out of the gate on purpose.

- **Decision 11's measure**, before Review, on the owner's yes before any setup: the word concept's Elements read with `sets`, every page; its `list-sets`, every page; and `list-tapestries` with `lists`. Over 2 seconds in all for 1,408 elements stops Implementation.
- **Browser run, every `/api` route answered by a fake, in Light and in Dark, at full width and at 760 px.** R3-Dog, R3-DogElements, R3-DogSets, R3-CustomNip, R3-CustomNipElements, R3-JsonSchemaConcept, R3-EmptyConcept, R3-LongDescription and R3-DarkDog, with R3-DarkEmptyConcept, R3-FailurePart and R3-DarkFailurePart for the states. The tabs' looks, the cards, the bars and the clamp of six lines with "…".
- **The check figures**, confirmed on the owner's instance at review, read only:
  - dog: "dog (singular) · dogs (plural)", "1 set", "1 property", "1 element", X97 alone, X98's empty line, Rover in "superset for the concept of dogs", one Sets row;
  - custom nip: its line and X97, X98's empty line, 11 elements with the filter box, three Sets rows as the story gives them;
  - json schema: its two lines and no X97, firmware and validation;
  - physics glossary entry: 32 sets, 16 properties and 55 elements, physics, 32 Sets rows over two pages;
  - word: 49 sets, 1 property, 1,408 elements over 57 pages with "Go to page", X88;
  - image: X107 and X108.

## Test infrastructure

- Test framework: Node's built-in runner through the gate engine. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
- Firmware state: none. No concept definition changes.
- Fixtures: `test/helpers/conceptPageGraph.js` (new); `conceptPlacementGraph.js`, `elementsGraph.js`, `graphFake.js`, `graphOpsSuite.js` and `operationsCatalog.js` as before; `test/helpers/jsxRender.js` unchanged.
- Registry: one line each in `test/registry.js` for `tapestry-explorer-concept-lib.test.js` and `tapestry-explorer-concept.test.js`. `operations.test.js` finds the four new operation suites.

## How to run

On CI, the gate runs every suite:

```
npm test
```

On a machine whose local instance holds data, run the suites alone, with `curl` and `docker` stubbed first on `PATH` and every endpoint pointed at a dead port:

```
node -e "require('./test/helpers/gateRunner').runGate({ label: 'explorer-3', suites: ['operations/graph/list-concepts-one.test.js','operations/graph/list-elements-sets.test.js','operations/graph/list-sets.test.js','operations/graph/list-tapestries.test.js','operations/graph/list-concepts.test.js','operations/graph/list-concepts-placement.test.js','operations/graph/list-elements.test.js','operations/catalog-counts.test.js','tapestry-explorer-concept-lib.test.js','tapestry-explorer-concept.test.js','tapestry-explorer-lib.test.js','tapestry-explorer-table-lib.test.js','tapestry-explorer-table.test.js','tapestry-explorer-page.test.js','tapestry-explorer-wiring.test.js','stack-free-npm-test.test.js','suite-env-changes.test.js'].map((file) => ({ file })) })"
npm run gate:status -- --label explorer-3
```

## Verification

The new tests fail with the current code, each for the reason the story names. Confirmed on 2026-12-10, on branch `feat/tapestry-explorer-read-3` at `25ccf1205` with this plan's changes on top, through the gate engine with `curl` and `docker` stubbed and every endpoint pointed at a dead port.

```
list-concepts-one          0 passed, 15 failed   LO1: no concept input; LO2 to LO12 and LO14: concept refused
                                                 as unknown-input, or no names, hasSuperset, steps or word;
                                                 LO13: the declared result names no word; LO15: the catalog
                                                 row names none of them
list-elements-sets         0 passed, 13 failed   ES1: no sets input; ES2 to ES12: sets refused as unknown-input;
                                                 ES13: the catalog row names no sets
list-sets                  0 passed, 14 failed   LS1 to LS12: list-sets.js does not exist; LS13: no setsWalk
                                                 source; LS14: no catalog row
list-tapestries            0 passed, 14 failed   LT1 to LT12: list-tapestries.js does not exist; LT13: _scope.js
                                                 exports neither jsonOf nor listed; LT14: no catalog row
list-concepts              17 passed, 3 failed   LC1: five inputs where six are wanted; LC4, LC13: no names and
                                                 no hasSuperset on a row
list-concepts-placement    13 passed, 1 failed   LP7: no steps beside chain, no word on the answer
list-elements              29 passed, 1 failed   LE26: six inputs where seven are wanted
tapestry-explorer-concept-lib 0 passed, 13 failed CL1, CA1, CC1 to CC6: explorerAddress.js and explorerConcept.js
                                                 do not exist; CW1 to CW4: X85 and X79 hold one string, 24 ids
                                                 missing, no new FILLS, no within; CS1: no key on a bold part
tapestry-explorer-concept  0 passed, 15 failed   CG1 to CG14: explorerRoutes.jsx does not exist; CG15: the ten
                                                 page files do not exist
tapestry-explorer-lib      7 passed, 1 failed    W1: X85 holds one string where four are wanted
tapestry-explorer-table-lib 17 passed, 1 failed  TW1: X79 holds one string where six are wanted
tapestry-explorer-table    18 passed, 2 failed   CT1: no link in a "Sits under" cell; CT20: no link in a Name cell
tapestry-explorer-wiring   9 passed, 2 failed    S1: two Explorer routes where one with explorerRoutes is
                                                 wanted; S2: no @tapestry/explorerAddress or explorerConcept

Guards, unchanged:
catalog-counts 15/0, tapestry-explorer-page 37/0, stack-free-npm-test 6/0 (1 skipped), suite-env-changes 18/0

Overall: 186 passed, 95 failed, 1 skipped across 17 suites
```

Every failing test names the missing part in its message. No output line came from a stub.

*Recorded in review round 4:* the log of this run is the main checkout's `tmp/explorer-3/red-final.log`, gate run `20261210T225018Z-308-1dc9`.

## Review round 1 additions

Review round 1 found two places where the build contradicts the story's own words, and seven smaller ones. The owner ruled at the round 1 gate (2026-12-10): fix every finding. For Blocking 2 that ruling settles the conflict between this plan and the criterion "Addresses" in the criterion's favor, so CC5's 400 case changes side.

**Names this round fixes.**

- `underLines(placement, name, WORDS, wordKey)` gains a fourth argument, the placement answer's `word`. Each bold part that names another concept carries `key`: a chain step's tapestryKey, or `wordKey` for each bold "word" of X97. This concept's own name carries none, nor does X88's "word" (the word's own page), nor a name or a key the read could not give. A plain part carries none, as in `sitsUnderParts`.
- `pageOutcome(400, body)` is `not-found` when `body.code` is `invalid-input` and `body.input` is `concept`. Every other 400 stays `failed`.
- An Overview card's title is an `h2` in the class `h4`. While its read runs, the card holds its title, then a status region holding X85's fourth form for its fill (`under`, `tapestries`), then three bars hidden from assistive technology.
- While the page read runs, the main area holds the status region with X85 "Reading this concept…", one bar for the title outside any card, and a mounted card (the design system's Card) with three bars.
- Each caption above arrives in its status region one render after the region, as the tables' captions do.
- A table cell that holds a button carries the class `explorer-cell-control`. A cell with no button carries none.
- The page suite's `open()` records, for each render, the words of every status region (`p.statuses`). `heldBack(p, caption)` reads that record. *Corrected in the fix round:* the record first held the regions' words alone, and `heldBack` compared two renders by their count of regions. When a card's caption arrives, the other card's read can finish and its region leave in the same render, so the count differs. The record now names each region by the title of the card that holds it, or "page", and `heldBack` asks that the same region stood empty a render before. On round 1's source files the suite still fails CG3, CG8, CG9, CG10 and CG16.

| Finding | Tests | File | Level |
|---|---|---|---|
| Blocking 1: the names in "Under which concepts" are text | CC7; CG8, its links and a press on "word" | `test/tapestry-explorer-concept-lib.test.js`; `test/tapestry-explorer-concept.test.js` | unit; page |
| Blocking 2: a malformed key reads as a failed read | CC5, corrected; CG3, with the keys `dog` and `12345` | as above | unit; page |
| Non-blocking 1: the Overview cards against the Mounted card | CG8 and CG9: the title's class, the caption over three bars, the caption a render later | `test/tapestry-explorer-concept.test.js` | page |
| Non-blocking 2: the page's reading state | CG10: the caption a render later, the title bar, the card of three bars | as above | page |
| Non-blocking 3: a row with the more button stands 69 px high | CG16 | as above | page |
| Non-blocking 7: the chunk loop past one chunk | LT15 | `test/operations/graph/list-tapestries.test.js` | operation |

The page suite's fake answers a key outside its own form (`tk-…`) with 400 `invalid-input` on `concept`, as the server's key pattern does.

Non-blocking 4 (the K3 sentence's width), 5 (a stale description) and 6 (an `OPEN.md` row) change CSS, words or the ledger, and need no test of their own. The node suites render no CSS, so the measures behind Non-blocking 1 to 4 go to the browser run: the cards' `--space-6` padding, the bars of 320, 240 and 96 px, 12 px apart, the title bar of 320 by 16 px, a row with the more button at 49 px, and the sentence no wider than `--container-prose`.

LT15 passes before the fix round: the loop reads correctly, and the test closes a gap in coverage.

**Verification, before the fix round.** On branch `feat/tapestry-explorer-read-3` at `1fe123f9e` with these tests on top, through the safe wrapper (`curl` and `docker` stubbed first on `PATH`, every endpoint pointed at a dead port):

```
tapestry-explorer-concept-lib 12 passed, 2 failed  CC5: pageOutcome(400, invalid-input on concept) is "failed";
                                                   CC7: no key on any bold part of underLines
tapestry-explorer-concept     11 passed, 5 failed  CG3: the key dog reads X43 "could not read this concept";
                                                   CG8: no link in the card, the title in the class body;
                                                   CG9: the title in the class body; CG10: the caption stands in
                                                   the first render; CG16: the cell with the button lacks
                                                   explorer-cell-control
list-tapestries               15 passed, 0 failed  LT15 passes: a guard of the chunk loop
```

*Recorded in review round 2:* this run kept no log. Round 2 ran the same tree again, `0c5a3b0ca`, and kept `tmp/explorer-3/review/r1-tests-on-r1-source.log`. It reads the same figures and the same failing tests.

**After the fix round:** `tapestry-explorer-concept-lib` 14 passed, 0 failed; `tapestry-explorer-concept` 16 passed, 0 failed; `list-tapestries` 15 passed, 0 failed, each in the gate's log, `tmp/explorer-3/review/gate-r2.log`. The scoped gate, run `20261211T000128Z-2551-e604` with round 1's list of 93 suites, reads PASS: 4,539 passed, 0 failed, 163 skipped (live tests), 257 of 257 suites. It stood on `0c5a3b0ca` with the fix round's files uncommitted, each but this plan last changed before the run started. `3fe8bea20` commits those files and adds only this plan's results.

**The browser run after the fix round**, against a fresh `vite build` served with a fake API, in Dark, at 1440 px unless named:

- custom nip's card "Under which concepts" links "written content" and both bold "word"s of X97, each to its concept's address. Its own name stays bold text.
- A mounted card has 24 px of padding. Its title is an `h2` in `h4`, 20 px, with no margin.
- With the placement read slowed, the card reads "Reading the concepts this concept sits under…" over bars of 320, 240 and 96 px. Each bar is 16 px high, and their tops stand 28 px apart.
- With the page read slowed, the main area reads "Reading this concept…" over a 320 by 16 px bar and a card with the three bars.
- `/explorer/concept/dog` shows X49, X50 with "dog", and "Go to Concepts", with no "Try again".
- The K3 sentence stops at 768 px (`--container-prose`) in a 976 px main area.
- A closed row whose names fit one line stands 49 px with the button. Its names and the button's words start 16 px from the cell's edge, as plain cells do.
- A row whose names wrap stands 69 px, every line of names inset 16 px. An open row of five names stands 89 px.

At 800 px the long set names of the fake wrap, and a row with the button stands taller, as wrapped text does. The records are in the main checkout's `tmp/explorer-3/browser/` (`fake-api-r1.js`, `dist4`, `r1-*.jpg`).

*Corrected in review rounds 2 to 4:* no record shows the widths of this run, though its header names 1,440 px. The session's record shows one call that set the window to 1,440 by 900 px, and the browser pane drops a set size when a turn ends. No call set 1,024 or 800 px, so the line "At 800 px" has no record behind it. A 976 px main area is the main area of a window 1,024 px wide; at 1,440 px it is 1,232 px. The run after round 2's fix, below, repeats every measure but the one at 800 px at a named width, and keeps a log. This list's line "A row whose names wrap stands 69 px" holds for a cell of two lines. ADR 0003's Amendment 1, item 4 gives the rule: the line that holds the button stands 44 px and every other line 20 px.

## Review round 2 additions

Review round 2 asks one change to the code, Non-blocking 1, and the fix round takes Notes 1 and 2 with it. The tests come first.

| Finding | Test | On the code of `3fe8bea20` |
|---|---|---|
| Non-blocking 1: an Overview card's status region stands only while the card reads | CG8 and CG9. A card that has read, and a card whose read failed, keeps one status region right after its title, empty. After "Try again", the caption stands in that region, a render after it stood empty. | CG8 and CG9 fail: a card that has read holds no region. |
| Note 1: CG10's check that the reading card goes | CG10. Once the page read answers, no bar of the title or of the reading card stays on the page. | Passes, as a guard. |
| Note 2: `UnderLine` repeats the Concepts table's `SitsUnder` | CG15. `Parts.jsx` draws a bold part with a key as a link to that concept's Overview. `ConceptsTable.jsx` and `ConceptOverview.jsx` draw their parts through it, and draw no links of parts of their own. | Fails. |

The node harness renders each state afresh and does not model React's timing of effects. So no suite can tell a region React keeps from one it mounts again. The tests pin the region's place instead: the region stands right after the card's title in every state, and React keeps a node whose type and place hold from one render to the next. `heldBack` takes the render to search from, so it can look past the first load to the read after "Try again".

**Verification, before the fix round:** the page suite reads 13 passed, 3 failed (CG8, CG9, CG15), each on its own check (`tmp/explorer-3/review/r2-tests-before.log`). All 16 tests ran. CG8 stopped at its first slug, so its checks of the failed card ran only after the fix.

**The run round 2 asked for.** Round 1's own tests, on round 1's source files: a tree of `0c5a3b0ca`, which adds the tests to `1fe123f9e` and changes no source file. `tapestry-explorer-concept-lib` reads 12 passed, 2 failed (CC5, CC7). `tapestry-explorer-concept` reads 11 passed, 5 failed (CG3, CG8, CG9, CG10, CG16). `list-tapestries` reads 15 passed, 0 failed. The log is `tmp/explorer-3/review/r1-tests-on-r1-source.log`.

**After the fix round:** the page suite reads 16 passed, 0 failed. The Explorer's suites and the two that name `ConceptOverview` read 175 passed, 0 failed, 10 skipped (live tests), across 11 suites (`tmp/explorer-3/review/r2-fix-suites.log`). The scoped gate, run `20261211T002833Z-30657-844d`, took the branch's diff again and derived round 1's 93 suites. It reads PASS: 4,539 passed, 0 failed, 163 skipped (live tests), 257 of 257 suites. Round 2's tests extend CG8, CG9, CG10 and CG15 and add none, so the count holds. It stood on `536aea39a` with round 2's fix uncommitted, each file but this plan last changed before the run started. The fix commit holds those files and adds only this plan's results.

**The browser run after round 2's fix**, against a fresh `vite build` (`dist5`) served with the same fake API. Each JSON answer is in `tmp/explorer-3/browser/r2-measures.log`.

At a window of 1,440 by 900 px:

- The main area is 1,232 px wide. The K3 sentence stops at 768 px.
- custom nip's card "Under which concepts" links "written content" and both bold "word"s of X97, each to its concept's address. Its own name stays bold text.
- A mounted card has 24 px of padding. Its title is an `h2` in `h4`, 20 px, weight 500, with no margin.
- Each Overview card holds one status region right after its title. Once the card has read, the region is empty, out of the flow and 0 px high. The title and the first line stand 12 px apart, the card's gap.
- The placement read failed: the card's region stands empty beside the alert. After "Try again", with the read slowed, the caption "Reading the concepts this concept sits under…" stands in the same node, over bars of 320, 240 and 96 px, each 16 px high, their tops 28 px apart. Once the read answers, the region is empty again and the lines show.
- The tapestries read answers the same way: the same node, then its caption, then the names.
- With the page read slowed, the main area reads "Reading this concept…" over a 320 by 16 px title bar and a card of 24 px padding with the three bars. Once the page read answers, the title reads "custom nip", and no bar of the title or the reading card stays.
- `/explorer/concept/dog` shows X49, X50 with "dog", and the link "Go to Concepts". It shows no button.
- Elements: the row with the button stands 49 px closed, its names on one line. Its names and the plain cells' words start 16 px from their cells' edges and stand level, 16 and 15 px down. Open, the row stands 89 px.
- Sets: the row with the button wraps to two lines and stands 69 px, closed or open.
- In a row taller than one line, the box of the names' words starts 4 px under the cell's top, under its 2 px of padding. The other cells' words stand mid-row, since table cells align to the middle.

At a window of 1,024 by 768 px:

- The main area is 976 px wide. The K3 sentence stops at 768 px. Each Overview card holds its empty region right after its title.
- Elements: the row with the button wraps to two lines and stands 69 px closed, and 89 px open, its names on three lines. Sets: the row stands 69 px.
- Every line of names starts 16 px from the cell's edge.

## Review round 3 additions

Review round 3 found nothing to change in the code. Its Non-blocking 5 asks for firmer checks, and Non-blocking 2 for a true test title. The code was already right, so each change is a guard, and the suite passes before and after the fix round.

| Finding | Test |
|---|---|
| Non-blocking 5: CG8 and CG9's message after the press | Each message now says what the harness checks: the card's region right after its title takes the caption a render after it stood empty. The failed card's region check pins the fix. |
| Non-blocking 5: CG10 never checks that the bars stood | While the page reads, CG10 checks that the bar classes `explorer-bar-long`, `-medium` and `-short` stand. After the answer, it checks that none does. |
| Non-blocking 5: CG15's guard knows one name | The guard matches `<Link` with `conceptPath(` of any name's `.key`. Run by hand, it matches `3fe8bea20`'s `ConceptOverview.jsx` and `ConceptsTable.jsx` and a copy that names its part `part`. It matches neither file now, nor `conceptPath(row.tapestryKey)`. That run kept no log; review round 5 repeats it with one. |
| Non-blocking 2: CG16's title | It now says the control padding keeps a row of one line at 48 px. |

**Verification:** the page suite reads 16 passed, 0 failed (`tmp/explorer-3/review/r3-tests.log`).

**After the fix round:** the Explorer's suites and the two that name `ConceptOverview` read 175 passed, 0 failed, 10 skipped (live tests), across 11 suites (`tmp/explorer-3/review/r3-fix-suites.log`). The scoped gate, run `20261211T004259Z-36648-c456`, derived round 1's 93 suites again and reads PASS: 4,539 passed, 0 failed, 163 skipped (live tests), 257 of 257 suites. It stood on `452932af3` with this round's corrections uncommitted, each file but this plan last changed before the run started. The fix commit holds those files and adds only these results to this plan. The round changes test code and three comments and leaves the page's code as it was, so the browser run stands as round 2 left it.

## Review round 4 additions

Review round 4's Non-blocking 2 asks one firmer check. While the page reads, CG10 now checks that the title bar carries `explorer-bar-long`. Before, the card's bars alone could supply all three classes, so a renamed title bar would pass and then escape the check after the answer.

**Verification.** The page suite reads 16 passed, 0 failed (`tmp/explorer-3/review/r4-tests.log`). On a copy of the tree whose title bar carries another class, it reads 15 passed, 1 failed: CG10, on the new check (`tmp/explorer-3/review/r4-bite.log`).

**After the fix round:** the Explorer's suites and the two that name `ConceptOverview` read 175 passed, 0 failed, 10 skipped (live tests), across 11 suites (`tmp/explorer-3/review/r4-fix-suites.log`). The scoped gate, run `20261211T005552Z-34917-a235`, derived round 1's 93 suites again and reads PASS: 4,539 passed, 0 failed, 163 skipped (live tests), 257 of 257 suites. It stood on `3d46a249c` with this round's corrections uncommitted. The story and this plan changed after the run started. A run of harness-lint read them clean after the change and kept no log; review round 5 repeats it with one. The round changes no page code, so the browser run stands as round 2 left it.

## Review round 5 additions

Review round 5 passed with three non-blocking findings, and the owner ruled to fix them before the story ships. The round adds no test.

**Two checks repeated with a log.**

- CG15's guard, run by hand on the files round 3 named, reads as round 3 says (`tmp/explorer-3/review/cg15-guard.log`, from `tmp/explorer-3/review/cg15-guard.js`). It matches `3fe8bea20`'s `ConceptOverview.jsx` and `ConceptsTable.jsx` and the copy that names its part `part`. It matches neither file now, nor `conceptPath(row.tapestryKey)`.
- harness-lint on this round's final tree reads clean (`tmp/explorer-3/review/r5-lint.log`).

## The merge of staging: tapestry joins the reader's table

Staging's story `graph-operations-first-slice` #93 moved `firmwareUuid` onto the installed-firmware reader, as the ledger row `2026-12-10-tapestries-read-needs-tapestry-in-kernel` foresaw. With the merge, `firmwareUuid('tapestry')` answers null on an instance with no installed list, and GN9 of `names-from-reader` finds that `list-tapestries.js` names a slug outside the reader's table. The scoped gate on the merge, run `20261211T012021Z-4505-3856`, reads 4,688 passed, 8 failed: LT2 to LT5, LT7, LT9 and LT15, and GN9 (`tmp/explorer-3/review/gate-merge.log`).

The owner ruled to add `tapestry` to the reader's table, `KERNEL.slugs` in `src/lib/installedFirmware.js` (ADR 0003, Amendment 3). This table is the list of concept slugs the code names. It is apart from the firmware's kernel of four concept headers. The tests that pin the table's size change with it:

| Suite | Test | Change |
|---|---|---|
| `test/helpers/installedFirmwareGraph.js` | `SLUGS` | holds `tapestry`, seventeen slugs; the helper seeds seventeen headers and supersets |
| `operations/installed-firmware` | IF2, IF3, IH1, IH3 | seventeen slugs, headers and supersets |
| `operations/graph/names-from-reader` | GN3, GN5 | seventeen slugs in the reader's table; 24 of firmware 1.0.0's 41 concepts outside them |

**Verification, before the change.** The five suites that read the table, with `list-tapestries`, read 87 passed, 14 failed (`tmp/explorer-3/review/kernel-red.log`). Each failure comes from the table without `tapestry`: the seven LT tests and GN9 as above; IF2, GN3 and GN11, `tapestry`'s address null; IF3 and IH2, the table's slugs without it; IH3, the refusal "no tapestry concept with a superset".

**After the change:** the five suites read 101 passed, 0 failed (`tmp/explorer-3/review/kernel-green.log`). The scoped gate, run `20261211T014628Z-21876-9000` on `b14f87d7f`, derived from the branch's changes against staging, reads PASS: 4,707 passed, 0 failed, 163 skipped (live tests), 267 of 267 suites (`tmp/explorer-3/review/gate-kernel.log`).

**The second merge of staging**, `ec1dbc603`, brought firmware's set-link nodes and rules 7 and 10's Check fields, with no conflict and no new operation. The scoped gate, run `20261211T015115Z-99979-53ec` on `ec1dbc603`, reads PASS: 4,719 passed, 0 failed, 163 skipped (live tests), 268 of 268 suites (`tmp/explorer-3/review/gate-merge2.log`).
