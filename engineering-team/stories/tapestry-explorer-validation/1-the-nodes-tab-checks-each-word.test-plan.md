# Test Plan: Story 1 of tapestry-explorer-validation: The Nodes tab checks each word

**Story:** `engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md` (with Amendment 1, written at this phase)
**Date:** 2026-12-19

Every suite here is stack-free, as the Explorer's suites are.
- **The operations** run through `test/helpers/operationsHarness.js` over hand-built graphs. Every statement goes to `test/helpers/cypherEngine.js` (`graphFake { engine: 'cypher' }`), and each run has a Tapestry LMDB of its own under the child's folder (`graphOpsSuite.js`'s `childEnv`).
- **The pure modules** run under node.
- **The page** renders through `test/helpers/jsxRender.js` with story 3's stand-in router, and a fake answers every request.

No test reads a live graph, sends a request off the machine, or writes into the repository. No figure from the owner's instance is pinned as a count the code must find. The page fixtures copy the shapes of the story's check figures, and the review confirms the figures on the owner's instance.

## Names this plan fixes

The ADR names the modules and sketches their functions. The tests need exact names and shapes, so this plan fixes the ones below, and the Implementer builds to them. Amendment 1 of the ADR records the five that go past its decisions.

### The read `graph list-words` (ADR Decision 1)

- `kind: 'read'`, `access: 'owner-and-admins'`, a GET route at `/api/tapestry/graph/list-words`. The command is `tapestry graph list-words [--limit <n>] [--cursor <c>] [--pov <pov>]`.
- **Inputs,** and no other: `limit` (`R.LIMIT_INPUT`), `cursor` (`R.CURSOR_INPUT`), `pov` (`R.POV_INPUT`).
- **Refusals:**
  - `invalid-input` (400) naming `limit` for 0 or 201;
  - `invalid-cursor` (400) naming `cursor`, for a cursor this read did not give: one from `graph list-elements`, one from another point of view, and text that does not parse;
  - `unknown-input` (400);
  - `unknown-pov` (400);
  - 401 and 403 from the route.
- **The answer** is `{ pov, total, words, cursor }`, in that key set.
  - `pov` is `R.POV`.
  - `total` is every word from that point of view, the same on every page.
  - `words` is a list of `{ tapestryKey }`, ascending by tapestryKey.
  - `cursor` is null on the last page.
- **A word** is a row `graph list-nodes` answers with the kind `word`, from the same point of view (ADR Decision 1).
  - The two reads agree on every node of every seed here: the words of `list-words` are exactly the rows of kind `word` across every page of `list-nodes`.
  - With `words=false`, `list-nodes` lists exactly the other rows.
- **Its statements:** the same number for 3 words as for 30, all reads. It writes nothing, and its file holds no 64-character hex.

### The read `graph check-nodes` (ADR Decision 2)

- `kind: 'read'`, `access: 'owner-and-admins'`, a GET route at `/api/tapestry/graph/check-nodes`. The command is `tapestry graph check-nodes --nodes <key> [--nodes <key> …] [--pov <pov>]`.
- **Inputs,** and no other:
  - `nodes`: required, an array of `KEY_PATTERN` strings, `minItems: 1`, `maxItems: 100`, one query value each, as `check-elements`' `nodes`;
  - `pov`: `R.POV_INPUT`.
- **Refusals:**
  - `missing-input` (400) naming `nodes`;
  - `invalid-input` (400) naming `nodes`, for a key that is no tapestryKey and for 101 keys;
  - `unknown-input` (400);
  - `unknown-pov` (400);
  - 401 and 403 from the route.
- **The answer** is `{ pov, entries }`, in that key set.
  - `pov` is `R.POV`.
  - `entries` holds one entry for each distinct key of `nodes`, in the order first asked.
  - Each entry is `{ node, word, row, built, builtAt, json, checks }`, in that key set.
- **An entry that is no word** (`word: false`) reads `row: null`, `built: false`, `builtAt: null`, `json: null`, `checks: []`. That covers:
  - a key no node has;
  - a change entry, a tag node, a person node (a concept's class thread may reach it), a placeholder;
  - a node no concept reaches.
- **An entry that is a word** (`word: true`):
  - `row` equals the row `graph list-nodes` gives that key from the same point of view, field for field: R.NODE's five facts, `labels`, `kind` `'word'`, `workedOutName`, `concepts` in B11's order, `description`.
  - `built`, `builtAt` and `json` equal `graph check-node`'s for that key.
  - `checks` holds exactly `check-node`'s checks, as a set of (JSON Schema node, concept) pairs, each check equal to `check-node`'s for that pair. They come **in the card's order**: the order of `graph list-validation-nodes`' `validationNodes` for that key, matched by (`tapestryKey`, `concept.tapestryKey`).
- **The point of view** decides nothing in the entries: `owner`, no `pov` and the owner's own hex answer the same entries as `everyone`. `POV_INPUT` refuses `house` (`invalid-input`), and another hex is `unknown-pov`.
- **Its statements:** at most six for one call, the same number for 3 keys as for 100, all reads. The store and the graph are unchanged after every call, nothing is signed, and its file holds no 64-character hex.

### `graph list-nodes`' new input (ADR Decision 3)

- `words`: `{ type: 'boolean', default: true }`.
- **`words=false`:** every row of the kind `word` leaves `total`, `matched` and the page, and nothing else changes: the order, the offset's clamp, the bound, `held` and `listed` are as before. `words=true`, or no `words`, answers exactly what the read answers today.
- **On the command line:** `tapestry graph list-nodes --words=false` sends it.

### The shared server module (ADR Decision 5)

- `src/operations/catalog/graph/_nodeRows.js` is new.
- `list-nodes.js`, `list-words.js` and `check-nodes.js` each take something from `./_nodeRows`.
- **One source for the reads' inputs:** `PLACEHOLDER` comes from `../../brain-rules/r1`, `conceptsOf` from `./_walk`, `placementGraph` and `conceptOrder` from `./_conceptParts`, and `checkOf` from `./_check`. Each is taken in `list-nodes.js` or `_nodeRows.js` (for the first four) or in `check-nodes.js` (for `checkOf`), and no file defines its own.
- **The words have one source:** W7 and MONTHS still come from `src/lib/explorerWords.js`.

### The pure modules (ADR Decision 6, Amendment 1)

**`src/lib/explorerNodes.js`**, still plain CommonJS with no `require` (NL16):
- `SPEC` is `{ choices: ['all', 'passes', 'fails', 'unchecked'], sorts: ['name', 'labels', 'marks'], labels }`, `labels` as before.
- `requestOf(view, opts)`, with `opts` optional, `{ held, words }`:
  - with no `opts`, today's request for every view NL15 reads;
  - `view.sort === 'marks'` asks for `sort=name`, the view's `dir` kept, with or without `opts`;
  - `held: true` asks for `sort=name&dir=asc`, whatever the view's sort and dir;
  - `words: false` adds `words=false`, and no `opts` or `words: true` adds no `words`.
  - The choice is never sent.

**`src/lib/explorerNodeMarks.js`** (new; plain CommonJS that requires only `./explorerWord`, `./explorerWords`, `./explorerConcept` and `./explorerNodes`; behind `@tapestry/explorerNodeMarks`). `entries` is a Map from tapestryKey to a `check-nodes` entry.
- **`nodeCell(entry, WORDS)`** → `{ mark, reasons, lines }`, or null for no entry, an entry with `word: false`, or a word with no check.
  - `mark` is `'fails'` when any check fails, else `'unchecked'` when any could not be checked, else `'passes'`.
  - For `fails`: `reasons` is the concatenation, in the entry's order, of `explorerWord.js`'s `reasonsOf(check, entry, WORDS)` for each failing check; `lines` the concatenation of `linesOf` over each of those checks' reasons.
  - For `unchecked`: the first unchecked check's `reasonsOf` and `linesOf`.
  - For `passes`: `[]` and `[]`.
- **`markOfEntry(entry)`** → `nodeCell`'s mark, or null.
- **`markCountsOf(entries)`** → `{ passes, fails, unchecked }` over the entries whose mark is not null.
- **`markPage(entries, view, all)`** → `{ rows, total, matched, offset }`, `rows` the rows (`entry.row`) of one page of 25. `all` is the count `list-nodes` gives for the view's labels with no filter, or null (Amendment 1, point 6). It works in five steps:
  1. **The choice:** the word entries whose mark is the view's choice.
  2. **The labels:** those whose `row.labels` hold any of `view.labels` (none asked: all). `total` is `all` when it is a number, else the count of every word entry (any mark, no mark included) carrying the labels.
  3. **The filter:** those whose shown name holds `view.filter`, without case. The shown name is the `row.name` that is a non-empty string, else the non-empty `workedOutName`, else none, and a row with no shown name matches only an empty filter. Their count is `matched`.
  4. **The order.** `sort` is `name`, `labels`, or `marks`.
     - `name` is list-nodes' order for these rows:
       - first the rows with a name, by the name lowercased, then as written, then tapestryKey, all three reversed by `dir: 'desc'`;
       - then the rows with none, by tapestryKey, reversed by `dir: 'desc'`.
     - `labels`: the labels other than TapestryNode joined with a space, lowercased, then as written, both reversed by `dir: 'desc'`, ties in the name order A to Z.
     - `marks`: the name order A to Z.
  5. **The page:** `offset = (page − 1) × 25`, and an offset at or past `matched` gives the last page (offset 0 when `matched` is 0).
- **`stitchPage(view, entries, tailAnswer)`** → `{ words, tail, paged }`. Its inputs are a view whose sort is `marks`, and a `list-nodes` answer (`words=false`) or null.
  - **The words:** the word entries' rows that pass the labels and the filter (as `markPage`'s steps 2 and 3, the choice ignored). They are ordered by `markRank` (Fails, Could not be checked, Passes; `dir: 'desc'` reverses the ranks), then the name order A to Z.
    - A word with no mark comes after every marked word, either way.
    - `W` is their count, and `Wt` the count before the filter.
  - **The page and the tail.** `o = (page − 1) × 25`.
    - When `tailAnswer` is given, `T = tailAnswer.matched` (0 when null or `listed` is false).
    - When `o ≥ W + T` and `o > 0`, the page is clamped to the last one: `o = 25 × floor((W + T − 1) / 25)`.
    - `k = max(0, min(25, W − o))`.
    - `tail = { offset: max(0, o − W), limit: max(1, 25 − k) }`.
  - **`paged`** is null when `tailAnswer` is null, or when its `offset` is not `tail.offset` and its `matched` is above 0. Otherwise it is `{ rows, total, matched, offset: o }`:
    - `rows` is the words from `o` to `o + k`, then `tailAnswer.nodes`' first `25 − k`;
    - `total = Wt + tailAnswer.total` and `matched = W + tailAnswer.matched`;
    - with `listed: false`, or a null `total` or `matched`, the tail adds 0 to each and no rows.
  - **`words`** is the ordered words, all of them.

### The words (ADR Decision 7)

`WORDS.VN1`, `WORDS.VN2` and `WORDS.VN3` are strings. Each equals the story's string marked *(new words)* in its order: the column heading, the button, the strip line. The suites read them from the story file at run time, from each `"…"` before a *(new words)* mark. Each one also stands in `test/tapestry-explorer-lib.test.js` W2's `GAPS`, derived the same way.

### The page (ADR Decision 4, Amendment 1)

- **Files:** `ui/src/pages/explorer/useNodeMarks.js` is new. `MarkCell.jsx` takes a `cell` prop, and the Elements table's cells don't change (`test/tapestry-explorer-marks.test.js` is the guard).
- **The column.** The fifth heading reads VN1, after X168's four.
  - A word's fifth cell is a `MarkCell` from `nodeCell`. "Checking…" (X104's first string) shows until its entry arrives, and "No mark" (X39) after a failed request or for an entry with `word: false`.
  - The fifth cell of any other row holds no text.
  - The heading has no sort button until every word is checked.
- **The page in view.** Each time the rows on screen change, one `GET /api/tapestry/graph/check-nodes` goes out. It carries one `nodes` value for each word row on screen with no entry and none on its way, in row order (at most 25), and `pov=everyone`, and nothing else. A page with no such row sends none.
- **"Check every word"** is a button whose text is VN2, in the table card's head beside the label buttons.
  - **Pressed,** it drops every entry, then reads `GET /api/tapestry/graph/list-words` with `limit=200` and `pov=everyone`, then with each page's `cursor` until the cursor is null.
  - **It checks** with `check-nodes` requests of at most 100 keys: the keys on screen first, then the listed keys in list order. Each key is asked once, and at most three requests are on their way at once.
  - **While it runs,** the button has `disabled` or `aria-disabled="true"`, a press sends nothing, and X104's second string stands beside it: `{m}` the listed words answered, `{n}` the first answer's `total`, both written with commas.
  - **When it ends,** the three-request limit applies to the page-in-view request and the full check together.
- **The choices.** Once every listed word is answered, X103's four choice buttons stand in the card's head: `all`, `passes`, `fails`, `unchecked`.
  - "All {n}" is the count `list-nodes` gives for no labels. It shows no count when that read answers `listed: false`.
  - Each mark choice counts `markCountsOf(entries)`.
  - A choice whose count is 0 cannot be pressed.
  - The view's `choice` is written into the address as `explorerTable.js` writes it (`?choice=fails`).
- **The marks sort.** Once every word is checked, the fifth heading carries a sort button.
  - It reads "Sort" (X78) until pressed, then X243's "Fails first" (`dir=asc`) or "Passes first" (`dir=desc`).
  - Its accessible name is AN3 with VN1.
  - It writes `sort=marks` and `dir` into the address.
- **The three page sources** (ADR Decision 4):
  - **Server:** today's `list-nodes` read.
  - **Marks:** a mark choice lists `markPage`'s rows, and sends no `list-nodes` read for them. Its only `list-nodes` reads are count reads (`limit=1`, no filter, no `words`, `pov=everyone`): one with the view's labels, for `markPage`'s `all`, the `{n}` of its total line (Amendment 1, point 6), and one with no labels, for "All {n}" (Decision 4; review round 1, Non-blocking 1). With no label pressed they are one read.
  - **Stitched:** "All" with the marks sort lists `stitchPage`'s rows. It sends `list-nodes` with `words=false`, `sort=name`, `dir=asc`, the view's labels and filter, and `stitchPage`'s `offset` and `limit`.
- **An address with a mark choice or `sort=marks`** starts the full check on mount.
  - Until it ends, the rows are the name order's (`requestOf` with `held: true`) under X77, no choice row shows, and the address is kept (Amendment 1, point 7).
- **The strips** use `FailurePanel`'s strip form (`role="alert"`, class `explorer-strip`), as story 7's do.
  - **The page request fails:** X36, X37 and a "Try again" (X33) that asks again for the shown word keys with no entry.
  - **The full check fails:** X36, VN3 filled with `{m}` (the listed words with no entry) and `{n}` (the listed words), and a "Try again" that asks only for the keys with no entry.
  - **After a full failure** the view settles to `all` and leaves `sort=marks`, with `replace`. No choice and no marks sort shows.
- **Leaving the Nodes tab** and coming back shows the button with no choices, and asks again for the page in view.

## The seeds

- **The Nodes seed:** `test/helpers/nodesTableGraph.js`'s `seedNodes()`, unchanged. Its words are rover, lonely and unnamed-word, and its other rows cover every other kind.
  - The suites add to its state through `test/helpers/nodeMarksSeeds.js` (new), never by changing the helper:
    - a word by `PEERS.nouser`, in dog's superset, which the owner's point of view leaves out;
    - the order words, named for the order: `Zebra`, `zebra`, `Apple`, two named `apple`, two with no name, and one more word carrying the label `ScoreCard` (`mango` in CN11, `Banana` in VL7).
  - Each added node has a `keyOf`-style fixed key, so the order by key is the same on every run.
- **The marks seed:** `test/helpers/marksGraph.js`'s `seedMarks()`, unchanged, with its store entries. Its words have every check outcome. Spot has four concepts, whose card order (irish setter, dog, animal, word) is not `check-node`'s (animal, dog, irish setter, word). Twin has two JSON Schema nodes ordered by name. The seed also has a word with no Tapestry JSON, one whose store entry can't be decoded (`spoil`), one whose schema can't be used, the loop chicken, a change entry, a tag node, and a set no concept reaches.
  - **Its list items carry no `created_at`,** so R1's placeholder test would make every one a placeholder and no row a word. `nodeMarksSeeds.js`'s `marksAsWords()` gives every NostrEvent node a `created_at` (24 words then), and adds a NostrUser that animal's superset reaches and a placeholder that dog's header references, for CN3 and LW3.
- **The large graph:** `seedNodes({ tapestryNodes: 50001 })`, as LN23 uses.

## The earlier stories' suites

Phase 3 owns these changes. Each is listed with what moves and why.

- **`test/operations/graph/list-nodes.test.js`:**
  - **LN1 changed:** its inputs are eight, `words` among them, with the schema above, and /docs lists eight.
  - **LN19 changed:** the one-source checks read `list-nodes.js` and `_nodeRows.js` together, and `list-nodes.js` takes something from `./_nodeRows`.
  - LN29 to LN34 are new (below).
- **`test/tapestry-explorer-nodes-lib.test.js` NL4:** `SPEC` is the new one.
- **`test/tapestry-explorer-nodes.test.js`:**
  - **NP4:** the headings read X168's four, then VN1, and the fifth carries no sort button.
  - **The fake** serves `check-nodes` with each key a word whose one check passes, and `list-words` with the hand words. Before, any other address failed `withPage`'s unknown-address check, and the page now sends `check-nodes`.
- **`test/tapestry-explorer-lib.test.js` W2:** `GAPS` gains VN1, VN2 and VN3, each derived from the story file.
- **`test/tapestry-explorer-wiring.test.js`:**
  - **S2:** the aliases gain `explorerNodeMarks`.
  - **S4:** the addresses gain `/api/tapestry/graph/list-words` and `/api/tapestry/graph/check-nodes`.
- **`test/operations/catalog-counts.test.js`:** `GUARDED` gains `list-words` and `check-nodes`, so CC7 checks their catalog rows.
- **`test/registry.js`:** registers the two new page suites after `tapestry-explorer-nodes.test.js`. The operation suites are found by `operations.test.js` (T1).

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1 The column and a word's mark | NV1, NV2, NV3, NV26, VL3, VL4, CN4, CN5 | validation, validation-lib, check-nodes | page, unit, integration |
| AC2 The page in view | NV4, NV5, NV6, NV7, NV27, NV30, NV32, NV33, NV34, CN3 | validation, check-nodes | page, integration |
| AC3 "Check every word" | NV8, NV9, NV10, NV11, NV24, NV28, NV29, NV31, LW2 to LW8, VL5 | validation, list-words, validation-lib | page, integration, unit |
| AC4 The filter by mark and the sort | NV12 to NV16, NV22, NV23, NV24, NV31, NV35, NV36, VL6 to VL9, CN11, LN29 to LN34 | validation, validation-lib, check-nodes, list-nodes | page, unit, integration |
| AC5 When "Check every word" fails | NV17, NV18, NV25; Light and Dark through T8 | validation; `tapestry-explorer-tokens.test.js` | page; existing guard |

### The ADR's seams with no criterion of their own

- **The reads' declarations, refusals, commands and catalog rows:** LW1, LW9, LW10, CN1, CN7, CN9, CN10.
- **The reads only read, and their statements:** LW8, CN8.
- **One source:** LW11, CN10, LN19.
- **The words:** VL1.
- **The large graph:** LW7, LN33, NV19.

## The tests by file

### `test/operations/graph/list-words.test.js` (LW, new)

- **LW1:** listed for an admin as a GET read for the owner and admins at its route, as `tapestry graph list-words`.
  - Its inputs are exactly `cursor`, `limit` and `pov`, each reads.js's, and its refusals are those above.
  - /docs lists the three.
  - Its answer's `pov` is `R.POV`.
- **LW2:** on the Nodes seed, from everyone, the words are rover, lonely and unnamed-word, in key order: each once, each `{ tapestryKey }` alone, `total` 3.
  - The answer's key set is `{ cursor, pov, total, words }`, and `cursor` is null.
- **LW3: the two reads partition the graph.** On the Nodes seed and on the marks seed, every page of `list-nodes` is read in the same run.
  - The keys of `list-words` are exactly its rows of kind `word`.
  - The keys of `list-nodes` with `words=false` are exactly the rest.
  - The two lists share no key, and together they hold every row.
  - On the marks seed this covers:
    - dog header, a header that is an element of concept header, is a word;
    - the NostrUser that animal's superset reaches is not a word;
    - chicken, in a loop, is listed once;
    - the change entry, the tag node and the orphan set are not words.
- **LW4: paging by cursor.** Each limit pages every word once, in key order, with `total` the same on every page and the cursor null on the last page only:
  - `limit=1` gives one word a page;
  - `limit=2` gives a page of two, then one;
  - `limit=200` gives one page.
- **LW5:** `invalid-cursor` naming `cursor` for:
  - a cursor of `graph list-elements`;
  - a `list-words` cursor taken from the owner's point of view and passed with `pov=everyone`;
  - `nope`.
- **LW6: the point of view.** With the peer's word added:
  - from the owner (`pov=owner`, and `pov` left out, as LN15 asks) it is left out of `words` and `total`;
  - from everyone it is in.
  - `pov` is echoed, and an admin's hex is `unknown-pov`.
- **LW7: a graph with no concept word** (`seedNodes({ word: false })`): lonely is no word, while rover and unnamed-word are, because a word is any concept's element.
  - **The large graph:** the words are the three, `total` 3, an answer of 200, and the 50,001 plain person nodes are none of them.
- **LW8: it only reads.** Every answer validates against the declared result.
  - Every statement is a read: the graph and the store are as they were, and nothing is signed.
  - **The statement count** is the same for the Nodes seed (3 words) as for the Nodes seed with 30 words added to dog's superset.
- **LW9: the command.** `graph list-words --limit 2 --pov everyone` prints the route's body.
  - Its refusal (`--limit 0`) exits 1 and prints the route's.
- **LW10: the catalog.** Its §1 row cites ADR tapestry-explorer-validation/0001, and "At a glance" counts it among the graph reads (`OC.countedProblems`).
- **LW11: one source.** `list-words.js` takes something from `./_nodeRows` and holds no 64-character hex.

### `test/operations/graph/check-nodes.test.js` (CN, new)

- **CN1:** listed for an admin as a GET read for the owner and admins at its route, as `tapestry graph check-nodes`.
  - Its inputs are exactly `nodes` and `pov`: `nodes` with check-elements' `nodes` schema, `pov` reads.js's. Its refusals are those above.
  - /docs lists the two.
- **CN2: the answer's shape.** Its key set, each entry's, and each check as `check-node`'s `CHECK`.
  - A word's `row` has exactly list-nodes' row keys.
  - Every answer validates against the declared result.
- **CN3: an entry for each key asked.** Keys asked, a repeat among them: rover, an unknown key, the change entry, rover again, the orphan set, the tag node, dog's header (an element of concept header, so a word), a placeholder, a NostrUser a concept reaches.
  - One entry each, in the order first asked.
  - The keys that are no word have `word: false` and the empty fields.
- **CN4: the word page's facts, for every word of the marks seed.** The words come from `list-words` in the same run, and the expected value of each entry from that run's other reads:
  - `word` is true;
  - `row` is `list-nodes`' row;
  - `built`, `builtAt` and `json` are `check-node`'s;
  - `checks` are `check-node`'s, in `list-validation-nodes`' order;
  - `explorerWord.js`'s `reasonsOf` over each check gives what it gives over `check-node`'s same check.
- **CN5: the card's order, by hand.**
  - Spot's checks run irish setter, dog, animal, word: B11's order, not `check-node`'s.
  - Twin's run A, then B, by name, though B has the lower key.
  - lattice's run frame, then ontology, as its card shows them.
- **CN6: every key of the marks seed, 100 a request:** `word` is true exactly for the rows `list-nodes` gives the kind `word`.
- **CN7: the limits and refusals.**
  - 100 keys answer 200 with 100 entries.
  - 101 keys, a key that is no tapestryKey, and no `nodes` are refused, each naming `nodes`.
  - `node=` is `unknown-input`.
  - A hex `pov` that is no admin's is `unknown-pov`.
  - 401 and 403; an admin reads what the owner reads.
  - `owner`, no `pov` and the owner's hex give the same entries as `everyone`; `house` is `invalid-input` and an admin's hex `unknown-pov`.
- **CN8: its statements.** One call sends at most six statements, the same number for 3 keys as for 100, all reads.
  - The store's entries and the graph are the same after every call, and nothing signs.
- **CN9: the command and the catalog.**
  - `graph check-nodes --nodes <k> --nodes <k> --pov everyone` prints the route's body, both keys asked.
  - Its refusal exits 1 and prints the route's.
  - The catalog's §1 row cites ADR tapestry-explorer-validation/0001, and "At a glance" counts it.
- **CN10: one source.**
  - `check-nodes.js` takes `checkOf` from `./_check` and defines no `checkOf`, `findingOf` or `builtAtOf`.
  - It takes something from `./_nodeRows`, and declares `_check.js`'s `CHECK` as its checks' items.
  - It holds no 64-character hex.
- **CN11: a mark view lists words in list-nodes' order.** This runs over the Nodes seed with the order words added. Each `check-nodes` entry is given one passing check, by hand, so every word reads Passes. `explorerNodeMarks.js`'s `markPage`, with choice `passes`, lists the very rows, in the very order, that `list-nodes` lists once its rows of other kinds are dropped. It is checked for:
  - each sort, `name` and `labels`, and each direction;
  - the filter `apple`;
  - the label `ScoreCard`.

### `test/operations/graph/list-nodes.test.js` (LN1 and LN19 changed; LN29 to LN34 new)

- **LN29: `words=false` lists the rows of every other kind.** On each of five views, `total`, `matched` and the rows are the hand answer (`expected.query`) with the word rows taken out. The views:
  - no labels;
  - labels `ListItem`;
  - the filter `o`;
  - `sort=labels&dir=desc`;
  - from the owner.
- **LN30: the words input's default.** `words=true` and no `words` both answer exactly today's rows, totals and offset on the same five views.
- **LN31: paging with `words=false`.** Read across every page at a limit of 3, it gives each row once, in the order the hand answer gives. An offset past the end gives the last page.
- **LN32: a graph with no concept word.** `words=false` keeps lonely, now outside, and leaves out rover and unnamed-word.
- **LN33: the large graph.** `words=false` with no labels answers `listed: false` with `held` and `bound` as LN23's. With `labels=NostrEventTag` it answers LN24's rows.
- **LN34: the declaration and the command.**
  - `words=maybe` is `invalid-input` naming `words`.
  - The summary or the description says what `words` does.
  - `graph list-nodes --words=false --limit 3 --pov everyone` prints the route's body with no word row.

### `test/tapestry-explorer-validation-lib.test.js` (VL, new)

- **VL1: the words.** `WORDS.VN1`, `VN2` and `VN3` are the story's three new strings, read from the story file. `fill(WORDS.VN3, { m: '3', n: '3,036' })` gives the sentence with both filled.
- **VL2: the modules.**
  - `explorerNodeMarks.js` is plain CommonJS and requires only `./explorerWord`, `./explorerWords`, `./explorerConcept` and `./explorerNodes`.
  - It exports `nodeCell`, `markOfEntry`, `markCountsOf`, `markPage` and `stitchPage`.
  - `explorerNodes.js`' `SPEC` is the new one.
- **VL3: `nodeCell`.** The cases:
  - every check passes;
  - one failing check (RS2), giving its `reasonsOf` and `linesOf`;
  - two failing checks after a passing one, giving the first failing check's reasons, then the second's, with the lines joined in that order;
  - one unchecked check (RS11) and one passing;
  - one failing check and one unchecked, giving `fails` with the failing check's reasons only;
  - no checks, `word: false`, and no entry, each null.
  - **Each check's reasons are checked against `reasonsOf` over the same check and entry,** so the cell reads as the word page.
- **VL4: `markOfEntry` and `markCountsOf`.** `markOfEntry` follows `nodeCell`'s mark on VL3's cases. `markCountsOf` over a Map holding:
  - 3 failing entries, 2 unchecked and 4 passing;
  - an entry with `word: false`;
  - a word with no check.
  - The counts are `{ passes: 4, fails: 3, unchecked: 2 }`.
- **VL5: `requestOf` with `opts`.**
  - `sort=marks` asks for `sort=name`, the view's `dir` kept.
  - `held` asks for name A to Z.
  - `words: false` adds `words=false` alone.
  - The choice is never sent, and no `opts` keeps NL15's request.
- **VL6: `markPage`'s choice, labels and filter.**
  - A mark choice lists only its words; a word with no mark and an entry with `word: false` never show.
  - `total` counts the labels' rows, and `matched` the filter's. The filter matches the shown name without case, and a row with no shown name matches only `''`.
  - `ScoreCard` lists the one word carrying it.
- **VL7: `markPage`'s orders, by hand,** over the order words and three more (a header word, a label `Scorecard` equal to `ScoreCard` without case, and a label `Property`), 11 rows:
  - `name`, A to Z and Z to A: own names lowercased, then as written, then key; no name last both ways, by key reversed under `desc`;
  - `labels`, both ways, ties in name order A to Z;
  - `marks`: name order A to Z, both ways.
- **VL8: `markPage`'s paging.** 610 rows give 25 pages, the last holding 10 rows. Page 99 gives the last page, and 0 rows give offset 0.
- **VL9: `stitchPage`.** The case has W = 3,036 words, the tail's `matched` 26,672, 29,708 rows in all:
  - **the order:** Fails A to Z, then Passes A to Z, then a word with no mark; `desc` gives Passes, Could not be checked, Fails, then no mark, each A to Z;
  - **page 1:** 25 words, with the tail asked as `{ offset: 0, limit: 1 }`;
  - **page 122:** 11 words, then 14 rows of the tail at offset 0;
  - **page 123:** the tail at offset 14, limit 25;
  - **page 1,189:** the last, 8 rows;
  - **page 5,000:** clamped to page 1,189, with `paged` null until the tail at that page's offset arrives;
  - **a tail answer at another offset:** `paged` null;
  - **`listed: false`:** the words alone, `total` `Wt`, `matched` `W`;
  - **labels and a filter:** each applies to the words before `W` is counted.

### `test/tapestry-explorer-validation.test.js` (NV, new)

**The harness.** The Nodes suite's harness is copied, as each page suite copies story 3's. The fake answers five reads by kind, and a test can hold, fail or refuse any of them:
- `nodes` (`list-nodes`);
- `labels` (`list-labels`);
- `concepts` (`list-concepts`);
- `words` (`list-words`), in pages of 200 by cursor;
- `checks` (`check-nodes`).

**Its figures** copy the story's check figures:
- **Totals:** 29,708 nodes; 3,036 words, of which 2,426 pass and 610 fail; 26,672 other rows.
- **The words.** Its first page by name holds:
  - `"Stop asking me how to do it. You figure it out."` (Fails, RS4, no Tapestry JSON);
  - Rover (two passing checks, dog and word);
  - `core nodes graph for the concept of class threads` (three checks, two failing, RS2 each: `coreNodesGraph.slug` then `graph.graphType`);
  - `Adopt CTCs` (Fails);
  - `"Relative Histories" Formulation of Quantum Mechanics I: Introduction` (Passes, first by name among the passing words).
  - Each other word is a filler that fails or passes, named so that the name order puts it after these.
- **Other rows:** a tag node, a change entry, a person node, a placeholder and a node outside every concept, among the first rows.
- **Words** come from the story's string, read at run time. Every other string comes from the words file.

**The tests:**
- **NV1: the heading.** The headings read X168's four, then VN1. The fifth has no sort button before the full check.
- **NV2: the cells' contents,** for the first page, once its marks arrive:
  - Rover reads "Passes" alone;
  - "Stop asking…" reads "Fails" with RS4's sentence and no X106;
  - core nodes graph reads "Fails" with "The field coreNodesGraph.slug is missing." and "and 1 more reason".
  - Every other row's fifth cell holds no text.
- **NV3: the cell's toggle.** Pressed, core nodes graph's cell adds "The field graph.graphType is missing." with the lines `linesOf` gives, and the button reads "Show less". Pressed again, it closes.
  - **An answer giving one word an unchecked check (RS11):** the mark, the reason and its line.
  - **Every first reason** equals `reasonsOf` over the entry, the word page's, word for word.
- **NV4: the first request.** One `check-nodes` goes out on open: GET, the page's word keys in row order, `pov=everyone`.
  - The rows show before it answers, and each word's cell reads "Checking…" as plain text, never "Could not be checked".
- **NV5: when the rows change.** Going to page 2, pressing a label, typing in the filter box (after the pause) and sorting each send one request for the new rows' word keys that have no entry.
  - Back on page 1, nothing is sent.
  - A page of no words sends nothing.
- **NV6: a new visit.** Leaving for the Concepts tab and coming back asks again. A word whose answer changed between the two visits shows its new mark. The button shows with no choices.
- **NV7: the page request fails** (500):
  - the rows stay;
  - each word's cell reads "No mark" as plain text;
  - the strip holds X36, X37 and "Try again";
  - "Try again" asks for the shown word keys again, and the strip goes once they answer.
- **NV8: "Check every word".** The button reads VN2 in the card's head.
  - Pressed, it reads `list-words` 200 at a time by cursor, with `pov=everyone`.
  - Then come `check-nodes` batches of at most 100 keys: the shown keys first, each key once, at most three on their way.
- **NV9: while it runs.** The button can't be pressed, and a press sends nothing.
  - "Checked {m} of {n}" stands beside it, {n} being 3,036 written with a comma.
  - The table pages and sorts meanwhile, and a new page's marks are asked first.
- **NV10: the choices.** Once every word is checked: "All 29,708", "Passes 2,426", "Fails 610", "Could not be checked 0". The last can't be pressed.
  - The marks sort button reads "Sort", with AN3's name.
- **NV11: pressing it again** sends `list-words` again and re-checks every word. The choices and the marks sort go while it runs (Amendment 1, point 8), and come back with the new counts.
- **NV12: Fails.** It lists 610 rows over 25 pages from page 1 and writes `choice=fails`, with no `list-nodes` read for the rows.
  - The total line reads "1 to 25 of 610 that match, of 29,708" (X74, B4: `{n}` is the table's total), and X73 ("{m} of {n} nodes") at 25 matches or fewer, `{n}` still the table's total for the pressed labels.
  - The filter box and a label work within the choice.
  - A node that is not a word shows under "All" only.
- **NV13: the marks sort under "All".**
  - **First press:** `sort=marks&dir=asc`. The button reads "Fails first", named "Sort by Checked against its validation nodes, Fails first". The page opens on "Stop asking…", then "Adopt CTCs".
  - **Page 122** holds 11 words, then the first 14 rows of a `list-nodes` read with `words=false&sort=name&dir=asc&offset=0&limit=14`.
  - **The last page** holds 8 rows that are not words.
- **NV14: the second press.** It writes `dir=desc`, the button reads "Passes first", and the page opens on the "Relative Histories" word.
- **NV15: the marks sort within Fails** keeps name order, both ways.
- **NV16: an address with `choice=fails&sort=marks`** starts the full check on mount.
  - Until it ends, the name order's rows show under X77, no choice row shows, and the address is kept (Amendment 1, point 7).
  - Then come the 610 failing words, fails first.
- **NV17: the full check fails** after some batches answered:
  - the rows and the marks that arrived stay;
  - the strip holds X36, VN3 with `{m}` and `{n}` (3,036), and "Try again";
  - no choices and no marks sort show, and no request starts after the failure;
  - "Try again" asks only for the keys with no entry.
- **NV18: an address with `choice=fails`** settles to "All" with `replace` when the full check fails, and leaves `sort=marks`.
- **NV19: the large graph.** `list-nodes` answers `listed: false` with no labels.
  - The button stands beside the label buttons.
  - Pressed and done, "All" shows no count, and "Fails {n}" lists its words in a table, though the plain table cannot list.
  - The marks sort under "All" lists the words alone.
- **NV20: the gate.** A 401 or a 403 on `check-nodes` or `list-words` goes to the gate through `onReadStatus`.
- **NV21: the files.** `useNodeMarks.js` exists, and `explorerNodeMarks.js` exists. `MarkCell.jsx` reads a `cell` prop, and the Elements table's marks suite still passes (a guard, run beside this one).

Added at review round 1 (2026-12-20), one test for each finding the owner asked fixed:
- **NV22: a mark choice whose count is 0, from the address** (Blocking 1). Once every word is checked, the address opens "All", written again with `replace`, its sort kept: story 7's MK17 rule (ADR tapestry-explorer-read/0002 Decision 5).
  - `?choice=unchecked` ("Could not be checked 0") shows every node by name under "1 to 25 of 29,708", and the address loses the choice.
  - `?choice=unchecked&sort=marks&dir=desc` shows the stitched page, Passes first, and keeps `sort=marks&dir=desc`.
- **NV23: a held mark choice whose count turns out 0** (Blocking 1).
  - "Fails 610" is pressed, every failing word is then made to pass, and "Check every word" is pressed again.
  - While that check runs, the address keeps `choice=fails` and no choice row shows.
  - Once it ends, "Fails 0" stands among the choices, "All 29,708" alone is pressed over every node by name, and the address is written without the choice, with `replace`.
- **NV24: "All" counts every node, labels pressed or not** (Non-blocking 1; Decision 4).
  - Opened at `?label=ConceptHeader`, once every word is checked "All 29,708" shows, from a count read with no labels.
  - Under "Fails" with ConceptHeader pressed, "All 29,708" stays, and the total line keeps point 6: "8 of 41 nodes · nodes with ConceptHeader". The only `list-nodes` reads are the two count reads (see "The page", Marks).
  - On a large graph "All" shows no count with NostrEventTag pressed too, since the count read with no labels answers `listed: false`.
- **NV25: no mark in, X37** (Non-blocking 2). When the check of every word ends with no listed word marked, the strip's second line is X37, not VN3, as `explorerConcept.js`'s `stripLine` gives the Elements table. Two cases:
  - `list-words` fails on its first page, before any total. Then "Try again" goes on to every mark.
  - Every `check-nodes` request of the run fails.
- **NV26: a word with no check** (Non-blocking 3; Decision 6). An answered entry with `word: true` and `checks: []` has an empty cell: no "No mark", no "Checking…", no pill.
- **NV27: "Checking…" after a failed full check** (Non-blocking 4).
  - The run's first request, which holds page 1's words, fails, and page 1's words read "No mark".
  - Page 2, shown next, asks for its words and is held. Its words read "Checking…" until that request lands, then show their marks.
- **NV28: the button keeps focus** (Non-blocking 5). While checking, "Check every word" carries `aria-disabled="true"` and not `disabled`, and a press sends no `list-words` read and no `check-nodes` request.
- **NV29: an earlier run's failure** (Non-blocking 6, first half).
  - The first run fails while two of its requests are still held, and "Check every word" is pressed again.
  - One of those two then fails. The new run's strip does not come back, the button stays unusable while it checks, and the run goes on to every mark.
- **NV30: a failed page request frees a place** (Non-blocking 6, second half; the scenario the hook's contract makes observable).
  - Pages 1, 2 and 3 each send one request, all held, and page 4 is shown with no place left.
  - Page 1's request fails. Page 4's word keys go out in one request before pages 2 and 3 land.
- **NV31: a failed count read** (Non-blocking 7). It shows X35 with "Try again", as a failed tail read does, and "Try again" reads it again. Two cases:
  - the read with the view's labels, under "Fails" with ConceptHeader pressed: after "Try again", "8 of 41 nodes · …";
  - the read with no labels, under "All" opened at `?label=ConceptHeader`: after "Try again", "All 29,708".

Added at review round 2 (2026-12-20), one test for each finding the owner asked to be fixed with a test. R2-N3 (X35's words) stays as it is, by the owner's call, and R2-N4 is a story fix; neither has a test.
- **NV32: the page in view after a failed full check** (R2-B1).
  - Three full requests are on their way. Page 2 is shown, and its request waits for a place: none of the three holds a page 2 key, and its words read "Checking…".
  - The three then fail together. Page 2's 25 word keys go out in one request, with nothing pressed, and its words read "Checking…" while it is on its way.
  - **It lands:** its words show their marks. No request of the full job follows (NV17's and NV25's rule), and the full strip still reads X36.
  - **It fails:** its words read "No mark", and no request of any kind follows.
- **NV33: the page strip on a page with no word** (R2-N1, the reviewer's PB path). Opened at page 122, its request fails and the strip stands (X36, X37, "Try again"). The reader goes to page 123, which holds no word, and no strip reads X36 or X37 there.
- **NV34: the page strip once every mark is in** (R2-N1, the reviewer's PB2 path).
  - The full check fails. Page 2's own request then fails, and its words read "No mark" under the full strip.
  - The full strip's "Try again" runs to the end. The choices read "All 29,708", "Passes 2,426", "Fails 610", "Could not be checked 0", and page 2's words show their marks.
  - No strip then reads X36 or X37.
  - NV33 and NV34 pin the asked rule: the page strip stands only while a word on screen has no mark because its own request failed. NV7 and NV27 already pin the other half, a strip that stands while such a word is on screen.
- **NV35: lifting the last label under a mark choice** (R2-N2, the reviewer's PC path).
  - Opened at `?label=ConceptHeader`, every word checked, "Fails" pressed: "8 of 41 nodes · nodes with ConceptHeader" under "All 29,708", from a count read with no labels that answered.
  - ConceptHeader is lifted, with any further count read with no labels held, so a state in between stays on screen.
  - **No count read with no labels goes out after the lift.** The answer "All" shows is already held, and with no label pressed it is also `{n}`.
  - **"All 29,708" keeps its count in every tree the page builds,** read through the harness's new `p.onCommit`, so a state that lasts one render is seen too.
  - **The total line goes from "8 of 41 nodes · nodes with ConceptHeader" straight to "1 to 25 of 610 that match, of 29,708",** never "… of 3,036".

Added at review round 3 (2026-12-20), for the one finding the owner asked to be fixed with a test:
- **NV36: "All" while its count read runs** (R3-N1, the reviewer's probes R1 and R2). The design guide's Choice button (line 805): "While the Explorer reads a count, a skeleton bar of 24 by 12 px stands in the count's place. A count that the Explorer could not read is absent."
  - **Pressing ConceptHeader under "All" after the check.** One count read with no labels goes out, held. "All" shows the bar while it runs. When it lands, "All 29,708" with no bar; when it fails, "All" alone with no bar, under X35.
  - **Opened at `?label=ConceptHeader`.** As the four choices first appear, the count read with no labels is held, and "All" shows the bar. When it lands, "All 29,708".
  - `markReadsWrong` runs unchanged on the reads after the lift.

## Edge cases

- **Empty input:** `check-nodes` with no `nodes` (CN7). A page with no words sends no request (NV5). A graph with no words gives `list-words` total 0 with an empty page and cursor null (LW7 with no concept reached).
- **Concurrent calls:** at most three requests on their way, the page-in-view request included (NV8, NV9). An answer that lands after the user leaves paints nothing (NV6). A request of an earlier run that fails does not fail a new run (NV29), and a failed page request sends what waits for a place (NV30). So does a failed full request, for the page in view's request alone (NV32).
- **A strip over marks that are in:** the page strip goes when no word on screen lacks its mark through a failed request, on a page with no word (NV33) or once a later check brought every mark in (NV34).
- **A word with no check:** an answered entry with `word: true` and no check has an empty cell (NV26, Decision 6).
- **Concept Graph API unavailable:** the reads' failures are covered by NV7, NV17 and NV18. No suite reads the live API.
- **A node that stopped being a word:** an entry with `word: false` reads "No mark" in the cell, and drops out of the mark views (VL6, NV2's fake).
- **Colour and contrast:** no new colour. `tapestry-explorer-tokens.test.js` T8 (no colour literal in `explorer.css`) holds the Light and Dark looks, and the review checks both looks by eye.

## Left to review

- **The measure before Review** (ADR Decision 8): `check-nodes` within 500 ms for 100 keys and 300 ms for 25, a page of `list-words` within 300 ms, and every mark within 4 s, on a scratch Neo4j at the owner's size and at 20,000 words. The owner's yes comes before any setup.
- **The check figures on the owner's instance,** after the nightly roll, signed in, with the owner's yes.
- **Light and Dark of the new parts,** by eye.

## Test infrastructure

- **Runner:** Node's built-in runner, through each suite's own `run()`.
- **The gate on this Mac:** the safe gate wrapper, `tmp/explorer-nodes-validation/safe/safe-run.sh` (curl and docker stubbed first on `PATH`, a dead `BRAINSTORM_CONF_PATH`, every endpoint on a dead port, `TAPESTRY_CONTAINER=no-such-container`). Never the full `npm test`: the local container is the agent-memory instance.
- **Concept Graph API:** not used. Every live suite is skipped by design, and none of this story's suites needs the stack.
- **Firmware state:** none. The operation suites run with `firmwareList: false`, as their neighbours do.
- **Fixtures:** `nodesTableGraph.js`, `marksGraph.js` and `wordGraph.js`, unchanged, and `nodeMarksSeeds.js` (new), which builds on them. The words file and the story file are read at run time.

## How to run

```
zsh tmp/explorer-nodes-validation/safe/safe-run.sh "$PWD" tmp/explorer-nodes-validation/safe/one.js test/operations/graph/list-words.test.js test/operations/graph/check-nodes.test.js test/operations/graph/list-nodes.test.js test/tapestry-explorer-validation-lib.test.js test/tapestry-explorer-validation.test.js
```

The earlier suites this plan changes, one at a time the same way: `tapestry-explorer-nodes-lib`, `tapestry-explorer-nodes`, `tapestry-explorer-lib`, `tapestry-explorer-wiring`, `operations/catalog-counts` and `tapestry-explorer-marks`. The pull request's CI runs the full gate.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-19 on branch `feat/explorer-nodes-validation` at `ac8860e50` (the ADR commit) with this phase's changes in the working tree, through the safe gate wrapper. `grep -c safebin:` gave 0 on every log.

```
SUMMARY list-words.test.js {"pass":0,"fail":11,"skipped":0}
SUMMARY check-nodes.test.js {"pass":0,"fail":11,"skipped":0}
SUMMARY list-nodes.test.js {"pass":26,"fail":8,"skipped":0}
SUMMARY catalog-counts.test.js {"pass":14,"fail":1,"skipped":0}
SUMMARY tapestry-explorer-validation-lib.test.js {"pass":0,"fail":9,"skipped":0}
SUMMARY tapestry-explorer-validation.test.js {"pass":0,"fail":21,"skipped":0}
SUMMARY tapestry-explorer-nodes-lib.test.js {"pass":19,"fail":1,"skipped":0}
SUMMARY tapestry-explorer-nodes.test.js {"pass":29,"fail":1,"skipped":0}
SUMMARY tapestry-explorer-lib.test.js {"pass":8,"fail":0,"skipped":0}
SUMMARY tapestry-explorer-wiring.test.js {"pass":9,"fail":2,"skipped":0}
SUMMARY tapestry-explorer-marks.test.js {"pass":21,"fail":0,"skipped":0}
SUMMARY gate-result-record.test.js {"pass":34,"fail":0,"skipped":0}
```

How each fails, by its first line:

| Tests | First failure |
|---|---|
| LW1 to LW11 | `src/operations/catalog/graph/list-words.js does not exist yet` (Decision 1) |
| CN1 to CN10 | `src/operations/catalog/graph/check-nodes.js does not exist yet` (Decision 2) |
| CN11 | `src/lib/explorerNodeMarks.js does not exist yet` (Amendment 1, point 1) |
| LN1 | its inputs are exactly the eight with `words`; got the seven of today |
| LN19 | `src/operations/catalog/graph/_nodeRows.js does not exist yet` (Decision 5) |
| LN29 to LN34 | `list-nodes.js declares no words input yet` (Decision 3) |
| CC7 | §1 has no row for list-words or check-nodes, and "At a glance" lists neither |
| VL1 | `WORDS has no VN1; … VN2; … VN3` |
| VL2 to VL4, VL6 to VL9 | `src/lib/explorerNodeMarks.js does not exist yet` |
| VL5 | a marks view asks for `sort=marks`, want `name`; `held` and `words: false` change nothing yet |
| NV1 | the headings read X168's four alone, with no VN1 |
| NV2 to NV7, NV16, NV18, NV20 | the page sent no `check-nodes` request |
| NV8 to NV15, NV17, NV19 | the table card's head holds no "Check every word" button |
| NV21 | `useNodeMarks.js` and `explorerNodeMarks.js` do not exist, and `MarkCell.jsx` takes no `cell` prop |
| NL4 | `SPEC` is today's, not the four choices and three sorts |
| NP4 | the headings read four, with no VN1 |
| S2, S4 | no alias `@tapestry/explorerNodeMarks`; no Explorer file names `list-words` or `check-nodes` |

Every other test in those files passes, story 7's Elements marks suite included. W2 passes now and checks VN1 to VN3 once `WORDS` holds them.

**What the testers checked past each test's first step.** Each suite stops at its first missing piece today, so the facts their later steps rest on were checked apart, against today's code or a scratch reference built from this plan:
- `check-node` and `list-validation-nodes` list the same pairs for all 24 words of the marks seed, in the orders CN5 pins.
- The hand answers with the word rows taken out equal today's `list-nodes` minus its word rows on LN29's views.
- A scratch `explorerNodeMarks.js` written from this plan passes VL1 to VL9. Three deliberate mistakes each failed the test meant to catch them:
  - lines joined across all reasons (VL3);
  - no clamp on the stitched page (VL9);
  - `total` as the mark's own count (VL6, VL8).
- The page fixture's figures came out right: 610 failing words over 25 pages, the stitched pages 122 and 1,189, and list-words' 16 pages of 3,036 keys.

**Settled at this phase** (ADR Amendment 1, points 1 to 8):
- the mark rules' own module;
- `entries` as the hook's Map;
- the stitched tail's limit and clamp;
- list-words read 200 at a time;
- the page request of at most 25 keys;
- a mark view's total line by B4 ("1 to 25 of 610 that match, of 29,708");
- no choice row while a held check runs;
- choices hidden while a second check runs.

**Changed at Implementation (2026-12-20)**, each sent back to its Tester; no test was loosened:
- **`list-words.test.js` and `check-nodes.test.js`:** each suite's `show`, and check-nodes' `canon`, now always return text. LW4 built its failure message before judging, so `show(undefined).slice` threw on a correct answer and LW4 could never pass.
- **`tapestry-explorer-validation.test.js`, NV19 part 2** (`?sort=marks` on the large graph) now holds check-nodes, as NV16 does. The fake answers at once, so the check started on mount had finished before the guard looked. While held, the guard checks Amendment 1 point 7's held state: X244 with no rows, no choice row, `sort=marks` still in the address. After release, it pins what it pinned before.
- **`test/operations/graph/loops-sweep.test.js`**, which this plan missed: SW24 lists every file that walks a class thread, and `_nodeRows.js` now does (Decision 5). So the list gains `_nodeRows.js` (list-words, list-nodes; one path), and `_walk.js`'s and `_conceptParts.js`'s entries gain check-nodes and list-nodes. Two new cases run on the sweep's loop graph:
  - SW42: list-words lists each word once, the same rows list-nodes calls words, and list-nodes with `words=false` lists the rest;
  - SW43: check-nodes gives one entry per key, each row equal to list-nodes', and each pair check-node checks, once.

**Changed at Review round 1 (2026-12-20).** Review round 1 (`engineering-team/reviews/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md`) asked for changes. The owner asked for Blocking 1 and Non-blocking 1 to 7 to be fixed, tests first; 8 was already done. Only `tapestry-explorer-validation.test.js` changed. It gains NV22 to NV31 (see the NV list), and one guard is loosened, on purpose:
- **`markReadsWrong`** now allows a second count read under a mark choice: `limit=1` with no labels, for "All". This is Non-blocking 1's settled call: "All" counts every node, as Decision 4 says. The old read, with the view's labels, is still allowed. At most one of each is allowed, one in all when no label is pressed. Both must carry no filter, no `words` and `pov=everyone`.

Confirmed on 2026-12-20 at `89dc01e86` with these changes in the working tree, through the safe gate wrapper. `grep -c safebin:` gave 0.

```
SUMMARY tapestry-explorer-validation.test.js {"pass":21,"fail":10,"skipped":0}
```

NV1 to NV21 still pass. Each new test fails at the finding it pins:

| Test | First failure |
|---|---|
| NV22 | `?choice=unchecked`: "All 29,708" alone is pressed; pressed ["Could not be checked 0"]; … got no row; … the address … reads "choice=unchecked" |
| NV23 | the held choice "Fails" turned out to have a count of 0 …; pressed ["Fails 0"]; … got no row; … it reads "choice=fails" |
| NV24 | under "All" with ConceptHeader pressed, "All" counts every node, 29,708 …; the choices read ["All 41", …], after 0 such read(s) |
| NV25 | list-words failed on its first page …; its second line reads … (X37); it holds no VN3 line …; it reads "… The checks did not finish. 0 of 0 words have no mark.Try again" |
| NV26 | Rover's entry came back as a word with no check … its cell is empty …; it reads "No mark" |
| NV27 | page 2's words, whose request is on its way, read "Checking…" until it lands …; word 0016: … it reads "No mark" |
| NV28 | "Check every word" carries aria-disabled="true" and not disabled …; it carries disabled true, aria-disabled undefined |
| NV29 | a request of the first run that fails after the new run started does not end the new run …; a strip reads "… 3,036 of 3,036 words have no mark.Try again", the button can be pressed |
| NV30 | page 1's request failed, which frees a place, so page 4's word keys … are asked at once …; no request went out |
| NV31 | the count read with ConceptHeader … failed (500); a strip reads … (X35) with "Try again" …; strips [], the total line "8 of 40 nodes · nodes with ConceptHeader" |

The cases each test reaches only after its first case were run apart, from a scratch copy compiled in memory with the earlier cases skipped. Each fails at its own finding:
- NV22 `?choice=unchecked&sort=marks&dir=desc`: "Could not be checked 0" stays pressed over no row.
- NV24 under "Fails" with ConceptHeader: "All 41".
- NV24 on the large graph with NostrEventTag pressed: "All" with a count, not bare.
- NV25 with every request failing: "3,036 of 3,036 words have no mark".
- NV31 under "All" at `?label=ConceptHeader`: no count read with no labels went out.

**Changed at Review round 2 (2026-12-20).** Review round 2 (same file, from `# Round 2`) asked for changes. The owner asked for the findings to be fixed, tests first. Only `tapestry-explorer-validation.test.js` changed. It gains NV32 to NV35 (see the NV list) and one harness hook. No test or guard is loosened:
- **`open()` gains `p.onCommit`,** null unless a test sets it. When set, it sees every tree the page builds, through `jsxRender`'s own `onCommit`, after `attachRefs`. NV35 alone sets it, to see a state that lasts one render. Every other test runs exactly as before.
- **`markReadsWrong` is unchanged.** NV35 calls it as NV12, NV19 and NV24 do, and adds its own check that no count read with no labels goes out after the lift. The guard alone would let that read through: with no label pressed, a read with no labels counts as the labels' own.

Confirmed on 2026-12-20 at `23c1f1edf` (the code as of `c5179d12c`; the commits after it are docs) with these changes in the working tree, through the safe gate wrapper, `HOME` an empty folder that stayed empty. `grep -c safebin:` gave 0. Before the change, the suite read 31 passed, 0 failed.

```
SUMMARY tapestry-explorer-validation.test.js {"pass":31,"fail":4,"skipped":0}
```

NV1 to NV31 still pass. Each new test fails at the finding it pins:

| Test | First failure |
|---|---|
| NV32 | once the three full requests failed, places are free and page 2's word keys wait for one, so they go out in one request with nothing pressed …; 0 request(s) after the failures: no request went out; 0 on their way, page 2's cells reading ["Checking…"] |
| NV33 | page 123 holds no word, so no word on screen lacks its mark, and the page strip goes …; a strip reads "The Explorer could not work out the marks. The rows are complete. Only the marks are missing.Try again", and its "Try again" would ask for nothing |
| NV34 | every mark is in, page 2's included, so no word on screen lacks its mark and no marks strip stands …; a strip reads "… The rows are complete. Only the marks are missing.Try again", over marks that are all in |
| NV35 | 1 list-nodes count read(s) with no labels went out after the lift, where the answer "All" shows is already held …; "All 29,708" keeps its count in every tree; 2 of 3 tree(s) read ["All"]; … it read ["8 of 41 nodes · nodes with ConceptHeader","1 to 25 of 610 that match, of 3,036","1 to 25 of 610 that match, of 29,708"] |

**Checked apart, on a scratch copy outside the repository** (the files the suite loads, copied to the Tester's scratchpad):
- **NV32's second case** ("it fails"), which the first case's failure keeps from running, was run alone with the first case skipped. It fails at the same point: no request went out for page 2.
- **A reference fix, three edits in the scratch copy and none in the worktree,** makes all 35 pass, NV32's second case too. So the four tests can be met, and NV1 to NV31 hold under the fix:
  - a failed full request calls `send()` (R2-B1);
  - the page strip stands while a word row on screen is in `missed` (R2-N1);
  - when `nKey` equals `everyKey`, the held no-labels answer serves both, and `nRead` reads nothing (R2-N2).

  It shows the tests can be met, not how the Implementer must meet them.

**Changed at Review round 3 (2026-12-20).** Review round 3 (same file, from `# Round 3`) passed with one non-blocking finding, R3-N1, which the owner asked fixed, test first. Only `tapestry-explorer-validation.test.js` changed: it gains NV36 (see the NV list) and two small helpers beside it (`allSeen`, `noLabelsCount`, from the reviewer's probe). No test or guard changed.

Confirmed on 2026-12-20 at `0fe1c81d3`, through the safe gate wrapper with `HOME` an empty folder:

```
SUMMARY tapestry-explorer-validation.test.js {"pass":35,"fail":1,"skipped":0}
```

| Test | First failure |
|---|---|
| NV36 | (press, lands): while the count read behind "All" runs, a skeleton bar stands in the count's place, as the label buttons show while their counts read (… line 805 …; review round 3, R3-N1); "All" reads "All", which is the look of a count that could not be read |

The first path's failure keeps the rest from running; the reviewer's probe R2 (`tmp/explorer-nodes-validation/review-3/probe-r3b.log`) shows the labelled view's "All" the same at this commit.

