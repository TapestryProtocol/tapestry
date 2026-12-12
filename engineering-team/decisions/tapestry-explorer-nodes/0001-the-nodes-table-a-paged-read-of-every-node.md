# ADR 0001: The Nodes table: a read of every node, paged on the server

**Status:** Accepted
**Date:** 2026-12-11
**Story:** `engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.md`

## Context

Story 1 of `tapestry-explorer-nodes` adds the tab "Nodes" to the whole graph. It lists every node the graph holds, 29,320 on the owner's instance on 2026-12-08. Each row shows the node's name or worked-out name, its kind, its stored labels and, for a word, its concepts. Twelve label buttons narrow the list, and the table runs the shared rules of B4 with its view in the address (B24). The owner settled three calls at planning. A word's name opens the word page of `tapestry-explorer-read` #5 (Loom A11.4), so this story merges after it (Q1). Worked-out names count in the sort and the filter (Q2). "Concepts" leaves out the concept **word** unless it is the only concept (Q3).

### What the Explorer has

- **The table rules run in the page.** `src/lib/explorerTable.js` (`readView`, `viewParams`, `withView`, `arrange`, `totalLine`, `heldView`, `goToPage`, the filter box's `openBox`, `typeInBox` and `boxFollows`) and `ui/src/pages/explorer/ExplorerTable.jsx` hold B4 for a table whose rows are all in the page. ADR tapestry-explorer-read/0002 chose that for the Concepts table (its Option A) and wrote down where it stops: "The table holds every row in memory, which suits the hundreds of concepts an instance holds and would not suit the 29,320 nodes of the Nodes table" (Options, Option A's cons). Its Consequences and Out of scope leave server sorting, filtering and paging, and the strip X35, to this story.
- **Reads.** `ui/src/pages/explorer/readAll.js` gives `readAnswer`, `readPage`, `useReadAll` and `useReadOne`. Every Explorer read sends `pov=everyone` (D2, design call 27, D57).
- **The whole graph's head.** `ConceptsPage.jsx` draws K1's kind line and title, then the Concepts table. It has no tab row. `Tabs.jsx` draws a concept's tabs (X177).
- **Addresses and routes.** `src/lib/explorerAddress.js` holds `CONCEPTS_PATH`, `TABS`, `conceptPath` and `tabOf`. `explorerRoutes.jsx` holds the Explorer's child routes. A11.4 (ADR tapestry-explorer-read/0005 Decision 6, on its branch) adds `NODE_PATH`, `nodePath(key, from)` and the route `node/:key`. A word opened with no `from` shows the word seen from the first concept of B11's order.
- **Words.** `src/lib/explorerWords.js` already holds X79's nodes form, X85's nodes form, X43, X80, X82, X84 and L20's node forms. It lacks X168 to X172, CP2, W7, L17 and B27's twelve meanings.

### What the graph holds, and what the server has to read it with

- **Every node** an operation reads is labelled `TapestryNode` and keyed by `tapestryKey` (rule 12; the tapestry-keys migration). `R.nodeColumns` gives C3's name as `coalesce(n.tapestryValue, n.name)`.
- **A tag node** is a `NostrEventTag` with `type` and `value`, which the node it belongs to points to: `(o)-[:HAS_TAG]->(t)` (`_eventless.js`:47).
- **A change entry** is a `GraphChange` with `at` (ISO text in UTC, fixed width, so text order is time order) and `operation` ('<group> <name>'). It has no name and no relationship (`src/operations/changes.js`, header).
- **A person node** is a `NostrUser` with `pubkey`.
- **A placeholder.** Check-brain's R1 (`src/operations/brain-rules/r1.js`) tells one with `PLACEHOLDER`: a node with no `created_at` that is a `NostrEvent`, or that has an address and no label but its one. `_nodes.js`'s `whoseNode` tells only the first form. An instance's concept header points to the placeholder it names through `REFERENCES` (`_dispositions.js`'s `drawReference`).
- **Whether a concept reaches a node.** `_walk.js`'s `conceptsOf(read, keys)` (lines 144-169) answers, for each key, every concept header whose class thread reaches it: `(e)<-[:HAS_ELEMENT]-()<-[:IS_A_SUPERSET_OF*0..]-(:Superset)<-[:IS_THE_CONCEPT_FOR]-(h)`, `h` a `ConceptHeader` or `ListHeader`, change entries left out. graph search and graph describe-node use it. A11.4's walk W1 is the same pattern, so the word page and this table agree on which nodes are words.
- **B11's order.** A11.4 adds `conceptOrder(keys, graph)` to `_conceptParts.js` over `placementGraph(read)` (ADR tapestry-explorer-read/0005 Decision 1), most specific first. It is not on staging yet.
- **A concept header's description.** `_concepts.js`'s `headersByKey(read, keys)` reads the `description` tag, else the json tag's `conceptHeader.description`.
- **Paging.** C1 (ADR graph-operations-first-slice/0011, `src/operations/reads.js`) pages every list with `limit` and a keyset `cursor`, in an order that never changes for an item. Walk, search and the concept list are its three exceptions (Amendments 4, 5 and 6). A cursor cannot open page 700 of 1,173 without reading the 699 pages before it.
- **Lists in a query.** A list input arrives as one query parameter for each value (`graph walk`'s `from` and `types`).

### The owner's instance (PRD §5.6, §6; story Planning evidence, 2026-12-08)

29,320 nodes: 19,241 tag nodes, 6,190 change entries, 855 person nodes, 3 placeholders, 12 nodes outside every concept, and the rest words. The twelve label counts of the words file's §6.1. The concept structure is ADR tapestry-explorer-read/0002's: 98 headers and 39 links between supersets.

### Concepts touched

`39998:<SBA>:concept-header`, `superset`, `set`, `class-thread`, `word` and `nostr-user`, as the story names them. The reads reach them through labels and the relationship types of `installedFirmware.js`'s `rel()` (INIT, PROP, TERM), and the concept **word** through `firmwareUuid('word')` inside `placementGraph`. No handle is new, and no slug is added to the reader's table. This phase read no live graph (AGENTS.md §2, stack-absent ladder). The review confirms the figures on the owner's instance, on the owner's yes.

### Constraints

- D3: the Explorer only reads. D1: every read is open to the owner and the admins only (`access: 'owner-and-admins'`).
- D2 and D57: every Explorer read sends `pov=everyone`. "Searching as" changes nothing.
- The assistant key is never hardcoded. The concept **word** is `firmwareUuid('word')`.
- Plain CommonJS under `src/lib/` behind a `@tapestry/*` alias for logic a node suite reaches. No new lint or build tooling.
- The words file binds every string, verbatim and by id.
- **Speed.** The Explorer's reads have been held to 2 s, cold, for one whole read (ADR tapestry-explorer-read/0003 and 0004, their Measured sections; ADR 0001 held a warm counts page to the same figure).
- **Shared files.** A11.4 changes `explorerAddress.js`, `explorerRoutes.jsx`, `explorerWords.js`, `_conceptParts.js` and the catalog's counts in the same days. This story merges `origin/staging` in after A11.4 lands and changes each shared file as little as it can.

## Options considered

### Option A: a new read that filters, sorts and pages on the server, a read of the label counts, and a server mode for the shared table

`graph list-nodes` answers one page of the nodes that carry any of the labels asked for and whose name holds the filter text, sorted by name or by labels. With each page it answers how many match, how many carry those labels, and what each row shows: its labels, its kind, its worked-out name, its concepts and its description. It pages by offset, so "Go to page" opens any page. `graph list-labels` answers each stored label with the number of nodes that carry it. `ExplorerTable` gains a mode for a table whose rows come a page at a time.

- Pros. A page of 25 rows crosses the wire, whatever the graph holds. One statement filters and sorts every node, so a filter keystroke, a sort or a label is one request. Every B34 state of a table that reads by page has its case: X77 and X35 show here first, as ADR 0002 forecast. Agents get a node list by label with kinds and worked-out names (D18). The label counts fail and retry on their own (B34).
- Cons. A fourth exception to C1, since an offset page can shift when a node is added or renamed between two reads. The worked-out names are built in Cypher, from the words file's templates, so their text has one builder but a second language. Each read sorts every node that passes the labels.

### Option B: every node in the page, as the Concepts table holds its concepts

The page reads every node through a cursor, 200 at a time, and runs `arrange` over them as ADR 0002 does.

- Pros. No change to C1 or to `ExplorerTable`. Sorts and filters are instant once the rows are in.
- Cons. 147 requests and several megabytes before the first row shows on the owner's graph, and more on a larger one. The worked-out names need the owner of each of 19,241 tag nodes, one more read per page. The kinds and concepts of 29,320 nodes would each walk the class thread. ADR 0002 already ruled this table out of that shape.

### Option C: Option A's sorting in the server's JavaScript

The read takes every node's sort and filter facts from Neo4j (name, labels, tag type and owner, operation and time, public key), and builds, filters, sorts and pages in Node with the page's own worked-out-name function.

- Pros. One builder of the worked-out names, in JavaScript, shared with the page. The sort compares as `explorerTable.js` compares.
- Cons. Every read moves 29,320 rows from Neo4j into Node, and ten times that on a graph ten times larger. ADR 0002's measure of a counts page showed the driver's decoding to be a cost of its own. Option A moves 25.

## Decision

We chose **Option A**. It keeps the wire to one page whatever the graph holds, gives "Go to page" any page in one request, and gives this table the states of a table that reads by page, which ADR 0002 left to it. Its cost is one sort of the labelled nodes per read, which Decision 8 measures against the 2 s bound before Review.

### Decision 1: a new read, `graph list-nodes`

`src/operations/catalog/graph/list-nodes.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Inputs.**
  - `labels`: stored labels, one value each, up to 20, each text of 1 to 100 characters. A node counts when it carries any of them. Left out, every node counts.
  - `filter`: text up to 200 characters, `''` by default. Case is ignored.
  - `sort`: `name` (the default) or `labels`. `dir`: `asc` (the default) or `desc`.
  - `offset`: a whole number from 0, 0 by default. `limit`: `R.LIMIT_INPUT` (1 to 200, 50 by default).
  - `pov`: `R.POV_INPUT`.
- **Rows.** Every node labelled `TapestryNode` whose `tapestryKey` is text other than `''` and `'{}'`, once, judged by the point of view (`R.trust('n')`). From everyone's point of view the statement holds no trust test. A node with no key cannot be opened, so it is no row. Check-brain's R1 counts such nodes as `no-key`, and the owner's instance has none.
- **Answer.** `{ pov, wordKey, total, matched, offset, nodes }`:
  - `wordKey`: the tapestryKey of the header at `firmwareUuid('word')`, or null when there is none;
  - `total`: the rows that carry an asked label, or every row with no `labels`;
  - `matched`: those whose shown name holds the filter;
  - `offset`: the offset of the page answered (below);
  - `nodes`: the page.
- **A row.** `R.NODE`, and:
  - `labels`: every stored label, A to Z without case, then as written;
  - `kind`: `tag-node`, `change-entry`, `person-node`, `placeholder`, `word` or `outside` (Decision 2);
  - `workedOutName`: text or null (Decision 3);
  - `concepts`: `[{ tapestryKey, name }]`, every concept `conceptsOf` gives for the node, the concept **word** included, in B11's order through A11.4's `conceptOrder`; `[]` for a node that is not a word;
  - `description`: the node's `description` tag, else, for a node labelled `ConceptHeader` or `ListHeader`, `headersByKey`'s description; else null. An empty string answers as null. A word's sections are not read: the word page shows them (queue story 5).
- **An offset past the end.** When `offset` is at or past `matched` and `matched` is above 0, the read answers the last page instead: `offset` becomes `limit × floor((matched − 1) ÷ limit)`, and the answer says so. With `matched` 0, `nodes` is empty and `offset` is 0.
- **Refusals.** `R.UNKNOWN_POV`. Inputs outside their schema are refused by the operations layer as every read's are.
- **Summary, description and catalog row** say every node, the six kinds, the worked-out names as the Explorer shows them, the order of Decision 4, the offset paging of Decision 5, and name the lists `labels`, `nodes` and `concepts` in backticks (test HM1).

### Decision 2: the kind

The first that fits, in this order. Each test is the graph's own fact, read when the page is read (CLAUDE.md, principle 3).

1. `tag-node`: labelled `NostrEventTag`.
2. `change-entry`: labelled `GraphChange`.
3. `person-node`: labelled `NostrUser`.
4. `placeholder`: R1's `PLACEHOLDER` test, so this table and check-brain count the same placeholders. `r1.js`'s export gains `PLACEHOLDER`, the text of that test, unchanged. The rule registry reads no other property of a rule, so nothing else changes.
5. `word`: `conceptsOf` gives it at least one concept, the concept **word** included (the story's accepted call on D53).
6. `outside`: any other node. A header, a set or an item that no concept reaches (D53). So is a node of a kind the owner's instance does not hold and no story pages, such as a score card (open question 63), when no concept reaches it. Its row tells no lie: no concept reaches it.

Only the page's rows are judged for 5 and 6. The kind is neither sorted nor filtered on, so the read walks the class thread for at most `limit` nodes, in one `conceptsOf` statement.

### Decision 3: the worked-out names

`workedOutName` is built in the page statement, for every row, from W7's five forms as `src/lib/explorerWords.js` holds them (`WORDS.W7`), passed as parameters. It is null for a node with a name of its own (C3's `name`), and for `word` and `outside` rows. The text is the Explorer's, and the read answers it so the filter and the sort can use it. So the words have one source, the module, and one builder, the statement.

| Kind | Form | Filled from | Null when |
|---|---|---|---|
| tag node, `type` json | `json tag node of {name}` | `{name}`: the C3 name of the node that points to it through `HAS_TAG` | no node points to it, or that node has no name |
| any other tag node | `{type} tag node of {name}` | `{type}`: its `type`; `{name}` as above | the same, or its `type` is not text or is `''` |
| change entry | `{operation} · {date}` | `{operation}`: its `operation`; `{date}`: its `at` as the words file writes a date, "8 Dec 2026, 20:14 UTC": the day with no leading zero, the month's first three letters, the year, then the hour and minute in UTC | `operation` is not text, or `at` is not ISO text of at least 16 characters |
| person node | `person {8 characters}…` | the first 8 characters of its `pubkey` | `pubkey` is not text of at least 8 characters |
| placeholder | `placeholder for {name}` | the C3 name of a node that points to it through `REFERENCES` | no node points to it, or none has a name |

- With two nodes or more to name, the name that sorts first by code point is taken. A tag node belongs to one node on every graph we know, and a placeholder to one header.
- `explorerWords.js` gains `MONTHS`, the twelve three-letter month names, beside the words, with a comment naming the words file's date rule. The statement reads the date's parts from `at` by position, so it needs no time function.
- A row with neither a name nor a worked-out name reads X84 alone on the page (the story's accepted call), and sorts last.

### Decision 4: the filter and the order

- **The shown name** is C3's `name` when it is text other than `''`, else `workedOutName`. A row with neither has none.
- **The filter** keeps a row whose shown name, lowercased, holds the filter, lowercased (Q2). A row with no shown name matches only `''`. The labels apply first, so `total` counts the rows before the filter.
- **By name.** Three groups, in this order in either direction: rows with a name of their own; rows with only a worked-out name; rows with neither (Q2 and the story's accepted call). Inside the first two groups, rows compare by the shown name lowercased, then as written. A change entry compares by its `operation` lowercased, then as written, then by its `at`, so the entries of one operation go oldest first from A to Z. `desc` reverses the order inside each group, not the groups. The last tie goes by tapestryKey, in the same direction.
- **By labels.** Rows compare by the words their Labels cell reads: the labels other than `TapestryNode`, A to Z without case, joined with one space, lowercased, then as written. `desc` reverses that. Rows that tie keep the name order, A to Z, in either direction (B4).
- **In Cypher.** The statement reads every stored label once (`CALL db.labels()`), and the read sorts them A to Z in JavaScript and passes them as `$order`. A row's labels are then `[l IN $order WHERE l IN labels(n)]`, sorted with no list sort, which Neo4j 5 lacks. Strings compare by code point, as `graph list-concepts` orders its names (ADR 0011 Amendment 6).

### Decision 5: paging by offset, C1's fourth exception

`graph list-nodes` pages by `offset` and `limit`, with no cursor. A reader opens any page, as "Go to page" asks (B4), and the table shows "{a} to {b} of {n}" from the page and its counts. A node added, removed or renamed between two reads shifts the rows after it by one, so a row can show on two pages or on none. Every other row keeps its place. This is the fourth exception to C1, after walk, search and the concept list. ADR graph-operations-first-slice/0011 gains Amendment 7, which says so, and C1's paragraph in `src/operations/reads.js` and the catalog's Paging bullet name it.

**The statements.** One call sends five, and the first and the last two only when they have work:

1. **Labels:** `CALL db.labels()`, for `$order`.
2. **Total:** the rows that carry an asked label, judged by the point of view: one count.
3. **Page:** the same rows, each with its shown name, its sort keys and its labels in `$order`. Then the filter, then `ORDER BY` the keys of Decision 4. Then `collect` and `size` for `matched`, the offset clamped as Decision 1 says, and the slice `[offset..offset+limit]`. One statement, so `matched` and the page agree.
4. **Concepts:** `_walk.js`'s `conceptsOf` over the page's keys. Then `placementGraph` and `conceptOrder` for the rows with two concepts or more.
5. **Descriptions:** the page's `description` tags in one statement, and `headersByKey` for its header rows.

### Decision 6: a new read, `graph list-labels`

`src/operations/catalog/graph/list-labels.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Input.** `pov`.
- **Answer.** `{ pov, labels: [{ label, count }] }`: each stored label that some row of `graph list-nodes` carries, with the number of rows that carry it, A to Z without case, then as written. One statement: the rows of Decision 1, `UNWIND labels(n)`, a count by label.
- **No paging.** A graph holds tens of labels, so the answer holds them all, as describe-node lists a node's labels. Its description says so. This is not another exception to C1: C1 pages a list of nodes or relationships, and labels are neither.

### Decision 7: the page

**Address and route.** `explorerAddress.js` gains `NODES_PATH`, `/explorer/nodes`, which is B24's table step "nodes". `explorerRoutes.jsx` gains `{ path: 'nodes', element: <NodesPage /> }`. Each is one line beside A11.4's.

**The whole graph's tabs.** A new piece, `ui/src/pages/explorer/GraphTabs.jsx`, draws X172's first two strings as router links to `CONCEPTS_PATH` and `NODES_PATH`, each `end`. They stand in a `nav` named by L4 with "Whole graph", and the tab in view carries `aria-current="page"`, as `Tabs.jsx` draws a concept's. `ConceptsPage.jsx` and the new `NodesPage.jsx` each draw it under the title. A press is a navigation, so it adds a history entry (B24).

**`NodesPage.jsx`** draws K1's kind line and title, the tabs, then `NodesTable`, with `onReadStatus` from the outlet's context, as `ConceptsPage` does.

**The view in the address.** `/explorer/nodes?filter=rover&label=NostrEventTag&label=GraphChange&sort=labels&dir=desc&page=3`. `explorerTable.js`'s `readView`, `viewParams` and `withView` take a spec's optional `labels`, the list a table may press: the view gains `labels`, the address's `label` values that are in that list, once each, in that list's order. A spec without `labels` reads and writes as before. A label not in the list is dropped. Once the counts are in, a pressed label whose count is 0 is dropped, and the page writes the address it shows, with `replace`. Every change of view writes with `{ replace: true }`, as ADR 0002 Decision 5 does.

**`NodesTable.jsx`** holds the card: CP2, the label buttons, then `ExplorerTable` in its paged mode.

- **The read the view asks for.** `graph list-nodes` with `pov=everyone`, `limit=25`, `offset=(page − 1) × 25`, `sort`, `dir`, `filter` and each label, built by `explorerNodes.js`'s `requestOf(view)` as `URLSearchParams` with one `labels` per label. The filter takes effect 300 ms after its last keystroke, and every other part at once. The address takes each keystroke at once, as in story 2.
- **One answer at a time.** Each read has a number, and an answer for an older number is dropped when it comes, so a slow read never replaces a newer one.
- **While a read runs** after rows show, the rows stay, the total line reads X77 for the rows asked for, and "Previous" and "Next" do not respond. `{a}` is `(page − 1) × 25 + 1`. `{b}` is `page × 25`, cut to the last answer's `matched` when the filter and labels have not changed.
- **When the answer comes,** its rows show. When its `offset` names another page than the view's, the page writes that page into the address, with `replace`.
- **States (B34).**
  - The first read shows the card's skeleton under X85's nodes form, as `Reading.jsx` draws the Concepts table's.
  - A first read that fails shows `FailurePanel` with X43 and `FILLS.theNodes` ("the nodes of this graph"), and "Try again" repeats it.
  - A later read that fails keeps the rows under the strip X35, with "Try again", which repeats that read.
  - A 401 or a 403 goes to the gate.
  - With `total` 0 and no label pressed, L17 with `FILLS.thisGraph` takes the card's place, with no total line.
- **The label buttons.** `graph list-labels?pov=everyone` once, beside the first page read. One button for each of B27's twelve labels, in §6.1's order, from `explorerNodes.js`'s `LABELS`.
  - Each reads the label in mono, then " · {meaning} · ", then the count: X170, split at its slots as `ChoiceButton` splits a choice's template.
  - A count is a still bar while the counts read, and absent when they fail. A label the answer lacks counts 0.
  - Each button carries `aria-pressed`. It is disabled while its count reads, when its count is 0, or when the counts could not be read and it is not pressed.
  - A press turns the label on or off and goes to page 1. The row of buttons is its own filter row, above the filter box.

**`ExplorerTable` gains a paged mode.** A new optional prop, `paged`: `{ total, matched, page, pages, start, end, reading, asked: { a, b } }`. With it, `rows` is the page's rows, and:

- the arrangement is `paged`, and `arrange` and `heldView` are not called;
- the total line is `totalLine(paged, view)`, or X77 with `asked` while `reading`;
- the filter box stands when `paged.total` reaches `FILTER_FROM`, and the pager when `paged.total` passes `PAGE_SIZE`;
- the effect that writes a clamped page back is skipped;
- "Previous" and "Next" take `aria-disabled` while `reading`, as they do while a sort waits.

The mode adds two more props, each optional with a default that leaves every table as it is:

- `totalTail`: text that follows the total line, except X77;
- a column's `sortable: false`, which draws the heading's term with no sort button and no `aria-sort`.

Without `paged`, `ExplorerTable` runs as today. Every existing table passes none of the three.

**The cells**, from `explorerNodes.js`:

- **Name.** A `word` row's shown name is a router `Link` to A11.4's `nodePath(key)`, with no `from` (Q1). Any other row's name is plain text. A row with only a worked-out name shows it with X84 as a caption under it. A row with neither shows X84 alone. The description triangle follows B4 through `describe(row)`.
- **Kind.** X169's string for the row's kind, in the order `word`, `tag-node`, `change-entry`, `person-node`, `placeholder`, `outside`.
- **Labels.** One square tag in mono for each label other than `TapestryNode`, as answered, A to Z. The tag is 20 px high, from `--tag-h`.
- **Concepts.** For a `word` row: `conceptsCell(concepts, wordKey)` leaves out the concept **word**, told by the answer's `wordKey`, unless it is the only concept (Q3). Its names go into `MoreList`, which shows two, then X82 as a text button. Other rows have an empty cell.
- **The total line's tail.** With labels pressed, `labelsTail(labels)` gives " · nodes with {label}" for one label, X171's " · nodes with {label} or {label}" for two, and " · nodes with {label}, … or {label}" for more. All three are cut from X171's own text after "{n}".

**Speed in the page.** A label press, a sort and a page change each make one request. A filter makes one request 300 ms after its last keystroke.

### Decision 8: the measure before Review

Before Review, the Implementer measures `graph list-nodes`, with the owner's yes before any setup, as ADR tapestry-explorer-read/0002's Measured section did. The setup is a Neo4j of the stack's major version, if one can run, else the 2026.01.4 that earlier measures used. The graph takes the owner's instance's shape:

- 19,241 tag nodes on about 3,000 owners;
- 6,190 change entries over a year of `at`;
- 855 person nodes and 3 placeholders;
- the 98 headers and 39 links of ADR 0002's setup, with elements to make 29,320 `TapestryNode`s.

It times one call (all five statements, through the operation's own `run`), cold and three times warm, for each of these:

- the first page by name;
- the last page by name;
- by labels `desc`;
- the filter "rover";
- the labels NostrEventTag and GraphChange together;
- page 600.

It also times `graph list-labels`. It runs the same calls on a graph of 100,000 `TapestryNode`s, to see how the time grows.

**The bound.** One call answers within 2 s cold on the graph of the owner's size. If it does not, Implementation stops and brings the figures back to the owner. The options then are a worked-out name that sorts only within its kind, which changes Q2, or a stored sort key, which principle 3 forbids without a measure such as this one.

## Consequences

- **Enables.**
  - Every node of the graph is a row with its kind, its labels and its concepts, and any page opens in one request.
  - `ExplorerTable` serves a table that reads by page, so the Elements table of a concept with tens of thousands of elements can move to it later with no new piece.
  - Agents get `graph list-nodes` and `graph list-labels`: what an instance holds, by label and by kind.
  - Open question 1 is answered for this story.
- **C1's fourth exception.** An offset page can shift when the graph changes between reads (Decision 5). The table reads its page again on each view, so a reader sees the shift as a row that moves, and no row is lost from the graph.
- **The worked-out names have their builder in Cypher.** A test pins the read's `workedOutName` for each form against `WORDS.W7`, so a change of the words file shows as a failing test.
- **This story waits on A11.4.** `conceptOrder` and `nodePath` come from A11.4. Implementation starts after A11.4 is on staging and merges `origin/staging` in first. If A11.4 changes either one's contract, this read follows it. If A11.4 has not landed when Test Design ends, the Implementer stops and asks the owner.
- **Each read sorts every labelled node.** On the owner's graph that is 29,320 rows with no label pressed. Decision 8 measures it. A graph past about 300,000 nodes will likely need a sort key kept up to date, which waits for a measure that shows it.
- **The catalog grows by two reads**, after A11.4's three. "At a glance" and "Graph reads" in `docs/GRAPH_OPERATIONS_CATALOG.md` and `docs/STACK.md`'s built count move with them, and whichever lands second recounts.
- **Calls the owner may overturn.**
  - A node with no key is no row (Decision 1).
  - A node of a kind no story pages, with no concept reaching it, reads "outside every concept" (Decision 2).
  - The concept **word** counts as a concept that reaches a node, so the twelve of D53 are the nodes `conceptsOf` reaches by no concept. The review confirms twelve on the owner's instance. If it finds more or fewer, the figure changes and the rule stays.
  - A tag node whose owner has no name, and a placeholder that no node names, read X84 alone (Decision 3).
  - The filter takes effect 300 ms after the last keystroke (Decision 7).
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

The branch is at `origin/staging` (e44960ec9) with the story's commit on top. Merge `origin/staging` in after A11.4 lands, before the first implementation commit, and resolve each shared file in favor of both changes.

**Server**

- `src/operations/catalog/graph/list-nodes.js` (new): Decisions 1 to 5. One declaration, as `list-properties.js` is written.
  - `labels` is `{ type: 'array', items: { type: 'string', minLength: 1, maxLength: 100 }, maxItems: 20 }`. `filter` is a string of at most 200 characters, `sort` and `dir` are enums, and `offset` is an integer from 0.
  - The page statement takes `$labels`, `$text` (the filter lowercased), `$order`, `$offset`, `$limit`, the W7 forms, `$months` and `trustParams`. The limit is written into the text, checked, as C1 writes it.
  - The sort keys follow Decision 4. With `desc`, each key inside a group takes `DESC`, the group key stays `ASC`, and the label sort's name tie keys stay `ASC`.
- `src/operations/catalog/graph/list-labels.js` (new): Decision 6.
- `src/operations/brain-rules/r1.js`: its export gains `PLACEHOLDER` (Decision 2). Nothing else changes.
- `src/operations/catalog/graph/_conceptParts.js`: no change by this story. It uses A11.4's `conceptOrder` and the existing `placementGraph`.
- `src/operations/reads.js`: C1's paragraph names list-nodes as the fourth exception.
- `engineering-team/decisions/graph-operations-first-slice/0011-list-elements-and-the-read-conventions.md`: Amendment 7, committed with this ADR.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: two rows in §1, the counts, and the Paging bullet. `docs/STACK.md`: the built count.

**Shared logic, testable by node (plain CommonJS, no requires)**

- `src/lib/explorerNodes.js` (new; alias `@tapestry/explorerNodes` and a `build.commonjsOptions.include` entry in `ui/vite.config.js`):
  - `LABELS`, the twelve in §6.1's order, each `{ label, meaning }`, the meanings from `WORDS.B27`;
  - `SPEC`, the table's spec for `readView`: choices `['all']`, sorts `['name', 'labels']`, `labels` from `LABELS`;
  - `requestOf(view)`;
  - `pagedOf(answer, view, reading, last)`, ExplorerTable's `paged`;
  - `labelsTail(labels, WORDS)`;
  - `kindWords(kind, WORDS)`;
  - `shownName(row)` and `nameCaption(row)`;
  - `labelTags(labels)`, which leaves out TapestryNode;
  - `conceptsCell(concepts, wordKey)`;
  - `settleLabels(view, counts)`.
- `src/lib/explorerTable.js`: the spec's optional `labels` in `readView`, `viewParams` and `withView` (Decision 7). Nothing else changes.
- `src/lib/explorerAddress.js`: `NODES_PATH`.
- `src/lib/explorerWords.js`: X168, X169, X170, X171, X172, CP2, W7, L17 and B27 (the twelve meanings, in §6.1's order), each verbatim by id; `MONTHS`; `FILLS.theNodes` ("the nodes of this graph"), and `node` and `nodes` for X80's {thing} and X73's {things} if `FILLS` lacks them.

**UI**

- `ui/src/pages/explorer/GraphTabs.jsx`, `NodesPage.jsx` and `NodesTable.jsx` (new): Decision 7.
- `ui/src/pages/explorer/ConceptsPage.jsx`: `<GraphTabs />` under the title.
- `ui/src/pages/explorer/explorerRoutes.jsx`: the route `nodes`, and its comment.
- `ui/src/pages/explorer/ExplorerTable.jsx`: `paged`, `totalTail` and `sortable` (Decision 7).
- `ui/src/pages/explorer/explorer.css`: the label button's mono label, the square tag, the caption under a worked-out name and the label row, each from tokens. The heading of a column with no sort button keeps the heading row's height.

**Testing seams for Phase 3.** The Tester owns every test change, the edits to earlier suites included: W1's pins in `test/tapestry-explorer-lib.test.js` for the new words, the routes suite's list of child routes, and the catalog's count pins.

- `graph list-nodes` runs in the operations harness with its callers and a seeded graph, among others:
  - every kind, each read by the first test that fits: a NostrUser that a concept reaches is still a person node;
  - a node no concept reaches that has a name, and one with none;
  - a node only the concept **word** reaches, which is a word;
  - each W7 form, its text against `WORDS.W7`, and each null case of Decision 3's table;
  - a change entry whose `at` runs from one month to the next;
  - the three groups of the name order in both directions;
  - change entries of one operation by time;
  - the label order with its name tie, in both directions;
  - the filter on an own name and on a worked-out name, with case;
  - `labels` with one label and with two, `total` and `matched` with and without the filter;
  - an offset past the end and an offset of 0 with nothing matched;
  - `concepts` in B11's order with the word last;
  - each description source;
  - a node with no key, which is no row;
  - `pov=owner` leaving out another author's node.
- `graph list-labels` on the same graph, from both points of view.
- `explorerNodes.js` and the `labels` additions to `explorerTable.js` run under node: the address both ways with unknown and repeated labels, `labelsTail` for one, two and three labels, `conceptsCell` with and without the word, and `pagedOf`'s X77 range.
- The page renders under `test/helpers/jsxRender.js`, with `useSearchParams` mocked and fetch answered, as story 2's page suite does, among others:
  - the tabs on both pages, with `aria-current`;
  - the four headings, two with sort buttons;
  - each kind's words;
  - a word's name as a link to `nodePath(key)` and every other name as plain text;
  - X84 as a caption and alone;
  - the square tags without TapestryNode;
  - the Concepts cell with "and {n} more";
  - the label buttons with their counts, bars, `aria-pressed` and disabled states;
  - the total line with each tail;
  - X77 with "Previous" and "Next" `aria-disabled` while a read runs;
  - the strip X35 and its "Try again";
  - the failure panel X43;
  - L17;
  - X80 with "Clear the filter";
  - an answer for an older read dropped;
  - the filter's read only after the pause;
  - a page past the end written back with `replace`;
  - a pressed label whose count is 0 dropped.
- Every existing `ExplorerTable` suite passes unchanged: the paged mode is off unless a table passes `paged`.
- A browser run against a fake server that answers both reads, in Light and in Dark, at 1440 px and at 760 px:
  - R3-Nodes and R3-NodesLabels against the fake's rows;
  - the tabs;
  - "Go to page" at 1,173 pages;
  - X77;
  - the strip X35;
  - the label bars.
- Decision 8's measure. The check figures are confirmed by hand at review on the owner's instance, read only, on the owner's yes.

## Amendment 1 (2026-12-11, at Test Design): a person node shows no stored name

The story says "A person node's row shows no person's name." Decision 3 built a worked-out name only for a node with no name of its own, so a person node that held a `name` or a `tapestryValue` would show it. The owner chose the story's rule at the Test Design gate. So:

- A `person-node` row answers `name` null, whatever the node holds.
- Its `workedOutName` is "person {8 characters}…" from its `pubkey`, whatever name it holds. It is null when `pubkey` is not text of at least 8 characters, as Decision 3's table says.
- Its shown name is that worked-out name (Decision 4). So the filter and the name order read a person row by its worked-out name, in the second group, or in the third when it has none.
- Every other kind keeps Decisions 3 and 4 unchanged.

On the owner's instance each person node holds only its public key and its tapestryKey, so no row changes there. The test plan's seed holds a person node with a name of its own, and its row shows the worked-out name.

## Measured (2026-12-11, at Implementation)

Decision 8's measure ran on 2026-12-11 on the implementer's machine, an Apple silicon desktop, on the owner's yes given that day before any setup. The stack's Neo4j 5.26 cannot run there, as story 2 found, so the server was the Homebrew Neo4j 2026.01.4 of the earlier measures. It had its own data folder in the worktree's `tmp/`, listened for bolt on 127.0.0.1:17687 only, with HTTP and auth off, a heap of 768 MB and a page cache of 384 MB. It carried the setup's constraints and indexes and the tapestry-keys rule and index. Afterwards it was stopped and its data deleted. The staging deploy gives the statements their first run on 5.26.

A script wrote the graph, every node a keyed `TapestryNode`:

- ADR tapestry-explorer-read/0002's concept structure: 98 headers, 92 supersets with their 39 links, and 158 sets;
- 19,241 tag nodes on 3,031 owners, each owner with a json tag and a name tag first, then other types;
- 6,190 change entries over a year of `at`, across eight operations;
- 855 person nodes and 3 placeholders, each placeholder referenced by one header;
- 470 property nodes, 92 JSON Schema nodes and 2,121 other items, each held by a superset or a set, one of them named Rover.

That made 29,320 `TapestryNode`s with the label counts of §6.1. The second graph scaled every made-up part to 100,000.

Each call ran through the operation's own `run`, from everyone's point of view and 25 rows, as the page asks. The server restarted before each call, so the first of its four runs was cold. "Wall" is the whole call, and "page" its page statement.

| Call | Statements | 29,320 cold | 29,320 warm (3 runs) | 100,000 cold | 100,000 warm (3 runs) |
|---|---|---|---|---|---|
| First page by name | 8 | 1,546 ms (page 837) | 214–244 ms | 2,127 ms (page 1,341) | 707–752 ms |
| Last page by name | 5 | 1,295 ms | 196–255 ms | 1,797 ms | 632–688 ms |
| By labels, Z to A | 5 | 1,279 ms | 204–246 ms | 1,792 ms | 641–683 ms |
| The filter "rover" (8 rows) | 8 | 1,495 ms | 152–190 ms | 1,859 ms | 510–537 ms |
| NostrEventTag and GraphChange | 5 | 1,259 ms | 176–237 ms | 1,695 ms | 581–614 ms |
| Page 600 | 5 | 1,281 ms | 193–244 ms | 1,789 ms | 696–703 ms |
| `graph list-labels` | 1 | 210 ms | 16–28 ms | 254 ms | 32–38 ms |

- **The bound holds.** Every call on the graph of the owner's size answered within 2 s cold, the slowest in 1.55 s.
- **The page statement is the cost.** It takes about 840 ms of a cold call and 180 to 220 ms of a warm one. The rest is the total, the label list and, when a page holds words, the concepts walk. That walk adds three statements, as on the first page and with "rover".
- **The time grows with the graph.** 3.4 times the nodes gave about 3.5 times the warm page statement and 1.4 times the cold call. At 100,000 nodes the first page by name took 2.13 s cold and 0.7 s warm. Consequences' estimate stands: a graph several times larger will want a sort key kept up to date, which waits for a measure of such a graph.
- A first pass at 50 rows gave the same picture: 1.31 to 1.82 s cold and 0.16 to 0.25 s warm. Page 600 there lay past the end, so it read the last page.

The scripts and every run's output are in the worktree's `tmp/a11-14-measure/`, copied to the main checkout's `tmp/` before the worktree goes.

## Amendment 2 (2026-12-12, at Review, ratified by the owner at round 2's gate): the foot names what is on screen

Review round 1 found two places where the paged mode reads the address's view, while the rows on screen come from an older answer. The owner chose to fix them before the pull request.

- **The total line.** Decision 7 builds it with `totalLine(paged, view)`. After a failed read of a new filter, the strip X35 stands over the rows of the last answer, and that line then counts those rows as rows that match the new filter: "1 to 25 of 29,320 that match, of 29,320". So `paged` gains `filter`, the filter of the answer on screen, and the line is `totalLine(paged, { ...view, filter: paged.filter })`. With no answer before it, `filter` is the view's.
- **Nothing matched.** The read of a filter waits `FILTER_PAUSE` after its last keystroke. Over an answer that matched nothing, X80 named the box's text before any read had used it, and "Clear the filter" left the card empty until the read answered. So while `paged.reading` and the answer on screen matched nothing, the card shows the foot with X77 for `asked` in X80's place. X80 names `paged.filter`, so a failed read leaves it naming the answer on screen's filter. When the rows asked for run backwards (`asked.b` below `asked.a`), X80 stays. That happens when the filter and the labels are again those of the answer that matched nothing, and no read will change it (review round 2).

Every other part of Decision 7 is unchanged. NL8 checks `filter`, NP24 the total line under X35, and NP25 the pause, a read in flight, the filter typed back and the failed read.

## Amendment 3 (2026-12-12, after staging, approved by the owner at the architecture gate): one read works through at most 50,000 nodes

**Why.** TapestryProtocol/tapestry#409 put the table on staging on 2026-12-12. Signed in, the first read did not answer, and #411 took the table off on the owner's yes. Decision 8 had measured the read at the owner's size, 29,320 nodes, and at 100,000. Its page statement sorts every node the labels let through, so its cost grows with the graph. The deploy targets hold more than a hundred times that. Read-only counts on 2026-12-12, on the owner's yes, from Neo4j's count store (the main checkout's `tmp/a11-14-rework/label-counts.log`):

| Label | Staging | Production |
|---|---|---|
| every node | 3,883,481 | 4,658,015 |
| TapestryNode | 3,883,481 | 175,326 |
| NostrUser | 3,138,805 | 3,140,158 |
| NostrUserWotMetricsCard | 370,377 | 1,123,776 |
| Set | 370,405 | 390,482 |
| SetOfNostrUserWotMetricsCards | 370,377 | 390,460 |
| NostrEventTag | 3,354 | 3,105 |
| NostrEvent | 551 | 516 |
| ListItem | 491 | 466 |
| ListHeader, Superset, JSONSchema, Property, ConceptHeader | 57, 54, 50, 49, 46 | 50, 48, 45, 45, 45 |
| GraphChange | 17 | none |

Almost all of it is web-of-trust data: person nodes, their score cards and the sets that hold the cards. Production has not run the tapestry-keys migration (no `tapestry_key` index), so most of its nodes carry no `TapestryNode` label yet.

The owner chose on 2026-12-12 (PRD D60): on a graph of more than a bound, the table lists the nodes of a label, or a few labels, that hold no more than the bound together. The owner turned down two other options. Leaving out the web-of-trust data needs a rule that tells such a person node from one the knowledge graph uses, and that rule costs as much again at 3.1 million. A sort key stored on every node touches every statement that makes a node and needs a backfill on each instance.

### The bound and Neo4j's own counts

- **The bound.** 50,000 nodes: the most that one read of `graph list-nodes` works through, and that one read of `graph list-labels` counts node by node. Decision 8's figures put a read of 50,000 nodes near 1.7 s cold, under the 2 s bound. The amended measure below confirms it at staging's size.
- **A new helper**, `src/operations/catalog/graph/_storedCounts.js`, holds the bound as `BOUND` and two functions:
  - `quoteLabel(label)`: the label between backticks, each backtick in it written twice, as Neo4j and the test engine read a quoted name;
  - `storedCounts(read, labels)`: for each label, `MATCH (n:<quoted label>) RETURN count(n) AS count`, one statement each. Neo4j answers that statement from its count store (NodeCountFromCountStore) without reading a node, so it costs the same at 30,000 nodes and at 4 million. A label goes into a statement's text only after `CALL db.labels()` has listed it. Any other label counts 0, with no statement.
- **A stored count** is every node that carries the label: with a key or none, by any author, the same from every point of view. It can be more than the rows of `graph list-nodes`, never fewer.
- **A large graph** is one whose stored count of `TapestryNode` is above `BOUND`. On 2026-12-12 staging and production were large, and the owner's instance was not.

### `graph list-nodes` (Decisions 1 and 5)

- **On a graph that is not large, nothing changes.** The statements, the rows and the order are Decision 5's, with two more statements first: `CALL db.labels()` and the stored count of `TapestryNode`, which `storedCounts` sends. On a large graph with `labels`, the asked labels' counts add one more `CALL db.labels()` and one count each, and the page statement's label order a third. (Corrected at review round 3, on the owner's "fix findings first": this sentence first said one more statement.)
- **The answer gains three keys**, in every answer:
  - `bound`: `BOUND`;
  - `held`: the most nodes the read would work through, from stored counts. That is the stored count of `TapestryNode` when no `labels` are asked or the graph is not large. Otherwise it is the sum of the stored counts of the asked labels. A node that carries two asked labels counts twice, so `held` can be more than the rows;
  - `listed`: `held` is at most `bound`.
- **When `listed` is false,** `total` and `matched` are null, `offset` is 0 and `nodes` is empty. `wordKey` is answered as always. No total, page, concepts or descriptions statement runs. So the read costs `CALL db.labels()`, the word header and stored counts, and reads no other node. The result schema lets `total` and `matched` be null. Its descriptions, and the read's summary and description, name the bound and say when it applies.
- **On a large graph with `labels`, when `listed` is true,** the total and page statements start from the asked labels: `MATCH (n:<A>|<B>|…) WHERE n:TapestryNode AND <keyed> …`. The labels are those `CALL db.labels()` lists, each written by `quoteLabel`. Neo4j reads that pattern through its label index (NodeByLabelScan for one label, UnionNodeByLabelsScan for more), so the statement works through `held` nodes at most. Every later step is Decision 5's: the trust test, the shown name, the filter, the order, the slice, the concepts and the descriptions. When no asked label is listed, `held` is 0. The answer then has `total` and `matched` 0 and no rows, with no statement for them.
- **One statement shape for each case.** The anchor is the one part that differs: `MATCH (n:TapestryNode) WHERE any(l IN $labels WHERE l IN labels(n))` as before, or the label pattern. A function in `list-nodes.js` builds it, and the total and page statements share it, so the two always count the same rows.
- **No new refusal.** A request over the bound is answered, not refused, so the answer can say by how much. `refusal.js` carries no numbers, and the gate is a fact about the graph, not a fault in the request.

### `graph list-labels` (Decision 6)

- **On a graph that is not large, the counts are Decision 6's:** the rows of `graph list-nodes` from the point of view asked for.
- **On a large graph,** each label `CALL db.labels()` lists comes with its stored count. A label whose stored count is 0 is left out, as the schema's minimum of 1 asks. This costs three label lists, one count for the size and one for each label, and none of them reads a node: 19 statements on the measure's graph of 15 labels. (Corrected at review round 3: this sentence first said one statement for the size and one for each label, 15 on staging.)
- **The answer gains `bound` and `stored`.** `stored` is true when the counts are stored counts, that is, on a large graph. The read's description says what a stored count is, and that it is the same from every point of view.

### The page (Decision 7)

- **The label buttons.** On a large graph (`stored` true), a button whose count is above `bound` cannot be pressed, unless it is pressed. A pressed one can always be released. Under the row of buttons stands X246, which says that each count is every node that carries the label. Every other rule of the buttons is unchanged.
- **When the answer on screen has `listed` false,** the card holds CP2, the label buttons and X246. Then comes X244 when no label is pressed, or X245 when one or more are. Each is a title and a body, drawn as X80 is drawn, with `{n}` from `held` and `{bound}` from `bound`, each written as the page writes a count. They stand where the filter box, the total line, the table and the pager would. There is no total line and no pager.
- **A read from that state.** While a read runs and the answer on screen has `listed` false, the card shows the skeleton under X85, as on a first read. A read that fails then shows X43's panel with "Try again". A read that fails over rows keeps Decision 7's strip X35, as before.
- **The address is unchanged.** A label over the bound that the address presses stays pressed, and the card reads X245, so the reader sees why and can release it.
- **`explorerNodes.js` gains** `overOf(answer, view, WORDS)`: null when `listed` is true, else `{ title, body }` filled from X244 or X245. It also gains `labelOff(...)`, the button's disabled rule, from its count, whether it is pressed, the counts' state, `stored` and `bound`.
- **The words.** X244, X245 and X246 are new words in the words file's 5.16, with D60. Each is taken verbatim by id, as every other string is. The owner approved them as drafted at this gate:
  - X244: "Too many nodes to list at once." · "This graph holds {n} nodes. The table lists up to {bound} at a time, so press a label that holds no more than that."
  - X245: "Too many nodes to list at once." · "The labels pressed hold up to {n} nodes. The table lists up to {bound} at a time, so press fewer labels, or labels that hold fewer nodes."
  - X246: "On a graph this large, each count is every node that carries the label, so a count can include nodes the table does not list."

### Decision 8, again: the measure at staging's size

Before Review, the Implementer measures again, with the owner's yes before any setup.

**The server.** The Homebrew Neo4j 2026.01.4 of the first measure, with its own data folder in the worktree's `tmp/`. Bolt listens on 127.0.0.1 only, with HTTP and auth off, and the setup's constraints and indexes and the tapestry-keys rule. The heap and page cache are as large as the machine allows beside the live stack. Afterwards the server is stopped and its data deleted.

**The graph** has staging's shape, every node a keyed `TapestryNode`:

- the first measure's 29,320 nodes, with tag nodes added to make exactly 50,000 `NostrEventTag`s, the bound;
- 3,138,796 `NostrUser`s;
- 370,377 nodes labelled `Set` and `SetOfNostrUserWotMetricsCards`;
- 370,377 `NostrUserWotMetricsCard`s.

That is about 3.9 million nodes.

**The calls.** Each is timed through the operation's own `run`, from everyone's point of view and 25 rows, cold and three times warm:

- `graph list-labels`;
- `graph list-nodes` with no labels, and with `NostrUser`, each answering `listed` false;
- `graph list-nodes` with `NostrEventTag`, 50,000 nodes: the first page by name, the last page, by labels Z to A, and the filter "rover";
- `graph list-nodes` with `ListHeader` and `Superset`.

**The bound.** Every call answers within 2 s cold. If one with `NostrEventTag` does not, Implementation stops and brings the figures back to the owner, with the largest label size the figures support.

**On staging, read only, on the owner's yes.** `EXPLAIN` of the stored count of `TapestryNode`, and of the large-graph page statement for `NostrEventTag` and for `ListHeader` with `Superset`, through `cypher-shell --access-mode read`. `EXPLAIN` plans and runs nothing. The plans must show NodeCountFromCountStore for the count, and a label-index scan of the asked labels for the page, not a scan of `TapestryNode`. Neo4j 5.26 is the version the measure's server is not.

**The first measure stands** for a graph that is not large, whose statements gain only the stored count of `TapestryNode`.

### Consequences, amended

- **What a large graph lists.** On 2026-12-12 staging and production list `NostrEventTag`, `NostrEvent`, `ListItem`, `ListHeader`, `ConceptHeader`, `Superset`, `JSONSchema`, `Property` and, on staging, `GraphChange`. They do not list every node at once, the person nodes, or the sets: `Set` there holds the 370,000 or so sets of score cards beside about 28 sets of the knowledge graph. The owner accepted this when choosing.
- **The owner's instance** lists every node, as before, until it holds more than 50,000. From then on it reads by label too.
- **A large graph's counts can include nodes the table does not list,** such as production's person nodes with no `TapestryNode` label. X246 says so.
- **The estimate in Consequences** ("a graph past about 300,000 nodes will likely need a sort key") is replaced: a large graph reads by label instead. A stored sort key stays out of scope.
- **Both reads cost the same on every graph,** whatever it holds: at most 50,000 nodes read, plus statements Neo4j answers from its counts.
- **Firmware reinstall required?** No.

### Implementation notes, amended

- `src/operations/catalog/graph/_storedCounts.js` (new): `BOUND`, `quoteLabel` and `storedCounts`.
- `src/operations/catalog/graph/list-nodes.js`: the size, `held`, `listed` and `bound`; the anchor function; `total` and `matched` nullable in the result schema; the summary and description.
- `src/operations/catalog/graph/list-labels.js`: stored counts on a large graph; `bound` and `stored`; the description.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: both rows name the bound.
- `src/lib/explorerNodes.js`: `overOf` and `labelOff`.
- `src/lib/explorerWords.js`: X244, X245 and X246, verbatim by id.
- `ui/src/pages/explorer/NodesTable.jsx`: the states above.
- **Testing seams.** The bound is a constant with no test hook. A suite makes its graph large by adding plain keyed person nodes past 50,000. The test engine holds that many, and only the asked labels' rows reach a page statement. The engine already reads `(n:A|B)` as "A or B" (`fitsLabels`) and a doubled backtick in a quoted name. The page suites answer `listed` false and `stored` true from their fake. The staging smoke test, signed in, reads both reads and `/explorer/nodes`, where #409's failed.

## Measured again (2026-12-12, at Implementation, Amendment 3)

Amendment 3's measure ran on 2026-12-12 on the implementer's machine, on the owner's yes given that day before any setup. The server was the Homebrew Neo4j 2026.01.4 of the first measure, with its own data folder in the worktree's `tmp/`. It listened for bolt on 127.0.0.1:17687 only, with HTTP and auth off, a heap of 4 GB and a page cache of 4 GB, and carried the setup's constraints and indexes and the tapestry-keys rule and index. Afterwards it was stopped and its 3.0 GB of data deleted.

The graph was the first measure's 29,320 nodes, then:

- 30,759 more tag nodes on the same 3,031 owners, which made 50,000 `NostrEventTag`s;
- 3,137,941 more person nodes, which made 3,138,796 `NostrUser`s;
- 370,377 nodes labelled `Set` and `SetOfNostrUserWotMetricsCards`, and 370,377 `NostrUserWotMetricsCard`s. Each is keyed, with no relationships, since no read here walks them.

That made 3,938,774 `TapestryNode`s, about 1.01 times staging's 3,883,481, and took 58 s to write.

Each call ran through the operation's own `run`, from everyone's point of view and 25 rows. The server restarted before each call, so the first of its four runs was cold. "Page" is the page statement's share of a cold call.

| Call | Statements | Cold | Warm (3 runs) | Answer |
|---|---|---|---|---|
| `graph list-labels` | 19 | 330 ms | 39–43 ms | `stored` true, 15 labels |
| `graph list-nodes`, no labels | 3 | 270 ms | 11 ms | `listed` false, `held` 3,938,774 |
| `graph list-nodes`, `NostrUser` | 5 | 287 ms | 12–17 ms | `listed` false, `held` 3,138,796 |
| `NostrEventTag`, first page by name | 9 | 1,491 ms (page 985) | 320–403 ms | `total` 50,000, 25 rows |
| `NostrEventTag`, last page | 9 | 1,437 ms (page 956) | 321–366 ms | `offset` 49,975 |
| `NostrEventTag`, by labels Z to A | 9 | 1,444 ms (page 963) | 343–370 ms | `total` 50,000 |
| `NostrEventTag`, the filter "rover" | 9 | 1,281 ms (page 821) | 218–247 ms | `matched` 17 |
| `ListHeader` and `Superset` | 11 | 1,111 ms (page 506) | 36–49 ms | `total` 190 |

- **The bound holds at staging's size.** Every call answered within 2 s cold. The slowest took 1.49 s: the first page of `NostrEventTag`, the bound itself.
- **A read past the bound reads no node.** It sends 3 to 5 statements: `CALL db.labels()`, stored counts and the word header. It took 0.27 to 0.29 s cold, most of that the first statement after the restart, and 11 to 17 ms warm.
- **The label anchor keeps the work to the asked labels.** `NostrEventTag`'s 50,000 nodes cost about what the first measure's 29,320 cost with no label, 1.49 s against 1.55 s cold, on a graph 134 times larger. `ListHeader` and `Superset`'s 190 nodes took 36 to 49 ms warm.
- **`graph list-labels` sent 3 label lists and 16 stored counts,** 0.33 s cold. Its answer counted the measure's own marker node (`MeasureMarker` 1), which carries no `TapestryNode`: a stored count is every node that carries a label, as this amendment says.
- **On staging, read only, on the owner's yes** (one `cypher-shell --access-mode read` call, Neo4j 5.26):
  - the stored count of `TapestryNode` planned as NodeCountFromCountStore;
  - the `NostrEventTag` page statement as NodeByLabelScan of `n:NostrEventTag`, an estimated 3,358 rows;
  - the `ListHeader` and `Superset` page statement as UnionNodeByLabelsScan of `n:ListHeader|Superset`, an estimated 111.

  No plan scans `TapestryNode` or every node.

The scripts, every run's output and staging's plans are in the worktree's `tmp/a11-14-measure-large/`. They are copied to the main checkout's `tmp/` before the worktree goes.

## Out of scope

- "Preview" (X69) and the preview panel: queue story 25.
- The pages of the nodes that are not words: queue stories 15 and 16. Their names stay plain text.
- The tab "Picture" (queue story 21). The Nodes table inside a tapestry, with "In by" and label buttons with no count (queue story 22). The graph in view in the address (queue story 20).
- The trail and "Copy link" (queue story 7). The switch "Seen from" (queue story 9).
- A sort by date, and a list of what changed lately (D24).
- A stored sort key or a cache of worked-out names (principle 3; Decision 8 decides whether one is ever needed).
- Moving the Concepts table, or any other table, to the paged mode.
- On a large graph (Amendment 3): listing every node at once, the person nodes or the sets of score cards; leaving the web-of-trust data out by rule; a bound that an instance sets for itself; a filter through the full-text index. Each waits for a measure and an owner's call.
