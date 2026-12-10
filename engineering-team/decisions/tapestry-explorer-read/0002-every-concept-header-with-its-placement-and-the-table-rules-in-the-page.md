# ADR 0002: Every concept header with its placement through graph list-concepts, and the table rules in the page

**Status:** Accepted
**Date:** 2026-12-10
**Story:** `engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md`

## Context

Story 2 completes the Concepts table that story 1 opened. It adds four things to the table: the column "Sits under" with its five readings (X88 to X92), every concept header with no superset as a row, the four filter choices (X87), and the rules every table of the Explorer shares (B4). Those rules are the description on request, sorting, the total line, paging, the filter box, and an address that carries the table's view (B24). Later tables (Elements, Sets, Properties, Relationships, Nodes) reuse the rules without restating them. The story settles the product calls the guides leave open: the chain rule for a concept under two concepts, the names in "Sits under" as bold plain text until story 3, choice counts over the whole table, and the rest under its Open questions.

### What story 1 left

- **`graph list-concepts`** (`src/operations/catalog/graph/list-concepts.js`, ADR tapestry-explorer-read/0001 Decision 1). Its rows are keyed concept headers whose class thread starts at a superset (`rowsOf`, lines 34-39), judged by `pov`, in name order with a keyset cursor (C1's third exception, ADR graph-operations-first-slice/0011 Amendment 6). With `counts` each row carries `{ sets, properties, elements, leftOut }` from `_conceptParts.js` (`setsWalk`, `propertiesWalk`, `countParts`) and `_walk.js`'s `countElements`. A row carries no description.
- **The page** (`ui/src/pages/explorer/ConceptsTable.jsx`). It reads every names page (`pov=everyone&limit=200`), then every counts page (`counts=true&pov=everyone&limit=50`), and merges counts by tapestryKey. So the page already holds every row of the table. It has no sorting, filter, paging or address state. `src/lib/explorerConcepts.js` holds the states and the merge, and `src/lib/explorerWords.js` the strings. The suite W1 in `test/tapestry-explorer-lib.test.js` pins `X40` to its first string and `X86` to its first four.
- **A concept's description.** `_concepts.js`'s `headersByKey(read, keys)` (lines 488-499) reads each header's `slug`, `names`, `json` and `description` tags in one statement, and `headerOf` (lines 452-466) takes the description from the `description` tag, else from the json tag's `conceptHeader.description`. `graph describe-concept` answers a description by the same rule.
- **The concept word.** `_concepts.js`'s `firmwareUuid('word')` gives the address of the firmware concept word at runtime, from the assistant's key (`src/api/normalize/firmware.js`'s `conceptUuid`). No code holds the key.
- **Speed.** ADR 0001's Measured section: a warm counts page of 50 rows takes about 1.5 s on a graph of 92 concepts whose largest class threads reach 200,000 elements, and nine tenths of it is the walk to elements.

### What the owner's instance holds (read-only reads, 2026-12-10, story 2's Planning evidence)

- 92 keyed concept headers with one superset each, and 6 keyed headers by another author with no superset and no primary property: 98 rows.
- Every link that puts a concept under another runs `IS_A_SUPERSET_OF` from the parent's superset straight to the child's superset. 39 of the 92 supersets have a parent, each exactly one. No concept sits under two. No chain loops, and none is longer than two steps.
- Every one of the 92 headers has a description.

### Constraints

- D3: the Explorer reads and changes nothing. D1: the server refuses every Explorer read to anyone but the owner and admins, as `graph list-concepts` already does.
- D2 and open question 6 as drawn: every Explorer read sends `pov=everyone`, and "Searching as" changes nothing.
- Never hardcode the assistant key. The concept word is found by `firmwareUuid('word')`.
- JS without a build step. Logic a node suite reaches goes in plain CommonJS under `src/lib/` behind a `@tapestry/*` alias, as ADR 0001 set up.
- The words file binds every string. The design guide binds looks: Table card, Choice button, Input with its label, Skeleton with its caption, Failure panel, Nothing to show, and B4, B5, B24, B34.

## Options considered

### Option A: extend `graph list-concepts`, and run the table's rules in the page

The read answers every keyed concept header, each with its description, and on request each row's placement under the concept word (`placement`). The page reads the names, then the placement and the counts, as it reads names and counts today. It holds every row, so sorting, the filter box, the filter choices and paging run in the page over the rows it holds, with no read. A shared pure module carries the B4 rules for every later table.

- Pros. A sort, a filter and a page change are instant. A sort by a count costs nothing past the counts read the table already makes. The page needs no server paging state, and the address alone holds the view. Agents get the headers with no superset, the descriptions and the placement through the operation the page reads (D18). The B4 rules live in one module that a node suite drives.
- Cons. The table holds every row in memory, which suits the hundreds of concepts an instance holds and would not suit the 29,320 nodes of the Nodes table. So the state "Reading rows {a} to {b}…" (X77) appears only while a sort waits for its column's read, and the strip X35 for a failed next-rows read has no case in this table: the Nodes table (queue story 14) builds and tests it. The read's rows change: a header with no superset becomes a row.

### Option B: the server sorts, filters and pages

`graph list-concepts` takes `sort`, `filter`, `choice` and a page number, and answers one page with its totals and the four choice counts. The page reads again on every sort, filter keystroke and page change, and shows X77 and X35 for each.

- Pros. Every B34 state of a table that reads by page shows in this table. The same server shape would serve the Nodes table.
- Cons. A sort by a count needs every row's counts on each read: about 3 s per sort at 98 concepts by ADR 0001's figures, and about 30 s at 1,000. A page number departs from C1's keyset cursor and needs a fourth amendment to ADR graph-operations-first-slice/0011. Each keystroke in the filter box costs a read. The choice counts need every row's placement on every read.

### Option C: Option A, with placement as an operation of its own

A new read, `graph concept-placements`, answers each concept's placement, and `graph list-concepts` keeps its rows.

- Pros. `graph list-concepts` stays narrower.
- Cons. Two reads must agree on which headers are concepts, and the page merges two lists of rows. The catalog gains a row for a fact that belongs to a concept. A caller who wants a concept and its placement makes two calls.

## Decision

We chose **Option A**. The Concepts table of an instance holds hundreds of rows, so the page can hold every row and rule them with no read. A sort by a count, the costly case of Option B, then costs nothing. The read the page already makes carries the new facts, and agents get them too.

### Decision 1: `graph list-concepts` answers every concept header, with its description

- **Rows.** Every node labelled `ConceptHeader` or `ListHeader` with a tapestryKey other than `{}`, once, whether or not it has a superset or a signed record. `rowsOf` drops its match on the class thread's initiation. The point of view judges each row as before (`R.trust('h')`). From the owner's point of view the six headers by another author drop out (open question 6).
- **A row's description.** Each row carries `description`: the header's `description` tag, else its json tag's `conceptHeader.description`, else null. The read takes it from `_concepts.js`'s `headersByKey` for the page's keys, one statement a page, so it follows the rule `graph describe-concept` follows. An empty string answers as null.
- **Counts of a header with no superset.** They run through the same walks as every row. Such a header has no sets and no elements. Its properties count follows D7, so a header with no superset that has a primary property counts its property nodes. The story's brief gives such a row 0, 0 and 0, and X100 says it holds no properties here. On the owner's instance the six have none, so they read 0, 0 and 0. Decision 1 keeps one rule for every row; the owner may overturn it (Consequences).
- **Order, paging, refusals.** Unchanged, except that the cursor's scope becomes `R.scopeOf([counts, placement, pov.name])`.

### Decision 2: `placement`, where each concept sits in relation to the concept word

A new boolean input, `placement` (default false). With it, each row carries `placement: { reading, chain }`:

| `reading` | When | `chain` | The page shows |
|---|---|---|---|
| `is-word` | the row is the concept word | `[]` | X88 |
| `reaches-word` | a chain from it reaches the concept word | the chain, the word last | X89 |
| `outside` | it sits under a concept, and no chain reaches the word | the chain | X90 |
| `under-none` | it has a superset and sits under no concept | `[]` | X91 |
| `no-superset` | it has no superset | `[]` | X92 |

Each step of `chain` is `{ tapestryKey, name }` of a concept header, the nearest parent first.

**The parent relation.** A *concept superset* is a node labelled `Superset` that a keyed concept header points to through the class thread's initiation. Concept B is a parent of concept A when the class thread's propagation runs from a superset of B down to a superset of A, through no other concept superset on the way. A superset of an unkeyed header is no concept superset, so the walk passes through it as through a set. A concept with two supersets takes the parents of both.

**The chain rule** (the story's Q3). The read walks upward from the concept, breadth first over the parent relation, one step at a time, and reaches each concept once. At each step it takes the concepts of the frontier in chain order, and their parents in name order (without case, then as written, then by tapestryKey). The chain is the walk's path to the first concept it reaches that is the concept word. With no such concept, the chain is the path to the first concept reached that sits under no concept. When every concept the walk reaches has a parent, so the walk met only loops, the chain is the path to the last concept it reached. The walk reaches each concept once, so a chain never names a concept twice, and a loop ends the chain where it would repeat. This gives the fewest steps, then the names from A to Z, as the story asks.

**The concept word** is the header at `firmwareUuid('word')`. With no such header, or no assistant key, no row reads `is-word` or `reaches-word`.

**Structure, whoever wrote it.** Placement follows the class thread whoever wrote its nodes, as the sets count does (ADR 0001 Decision 1). The point of view decides only which rows the read answers. So from the owner's point of view a chain can name a concept the read leaves out as a row. Every Explorer read sends `pov=everyone`, where this cannot happen.

**The statements.** Two reads, one a page, each over the class threads' structure alone and never over elements:

1. Each keyed concept header with its supersets, its name, and whether its address is the concept word's.
2. Every class-thread propagation relationship that ends at a concept superset or above one, walking upward from the concept supersets (`<-[:PROP*0..]-` with `DISTINCT` end nodes), by `elementId`, so an unkeyed set in between still joins the walk.

A pure function then works out each row's placement from those two answers. On the owner's instance that is 98 headers and 39 links.

### Decision 3: the page reads names, then placement and counts

1. **Names**: `list-concepts?pov=everyone&limit=200`, every page, as today. Rows now include the headers with no superset and carry `description`.
2. **Placement**: once the names are in, `list-concepts?placement=true&pov=everyone&limit=200`, every page. It merges onto the rows by tapestryKey.
3. **Counts**: once the names are in, `list-concepts?counts=true&pov=everyone&limit=50`, every page, as today, beside the placement read.

The placement read and the counts read are separate, so the fast placement read does not wait behind the counts. A row the placement answer does not hold reads "Not read" (X40), as story 1 treats a row the counts answer does not hold. Each read that fails can be repeated alone. The strip "The Explorer could not read the counts." (X43 with "the counts") stands over the table when any count cell reads "Not counted" or any "Sits under" cell reads "Not read", and its "Try again" repeats each failed read of the two while the names stay. A 401 or 403 from any of the three goes to the gate, as in story 1.

**The choice counts** are worked out in the page from the rows. "All {n}" counts every row and shows once the names are in. The other three count the rows whose placement reads `is-word` or `reaches-word`, `outside` or `under-none`, and `no-superset`. Each shows a still bar of 24 by 12 px until the placement read ends, and is absent if that read fails (Choice button, "Empty / loading / error").

### Decision 4: the table rules run in the page, in one shared module and one shared piece

- **`src/lib/explorerTable.js`**, pure CommonJS behind `@tapestry/explorerTable`, holds the rules of B4 for every table: the filter by name, the choice, the sort, the page, the total line and "Go to page". A later table passes its own columns, choices and noun.
- **`ui/src/pages/explorer/ExplorerTable.jsx`** renders a table card's filter row, scroll box and foot from that module: the choice buttons, the filter box, the heading row with its sort buttons, the rows with their disclosure triangles, the total line, "Previous" and "Next", and "Go to page". `ConceptsTable.jsx` keeps its reads and passes the Concepts table's columns and choices.

The rules, as the story's criteria and its Product Owner's calls give them:

- **Filter by name.** A row matches when its name, lowercased, holds the typed text, lowercased. A row with no name matches no text. The text is used as typed.
- **Choices.** One is pressed at a time, "All" by default. A choice whose count is 0, still reading or not read is disabled, in the look of a control a reader cannot use now. Each choice tells assistive technology whether it is pressed (`aria-pressed`).
- **Sort.** One column at a time, by name A to Z by default. The first press on a column sorts A to Z, or Low to high, and the next press on the same column reverses it. Name compares as the read orders it (without case, then as written, then tapestryKey). A count compares as a number. Sits under compares the words its cell reads, without case, then as written. Ties keep name order. A row with no name, on Name, and a row whose value in the sorted column the Explorer could not read, come last in either direction.
- **A sort that waits for its column.** A press on Sets, Properties, Elements or Sits under while that column's read runs sets the sort at once, keeps the rows already shown, and shows "Reading rows {a} to {b}…" (X77) on the total line, with "Previous" and "Next" disabled, until the read ends. Then the table sorts, with any row the read could not fill last.
- **Paging.** 25 rows a page. Typing in the filter box, pressing a choice or sorting returns to page 1. A page past the end shows the last page. "Go to page" stands when the matched rows make more than 40 pages, and takes a whole number from 1: Enter opens that page, a number past the end opens the last page, and any other entry opens no page.
- **The total line.** With no filter text and "All": L20 ("{n} concepts", "1 concept") for 25 rows or fewer; X72 for more; X75 on a last page of one row. With filter text, or another choice: X73 ("{m} of {n} concepts") for 25 matches or fewer; X74 above. A filtered last page of one row reads X74 with {a} equal to {b}, since X75 names no matches. Every figure takes `toLocaleString('en-US')`. With 0 rows the total line is absent.
- **Nothing to show.** A table with no rows shows L16, as story 1 built it. A filter or choice that matches nothing shows X80 with "Clear the filter", which empties the filter text and keeps the choice. The filter row stays, and the foot is absent.

### Decision 5: the view lives in the address

The address is the one source of the table's view. `ConceptsTable` reads it with `useSearchParams` and writes it with `{ replace: true }`, so a change of view adds no history entry (B24 adds one only for the switch and a change of tab).

`/explorer/concepts?filter=phys&choice=outside&sort=elements&dir=desc&page=2`

- `filter`: the filter text. `choice`: `word`, `outside` or `no-superset`. `sort`: `name`, `sets`, `properties`, `elements` or `sits-under`. `dir`: `desc`. `page`: a whole number from 2.
- A part at its default is left out: no filter, "All", by name A to Z, page 1.
- A part the Explorer cannot read opens at its default. A choice whose count turns out 0 opens "All". A page past the end opens the last page. In each case the page then writes the address it shows, with `replace`.
- B24's spelling is a design proposal, and engineering sets it. This spelling is the story's.

**The first read follows the address.** On opening, the table's first read is every read the address's view needs before the table can show its rows: the names always; the placement too for a choice other than "All" or a sort by Sits under; the counts too for a sort by a count. Until those end, the card shows the first-read skeleton under X85. If the placement read fails while a choice other than "All" waits on it, the card shows the failure panel X43 with "the counts" and "Try again", since the table cannot tell which rows the choice holds. If the read a sort waits on fails, the table shows its rows, sorted with the unread rows last, under the strip.

### Decision 6: the description and the table's shape

- **The triangle.** A row whose `description` is not null has a 44 px button at the start of its name cell, with the hand-drawn 10 px shape pointing right when closed and down when open, `aria-expanded`, and the accessible name AN2: "Show the description of {name}", "Hide the description of {name}". Open, the description stands under the name inside the name cell, clamped to three lines. When the clamped text overflows, "…" ends the third line and "Show all" follows (X70), which unclamps it and reads "Show less". A table where no row has a description has no triangle, no empty space and no inset (Table card, rule 7). Which rows are open is page state and stays out of the address (B24).
- **Whether the clamp overflows** is measured in the browser after the description renders (the clamped box's `scrollHeight` against its `clientHeight`). `ExplorerTable` takes the measure as a function prop that defaults to that check, so a node suite can stand in for layout.
- **The heading row** holds, in each cell, the term as plain words, then the sort button (X78), with AN3 as its accessible name. The sorted column's heading carries `aria-sort`. Story 26 adds each term's hint button before the sort button.
- **The scroll box** scrolls both ways inside a height of the window less the top bar and the card's head and filter row, and the heading row sticks to its top (`position: sticky`). A box that scrolls sideways is also the scroll container for its height, so a heading row sticky to the page cannot work while the box scrolls sideways. A page of 25 rows then scrolls inside its card.
- **Rows** are 48 px plus the 1 px line. A click outside a row's controls does nothing. Numbers stand right-aligned in tabular figures, as story 1 built them. "Sits under" holds its words in `body-small`, with each concept's name in bold and no link (the story's Q2).

### Decision 7: the words

`src/lib/explorerWords.js` gains, by id: X40's second string "Not read" beside "Not counted"; X70; X71; X72; X73, X74 and X75; L20's two concept forms; X76; X77; X78's five; X79's concepts form; X80; X86's fifth heading; X87's four; X88 to X92; AN2's two; AN3's two forms; and B34's "Clear the filter". The words file marks bold with `**`, and the module keeps the marks verbatim. A function `parts(template, values)` gives `[{ text, bold }]` for a page to render, and fills the slots as `fill` does. "Sits under" builds its words from X89 and X90 as stored: the first step from the part before ", then ", each further step as ", then **{concept}**", and X90's ". Outside the concept **word**" after the chain.

## Consequences

- **Enables.** Every later table mounts `ExplorerTable` with its own columns and gets B4 as built and tested here. Agents get every concept header, each description, and each concept's placement from `graph list-concepts`. Open question 1 is answered for this story: the reads are `placement` and `description` on the existing read, and the choice counts come from the page.
- **X35 has no case in this table.** No page, sort or filter of the Concepts table reads the next rows, so the strip X35 never shows here. The Nodes table (queue story 14), which pages on the server, builds and tests it in `ExplorerTable`. X77 shows here only while a sort waits for its column.
- **The page holds every row.** Hundreds of rows sort and filter at once. An instance with tens of thousands of concept headers would need Option B. None is known.
- **`graph list-concepts` answers more rows.** A caller that took every row to have a superset now meets rows whose counts are 0 and whose placement reads `no-superset`. The read is on staging and not yet on main. Its summary, description and catalog row say so.
- **The cost of a placement page** is two statements over headers, supersets and the propagation links above them, and no element. On the owner's instance that is 98 headers and 39 links. No bound is set; if a warm placement page takes more than 500 ms at implementation, the Implementer brings the figures back.
- **A cold first read with a sort by a count** waits for every counts page before the table shows its rows: about 3 s on the owner's instance. A sort pressed later keeps the shown rows under X77.
- **Calls the owner may overturn.**
  - A header with no superset counts its property nodes when it has a primary property (Decision 1). The brief and X100 give such a row no properties. On the owner's instance this changes nothing.
  - A filtered last page of one row reads X74 with {a} equal to {b} (Decision 4).
  - The scroll box scrolls inside a window-high card so the heading row can stick (Decision 6).
  - A choice whose count turns out 0, named by an address, opens "All" (Decision 5).
  - The address's spelling (Decision 5).
- **`/api/concept-graph/summaries`** keeps its rule, its rows and its place in AGENTS.md.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

The branch is 11 commits behind `origin/staging`, none in the Explorer's files. Only `docs/GRAPH_OPERATIONS_CATALOG.md` overlaps, by two lines. Merge `origin/staging` in before the first implementation commit.

**Server**

- `src/operations/catalog/graph/list-concepts.js`:
  - `rowsOf(T)`: every keyed `ConceptHeader` or `ListHeader`, with no match on the class thread (Decision 1).
  - The input `placement` (boolean, default false); the scope `[counts, placement, pov.name]`.
  - Each row gains `description` from `headersByKey` (exported from `_concepts.js` if it is not already), and `placement` when asked.
  - The summary and description say every concept header, describe `placement`, its readings and the chain rule, and name the list `chain` in backticks, as test HM1 asks of each list in an answer. The result schema gains `description` (string, nullable) and `placement`.
- `src/operations/catalog/graph/_conceptParts.js` gains:
  - `placementGraph(read)`, the two statements of Decision 2, answering `{ headers, links, wordKey }`;
  - a pure `placementOf(key, graph)` → `{ reading, chain }`, the chain rule;
  - the module comment's list. The walks to sets and properties stay as they are.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the `list-concepts` row (§1). Grep the docs and the BIBLE for "Every concept with a superset" and update each.
- No change to `src/middleware/routeAccess.js`, `src/api/openapi.yaml`, `/summaries` or ADR graph-operations-first-slice/0011. The order is unchanged.

**Shared logic, testable by node (plain CommonJS, no requires)**

- `src/lib/explorerTable.js` (new, alias `@tapestry/explorerTable` and a `build.commonjsOptions.include` entry in `ui/vite.config.js`):
  - `PAGE_SIZE` 25, `FILTER_FROM` 11 rows, `GO_TO_FROM` 41 pages;
  - `readView(params, spec)` and `viewParams(view, spec)`, the address both ways (Decision 5);
  - `arrange(rows, view, spec)`, giving the page's rows, the matched count, the page shown, the pages, and whether a sort waits;
  - `totalLine(...)`, giving `{ id, values }` for L20, X72 to X75 or X77;
  - `goToPage(entry, pages)`, a page or null.

  `spec` names the columns (key, numeric or text, how to read a value, whether the value is in), the choices (key, how to tell a row's choice), and the noun.
- `src/lib/explorerConcepts.js` gains:
  - the placement states (`pending`, `failed`, `in`) and `mergePlacement`;
  - a "Sits under" cell's state;
  - `choiceOf(row)` and `choiceCounts(rows, placementState)`;
  - `sitsUnderParts(placement)` and `sitsUnderText(placement)`;
  - the Concepts table's `spec`.

  `stripShows` also counts a "Sits under" cell that reads "Not read".
- `src/lib/explorerWords.js`: Decision 7, with `parts`.

**UI**

- `ui/src/pages/explorer/ExplorerTable.jsx` (new): Decision 4 and Decision 6. The choice buttons, the filter box with its visible label X79, the sort buttons, the triangle and "Show all" are buttons. "Previous", "Next" and "Clear the filter" are buttons. "Go to page" is a labelled input that acts on Enter. `Button` from `ds/` serves "Clear the filter" as `secondary`. Every other control is hand-built from tokens in `explorer.css`.
- `ui/src/pages/explorer/ConceptsTable.jsx`:
  - the three reads of Decision 3;
  - the view from the address (Decision 5);
  - the first read that follows the address;
  - the columns Name, Sets, Properties, Elements and Sits under;
  - the four choices.
- `ui/src/pages/explorer/explorer.css`: the choice button, the input with its label, the sort button, the triangle and the clamp, the filter row (60 px), the foot (61 px), the pager, the sticky heading row and the two-way scroll box. Every value comes from a token, apart from the literals design call 78 allows.
- `ui/src/pages/explorer/Skeleton.jsx`: unchanged. The 24 by 12 px bar of a choice count and the 32 by 12 px bar of a "Sits under" cell are the same bar piece story 1 built, sized in CSS.

**Testing seams for Phase 3.** The Tester owns every test change, the edits to story 1's suites included: W1's `X40` and `X86`, and any page test that counts the headings or reads only two `list-concepts` requests.

- The operation runs in the operations harness with its five callers and a seeded graph, among others:
  - a header with no superset by another author, keyed, which is a row with 0, 0 and 0;
  - an unkeyed header, which is no row;
  - a header with a description tag, one with only a json description, and one with neither;
  - a chain of two steps that reaches the concept word, and a chain of two that stops short;
  - a concept under the word through a set that is not a superset;
  - a concept with two parents, one chain reaching the word in three steps and one stopping short in one, where the word's chain wins;
  - two parents whose chains tie in length, where the names decide;
  - a loop of two concepts;
  - a concept with two supersets;
  - an unkeyed header's superset between two concepts;
  - no concept word installed, where nothing reads `is-word` or `reaches-word`;
  - a cursor from a `placement` read refused by a names read.
- `placementOf` runs as a pure function against small hand-built graphs.
- `explorerTable.js` runs under node, among others:
  - each sort in both directions, with the rows that come last;
  - the filter with case and with a nameless row;
  - every total line, with the 1-row last page both unfiltered and filtered;
  - page clamping;
  - "Go to page" with 0, a past-the-end number, text and a decimal;
  - the address both ways, with every unreadable part.
- The page renders under `test/helpers/jsxRender.js`, with `useSearchParams` mocked as story 1's page suite does, among others:
  - each "Sits under" reading's words and bold names, with no link;
  - the bars, "Not read" and the strip;
  - the choices disabled until the placement read ends, then their counts;
  - X77 while a sort waits, with "Previous" and "Next" disabled;
  - the first read that follows an address with a choice, and its failure panel;
  - X80 and "Clear the filter";
  - the triangle's names, and "Show all" with a stand-in measure;
  - AN3 and `aria-sort`;
  - the address written with `replace` after each control.
- A browser run with every `/api` route answered by a fake server covers by hand, in Light and in Dark, at full width and at 760 px:
  - R3-Concepts, R3-ConceptsPage2, R3-ConceptsOutside and R3-FilterNothing against the fake's rows;
  - the sticky heading row while the box scrolls;
  - the clamp with "Show all";
  - the bars of "Sits under" and of the choice counts;
  - "Go to page" with a fake of more than 1,000 rows.
- The check figures are confirmed by hand at review on the owner's instance, as story 1's were, once it runs this read or by the reads of the story's Planning evidence.

## Amendment 1 (2026-12-10, at Implementation): what the build settled

The build found three places where the built page departs from this ADR's text or adds to it. The owner ratifies them at the gate into Review.

*Note, 2026-12-10, at the gate into Review:* the owner ratified this amendment and accepted the story's three test corrections.

1. **The scroll box is as high as the window less the top bar.** Decision 6 gives it the height of the window less the top bar and the card's head and filter row. The head and the filter row have no fixed height: the head holds a caption, and the filter row wraps (item 2). So the box takes `calc(100vh - var(--top-bar-h))`. The page scrolls the card's head and filter row out of view, and then the box fills the window under the top bar, with its heading row stuck to its top.
2. **The filter row wraps.** The Implementation notes give it 60 px. Inside the card at 1440 px the row has 1,198 px. The filter box with its visible label (X79) takes 438 px, and X87's four choices take 824 px, so with their gaps the row needs 1,278 px. The choices wrap to a second line: the row is 112 px high at 1440 px and 164 px at 760 px. The Table card's 60 px filter row and the words of X87 cannot both hold at 1440 px. The book's close carries this back to the product team.
3. **A wide table keeps a minimum width, and Sits under keeps one line.** The design guide's Table card rule 2, B23 and R3-NarrowConcepts ask a wide table to set a minimum width in px and scroll sideways inside its box. Decision 6 names no width. `ExplorerTable` takes a `wide` prop, and a column takes a `oneLine` flag. The Concepts table passes both. Its minimum width is its width in a full window: the page less its padding and the card's two edges, `calc(var(--container-app) - 2 * var(--space-6) - 2 * var(--line-1))`, 1,230 px. Its Sits under cells keep one line. At 760 px the table keeps its 1,230 px and scrolls sideways in a box of 710 px, the page itself does not scroll sideways, and each row stays 48 px plus its line. A chain too long for its column widens the table, which then scrolls sideways in a full window too. The guide names no token for a table's minimum width, so the build derives it from the design system's tokens and adds none.

## Amendment 2 (2026-12-10, review round 1): what the fixes settled

Review round 1 found two bugs in the page and asked for proof of the placement statements. The fixes settle five points this ADR's text leaves open or states otherwise. The owner ratifies them at the gate into Review round 2.

*Note, 2026-12-10, at the gate into Review round 2:* the owner ratified this amendment.

*Note, 2026-12-10, review round 2's fix round:* items 1, 2, 3, 4 and 5 changed in their wording, and items 1 and 2 in what they settle. The owner ratifies the changes at the gate into Review round 3.

*Note, 2026-12-10, at the gate into Review round 3:* the owner ratified the changes.

1. **The filter box keeps its own text.** Decision 5 puts the view in the address. The router applies each write in a transition, so the address shows a write late, and a box whose value came from the address dropped keys and moved the caret. The box now keeps its text, and the texts it sent that the address has not shown. It takes the address's filter only when that filter is none of them: a change from outside, such as Back. The box follows the address when the router's location key or the filter changes. The router makes a new key for every navigation. So a render before a write lands keeps the texts sent. An address that moved and came back to the box's first text ends them. Every write carries the box's text. The page weighs a write against the last one it sent until the address shows that one, and keeps every part of the address outside the view.
2. **A sort that waits holds the order and the page shown.** Decision 4's "keeps the rows already shown" now holds on every page. While the column reads, the table shows the order and the page it last showed. A filter or a choice changed meanwhile applies at once, on the page the view names. The held view follows what the table shows. So when the table shows a filter typed, its deletion leaves page 1. When React draws the filter and its deletion together, the table never shows the filter, and it keeps the page it held. X77's `{a}` and `{b}` name the rows the sort will show: page 1 of the new order, or the page "Go to page" names meanwhile. Nothing writes the page back while the sort waits. When the read ends, the table opens that page of the new order.
3. **"Previous" and "Next" take `aria-disabled`.** Decision 4 and the Implementation notes say "disabled". The buttons stay focusable, so the press that reaches the last page keeps its focus, and a press on a disabled one does nothing. "Clear the filter" sends focus to the filter box.
4. **The heading terms line up with the body text.** A heading cell holds a control, so its term takes a control's side padding and starts 16 px from the cell's edge, as body text does (Table card, rule 4). The first heading's inset is the triangle's width, `--control-h`, so "Name" stands over the names at 52 px. The Table card's rule 7 gives the inset as `--space-12`. With the term's own 8 px, that inset would set "Name" at 56 px, 4 px past the names. The book's close carries this back to the product team.
5. **The page measures the clamp before paint, and again when the description changes size.** Decision 6 measures it after the description renders. The page now measures it before the first frame paints, so "Show all" never appears a frame late, and measures it again on a resize. No run checks either: node has no `ResizeObserver`, and no browser script measures a first frame or a resize.

## Measured (2026-12-10, review round 1)

The runs took place on 2026-12-10 on the implementer's machine, an Apple silicon desktop. The server was Neo4j 2026.01.4 Community, the version of ADR 0001's Measured section. The stack installs 5.26.10 (`Dockerfile`). Docker on that machine could not run a `neo4j:5.26` container for ADR 0001, and the owner chose this server for story 2 at the gate on 2026-12-10. So both statements ran on 2026.01.4 alone. The staging deploy gives them their first run on 5.26.

The server had its own data folder and listened for bolt on 127.0.0.1, away from the stack's ports. Its settings turned HTTP and auth off, and gave it a heap of 768 MB and a page cache of 384 MB. It carried the setup's constraints and indexes (`setup/neo4jConstraintsAndIndexes.sh`) and the tapestry-keys migration's rule `tapestry_key` and index `tapestry_node_uuid`. After the runs, the implementer removed the server, its data and its settings file.

A script wrote the graph. These parts came from story 2's Planning reads of the owner's instance:

- 92 keyed concept headers, each with its superset;
- 6 keyed concept headers with no superset;
- the 39 links between supersets;
- the concept word's header at the address the code reads for it.

The script made up the rest, to give the walk more to read than the owner's graph holds:

- A set inside 20 of the 39 links. The links statement then met 59 propagation links. The reads hold direct links between supersets and no set.
- 138 sets below the supersets, 0 to 3 under each, which placement never walks. With the 20 in the links, the graph held 158 sets. The owner's instance holds 181 sets, and the reads hold none of them.
- The elements, each held by a superset or by a set below one, and each with a json tag node. They filled the graph to 29,320 TapestryNodes, the size of the owner's Nodes table, and then to 202,000. The first size holds 28,972 elements. The owner's instance holds 2,933 list items.

The script also gave every header both header labels. The owner's instance holds 98 ListHeaders and 92 ConceptHeaders. The reads name 92 supersets, and the owner's instance holds 96 Superset nodes.

A second script called `graph list-concepts`' own `run` in its node process, with no HTTP. Each call took `placement`, `pov=everyone` and a limit of 200, the page's placement read. The script timed each statement through `graph.read`. One call sends five statements: the total, the names page, the descriptions, and the two placement statements. The Explorer's first load also sends the names read and the counts pages, and these runs timed neither.

**Both statements read back the seeded graph.** At both sizes, each of the 98 rows matched `placementOf` over the Planning reads, its reading and its chain step by step:

- the readings 1 is-word, 26 reaches-word, 13 outside, 52 under-none and 6 no-superset;
- the choices 98, 27, 65 and 6;
- tapestry: "Under graph, then word";
- draft nip: "Under custom nip, then written content. Outside the concept word".

The graph and the check both follow the Planning reads. So the check proves the statements read the structure the script wrote. It cannot see where the owner's graph differs from those reads.

**The plans.** The headers statement scans the two header labels alone (`UnionNodeByLabelsScan`). It made 970 database hits at both sizes, so its cost does not grow with the elements. The links statement starts from the supersets' label and walks up with `VarLengthExpand(Pruning,BFS)`, which reaches each node once. So a graph with many paths to one superset costs no more than its links. The statement made 5,698 database hits at 29,320 TapestryNodes and 1,217 at 202,000, and returned no element. The plans do not show why the hits fell as the elements grew.

Cold is the first call after a restart of the server, which empties its page cache, its query plans and its JIT. Warm is the three calls after it.

| One call, in ms | 29,320 TapestryNodes | 202,000 TapestryNodes |
|---|---|---|
| Cold | 817 | 784 |
| Cold: the two placement statements | 95 + 82 | 88 + 80 |
| Warm, three runs | 39 · 28 · 25 | 37 · 26 · 22 |
| Warm third run: the two placement statements | 4.5 + 4.0 | 4.4 + 3.8 |

The warm calls took 22 to 39 ms, under the Consequences' 500 ms, so the figures need no new decision. A cold call took 784 to 817 ms, and its two placement statements took under 180 ms of it.

**On staging (2026-12-10, after the story's merge).** The staging instance ran the merge commit `feb992621` on Neo4j 5.26.10, the stack's version. On the owner's yes, one read-only SSH session called `graph list-concepts` through the container's loopback, with `placement`, `pov=everyone` and a limit of 200. It answered 200 twice, in 0.10 s and 0.09 s over HTTP inside the container, for 57 concepts with no cursor. Every row held a reading and a chain that agree:

- 1 is-word, the concept word itself; 28 reaches-word, 19 of them in one step and 9 in two; 21 under-none; 7 no-superset; and no outside;
- every reaches-word chain ends at the concept word, and no chain names a concept twice or the row's own concept;
- the choices read 57, 29, 21 and 7.

So both statements run on 5.26.10 and give answers of the shape the Planning reads gave. The check read the answer alone: it did not rebuild staging's graph to compare each chain.

## Out of scope

- Server-side sorting, filtering and paging, and the strip X35 at work: the Nodes table, queue story 14.
- Links on a concept's name, in Name and in "Sits under": story 3.
- The hint on a heading's term: story 26. "Preview" (X69): story 25.
- The graph in view in the address, and the Concepts table inside a tapestry: stories 20 and 22.
- Bringing a concept under the concept word: Phase 2 (open question 15).
- Any change to `/summaries`, `ui/src/utils/conceptCounts.js` or AGENTS.md's orientation calls.
