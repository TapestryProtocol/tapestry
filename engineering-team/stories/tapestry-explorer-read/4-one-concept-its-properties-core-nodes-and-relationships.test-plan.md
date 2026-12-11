# Test Plan: Story 4 of tapestry-explorer-read: One concept: its Properties, Core nodes and Relationships

**Story:** `engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md`
**Date:** 2026-12-11

Every suite here is stack-free, as story 3's are. The operations run through `test/helpers/operationsHarness.js` over a hand-built graph. The pure modules run under node. The page renders through `test/helpers/jsxRender.js` with story 3's stand-in router, and a fake answers every request. No test reads a live graph, sends a request off the machine, or writes into the repository.

## Names this plan fixes

The ADR names the modules and sketches their functions. A test needs exact names and shapes, so this plan fixes the ones below. The Implementer builds to them.

**Every new read.** Each takes `concept` (required), `cursor`, `limit` and `pov`, with `list-sets`' schemas. `/docs` lists those four parameters. The refusals are `list-sets`': `missing-input` (400) naming `concept`, `unknown-node` (404, a change entry's key included), `not-a-concept` (409), `unknown-pov`, `invalid-cursor`, `unknown-input`, `invalid-input` (400), and 401 and 403 from the route. Each refusal names its input as `list-sets`' does. A cursor belongs to its concept and its point of view. The command is `tapestry graph <name>` with `--concept`, `--pov`, `--limit` and `--cursor`. Each read sends only read statements and signs nothing. Its file holds no 64-character hex.

**`graph list-properties`** (Decision 1).

- The answer is `{ concept, pov, total, properties, schemaFields, cursor }`, with `concept` the key asked.
- A row is `R.NODE` (`address`, `author`, `name`, `own`, `tapestryKey`) with `primary`, `parents`, `type`, `required`, `description` and `valuesFrom`, in that key set and no other.
- `primary` is a boolean. `type` is a string or null. `required` is true, false or null. `description` is a string or null.
- `parents` is a list of `{ tapestryKey, name }`. A parent keyed `{}` or with no key reads a null `tapestryKey`, as `list-sets`' `inside` reads one.
- `valuesFrom` is a list of `{ start: { tapestryKey, name }, concept }`, `concept` a `{ tapestryKey, name }` or null. The order is the concept's name from A to Z without case, a start with no concept last, then the start's tapestryKey.
- `schemaFields` is `{ read, withNoNode }` on every page, the same on each.
- `total` equals `graph list-concepts`' `counts.properties` for the same concept, from everyone and from the owner.
- `list-properties.js` takes `propertiesWalk` and `conceptNode` from `./_conceptParts`.

**`graph list-core-nodes`** (Decision 2).

- The answer is `{ concept, pov, total, missing, coreNodes, cursor }`.
- A row is `{ role, ...R.NODE, labels }`, in that key set and no other.
- `role` is one of `_concepts.js`' `ROLES`: `conceptHeader`, `superset`, `jsonSchema`, `primaryProperty`, `properties`, `propertyTreeGraph`, `conceptGraph`, `coreNodesGraph`.
- `missing` lists roles in that order. `labels` sort from A to Z without case, then as written.

**`graph list-concept-relationships`** (Decision 3).

- The answer is `{ concept, pov, total, leftOut, relationships, cursor }`.
- A row is `{ type, from, to, listedBy, classThread }`, in that key set and no other. `from` and `to` are `{ tapestryKey, name }`.
- `listedBy` is a list of `{ role, tapestryKey, name }`. `role` is `conceptGraph`, `coreNodesGraph`, `propertyTreeGraph`, or null for a further graph.
- `classThread` is a boolean.
- Rows sort by type, then the from key, then the to key, each by code point.
- The fake runs Decision 3's one statement that checks the listed entries in this shape: `UNWIND $<list> AS <e> MATCH (<a>…)-[<r>]->(<b>…)`, with `<r>` of no named type, then `type(<r>) = <e>.<field>` in what follows, and no relationship after the MATCH (`graphFake.js`'s `LISTED_ENTRIES`). Neo4j takes no relationship type from a parameter in a pattern, so the type test stands in the WHERE. A probe over the seed kept dog's held IS_THE_CONCEPT_FOR and dropped an entry of the wrong type and one in the wrong direction.

**Three choices the ADR leaves open, fixed here:**

1. A relationship row needs both ends keyed, with a key other than `{}`. The class thread's walk still passes through a set keyed `{}`, so the rows below it stand.
2. Under the owner's point of view, `leftOut` counts the HAS_ELEMENT rows of elements the point of view leaves out. From everyone, `leftOut` is 0 in the seed.
3. A graph whose JSON does not parse lists no row and fails nothing.

**The catalog.** Each read's row in §1 names its inputs and its answer's keys, cites `tapestry-explorer-read/0004`, and says `Built: \`GET /api/tapestry/graph/<name>\``. `OC.countedProblems` finds no fault in "At a glance" with the three among the graph reads.

**`src/lib/explorerAddress.js`.** `TABS` is `['overview', 'elements', 'sets', 'properties', 'core', 'relationships']`. `conceptPath(key, 'properties')`, `'core'` and `'relationships'` add `/properties`, `/core` and `/relationships`. `tabOf` reads each back. `'Properties'` and `'pictures'` read null.

**`src/lib/explorerWords.js`.**

- New ids, each verbatim from the words file: `CP5`, `CP6`, `CP7`, `X112` to `X120`, `X122` and `X123`. A row with several strings is a list.
- `WORDS.L20` holds the words file's eight forms. `WORDS.X81` holds X81.
- `WORDS.X119one` holds the singular form of Decision 10, case 5: "The JSON Schema of the concept **{concept}** also names 1 field that has no property node: {names}."
- `FILLS` gains `propertiesOf`, `coreNodesOf` and `relationshipsOf`, each "the properties (core nodes, relationships) of the concept **{concept}**". It also gains the nouns `propertyThing` ("property"), `propertyThings` ("properties"), `relationshipThing` ("relationship") and `relationshipThings` ("relationships"). Earlier stories' FILLS keep their values.

**`src/lib/explorerConcept.js`** gains these. Each that shows words takes `WORDS` as its last argument.

- `typeCell(type, WORDS)` gives `{ text, plain, stored }`. For one of X117's seven stored words: `text` is X117's string, `plain` its words before " (", and `stored` the word. For another word: `text` and `stored` are the word, and `plain` is null. For null: `text` is `''`, and `plain` and `stored` are null.
- `requiredWords(required, WORDS)` gives "Yes" or "No" from X118, or `''` for null.
- `valuesFromParts(valuesFrom, WORDS)` gives `{ text, parts }`. Each entry gives one part in the answer's order: `{ text: concept name, key: concept tapestryKey }`, or `{ text: start name, key: null }` with no concept. A null name reads X84. With no entry, the one part is `{ text: 'No concept', key: null }` from X118. `text` joins the parts' words with ", ".
- `listedByWords(listedBy, WORDS)` gives the cell's words. Each entry reads X113's words by its role (`conceptGraph` X113[0], `coreNodesGraph` X113[1], `propertyTreeGraph` X113[2]), or a further graph's own name (X84 without one). The entries join with ", ". With none, the cell reads X113[3], "the class thread".
- `ROLE_WORDS` maps each role to B31's words: "concept header", "superset", "JSON Schema", "primary property", "set of properties", "property tree graph", "concept graph", "core nodes graph".
- `coreRows(coreNodes, missing)` gives one `{ role, words, node }` for each node, in `ROLES` order then by tapestryKey. A role in `missing` gives one `{ role, words, node: null }` in its place. `words` is `ROLE_WORDS[role]`.
- `NOT_SET` is X123's half after " · ", "Not set".
- `propertyNotes(rows, schemaFields, concept, WORDS)` gives a list of notes. Each note is a list of parts `{ text, bold }`. X120 comes first, when `rows` holds one row and it is primary. X119 comes next, when `schemaFields.withNoNode` holds a field: its `{n}` the count and its `{names}` the fields joined by ", ". For one field the note takes `X119one`.
- `openingTypes(rows)` gives every `row.type` the rows hold except HAS_ELEMENT, once each, A to Z.

**`src/lib/explorerTable.js`** gains these. A spec with no `typeOf` reads and writes its view as before, with five keys.

- **`readView` with `spec.typeOf`.** The view gains `types`. With no `type` parameter, `types` is null. One empty `type` parameter gives `[]`. Otherwise `types` holds the nonempty values, once each, sorted by code point.
- **`viewParams` and `withView`.** They write `types` as repeated `type` parameters in that order, or one empty `type` for `[]`. Nothing is written for null. The order of parameters is filter, choice, type, sort, dir, page. `withView` drops every `type` it finds before writing.
- **`arrange` with `spec.typeOf`.** The chosen set is `view.types`, or `spec.opening(rows)` when that is null. `arrange` keeps the rows of the chosen types before the filter. `total` counts those rows. The result gains `whole`, the number of rows given, only when the spec has `typeOf`.
- **`arrange` with `spec.matches(row, text)`.** The filter keeps a row when `matches` gives true, with `text` the filter lowercased. A spec without `matches` keeps the name test.
- **`typeCounts(rows, typeOf)`** gives `[{ type, count }]`, one for each type the rows hold, A to Z without case, then as written. It counts the whole table.
- **`toggleType(view, type, rows, spec)`** gives a new view. It has the type turned on or off in the chosen set, sorted, with `page: 1`. A set equal to `spec.opening(rows)` is null.
- **`settleTypes(view, rows, spec)`** drops each chosen type the rows do not hold, and gives null for a set equal to the opening set. It gives the same view object when nothing changes.

**The page.**

- `explorerRoutes.jsx` adds `properties`, `core` and `relationships` under `concept/:key`. The tab row reads X177's first six.
- Each table sends `list-properties`, `list-core-nodes` or `list-concept-relationships` with `concept`, `pov=everyone` and `limit=200` by GET. It follows the cursor to the end.
- The sort keys in the address are `name`, `type`, `required`, `parent` and `values` for Properties, opening on `name`. They are `from`, `type`, `to` and `listed` for Relationships, opening on `from`.
- A type button's words read its type, a space and its count, as "HAS_ELEMENT 1", with a comma for thousands ("HAS_ELEMENT 1,744"), as B4 writes numbers. It carries `aria-pressed`, true or false.
- X114 stands in the same part as the buttons. The type buttons stand above the table's headings.
- In the Core nodes table, a role in `missing` reads its role words in the "Role" cell and "Not set" in the "Name" cell, with an empty "Labels" cell.
- Labels stand in a `code` element, or an element with the class `explorer-mono`. So does the stored word of a type.
- A row's description shows by story 2's triangle, as in the Concepts table.

## The seed

**`test/helpers/conceptPartsGraph.js`** (new). `seedParts({ owner, ta })` builds the graph the three operation suites read, by hand, with ASCII names. It returns `{ state, keys, addresses, expected, file(dir) }`, as `conceptPageGraph.js` does. Every node carries TapestryNode and a tapestryKey unless the header says otherwise. A property node carries `Property`, a JSON Schema node `JSONSchema`, and a superset `Superset`. Each JSON stands in the node's `json` tag. Its header lists every case:

- **dog**, as the owner's instance holds it.
  - One node in each of the eight roles, named as there, with the labels firmware gives.
  - A JSON Schema with a `word` section and a `dog` section. The header's oKey is `dog`. dog's section names slug, breed and name, and no property node stands for them.
  - The primary property reads type object, and its JSON Schema requires `dog`.
  - The core nodes graph lists its 7 relationships by slug. The concept graph lists IS_THE_CONCEPT_FOR, which the core nodes graph also lists. The property tree graph lists IS_A_PROPERTY_OF.
  - The superset holds Rover. An ENUMERATES runs from the superset of dog breeds into dog's JSON Schema node.
- **custom nip.** The new shape, in `schema` pieces. Its primary property, then name and slug (string, required by the primary property's piece), description (string, with a description), and kinds (array). Its section names those four.
- **legacy thing.** The old shape:
  - code, required by its parent's JSON `property.required` list;
  - note, `property.required: true` on itself;
  - size, a `type` tag alone;
  - blank, with no type;
  - either, a piece of type `['null', 'number']`;
  - a property described by a `description` tag alone.
- **place.** Depth and the note's order:
  - its primary property holds name, address (object, holding street and city) and tags (array);
  - its section in stored order: name, phone {ext}, address {street, zip, city}, contact {email}, ghost {echo}, tags {items {label}};
  - so `withNoNode` reads `['phone', 'address.zip', 'contact', 'contact.email', 'ghost']`;
  - a node under the primary property that is no `Property` is no row: phone;
  - a property ext sits under phone, so ext is a row whose parent is phone, and ext stands for `phone.ext` (review round 1);
  - a property by the low peer counts;
  - a property with no key is no row: ghost. echo, keyed, sits under it and stands for `ghost.echo`, so ghost stands for no field (review round 2).
- **deep.** A chain of 40 property nodes under the primary property: 41 rows, past `treeOf`'s 33 levels.
- **tangle.** One property under two parents. One parent requires it and the other does not.
- **sources.**
  - breed takes its values from the superset of the concept dog breed;
  - color takes them from a set "colors" that no header points to;
  - mixed takes them from the supersets of zebra and of ant, and from the set "colors".
- **no pp.** A header with a superset and a schema naming x and y, and no primary property.
- **two pp.** Two primary properties.
- **broken schema.** A JSON Schema whose json tag is no JSON.
- **no schema.** A concept with no JSON Schema node.
- **Core node cases.**
  - doubled: two concept graphs;
  - bare: a header alone;
  - a node that the header points to through IS_THE_CONCEPT_FOR with no `Superset` label;
  - a role node keyed `{}`.
- **graphs.** Odd lists, with all eight roles:
  - an entry whose ends hold `uuid`;
  - an entry typed CLASS_THREAD_INITIATION over an IS_THE_CONCEPT_FOR edge;
  - an entry typed ZZ_CUSTOM over a ZZ_CUSTOM edge;
  - an entry the graph does not hold;
  - an entry naming a slug missing from `graph.nodes`;
  - an entry whose end is a tag node, and one whose end has no key;
  - one relationship listed by the concept graph and the property tree graph;
  - two edges of one type between the same two nodes;
  - two further graphs, named "beta graph" and "alpha graph". One is named by the core nodes graph's `graph.nodes` and one by its `graph.imports`. Both list one shared relationship. "beta graph" imports a third graph, which the read never follows;
  - a node named in `graph.nodes` whose JSON holds no `graph`;
  - a property tree graph whose JSON does not parse.
- **thread.** The class thread:
  - superset, then set A, then set B, then set C, so three levels;
  - set A also sits directly under the superset;
  - a set keyed `{}` holding set D;
  - elements in each;
  - an element by the low peer, and an element with no key.
- **listed thread** (review round 1). A superset and a concept graph:
  - its superset holds thread's set C;
  - its concept graph lists set C's HAS_ELEMENT to the low peer's element;
  - thread's walk never reaches this superset, so thread's figures stay.
- **two roles** (review round 1). A header and one node in two roles:
  - the node points to the header through IS_THE_CONCEPT_GRAPH_FOR and IS_THE_CORE_GRAPH_FOR;
  - its JSON names delta graph in `graph.nodes` and in `graph.imports`;
  - delta graph lists AUTHORS from graph node one to graph node two.

`seed.expected` holds the hand answers, by the seed's ids. The three suites compare with them. Review round 1 moved one figure: place gains the row ext, so its rows, its total and its `counts.properties` each grow by one. Its `withNoNode` stays as it was. Review round 2 moved one more: place's section gains ghost {echo}, so its `withNoNode` ends with `ghost`. No row, total or count moves.

## The earlier stories' suites

Story 4 changes what the earlier suites expect in these places only:

- `test/tapestry-explorer-lib.test.js` (story 1): W2 holds every string of WORDS to its id's row in the words file. It gains one named exception, `X119one`, the words gap of ADR Decision 10, case 5. W2 checks that it equals X119 with "{n} fields that have" changed to "1 field that has". It passes now and after.
- `test/tapestry-explorer-table-lib.test.js` (story 2): TW1 checks only L20's first two forms, since story 4 gives L20 eight. It passes now and after.
- `test/tapestry-explorer-concept-lib.test.js`: CA1 expects the six tabs and their addresses.
- `test/tapestry-explorer-concept.test.js`:
  - CG1 and CG2 expect X177's first six tabs;
  - CG7 asks that "{n} properties" link to the Properties tab;
  - CG11 adds the three reads' queries;
  - CG15 adds the three table files.
  - The fake gains the kinds `properties`, `core` and `relationships`. Its graph gains each concept's property rows, core nodes and relationships.
- `test/tapestry-explorer-wiring.test.js`: S4's addresses add `list-properties`, `list-core-nodes` and `list-concept-relationships`.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| Six tabs: X177's first six; each new tab's address opens it again; "{n} properties" links to Properties; its count equals the table's total | CA1; CG1, CG2, CG7; PR2 | concept-lib; concept; `list-properties.test.js` | unit; page; operation |
| Properties: CP5, X116; every property node to any depth, each once, whoever wrote it; the cells' words (X117, X118); the parent; "Takes its values from" as links or "No concept"; plain names; story 2's rules; X79; the total; the check figures | PR2 to PR8; CC8 to CC10; CG17, CG18 | `list-properties.test.js`; concept-lib; concept | operation; unit; page |
| The notes: X119 in stored order, counted apart; X120; dog's figures | PR9, PR10, PR17; CC13; CG18 | as named | operation; unit; page |
| Core nodes: CP6, X122; eight rows in order; labels A to Z in mono; plain names; no sort, filter or pager; "8 nodes"; X123 | CN2 to CN6, CN13; CC12, CC15; CG19 | `list-core-nodes.test.js`; concept-lib; concept | operation; unit; page |
| Relationships: CP7, X112; every listed row and every class thread row, any depth, once; Listed by (X113); plain names; story 2's rules; X79 matching either end; the total over the chosen types; dog's figures | RL2 to RL12; CC11; TY2, TY3; CG20 | `list-concept-relationships.test.js`; concept-lib; table-lib; concept | operation; unit; page |
| The type filter: buttons A to Z with counts over the whole table, pressed state, X114, the opening set, page 1 on a press, the address, X115 | TY1, TY4 to TY6; CC14; CG21, CG23 | table-lib; concept-lib; concept | unit; page |
| Designed states: X85's three captions over skeleton rows; no type buttons while reading; X43 with Try again alone; X77 and X35; X80 and X81 | CG22, CG24; CG17, CG20 | concept | page |
| Designed states in Light and in Dark | the browser run | Manual checks | by hand |

### The ADR's seams with no criterion of their own

| Seam | Tests |
|---|---|
| Decisions 1 to 3: listing, refusals, shapes, the command, read only, one source, the catalog | PR1, PR11 to PR16; CN1, CN7 to CN12; RL1, RL13 to RL18 |
| Decision 1: a field's path through a node with no `Property` label | PR17 |
| Decision 1: a node with no key stands for no field | PR18 |
| Decision 2: a doubled role, a missing role, a superset with no label, a key `{}`, one node in two roles | CN3 to CN6, CN13 |
| Decision 2: the page's roles are the server's `ROLES` | CC15 |
| Decision 3: own graphs, further graphs, imports followed one step, ends by uuid or slug, types by alias, rows the graph does not hold, unique rows, the point of view | RL4 to RL11 |
| Decision 3: a listed HAS_ELEMENT to a left-out element; a further graph named twice | RL19, RL20 |
| Decision 4: the routes and addresses | CA1; CG1, CG2 |
| Decision 5: each read's query and every page; 401 and 403 to the gate, on any page | CG11, CG24; S4 |
| Decision 8: the type filter in the view, `matches`, `arrange`'s total | TY1 to TY7 |
| Decision 9: the words, FILLS | CW5, CW6 |
| Decision 10: the eight cases | CN3, CN4; RL7; PR5, PR6, PR9, PR10; CC13; CG18, CG19 |

## The tests by file

### `test/operations/graph/list-properties.test.js` (PR), with `conceptPartsGraph.js`

- PR1: listed as a GET read for the owner and admins, with its inputs and refusals; `/docs` lists it.
- PR2: the rows are every keyed node of the walk, once each; `total` equals `counts.properties` for each concept of the seed, from everyone and from the owner (D7).
- PR3: dog's and custom nip's rows by hand.
- PR4: legacy thing's old shapes: the type from `property.type`, a `type` tag or a list of types; required from the parent's list or the node's own flag; a description tag.
- PR5: place, deep and tangle: any depth; a non-Property node and a keyless node are no rows; the low peer's property counts; two parents, by name, required when either requires it.
- PR6: sources: a concept by its header, a set with no concept as null, the order.
- PR7: the answer's keys, rows in tapestryKey order, the cursor.
- PR8: pages of 2 followed to the end give every row once; `total` and `schemaFields` stand on every page.
- PR9: `schemaFields`: dog's three fields, place's four by path and order, item fields left out, custom nip's none.
- PR10: no pp, two pp, broken schema and no schema: rows, `required` null, `schemaFields.read` false.
- PR11: a cursor belongs to its concept and point of view.
- PR12: refusals.
- PR13: every answer validates against the declared result.
- PR14: it only reads.
- PR15: the command prints the route's body, refusals included.
- PR16: one source (`propertiesWalk` and `conceptNode` from `./_conceptParts`), no hex, and the catalog row.
- PR17 (review round 1, Blocking 2): a field's path runs through any node of IS_A_PROPERTY_OF. place's ext sits under phone, a node with no `Property` label. ext is a row whose one parent is phone. `withNoNode` holds `phone` and not `phone.ext`, from everyone and from the owner.
- PR18 (review round 2, Non-blocking 1): only a keyed property node stands for a field. place's ghost has no key and holds echo. `withNoNode` holds `ghost` and not `ghost.echo`, from everyone and from the owner.

### `test/operations/graph/list-core-nodes.test.js` (CN)

- CN1: listed, with its inputs and refusals; `/docs` lists it.
- CN2: dog's eight rows in role order, by hand, with sorted labels.
- CN3: doubled gives two rows under conceptGraph, by key, and `total` 9.
- CN4: no schema gives `missing: ['jsonSchema']`; bare gives one row and seven missing roles.
- CN5: an IS_THE_CONCEPT_FOR target with no `Superset` label is no row.
- CN6: a node keyed `{}` is no row.
- CN7: the answer's keys.
- CN8: paging by 2 over role and key.
- CN9: the cursor's scope.
- CN10: refusals and the shape against the declared result.
- CN11: read only, and the command.
- CN12: no hex, and the catalog row.
- CN13 (review round 1, Non-blocking 4): two roles' one node is a row under conceptGraph and a row under coreNodesGraph; `total` 3; five roles missing.

### `test/operations/graph/list-concept-relationships.test.js` (RL)

- RL1: listed, with its inputs and refusals; `/docs` lists it.
- RL2: dog's 9 rows by hand, `listedBy` and `classThread` included; the ENUMERATES is no row.
- RL3: rows in type, from and to order.
- RL4: ends by uuid and by slug; a type by its canonical name and by its alias; a type the reader does not know, as written.
- RL5: an entry the graph does not hold, a missing slug, a tag end and a keyless end make no row.
- RL6: two lists naming one relationship give one row with both, in X113's order; two edges give one row.
- RL7: further graphs by name, role null, after the role graphs; a node with no `graph` is no further graph; a further graph's import is not followed.
- RL8: a list that does not parse lists nothing and fails nothing.
- RL9: thread's rows at three levels; a set reached twice gives its rows once; the set keyed `{}` gives no row of its own and its set D's rows stand.
- RL10: from the owner, the low peer's element is left out and `leftOut` counts it; from everyone, every keyed element stands.
- RL11: a keyless element is no row.
- RL12: the answer's keys; `total`.
- RL13: pages of 2 followed to the end; the whole list on every page.
- RL14: the cursor's scope.
- RL15: refusals.
- RL16: every answer validates against the declared result.
- RL17: it only reads, and the command.
- RL18: no hex, and the catalog row.
- RL19 (review round 1, Non-blocking 2): listed thread's concept graph lists set C's HAS_ELEMENT to the low peer's element. From the owner, that row stands once with `classThread` false, and `leftOut` reads 0. thread, which lists it nowhere, still leaves it out and counts it. From everyone, the row stands once with `classThread` true.
- RL20 (review round 1, Non-blocking 4): delta graph, named in both `graph.nodes` and `graph.imports`, reads once. Its AUTHORS row names it once in `listedBy`.

### `test/tapestry-explorer-concept-lib.test.js` (CA1 changed; CW5, CW6, CC8 to CC14 new; CC15 at review round 1)

- CA1: the six tabs and their addresses.
- CW5: WORDS's new ids, verbatim; L20's eight forms; X81; `X119one`.
- CW6: FILLS's new keys. `within` fills X85's fourth form and X43 with each.
- CC8: `typeCell` for the seven words, another word and null.
- CC9: `requiredWords` for true, false and null.
- CC10: `valuesFromParts` with concepts, a set, a null name and none.
- CC11: `listedByWords` by role, a further graph, a nameless graph and none.
- CC12: `ROLE_WORDS`, `coreRows` with a doubled and a missing role, and `NOT_SET`.
- CC13: `propertyNotes`: X120 alone; X119 for three fields and for one; both in order; none for no field; X120 only for one primary row.
- CC14: `openingTypes`.
- CC15 (review round 1, Non-blocking 3): the page's roles are `_concepts.js`'s `ROLES`, in order. The test reads `ROLES` from that file's text, so it loads no server module. `coreRows` gives a row for each server role, held or missing, in that order, with its `ROLE_WORDS`. `ROLE_WORDS` maps those roles and no other.

### `test/tapestry-explorer-table-lib.test.js` (TY1 to TY7 new)

- TY1: `readView`, `viewParams` and `withView` with `types`. A spec without `typeOf` gives five keys, as before.
- TY2: `arrange` keeps the chosen types, then filters. `total` counts the chosen rows. Null types mean the opening set. `whole` counts every row.
- TY3: `arrange` with `matches` keeps a row by either end, with case ignored.
- TY4: `typeCounts` sorts A to Z and counts the whole table.
- TY5: `toggleType` toggles the type, gives page 1, and gives null for the opening set.
- TY6: `settleTypes` drops a type the rows do not hold, gives null for the opening set, and gives the same object when settled.
- TY7: `totalLine` reads L20 over the chosen types with no filter.

### `test/tapestry-explorer-concept.test.js` (CG1, CG2, CG7, CG11, CG15 changed; CG17 to CG23 new; CG24 at review round 1)

- CG17: Properties on dog, custom nip and physics glossary entry:
  - CP5 and X116;
  - the check figures;
  - type words with the stored word in mono, an unknown word in mono alone, an empty cell;
  - Yes, No and an empty cell;
  - parents with X82;
  - "Takes its values from" links to `conceptPath`, a set's name as plain text, "No concept";
  - names as plain text; the triangle;
  - the sorts by words, X79 over 10 rows, X94 and W6, X80 for the noun property.
- CG18: the notes: X120 and X119 on dog in that order; X119 for one field; no X119 when `read` is false; no rows means no table and no total line, while the notes stand.
- CG19: Core nodes:
  - CP6, X122, eight rows in order with B31's words;
  - labels in mono, joined; plain names;
  - no sort button, filter box or pager;
  - "8 nodes", "9 nodes" for a doubled role;
  - "JSON Schema · Not set", and "Not set" for another role.
- CG20: Relationships:
  - CP7 and X112; opens sorted by From;
  - Listed by's words; plain names and types;
  - dog's check figures;
  - the filter by either end with X81;
  - the filter box by the whole table's count;
  - every page of a 1,800-row read.
- CG21: the type filter:
  - buttons A to Z with counts over the whole table, which a filter does not change;
  - `aria-pressed`; X114 beside them; the opening set;
  - a press goes back to page 1 and writes `type` with replace;
  - opening that address again shows the same types;
  - X115 when no row is of the chosen types, with the buttons staying;
  - a stale type in the address settles away.
- CG22: each table's designed states:
  - X85's caption arrives a render after its region, over skeleton rows;
  - no type buttons while reading;
  - X43 with Try again, which repeats that read alone while the rest stays.
- CG23: the Properties and Relationships views in their addresses with replace, opened again. Core nodes writes no view.
- CG24 (review round 1, Non-blocking 1): a later page of word's Relationships:
  - page 1 answers and page 2 answers 500: X43 with Try again, and no row or type button from page 1;
  - Try again shows the table, and the page read stands;
  - page 2 answers 403: the page goes to the gate, as a 403 on page 1 does.

## Edge cases

- [x] Empty input: no primary property (PR10, CG18); a bare header (CN4); no row of the chosen types (CG21).
- [x] Concurrent reads: each tab's read held alone, the rest of the page standing (CG22).
- [x] The graph read unavailable: each read fails, and its Try again repeats it alone (CG22).
- [x] Concept handle not found: unknown, a change entry, another kind (PR12, CN10, RL15).
- [x] Names: case ties, no name (PR5, CN2, CC10, CC11).
- [x] Paging: every page of each read (PR8, CN8, RL13, CG20); a cursor with other inputs (PR11, CN9, RL14); a later page that fails or is refused (CG24).
- [x] Odd JSON: broken schema, broken graph list, no `graph` object (PR10, RL7, RL8).
- [x] For a contrast or color check in the browser: exempt elements, not containers (never an `a` or a `button`), and after a hover or click wait for transitions to finish before measuring. *(Ratified 2026-11-01, appearance-setting book close, reviews 4-R1/R2.)* The second browser run below follows it.

## Left to review

- **`required` when two sources disagree.** Decision 1 reads a parent's piece, then the parent's JSON list, then the node's own flag. It can mean that the first source present decides, or that any source saying yes decides. Every seed case gives the same answer either way, so no test splits them.
- **A stale type in the address.** `settleTypes` drops each type the table does not hold. An address that chose only a stale type so settles to `[]`, and the table reads X115 with its buttons. TY6 and CG21 test that reading.
- **`openingTypes` and letter case.** CC14 tests types in capitals only, as the graph holds them.

## Manual checks

The ADR leaves these out of the gate on purpose.

- **Decision 11's measure**, before Review, on the owner's yes before any setup: `graph list-concept-relationships` for the concept **word**, every page, cold and warm. Over 2 seconds cold stops Implementation.
- **Browser run**, every read the Explorer makes answered by a fake, in Light and in Dark, at full width and at 760 px. It covers R3-DogProperties, R3-DogCoreNodes, R3-DogRelationships and R3-GrokBotProperties, with R3-FailurePart and R3-DarkFailurePart for the states.
  - **Done 2026-12-11** in two runs. The first ran at review round 1's ask. The second ran at round 2's ask and drew every cell the first left out. Both used the page build of `13900afa6`, and no commit since changes page code. The records are in the main checkout's `tmp/explorer-4/browser/`: `r2-notes.md` with 13 shots in `r2-shots/`, and `r3-notes.md` with 35 shots in `r3-shots/`.
  - The fake answers every read the Explorer makes with the drawings' figures. It answers 404 to the app frame's own routes, such as the relay list and the user's settings. The frame shows no error for them.
  - The first run's fake named the core nodes graph's wiring IS_THE_CORE_NODES_GRAPH_FOR. The graph calls it IS_THE_CORE_GRAPH_FOR. So the first run's shots 04 and 09 show the wrong name on one type button and one row. The page shows a type as the read gives it. The second run used the real name.
  - The cells, by shot. "r3" is the second run and "r2" the first:

    | Screen | Light 1440 | Light 760 | Dark 1440 | Dark 760 |
    |---|---|---|---|---|
    | dog Properties | r3 02 | r3 14 | r3 18 | r3 29 |
    | dog Core nodes | r3 03 | r3 15 | r3 19 | r3 30 |
    | dog Relationships | r3 01 | r3 16 | r3 20 | r3 31 |
    | grok bot Properties | r3 04 | r3 17 | r3 21 | r3 32 |
    | X115, `?type=` | r3 05 | | r3 22 | |
    | X80, grok bot `?filter=zzz` | r3 06 | | r3 23 | |
    | X81, dog `?filter=zzz` | r3 07 | | r3 24 | |
    | Properties failure | r3 08 | | r2 06 | r3 33 |
    | Core nodes failure | r3 10 | r2 11 | r3 25 | r3 35 |
    | Relationships failure | r3 09 | | r2 07 | r3 34 |
    | Reading (X85), Properties | r3 11 | | r3 26 | |
    | Reading (X85), Core nodes | r3 12 | | r3 27 | |
    | Reading (X85), Relationships | r3 13 | | r3 28 | |
    | Odd cases: custom nip, sampler | | r2 10 and text | | |

    The reviews asked for the four screens at both widths, and for each state in each scheme. So no round asked for a blank cell, and none was drawn.

  - dog's Properties: the primary property alone, as group (`object`), Yes, under the JSON schema, with "No concept". X120 follows, then X119 for 3 fields: slug, breed, name. The total reads "1 property".
  - dog's Core nodes: CP6, eight rows in role order, labels in mono, "8 nodes".
  - dog's Relationships: nine type buttons with HAS_ELEMENT off, 8 rows, the Elements tab note, "8 relationships". `?type=` with no type reads X115 under the buttons.
  - grok bot's Properties: 7 rows, each with its closed triangle, its type words and Required. project and reportsTo link to the concepts project and grok bot. The total reads "7 properties".
  - X80 on grok bot reads "No property here has “zzz” in its name." with Clear the filter. grok bot shows no filter box, because the box shows above 10 rows (guide item 15). X81 on dog reads "No relationship here has “zzz” in the name at either end." with Clear the filter, and the nine type buttons stay.
  - Odd cases: a missing role reads "Not set" with no labels, and the total counts only rows that name a node. A doubled superset gives two rows and "9 nodes". Three parents read "…, owner and 1 more". A node with no name reads "no name of its own". X119 with one field reads its singular form.
  - Each part's failure keeps its caption and shows X43 with Try again, in both schemes.
  - Reading (X85): the caption stays, and "Reading the properties of the concept dog…" (or the core nodes, or the relationships) sits in a live region over five bars. No type button shows while Relationships reads.
  - At 760 px the Properties table is 771 px in a 710 px box and scrolls inside its card (B4). The Core nodes and Relationships tables fit. The page's own width stays 760 px on every screen, so the page never scrolls sideways. The type buttons wrap to three rows.
  - Contrast in the second run, measured on each text element and never on its button or link, on load with no press before it (the rule in Edge cases). Every figure passes 4.5:1, and the reading bars carry no text:

    | Text | Light | Dark |
    |---|---|---|
    | Notes (X120, X119), X80, X81, the reading caption | 19.15 | 15.37 |
    | A table cell | not measured | 15.37 |
    | A pressed type button's text | 16.90 | 11.35 |
    | An unpressed type button's text | 5.67 | 6.27 |
    | The failure text | 5.91 | 9.00 |
- **The check figures**, confirmed on the owner's instance at review, read only, on the owner's yes:
  - custom nip's 5 Properties rows;
  - physics glossary entry's 16 rows and four sources;
  - dog's Properties, Core nodes and Relationships figures;
  - the handles of "Concepts touched".

## The merge of staging: the loops sweep

Staging's story `graph-operations-first-slice` #102 added `test/operations/graph/loops-sweep.test.js`. Its SW24 asks that every file that walks a class thread be on the sweep's list, and that the sweep call each listed operation over six loops. The scoped gate on the merge commit `68086b873`, run `20261211T170518Z-88000-274e`, read 5,411 passed, 1 failed: SW24, naming `list-properties.js` (the main checkout's `tmp/explorer-4/merge-gate.log`). That file held a local `parentsOf(rels)`, which SW24 takes for `_sets.js`'s walk. Its real class-thread walk, `list-concept-relationships` through `setsWalk`, SW24 can't see.

The owner ruled to rename the local read and to sweep the relationships read (ADR 0004, Amendment 1). The tests came first:

| Suite | Test | Change |
|---|---|---|
| `loops-sweep` | `READERS` | `_conceptParts.js` lists `graph list-sets` and `graph list-concept-relationships` beside its two operations, so SW24 asks a call of each |
| `loops-sweep` | SW31 (new) | `graph list-concept-relationships` of cat over the loops: the 27 rows of its class thread, each once and each marked the class thread's, total 27 on one page, none left out, inside 5 seconds |

- **Red,** run `20261211T171124Z-67528-b17b`: SW31 passed, since it guards what the read already does, and SW24 failed on `list-properties.js` alone.
- **SW31 bites,** run `20261211T171139Z-67663-b3f3`: with `setsWalk` held to one level, SW31 failed on the links past the first level, and so did SW4. `_conceptParts.js` was then restored from git.
- **Green,** run `20261211T171159Z-67957-d1f6`: once the read is `parentsRead`, `loops-sweep` 31 passed and `list-properties` 18 passed, 0 failed.

## Test infrastructure

- Test framework: Node's built-in runner through the gate engine. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
- Firmware state: none. No concept definition changes.
- Fixtures:
  - `test/helpers/conceptPartsGraph.js` (new);
  - `test/helpers/graphFake.js` gains `LISTED_ENTRIES`, Decision 3's check of listed entries, which it runs over every relationship type;
  - `graphOpsSuite.js`, `operationsCatalog.js` and `jsxRender.js` as before.
- Registry: no new line. `operations.test.js` finds the three operation suites. The other suites are story 3's.

## How to run

On CI, the gate runs every suite:

```
npm test
```

On a machine whose local instance holds data, run the suites alone, with `curl` and `docker` stubbed first on `PATH` and every endpoint pointed at a dead port:

```
node -e "require('./test/helpers/gateRunner').runGate({ label: 'explorer-4', suites: ['operations/graph/list-properties.test.js','operations/graph/list-core-nodes.test.js','operations/graph/list-concept-relationships.test.js','operations/catalog-counts.test.js','tapestry-explorer-concept-lib.test.js','tapestry-explorer-concept.test.js','tapestry-explorer-table-lib.test.js','tapestry-explorer-table.test.js','tapestry-explorer-wiring.test.js','tapestry-explorer-lib.test.js'].map((file) => ({ file })) })"
npm run gate:status -- --label explorer-4
```

## Verification

The new tests fail with the current code, each for the reason the story names. Confirmed on 2026-12-11, on branch `A11.3-properties-core-nodes-relationships` at `a6ee25c36` with this plan's changes on top, through the gate engine with `curl` and `docker` stubbed and every endpoint pointed at a dead port.

```
list-properties             0 passed, 16 failed   PR1 to PR16: list-properties.js does not exist (Decision 1)
list-core-nodes             0 passed, 12 failed   CN1 to CN12: list-core-nodes.js does not exist (Decision 2)
list-concept-relationships  0 passed, 18 failed   RL1 to RL18: list-concept-relationships.js does not exist (Decision 3)
tapestry-explorer-concept-lib 13 passed, 10 failed CA1: TABS holds three tabs; CW5: 17 ids missing; CW6: no new FILLS;
                                                  CC8 to CC14: no typeCell, requiredWords, valuesFromParts,
                                                  listedByWords, ROLE_WORDS, propertyNotes or openingTypes
tapestry-explorer-table-lib 18 passed, 7 failed   TY1: no types in the view; TY2, TY7: arrange keeps every type;
                                                  TY3: arrange never calls matches; TY4 to TY6: no typeCounts,
                                                  toggleType or settleTypes
tapestry-explorer-concept   11 passed, 12 failed  CG1, CG2, CG11: three tabs; CG7: "1 property" stands plain; CG15:
                                                  no PropertiesTable.jsx, CoreNodesTable.jsx or RelationshipsTable.jsx;
                                                  CG17 to CG23: each new tab's address goes back to Overview
tapestry-explorer-wiring    10 passed, 1 failed   S4: no Explorer file names the three new reads' addresses

Guards, unchanged:
catalog-counts 15/0, tapestry-explorer-table 20/0, tapestry-explorer-lib 8/0, list-relationships 26/0,
list-sets 14/0, list-elements 30/0

Overall: 165 passed, 76 failed, 0 skipped across 13 suites
```

Every failing test names the missing part in its message. No output line came from a stub. The log of this run is the main checkout's `tmp/explorer-4/red-final.log`, gate run `20261211T152925Z-81557-f281`.

**How far the red run reaches.**

- The pure-module suites passed 23 of 23 and 25 of 25 against a throwaway build of this plan's names, kept outside the repository. So their expectations can be met.
- The operation suites' seed was checked apart. `list-concepts` counts each concept's properties as the hand answers do, from everyone and from the owner. `list-sets` and `list-elements` agree with the thread's hand answers. Every hand relationship is an edge of the seed.
- CG17 to CG23 stop at their first check, the tab's address, until the routes exist. A separate load checked the fake's data. Their later checks first run at Implementation.

**Review round 1.** The review's asks became PR17 (Blocking 2), RL19 (Non-blocking 2), CG24 (Non-blocking 1), CC15 (Non-blocking 3), and CN13 and RL20 (Non-blocking 4). Confirmed on 2026-12-11, on branch `A11.3-properties-core-nodes-relationships` at `b0434ab70` with these tests on top, through the same stubbed gate. Gate run `20261211T163247Z-47901-e67f`, log in the main checkout's `tmp/explorer-4/r2-tests.log`, with no line from a stub.

```
list-properties             14 passed, 3 failed   PR17, PR8, PR9: withNoNode holds phone.ext
list-core-nodes             13 passed, 0 failed   CN13 passes
list-concept-relationships  20 passed, 0 failed   RL19 and RL20 pass
tapestry-explorer-concept   24 passed, 0 failed   CG24 passes
tapestry-explorer-concept-lib 24 passed, 0 failed CC15 passes

Overall: 95 passed, 3 failed, 0 skipped across 5 suites
```

PR17 fails with: `PR17 expects place's withNoNode to read ["phone","address.zip","contact","contact.email"]. ... place: withNoNode holds phone.ext, though ext stands for it; place: withNoNode reads ["phone","phone.ext","address.zip","contact","contact.email"]` (the same from the owner). PR8 and PR9 compare place's `schemaFields` with the same hand answer, so they fail with it, for the same reason. `list-properties.js`'s `walkOf` links a node only to parents labelled `Property`. So ext has no path through phone, and `phone.ext` reads as a field with no node. ext's row and its parent phone already read right, and PR2's total holds. The other new tests guard calls the build already made, so they pass now.

A probe in memory, outside the repository, ran a walk with no label on its end through the graph fake over this seed. It reached phone, with no `Property` label, and gave ext's parent as phone. So a fix can meet PR17.

**After the fix.** `walkOf` now walks `propertiesWalk(rels, 'p')`, which asks no label of its end, and links each node to any node it sits under. A node stands for a field only when it is keyed and labelled `Property`. Gate run `20261211T163541Z-49438-2cfa` (log in the main checkout's `tmp/explorer-4/r2-fix.log`): list-properties, list-core-nodes, list-concept-relationships, list-concepts, catalog-counts, tapestry-explorer-concept and tapestry-explorer-concept-lib, 133 passed, 0 failed, with no line from a stub. Review round 1's scoped gate, the same 95 entries, then gave 4,799 passed, 0 failed and 163 skipped across 272 suites (gate run `20261211T163646Z-50160-ae68`, log `tmp/explorer-4/r2-gate.log`). Its only stub lines are the same seven docker probes round 1's run printed.

**Review round 2.** Its Non-blocking 1 became PR18: place's section gains ghost {echo}, and `withNoNode` must hold `ghost` and not `ghost.echo`. PR18 guards what the fix already does, so it passes on `72e17f142` (gate run `20261211T164749Z-55305-5ec0`, with list-concepts: 38 passed, 0 failed). To show that it bites, one run dropped the key test from `list-properties.js` (a node stood for a field when labelled `Property` alone), and the file was then restored from git. PR18 failed, and so did PR8, PR9 and PR17, which compare place's whole `withNoNode` (gate run `20261211T164817Z-55617-bb72`, log `tmp/explorer-4/r3-mutant.log`: 14 passed, 4 failed).
