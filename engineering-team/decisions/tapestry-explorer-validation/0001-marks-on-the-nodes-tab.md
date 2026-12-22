# ADR 0001: Marks on the Nodes tab: words checked in batches of keys, and the mark views listed in the page

**Status:** Accepted
**Date:** 2026-12-19
**Story:** `engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md`

## Context

The story adds a fifth column to the whole graph's Nodes tab. Each word's cell holds one mark over every check its word page shows, with the first reason. The page in view gets its marks on every visit. A button, "Check every word", checks every word of the graph, then gives counts by mark, a filter by mark and a sort by mark. Nothing is kept between visits (D57), the mark reads the Tapestry JSON the Tapestry LMDB holds (D59), and the Explorer only reads (D3).

### What the Explorer already has

- **The Nodes table reads its rows from the server, a page at a time.** `graph list-nodes` (`src/operations/catalog/graph/list-nodes.js`; ADR tapestry-explorer-nodes/0001) filters by label and name, sorts by name or labels, and pages by `offset` in one Cypher statement (`pageOf`, lines 157-190), then gives each page row its kind, concepts (B11's order, lines 308-316) and description (lines 318-331). One call works through at most 50,000 nodes (`BOUND`, Amendment 3). Above that, `listed` is false and nothing is listed unless labels are asked that hold no more than the bound. Staging holds about 3.9 million nodes, so its Nodes tab lists only by label. `NodesTable.jsx` drives it, with the view in the address (`useTableView`, `explorerNodes.js`'s `SPEC`, `requestOf`, `pagedOf`). `ExplorerTable.jsx` serves it in its paged mode (`paged` prop, lines 257-299).
- **Reads are GET, with their inputs in the query** (`src/operations/declaration.js:44`, `http.js:84`). An address stays under about 4 KB, so one request carries about 100 keys (ADR tapestry-explorer-read/0007 Decision 2, The bound). No read can carry the browser's marks for thousands of words.
- **A word's checks.** `graph check-node` checks one node against every JSON Schema node of every concept whose class thread reaches it, with `_check.js`'s `checkOf` (D59's four rules). `_check.js` compiles each schema text once, in a cache of 32 (ADR tapestry-explorer-read/0007 Decision 1). The word page orders those checks as its card "Validation nodes" does: `graph list-validation-nodes` gives the concepts in B11's order, most specific first, and the schema nodes by concept, then by name (`list-validation-nodes.js:97-108`). `explorerWord.js`'s `orderChecks`, `reasonsOf`, `linesOf` and `markOf` turn checks into marks and reasons.
- **Marks in batches.** `graph check-elements` (ADR tapestry-explorer-read/0007) checks up to 100 keys against one concept's JSON Schema nodes in at most six statements, each starting from keyed nodes. `useMarks.js` asks for the keys of the rows on screen first, then the rest (`explorerConcept.js`'s `nextBatch`), three requests at a time. A failed request stops the rest and keeps what arrived. `MarkCell.jsx` draws a cell from `cellCheck(checks, conceptKey)`. Measured: 100 keys of word in 49-65 ms after the first request; every mark of word's 2,929 elements within 1.8 s on a first visit (Amendment 2).
- **Which nodes are words.** list-nodes' Decision 2: a node that is none of tag node, change entry, person node or placeholder, and that `_walk.js`'s `conceptsOf` reaches through any concept's class thread. That walk goes up from a node: `(e)<-[TERM]-()<-[PROP*0..]-(:Superset)<-[INIT]-(h)`, `h` a ConceptHeader or ListHeader with a key, through the types `installedFirmware.rel()` names (`_walk.js:40`, `185`). On staging the 3.1 million web-of-trust users sit in card sets that no class thread reaches (ADR tapestry-explorer-read/0007, Context), so a walk down from the headers never meets them.
- **Paging (C1).** Every list pages by `limit` (1 to 200) and a keyset cursor, in an order that never changes for an item. It has four exceptions, list-nodes' offset paging the last (ADR graph-operations-first-slice/0011, Amendment 7).

### The owner's instance (story, Planning evidence)

29,708 nodes, 3,036 of them words. Of the table's 1,189 pages by name, 122 hold a word. 2,200 words have two checks, 722 have three and 11 have four. 2,426 pass every check and 610 fail at least one.

### Concepts touched

`39998:<SBA>:json-schema`, `concept-header`, `superset`, `set`, `class-thread`, `word` and `relationship-type`, as the story names them. Confirmed on the local instance's Concept Graph API on 2026-12-19 (`/summaries`; json-schema's neighbors include `IS_THE_JSON_SCHEMA_FOR` and `HAS_ELEMENT`). Every read reaches them through labels and the relationship types `installedFirmware.rel()` names, and the concept **word** through `firmwareUuid('word')`. No concept changes. No firmware reinstall.

### Constraints

- D3: only reads. D1: every read is open to the owner and the admins only (`access: 'owner-and-admins'`). D2 and D57: every Explorer read sends `pov=everyone`. D57: no mark is kept between visits, on the server or in the browser. CLAUDE.md principle 3: no stored verdict.
- One rule for every place a mark shows: the cell's mark and reasons come from `checkOf` and `reasonsOf`, as the word page's and the Elements table's do.
- The assistant key is never hardcoded. Plain CommonJS under `src/lib/` behind the `@tapestry/*` alias for logic a node suite reaches. No new lint or build tooling.
- Strings from `src/lib/explorerWords.js`, by id. The story's three new strings are added there.
- The Explorer's reads are held to 2 s cold for one whole read (ADRs tapestry-explorer-read/0003, 0004 and 0007).

## Options considered

### Option A: check words in batches of keys, and list the mark views from rows held in the page

Two new reads and one new input:
- `graph list-words` gives every word's key, a page of up to 200 at a time, by cursor.
- `graph check-nodes` checks up to 100 keys, each against every JSON Schema node of its concepts, and gives each word's Nodes-table row beside its checks.
- `graph list-nodes` gains `words=false`, which leaves every word out.

The browser checks the page in view with one `check-nodes` request. "Check every word" lists every key, then checks them 100 at a time, three requests at a time, the page in view first. Once every word is checked, the browser holds a row and a mark for each word:
- A mark choice lists those rows, filtered, sorted and paged in the browser.
- The marks sort under "All" lists the words by mark from those rows, then the nodes that are not words from `list-nodes` with `words=false`.

- Pros:
  - Each request is bounded by its keys, whatever the graph holds. `check-nodes` starts every statement from keyed nodes, as `check-elements` does.
  - The page in view gets its marks first, the counts follow, and a failed request keeps what arrived.
  - No mark is kept anywhere but the browser's memory, for the visit.
  - The mark views work on staging too, where the Nodes tab lists nothing without labels, since they list held rows.
  - No change to C1.
  - Agents get two reads of their own: "which nodes are words" and "do these nodes fit every JSON Schema of their concepts, and why not".
- Cons:
  - The browser sorts and filters the words of a mark view by the same rules as list-nodes' statement. That is a second implementation of the name and label order, for words only.
  - The marks sort under "All" stitches two sources into one page. A word added after the list was read shows in neither part until the next check.
  - The browser holds about 3,000 rows on the owner's instance.

### Option B: list-nodes works the marks out on the server for each read that asks for a mark

`list-nodes` gains `mark` (passes, fails, unchecked) and `sort=mark`. A read that asks for either checks every word among its rows on the server, then filters, sorts and pages by the result. A second read gives the counts, and the page in view takes its marks inline.

- Pros:
  - One source of rows, one order and one paging. The table stays in its server mode for every view.
  - Nothing is kept, since every read works its marks out again.
- Cons:
  - Every page turn, label press or keystroke in a mark view checks every word again: about 3,000 store reads and 7,000 schema checks on the owner's instance before the page statement runs. That puts each read near or over the 2 s bound, and its cost grows with the words.
  - It gives no progress, so the story's "Checked {m} of {n}" has nothing to count.
  - On staging, a mark view without labels answers `listed` false like any other list-nodes read, so the button there finds failing words it cannot list.

### Option C: Option A with a server-held snapshot of the marks

The button's check runs on the server and keeps the marks in memory for a few minutes, under a run id. `list-nodes` takes `run=<id>` with a mark choice or sort and filters in Cypher by the snapshot's keys.

- Pros: one source of rows for every view, and the server pages everything.
- Cons:
  - It keeps marks on the server between requests, which D57 rules out and principle 3 warns against.
  - It adds state with a lifetime: expiry, a restart that loses it, two admins' runs side by side.
  - Each read still costs a filter over thousands of keys, passed as a parameter.

## Decision

We chose **Option A**. Each request is bounded by its keys, so the marks cost the same on staging's 3.9 million nodes as on the owner's 29,708. The page in view gets its marks first, as story 7's table does, and nothing outlives the visit. Its cost is one browser-side order for the words of a mark view, which Decision 6 ties to list-nodes' order and the Tester pins against it, and one stitched page under the marks sort.

### Decision 1: a new read, `graph list-words`

`src/operations/catalog/graph/list-words.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Inputs.** `limit` (`R.LIMIT_INPUT`), `cursor` (`R.CURSOR_INPUT`), `pov` (`R.POV_INPUT`). C1 holds: a page of at most `limit`, by tapestryKey, cursor null on the last page.
- **Rows.** Every node list-nodes would list with the kind `word`, once: labelled TapestryNode, with a key other than `''` and `'{}'`, judged by the point of view as list-nodes judges it (`R.trust('n')`). It carries none of NostrEventTag, GraphChange or NostrUser, it fails R1's `PLACEHOLDER` test, and some concept's class thread reaches it. The walk goes down from the headers: `(h)-[INIT]->(:Superset)-[PROP*0..]->()-[TERM]->(n)`, `h` a ConceptHeader or ListHeader with a key, through the types `installedFirmware.rel()` names. It is the same pattern `conceptsOf` walks up, so the two agree on every node. The kind tests are the ones list-nodes' page statement uses, shared from one module (Decision 5). A change entry is never a word.
- **Answer.** `{ pov, total, words, cursor }`. `total` counts every word, judged the same way, on every page, so the button's "Checked {m} of {n}" has its `{n}` from the first answer. Each item in `words` is `{ tapestryKey }`.
- **Cost.** One count and one page statement, each walking every class thread from the headers down. The 3.1 million web-of-trust users on staging lie outside every class thread, so the walk never meets them.
- **Refusals.** `R.UNKNOWN_POV`, and C1's refusal of a cursor this read did not give.

### Decision 2: a new read, `graph check-nodes`

`src/operations/catalog/graph/check-nodes.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Inputs.** `nodes`: 1 to 100 tapestryKeys, one query value each (`MAX_NODES = 100`, as `check-elements`). `pov` (`R.POV_INPUT`). The point of view decides nothing: concepts, schema nodes and the store are structure, as in `check-elements`.
- **Answer.** `{ pov, entries }`, one entry for each key asked, in the order first asked, each key once:
  - `node`: the key.
  - `word`: whether the node is a word by Decision 1's tests. False for a key that names no node, a change entry, a node of the first four kinds, or a node no concept reaches.
  - `row`: for a word, the row list-nodes gives it, field for field (`ROW`): R.NODE, `labels`, `kind` `'word'`, `workedOutName` null, `concepts` in B11's order, `description`. Null otherwise.
  - `built`, `builtAt` and `json`: `check-node`'s, for a word. False, null and null otherwise.
  - `checks`: for a word, one check for each JSON Schema node of each of its concepts, each `checkOf`'s `CHECK`, **in the card's order**: concepts in B11's order (`conceptOrder` over `placementGraph`), then by schema name and tapestryKey (`nameOrder`), as `list-validation-nodes` orders `validationNodes`. Empty otherwise.
- **Statements**, each starting from keyed nodes (ADR tapestry-explorer-read/0007 Amendment 2: `UNWIND $keys AS k MATCH (n:TapestryNode {tapestryKey: k})`):
  1. each key's node facts: R.nodeColumns, its labels, `tapestryJsonUpdatedAt`, and the kind tests;
  2. `conceptsOf` over the keys of the first statement's possible words;
  3. `headersByKey` for those concepts;
  4. `placementGraph`, only when some word has two concepts or more;
  5. `schemaNodesOf` for every concept of the words;
  6. the descriptions (Decision 5).
- **The checks.** `_check.js`'s `checkOf(s, concept, storedJsonOf(key))`, unchanged, for each pair. A schema compiles once a text (the cache), so a batch of words sharing word's JSON Schema compiles it once.
- **Refusals.** `R.UNKNOWN_POV`. Inputs outside their schema are refused by the operations layer.

### Decision 3: `graph list-nodes` gains `words`

- **Input.** `words`, a boolean, `true` by default. With `false`, every row of the kind `word` is left out of `total`, `matched` and the page. Nothing else changes.
- **The test.** In `totalOf` and `pageOf`, after the kind CASE: `$words OR kind IS NOT NULL OR NOT EXISTS { (n)<-[TERM]-()<-[PROP*0..]-(:Superset)<-[INIT]-(h) WHERE (h:ConceptHeader OR h:ListHeader) AND <h keyed> }`, the walk `conceptsOf` uses. It runs only on a node of none of the first four kinds. On the owner's instance that is 3,051 nodes.
- **On a large graph** the bound and `listed` hold as before. With `words=false` and no labels, the read on staging answers `listed` false.
- Its summary, description and catalog row say what `words` does.

### Decision 4: the browser's part

**A new hook, `ui/src/pages/explorer/useNodeMarks.js`.** It holds a Map from key to `check-nodes` entry for the visit, and drops it when the Nodes table unmounts (D57). It does two jobs.
- **The page in view.**
  - Whenever the rows on screen change, it asks `check-nodes` for their word keys (`kind === 'word'`) that have no entry and no request on its way: at most 25 keys, one request. The rows never wait for it.
  - A failed page request sets `pageFailed`. "Try again" asks again for the shown keys with no entry.
- **"Check every word"** (`checkAll()`):
  1. It drops every entry and reads `list-words`, every page, one after another by cursor. Each page's keys join the queue as they arrive, and the first answer's `total` gives `{n}`.
  2. It asks `check-nodes` for batches of up to 100 keys with no entry and no request on its way. The keys on screen go first, then the queue in list order (`nextBatch`). At most three requests are on their way at once.
  3. A request that fails, or answers anything but a success, ends the job as `useMarks` does: nothing new starts, requests on their way still land, and what arrived stays. `retry()` asks again for the keys with no entry.
  4. A 401 or a 403 goes to the gate through `onReadStatus`.
- **It answers** `{ state, entries, arrived, total, pageFailed, checkAll, retry, retryPage, onShown }`. `state` is `idle` (no full check), `checking`, `in` (every listed word answered) or `failed`.

**`NodesTable.jsx`** gains:
- **The column.** A fifth column, after "Concepts", headed VN1 *(new words)*. A word's cell renders `MarkCell` from `nodeCell(entry, WORDS)` (Decision 6): "Checking…" (X104) until its entry arrives, "No mark" (X39) after a failure, or for an entry with `word: false`. A row that is not a word has an empty cell. Column widths shift so the five fit, the name column the widest. Until `state` is `in`, the column is `sortable: false`.
- **The button.** VN2 *(new words)*, a secondary button in the table card's head beside the label buttons, calls `checkAll`. While `state` is `checking`, it cannot be pressed, and X104's "Checked {m} of {n}" stands beside it (`arrived`, `total`). Before the first answer gives `{n}`, X104's "Checking…" stands there instead.
- **The choices.** Once `state` is `in`, X103's four choices stand beside the button:
  - `all` counts every node: the `total` of a list-nodes read with no labels, the one on screen when the view has no labels, else one more read with `limit=1`. On a large graph that read answers `listed` false, and "All" shows no count, as a choice with count null shows (ExplorerTable's `choices`).
  - Each mark choice counts every word with that mark (`markCountsOf`, Decision 6).
  - A choice whose count is 0 cannot be pressed, as in the Elements table.
- **The marks sort.** Once `state` is `in`, the column is sortable as `marks`, with `sortWords` X243 and AN3's name.
- **The view.** `SPEC` becomes `{ choices: ['all', 'passes', 'fails', 'unchecked'], sorts: ['name', 'labels', 'marks'], labels }`, so the address carries the choice and the sort (B24).
- **Three page sources**, by view and state:
  1. **Server**: choice `all`, sort `name` or `labels`; or any view while a full check runs or has failed. This is today's read. While the view names a mark choice or the marks sort and the check runs, `requestOf` asks for name order with no mark (`holdChoice`), the table shows those rows under X77, and the choice button shows pressed.
  2. **Marks**: a mark choice once `state` is `in`. `markPage(entries, view)` (Decision 6) gives the page, with no server read. The label counts still come from `list-labels`.
  3. **Stitched**: choice `all` with the marks sort once `state` is `in`. `stitchPage(view, words, tail)` (Decision 6) takes the words that pass the labels and the filter, by mark, from the entries. The nodes that are not words come after them from `list-nodes` with `words=false`, `sort=name`, `dir=asc`, the view's labels and filter, and the offset and limit `stitchPage` asks for. That read runs for every stitched page, for its counts, even a page of words alone. When it answers `listed` false (a large graph without labels), the page holds the words alone and the total line counts them.
- **On mount**, when the address names a mark choice or the marks sort, the hook's `checkAll` starts, as if the button were pressed.
- **The strips.**
  - The page job's failure shows X36, X37 and "Try again" (`retryPage`).
  - The full job's failure shows X36, VN3 *(new words)* with `{m}` the listed words with no entry and `{n}` the listed words, and "Try again" (`retry`).
  - After a full failure the view settles to `all` and away from `marks` (`useTableView`'s `settle`), and the address follows.

**`MarkCell.jsx`** gains a second way in: a `cell` prop, `{ mark, reasons, lines }`, which it draws as it draws today's check. The Elements table keeps passing `entry` and `conceptKey`, and its cells do not change.

**`ExplorerTable.jsx`.** The Nodes table passes `paged` for all three sources. Its choice row, a choice's count and `off`, and `holdChoice` serve paged mode too. Where they read only the in-page path today (lines 257-299), the Implementer extends them, and every table that does not pass `paged` keeps its behavior.

### Decision 5: one module for what list-nodes and the new reads share

`src/operations/catalog/graph/_nodeRows.js` holds, moved from list-nodes unchanged:
- the kind CASE of the first four kinds, as a Cypher fragment over `n`;
- `labelOrder`;
- the descriptions step (`DESCRIPTIONS`, then `headersByKey` for header rows with none);
- the B11 ordering of a row's concepts (`conceptsFor`'s rule).

It also holds:
- the class-thread pattern down from the headers (Decision 1) and its existential form (Decision 3), written once from `rel()`'s types;
- `wordRows(read, facts, reached, placed, pov)`, which builds list-nodes' `ROW` for words, for `check-nodes`.

`list-nodes` imports these and answers exactly as before, which its suites pin. Like every `_*.js` module, it opens nothing when it loads, and the loader skips it.

### Decision 6: the pure rules, in `src/lib/explorerNodes.js` (moved to `src/lib/explorerNodeMarks.js` by Amendment 1)

- `nodeCell(entry, WORDS)` → `{ mark, reasons, lines }`, or null for no entry or `word: false`.
  - The mark is the worst over every check: `fails` when any check fails, else `unchecked` when any could not be checked, else `passes`. A word with no check has no validation node, so it has nothing to check: null, and its cell is empty, as a node that is not a word is. No word on the owner's instance has none (story, Planning evidence), so this is a declared case. The story's "the three mark counts add up to the number of words" then holds for every word that has a validation node.
  - For `fails`: the reasons of every failing check, in the entry's order (the card's order), each check's through `reasonsOf(check, entry, WORDS)`. The lines go through `linesOf` per check, then join. So the first reason is the first failing check's first reason, word for word the word page's.
  - For `unchecked`: the first unchecked check's reasons and lines.
  - For `passes`: none.
- `markOfEntry(entry)`: `nodeCell`'s mark, or null.
- `markCountsOf(entries)` → `{ passes, fails, unchecked }` over the entries whose mark is not null.
- `markPage(entries, view)` → the shape `pagedOf` gives:
  1. The rows of the entries with `word: true` whose mark is the view's choice.
  2. Then those carrying any of the view's labels (none asked: every row), so `total` is that count.
  3. Then those whose name holds the filter, without case (`matched`).
  4. Sorted by the view's sort. `name`: list-nodes' Decision 4 for words, the rows with a name first, by the name without case, then as written, then tapestryKey, `dir` reversing inside the group, with rows with no name last. `labels`: the labels other than TapestryNode, joined with a space, without case, then as written, ties in name order A to Z. `marks`: name order A to Z, since one mark holds the rows.
  5. Paged by 25, an offset past the end giving the last page.
- `stitchPage(view, entries, tailAnswer)` → `{ words, tail: { offset, limit } | null, paged }`.
  - The words that pass the labels and the filter, ordered by `markRank` (Fails 0, Could not be checked 1, Passes 2; `dir` desc reverses the ranks), then name order A to Z. A word with no mark comes after the marked words either way (D56). Their count is `W`.
  - Page `p` takes its first `max(0, min(25, W - o))` rows from the words, with `o = (p - 1) × 25`, and the rest from the tail at offset `max(0, o - W)`.
  - `total` and `matched` are the words' counts plus the tail answer's. On a large graph, when the tail answer says `listed` false, the tail adds none.
  - The tail's `limit` and `offset` are what the server read asks for.
- `requestOf(view, { held, words })`: today's request, but `sort=marks` asks for `name`, a held view asks with no mark, and `words: false` adds `words=false`.

The Tester pins `markPage`'s name and label orders against list-nodes' on the same rows, including names that differ only in case and names with no name.

### Decision 7: the words

`src/lib/explorerWords.js` gains, as the story approved them:
- `VN1`: "Checked against its validation nodes"
- `VN2`: "Check every word"
- `VN3`: "The checks did not finish. {m} of {n} words have no mark."

The ids start a prefix no other string uses. The book's close sends the three to the product team for the words file. Every other string is the words file's, by id: X33, X36, X37, X39, X70, X73, X74, X77, X78, X103, X104, X106, X168, X243, AN3, W3, and the RS and RL strings through `reasonsOf`.

### Decision 8: the measure before Review

Before Review, the Implementer measures, with the owner's yes before any setup, as ADR tapestry-explorer-read/0007 Decision 8 did:
- **The server:** a local Neo4j with its own data folder in the worktree's `tmp/`, bolt on 127.0.0.1 only, the setup's constraints and indexes, and a Tapestry LMDB of its own. Both are stopped and deleted afterwards.
- **The graph:** 3,036 words at the owner's spread of checks (103 with one, 2,200 with two, 722 with three, 11 with four), each with a Tapestry JSON and a build date, word's JSON Schema at the owner's size, and the 26,672 other nodes by kind. A second graph scales the words to 20,000.
- **The bounds:**
  - `check-nodes` of 100 keys within 500 ms, from the second request after a server start;
  - 25 keys within 300 ms;
  - a page of `list-words` within 300 ms;
  - every mark of the 3,036 words within 4 s on the first visit after a start, as `useNodeMarks` schedules them *(on the owner's instance, from the second full check after a start: Amendment 4)*;
  - `list-nodes` with `words=false` within the Nodes table's 2 s bound.

  If any bound misses, Implementation stops and brings the figures to the owner.
- **After the merge**, the staging smoke test times "Check every word" there, signed in, with the owner's yes, as ADR 0007's did. So does the owner's instance after its nightly roll.

## Consequences

- **What this enables.** A whole-graph answer to "what is broken", from one tab, with the word page's own reasons. Two reads agents can use on their own: every word's key, and every JSON Schema check of up to 100 nodes. On staging the mark views list words even though the plain table needs labels there.
- **What it constrains.**
  - The name and label order of words is implemented twice, in list-nodes' Cypher and in `markPage`, so a change to one needs the other. Test pins hold them together.
  - The stitched page depends on `list-nodes` leaving words out with the same test `list-words` uses to put them in, which `_nodeRows.js` holds once.
- **Staleness inside a visit.**
  - A word added after `list-words` was read is in no mark view until the next check.
  - A word changed after its check shows its old mark until the next page or the next check, as the Elements table does.
  - A node that stopped being a word answers `word: false` and drops out.
- **Catalog and counts.** Two reads join the catalog. "At a glance" and "Graph reads" in `docs/GRAPH_OPERATIONS_CATALOG.md`, the built count in `docs/STACK.md`, and `clients/cli/skill/SKILL.md`'s jobs table (HM23) move with them. Whichever branch lands second recounts (`catalog-counts`).
- **C1 unchanged.** `list-words` pages by cursor, so on the owner's instance its 3,036 keys take 16 reads in a row. The checks start with the first page, so the listing and the checking overlap.
- **Firmware reinstall required?** No. No concept, schema or firmware file changes.

## Implementation notes

Server:
- `src/operations/catalog/graph/_nodeRows.js`: new (Decision 5).
- `src/operations/catalog/graph/list-nodes.js`: import the moved pieces. Add `words` to `inputs`, `totalOf`, `pageOf`, the summary, the description and the result's description (Decision 3).
- `src/operations/catalog/graph/list-words.js`: new (Decision 1).
- `src/operations/catalog/graph/check-nodes.js`: new (Decision 2). It reuses `_check.js`'s `checkOf`, `builtAtOf` and `CHECK`; `_word.js`'s `schemaNodesOf`, `storedJsonOf`, `nameOrder`; `_walk.js`'s `conceptsOf`; `_conceptParts.js`'s `placementGraph` and `conceptOrder`; `_concepts.js`'s `headersByKey`.
- Each new read's summary and description name its lists, `words`, `entries`, `checks` and `concepts`, in backticks (test HM1).
- `docs/GRAPH_OPERATIONS_CATALOG.md`, `docs/STACK.md` and `clients/cli/skill/SKILL.md`: the two reads and the new input.

Browser and shared logic:
- `src/lib/explorerWords.js`: VN1 to VN3 (Decision 7).
- `src/lib/explorerNodes.js`: `SPEC`, `requestOf`, and `nodeCell`, `markOfEntry`, `markCountsOf`, `markPage` and `stitchPage` (Decision 6).
- `ui/src/pages/explorer/useNodeMarks.js`: new (Decision 4).
- `ui/src/pages/explorer/NodesTable.jsx`: the column, the button, the choices, the sort, the three sources, the strips and the start on mount (Decision 4).
- `ui/src/pages/explorer/MarkCell.jsx`: the `cell` prop (Decision 4).
- `ui/src/pages/explorer/ExplorerTable.jsx`: choices, counts, `off` and `holdChoice` in paged mode (Decision 4).
- `ui/src/pages/explorer/explorer.css`: the button's place in the card's head, if the design system's button needs it.

Phase 3 owns every test change, including earlier suites whose pins move: list-nodes' inputs, the catalog's counts, the routes and the words.

**The gate on this Mac.** The local tapestry container is the agent-memory instance. Suites run through the safe gate wrapper, with curl and docker stubbed, never as a full `npm test`.

## Amendment 1 (2026-12-19, at Test Design): what the Tester's reading settles

Eight points the decisions above leave open, or that an earlier suite or the design guide rules out. The test plan pins each one. The owner approved them at its gate on 2026-12-19.

1. **The mark rules get a module of their own: `src/lib/explorerNodeMarks.js`.** `test/tapestry-explorer-nodes-lib.test.js` NL16 holds `src/lib/explorerNodes.js` to plain CommonJS with no `require` (ADR tapestry-explorer-nodes/0001, Implementation notes). Decision 6's `nodeCell` needs `reasonsOf` and `linesOf` from `explorerWord.js` and `markRank` from `explorerConcept.js`.
   - `explorerNodeMarks.js` holds `nodeCell`, `markOfEntry`, `markCountsOf`, `markPage` and `stitchPage`. It is plain CommonJS that may require `./explorerWord`, `./explorerWords`, `./explorerConcept` and `./explorerNodes`, and nothing else, as `explorerAdvanced.js` and `explorerTrail.js` require their neighbours.
   - `ui/vite.config.js` declares `@tapestry/explorerNodeMarks` and its CommonJS include, which `test/tapestry-explorer-wiring.test.js` S2 checks.
   - `explorerNodes.js` keeps `SPEC` and `requestOf` (Decision 6's last bullet), still with no `require`.
2. **`entries` is the hook's Map.** `markCountsOf`, `markPage` and `stitchPage` take the Map `useNodeMarks` holds, from tapestryKey to a `check-nodes` entry (Decision 4).
3. **The stitched page's tail read** (Decision 6, `stitchPage`).
   - **Its `limit` is at least 1.** `LIMIT_INPUT` refuses 0, so a page of 25 words asks for one row, for the counts, and shows none of it.
   - **A page past the end is clamped.** When a tail answer is given and the page starts at or past the last row (`o ≥ W + T`, with `o > 0`), the page becomes the last one: `o = 25 × floor((W + T − 1) / 25)`. `T` is the tail answer's `matched`, or 0 when it says `listed` false (a large graph lists the words alone). The tail asked for is that page's. With no tail answer yet, nothing is clamped.
   - **No page until the right tail is in.** With no tail answer, or one whose `offset` is not the tail asked for (and whose `matched` is above 0), `paged` is null, and `tail` names the read to send.
   - `paged.offset` is the page's `o`, so the table writes a clamped page into the address as it does for list-nodes' answers (ADR tapestry-explorer-nodes/0001 Decision 1).
4. **The browser reads `list-words` 200 keys a page**, the most `LIMIT_INPUT` allows, with `pov=everyone`, and `cursor` from the second page on.
5. **The page in view asks once for at most 25 keys** (one page of the table): the word rows on screen that have no entry and no request on its way. A page with no such row sends no request.

6. **A mark view's total line follows B4,** as the Elements table's does (story tapestry-explorer-read #7, MK5: "1 to 25 of 279 that match, of 284").
   - `markPage(entries, view, all)` takes a third argument, `all`: the count `list-nodes` gives for the view's labels with no filter (the "All" count when no label is pressed).
   - Its `matched` is the mark's words that carry the labels and hold the filter, so `{m}` counts them.
   - Its `total` is `all` when that is a number. Otherwise (not read yet, or a large graph that lists nothing) it is the count of word entries carrying the labels, every mark included.
   - The table writes X73 or X74 with `{m}` = `matched` and `{n}` = `total`, so Fails on the owner's instance reads "1 to 25 of 610 that match, of 29,708".
   - To know `all` with labels pressed, the table sends `list-nodes` with the view's labels, no filter and `limit=1`. This replaces the bullet of Decision 6 that made `total` the mark's own count.
7. **No choice row while a held check runs.** Story criterion 4 says no mark choice shows before every word is checked. So while a check started by an address runs, the choice row stays hidden, and the address keeps the choice and the sort. The rows stand in name order under X77, as Decision 4 says. Once every word is checked, the choice row shows with that choice pressed. This replaces Decision 4's "the choice button shows pressed" during the hold.
8. **Pressing "Check every word" again** drops every entry (Decision 4), so the choices and the marks sort go until the new check ends. A view on a mark choice or the marks sort is then held, as point 7 says.

Nothing else changes. Decisions 1 to 5, 7 and 8 stand.

## Amendment 2 (2026-12-20, at Implementation, ratified by the owner): the measure, and the first request after a server start

**Measured.** Decision 8's runs used Homebrew Neo4j 2026.01.4, with bolt on 127.0.0.1:17687 only, a 2 GB heap and a 1 GB page cache. Its data folder and its own Tapestry LMDB were in `tmp/explorer-nodes-validation/measure/`; the scripts and logs are kept there, and the data and store were deleted afterwards.

The seed had the owner's shape (the planning read of 2026-12-19):
- 29,708 nodes. 3,036 were words: 103 with one check, 2,200 with two, 722 with three, 11 with four.
- 19,263 tag nodes, about six to a word, one a description; 6,487 change entries; 855 person nodes; 3 placeholders; 64 outside rows (the concepts' structure).
- word with the owner's old JSON Schema (47 word types, 95 "if, then" pairs), and 20 kind concepts under it.

Every word failed word's own JSON Schema, as in story 7's seed, so every word check built findings: the dearer case. The second graph scaled the words to 20,000 (46,672 nodes) and kept the other nodes.

Neo4j was restarted before each case, and each case ran in a new node process.

| Run | 3,036 words | 20,000 words |
|---|---|---|
| `check-nodes`, 100 keys: the first request after a start | 913 ms | 1,149 ms |
| the same: the first request with the placement statements (the second request at 3,036, the third at 20,000) | 335 ms | 393 ms |
| the same: later requests, new keys each | 65–67 ms | 71–88 ms |
| `check-nodes`, 25 keys: the first request after a start | 871 ms | 883 ms |
| the same: the first with the placement statements | 290 ms | 294 ms |
| the same: later requests | 29–40 ms | 32–41 ms |
| `list-words`, a page of 200: the first after a start | 735 ms | 908 ms |
| the same: later pages | 20–26 ms | 84–121 ms |
| Every mark, as `useNodeMarks` schedules it, on the first visit after a start | 2,453 ms | 16,755 ms |
| the same, later visits | 1,285–1,290 ms | 11,407–11,861 ms |
| `list-nodes` with `words=false`, a page of 25: the first after a start | 1,651 ms | 1,753 ms |
| the same, later (a page 1,000 rows in beside it) | 168–238 ms | 239–305 ms |
| `list-nodes` today (words true), a page of 25, after those | 186–415 ms | 280–529 ms |

**What the figures show:**
- **Every mark at the owner's size arrives within its 4 s bound**, in 2.5 s on the first visit after a start. The 32 check-nodes requests take a median of 125 ms there, 52 ms later. The 16 list-words pages take a median of 83 ms.
- **list-nodes with `words=false` stays within 2 s**, at 1.7 s on its first call after a start. It answers 26,672 rows: the 29,708 less the 3,036 words.

**Plans.** `EXPLAIN` of each statement:
- check-nodes' statements 1 to 3 start from `NodeUniqueIndexSeek` on `tapestryKey`.
- check-nodes' statements 4 and 5 are `placementGraph`'s two, which list-nodes and the word page already send (ADR tapestry-explorer-read/0005 Decision 1). They scan the concept structure (`ConceptHeader|ListHeader`, `Superset`).
- check-nodes' statement 6, `schemaNodesOf`, seeks a single concept by key; with 21 concepts the planner scans the `JSONSchema` label (21 nodes).
- list-words starts from the `Superset` label and walks down.
- list-nodes' total and page statements seek the `tapestryKey` range, as today.

No plan scans `TapestryNode` or the words.

**The first request after a server start.** Decision 8 bounds 100 keys "from the second request after a server start", and says nothing of the kind for 25 keys or a list-words page. On their first call after a start, both miss 300 ms (871 ms and 735 ms). That cost is Neo4j planning each statement once, as story 7 found (ADR tapestry-explorer-read/0007 Amendment 2). The same statements answer in 20 to 40 ms once planned.
- **The reading this amendment takes:** every request bound holds from the second request after a server start, as for 100 keys. The first request after a start is recorded and not bounded. Read so, every bound holds.
- **The closest call:** the first 25-key request that sends the placement statements, at 290 ms and 294 ms.
- **Ratified by the owner** at the Implementation gate, 2026-12-20.

**Growth.** At 20,000 words, every mark takes 11 to 17 s. No bound applies there.
- **The cause is list-words' pages:** 100 of them, one after another, each walking the whole class thread again and counting the total again (about 115 ms a page against 23 at 3,036). Paging through every word therefore grows with the square of the words, while check-nodes' requests stay flat (a median of 46 to 79 ms).
- **If the words grow past several thousand**, the levers are list-words counting the total on its first page only, or a walk that reaches the cursor's key without the whole thread. Neither is needed at the owner's 3,036.

## Amendment 3 (2026-12-21, story 2, ratified by the owner at its gate): each JSON Schema read and compiled once

**Story:** `engineering-team/stories/tapestry-explorer-validation/2-check-every-word-meets-its-bound.md`

**Why.** Decision 8 bounds every mark of the owner's words to 4 s. On david.tapestry.ninja, 3,040 words took 9.5 s and 9.1 s. Most of that is JavaScript in `_check.js`, on the server's one thread, so requests wait for each other (the story's Planning evidence):
- **The compile cache is too small.** It holds 32 schemas (ADR `tapestry-explorer-read/0007` Decision 1), and the owner's words use 67. A full check compiles about 300 times, today and on every later check. Amendment 2's seed held 21 concepts, so it could not show this.
- **The cache's key costs more than most checks.** `checkOf` runs `readSchema` on the json tag for every check, a `JSON.parse` of the whole text, and `validatorFor` then runs `JSON.stringify` on the result to find its entry. The concept word's text is 34 KB, and nearly every word is checked against it.

### Options considered

**Option A: remember each schema by its json tag's text, in `_check.js`.** A lookup by the text as Neo4j gave it finds the parsed schema and its validator, with no parse and no stringify. One module changes, and all five reads that call `checkOf` gain.
- *For:* each schema is read once and compiled once, across requests. A changed tag is a new text, so nothing needs to be told that a schema changed.
- *Against:* the server also keeps the text and the parsed schema. A tag that is an LMDB reference needs an exception (below).

**Option B: prepare the schemas once a request, in `check-nodes`.** The read prepares its JSON Schema nodes before it checks a word, and hands `checkOf` the prepared ones.
- *For:* no new thing is kept between requests.
- *Against:* every request still parses its schemas again, 903 times a full check of the owner's words instead of 67. `checkOf` takes a new kind of argument, and `check-elements`, `check-node` and the others each change or stay slow. The cache still has to grow.

**Option C: only raise the cache's limit.** One number.
- *Against:* the parse and the stringify stay. In the trial it left 700 ms of JavaScript in a later full check, against 70 ms with Option A.

**Option D: check the words off the main thread,** in worker threads.
- *Against:* it moves the waste and does not remove it, and it adds a way for the server to run code that nothing else here uses.

### Decision 9: Option A

`src/operations/catalog/graph/_check.js` keeps, for each json tag's text, what `readSchema` and `validatorFor` gave for it: `{ schema, v }`. `checkOf` takes both from there.

- **The key is the tag's text, exactly as the graph holds it.** A changed JSON Schema is a new text, so the next check reads and compiles the new one, with nothing to clear. Two JSON Schema nodes with one text share an entry.
- **An LMDB reference is never remembered by its text.** A json tag may read `lmdb:<key>`, and what the store holds under that key can change while the tag does not. Such a tag is read again for each check, as today, and its validator still comes from `validatorFor`, by the schema's own JSON.
- **A text that can't be read as a schema is never remembered.** Its problem names the JSON Schema node and the concept it was read for, so it is worked out for each check, as today. A schema that reads but doesn't compile is remembered with its problem, which names neither.
- **The limit is 256,** for this map and for `validatorFor`'s, each dropping the one least recently used. The owner's words use 67 today, of 98 concepts. Measured on this Mac, a usual schema holds 14 to 19 KB (its text, its parsed form and its compiled code), so 256 of them hold about 5 MB. One the size of the concept word's holds 263 KB.
- **`validatorFor` stays exported and keyed by the schema's own JSON,** since `check-reduction-readiness` calls it with a schema (ADR `node-reduction/0001` Decision 4). `readSchema`, `validatorOf`, every operation's inputs, its answer and its statements to Neo4j stay as they are.
- **Nothing about a word is kept (D57).** The entry holds a JSON Schema and its compiled code. Each check still reads the word's Tapestry JSON from the store and runs the validator on it.
- **The remembered schema is shared by later checks,** so nothing may change it. `findingOf` and the older-schema test only read it.

This replaces two sentences of ADR `tapestry-explorer-read/0007` Decision 1: that the cache is keyed by the JSON text of the schema `readSchema` gives, for `checkOf`, and that it holds at most 32. That ADR's Amendment 4 says so.

**Left as it is: the older-schema test** (ADR `tapestry-explorer-read/0008` Decision 3). For each word that fails the concept word's JSON Schema on its word types, it reads firmware's own `word` schema from its file again. On the owner's instance it ran for none of the 6,713 checks of 2026-12-19: 93 words fail the concept word's JSON Schema there, none on its word types. On this Mac, 75 such words take about 9 ms. Its compile is remembered, as today. *(Corrected at review round 1, 2026-12-21: this said it ran for 75 checks on the owner's instance. Those 75 fail other concepts' JSON Schemas on their word types, validation tool's and graph's, and the test runs for the concept word's alone.)*

### Decision 10: the measure, before Review and after the merge

- **Before Review,** the Implementer runs the story's stack-free measure on the finished code (`tmp/explorer-nodes-validation/speed/bench5.js`, with its in-memory changes removed): the owner's real word-to-concept lists, 3,036 words, 100 at a time. It must show 67 compiles on the first full check, none on the next, and the same hash over every answer as staging's code gives. The times are recorded. No test pins a time.
- **After the merge,** once david.tapestry.ninja has taken the code in its nightly update, "Check every word" is pressed twice there, signed in, on the owner's yes. Each press is held to Decision 8's 4 s *(the first after a restart no longer is: Amendment 4)*.
- **If a press misses,** the figures go to the owner. The next lever is Amendment 2's: `list-words` counting its total on its first page only. It changes what that read answers, so it is a story of its own.

### Consequences

- **What the trial gave,** with this shape held in memory and the owner's word-to-concept lists: a later full check's JavaScript fell from about 1,240 ms to 65 ms on this Mac, and the first from 1,389 ms to 278 ms, with every answer the same.
- **What it is expected to give on the owner's instance:** 3 to 4 s, an estimate and not a measure. The six statements and `list-words`' 16 pages, about 2.2 s one after another there, are not touched.
- **The Elements table, the word page, "Stored JSON" and the readiness checklist** gain too, since they call the same `checkOf`.
- **Past 256 JSON Schemas in one full check,** the recompiling comes back, slowly and with the same answers. The remedy is the limit.
- **The server's memory grows by a few MB** once every schema has been checked, and is given back at a restart.
- **Firmware reinstall required?** No. No concept, no page and no stored value changes.

### Implementation notes

- `src/operations/catalog/graph/_check.js`: a second map beside `compiled`, and a function that `checkOf` calls in place of its `readSchema` and `validatorFor` lines; `CACHE_SIZE` 256; the header comment's cache paragraph rewritten. The test for a reference is `_fields.js`'s `LMDB_PREFIX`, which `readSchema` itself reads by and which loads no store. `_fields.js` does not export it today, so it gains that one export.
- No other source file changes, apart from that export.
- The concept named here, `39998:<SBA>:json-schema`, was read from firmware's files and not from a live graph: the local stack is the agent-memory instance, which this story does not call. Nothing in the change reads the handle.
- **For the Tester:** `test/operations/graph/check-elements.test.js`'s CE14 pins the limit of 32 and moves to 256. New checks count `readSchema` and `validatorOf` from before `_check.js` loads, as CE14 does: more than 67 schemas over two full checks; a changed tag; an LMDB reference whose entry changes; a text that can't be read, under two nodes, each problem naming its own. All of it is stack-free, and none of it times anything.

## Amendment 4 (2026-12-22, story 2's last criterion, decided by the owner): the first "Check every word" after a server start is not bounded

**Measured.** Decision 10's two presses on david.tapestry.ninja came at 04:07 to 04:09 New York time on 2026-12-22, on the owner's yes, about three minutes after the instance's nightly restart. They checked 3,040 words, and the marks were the same as before the fix.

| | Bound | 2026-12-22 UTC, before the fix | First press | Second press |
|---|---|---|---|---|
| Every mark | 4,000 ms | 9,509 and 9,082 ms | **7,857 ms, missed** | **3,752 ms, held** |
| `check-nodes`, 100 keys, median of 32 | 500 ms | 822 and 833 ms | 432 ms (223 to 1,618) | 333 ms (136 to 370) |
| `list-words`, a page of 200, median of 16 | 300 ms | 506 and 462 ms | 254 ms (162 to 1,670) | 169 ms (122 to 233) |

**Decided by the owner,** in conversation, 2026-12-22, on those figures: the first press after a restart is left out of the 4 s bound.
- **The bound now reads:** on the owner's instance, every mark arrives within 4 s from the second "Check every word" after a server start. The first is recorded and not bounded. This replaces "on the first visit after a start" in Decision 8, and "Each press is held to Decision 8's 4 s" in Decision 10.
- **It follows Amendment 2,** which leaves the first request after a server start out of the request bounds.
- **What it accepts:** david.tapestry.ninja restarts every night, so the first full check of a day may take about 8 s. The page shows its progress and stays usable meanwhile.

**What the figures show:**
- **The first press was slow at its start.** Its slowest `list-words` pages were its first five, and its three slowest checks were among its first eight. A server warming up after its restart fits that. One press doesn't prove it.
- **Its slow requests were not the first alone.** Nine of its 32 `check-nodes` requests took over 500 ms, and six of its 16 `list-words` pages over 300 ms. So Amendment 2's reading, that only the first request after a start is slow, held in the local measure and not on this instance.
- **The second press held every request bound,** in all 48 requests. It held the 4 s by 248 ms, and that is one reading.

**The next lever is weaker than Decision 10 says.** `list-words` counting its total on its first page only would not have brought the first press under 4 s: its checks alone, shared over the page's three at a time, come to 5.8 s. On the second press the checks come to 3.3 s of the 3.75 s, so it would gain little there too. If a later press after the first goes over 4 s, look first at what `check-nodes` still costs, and only then at `list-words`.

## Out of scope

- Any write, publish or relay read (D3). Building a word's Tapestry JSON.
- Keeping marks between visits, or reading the verdicts the derive step caches in a word's Tapestry JSON (D57, D59).
- Validation nodes other than JSON Schemas, and nodes that are not words.
- The word page and the Elements table. `check-elements` and `useMarks` stay as they are; a later story may move the Elements table onto `check-nodes`.
- A fifth exception to C1 for `list-words` (a larger page). Left for a later ADR if the listing's 16 reads prove slow.
