# ADR 0007: The marks of a concept's elements, checked in batches of keys

**Status:** Accepted
**Date:** 2026-12-12
**Story:** `engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.md`

## Context

Story 7 gives a concept's Elements table a column of marks, a filter by mark with a count over every element, and a sort that puts Fails first (D26, D56). Each mark is the mark the word's own page gives for this concept, by story 5's rules as D59 set them. ADRs 0001 to 0006 built the frame, the Concepts table, the concept page with its tables, the word page and its marks, and the word's fields (0006, A11.5's, being built beside this one). This ADR keeps every rule they set.

### What the code holds today

- **The Elements table** (`ui/src/pages/explorer/ElementsTable.jsx`, ADR 0003 Decisions 6 and 8) reads `graph list-elements` with `sets`, every page of 200, through `readAll.js`'s `useReadAll`, and shows once every page is in. Its rows are every element of the concept, in name order (`explorerConcept.js`'s `byName`), each with its `tapestryKey`. `ExplorerTable.jsx` then filters, sorts and pages them in the browser by `explorerTable.js`'s `arrange`. Its view has the choice `all` alone.
- **The table's shared rules** already serve a column whose values arrive after the rows: a column with `waiting: true` holds the order and page shown (`heldView`) and the total line reads X77 (`totalLine`), for the Concepts table's counts (ADR 0002 Decision 4). A row with no value in the sorted column comes last either way. `ChoiceButton` shows a choice with its count, and a choice whose count is not a number above 0 is disabled. `Heading` takes the column's `term` as both its words and AN3's `{column}`, and `sortState` gives X78's words by `numeric`.
- **One word's check** is `graph check-node` (ADR 0005 Decision 3). For one node it reads `_word.js`'s `wordOf` (four statements: the node, W1 up to its concepts, `headersByKey` for their keys, and every JSON Schema node of each with its json tag), the store's entry through `_word.js`'s `storedJsonOf`, and runs `checkOf` for each JSON Schema node: `_schemas.js`'s `readSchema`, then `validatorOf(schema, { detail: true })`, which compiles with a new Ajv on every call, then D59's four rules. Its `checkOf`, `findingOf`, `builtAtOf` and `checkOrder` are private to `check-node.js`.
- **The marks and the reasons** are `src/lib/explorerWord.js` (ADR 0005 Decision 5). `reasonsOf(check, answer, WORDS)` reads `answer.builtAt` for RS5, and `answer.checks` for RS7's second form: a `contains` finding at `word.wordTypes` whose `wants` is the key of a concept of this word, where every check of that concept passes. `linesOf`, `sentenceOf` and `markOf` serve the word page. `ValidationNodes.jsx` exports `Sentence`, which renders `sentenceOf`'s parts.
- **The walk up from many nodes at once** is `_walk.js`'s `conceptsOf(read, keys)`: one statement, each key's concepts by name. Graph search and graph describe-node read it.
- **A concept's refusals** are `_conceptParts.js`'s `conceptNode(read, key)`: `unknown-node` (404) and `not-a-concept` (409), in graph list-elements' words.
- **A list input on a read** is a repeated query value: `graph list-nodes` takes `labels` so (ADR tapestry-explorer-nodes/0001).

### The owner's instance (the story's Planning evidence, 2026-12-12)

98 concepts. word holds 2,929 elements, memory fact 1,082, property 470, set 365 and graph 284. Every element of dog, custom nip, physics glossary entry and graph holds a Tapestry JSON and a build date, and has one check against its concept's one JSON Schema node. Of graph's 284, 5 pass and 279 fail. tapestry protocol, test ontology and validation fail graph's JSON Schema with RS7's second form, which rests on their checks against tapestry's. So a cell's first reason can rest on the word's check against another concept.

### Staging

On 2026-12-11 staging's word held 507 elements, the largest of the seven concepts story 3 read there (ADR 0003, Measured). Staging holds about 3.9 million nodes, 3.1 million of them web-of-trust NostrUsers (memory of A11.14's revert). Those sit in the trust pipeline's card sets, which have no class-thread links (`list-elements.js`, `NOT_A_SET`), so no concept reaches them. The owner gave no yes for reads on staging at this story's planning, so this ADR reads none.

### Concepts touched

The table reads `39998:<SBA>:json-schema`, `concept-header`, `superset`, `set`, `class-thread` and `relationship-type`, and writes none (PRD §7.5). The code names no handle: the relationship types come from `src/lib/installedFirmware.js`'s `rel()`, as every graph read takes them.

### Constraints

- The Explorer only reads (D3), and every Explorer read sends `pov=everyone` (D2, D57). The marks are worked out on each visit and kept nowhere (D57).
- The table's mark, and its first reason, must be the word page's for this concept, word for word (criterion 3).
- Each part shows its designed state on its own (B34). "Try again" repeats its own read alone.
- The Explorer's reads have been held to 2 s, cold, for one whole read (ADRs 0003 and 0004, Measured). A read whose cost grows with the graph is measured at the size of the deploy targets (A11.14's revert, TapestryProtocol/tapestry#411, and its bound in #413).
- A read is one declaration of the catalog (`src/operations/index.js`): a route, an access entry for the owner and admins, a `/docs` entry, a CLI command and a line of the listing. A new operation moves `docs/GRAPH_OPERATIONS_CATALOG.md`, its count pins and `docs/STACK.md`.
- A file that walks a class thread joins the loops sweep (`test/operations/graph/loops-sweep.test.js`, `READERS`), with a call for each operation that runs it.
- The pure modules stay CommonJS with no requires, behind a `@tapestry/` alias. No new lint or build tooling.
- Story 6 (A11.5) is being built beside this story and will likely touch `explorerWord.js`, `explorerWords.js`, `WordPage.jsx`, `explorer.css` and the catalog's counts. This story's changes to files the two share stay small.

## Options considered

### Option A: a new read that checks given keys against one concept, in batches of up to 100

`graph check-elements` takes a concept and up to 100 tapestryKeys, and answers each key's checks against that concept's JSON Schema nodes, with the checks RS7's second form reads. The page has every key from the Elements read already. It asks for the waiting keys of the page in view first, then the rest in name order, three requests at a time.

- Pros. Each request's cost is bounded by its 100 keys, whatever the concept or the graph holds: every statement starts from keyed nodes and walks up. Nothing walks the concept again: the Elements read did. The marks of the page in view come in the first answer. Requests can run side by side, and a failed one stops the rest with the marks that arrived kept, which X38 asks for. An agent gets a read of its own: "do these nodes fit this concept's JSON Schema, and why not". Queue story 12's table of a set's own elements, checked against the set's concept, takes the same read.
- Cons. A list input on a GET read, so a batch stays under a URL of about 4 KB. The page schedules its requests. The read checks that each key is an element, which the page already knows.

### Option B: a new paged read that walks the concept and checks each element

`graph check-elements` takes a concept and a cursor, walks the concept with `_walk.js`'s `pageOf` as `list-elements` does, and answers up to 200 elements a page with their checks.

- Pros. The same paging as the Elements read. No list input.
- Cons. Each page walks and sorts every element of the concept again, so the cost of a page grows with the concept, as `list-nodes`' did with the graph before #411. Pages follow one cursor, so they run one after another: word's 2,929 elements take 15 requests in a row, after the Elements read's own 15. The marks arrive in tapestryKey order, so the page in view fills last as often as first, and X111's caption ("of one page") counts down slowly.

### Option C: `graph check-node` for each row

The page calls story 5's read once for each element.

- Pros. No new operation.
- Cons. 2,929 requests for word, each running four statements and compiling every JSON Schema of every concept of the word. Staging measured `check-node` at 42 ms at the median (story 5's Evidence), so about two minutes one at a time.

### Option D: one read for every mark of the concept

- Pros. One request.
- Cons. Its cost and its answer grow with the concept, and nothing shows until all of it is in, so "Checked {m} of {n}" jumps from 0 to n and X38 never applies. It repeats the walk the Elements read made.

## Decision

We chose **Option A**. Each request is bounded by its keys, so the read costs the same on staging's 3.9 million nodes as on the owner's 29,000. The page in view gets its marks first, the counts follow, and the checks are story 5's own, so the table and the word page cannot differ.

### Decision 1: one check, shared by the two reads

A new module `src/operations/catalog/graph/_check.js` holds what `graph check-node` and `graph check-elements` share, moved from `check-node.js` unchanged: `checkOf`, `findingOf`, `builtAtOf`, `checkOrder`, and the answer schemas `FINDING` and `CHECK`. `check-node.js` requires them, and its answer does not change.

- **One compile per JSON Schema.** `checkOf` takes the compiled validator from a cache in `_check.js`, keyed by the JSON text of the schema `readSchema` gives. A schema compiles once, with its own Ajv, as `validatorOf` compiles it, and the same text never compiles twice. The cache holds at most 32 schemas and drops the one least recently used. It keeps compiled code for a schema's exact text, and nothing about any word, so no mark is kept (D57) and a changed schema is a new key. `validatorOf` reads `validate.errors` straight after the call, with no `await` between, so one validator serves every call.
- **The schema nodes of given concepts.** `_word.js` gains `schemaNodesOf(read, headerKeys)`, its `schemasStatement` with the json tag, run for the keys given: each keyed `JSONSchema` node that points to one of them through `IS_THE_JSON_SCHEMA_FOR`, `{ tapestryKey, name, concept, json }`, each pair once. `wordOf` runs the same statement through it.

### Decision 2: a new read, `graph check-elements`

- **Input.** `concept`, a concept header's tapestryKey, required. `nodes`, the tapestryKeys to check, required, 1 to 100 of them, each `KEY_PATTERN`, given as one query value each. `pov`.
- **Answer.** `{ concept, pov, schemas, elements }`.
  - `concept` is the key asked. `schemas` lists the concept's JSON Schema nodes, `{ tapestryKey, name }`, by name (`nameOrder`).
  - `elements` holds one entry for each key of `nodes`, in the order asked, each key once: `{ node, element, built, builtAt, json, checks }`.
  - `element` says whether the concept's class thread reaches the node, as W1 reaches a concept. An entry with `element: false` (a key that names no node, a change entry, or a node outside this concept) has `built: false`, `builtAt: null`, `json: null` and `checks: []`.
  - For an element, `built`, `builtAt` and `json` are `check-node`'s, and `checks` holds one check for each JSON Schema node of the concept, then the checks that RS7's second form reads (below), each as `check-node`'s `CHECK`, in `checkOrder`.
- **What it reads.** Six statements at most, each starting from keyed nodes (items 4 and 6 as Amendment 1 corrects them; a call with `pov=owner` sends one more, Amendment 3):
  1. `conceptNode` for the concept: refused `unknown-node` or `not-a-concept`.
  2. `_walk.js`'s `conceptsOf(read, nodes)`: each key's concepts. A key is an element when the concept is among them.
  3. Each element's `tapestryJsonUpdatedAt`, in one statement over the elements' keys.
  4. `headersByKey` for the concept, for its `key` (oKey).
  5. `schemaNodesOf` for the concept.
  6. Only when some element's own checks hold a `contains` finding at `word.wordTypes` with a `wants`: `headersByKey` over the concepts of those elements, then `schemaNodesOf` over each concept whose key equals one of that element's `wants`. Each of those JSON Schema nodes then checks the element too.

  Then for each element, `storedJsonOf` and `checkOf` for each JSON Schema node. Nothing else is read. It writes nothing, the store included.
- **Why the extra checks.** On the word page `reasonsOf` reads every check of the word, and RS7's second form looks among them for the concept whose key the finding wants. Statement 6 gives the table's answer exactly those checks, so `reasonsOf(check, entry, WORDS)` builds the same sentence from the same facts. On the owner's instance 8 of graph's 284 elements give RS7 as their first reason, 3 of them (tapestry protocol, test ontology and validation) in its second form.
- **What the point of view decides.** Nothing: concepts, JSON Schema nodes and the store are structure, as `check-node` says. The read takes `pov` and answers it.
- **Refusals.** `unknown-node` (404) and `not-a-concept` (409) for the concept, in `conceptNode`'s words; `R.UNKNOWN_POV`; and the catalog's own `missing-input`, `invalid-input` and `unknown-input`. A `nodes` past 100 is `invalid-input`.
- **The bound.** 100 keys a request keeps the address under about 4 KB (100 keys of 36 characters, each with `&nodes=`), well under the 8 KB of NGINX's default header buffers.

### Decision 3: the page's schedule

A new hook, `ui/src/pages/explorer/useMarks.js`, works the marks out once the Elements read is in and the concept has elements:

- **Batches.** Each request takes up to 100 keys that have no answer and no request on its way: first those of the rows the table shows now, then the rest in the table's name order (`explorerConcept.js`'s `nextBatch`). At most three requests are on their way at once. When the reader moves to another page, sort or filter, the next request starts from the rows then shown.
- **An answer.** Each entry becomes the row's mark: `cellCheck` over its checks (Decision 5), with the entry itself as the `answer` that `reasonsOf` reads. An entry with `element: false`, or with no check of this concept, reads "No mark" (X39) once its answer is in, as story 5's row does when the graph changed between two reads. The first answer's `schemas` says whether the concept has a JSON Schema. With none, the hook asks for nothing more, and the table shows X110 (Decision 4).
- **A failure.** A request that fails, or answers anything but a success, ends the checking: no new request starts, those on their way still land, and the marks that arrived stay. The state is then failed. "Try again" asks again for the keys with no answer, by the same schedule. A 401 or a 403 goes to the gate, as every read does.
- **Leaving.** A new concept, a new tab or leaving the page drops every answer still on its way.
- **The hook answers** `{ state, marks, arrived, total, retry, onShown }`: `state` is `checking`, `in`, `failed` or `none`; `marks` maps each key to its entry; `arrived` counts the keys answered; `onShown(keys)` takes the keys of the rows on screen.

### Decision 4: the table

`ElementsTable.jsx` keeps its read and its states, and gains the marks:

- **The caption.** CP3 in the table card's head, as the Sets table shows CP4. A concept with no JSON Schema shows X110 in its place, since CP3 says each word has a check: no marks column, no mark filter and no strip. Until the first marks answer says so, the column stands and reads "Checking…".
- **The column.** The third heading is X102's third string, with `{concept}` bold. Its cell (`MarkCell.jsx`):
  - not yet answered: "Checking…" (X104), plain `body-small` text, no pill;
  - after a failure, or with no mark: "No mark" (X39), plain text;
  - Passes: the mark alone;
  - Could not be checked: the mark, its reason, and its line;
  - Fails: the mark, its first reason, and with more, X106 as a text button. Pressed, the cell shows every reason, each with its line where `linesOf` puts it, and the button reads "Show less" (X70), as `MoreList`'s does. Closed, a Fails cell shows no line. RS8 carries "Show details", as on the word page (`ValidationNodes.jsx` exports its `Reason`).
  - The mark is `Mark.jsx`'s pill. The reasons render through `Sentence`.
- **The choices.** X103's four: `all`, `passes`, `fails`, `unchecked`, so `explorerTable.js`'s view reads and writes them in the address unchanged. A row's choice is its mark. Once every mark is in, each count covers every row, written with a comma past a thousand. While the marks arrive, and after a failure, the three mark choices show no count and cannot be used: each is `aria-disabled`, so a reader can still reach it, and its accessible description is X105, from one visually hidden element in the card (Q2). While the marks arrive, "Checked {m} of {n}" (X104) follows the choices.
- **The sort.** The marks column sorts by `markRank`: Fails 0, Could not be checked 1, Passes 2, and no mark null. Up is "Fails first" and down "Passes first" (X243). `arrange`'s order is stable over the rows' name order, and a null comes last either way, which is D56. While the marks arrive the sort button cannot be used, with X105 as its description, and the column is `waiting`. So an address that carries the marks sort keeps the rows under X77 until every mark is in. After a failure the sort is usable.
- **A mark choice in the address while the marks arrive** is held as the sort is: the table shows the rows with the choice set aside, under X77, and the choice button shows pressed. Once every mark is in, the table lists the choice's rows, or opens `all` if the choice's count is 0 (Amendment 3). After a failure, or for a concept with no JSON Schema, the view settles to `all` (and away from the marks sort), and the address follows (`useTableView`'s `settle`, as the Relationships table drops a type it does not hold).
- **The caption over the table.** While the marks arrive, the card's status region reads X111, `{n}` the rows on screen whose marks have not arrived. It is empty once the rows on screen have every mark. The status region stands from the first render, as now.
- **The strip.** After a failure, `FailurePanel`'s strip form stands between the filter row and the scroll box (`ExplorerTable`'s `strip`), with X36, then X37 when no mark arrived or X38 when some did, `{m}` the rows with no mark and `{n}` every row, and "Try again".

`ExplorerTable.jsx` gains five small things, each off by default, so the other tables do not change:

- a column's `label`, a node for its heading's words, beside `term`, which AN3's `{column}` keeps as plain text;
- a column's `sortWords`, `[up, down]`, in place of X78's;
- a column's `sortOff` and a choice's `off`, each with `describedBy`: `aria-disabled`, the press does nothing, and `aria-describedby` names the description;
- `choicesNote`, a node after the choice buttons;
- `holdChoice`: while true, the rows arrange with the choice `all`, the total line reads X77, and no page is written back, as for a waiting column;
- `onShown(rows)`, called with the rows on screen when they change.

### Decision 5: the page's pure rules, in `explorerConcept.js`

`src/lib/explorerConcept.js`, the concept page's own module, gains these functions, so `explorerWord.js`, which story 6 also changes, does not:

- `cellCheck(checks, conceptKey)`: the check a cell shows. Among the checks of this concept, in the answer's order: the first that fails, else the first that could not be checked, else the first that passes, else null. With one JSON Schema node it is that node's check. With two it is the first row of this concept on the word page that carries that mark, and `titleFail` puts the same first fail under the word's title (Decision 6).
- `markRank(mark)`: 0, 1, 2, or null.
- `markCounts(rows, marks)`: `{ all, passes, fails, unchecked }` over every row.
- `nextBatch(keys, shown, asked, size)`: Decision 3's next request.
- `stripLine(total, missing)`: `{ id: 'X37' }` when nothing arrived, else `{ id: 'X38', fills: { m, n } }`.

### Decision 6: a concept with two JSON Schema nodes

No concept on the owner's instance has two (Planning evidence), and BIBLE §10's rule 11 asks for one active JSON Schema a concept. The word page shows a row for each (ADR 0005 Decision 2). The table has one cell. The choices, each of which shows no false mark:

1. **The worst mark, from the first row that carries it (chosen).** Fails if either fails, else Could not be checked if either could not be checked, else Passes, with the reasons of the first row that gives that mark. It is the mark the word page puts under the title, and a row that fails never shows as passing.
2. **Both marks in the cell,** one under the other, each after its JSON Schema node's name. Nothing is folded, but the column then holds a list, and the filter and the sort need a rule for a row with two marks.
3. **"Could not be checked"** with a reason that two JSON Schemas check it. That needs a new reason, a words gap, and it hides a pass or a fail the Explorer knows.

**The owner chose the first** at this gate (2026-12-12): the worst mark, from the first row that carries it, which is `cellCheck` (Decision 5). The Tester pins it with a hand-built case of two JSON Schema nodes, one passing and one failing.

### Decision 7: the words

`src/lib/explorerWords.js` gains, verbatim and by id: CP3, X37, X38, X103 (four strings), X105, X106 (both forms), X110, X111 and X243 (both). X36, X39, X70, X102 and X104 are there already. No string is new to the words file. The accessible name of X106's button is its visible words, as `MoreList`'s button's is; the words file names none with its object (§4.8), a words gap the book's close sends back (story, PO's calls).

### Decision 8: the measure before Review

Before Review, the Implementer measures, with the owner's yes before any setup, as ADR tapestry-explorer-nodes/0001's Decision 8 did.

- **The server.** The Homebrew Neo4j 2026.01.4 of the earlier measures, with its own data folder in the worktree's `tmp/`, bolt on 127.0.0.1 only, HTTP and auth off, the setup's constraints and indexes and the tapestry-keys rule. A Tapestry LMDB of its own in the worktree's `tmp/`. Afterwards both are stopped and deleted.
- **The graph.** The owner's word concept at its size: 2,929 elements over its sets, each with a Tapestry JSON in the store and a build date. Its JSON Schema is the owner's own, the old one with 47 word types and 95 "if, then" pairs (story 5's Planning evidence), so the compile and the check cost what they cost there. Then a second concept of 20,000 elements, for the growth.
- **The runs.**
  1. `graph check-elements` for 100 keys, cold and warm.
  2. Every mark of word, on Decision 3's schedule (100 keys, three at a time), cold, from the first request to the last answer.
  3. The same for the concept of 20,000.
  4. The Elements read of word with `sets`, every page, which the rows wait on. That is story 3's read, measured here for the record.
  5. `EXPLAIN` of each statement: each must start from an index seek on `tapestryKey`, never a label scan.
- **The bound.** One request of 100 keys answers within 500 ms cold. Every mark of word at the owner's size arrives within 2 s cold, as the page schedules them. If either misses, Implementation stops and brings the figures back to the owner.
- **Staging.** The read's statements start from the keys given, so the graph's size does not reach them, and run 5's plans show it. Staging's largest concept held 507 elements on 2026-12-11. The smoke test after the merge times the marks of staging's word, signed in.

## Consequences

- A builder sees which words of a concept fail, and the first reason for each, on one page, with counts over every element. Journey 5 runs end to end, and Block 1 is complete.
- The table and the word page judge with one module, `_check.js`, and build reasons with one, `explorerWord.js`. A mark cannot read one way in the table and another on the word page, RS7's second form included.
- The catalog gains one graph read, so "At a glance" and "Graph reads" each grow by one, and `docs/STACK.md`'s built count with it. `check-node`'s answer is unchanged.
- The loops sweep calls `graph check-elements` under `_walk.js`'s entry, which `conceptsOf` belongs to. `_check.js` holds no path.
- A compiled schema stays in memory between requests, up to 32 of them. It holds no word's mark, so D57 holds.
- Queue story 12's Elements table of a set takes the same read and the same cell.
- The Elements read itself reads every element before the rows show (ADR 0003). On the owner's instance word has doubled since story 3 measured it, and run 4 records where it stands against its bound. A concept of hundreds of thousands of elements would make both reads slow. No instance has one, and a bound such as A11.14's would be a story of its own.
- Words gaps for the book's close: X106's button's accessible name, and X111 with one word: the words file gives it one form, so one waiting row reads "Checking 1 words…" (found at Test Design).
- **Firmware reinstall required?** No. No concept changes.

## Implementation notes

Server:

- `src/operations/catalog/graph/_check.js`: new. `checkOf`, `findingOf`, `builtAtOf`, `checkOrder`, `FINDING`, `CHECK`, moved from `check-node.js` unchanged, and the compile cache (Decision 1). At the merge with staging, `checkOrder` gave way to `_word.js`'s `schemaOrder`, the same order, which ADR 0006 Decision 3 moved there first (the story's Deviations).
- `src/operations/catalog/graph/check-node.js`: requires them from `_check.js`. No other change.
- `src/operations/catalog/graph/_word.js`: `schemaNodesOf(read, headerKeys)`, exported; `wordOf` uses it.
- `src/operations/catalog/graph/check-elements.js`: new, one declaration, `kind: 'read'`, `access: 'owner-and-admins'`, with `R.POV_INPUT`, `conceptNode`'s refusals and `R.UNKNOWN_POV` (Decision 2).
- `docs/GRAPH_OPERATIONS_CATALOG.md`: a row under Graph reads, and "At a glance". `docs/STACK.md`: the operations built.

Page:

- `src/lib/explorerConcept.js`: Decision 5's functions. `src/lib/explorerWords.js`: Decision 7.
- `ui/src/pages/explorer/useMarks.js`: new (Decision 3).
- `ui/src/pages/explorer/MarkCell.jsx`: new (Decision 4).
- `ui/src/pages/explorer/ElementsTable.jsx`: the caption, the column, the choices, the sort, the caption over the table, the strip, X110.
- `ui/src/pages/explorer/ExplorerTable.jsx`: Decision 4's six additions.
- `ui/src/pages/explorer/ValidationNodes.jsx`: `export` on `Reason`. No other change.
- `ui/src/pages/explorer/explorer.css`: a visually hidden class, the mark cell's layout, and a choice and a sort button that cannot be used, from the tokens already in `explorer-tokens.css`.
- No change to `WordPage.jsx`, `explorerWord.js` or `ui/vite.config.js`.

Tests, for Phase 3 (the Tester's lane):

- The loops sweep: a call for `graph check-elements` under `_walk.js`'s entry.
- The catalog's count pins, from the docs as they stand on this branch after the merge of staging.
- Story 3's Elements table suites, whose table gains a caption and a column.

## Out of scope

- Every change to the word page, and to `graph check-node`'s answer.
- Every place but the store as the source of a mark (D59). Keeping a mark (D57).
- RL2 and a control that reinstalls firmware, as story 5 left them.
- A bound on the Elements read, and server paging for it (ADR 0003's Out of scope), unless run 4 brings it back to the owner.
- Queue story 12's table of a set, queue story 25's "Preview" and list panel, and the hints (D58).

## Amendment 1 (2026-12-12, at Test Design, ratified by the owner at its gate): six statements, with the headers read once

**Why.** Decision 2 says one call sends six statements at most, but its item 6 names two reads, `headersByKey` and then `schemaNodesOf`. Built as written, a call on RS7's path sends seven. The Tester found it while pinning the bound (CE10).

**The correction.** Item 4 reads the headers of the concept and of every concept statement 2 found for the elements, in one `headersByKey`, so each concept's `key` (oKey) is known before any check runs. Item 6 is then `schemaNodesOf` alone, over each concept of an element whose key equals one of that element's `wants`. So a call sends five statements, or six on RS7's path, whatever the number of keys. Nothing else changes: the answer, the extra checks and the bound stay as Decision 2 gives them.

**Cost.** Item 4 reads more headers, at most the distinct concepts of 100 elements, each from its keyed node. On the owner's instance an element of graph belongs to three or four concepts.

## Amendment 2 (2026-12-12, at Implementation, ratified by the owner): the measure, the bound for one request, and `conceptsOf`

**Measured.** Decision 8's runs, on Homebrew Neo4j 2026.01.4 with bolt on 127.0.0.1:17687, a 2 GB heap and a 1 GB page cache, its data folder and its own Tapestry LMDB in `tmp/explorer-7/measure/`. The seed held 23,059 nodes: word with 2,929 elements and the owner's old JSON Schema (47 word types, 95 "if, then" pairs), each element also in one or two of 40 kind concepts; and a concept of 20,000 elements, a quarter of them also in a concept whose key its JSON Schema `contains`, so RS7's path ran. Each run's first call came right after a server start. The figures are with `conceptsOf` as amended below.

| Run | First call after a start | Later calls |
|---|---|---|
| 1. 100 keys of word | 870 ms (5 statements, 734 ms of them) | 49–65 ms |
| 1. 100 keys of word, new keys on each call | 915 ms | 46–64 ms |
| 1. 100 keys of the 20,000, RS7's path | 785 ms (6 statements) | 25–49 ms |
| 2. Every mark of word, 30 requests, three at a time | 1,807 ms (median request 88 ms, the slowest 986 ms) | 776–815 ms |
| 3. Every mark of the 20,000, 200 requests | 1,807 ms (median request 12 ms) | 630 ms |
| 4. The Elements read of word with `sets`, 15 pages of 200 | 1,588 ms | 293–314 ms |

Every element failed word's JSON Schema in the seed, so each check found errors and built findings. Run 5: each statement of both calls starts from `NodeUniqueIndexSeek` on `tapestryKey`. No plan holds a label scan.

**The bound for one request.** Run 1 misses Decision 8's 500 ms on the first call after Neo4j starts. That cost is Neo4j planning each statement once: statement 1, a single seek returning one row, takes 134 ms on that call and 3 ms after. Every later call answers within 65 ms, new keys included. Every mark of word arrives within its 2 s bound (1.8 s) on the first visit after a start. So the 500 ms bound holds from the second request after a server start. The first is recorded at about 0.9 s and is not bounded.

**`conceptsOf` starts from the keys.** Run 5 found statement 2, `_walk.js`'s `conceptsOf`, written as `WHERE e.tapestryKey IN $keys`, planned from a scan of every Superset: it walked every class thread down to every element before it kept the keys asked. It now opens with `UNWIND $keys AS k MATCH (e:TapestryNode {tapestryKey: k})`, so each key is an index seek and the walk goes up from it. Its rows are unchanged, and so is every operation that reads it (`describe-node`, `update-node`, `delete-node`, `remove-from-concept` and the rest; the 223 operation suites pass). Before the change, every mark of the 20,000 took 3,460 ms on the first visit and 2,204 ms after; every mark of word took 1,915 ms and 880 ms; statement 2 for 100 keys of word took 345–374 ms on the first call and 29–42 ms on later ones (now 338–343 ms and 8–18 ms). `_walk.js` joins the Implementation notes' server files.

**Staging.** The smoke test after the merge times the marks of staging's word, signed in, as Decision 8 says. It did on 2026-12-12: every mark of word's 521 elements arrived within 850 ms on the first visit after the deploy, and within 500 ms on later visits, with no request over 309 ms (the story's Evidence).

## Amendment 3 (2026-12-12, at review round 1, ratified by the owner at the round 2 gate): two corrections, and a choice whose count is 0

**`conceptsOf`'s callers.** Amendment 2 says the operations that read `conceptsOf` include `update-node`, `delete-node` and `remove-from-concept`. They don't. Its callers are `check-elements`, `describe-node`, `search`, `list-nodes` and `list-misfits` (through `_allMisfits.js`), and their suites pass with the change. `update-node`, `delete-node` and `remove-from-concept` read `_fields.js`'s `conceptsOfNodes`, which still opens with `WHERE e.tapestryKey IN $keys` before the same walk up the class thread, inside each element write. This story leaves it as it is. Ledger row `2026-12-12-concepts-of-nodes-superset-scan` records it.

**Seven statements from the owner's point of view.** Decision 2's "six statements at most" (five, or six on RS7's path, after Amendment 1) counts a call with `pov=everyone`, which is what the Explorer sends. With `pov=owner`, `resolvePov` adds its own read first, as it does for `graph check-node` and every other read that takes `pov`, so a call on RS7's path sends seven.

**A mark choice whose count is 0.** Decision 4 keeps the rules ADR 0002 set for every table, and ADR 0002 Decision 5's "a choice whose count turns out 0 opens "All"" is one of them. It holds for the three mark choices once every mark is in: a choice named by the address, or held while the marks arrived, whose count is then 0 opens "All", and the page writes the address it shows with `replace`. While the marks arrive, and after a failure, the counts are not known, so the rule waits, and Decision 4's own settling applies.

## Amendment 4 (2026-12-21, story `tapestry-explorer-validation` #2, ratified by the owner at its gate): what the compile cache is keyed by, and its limit

ADR `tapestry-explorer-validation/0001` Amendment 3, Decision 9 replaces two sentences of Decision 1's "One compile per JSON Schema":
- **`checkOf` finds a schema by its json tag's text, as the graph holds it,** and no longer by the JSON of the schema `readSchema` gives. That spares a parse and a stringify for every check. An LMDB reference is not remembered by its text. `validatorFor` keeps the old key, for the callers that hold a schema.
- **The limit is 256 schemas, not 32.** The owner's words use 67, so a check of every word compiled them again and again.

Everything else in Decision 1 stands: one compile per schema, the least recently used dropped, nothing kept about any word, and a changed schema is a new key.
