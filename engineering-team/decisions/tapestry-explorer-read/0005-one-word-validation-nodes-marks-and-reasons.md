# ADR 0005: One word: its validation nodes, their marks and their reasons

**Status:** Accepted
**Date:** 2026-12-11
**Story:** `engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md`

## Context

Story 5 gives each word a page of its own. The page answers the owner's question: which JSON Schemas is this word expected to validate against, and does it? ADRs 0001 to 0004 built the frame, the Concepts table and the concept page with six tabs. This ADR keeps every rule they set. It adds a word page, three reads and the rule that turns a check into marks and reasons.

### What the owner settled at planning (D59)

A mark judges the Tapestry JSON that the Tapestry LMDB holds under the word's tapestryKey, whole and strictly, with nothing set aside. It reads no other place. The mark follows the first rule that holds:

1. The Explorer cannot use the JSON Schema: "Could not be checked" (RS11, RL5).
2. The Tapestry LMDB holds no Tapestry JSON for the word: "Fails" (RS4 with no build date, RS5 with one; RL1).
3. The Explorer cannot read the Tapestry JSON: "Could not be checked" (RS10, RL4).
4. Otherwise "Passes" (RS1), or "Fails" with one reason for each finding (RS2, RS3, RS6, RS7, RS8; RL6).

A JSON Schema is expected to validate a word when a validation thread runs from it to the word: the edge `IS_THE_JSON_SCHEMA_FOR` from the JSON Schema node to its concept's header, then that concept's class thread down to the word (BIBLE §9 and §10; ADR `tapestry-lmdb-protocol/0002`).

### What the code holds today

- **The concepts of a node.** `_walk.js`'s `conceptsOf` walks up from a node through `HAS_ELEMENT`, `IS_A_SUPERSET_OF*0..` and `IS_THE_CONCEPT_FOR` to each header whose class thread reaches it (graph search's S2; graph describe-node reads it too). `list-elements.js`'s `setsOf` and `setsByElement` find the sets of one concept that hold an element directly, the concept's superset first, then by name.
- **"Sits under".** `_conceptParts.js`'s `placementGraph` reads every header with its supersets and every class-thread link between sets, once. Its private `parentsOf` gives the concepts a header sits under. `placementOf` builds one chain from it for the Concepts table (ADR 0002).
- **A concept's key.** `_concepts.js`'s `headersByKey` reads many headers at once, each with `oKey`: its json tag's `conceptHeader.oKeys.singular`, else its singular name made a key (`derivedOf`). That is the key a word type names, as "dog" or "conceptHeader".
- **The product's one check** is `_schemas.js` (story graph-operations-first-slice #20). `schemaOf(read, concept)` reads a concept's one JSON Schema node: its json tag, inline or an LMDB reference, its `jsonSchema` section, `$schema` dropped. Two schema nodes are a problem there (BIBLE §10, rule 11). `validatorOf(schema)` compiles once with ajv's default class, `{ allErrors: true, strict: false }`, and sets nothing aside. `judge().check` sets aside word's stale list of word types always, graphContext when writing, and the install record's sections. `tapestryJsonOf(key)` reads the tapestry-store: `{ json }`, `{ problem, missing: true }` with no entry, or `{ problem }` when the entry's data is no object.
- **The build date.** The derive step writes the Tapestry JSON's envelope with `updatedAt`, Unix seconds, and sets the node's `tapestryJsonUpdatedAt` to the same value (`src/lib/tapestry-derive.js:137`, `src/api/tapestry-key/index.js:195`). tapestry protocol carries one and the store holds no entry for it.
- **The pages.** `ConceptPage.jsx` runs one page read with four outcomes (`explorerConcept.js`'s `pageOutcome`), then renders its tabs. Names in the Elements, Core nodes and Relationships tables are plain text. `list-concept-relationships` answers each end as `{ tapestryKey, name }`, so the Relationships table cannot tell an element of the concept from another node.

### The owner's instance (the story's Planning evidence, 2026-12-11)

Rover is an element of dog alone, directly in dog's superset, and passes dog's JSON Schema. The concept header of dog is an element of concept header and of word. It passes the first and fails word's JSON Schema twice: that schema is older than firmware's, and its 47 "if, then" pairs ask a list of word types to be one value. The record "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays" has no section relationship. tapestry protocol carries a build date, and the store holds nothing for it.

### Concepts touched

The pages read `39998:<SBA>:json-schema`, `word`, `concept-header`, `superset`, `set`, `class-thread` and `relationship-type`, and write none (PRD §7.5). The code names no handle: the relationship types come from `src/lib/installedFirmware.js`'s `rel()` (`INIT`, `PROP`, `TERM`, `SCHEMA`), as every graph read takes them, and the SBA key is never written into code.

### Constraints

- The Explorer only reads (D3). Every Explorer read sends `pov=everyone` (D2, D57).
- Each part shows its designed state on its own (B34). A "Try again" repeats its own read alone.
- A read is an operation of the catalog: one declaration that `src/operations/index.js` makes into a route, an access entry for the owner and admins, a `/docs` entry, a CLI command and a line of the listing. A new operation moves `docs/GRAPH_OPERATIONS_CATALOG.md`, its count pins and `docs/STACK.md`.
- A file that walks a class thread joins the loops sweep's list (`test/operations/graph/loops-sweep.test.js`, `READERS`, ADR graph-operations-first-slice/0102 Decision 16), with a call for each operation that runs it (ADR 0004 Amendment 1).
- The pure modules stay CommonJS with no requires, behind a `@tapestry/` alias. No new lint or build tooling.
- Strings come verbatim from the words file, by id. A string it lacks is a words gap an ADR names, which the book's close sends back.

## Options considered

### Option A: three reads, one for each part, and the sentences built in a pure module

- `graph list-validation-nodes` for the page: the word, its concepts in B11's order, and the JSON Schema nodes of each.
- `graph check-node` for the marks: the store's Tapestry JSON judged against each of those JSON Schemas, strictly, answered as findings.
- `graph list-node-concepts` for the card "Which concepts it belongs to": each concept with its key and the sets that hold the word directly, and the word types its Tapestry JSON holds.
- A pure module turns a check's findings into marks, reason ids, fills and lines.
- Pros. Each part fails and tries again on its own, as the story's last criterion asks. The head and the rows show before the marks, so a slow check costs only the marks. Each read is one an agent can use apart from the Explorer: "what checks this node", "does it pass, and why not", "where does it sit". The marks reuse the product's own reading of a schema and its compile, so the Explorer and rule 4 cannot read one schema two ways. The sentences live where a node suite drives them, and queue stories 6, 9, 12 and 18 reuse them.
- Cons. Three new operations, so the catalog's counts move by three. The walk up from the word runs in each read.

### Option B: one read for the whole page

`graph describe-word` answers the word, its concepts, its sets, its word types and every mark in one answer.

- Pros. One request. One walk and one B11 order.
- Cons. One failure for the head, the marks and the card, against B34. "Try again" on the marks repeats the whole page. The head waits for every schema to compile. Queue story 6 needs marks for many words without the rest.

### Option C: build the page from today's reads

`graph describe-node` for the concepts and whether the node fits each, `GET /api/tapestry-key/{key}` for the Tapestry JSON, and ajv in the browser.

- Pros. No new operation.
- Cons. `describe-node`'s "fits" is `judge().check`, which sets aside word's list of word types, against D54 and D59. It reads the json tag and the instance's own sections, not the store. Ajv joins the UI bundle, and the browser would read a schema a third way. `describe-node` also reads tags, fields and parts the page does not show.

## Decision

We chose **Option A**. Its parts fail on their own, as the story asks. Its marks judge through the product's own schema reader and compile, with nothing set aside, as D54 and D59 ask. And it gives agents three reads they can use apart from the page.

### Decision 1: the word's concepts and their order, in a module of their own

A new module `src/operations/catalog/graph/_word.js` holds what the three reads share:

- **The walk (W1).** One statement from the node up, as `setsOf` and `conceptsOf` walk: `(e)<-[:TERM]-(s)<-[:PROP*0..]-(:Superset)<-[:INIT]-(h)`, `h` a `ConceptHeader` or `ListHeader`, `e` no `GraphChange`, `WITH DISTINCT h, s`. Each row gives a concept, a set that holds the node directly on that concept's thread, and whether that set is the concept's own superset. A concept is one the graph joins the word to exactly when W1 reaches it, so a concept always has at least one set.
- **The sets.** `list-elements.js`'s `setsByElement` moves to `_walk.js`, unchanged, and both read it from there. A concept's sets follow its order: the concept's own superset first, then by name.
- **The keys.** `_concepts.js`'s `headersByKey` gives each concept's `oKey`, the key a word type names.
- **B11's order.** A new pure function in `_conceptParts.js`, `conceptOrder(keys, graph)`, over `placementGraph`:
  - `above(c)`: every concept `c` sits under, closed over `parentsOf` with a set of the concepts seen, so a loop ends it.
  - A chain's head is a concept of the word under which no other concept of the word sits. The heads go by name (`nameOrder`).
  - Each head gives its chain: the head, then each concept of the word above it, the one with the most concepts of the word above it first, then by name. A concept already placed is not placed again.
  - A concept no chain places, as in a loop where each sits under the other, comes last, the same way.

  For Spot: irish setter, dog, animal, word. For the concept header of dog: concept header, then word.

Only the page's read orders by B11. The other two answer by name, and the page places their rows by key. That runs `placementGraph` once a page.

### Decision 2: a new read, `graph list-validation-nodes` (the page)

- **Input.** `node`, a tapestryKey, and `pov`.
- **Answer.** `{ node, pov, concepts, validationNodes }`. `node` is `R.NODE`. `concepts` lists each concept as `{ tapestryKey, name }` in B11's order. `validationNodes` lists each keyed node labelled `JSONSchema` that points to one of those headers through `SCHEMA`, as `{ tapestryKey, name, concept }`: by its concept's place in that order, then by name (`nameOrder`).
- **Every JSON Schema node is a row.** A concept with two JSON Schema nodes gives two rows, each with its own mark. The other choice, "Could not be checked" for both as rule 11 reads it, would tell the reader that each schema is unusable, which is false.
- **Refusals.** `unknown-node` (404) for a key that names no node, or a change entry, declared as `_conceptParts.js` declares it for a concept, and `R.UNKNOWN_POV`. No paging: a node reached by many concepts answers them all, as `describe-node` answers its concepts.
- **A node no concept reaches** answers `concepts: []`. The page says no more than its name (Decision 7).

### Decision 3: a new read, `graph check-node` (the marks)

- **Input.** `node` and `pov`.
- **What it reads.** W1 for the concepts, `headersByKey` for their keys, every JSON Schema node of each with its json tag, the node's `tapestryJsonUpdatedAt`, and the store through `_schemas.js`'s `tapestryJsonOf`.
- **Answer.** `{ node, pov, built, builtAt, json, checks }`.
  - `built`: whether the node carries `tapestryJsonUpdatedAt`. `builtAt`: that value as an ISO date. A number above 10^12 reads as milliseconds, any other as seconds. A value that is no positive number gives `null`.
  - `json`: `held`, `missing` (no entry, or an entry with no data) or `unreadable` (data that is no object).
  - `checks`: one for each JSON Schema node, by concept name, then schema name. Each is `{ schema: { tapestryKey, name }, concept: { tapestryKey, name, key }, outcome, cause, problem, findings }`. `outcome` is `passes`, `fails` or `unchecked`. `cause` is `schema`, `no-json` or `unreadable-json` when one of D59's first three rules decides, else null. `problem` gives `_schemas.js`'s words for an unusable schema, for an agent.
- **The four rules run in D59's order for each check.** Rule 1 comes first for each check, so a word with no Tapestry JSON still reads "Could not be checked" against a schema the Explorer cannot use.
- **The schema.** Read as the product reads it. `_schemas.js` gains `readSchema(value, label)`, the part of `schemaOf` that turns one json tag's value into `{ schema }` or `{ problem }`, and `schemaOf` calls it, so behavior does not change. A schema that does not compile is rule 1 too.
- **The check.** `validatorOf(schema, { detail: true })`. Its errors also carry ajv's `instancePath` and `params`. Without `detail` they stay `{ keyword, schemaPath }`, so graph enumerate reads them as before. Nothing is set aside: not word's list of word types, not graphContext, not `cameFrom` or `installed` (D54, D59).
- **A finding** is `{ keyword, path, schemaPath, params, words, holds, wants }`. `path` is the instance path as dots, '' at the top. `words` is `_schemas.js`'s own sentence for it (`problemOf`), which "Show details" shows. `holds` is the value at the instance path, for `const`, `enum` and `contains` only. `wants` is the `const` of a `contains` finding's subschema, found by its schema path, or null.
- **Why the schema comes from its json tag.** The owner's words make the store the home of the word's JSON, the document a mark judges. The JSON Schema is read as rule 4 and the derive step read it. The other choice, the JSON Schema node's own Tapestry JSON, would leave every word "Could not be checked" against the concept **word** on the owner's instance, whose JSON Schema node has none.
- **Refusals.** As Decision 2. A store that cannot open fails the read, and the card shows X36.

### Decision 4: a new read, `graph list-node-concepts` (the card)

- **Input.** `node` and `pov`.
- **Answer.** `{ node, pov, concepts, wordTypes }`. `concepts` lists each as `{ tapestryKey, name, key, sets }` by name, `sets` as `{ tapestryKey, name }` in Decision 1's order. `wordTypes` is the stored `word.wordTypes` of the Tapestry JSON: a list as stored, a single string as a list of one, else null. Null covers a node with no Tapestry JSON, one the Explorer cannot read, and one with no word types.
- **Refusals.** As Decision 2.

### Decision 5: the marks and the reasons, in a pure module

`src/lib/explorerWord.js`, CommonJS with no requires, behind `@tapestry/explorerWord`. It returns ids and fills, never markup, and the page renders them with `WORDS` and `parts`.

- **`markOf(check)`**: `passes`, `fails` or `unchecked`, from `outcome`.
- **`reasonsOf(check, answer)`**: a list of `{ id, form, fills, details }`:
  - `cause` `schema`: RS11. `unreadable-json`: RS10. `no-json`: RS5 with `{date}` when `answer.builtAt` holds one, else RS4.
  - `passes`: RS1.
  - `fails` with findings, one sentence each, in the check's order:
    - `if`: dropped. It says only that the JSON must match a "then" branch, and its branch's own findings follow it.
    - A finding whose schema path starts with a `contains` finding's schema path and a slash folds into that finding.
    - `required` at the top: RS3, `{name}` the missing name. `required` inside a section: RS2, `{path}` the section's path, a dot and the missing name. graphContext is now one more section: "The section graphContext is missing." (D59 drops the words file's graphContext row.)
    - `const` and `enum`: RS6. The second form serves a `const` whose `holds` is a list with items: "{path} must be the one value {value}. It holds a list: {items}."
    - `contains` at `word.wordTypes` with a `wants`: RS7. The second form serves when the concept whose key equals `wants` is a concept of this word and every row of it reads Passes. Then `{concept}` is this row's concept, `{constant}` is `wants`, and `{what they hold}` is the list held.
    - Anything else, and a `contains` that RS7 cannot fill: RS8, with `details` the finding's `words`.
  - A fails with no sentence left after these steps gives RS8, so a Fails never stands alone.
- **`linesOf(reasons)`**: each reason's line, RS4 and RS5 RL1, RS10 RL4, RS11 RL5, every other fail RL6. A line that serves several reasons of one row shows once, under the last of them. RS1 has none. RL2 does not serve in this story, and RS6 on the word types takes RL6.
- **The fills.**
  - A path is shown in mono, as dots.
  - A value: a string in curly quotes, “word”; a number, true, false or null as JSON; a list or an object as JSON in mono.
  - A list of values: commas, with "and" before the last, as X137's sample and RS6's real sentences read.
  - `{value}` for an `enum`: "one of", then its values, with "or" before the last. Past five values: the first five, then X82, as "one of “word”, “conceptHeader”, “superset”, “set”, “property” and 42 more". **A words gap:** the words file gives RS6's `{value}` for one constant only. The book's close sends "one of" and "or" back to the product team, as ADR 0004 sent X119one.
  - `{kind}` in RS7: the constant in plain lower-case words, a capital starting a new word, as "validationTool" to "validation tool".
  - `{date}` in RS5: day, short month, year, in UTC, as "16 Nov 2026".
- **The head and the card.**
  - `kindLine(concepts)`: K5 with the one concept's name, K6 with the count.
  - `seenFrom(concepts, from)`: `from` when it is one of the concepts, else the first.
  - `titleFail(rows, seenFrom)`: the first row of that concept that reads Fails, with its first reason and that reason's line, or null.
  - `typesNote(wordTypes, keys)`: the word types that equal no concept's key, in stored order, each once. X137's one-name form for one, the other for several, none for none.
  - `wordOutcome(status, body)`: the page read's outcomes, as `pageOutcome` gives the concept page's.

### Decision 6: the address and the links

- **The word's address.** `explorerAddress.js` gains `NODE_PATH` (`/explorer/node`) and `nodePath(key, from)`: `/explorer/node/{key}`, then `?from={conceptKey}` when a concept is named. That is B24's proposed spelling of the short form and of a word seen from a concept, with no route. Queue story 7 adds the route and the trail, and queue story 9 the switch, here.
- **The route.** `explorerRoutes.jsx` adds `node/:key` with `WordPage`, inside `/explorer`, under `ExplorerPage`'s gate.
- **`from` that names no concept of the word.** The page shows the word seen from the first concept of B11's order and rewrites the address with `replace`, as B24 asks. With no `from`, it shows the same and leaves the address alone, as the short form does.
- **The links in.**
  - Elements table: each element's name links to `nodePath(key, concept)`.
  - Core nodes table: the concept header's row links its name to `nodePath(header)`.
  - Overview: X99 stands last, as a quiet link to `nodePath(header)`.
  - Relationships table: an end links to `nodePath(key, concept)` when it is an element of this concept, and to `nodePath(header)` when it is the concept header. Any other end stays plain text.
  - So that the Relationships table can tell, `list-concept-relationships` gives each end `element`: whether the class thread's rows reach it as an element the point of view keeps. The read already builds every row before it pages, so this adds no statement, and the field only adds to the answer.

### Decision 7: the word's page and its states

| Part | Read | While it reads | When it fails | With nothing to show |
|---|---|---|---|---|
| The page | `list-validation-nodes?node={key}` | X85 "Reading this word…" in the status region, a bar for the title and a mounted card of bars, as the concept page | X43 "The Explorer could not read this word." with "Try again" | a key that names no node: X49 and X50 with "Go to Concepts" |
| "Validation nodes" | the rows from the page read, the marks from `check-node?node={key}` | the rows stand. "Checking…" (X104) stands in each pill's place | X36 in a failure panel in the list's place, with "Try again", which repeats `check-node` alone | X133 "Nothing checks this word.", and `check-node` is not called |
| "Which concepts it belongs to" | `list-node-concepts?node={key}` | the title, then bars | X43 "The Explorer could not read the concepts this word belongs to." with "Try again" | L19 for a concept the read gives no sets. W1 gives each concept at least one, so none shows today |

- **The head.** KindLine K5 or K6, the name (X84 with none) as `h1`, T2 in `explorer-sentence`. Under it, `titleFail`: the Fails mark, its first reason and that reason's line (B10). Nothing stands there while the marks read, when they fail, or when the seen-from concept passes or could not be checked.
- **A node no concept reaches** (a tag node, a header with no superset, a set) shows its name as the title, nothing else, and "Go to Concepts", as the concept page shows a node of another kind. That states nothing false until queue stories 15 and 16 build those pages.
- **A row.** The JSON Schema node's name as a link 44 px high to its page (`nodePath(key)`), the concept's name as semibold plain text, the mark, X131 on the seen-from concept's row, then each reason in `body-small` with its line. RS8 carries "Show details" (X33's second string), a quiet button that shows `details` in mono under it. A row whose check the marks read does not hold, because the graph changed between the two reads, reads "No mark" (X39).
- **The marks** are hand-built, as the design guide draws them. Each is a 24 px pill, `--radius-full`, `caption` at semibold, with a 10 px shape before the word. Passes: the emerald tint pill with a filled circle. Fails: a solid pill on `--tone-red-text`, text in `--surface-card`, with a filled diamond. Could not be checked: a hollow pill, a 1 px `--text-muted` edge, with a ring. Each shape is an inline SVG `aria-hidden`, so the word alone names the mark. The three differ without color (§5.21), in Light and Dark from the existing tokens.
- **The card "Which concepts it belongs to".** A row for each concept in B11's order: X135 with `{concept}` in bold and its sets as plain text, or L19. Then X136 with each word type as a square tag in mono, or "Not set" (X83). Then X137 when `typesNote` gives one.

### Decision 8: the words

- **WORDS gains**, each by its id and verbatim: K5, K6, T2, X36, X39, X83, X99, X104 (both strings), X130 (both), X131, X133, X134, X135, X136, X137 (both forms), L19, RS1 to RS8, RS10, RS11 (RS6 and RS7 with both forms), RL1, RL4, RL5 and RL6. RS9, RL2 and RL3 do not serve this page under D59 and stay out.
- **FILLS gains** `thisWord` ("this word"), for X85's fourth form and X43, and `wordConcepts` ("the concepts this word belongs to"), for X43.
- **The words file changes first.** D59 changes RS4 and RS5 to the words the story gives, and drops §4.2's graphContext row. Before Test Design a `prd:` commit on this branch puts D59 into the PRD (§5.11's rules, §6's Validation result, Appendix A) and the words file (§4.2: RS4, RS5, the graphContext row, a note that RS9 and RL3 serve no word page), and points the queue's stories 4, 6 and 18 at D59. The owner accepted this at the story's gate. The Tester then reads every expected string from the words file as it stands, as stories 1 to 4 did.

### Decision 9: cases the owner's instance does not show

1. **A concept with two JSON Schema nodes.** Two rows, each judged against its own schema (Decision 2).
2. **A long fixed list in RS6.** The first five values, then X82 (Decision 5). The old JSON Schema of the concept **word** lists 47.
3. **The install record's sections.** The check judges them like any other field (D54). A JSON Schema that refuses a field it does not name gives an `additionalProperties` finding, RS8, and "Show details" reads the product's words, as "`cameFrom` isn't a field the schema takes". Firmware's JSON Schemas name no such limit at the top today.
4. **A key on the address for a node no concept reaches, a tag node or a change entry.** A change entry, or a key that names no node, shows X49 and X50. Any other node shows its name alone (Decision 7).
5. **RS7's second form** reads another row's mark. The pure module reads every check of the answer, so it never waits on another read.
6. **A build date the Explorer cannot read.** Only a hand edit makes one, since the derive step writes a number. It reads as no build date, RS4. The other choice is RS5 with no date, which the words do not hold.
7. **A word type that is no text,** such as a number. It shows as stored, its JSON in the square tag, and never matches a concept's key.

## Consequences

- The owner's question has a page: every JSON Schema with a validation thread to the word, whether the Tapestry JSON exists, and whether it passes, with every reason in plain words.
- The Explorer judges a word as rule 4 reads a node as it stands: the same schema reader, the same compile, the store's Tapestry JSON. Unlike rule 4, it sets nothing aside, so a word can pass graph list-misfits and fail here. That difference is D54's.
- The catalog gains three graph reads, so "At a glance" and "Graph reads" each grow by three, and `docs/STACK.md`'s built count with them. `list-concept-relationships` answers `element` on each end.
- The loops sweep lists `_word.js`, with its one variable-length path, and calls each of the three reads over the loops. `_conceptParts.js`'s entry adds `graph list-validation-nodes`. `list-elements.js` and `_walk.js` keep their counts, since `setsByElement` holds no path.
- Queue story 6 (marks in the Elements table) can call `check-node` for each word of a page and reuse `explorerWord.js`. Queue story 18 (Advanced) reuses the same module for each place.
- A words gap: RS6's `{value}` for a fixed list, "one of … or …", goes back to the product team at the book's close.
- A follow-up on Loom adds an owner-only control that reinstalls firmware, and then RL2 (story, Out of scope).
- **Firmware reinstall required?** No. No concept changes.

## Implementation notes

Before Test Design:

- A `prd:` commit (Decision 8): `product-team/prd/tapestry-explorer.md`, `product-team/guides/tapestry-explorer-design-words.md` and `product-team/stories-queue.md`, the changes the story's PO calls list.

Server:

- `src/operations/catalog/graph/_word.js`: new. W1, the concepts with their sets and keys, and the JSON Schema nodes of each, read once for a node, for the three reads.
- `src/operations/catalog/graph/list-validation-nodes.js`, `check-node.js` and `list-node-concepts.js`: new, each one declaration, `kind: 'read'`, `access: 'owner-and-admins'`, with `R.POV_INPUT` and `UNKNOWN_NODE`.
- `src/operations/catalog/graph/_conceptParts.js`: `conceptOrder(keys, graph)`, pure, over `indexesOf`'s `parentsOf` (Decision 1). Exported beside `placementOf`.
- `src/operations/catalog/graph/_walk.js`: `setsByElement`, moved from `list-elements.js` unchanged and exported. `list-elements.js` requires it.
- `src/operations/catalog/graph/_schemas.js`: `readSchema(value, label)`, the part of `schemaOf` that reads one json tag's value, which `schemaOf` now calls; `validatorOf(schema, { detail })` (Decision 3). Both exported.
- `src/operations/catalog/graph/list-concept-relationships.js`: `element` on each end (Decision 6), in its END schema and its description.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: a row for each new read under Graph reads, "At a glance", and the new field. `docs/STACK.md`: the operations built.

Page:

- `src/lib/explorerAddress.js`: `NODE_PATH`, `nodePath` (Decision 6). `src/lib/explorerWord.js`: new (Decision 5). `src/lib/explorerWords.js`: Decision 8.
- `ui/vite.config.js`: the alias `@tapestry/explorerWord` and its entry in `optimizeDeps.include`.
- `ui/src/pages/explorer/`:
  - `WordPage.jsx`, `ValidationNodes.jsx`, `WordConcepts.jsx`, `Mark.jsx` and `SquareTag.jsx`: new.
  - `explorerRoutes.jsx`: the route `node/:key`.
  - `ElementsTable.jsx`, `CoreNodesTable.jsx`, `RelationshipsTable.jsx` and `ConceptOverview.jsx`: the links of Decision 6.
  - `explorer.css`: the marks, the mark row, the square tag and the fail under the title, from the tokens already in `explorer-tokens.css`.

Tests, for Phase 3 (the Tester's lane):

- The loops sweep: `_word.js` joins `READERS` with its count of paths, the three reads get their calls, `_conceptParts.js`'s ops gain `graph list-validation-nodes`, and `list-elements.js` and `_walk.js` keep their counts, since `setsByElement` holds no path (the Tester confirms the counts from the text).
- The catalog's count pins, from the docs as they stand on this branch after the merge of staging.

## Out of scope

- Every place but the store as the source of a mark: the json tag node, tapestryValue and the instance's own sections over another author's word (D59). Advanced, with its places: queue stories 17 and 18.
- RL2, and the control that reinstalls installed firmware: a Loom follow-up.
- The tier line and the fields card (queue story 5), the switch "Seen from" and X125 (queue story 9), the tabs (queue story 11), the trail and "Copy link" (queue story 7), the kind lines K8 to K18 and each set's name as a link (queue story 12), the marks in the Elements table (queue story 6), the pages of nodes that are not words (queue stories 15 and 16), and the hints (D58).
- Whether the store is the home of a word's JSON for the whole product, beyond the Explorer's marks: Loom A10.54.
- Caching a mark. The Explorer works each mark out when the page opens (D57).

## Amendment 1 (2026-12-11, review round 1)

Review round 1 (`engineering-team/reviews/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md`) found gaps that this ADR left open or stated loosely. The owner asked for every finding to be fixed before the pull request. This amendment records each decision, and the owner ratifies it at the next gate.

- **What the point of view decides (Decisions 2 to 4).** Nothing, in these three reads. The node is the read's own, and `src/operations/reads.js` C6 says such a node "is never left out, since the caller named it". Concepts, sets and JSON Schema nodes are structure. Each read takes `pov` and answers it, as every graph read does. The point of view does decide `element` on each end of the Relationships read (Decision 6).
- **A value in mono (Decision 5).** The line "a list or an object as JSON in mono" stands. A reason marks as `mono` each value slot whose value is a list or an object, as well as the path and the name. A string, a number, true, false or null reads in body text.
- **B34 for "Which concepts it belongs to" (Decision 7).** While its read runs, the card holds a status region under its title, mounted in every state, as Overview's cards do. Its caption reads "Reading the concepts this word belongs to…" (X85's fourth form with `FILLS.wordConcepts`), and it is empty once the read lands or fails. `FILLS.wordConcepts` (Decision 8) so serves X85 as well as X43.
- **Not found (Decision 7).** `wordOutcome` reads not found as story 3's `pageOutcome` does: a 404 with the code `unknown-node`, or a 400 `invalid-input` that names `node`. Any other failure is a failed read, with X43 and "Try again".
- **A row's check (Decision 5).** `orderChecks` pairs a row with the check whose JSON Schema node and concept both match it. One JSON Schema node that points to two headers gives two rows (Decision 2), each with its own check.
- **An entry that can't be decoded (Decision 3, D59's third rule).** A store entry that the store can't decode reads `json: 'unreadable'`, so each check of a usable JSON Schema gives "Could not be checked" with RS10. In `list-node-concepts` it gives `wordTypes: null`. A store that can't open still fails the read, and so does a fault of the store once it has opened (review round 2): when the entry's read throws, its raw bytes are read again with lmdb's `getBinary`, and only bytes that read but won't decode count as unreadable. Both reads take the store through `_word.js`'s `storedJsonOf` in place of Decision 3's `_schemas.js` `tapestryJsonOf`, so that function's other callers, rule 4 and the property reports, are unchanged.
- **A square tag that wraps (Decision 7; design guide, Square tag).** The guide's box is 20 px high. A word type too long for one line wraps, and its box grows to hold it (`min-height`), so no text spills past it. One-line tags keep the 20 px box. The guide doesn't name this case; it goes to the product team at the book's close.
- **The build note (Implementation notes).** `@tapestry/explorerWord` goes into `build.commonjsOptions.include` in `ui/vite.config.js`, as every other `@tapestry` lib does. That config has no `optimizeDeps` block.

*Note, 2026-12-11, at the gate after review round 2 and the check of its asked changes:* the owner ratified Amendment 1, and the story merged into staging.
