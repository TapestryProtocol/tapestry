# Test Plan: Story 7 of tapestry-explorer-read: The failing words of a concept

**Story:** `engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0007-the-marks-of-a-concepts-elements-checked-in-batches.md`
**Date:** 2026-12-12

Every suite here is stack-free, as story 5's are. The operation runs through `test/helpers/operationsHarness.js` over a hand-built graph, with a Tapestry LMDB store of its own under the child's run folder (`graphOpsSuite.js`'s `childEnv`). The pure module runs under node. The page renders through `test/helpers/jsxRender.js` with story 3's stand-in router, and a fake answers every request. No test reads a live graph, sends a request off the machine, or writes into the repository. No figure from the owner's instance is pinned as a count the code must find: the page fixtures copy the shapes of the story's check figures, and the review confirms the figures there.

## Names this plan fixes

The ADR names the modules and sketches their functions. A test needs exact names and shapes, so this plan fixes the ones below. The Implementer builds to them.

### The read `graph check-elements` (ADR Decision 2)

- `kind: 'read'`, `access: 'owner-and-admins'`, a GET route at `/api/tapestry/graph/check-elements`. The command is `tapestry graph check-elements --concept <key> --nodes <key> [--nodes <key> …] [--pov <pov>]`.
- **Inputs,** and no other: `concept` (required, a string of `KEY_PATTERN`), `nodes` (required, an array of `KEY_PATTERN` strings, `minItems: 1`, `maxItems: 100`, one query value each), `pov` (`R.POV_INPUT`).
- **Refusals:** `missing-input` (400) naming `concept` or `nodes`; `invalid-input` (400) naming `nodes` for a key that is no tapestryKey and for 101 keys, and naming `concept` for a concept that is no tapestryKey; `unknown-input` (400); `unknown-node` (404) naming `concept` for a key no node has or a change entry's; `not-a-concept` (409) naming `concept` for a set, a superset or an element; `unknown-pov`; 401 and 403 from the route.
- **The answer** is `{ concept, pov, schemas, elements }`, in that key set.
  - `concept` is the key asked. `pov` is `R.POV`, as `check-node`'s.
  - `schemas` is a list of `{ tapestryKey, name }`: the concept's JSON Schema nodes (keyed, labelled `JSONSchema`, pointing to the header through `IS_THE_JSON_SCHEMA_FOR`), by name (`nameOrder`).
  - `elements` holds one entry for each distinct key of `nodes`, in the order first asked. Each entry is `{ node, element, built, builtAt, json, checks }`.
  - `element` is true when the concept's class thread reaches the node. An entry with `element: false` reads `built: false`, `builtAt: null`, `json: null`, `checks: []`.
  - For an element, `built`, `builtAt` and `json` are `check-node`'s for that node. `checks` holds `check-node`'s check against each JSON Schema node of this concept, and, for a word whose own checks hold a `contains` finding at `word.wordTypes` with a `wants` that equals the key of another concept of the word, `check-node`'s checks against each JSON Schema node of that concept. Each check is `check-node`'s `CHECK`, and the list is in `check-node`'s order (`checkOrder`).
- **Its statements.** One call sends at most six statements to Neo4j, however many keys it is given, and only read statements (ADR Amendment 1: one `headersByKey` for the concept and every concept of the elements, so RS7's path adds `schemaNodesOf` alone). It writes nothing, the store included. Its file holds no 64-character hex.

### The shared server parts (ADR Decision 1)

- `src/operations/catalog/graph/_check.js` exports `checkOf(s, concept, stored)`, `findingOf`, `builtAtOf`, `checkOrder`, `FINDING` and `CHECK`, moved from `check-node.js`. `check-node.js` defines none of them and takes them from `_check.js`. `check-node`'s answer does not change: its suite (CK1 to CK21) is the guard.
- `checkOf` compiles a schema once for each JSON text it is given and keeps at most 32. A schema whose text changes gives a check by the new text on the next call, and a schema dropped from the cache gives the same check when it comes back.
- `_word.js` exports `schemaNodesOf(read, headerKeys)` → a list of `{ tapestryKey, name, concept, json }`, `concept` the header's tapestryKey: each keyed `JSONSchema` node pointing to one of `headerKeys` through `IS_THE_JSON_SCHEMA_FOR`, each pair once. `wordOf` gives the same JSON Schema nodes as before (story 5's VN and CK suites are the guard).

### The pure module `src/lib/explorerConcept.js` (ADR Decision 5)

Still CommonJS with no requires, behind `@tapestry/explorerConcept`.

- `cellCheck(checks, conceptKey)` → among the checks whose `concept.tapestryKey` equals `conceptKey`, in the order given: the first whose outcome is `fails`, else the first `unchecked`, else the first `passes`; null when there is none.
- `markRank(mark)` → `0` for `'fails'`, `1` for `'unchecked'`, `2` for `'passes'`, `null` for anything else.
- `markCounts(rows, marks)` → `{ all, passes, fails, unchecked }`. `rows` are the table's rows (each with `tapestryKey`); `marks` is a Map from a key to its mark (`'passes'`, `'fails'`, `'unchecked'`), with no entry for a row with no mark. (CC18 also accepts a plain object keyed the same way.) `all` is every row; a row with no mark counts under `all` alone.
- `nextBatch(keys, shown, asked, size)` → up to `size` keys, none of them in the Set `asked`: first the keys of `shown` in their order, then the rest of `keys` in their order. `keys` are every row's key in the table's name order; `shown` the keys of the rows on screen.
- `stripLine(total, missing)` → `{ id: 'X37' }` when `missing` equals `total`, else `{ id: 'X38', fills: { m: missing, n: total } }`, numbers both.

### The words (ADR Decision 7)

`WORDS` gains, each verbatim from its row: CP3, X37, X38, X105, X110 and X111 (strings), and X103 (four strings), X106 (two) and X243 (two), as lists in the words file's order. X36, X39, X70, X102 and X104 are there already.

### The page (ADR Decisions 3 and 4)

- **Files:** `ui/src/pages/explorer/useMarks.js` and `ui/src/pages/explorer/MarkCell.jsx` are new. `ValidationNodes.jsx` exports `Reason` beside `Sentence`.
- **The requests.** Each request is `GET /api/tapestry/graph/check-elements` with `concept`, then one `nodes` value for each key, then `pov=everyone`. At most 100 keys each. The first request's keys are the rows on screen first, then the next rows in name order. At most three requests are open at once. No key is asked twice unless "Try again" asks for it after a failure. A concept with no element sends none. After an answer whose `schemas` is empty no further request goes out.
- **The caption** CP3, `{concept}` in bold, stands in the table card's head as `<p className="explorer-table-head body-small">`, as the Sets table's CP4 does. A concept with no JSON Schema shows X110 there instead.
- **The column.** The third heading's words are X102's third string with `{concept}` in bold; the sort button's accessible name is AN3 with the column's words as plain text.
- **A mark** is `Mark.jsx`'s pill (class `explorer-mark`, as story 5 fixed it). "Checking…" (X104's first string) and "No mark" (X39) stand as plain text, never inside an `explorer-mark`.
- **X106's button** is a `button` whose text is X106 (its first form for one more reason, its second with `{n}` for more), `aria-expanded` false; pressed, it reads X70's second string, "Show less", `aria-expanded` true.
- **The choices** are X103's four, in order: `all`, `passes`, `fails`, `unchecked`, the view's `choice` in the address as `explorerTable.js` writes it (`?choice=fails`). The marks sort is the view's `sort=marks`, `dir=asc` for "Fails first" and `dir=desc` for "Passes first".
- **A control that cannot be used yet** (a mark choice, the marks sort) has `aria-disabled="true"` and `aria-describedby` naming the id of one element whose text is X105 and whose class is `explorer-sr-only`. `explorer.css` defines `.explorer-sr-only` as text kept for screen readers and not shown. Pressing such a control changes nothing.
- **"Checked {m} of {n}"** (X104's second string) follows the choice buttons while the marks arrive.
- **The status region** of the table card holds X111, `{n}` the rows on screen whose marks have not arrived, while they arrive; it is empty once they all have.
- **The strip** is `FailurePanel`'s strip form (`role="alert"`, class `explorer-strip`), between the filter row and the table, holding X36, then X37 or X38, and a "Try again" button.

## The seed

`test/helpers/marksGraph.js` (new) exports `seedMarks()`. It builds on story 5's `seedWord()`: the same graph, store entries and hand answers, with these added, outside word's class thread:

- **ontology** and **frame**, two concepts. ontology's header carries the key `ontology`, frame's the key `frame`. ontology's JSON Schema asks `word.wordTypes` to contain "frame". frame's JSON Schema requires `frame.title`.
- **lattice**, directly in ontology's superset and in frame's. Its Tapestry JSON holds `frame.title` and the word types `['word', 'ontology']`. So it fails ontology's JSON Schema with a `contains` finding that wants "frame", and passes frame's: RS7's second form.
- **scaffold**, in both supersets, its Tapestry JSON with the same word types and a section `frame` with no `title`: it fails frame's too (RS2 at `frame.title`), so RS7's first form.
- **stray**, in ontology's superset alone, with the same word types: frame is no concept of it, so RS7's first form, and no check of frame in its entry.

`seedMarks()` returns `seedWord()`'s shape, its `keys`, `names` and `entries` holding the added nodes too. The hand answers of the added nodes stand in `expected.marks`: for each, its checks against ontology's and frame's JSON Schemas as `check-node` gives them.

## The earlier stories' suites

- `test/operations/graph/check-node.test.js`: unchanged. It guards the move of `checkOf` and its kin to `_check.js`.
- `test/operations/graph/list-validation-nodes.test.js`: unchanged. It guards `wordOf` through `schemaNodesOf`.
- `test/operations/graph/loops-sweep.test.js`: `READERS`' entry for `_walk.js` adds `graph check-elements`; SW33 is new.
- `test/operations/catalog-counts.test.js`: `graph check-elements` joins the operations it guards. CC4 keeps numbers out of the suite, so the docs' counts are the Implementer's to write.
- `test/tapestry-explorer-wiring.test.js`: S4's addresses add `check-elements`.
- `test/tapestry-explorer-concept.test.js`: its fake answers `check-elements` with no JSON Schema (`schemas: []`, each key an element with `built: false`, `json: 'missing'` and no check) unless a test says otherwise, so each Elements test of story 3 reads its table as before, with X110 over it. CG11, which lists every read the page sends with its query, adds `check-elements` with `concept`, `nodes` and `pov=everyone`; no other CG test changes. CG29 is new: the default answer gives X110, no third column, no choice row, no strip, and one request.
- `test/tapestry-explorer-table.test.js` and `tapestry-explorer-table-lib.test.js`: unchanged. They guard `ExplorerTable`'s additions, each off by default.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| 1. CP3 and the third column, each mark the word page's mark for this concept | CE2 to CE5, CE12; MK1, MK2 | `check-elements.test.js`; marks | operation; page |
| 2. The reasons in a cell: Fails with its first reason and X106, opened every reason with its lines and "Show less"; Could not be checked with its reason and line; Passes alone; RS7's second form | CE6, CE12; CC16; MK2, MK3, MK11 | `check-elements.test.js`; concept-lib; marks | operation; unit; page |
| 3. Journey 5: the table's mark and first reason are the word page's | CE12; MK3 | `check-elements.test.js`; marks | operation; page |
| 4. The filter X103 with counts over every element, the address with the choice and the sort, the sort X78 then X243, AN3, name order within a mark, "No mark" last | CC17, CC18; MK1, MK4, MK5 | concept-lib; marks | unit; page |
| 5. While the marks arrive: "Checking…", X111, "All {n}" and "Checked {m} of {n}", the choices and the sort unusable with X105 as their description alone, an address with a choice or the sort held under X77 | CC19; MK6, MK7, MK12 | concept-lib; marks | unit; page |
| 6. The marks fail: the rows stay, "No mark", the strip with X36 and X37 or X38 and "Try again", the choices unusable, the sort usable; no JSON Schema: no column, no filter, no strip, X110; Light and Dark | CC20; MK8 to MK10; CG29 | concept-lib; marks; concept | unit; page; by hand |

### The ADR's seams with no criterion of their own

| Seam | Tests |
|---|---|
| Decision 1: `_check.js` holds the check, `check-node` unchanged | CE13; CK1 to CK21 |
| Decision 1: one compile per JSON text, at most 32, a changed text checked anew | CE14 |
| Decision 1: `schemaNodesOf` | CE15 |
| Decision 2: listing, inputs, refusals, the answer's shape, the command, read only, the catalog | CE1, CE7 to CE11 |
| Decision 2: at most six statements whatever the number of keys | CE10 |
| Decision 2: a key that is no element, a change entry, a key asked twice | CE5 |
| Decision 3: batches of at most 100, the rows on screen first, three at a time, no key twice | CC19; MK12 |
| Decision 3: no request for a concept with no element; one for a concept with no JSON Schema | MK13; MK10 |
| Decision 3: 401 and 403 go to the gate | MK14 |
| Decision 3: leaving the concept drops the answers on their way | MK15 |
| Decision 4: a mark choice in the address after a failure settles to `all` | MK9 |
| Decision 6: two JSON Schema nodes, the worst mark | CC16; MK11 |
| Decision 7: the words | CC21 |
| The loops sweep: the read over a loop, inside its time | SW24, SW33 |

## The tests by file

### `test/operations/graph/check-elements.test.js` (CE), over `seedMarks()`

- CE1: listed for an admin as a GET read for the owner and admins, with `concept`, `nodes` and `pov`; `/docs` lists it.
- CE2: dog with Rover: one entry, `element` true, one check, Rover's from `check-node`; `schemas` holds dog's one JSON Schema node.
- CE3: animal with Spot and Rover: Spot an element, Rover not (`element` false, empty fields), in the order asked.
- CE4: pair with Twin: two checks, A's passing and B's failing, in `checkOrder`; `schemas` lists both by name.
- CE5: keys that are no element of the concept, a change entry's key, and a key asked twice: one entry each, the second asking dropped, in the order first asked.
- CE6: ontology with lattice, scaffold and stray: lattice's entry holds its check of ontology and its check of frame; scaffold's the same, frame's failing; stray's holds its check of ontology alone.
- CE7: the answer's shape: the key set, each entry's key set, each check as `CHECK`, and every answer validates against the declared result.
- CE8: refusals, each with its code, status and input, and each one the read declares (its code and status); `conceptNode`'s words for a set, a superset and an element.
- CE9: 100 keys answer 200 with 100 entries; 101 are refused `invalid-input` naming `nodes`.
- CE10: one call sends at most six statements, the same number for 3 keys as for 100, all of them read statements; the store's entries and the graph are the same after every call.
- CE11: the command prints the route's body, with `--nodes` twice; its refusal exits 1 and prints the route's; no 64-character hex; the catalog row.
- CE12 (it also pins each entry's whole list of checks, worked out from `check-node`'s answer): the word page's facts: for every concept of the seed with a JSON Schema and every element of it (from `graph list-elements`), the entry's `built`, `builtAt` and `json` equal `check-node`'s for that node, and the entry's checks of the concept equal `check-node`'s checks of that concept; and for each such check, `explorerWord.js`'s `reasonsOf(check, entry, WORDS)` equals `reasonsOf(check, checkNodeAnswer, WORDS)`. Lattice's first reason is RS7's second form.
- CE13: `_check.js` exports the six names; `check-node.js` defines none of `checkOf`, `findingOf`, `builtAtOf` and `checkOrder`, and requires `_check.js`.
- CE14: in a child, `_check.js`'s `checkOf` on one JSON Schema node whose json changes between calls: the second check follows the new schema. After 40 other schemas, the first gives the same check again.
- CE15: in a child over the seed, `schemaNodesOf` for pair's header gives A and B; for box's, its one keyed `JSONSchema` node (not the unlabelled one, not the one keyed `{}`); for crate's, none; for pair and box together, each pair once.

### `test/operations/graph/loops-sweep.test.js` (SW24 changed, SW33 new)

- SW24: `READERS`' entry for `_walk.js` lists `graph check-elements`.
- SW33: `graph check-elements` of Robin's concepts over the loop answers inside its time, each key once, Robin asked twice under bird; and cat with Tom and Felix, since Robin's concepts have no JSON Schema in the loop seed and a check must run over a loop.
- SW24 also asks that each operation `READERS` lists has a declaration file, so the missing read fails it today.

### `test/operations/catalog-counts.test.js` and `test/tapestry-explorer-wiring.test.js`

- The catalog's §1 holds a row for `graph check-elements` (CC7's list).
- S4: an Explorer file names `/api/tapestry/graph/check-elements`.

### `test/tapestry-explorer-concept-lib.test.js` (CC16 to CC21 new)

- CC16: `cellCheck`: one check; fails before passes, whichever comes first; unchecked before passes; the first of two fails; the checks of another concept left out; null with none.
- CC17: `markRank`.
- CC18: `markCounts`: every row under `all`; a row with no mark under `all` alone.
- CC19: `nextBatch`: the rows on screen first, then the rest in name order; nothing asked twice; at most `size`; empty when every key is asked.
- CC20: `stripLine`: X37 when no mark arrived; X38 with `{ m, n }` when some did.
- CC21: WORDS holds CP3, X37, X38, X103, X105, X106, X110, X111 and X243 equal to their rows.

### `test/tapestry-explorer-marks.test.js` (MK, new)

The concept page mounted at `/explorer/concept/{key}/elements`, through story 3's stand-in router, with a fake that answers the page read, `list-elements` with `sets`, and `check-elements` by its keys, and lets a test hold, fail or refuse any `check-elements` request. Its concepts copy the story's figures: dog (Rover, passes), graph (284 elements: 5 pass and 279 fail, the first in fails-first order "concept graph for the concept of class threads", one failing with RS7's second form and one with five reasons), a concept of 1,082 elements, a concept with a row that could not be checked (RS10) and one whose JSON Schema can't be used (RS11), pair with two JSON Schema nodes, a concept with no JSON Schema, and one with no element.

- MK1: dog: CP3 with **dog**; the headings read X102's three strings, the third with **dog**; the third sort button's accessible name is AN3's with "Checked against the JSON Schema of dog"; Rover's cell holds "Passes" alone.
- MK2: graph's cells: a Fails with its first reason and X106 ("and 4 more reasons"), no line while closed; pressed, every reason with its lines where `linesOf` puts them, and "Show less"; pressed again, closed. A one-more-reason Fails reads "and 1 more reason". A Could not be checked shows its reason and its line. An RS8 reason carries "Show details".
- MK3: each cell's first reason, as text, equals `sentenceOf(reasonsOf(cellCheck(entry.checks, concept), entry, WORDS)[0], WORDS)` for the entry the fake gave, and its mark that check's: RS7's second form included.
- MK4: once every mark is in, the choices read "All 284", "Passes 5", "Fails 279", "Could not be checked 0", the last unusable; the concept of 1,082 reads "All 1,082"; dog reads All 1, Passes 1, Fails 0, Could not be checked 0.
- MK5: Fails lists 279 rows over 12 pages and writes `choice=fails`; the marks sort reads "Sort", then "Fails first" (`aria-sort` ascending), then "Passes first", writing `sort=marks` and `dir`; within a mark the rows keep name order; graph's fails first opens on "concept graph for the concept of class threads" and ends on the five passes; a row with no mark comes last both ways.
- MK6: while the marks arrive: "Checking…" in each waiting cell, as plain text; the status region reads X111 with the rows on screen that wait; "All 284" and "Checked {m} of {n}" with the marks so far; the three mark choices and the marks sort `aria-disabled`, described by the one `explorer-sr-only` element reading X105; pressing them changes nothing; X105 is no visible text.
- MK7: an address with `choice=fails&sort=marks` opened while the marks arrive: the rows in name order under X77, the Fails choice pressed, no page written; once every mark is in, the 279 fails, fails first.
- MK8: a request fails after others answered: the rows stay, the marks that arrived stay, the rest read "No mark"; the strip holds X36, X38 with the rows with no mark and every row, and "Try again"; with no mark arrived, X37; the mark choices unusable, the sort usable; "Try again" asks again for the keys with no answer alone, and once they land the strip goes and the counts show.
- MK9: an address with `choice=fails` when the marks fail settles to `all`, with replace.
- MK10: a concept with no JSON Schema: X110 in CP3's place, two headings, no choice row, no strip, and one request, after which no request goes out; an address with `choice=fails&sort=marks` settles away, with replace.
- MK11: pair: Twin, passing A and failing B, reads "Fails" with B's first reason; Duo, failing both, reads A's; Solo, passing both, reads "Passes" (the worst mark, from the first row that carries it, Decision 6).
- MK12: the requests: each `concept`, then `nodes` for each key, then `pov=everyone`; at most 100 keys; the first request's keys start with the rows on screen; at most three open at once; every row's key asked once; moving, while the marks arrive, to the first page from page 20 on whose keys none has been asked makes the next request start with that page's rows. (Three requests of 100 already cover rows 1 to 300, so a page under 13 would hold no key left to ask.)
- MK13: dog, with one element, sends one request, for Rover; a concept with no element sends none (X107 and X108 as before). The first half makes the test fail today.
- MK14: 401 or 403 on a `check-elements` request goes to the gate.
- MK15: leaving for another concept while a request is held: its late answer paints nothing on the new concept's table.
- MK16: the page's files exist; `ValidationNodes.jsx` exports `Reason`; `explorer.css` defines `.explorer-sr-only`.

### `test/tapestry-explorer-concept.test.js` (CG29 new)

- CG29: with the fake's default answer (no JSON Schema), the Elements table shows X110, two headings, no choice row and no strip, and the page sends one `check-elements` request.

## Edge cases

- A key asked twice in one request (CE5).
- A word whose wanted concept is no concept of it (CE6, stray).
- A schema that changes between two requests (CE14).
- A row with no mark after a failure: last in either sort order, under All alone (MK5, MK8; CC18).
- A choice whose count is 0 cannot be pressed (MK4).

## Left to review

- **X111 with one word.** The words file gives X111 one form, "Checking {n} words…", so one waiting row reads "Checking 1 words…". The tests take the one form. A words gap for the book's close, beside X106's accessible name.
- **Decision 4's "and away from the marks sort" after a failure.** MK9 pins the choice settling to `all`; whether a marks sort in the address also settles after a failure is not pinned (the sort stays usable then).
- **Where "Checked {m} of {n}" stands after a failure.** Not pinned, as X111's region is not.
- **MK7's "no page written".** A table held while the marks arrive shows every row, so it never has fewer pages than the address asks; the check can catch nothing in practice.

- **The figures on the owner's instance.** dog, custom nip 11, physics glossary entry and graph (284: 5 and 279), and the first fails-first row of graph, read on the owner's instance at review, read only, on the owner's yes.
- **X111's `{n}` after a failure.** The status region is empty then, as the strip says it all. MK8 does not pin the region's words after a failure.
- **The order of the keys after the rows on screen.** MK12 pins the rows on screen first and every key once; the rest's order is `nextBatch`'s, pinned in CC19 alone.
- **A Fails cell's line while closed.** The design guide says a Fails cell carries no line; MK2 pins it closed, and opened by `linesOf`.

## Manual checks

- **Browser run,** every read answered by a fake, in Light and in Dark, at full width and at 760 px: the Elements table of graph with its marks arriving, every mark in, a Fails opened, the filter on Fails, the marks sort both ways, the strip after a failure, and a concept with no JSON Schema.
- **Decision 8's measure,** at Implementation, with the owner's yes before any setup.

## Test infrastructure

- Test framework: Node's built-in runner through the gate engine. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
- Firmware state: none. No concept definition changes.
- Fixtures: `test/helpers/marksGraph.js` (new), which also exports `schemaConcepts(state)` and `elementsOf(state, key)` for CE12; `wordGraph.js`, `graphFake.js`, `graphOpsSuite.js`, `operationsCatalog.js` and `jsxRender.js` as before.
- The CE runs pass the harness `firmwareList: false` (its installed-firmware list would be one more element of word, tapestry and graph, which CE12's walk does not ask for) and `engine: 'cypher'`.
- Registry: `test/registry.js` gains `tapestry-explorer-marks.test.js`; `operations.test.js` finds `check-elements.test.js`.

## How to run

On CI, the gate runs every suite. On this Mac, never `npm test`: its local instance is the owner's agent memory. Run the suites alone through the safe wrapper, with `curl` and `docker` stubbed first on `PATH` and every endpoint pointed at a dead port.

The suites of this plan, with the guards, in one run through the gate engine:

```
node -e "require('./test/helpers/gateRunner').runGate({ label: 'explorer-7', suites: ['operations/graph/check-elements.test.js','operations/graph/check-node.test.js','operations/graph/list-validation-nodes.test.js','operations/graph/loops-sweep.test.js','operations/catalog-counts.test.js','operations/graph/list-elements.test.js','tapestry-explorer-concept-lib.test.js','tapestry-explorer-marks.test.js','tapestry-explorer-concept.test.js','tapestry-explorer-wiring.test.js','tapestry-explorer-lib.test.js','tapestry-explorer-table-lib.test.js','tapestry-explorer-table.test.js','tapestry-explorer-word-lib.test.js','tapestry-explorer-word.test.js'].map((file) => ({ file })) })"
```

## Verification

The new tests fail with the current code, each for the reason the plan names. Confirmed on 2026-12-12, on branch `A11.6-failing-words-of-a-concept` at `77a784569` with this plan's changes on top, through the gate engine with `curl` and `docker` stubbed first on `PATH`, a dead conf and every endpoint on a dead port (the worktree's `tmp/explorer-7/gate/safe-run.sh`). No output line came from a stub.

```
check-elements               0 passed, 15 failed  CE1 to CE12: check-elements.js does not exist (Decision 2);
                                                  CE13, CE14: _check.js does not exist (Decision 1);
                                                  CE15: _word.js exports no schemaNodesOf (Decision 1)
loops-sweep                  32 passed, 2 failed  SW24: graph check-elements is listed and has no declaration;
                                                  SW33: the route answers 404
catalog-counts               14 passed, 1 failed  CC7: §1 Graph reads has no row for check-elements
tapestry-explorer-concept-lib 24 passed, 6 failed CC16 to CC20: explorerConcept.js exports no cellCheck, markRank,
                                                  markCounts, nextBatch or stripLine (Decision 5);
                                                  CC21: WORDS holds none of CP3, X37, X38, X103, X105, X106, X110,
                                                  X111, X243 (Decision 7)
tapestry-explorer-marks      0 passed, 16 failed  MK1: no explorer-table-head holding CP3 (Decision 4); MK2 to
                                                  MK12, MK14, MK15: the rows render, and no check-elements request
                                                  goes out (Decision 3); MK13: dog sends no request; MK16: no
                                                  useMarks.js, no MarkCell.jsx, no Reason export, no .explorer-sr-only
tapestry-explorer-concept    27 passed, 2 failed  CG11: no check-elements read among the reads the page sends;
                                                  CG29: no check-elements request (Decision 3)
tapestry-explorer-wiring     10 passed, 1 failed  S4: no Explorer file names /api/tapestry/graph/check-elements

Guards, unchanged: check-node 21/0, list-validation-nodes 11/0, list-elements 30/0, tapestry-explorer-lib 8/0,
tapestry-explorer-table-lib 25/0, tapestry-explorer-table 20/0, tapestry-explorer-word-lib 27/0,
tapestry-explorer-word 18/0

Overall: 267 passed, 43 failed, 0 skipped across 15 suites
```

Gate run `20261212T182120Z-31808-05e7`; the log is the worktree's `tmp/explorer-7/gate/red.log`, copied to the main checkout's `tmp/` before the worktree goes.

**How far the red run reaches.** CE1 to CE12 and MK2 to MK15 stop at their first check, the missing read or request, so their later checks first run at Implementation. Each Tester checked them against a throwaway build, kept outside the repository and deleted:

- **The read.** A throwaway `check-elements.js`, `_check.js` and `schemaNodesOf` passed check-elements 15 of 15, with check-node, list-validation-nodes, loops-sweep (SW24 and SW33) and catalog-counts all passing. A build without the extra checks failed CE6 and CE12; a compile cache keyed by the node instead of the schema text failed CE14. The seed's added hand answers agree with ajv 8.18.0 (`{ allErrors: true, strict: false }`) in keyword, path, schema path, params, `holds`, `wants` and order, and `check-node` and `list-elements` through the harness agree with every hand answer and all 21 concepts with a JSON Schema.
- **The pure module.** A throwaway copy of the five functions passed concept-lib 30 of 30. Fifteen planted wrong versions (unchecked ranked before fails, the last fail taken, `size + 1` keys, a key sent twice, `m` and `n` swapped among them) each failed only the test aimed at it.
- **The page.** A throwaway hook, cell and table passed marks 16 of 16, concept 29 of 29, table 20 of 20 and word 18 of 18. Of 34 planted breaks, 33 were caught; the one missed changed nothing in that build, and its real form fails MK10. Three planted against CG11 and CG29 were caught.

**At Implementation (2026-12-12).** The 15 suites pass with the build, through the same wrapper, no line from a stub: 310 passed, 0 failed, 0 skipped (gate run `20261212T185142Z-5723-e462`, log `tmp/explorer-7/gate/impl.log`). No test changed at Implementation. Every operation suite passes with `conceptsOf` as ADR Amendment 2 gives it: 3,543 passed, 0 failed, 20 skipped (the three live suites) across 223 suites (`20261212T184214Z-82827-3e4d`). Every Explorer suite and the other suites that name a touched file pass (`20261212T185220Z-13117-4f73`), except `safe-to-merge-check`, whose script calls `curl` against its own loopback fake: the wrapper's stub refuses it, so the fake sees no request. It reads none of this story's files. The browser run and Decision 8's figures are in the story's Deviations and ADR Amendment 2.
