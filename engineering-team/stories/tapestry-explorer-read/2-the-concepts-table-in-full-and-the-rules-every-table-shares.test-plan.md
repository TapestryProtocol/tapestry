# Test Plan: Story 2 of tapestry-explorer-read: The Concepts table in full, and the rules every table shares

**Story:** `engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0002-every-concept-header-with-its-placement-and-the-table-rules-in-the-page.md`
**Date:** 2026-12-10

Every suite here is stack-free. The operation runs through `test/helpers/operationsHarness.js` over two hand-built graphs, the pure modules run under node, and the table renders through `test/helpers/jsxRender.js` with every request stubbed. No test reads a live graph, sends a request off the machine, or writes into the repository.

## Names this plan fixes

The ADR names the modules and sketches their functions. A test needs exact names and shapes, so this plan fixes the ones below. The Implementer builds to them.

**The operation, `graph list-concepts`.**

- Its inputs are `counts`, `cursor`, `limit`, `placement` and `pov`. `placement` is a boolean, default false.
- Every row carries `description`: a string or null. The answer keeps its six keys, `{ pov, kept, leftOut, counted, concepts, cursor }`. Placement rides on the rows alone, with no flag on the answer.
- With `placement`, each row carries `placement: { reading, chain }`. `reading` is one of `is-word`, `reaches-word`, `outside`, `under-none` and `no-superset`. `chain` is a list of `{ tapestryKey, name }`, nearest first, empty for `is-word`, `under-none` and `no-superset`.
- `_conceptParts.js` exports `placementGraph(read)` and `placementOf(key, graph)`.
  - `placementGraph(read)` answers `{ headers, links, wordKey }`. `headers` is a list of `{ tapestryKey, name, supersets }`, where `supersets` lists opaque ids. `links` is a list of `{ from, to }`, opaque ids, from the node that holds to the node held. `wordKey` is the concept word's tapestryKey, or null.
  - `placementOf(key, graph)` is pure and answers `{ reading, chain }`.
- Two corners the ADR leaves open: a concept is never its own parent, and the concept word reads `is-word` even when it sits under another concept.

**`src/lib/explorerTable.js`.** It exports `{ PAGE_SIZE, FILTER_FROM, GO_TO_FROM, readView, viewParams, arrange, totalLine, goToPage }`: 25, 11 and 41, then five functions.

- A view is `{ filter, choice, sort, dir, page }`, with `dir` either `asc` or `desc`. Its default is `{ filter: '', choice: 'all', sort: 'name', dir: 'asc', page: 1 }`.
- `readView(params, spec)` and `viewParams(view, spec)` take `spec = { choices, sorts }`, two lists whose first entry is the default. `readView` reads a page only when it matches `^[1-9][0-9]*$`. `viewParams` answers a `URLSearchParams` that holds the parts away from their defaults, in the order filter, choice, sort, dir, page.
- `arrange(rows, view, spec)` takes `spec = { name(row), choice(row), columns }`. `choice(row)` answers a choice key or null. Each column is `{ kind: 'text' | 'number', value(row), waiting }`, where `value` answers null for a value not read. The choice `all` keeps every row. `arrange` answers `{ rows, total, matched, page, pages, start, end, waiting }`.
- `totalLine(arranged, view)` answers `{ id, values }` or null. The id is one of `L20`, `X72`, `X73`, `X74`, `X75` and `X77`.
- `goToPage(entry, pages)` answers a page number or null.

**`src/lib/explorerConcepts.js`** gains `mergePlacement(rows, answerRows)`, `choiceOf(row)`, `choiceCounts(rows)`, `sitsUnderParts(placement, WORDS)` and `sitsUnderText(placement, WORDS)`.

- `choiceOf` answers `word`, `outside`, `no-superset`, or null for a row with no placement yet.
- `choiceCounts` answers `{ all, word, outside, 'no-superset' }`.
- Two names differ from the ADR's sketch. `sitsUnderParts` and `sitsUnderText` take `WORDS` as an argument, since `explorerConcepts.js` requires nothing. `choiceCounts` counts rows alone. Whether a count shows, as a bar, a number or nothing, is the page's call from the placement read's state.

**`src/lib/explorerWords.js`.**

- `WORDS.X40` becomes `['Not counted', 'Not read']`, and `WORDS.X86` holds five headings.
- New ids, each as the words file holds it, bold marks kept: `X70`, `X71`, `X72` to `X77`, `L20` (its two concept forms), `X78`, `X79` (its concepts form), `X80`, `X87`, `X88` to `X92`, `AN2`, `AN3` (its two forms) and `B34` ("Clear the filter").
- `FILLS.thing` is "concept" and `FILLS.things` is "concepts".
- `parts(template, values)` answers `[{ text, bold }]`. It fills the slots as `fill` does, and throws on a slot with no value.

**How the page suite reads the table.**

- A bold name or word is a `strong` or `b` element. A "Sits under" cell holds no link and no button.
- Each heading cell is a `th` with `scope="col"`, or a `columnheader`. It holds its term and one button, the sort button. The term is the cell's visible text outside that button. The sorted heading carries `aria-sort`.
- The choices are the buttons that carry `aria-pressed`. The triangle is the button with `aria-expanded` in a name cell.
- The filter box and "Go to page" are `input` elements labelled X79 and X76. The label is a `label` element whose `htmlFor` names the input's id, a `label` element around the input, or an element that `aria-labelledby` names. Neither input holds a placeholder.
- "Go to page" acts on Enter, through the input's `onKeyDown` or its form's `onSubmit`.
- The total line is the one visible text that reads as L20, X72, X73, X74, X75 or X77.
- The table writes the address only when the view it shows differs from what the address says, each write with `{ replace: true }`.

## The seeds

**`test/helpers/conceptListGraph.js`** (story 1's, extended). Six headers with no superset join its rows:

- bare;
- bare by lo, by the low peer;
- bare made here, with no signed record;
- bare with property, with a primary property that holds one property;
- not a superset, whose class thread starts at a node labeled Set alone;
- a second dog, by the low peer.

Five headers gain descriptions: dog's description tag; mammal's json description; cabin's tag over its json; twin's empty tag over its json; and bare's tag. cat's empty tag and loop's empty json read null. The seed holds no concept word, so no row reads `is-word` or `reaches-word`. The list grows from 24 rows to 30.

**`test/helpers/conceptPlacementGraph.js`** (new). It holds 32 rows, each with its placement written by hand in the file's header, plus two headers that are no rows: hidden kind, with no key, and brace kind, keyed `{}`. Among them:

- the concept word, under language;
- chains of one, two and three steps to the word;
- a chain through a set that is no superset;
- chains through the supersets of hidden kind and of brace kind;
- lemma, one step to a top and three to the word;
- ties decided by name without case, and by name as written;
- a loop of two;
- two headers with two supersets each;
- another author's header named word;
- a parent by the low peer, whom the owner's point of view leaves out;
- three headers with no superset;
- a parent with no name.

At Test Design, a throwaway implementation of the ADR's chain rule, kept outside the repository, gave every one of the 32 hand placements, and the list seed's 30.

## Story 1's suites

Story 2 changes what story 1's suites expect in these places only:

- `test/operations/graph/list-concepts.test.js`: LC1 lists five inputs and five documented parameters. LC3 counts every keyed header as a row. LC4 and LC13 add `description` to the row. LC20 looks for `placement?`, `description` and `placement` in the catalog row, and the ADR's path.
- `test/operations/graph/list-concepts-agent-through-cli.test.js`: unchanged. LA1 counts the seed's rows, so it expects 30.
- `test/tapestry-explorer-lib.test.js`: W1 expects both strings of X40 and all five of X86.
- `test/tapestry-explorer-wiring.test.js`: S2 expects the alias `@tapestry/explorerTable` and its CommonJS include.
- `test/tapestry-explorer-page.test.js`:
  - `W().X86` holds five headings.
  - The fake answers the placement read with every row the names read gave, each placed under no other concept, so each row's fifth cell reads X91.
  - `SHOWN` and the rows of P15, P18, P19 and P37 carry that fifth cell.
  - `namesReads` leaves the placement read out.
  - `columnHeaders` and P12's order read each heading's term outside its sort button.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| "Sits under": the heading, the five readings, bold names with no link, one chain chosen by the rule, the check figures' shape | CT1; LP4, LP6, LP12; TC3 | `test/tapestry-explorer-table.test.js`; `test/operations/graph/list-concepts-placement.test.js`; `test/tapestry-explorer-table-lib.test.js` | page; operation; unit |
| "Sits under": switching "Searching as" changes no cell | LP5 (placement is the same from either point of view); story 1's P7 and S4 (no Explorer file reads the point of view) | as named | operation; page; source |
| Concept headers with no superset: every keyed header is a row, by any author, signed or not; 0, 0 and 0 and X92; two that share a name are two rows; nothing names the author | LP1, LP2; LC3; CT2 | as named | operation; page |
| Filter choices: the four, their counts over the whole table, All pressed, each choice's rows, 0 disabled, aria-pressed | CT3; TC2; TL5 | as named | page; unit |
| The description: the triangle and its names, the description in the name cell, "Show all" and "Show less", no triangle without a description | CT4; LP3 | as named | page; operation |
| Sorting: Name A to Z at open; X78 and AN3; aria-sort; the first press and the next; ties; last rows; Sits under by its words | CT5; TL6 | as named | page; unit |
| The total line and paging: L20, X72, X75, Previous and Next, commas | CT6; TL7 | as named | page; unit |
| "Go to page": over 40 pages, after Next, Enter, past the end, any other entry | CT7; TL8 | as named | page; unit |
| The filter box and the address: over 10 rows, its label, no placeholder, case ignored, every page, X73 and X74, page 1 again; the address both ways; unreadable parts | CT8, CT9; TL3, TL4, TL5 | as named | page; unit |
| What every table shares (B4): no click on a row, the sticky heading row, the two-way scroll box, L16 with no total line | CT16, CT17 | `test/tapestry-explorer-table.test.js` | page; CSS source |
| B4's 48 px rows, tabular figures and the sideways scroll at 760 px | the browser run | Manual checks | by hand |
| Designed states: the bars, "Not read" and the strip, its Try again, the absent count, X77 with the pager still, X80 and "Clear the filter" | CT10, CT12, CT13, CT14, CT15 | `test/tapestry-explorer-table.test.js` | page |
| Designed states: the strip X35 | none in this table (ADR "Consequences": X35 has no case here) | | |

### The ADR's seams with no criterion of their own

| Seam | Tests |
|---|---|
| Decision 1: each row's description by `headersByKey`, the same rule `graph describe-concept` follows | LP3, LP13 |
| Decision 2: the placement statements never walk elements | LP9 |
| Decision 2: placement is structure whoever wrote it | LP5 |
| Decision 2: the input, the row shapes, the command | LP7 |
| Decision 2: a cursor belongs to its inputs | LP8 |
| Decision 3: the three reads, their queries and order, placement beside the counts | LP10, CT11 |
| Decision 5: the first read follows the address | CT10 |
| Decision 7: the words, `parts`, `FILLS` | TW1, TW2, TW3 |
| Implementation notes: the result schema, the summary and description | LP11, LP14 |
| Implementation notes: `explorerTable.js` is plain CommonJS with its alias | TL1, S2 |
| Implementation notes: `ExplorerTable.jsx` exists, and `ConceptsTable.jsx` renders it and reads `useSearchParams` | CT18 |

## The tests by file

### `test/operations/graph/list-concepts-placement.test.js` (LP), with `test/helpers/conceptPlacementGraph.js`

Fourteen tests. LP1 to LP3 run over the list seed: the rows with no superset, their counts, and the descriptions in each of the three reads. LP4 to LP8 run over the placement seed:

- LP4: each row's hand placement from everyone, and the read only reads;
- LP5: the same placements from the owner's point of view;
- LP6: no concept word in the list seed, and another author's "word" is no stand-in;
- LP7: the shapes with and without the input, and the command against the route;
- LP8: cursors across the four combinations of `counts` and `placement`, and pages of 4.

The rest:

- LP9 records `placementGraph`'s statements in a child and finds no termination type in them.
- LP10 follows the Explorer's three calls to the end over 210 rows.
- LP11 validates every answer against the declared result.
- LP12 runs `placementOf` over sixteen hand-built graphs: the word with a parent; a set between; a chain to the word against a shorter chain to a top; the fewest steps to the word; ties by case, as written and by key; a nameless parent; the first top reached; a loop of three; a self-loop; a superset two headers share; two supersets; and no word key.
- LP13 checks where `list-concepts.js` takes its functions from.
- LP14 checks the declaration's words.

### `test/tapestry-explorer-table-lib.test.js` (TL, TC, TW)

Fourteen tests. TL1 to TL8 cover `explorerTable.js`: its form, its constants, the address both ways, filter and choice and paging, sorting, every total line, and "Go to page". TC1 to TC3 cover `mergePlacement`, `choiceOf` with `choiceCounts`, and the "Sits under" words. TW1 to TW3 cover the words, `FILLS` and `parts`. The suite reads every expected string from the words file. At Test Design, a throwaway implementation kept outside the repository passed all fourteen, a check of the suite's own arithmetic.

### `test/tapestry-explorer-table.test.js` (CT)

Eighteen tests, CT1 to CT18, listed in the suite's header. The suite mounts `ConceptsTable.jsx` alone with `{ onReadStatus }`. It stands in for `useSearchParams` with a store that renders again on a write and records each write with its options. It stubs the design system's `Card` and `Button`, and fetch answers by query. After each render, each element that takes a ref gets a stand-in node with `scrollHeight` 20 px a line of 60 characters of its text and `clientHeight` stopping at three lines. No implementation of the page exists yet to run this suite against, so a test bug in it surfaces at Implementation and comes back to this phase.

## Edge cases

- [x] Empty input: no rows (CT16); a filter that matches nothing (CT15); a choice whose count is 0 (CT3, CT9); no concept word in the graph (LP6, LP12).
- [x] Concurrent reads: placement beside a held counts read (CT11); a sort pressed while its read runs (CT14); a first read that waits on the address's view (CT10).
- [x] The graph read unavailable: a placement read that fails, with a choice in the address and without one (CT10, CT13).
- [x] Concept handle not found: a header with no key or keyed `{}` is no row and no parent (LP1, LP4); a header by another author named word is no stand-in (LP6, LP12).
- [x] Loops and corners: loops of two and three, a self-loop, two supersets, a shared superset, a nameless parent (LP4, LP12).
- [x] Names: case ties, the same name twice, no name (LP12, CT2, CT5, TL5, TL6).
- [x] Input the Explorer cannot read: every unreadable address part (TL3, CT9); "Go to page" with 0, a negative, a decimal, words and nothing (TL8, CT7).
- [ ] For a contrast or colour check in the browser: exempt elements, not containers (never an `a` or a `button`), and after a hover or click wait for transitions to finish before measuring. *(Ratified 2026-11-01, appearance-setting book close, reviews 4-R1/R2.)* Applies to the browser run below.

## Manual checks

The ADR leaves these out of the gate on purpose.

- **Browser run, every `/api` route answered by a fake, in Light and in Dark, at full width and at 760 px.**
  - R3-Concepts, R3-ConceptsPage2, R3-ConceptsOutside and R3-FilterNothing against the fake's rows.
  - The heading row sticky while the box scrolls, and the sideways scroll inside the card.
  - Rows of 48 px, and numbers right-aligned in tabular figures.
  - The triangle's shape, the clamp with "…" and "Show all".
  - The 32 by 12 px bars of "Sits under" and the 24 by 12 px bars of the choice counts.
  - "Go to page" with a fake of more than 1,000 rows.
- **The check figures**, confirmed on the owner's instance at review:
  - 98 rows;
  - 98, 27, 65 and 6 on the choices;
  - tapestry reads "Under **graph**, then **word**";
  - draft nip reads "Under **custom nip**, then **written content**. Outside the concept **word**";
  - six names stand on two rows each, and rows 26 to 50 hold the first three pairs.

## Test infrastructure

- Test framework: Node's built-in runner through the gate engine. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
- Firmware state: none. No concept definition changes.
- Fixtures: `test/helpers/conceptPlacementGraph.js` (new) and `test/helpers/conceptListGraph.js` (extended); the operations harness, `graphFake.js` and `pathCypherFake.js` as story 1 used them; `test/helpers/jsxRender.js` unchanged.
- Registry: one line each in `test/registry.js` for `tapestry-explorer-table-lib.test.js` and `tapestry-explorer-table.test.js`. `operations.test.js` finds the new operation suite.

## How to run

On CI, the gate runs every suite:

```
npm test
```

On a machine whose local instance holds data, run the suites alone, with `curl` and `docker` stubbed first on `PATH` and every endpoint pointed at a dead port:

```
node -e "require('./test/helpers/gateRunner').runGate({ label: 'explorer-2', suites: ['operations/graph/list-concepts.test.js','operations/graph/list-concepts-placement.test.js','operations/graph/list-concepts-agent-through-cli.test.js','operations/catalog-counts.test.js','operations/help-matches-answers.test.js','operations/reads.test.js','tapestry-explorer-table-lib.test.js','tapestry-explorer-table.test.js','tapestry-explorer-gate.test.js','tapestry-explorer-lib.test.js','tapestry-explorer-tokens.test.js','tapestry-explorer-menu.test.js','tapestry-explorer-page.test.js','tapestry-explorer-wiring.test.js'].map((file) => ({ file })) })"
npm run gate:status -- --label explorer-2
```

## Verification

The new tests fail with the current code, each for the reason the story names. Confirmed on 2026-12-10, on branch `claude/tapestry-explorer-read-2-d4c2b5` at `19d614302` with this plan's changes on top, through the gate engine with `curl` and `docker` stubbed and every endpoint pointed at a dead port.

```
list-concepts              6 passed, 14 failed   LC1: four inputs where five are wanted; LC3 to LC12 and LC14:
                                                 the six rows with no superset are missing (24 of 30); LC4, LC13:
                                                 no description; LC20: the catalog row names no placement
list-concepts-placement    0 passed, 14 failed   LP1, LP2, LP6: no row with no superset; LP3, LP7: no description;
                                                 LP4, LP5, LP8, LP10, LP11: placement refused as unknown-input;
                                                 LP9, LP12, LP13: no placementGraph or placementOf; LP14: the words
list-concepts-agent-...    0 passed,  1 failed   LA1: 24 kept where the seed holds 30
tapestry-explorer-table-lib 0 passed, 14 failed  TL1 to TL8: explorerTable.js does not exist; TC1 to TC3: no
                                                 mergePlacement, choiceOf, sitsUnderParts; TW1 to TW3: 23 words
                                                 missing or changed, no thing or things, no parts
tapestry-explorer-table    1 passed, 17 failed   PASS CT16 (the guard). FAIL CT1, CT2, CT12, CT13: four columns;
                                                 CT3, CT9, CT15: no choice; CT4: no triangle; CT5, CT14: no sort
                                                 button; CT6: no total line; CT7: no "Go to page"; CT8: no filter
                                                 box; CT10: rows show before the placement read; CT11: no
                                                 placement read; CT17: no sticky heading rule; CT18: no
                                                 ExplorerTable.jsx
tapestry-explorer-lib      7 passed,  1 failed   W1: X40 and X86 as story 1 left them
tapestry-explorer-page     26 passed, 11 failed  P12, P13, P15, P17, P18, P19, P32, P34, P35, P36, P37: four
                                                 columns where five are wanted
tapestry-explorer-wiring   10 passed, 1 failed   S2: no @tapestry/explorerTable alias

Guards, unchanged:
catalog-counts 15/0, help-matches-answers 7/0, reads 21/0; tapestry-explorer-gate 19/0, -tokens 9/0, -menu 13/0

Overall: 134 passed, 73 failed across 14 suites
```

Every failing test names the missing part in its message. No output line came from a stub.

## Review round 1 additions

Review round 1 found two bugs that every suite passed, and asked for tests of each, with a few smaller ones. The node suites do not run React: `test/helpers/jsxRender.js` applies an address write at once and runs no transition. So each bug gets a node test of the rule behind it, and a browser check of what a reader sees.

**Names this round fixes.**

- `src/lib/explorerTable.js` gains five functions:
  - `openBox(filter)`, `typeInBox(box, text)` and `boxFollows(box, filter)` keep the filter box's own text. A box is `{ text, … }`. `boxFollows` takes the address's filter each time it changes. A filter the box sent and the address has not yet shown keeps the box as it is. A filter it never sent replaces the box's text.
  - `heldView(view, last)` gives the view a table shows while its sorted column reads: the sort, the direction and the page of `last`, the view it last showed. A filter or a choice changed since applies at once, on the page `view` names.
  - `withView(params, view, spec)` gives a `URLSearchParams`: every part of `params` outside the view, then the parts `viewParams` writes.
- While the sort waits, X77's `{a}` and `{b}` name the rows the sort will show: page 1 of the new order.
- On the last page, "Next" carries `aria-disabled` and no `disabled`, so it keeps the focus of the press that reached it. "Previous" on page 1 does the same.
- In a table where any row has a description, a row with none holds a hidden `explorer-triangle-space`, and the first heading carries the class `explorer-inset`.
- The page suite's stand-ins gain `nav.lag` and `nav.flush(n)`, a write that waits as a transition does, and `LOG`, which records where a node's scroll position is set and which node takes focus.

| Finding | Tests | File | Level |
|---|---|---|---|
| Blocking 1: the filter box drops keystrokes and moves the caret | TL9; CT19 | as named | unit; page |
| Blocking 2: a sort pressed while its column reads replaces the rows shown | TL10; CT14 from page 2, with "Previous" | as named | unit; page |
| Blocking 3: the placement statements never ran on Neo4j | the throwaway Neo4j run below | ADR 0002, Measured | by hand |
| Non-blocking 1: a chain step with no name | TC3's two new cases | `test/tapestry-explorer-table-lib.test.js` | unit |
| Non-blocking 5: the 44 px space and the inset | CT4 | `test/tapestry-explorer-table.test.js` | page |
| Non-blocking 6: the scroll position across pages | CT6 | as above | page |
| Non-blocking 8: "Show all" with `aria-expanded` | CT4 | as above | page |
| Non-blocking 11: the address keeps other parts | TL11; CT9 | as named | unit; page |
| Non-blocking 11: focus after "Clear the filter" and after the last page's "Next" | CT15; CT6 | `test/tapestry-explorer-table.test.js` | page |

Non-blocking 2, 3, 4, 7, 9, 10 and 12 change words, CSS or a comment, and need no test of their own. Non-blocking 11's other points, refs written during render and the clamp measured after paint, change no behavior a suite can see. *Corrected in review round 2:* no run checks them. Node has no `ResizeObserver`, and no browser script measures a first frame or a resize.

**Browser checks this round adds** to the Manual checks above:

- typing "concept 01" with no delay between keys, then reading the box and the address;
- typing at 40 ms a key, then moving the caret after the first letter and typing two more;
- a sort pressed on page 3 while the counts read is held, then the read released;
- the scroll box at its top after "Next" from the bottom of a page;
- focus after "Clear the filter", and after the "Next" that reaches the last page;
- the heading terms against the body text, in a table with descriptions. *Corrected in review round 2:* the run measured "Name", Sits under and Sets, and no table without descriptions.

**The throwaway Neo4j run** takes the place of Blocking 3's missing proof. A Neo4j 2026.01.4 Community server, the version ADR 0001 measured on, runs with its own data folder, on ports away from 7474, 7687 and 7688. The stack runs 5.26.10, which this run does not reach. The server holds the owner's concept structure from the Planning reads: 98 keyed concept headers, six of them with no superset, and the 39 links between supersets. A script adds set links, sets and elements of its own (ADR 0002, Measured). The run calls `graph list-concepts` with `placement` and `pov=everyone`, cold and warm, and checks the readings against `placementOf` over the same reads. The run removes the server and its data after it. *Corrected in review round 2:* this paragraph said the server ran the stack's version and held the owner's shape.

**Verification, before the fix round.** On branch `claude/tapestry-explorer-read-2-d4c2b5` at `63dbb4702` with these tests on top, through the gate engine with `curl` and `docker` stubbed and every endpoint pointed at a dead port:

```
tapestry-explorer-table-lib 14 passed, 3 failed  TL9, TL10, TL11: explorerTable.js exports no openBox, heldView or
                                                 withView. TC3's new cases pass: a guard
tapestry-explorer-table    13 passed, 6 failed   CT4: "Show all" has no aria-expanded; CT6: the box keeps its
                                                 scroll position; CT9: the write drops tab=x; CT14: page 2's rows
                                                 give way to page 1's; CT15: focus goes nowhere; CT19: the box
                                                 reads "" after typing "co"
```

**After the fix round:** `tapestry-explorer-table-lib` 17 passed, 0 failed; `tapestry-explorer-table` 19 passed, 0 failed. The story's Evidence records the browser checks, and ADR 0002's Measured section the throwaway Neo4j run.

## Review round 2 additions

Review round 2 found two small state bugs and asked for a test of each.

| Finding | Test | Where | Kind |
|---|---|---|---|
| Non-blocking 1: a filter or choice put back during a wait brings back the held page | CT14, its third case: on page 2, Sets pressed while the counts read, "c" typed and deleted; the table shows page 1 | `test/tapestry-explorer-table.test.js` | page |
| Non-blocking 2: `boxFollows` keeps texts the address has passed | TL12: `boxFollows` with the address's key; CT19, its last case: two writes the page hears of once, then a change from outside to the first | `test/tapestry-explorer-table-lib.test.js`; `test/tapestry-explorer-table.test.js` | unit; page |

The review suggested checking the last text sent before the box compares the address with what it last saw. CT19's "typed c, then deleted it" case shows why that fails: a render before the router applies either write shows the empty text, which is also the last text sent. The box would end its list and then take "c" as a change from outside. Only a sign that the address moved tells the two apart. The router gives every navigation a new location key, replace navigations included. So `boxFollows` takes the key, and the page suite's `useLocation` stand-in gives one key for each navigation. `nav.flush(n, true)` applies the writes and tells the page once, after the last, as React renders only the last of several transitions.

**Verification, before the fix round.** At `5d6693cfb` with these tests on top, through the gate engine with `curl` and `docker` stubbed and every endpoint pointed at a dead port:

```
tapestry-explorer-table-lib 17 passed, 1 failed  TL12: with every write in under a new key, the box keeps
                                                 ["a", ""]; then Back to a leaves the box empty
tapestry-explorer-table     17 passed, 2 failed  CT14: typed c and deleted it, the table shows rows 26 to 30
                                                 (page 2) over an address with no page; CT19: the box reads ""
                                                 over rows filtered by "concept 002"
```

**Verification, after the fix round.** `tapestry-explorer-table-lib` 18 passed, 0 failed; `tapestry-explorer-table` 19 passed, 0 failed; the six other Explorer suites 97 passed, 0 failed. During the fix round, a browser check found that the page opens under the key "default", and that an entry the router did not make reads "default" as well. So a new filter under an unchanged key counts as a move too, and TL12 gained that case. It failed before that fix and passes after it.
