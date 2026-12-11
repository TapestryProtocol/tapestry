# ADR 0003: The concept page, its reads and its addresses

**Status:** Accepted
**Date:** 2026-12-10
**Story:** `engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md`

## Context

Story 3 gives each concept a page of its own under the Explorer. The page has a head (K3), three tabs (X177's first three) and a body for each tab. "Overview" holds the names, the description, the three counts, the card "Under which concepts" and the card "Tapestries that list this concept". "Elements" lists every element down the class thread, each with the sets that hold it directly. "Sets" lists every set from the superset down, each with the sets it sits inside and its count of direct elements. `tapestry-explorer-read` #4 adds three more tabs to the same page.

### What stories 1 and 2 left

- `graph list-concepts` (`src/operations/catalog/graph/list-concepts.js`) answers every keyed concept header in name order, each with its description, and on request its counts (`counts`) and its placement (`placement`: `{ reading, chain }`). Its counts come from `_conceptParts.js`'s `countParts` and `_walk.js`'s `countElements`. Its placement comes from `_conceptParts.js`'s `placementGraph` and `placementOf`, which read the class threads at a superset or above one and never read elements (ADR 0002 Decision 2).
- `graph list-elements` answers a concept's or a set's elements through the class thread, a page at a time in tapestryKey order, each as `R.NODE`. Its walk is `_walk.js`'s, the one the element count uses.
- `graph describe-concept` answers one concept in one answer with no paging. It lists up to 50 sets and the first 10 elements, and works out which fields the elements use. It answers names and a description through `_concepts.js`'s `headersByKey`.
- No read answers a concept's sets with what each holds and sits inside, and no read answers which tapestries list a node.
- The Explorer is one route, `/explorer/concepts` (`EXPLORER_PATH`), whose element `ExplorerPage` holds the gate (ADR 0001 Decision 3), the frame and the Concepts table. The Concepts table reads its view from the address and writes it back with `replace` (ADR 0002 Decision 5). The table rules run in the page over rows it holds (`src/lib/explorerTable.js`, `ExplorerTable.jsx`; ADR 0002 Decision 4).
- `src/lib/explorerWords.js` holds X85 and X79 as single strings, the Concepts table's forms. The words file gives X85 four forms and X79 six.

### What the owner's instance holds (read-only reads, 2026-12-10, the story's Planning evidence)

92 concepts with a superset. The concept word holds 1,408 elements and 49 sets, more than any other. The physics glossary entry has 32 sets. The concept tapestry holds 7 tapestries. Each tapestry's JSON lists nodes under `graph.nodes`, each entry an object whose `uuid` is a node's address, as `src/operations/catalog/export/_scope.js`'s `listed` reads a graph's list. 56 concepts are listed by at least one tapestry.

### Concepts touched

The page reads the firmware concepts the story names, each at `39998:<SBA>:<slug>`: concept-header, superset, set, class-thread, word, tapestry, concept-graph, core-nodes-graph and property-tree-graph. The code resolves `<SBA>` at runtime through firmware's `conceptUuid` (`_concepts.js`'s `firmwareUuid`), as story 2 finds the concept word. This phase read no live graph. The Planning evidence read the owner's instance on 2026-12-10, and the review confirms the handles there again.

### Constraints

- The Explorer only reads (D3). Every Explorer read sends `pov=everyone` (D2, design call 27).
- Each count on "Overview" equals the concept's row in the Concepts table, and the sets and elements counts equal the totals of the tables they open (D7). Each table's rows follow the walk its count follows.
- Each table sorts, filters and pages by story 2's rules (B4), and its view lives in the address.
- Queue story 7 sets the address grammar later. The form chosen here moves in one place.
- A read is an operation of the catalog, built from one declaration (`docs/STACK.md`), open to the owner and admins alone. A new operation adds its catalog row, moves "At a glance" and `docs/STACK.md`, and the six suites that check the catalog's counts derive them from its rows (`test/helpers/operationsCatalog.js`).
- No new lint or build tooling. The pure modules stay CommonJS with no requires, behind a `@tapestry/` alias.

## Options considered

### Option A: extend the reads that count, and add two reads for what no read answers

`graph list-concepts` answers one concept on request, with its names, so the page's head and its counts come from the read the Concepts table uses. `graph list-elements` answers each element's direct sets on request. Two new reads answer what nothing answers today: `graph list-sets`, a concept's sets with what each holds and sits inside, over `setsWalk`; and `graph list-tapestries`, the tapestries, on request only those whose list names a node. The page holds every row of each table and runs story 2's rules over them.

- Pros. Every count and every table total comes from the walk that counts it, so D7 holds by construction. Two new rows in the catalog, each a read an agent can use apart from the Explorer: queue story 22 and the picker need `list-tapestries`, and queue story 12 can take `list-sets`. One set of table rules for every table.
- Cons. `list-concepts` takes a second shape, one concept. The page reads the word concept's 1,408 elements in eight requests before its table shows.

### Option B: one read for each tab of the concept page

A new read for each part: `graph concept-overview`, `graph concept-elements`, `graph concept-sets`, shaped for the page, each paging, sorting and filtering on the server.

- Pros. One request a tab. A large table shows its first page without reading the rest.
- Cons. Three reads shaped for one page in a catalog that agents use. Each repeats a walk that a count already holds, so a count and its table can drift. Server sorting by "Directly in these sets" or "Sits inside" needs those words in Cypher. Story 2's rules would run in two places, and the view's rules (B4) in a second form.

### Option C: page `graph describe-concept`'s lists

Give `describe-concept` cursors for its sets and elements, and read the page from it.

- Pros. No new operation.
- Cons. `describe-concept` is one answer with no paging by design (ADR graph-operations-first-slice/0065), and every caller changes with it. It also works out which fields every element uses, which reads each element's JSON, so the word concept's answer reads 1,408 JSON documents for a head.

## Decision

We chose **Option A**. It keeps each count and its table on one walk, which D7 asks, and its two new reads serve agents and later stories. The cost of eight requests for the word concept's Elements table is measured at Implementation (Decision 11).

### Decision 1: `graph list-concepts` answers one concept, with its names

- **`concept`**, a new input: a tapestryKey (`KEY_PATTERN`). With it, the answer holds that concept header's row alone, judged by the point of view as every row is. A header the point of view leaves out answers no row, with `leftOut` 1. `counts` and `placement` work as for every row. `concept` joins the cursor's scope, `R.scopeOf([counts, placement, pov.name, concept])`.
- **Two refusals, with `concept` alone.** `unknown-node` (404) when no node of the graph has the key, a change entry aside. `not-a-concept` (409) when the node is not labelled `ConceptHeader` or `ListHeader`. Each takes the words and the `{ input: 'concept' }` of `list-elements`' refusal of the same code. A header with no superset is a row, as in the full list.
- **Every row gains `names`**, `{ singular, plural }`, each a string or null, from the `headersByKey` read the description already uses, so it costs no statement.
- **Every row gains `hasSuperset`**, a boolean: whether the header points through the class thread's initiation to a node labelled `Superset`. Placement's `no-superset` reading follows the same test. The Concepts table needs it from the names read, to draw each Name cell as a link or as plain text at once.
- **Placement gains `steps`.** Each step of `chain` gets its step in `steps`, the same length, in the same order: `{ superset: { tapestryKey, name }, set: { tapestryKey, name } }`. For a step from concept A to concept B, `set` is the node that holds a superset of A directly through the class thread's propagation, on a way up to a superset of B that passes no other concept's superset (the parent relation of ADR 0002 Decision 2). `superset` is that superset of A. With several, the read takes the superset of A, then the holder, by name from A to Z without case, then as written, then by tapestryKey. A name or a key it cannot read answers null. `placementGraph` reads one more statement for it: the tapestryKey and the name of each node its links and supersets name, by `elementId`. That statement reads structure alone, as the other two do.
- **The answer gains `word`** with `placement`: the concept word's tapestryKey, or null. A page links the bold "word" of X88, X90 and X91 with it.

### Decision 2: `graph list-elements` answers each element's direct sets

- **`sets`**, a new boolean input (default false). With it, each element carries `sets`: each node of the listed walk's sets that holds the element directly through the class thread's termination, once, as `{ tapestryKey, name }`. For `concept`, the walk's sets are `setsWalk`'s: the superset and every set below it. For `set`, they are the set and every set below it. The listed concept's superset, or the listed set, comes first when it holds the element, then the rest by name from A to Z without case, then as written, then by tapestryKey. A set keyed `{}` or with no key answers a null tapestryKey.
- **One statement a page.** After the page statement, one statement takes the page's keys and walks back up to the listed concept or set. The walk, the count, the order and the paging stay `_walk.js`'s, unchanged, so the table's total equals the concept's element count.
- `sets` joins the cursor's scope.

### Decision 3: a new read, `graph list-sets`

`src/operations/catalog/graph/list-sets.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Input.** `concept` (a concept header's tapestryKey, required), `pov`, `limit`, `cursor`. Refusals: `unknown-node`, `not-a-concept`, `R.UNKNOWN_POV`, `R.INVALID_CURSOR`.
- **Rows.** Every node `setsWalk(T)` reaches from the concept's header, once, with a tapestryKey other than `{}`: the walk and the filter `countParts` counts with, so the rows equal `counts.sets`. A set is structure and counts whoever wrote it (ADR 0001 Decision 1).
- **A row.** `R.NODE` (`tapestryKey`, `name`, `address`, `author`, `own`), and:
  - `superset`: true for a node the header points to through the class thread's initiation, false for every other row, another concept's superset among them;
  - `inside`: every node that holds it directly through the class thread's propagation, once, from this concept's thread or another's, as `{ tapestryKey, name }`, by name from A to Z, then as written, then by tapestryKey. A holder keyed `{}` or with no key answers a null tapestryKey;
  - `elements`: how many keyed elements it holds directly through the class thread's termination, each once, that the point of view keeps.
- **Order and paging.** tapestryKey order, `limit` a page, a cursor over the last key, as C1 asks. The page sorts.
- **The answer.** `{ concept, pov, total, sets, cursor }`. `total` counts every row across the whole list.

### Decision 4: a new read, `graph list-tapestries`

`src/operations/catalog/graph/list-tapestries.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Rows.** Every element of the instance's firmware concept tapestry (the header at `firmwareUuid('tapestry')`), through `_walk.js`'s walk from that header, judged by the point of view as `list-elements` judges elements. With no such header, the answer is empty.
- **`lists`**, an optional tapestryKey. With it, the read keeps a tapestry when its own list, `graph.nodes` in its JSON, holds an entry whose `uuid` equals the address of the node keyed `lists`. It reads the list as export reads a graph's list: `_scope.js`'s `jsonOf` (the json tag) and `listed`, which that module exports for it, so one list is read one way. A key that names no node refuses `unknown-node`. A node with no address is listed by no tapestry.
- **A tapestry whose JSON it cannot read** is judged listing nothing, and the answer counts it in `unread`.
- **A row.** `R.NODE`. **Order and paging.** tapestryKey order. With `lists`, a page holds up to `limit` tapestries that list the node, and the read reads the walk in chunks until it has them.
- **The answer.** `{ lists, pov, kept, leftOut, unread, tapestries, cursor }`. `kept` and `leftOut` count over the tapestries the walk reaches, as `list-elements` counts.
- Queue story 22 and the picker of graphs read the same operation without `lists`.

### Decision 5: the address and an inner route table

- **The spelling.** `/explorer/concept/{tapestryKey}` opens a concept on "Overview". `/explorer/concept/{tapestryKey}/elements` and `/explorer/concept/{tapestryKey}/sets` open its tables, each with its own view in the query (`filter`, `sort`, `dir`, `page`, ADR 0002 Decision 5). `tapestry-explorer-read` #4 adds `properties`, `core` and `relationships`, the table steps of B24.
- **One module builds them.** `src/lib/explorerAddress.js`, pure CommonJS behind `@tapestry/explorerAddress`, holds `CONCEPTS_PATH` (`/explorer/concepts`), `TABS` (`['overview', 'elements', 'sets']`), `conceptPath(key, tab)` and `tabOf(segment)`. Every link the Explorer draws takes its address from it, so queue story 7 changes one module and the route table.
- **The inner route table.** `ui/src/pages/explorer/explorerRoutes.jsx` exports the Explorer's child routes. `App.jsx` mounts them under one route, `{ path: '/explorer', element: <ExplorerPage />, children: explorerRoutes }`, which replaces today's two Explorer routes:
  - index: a redirect to `concepts`, with `replace`;
  - `concepts`: the Concepts page (K1's head and the Concepts table);
  - `concept/:key`: the concept page, whose own children are an index route for "Overview" and `elements` and `sets`;
  - any other path under the concept, or under `/explorer`, redirects with `replace` to the concept's "Overview" or to the Concepts table.
- **The gate stays mounted.** `ExplorerPage` keeps the gate and the frame, and renders the matched child through `<Outlet>`, keyed by the gate's count of opens, so every child starts its reads afresh each time the gate opens (ADR 0001 Decision 3). The outlet's context passes `onReadStatus`. A move between Explorer pages starts no role check.
- **History.** Each tab is a router `Link`, so a press adds an entry. A table's view changes the address with `replace`, as story 2 built. Back from a concept's page returns to the Concepts table's address with its view, and the table reads again (Consequences).
- **The concept page stays mounted across its tabs**, so its own read runs once per concept, keyed by `:key`.
- `EXPLORER_PATH` in `avatarMenuLinks.js` keeps its value and equals `CONCEPTS_PATH`.

### Decision 6: the page's reads and their states

Every read sends `pov=everyone`. A 401 or 403 from any of them goes to the gate, as in story 1.

| Part | Read | While it reads | When it fails |
|---|---|---|---|
| The page (head, tabs, "Names", "Description") | `list-concepts?concept={key}&pov=everyone` | X85 "Reading this concept…" in the main area, the top bar kept | X43 "The Explorer could not read this concept." with "Try again" |
| The three counts | `list-concepts?concept={key}&counts=true&pov=everyone` | a still bar in each | X40 "Not counted" in each, under the strip X43 for "the counts" |
| "Under which concepts" | `list-concepts?concept={key}&placement=true&pov=everyone` | skeleton lines under the title | X43 for "the concepts this concept sits under" |
| "Tapestries that list this concept" | `list-tapestries?lists={key}&pov=everyone&limit=200`, every page | skeleton lines under the title | X43 for "the tapestries that list this concept" |
| Elements | `list-elements?concept={key}&sets=true&pov=everyone&limit=200`, every page | X85 "Reading the elements of the concept **{concept}**…" over still skeleton rows | X43 for "the elements of the concept **{concept}**" |
| Sets | `list-sets?concept={key}&pov=everyone&limit=200`, every page | X85 "Reading the sets of the concept **{concept}**…" over still skeleton rows | X43 for "the sets of the concept **{concept}**" |

- The page read runs first. The head, the tabs and the tab's body show once it answers. "Overview" then starts its three reads side by side.
- On "Overview", "{n} sets" and "{n} elements" link to their tabs through `conceptPath`. "{n} properties" stands as plain text until `tapestry-explorer-read` #4.
- The card "Tapestries that list this concept" names the tapestries by name from A to Z, compared as the Concepts table compares names, each as plain text until queue story 12.
- Each "Try again" repeats its own read alone, and the rest of the page stays.
- A table shows once every page of its read is in, as the Concepts table does, and then behaves as story 2 built it (X77, X35).
- `ui/src/pages/explorer/readAll.js` takes the Concepts table's `readPage` and `readAll`, given a path and the answer's list field, and every table and card reads through it.

### Decision 7: a key that names no concept with a superset

The page read answers one of four ways, and the page shows:

| The page read answers | The page shows |
|---|---|
| a row with `hasSuperset` | the concept's page |
| `unknown-node` (404) | X49 as its title, X50 with the key, and the link "Go to Concepts" (X51) |
| a row without `hasSuperset` | the header's name as its title (X84 when it has none), X100 "This concept header has no superset in this graph, so it has no sets, properties or elements here.", and "Go to Concepts" |
| `not-a-concept` (409) | the node's name as its title (X84 when it has none), and "Go to Concepts" |

- X100 is P6's own sentence, and it is true of such a header. Queue story 16 builds P6 in full.
- For any other node (a word, a set, a superset, a property) the words file holds no sentence that is true. The page names the node and offers the way back, and states nothing. Queue stories 4 and 12 later send such an address to the node's own page (B25). The book's close asks the product team for a line.
- For the name, the page reads `graph resolve?ref={key}&pov=everyone&limit=1` after a 409. If that read fails, the page shows X43 for "this concept" with "Try again".
- The owner chose this rule at the Architecture gate on 2026-12-10. The two others were: (b) every such address goes to the Concepts table with `replace`, and shows nothing; (c) both kinds show the node's name and "Go to Concepts", and X100 waits for queue story 16.

### Decision 8: the Elements and Sets tables

Both run story 2's rules through `ExplorerTable` and `explorerTable.js`, with no filter choice but "all", and no description, so no row has a triangle.

- **Elements.** Columns "Name" and "Directly in these sets" (X102's first two). The second sorts by the words its cell reads when closed. The filter box reads "Filter these elements by name" (X79's third form). The nouns are "element" and "elements", and the total line's one-page form is X94's or W6's. A concept with no elements shows X107 and X108 in the table's place, with no total line.
- **Sets.** The caption CP4 heads the card. Columns X121: "Name", "Sits inside", "Elements directly in it". This concept's superset carries the caption "superset" (X183's second form) under its name. "Sits inside" sorts by the words its cell reads when closed, and reads "No set" (X148) with no holder. "Elements directly in it" sorts by number. The filter box reads X79's fourth form. The nouns are "set" and "sets".
- **A list in a cell.** `ui/src/pages/explorer/MoreList.jsx` shows the first two names, then "and {n} more" (X82) as a text button. A press shows every name and the button then reads "Show less" (X70). Which cells are open is page state and stays out of the address. Names stand as plain text: element names until queue story 4, set names until queue story 12.
- **The cell's words** come from one pure function, so the cell and its sort read the same words: the first two names in the read's order, joined by a comma and a space, then X82 when more stand. The cell draws them as screens R3-CustomNipElements and R3-DogSets draw them.

### Decision 9: the Concepts table's links

- A Name cell is a link to the concept's "Overview" when its row has `hasSuperset`, and plain text otherwise (X92's rows wait for queue story 16).
- In a "Sits under" cell each bold concept name is a link to that concept's "Overview": each step of the chain, and the bold "word" of X88, X90 and X91 through the answer's `word`. `explorerConcepts.js`'s `sitsUnderParts` gives each bold part its tapestryKey for this.
- A press on the rest of a row does nothing (design call 28).

### Decision 10: the words

- **X85 and X79 hold their forms.** `WORDS.X85` becomes the words file's four strings, `WORDS.X79` its six, as `WORDS.X40` holds two. The Concepts table takes the first of each.
- **A fill that holds bold and a slot.** `explorerWords.js` gains `within(template, slot, inner)`: the template with `{slot}` replaced by `inner` as written, its bold marks and its own slots kept, for `parts` to fill. So "The Explorer could not read the elements of the concept **dog**." is `parts(within(WORDS.X43, 'name', FILLS.elementsOf), { concept: 'dog' })`, with "dog" in bold.
- **FILLS gains** `thisConcept` ("this concept"), `under` ("the concepts this concept sits under"), `tapestries` ("the tapestries that list this concept", X43's own example), `elementsOf` (X85's third form without "Reading " and the closing ellipsis), `setsOf` ("the sets of the concept **{concept}**", the story's words), and the nouns of the two tables (X80's "element" and "set", and their plurals for X73).
- **WORDS gains** K3 (`{ kind, sentence }`), L4, W6, X49, X50, X51, X82, X93, X94, X95, X96, X97, X98, X100, X102, X107, X108, X121, X148, X177, X183 and CP4, each by its id and verbatim.
- **Pure logic.** `src/lib/explorerConcept.js`, behind `@tapestry/explorerConcept`, holds the page's rules so a node suite can drive them: a count's words (X94, W6, `toLocaleString('en-US')`); the card "Under which concepts" as lines of parts (X96 for each step, then X97 for `outside` and `under-none`, X88 for `is-word`); the Names row (X93, the forms the header holds); the cell words of Decision 8; and the outcome of the page read (Decision 7).

### Decision 11: measured at Implementation

Before Review, the Implementer measures three reads on the setup of ADR 0002's Measured section, with the owner's yes before any setup: the word concept's Elements read with `sets`, every page; its `list-sets`, every page; and `list-tapestries` with `lists`. The graph takes the owner's instance's shape from the Planning evidence. If the Elements read of a concept of 1,408 elements takes more than 2 seconds in all, Implementation stops and brings it back to the owner with server paging as the option.

## Consequences

- Each count on "Overview" comes from the read and the walks the Concepts table uses, and each table total from the walk its count uses. D7 holds by construction.
- `graph list-sets` and `graph list-tapestries` join the catalog: "At a glance" reads 76 operations, and "Graph reads" 14. (*Note, 2026-12-11, at the merge of staging before the PR:* staging adds `graph batch`, so "At a glance" reads 77.) `list-concepts` and `list-elements` change their rows. `docs/STACK.md` states the operations built again. No firmware changes.
- The address module and the route table hold the spelling, so queue story 7 can move it. A link kept from this story still opens after that move only if story 7 redirects the old form.
- A concept's tables hold every row in the page. The word concept's Elements table takes eight requests before it shows. A concept of 20,000 elements takes 100. The Nodes table of queue story 14 is the first table that pages on the server, and can move Elements to that form if the measure asks.
- Back to the Concepts table reads it again: names, placement and counts. The view comes back from the address. The page holds no cache, so the counts it shows are read on that visit (principle 3).
- `graph list-tapestries` follows the firmware concept tapestry only. A tapestry wired under another author's concept of tapestries is not listed until it is wired under the firmware concept.
- Decision 7's rule for a node of another kind names the node and states nothing. The book's close carries the request for a line back to the product team.
- **Firmware reinstall required?** No.

## Implementation notes

Server:

- `src/operations/catalog/graph/list-concepts.js`: the `concept` input and its two refusals; `names` and `hasSuperset` on every row; `word` with `placement`. Its description and result schema say each.
- `src/operations/catalog/graph/_conceptParts.js`: `placementGraph` reads the names and keys its links name (a third statement); `placementOf` answers `steps` beside `chain`, by Decision 1's rule.
- `src/operations/catalog/graph/list-elements.js`: the `sets` input and its statement over the page's keys.
- `src/operations/catalog/graph/list-sets.js` and `list-tapestries.js`: new, each one declaration that `src/operations/index.js` makes into a route, an access entry, a `/docs` entry, a CLI command and a line of the listing.
- `src/operations/catalog/export/_scope.js`: exports `jsonOf` and `listed`, unchanged.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: rows for `list-sets` and `list-tapestries`; the `list-concepts` and `list-elements` rows; "At a glance". `docs/STACK.md`: the operations built.

Page:

- `src/lib/explorerAddress.js`, `src/lib/explorerConcept.js`: new, pure CommonJS, each with its alias in `ui/vite.config.js`.
- `src/lib/explorerWords.js`: Decision 10. `src/lib/explorerConcepts.js`: `sitsUnderParts` gives each bold part its key.
- `ui/src/App.jsx`: one `/explorer` route with `explorerRoutes` as its children, in place of today's two.
- `ui/src/pages/explorer/`: `explorerRoutes.jsx`, `ConceptsPage.jsx` (K1's head, moved out of `ExplorerPage`, and the Concepts table), `ConceptPage.jsx` (the page read, the head, the tabs as a `nav` named by L4, and its outlet), `ConceptOverview.jsx`, `ElementsTable.jsx`, `SetsTable.jsx`, `MoreList.jsx`, `Tabs.jsx`, `NotFound.jsx` (Decision 7's four outcomes), `readAll.js`.
- `ExplorerPage.jsx` renders `<Outlet>` keyed by the gate's count of opens. `ConceptsTable.jsx` reads through `readAll.js` and draws Decision 9's links. `ExplorerTable.jsx` shows no choice row for a table whose only choice is "all". `FailurePanel.jsx` takes a title as parts, for a fill with bold.
- The description on "Overview" clamps at six lines with X70, measured before paint as ADR 0002 Amendment 2 measures the table's clamp.

## Out of scope

- The tabs "Properties", "Core nodes" and "Relationships", and their reads: `tapestry-explorer-read` #4, with its own ADR.
- The marks in "Elements" and their reads: queue story 6.
- Links from element names, set names and tapestry names, and X99: queue stories 4 and 12.
- The page of a concept header with no superset (P6) and the not-found page in full: queue stories 16 and 8.
- The address grammar, the trail and "Copy link": queue story 7.
- Server paging for a concept's tables: a later ADR, if Decision 11's measure or the Nodes table asks for it.

## Measured (2026-12-10, Implementation)

The runs took place on 2026-12-10 on the implementer's machine, on the owner's yes, with the setup of ADR 0002's Measured section. The server was Neo4j 2026.01.4 Community with its own data folder, and it listened for bolt on 127.0.0.1 away from the stack's ports. HTTP, auth and the usage report were off. Its heap was 768 MB and its page cache 384 MB. It carried the setup's constraints and indexes and the tapestry-keys migration's rule and index. The stack installs 5.26.10, so the staging deploy gives these reads their first run on 5.26. After the runs, the implementer removed the server's data and its settings file.

A script wrote the graph. Story 2's Planning reads gave its concepts: 92 keyed concept headers with their supersets, 6 keyed headers with none, and the 39 links between supersets, every other one through a set. Story 3's Planning reads gave the word concept's figures:

- The sets walk from word reaches 49 sets, its superset among them.
- The walk to elements reaches 1,408 elements. 1,128 sit directly in one set, 224 in two and 56 in three: 1,744 direct memberships.
- The concept tapestry holds 7 tapestries. Their JSON lists 2, 3, 23, 4, 41, 8 and 24 nodes, as the owner's do. Two of them list the concept word.
- Elements outside word fill the graph to 29,320 TapestryNodes, the size of the owner's Nodes table. Each element has a json tag.

A second script called each read through `callOperation` in its node process, with no HTTP: the input check, then the operation's `run`. Each read went as the page sends it, with `pov=everyone` and a limit of 200, page after page until no cursor came back. The script timed each request, and each statement through `graph.read`. Cold is the first call after a restart of the server, which empties its page cache, its query plans and its JIT. Warm is the three calls after it. A restart came before each read.

| The whole read, in ms | Requests | Cold | Warm, three runs |
|---|---|---|---|
| `list-elements` with `sets`, the word concept | 8 | 1,335 | 175 · 135 · 125 |
| `list-sets`, the word concept | 1 | 782 | 45 · 35 · 33 |
| `list-tapestries` with `lists`, the word concept | 1 | 744 | 24 · 19 · 19 |

- The cold Elements read spent 918 ms on its first request and 179 ms or less on each of the other seven. Each request sends four statements: the concept's lookup, the count, the page and the page's direct sets. The count runs on every page.
- Each answer matched the graph the script wrote. Elements answered 1,408 rows, each once, with 1,744 direct sets, the figure a plain statement counts. Sets answered 49 rows, one of them the superset. Tapestries answered the two that list word, with 7 kept and 0 unread.

**Against Decision 11's bound.** The cold Elements read took 1.34 s in all, under the 2 s bound. So Implementation goes on, and the concept's tables keep every row in the page. The graph holds one size, the owner's. Each walk starts at the concept's header and never reaches the elements outside word.

**On staging (2026-12-11, after the story's merge).** The staging instance ran the merge commit `35e6e8b03` on Neo4j 5.26.10, the stack's version. On the owner's yes, one read-only SSH session called the four reads through the container's loopback, with `pov=everyone`, for seven concepts. It followed each table to its last page. All 39 calls answered 200. `graph list-concepts` with counts and placement answered 57 concepts in 865 ms over HTTP inside the container. The script timed 32 of the calls, and no other timed call took more than 381 ms.

| Concept | Reading | Elements, counted and listed | Sets, counted, listed and total | Tapestries that list it |
|---|---|---|---|---|
| word | is-word | 507 and 507, in three pages | 53, 53 and 53 | test tap, test tapestry |
| json schema | reaches-word, through validation tool | 46 and 46 | 1, 1 and 1 | none |
| tapestry | reaches-word, through graph | 4 and 4 | 1, 1 and 1 | none |
| nostr relay | reaches-word | 12 and 12 | 14, 14 and 14 | none |
| graph rule | under-none | 12 and 12 | 1, 1 and 1 | none |
| cat | under-none | 0 and 0 | 1, 1 and 1 | Tapestry for Cat, Tapestry for Organism |
| bengal cat | under-none | 0 and 0 | 1, 1 and 1 | Tapestry for Cat |

- Each concept's row from `list-concepts` with `concept` equals its row in the full list.
- Each count equals the rows its table lists (Decision 7). Every element carries its sets, one to four for word's. Each concept's sets hold one superset.
- `graph list-tapestries` with no `lists` answered staging's four tapestries. With `lists`, none was unread, and the owner's point of view gave the same rows as everyone's.
- word's Elements read took 234, 240 and 74 ms for its three pages of 200, 548 ms in all, under Decision 11's bound of 2 s.

So the four reads run on 5.26.10 and give answers of the shape the measured runs gave. The check read the answers alone: it did not rebuild staging's graph to compare each row. An earlier run of the same calls read the answers' `{success, data}` wrapper wrongly and counted no rows; its calls answered 200 too.

## Amendment 1 (2026-12-10, review round 1): what the fixes settled

Review round 1 found two places where the build contradicts the story's own words, and seven smaller ones. The owner ruled at the round 1 gate: fix every finding. The fixes settle four points this ADR's text leaves open or states otherwise. The fix rounds after reviews 2 and 3 corrected the record of items 1, 2 and 4. The owner ratifies this amendment with Amendment 2 at the gate where the review passes. The gates after rounds 2 and 3 ruled to fix every finding and settled neither amendment.

1. **A key that is no tapestryKey at all shows the not-found state.** `graph list-concepts` refuses such a key with 400 `invalid-input` on the input `concept`, before any lookup. In Decision 7's table, that answer joins `unknown-node` (404) in one row: the page shows X49 as its title, X50 with the key as written, and "Go to Concepts". So the page read answers one of five ways, and the page still shows one of four outcomes. Any other 400 stays a failed read. The story's criterion "Addresses" and the design guide's B24 ask for this. The test plan had fixed the opposite, and the owner ruled for the criterion.
2. **The card "Under which concepts" links its concept names.** Each bold name of another concept opens that concept's "Overview" through `conceptPath`, and each bold "word" of X97 opens the word's through the placement answer's `word`. This concept's own name and X88's "word" stay text, as do the set names until queue story 12. `underLines` takes the answer's `word` as a fourth argument and gives each such bold part its tapestryKey as `key`, as `sitsUnderParts` does for Decision 9. The story's planning call Q3 asks for this. The links join Decision 6's bullets on "Overview", and `underLines` is part of Decision 10's pure logic. Decision 1 says a page links the bold "word" of X88, X90 and X91: that sentence means the Concepts table's "Sits under" cells. On the word's own "Overview", X88's "word" would open the page it stands on, so it stays text.
3. **The reading states follow the design guide.** In Decision 6's "While it reads" column:
   - each of the two cards holds its title, then X85's fourth form for its fill (`under`, `tapestries`) in a status region, then three bars of 320, 240 and 96 px, 12 px apart (Mounted card);
   - the page holds X85 "Reading this concept…", then a bar of 320 by 16 px for the title on the page ground, then a mounted card with three bars (Page frame).

   Each caption arrives in its region a render after the region, as the tables' captions do, so a screen reader hears it (B34). `ui/src/pages/explorer/Reading.jsx` draws a card's state. A mounted card takes `--space-6` of padding, and its title is an `h2` in the class `h4`. K3's sentence is no wider than `--container-prose` (Title block).
4. **A cell that holds the more button takes the control padding.** Decision 8's lists put a 44 px button in a cell whose text padding made the row 69 px. `ExplorerTable`'s column gains `control(row)`. Where it is true, the cell takes the Table card's control padding (rule 4). A row whose names fit one line then keeps 48 px and a line, 49 px in all. The two list columns pass it, true past two names. The names take the button's side padding on each line, so they start 16 px from the cell's edge.
   - The line that holds the button stands 44 px and every other line 20 px. The cell adds 2 px of padding above and below, and the row its 1 px line. So a cell of two lines makes a row of 69 px, and a cell of three lines, such as an open row of five names at 1,440 px, a row of 89 px.
   - In a row taller than one line, the names' first line starts at the top of the cell's content, under its 2 px of padding. The box of their words starts 4 px under the cell's top. The other cells' words stand mid-row, since table cells align to the middle. Rule 4 speaks of a cell that holds a control alone. The book's close takes this case up.

*Smaller fixes with no Decision of their own:* `graph list-concepts`' description names `steps` beside `reading` and `chain`. OPEN.md row `2026-12-10-tapestries-read-needs-tapestry-in-kernel` records that `graph list-tapestries` needs `tapestry` in the installed-firmware kernel before `firmwareUuid` moves onto it. LT15 reads a node more tapestries list than one chunk holds.

## Amendment 2 (2026-12-10, review round 2): what round 2's fixes settled

Review round 2 found that the code fixes every round 1 finding, and asked one more change to the code. The owner ruled at the round 2 gate: fix every finding. The owner ratifies this amendment with Amendment 1 at the gate where the review passes.

1. **Each card's status region stands in every state.** Under Amendment 1, item 3, a card's region stood only while the card read. So the caption after "Try again" arrived in a new region, and B34 asks for a region that stands before its words. Each of the two cards now keeps its region right after its title, whether it reads, failed or has read, as the tables keep theirs. `Reading.jsx` exports `Status`, the region, and `Bars`, the three bars. The region takes its first caption a render after it first stands.
2. **One component draws the links of parts.** `Parts.jsx` draws a bold part with a key as a link to that concept's "Overview". The Concepts table's "Sits under" cells and the lines of "Under which concepts" both draw through it, so the two stay in step (round 2, Note 2).

*Note, 2026-12-11, at the gate after review round 5 and the check of its fixes:* the owner ratified Amendments 1 and 2.

## Amendment 3 (2026-12-11, the merge of staging before the PR): tapestry joins the reader's table

Staging's story `graph-operations-first-slice` #93 moved `firmwareUuid(slug)` onto the installed-firmware reader's `conceptAddress`. The reader answers an address with no read only for the slugs of its table, `KERNEL.slugs` in `src/lib/installedFirmware.js`. That table is the list of concept slugs code names (ADR `graph-operations-first-slice/0080`, Decision 2). It is apart from the firmware's kernel of four concept headers. Decision 4's rows start from `firmwareUuid('tapestry')`, and `tapestry` was outside the table. So on an instance with no installed list, the read would answer no rows, and GN9 of `names-from-reader` fails on a slug code names outside the table.

The owner ruled at the merge: `tapestry` joins the table, which holds seventeen slugs. Decision 4 stands as written. The suites that pin the table's size take seventeen (test plan, "The merge of staging"), and the ledger row `2026-12-10-tapestries-read-needs-tapestry-in-kernel` closes.
