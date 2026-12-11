# ADR 0004: Properties, Core nodes and Relationships: three reads and three tables

**Status:** Accepted
**Date:** 2026-12-11
**Story:** `engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md`

## Context

Story 4 adds the concept page's last three tabs before "Pictures": "Properties", "Core nodes" and "Relationships". ADR 0003 built the page, its tab row, its addresses, its first three tabs and their reads. This ADR keeps every rule ADR 0003 set and adds three reads and three tables.

### What story 3 left

- The page is `/explorer/concept/{tapestryKey}`, with a child route for each tab under `ConceptPage` (`ui/src/pages/explorer/explorerRoutes.jsx`). `src/lib/explorerAddress.js` holds `TABS` (`overview`, `elements`, `sets`) and `conceptPath(key, tab)`. `Tabs.jsx` draws X177's first three, one for each entry of `TABS`.
- Each table reads every page of its read through `readAll.js`'s `useReadAll`, then runs story 2's rules through `ExplorerTable.jsx` and `src/lib/explorerTable.js`. `useTableView.js` keeps a concept table's view in its own address.
- "Overview" reads its counts from `graph list-concepts` with `counts`. `_conceptParts.js`'s `countParts` counts properties over `propertiesWalk`: the primary property, then every node labelled `Property` that reaches it through property membership, to any depth, each once, keyed. "{n} properties" stands as plain text.
- No read lists a concept's property nodes over that walk. `graph describe-concept` lists properties through `_properties.js`'s `treeOf`, which stops 33 levels down, takes one primary property, and leaves out the primary property itself. It also reads 200 elements' JSON for `fieldsUsed`, which ADR 0003 Option C weighed and set aside.
- `_concepts.js`'s `rolesOf` reads a concept's eight nodes by role through the wiring types, and keeps one node for each role, the lowest tapestryKey. It reads no labels.
- No read follows a graph's own list. `graph list-relationships` reads one node's relationships. `graph describe-node` answers a graph's JSON whole.

### How the graph holds what the three tables show

- **Core nodes.** The header is the concept header. The superset is each node the header points to through the class thread's initiation (`IS_THE_CONCEPT_FOR`). Each of the other six points to the header through its own wiring type: `IS_THE_JSON_SCHEMA_FOR`, `IS_THE_PRIMARY_PROPERTY_FOR`, `IS_THE_PROPERTIES_SET_FOR`, `IS_THE_PROPERTY_TREE_GRAPH_FOR`, `IS_THE_CONCEPT_GRAPH_FOR` and `IS_THE_CORE_GRAPH_FOR` (`_concepts.js`'s `conceptNodes` wiring; `installedFirmware.js`'s `KERNEL.types`).
- **Properties.** A property node points to the node it sits under through `IS_A_PROPERTY_OF`. The primary property points to the JSON Schema node. A property's type, title and description stand in its JSON's `property` block: in its `schema` piece for a node the property writes made, and in `property.type`, `property.required` and `property.description` for an older node (`_properties.js`'s `recOf`, `typeOfRec` and `requiredIn`; `describe-concept.js`'s `propertiesPart`). A source concept's superset points to a property through `ENUMERATES` (`_enumerations.js`'s `linksInto`).
- **A graph's list.** A graph's JSON holds `graph.nodes` (each `{ slug, uuid }`, the uuid a node's address), `graph.relationshipTypes`, `graph.relationships` (each `{ nodeFrom: { slug }, relationshipType: { slug }, nodeTo: { slug } }`) and `graph.imports`. A relationship's ends name nodes by slug, and the same graph's `graph.nodes` maps each slug to an address. A type's slug is the canonical slug or its alias (`installedFirmware.js`'s `relName`). `create-concept`, the import's route (`src/api/normalize/index.js`) and the property writes (`_properties.js`'s `treeGraphJson`) each write this shape. `export/_scope.js`'s `storedJson` and `jsonOf` read a graph's JSON, inline or through the Tapestry LMDB.
- **The class thread.** `_conceptParts.js`'s `setsWalk` reaches the superset and every node below it through the class thread's propagation (`IS_A_SUPERSET_OF`). Each of those holds its elements through the class thread's termination (`HAS_ELEMENT`).

### The owner's instance (the story's Planning evidence, 2026-12-10)

dog's core nodes graph lists 7 relationships, its concept graph 1 and its property tree graph 1. The concept graph's one row is also in the core nodes graph's list, so the lists make 8 rows, each held in the graph. dog's superset holds Rover and no set, which adds one HAS_ELEMENT row. `graph list-concepts` counts 1 property for dog, 5 for custom nip and 16 for physics glossary entry. dog's JSON Schema holds a section for the concept **word** and one for dog. dog's own section names slug, breed and name, and no property node stands for them. Each of dog's eight roles holds one node. The product team's data pack for round 3 adds: dog's primary property reads type object and required, both from dog's JSON Schema; an ENUMERATES from the superset of dog breeds into dog's JSON Schema node stands in no list of dog's, so it is no row.

### Concepts touched

The story names `39998:<SBA>:<slug>` for property, primary-property, json-schema, concept-header, superset, properties-set, property-tree-graph, concept-graph, core-nodes-graph, set, class-thread and relationship-type. Each slug is a concept of the active firmware (`firmware/versions/v1.0.0/concepts/`). The new reads reach these concepts through the relationship types of the reader's table (`installedFirmware.js`'s `rel()`: INIT, PROP, TERM, SCHEMA, PRIMARY, PROPERTIES, TREE, CORE, GRAPH, MEMBER, ENUM) and through labels. They name no concept by its handle, so `firmwareUuid` takes no new slug and the reader's table of slugs keeps its seventeen. This phase read no live graph: the stack-absent ladder (AGENTS.md §2) reads the firmware files, and the review confirms the handles on the owner's instance, on the owner's yes.

### Constraints

- The Explorer only reads (D3). Every Explorer read sends `pov=everyone` (D2, design call 27).
- The properties count on "Overview" equals the total of the Properties table and the number in the Concepts table (D7). The table's rows follow the walk its count follows.
- Each table runs story 2's rules (B4) and keeps its view in the address (B24), except where the story says the Core nodes table has none.
- Each part shows its designed state on its own (B34). A "Try again" repeats its own read alone.
- A read is an operation of the catalog, one declaration that `src/operations/index.js` makes into a route, an access entry open to the owner and admins, a `/docs` entry, a CLI command and a line of the listing. A new operation moves `docs/GRAPH_OPERATIONS_CATALOG.md`, its count pins and `docs/STACK.md`.
- The pure modules stay CommonJS with no requires, behind a `@tapestry/` alias. No new lint or build tooling.

## Options considered

### Option A: a read for each table, each over the walk or the wiring its table follows

Three new reads in the catalog. `graph list-properties` lists a concept's property nodes over `propertiesWalk`, with what each row shows, and names the fields of the concept's section that have no property node. `graph list-core-nodes` lists the nodes in each of the eight roles, with their labels. `graph list-concept-relationships` lists the relationships the concept's own graphs list and those along its class thread, each once, with the graphs that list it. Each pages as `list-sets` pages. The page holds every row and runs story 2's rules over them.

- Pros. The properties table follows the walk its count follows, so D7 holds by construction. Each table fails and tries again on its own (B34). Each read is one an agent can use apart from the Explorer: a property's type and source, a concept's broken wiring, what a concept's graphs list that the graph no longer holds. The rows and the "Listed by" words come from one place, the server.
- Cons. Three catalog rows. The relationships read builds its whole list on each page. The Relationships table of the concept **word** holds about 1,800 rows, nine requests.

### Option B: one read for the three tables

A new read, `graph concept-parts`, answers the properties, the core nodes and the relationships in one answer, with no paging, as `describe-concept` answers a concept.

- Pros. One request for the three tabs, and one reading of the core wiring, which the relationships read needs too.
- Cons. One failure for three tables, so "Try again" repeats the three, against B34. A read with no paging caps its lists, and a capped Relationships table breaks the count of its rows. The three tabs read one another's rows, though a reader opens one at a time.

### Option C: build the tables in the page from today's reads

Properties from `describe-concept`. Core nodes from `describe-concept`'s `concept.nodes` and `describe-node` for each node's labels. Relationships from `describe-node` on each graph, with `resolve` for each address its list names, and `list-relationships` on each set for HAS_ELEMENT.

- Pros. No new operation.
- Cons. `describe-concept`'s properties stop 33 levels down, take one primary property and leave out the primary property, so the Properties table can differ from its count (D7). It reads 200 elements for each visit. Core nodes needs nine requests and Relationships one for each graph, address and set: the word concept's 49 sets alone make 49. `describe-node` lists 25 relationships each way. The page would resolve slugs and judge what the graph holds, which is the server's work.

## Decision

We chose **Option A**. It keeps each count and its table on one walk, as D7 asks, gives each table its own failure and retry, as B34 asks, and gives agents three reads they can use apart from the page. The relationships read's cost for the concept **word** is measured at Implementation (Decision 11).

### Decision 1: a new read, `graph list-properties`

`src/operations/catalog/graph/list-properties.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Input.** `concept` (a concept header's tapestryKey, required), `pov`, `limit`, `cursor`. Refusals: `unknown-node` and `not-a-concept` through `_conceptParts.js`'s `conceptNode`, `R.UNKNOWN_POV`, `R.INVALID_CURSOR`.
- **Rows.** Every keyed node `propertiesWalk` reaches from the header, once: the walk and the filter `countParts` counts `properties` with. So `total` equals `counts.properties` of `graph list-concepts` for the same concept. A property is structure and counts whoever wrote it (D2). The point of view decides nothing here, and the answer says which it read from.
- **A row.** `R.NODE`, and:
  - `primary`: whether the node points to this header through `IS_THE_PRIMARY_PROPERTY_FOR`;
  - `parents`: each node it points to directly through `IS_A_PROPERTY_OF`, once, as `{ tapestryKey, name }`, by name from A to Z without case, then as written, then by tapestryKey. For the primary property, that is the JSON Schema node;
  - `type`: the stored word, from the node's `schema` piece through `_properties.js`'s `viewType`, else its JSON's `property.type` through `viewType`, else its `type` tag; null when it holds none. A list of types gives its first type other than null, as every reader of a piece gives it;
  - `required`: for the primary property, whether the concept's JSON Schema lists the concept's key (`headerOf`'s `oKey`) in its top-level `required`, read through `_schemas.js`'s `schemaOf`, and null when that schema cannot be read. For any other node, whether a parent requires its field: the parent's piece's `required` list holds the node's name, else the parent's JSON `property.required` list holds it, else the node's own JSON `property.required` is true. The name is the field, as `_properties.js`'s `treeOf` gives it;
  - `description`: the piece's description, else the JSON's `property.description`, else the `description` tag, else null (`describe-concept.js`'s rule);
  - `valuesFrom`: each node that points to it through `ENUMERATES`, once, as `{ start: { tapestryKey, name }, concept }`, where `concept` is `{ tapestryKey, name }` of the header that points to the start through the class thread's initiation, or null. By the concept's name, then the start's tapestryKey.
- **The fields with no property node.** Every page carries `schemaFields`: `{ read, withNoNode }`. `read` says whether `schemaOf` gave a schema. `withNoNode` lists the fields of the concept's own section that no property node stands for. The section is the schema's `properties[oKey]`. Its fields are the keys of its `properties`, and of each field's own `properties`, to any depth, in the order the stored schema holds them, each parent before what sits under it. A list's item fields stay out: the property writes give them no node (`_properties.js`, Decision 1 of ADR graph-operations-first-slice/0018). A field has a node when a property node of the walk carries its path: the names of the nodes from just under a primary property down to it, through `IS_A_PROPERTY_OF`. A field at the top of the section is named as it is. A field under another is named by its path joined with dots, as the property writes name one (`address.city`). With no section, the list is empty.
- **Order and paging.** tapestryKey order, `limit` a page, a cursor over the last key, as C1 asks. The page sorts.
- **The answer.** `{ concept, pov, total, properties, schemaFields, cursor }`.
- **Statements.** One for the count, one for the page, then one each over the page's keys for the parents, the enumerations and the nodes with their tags. `schemaFields` reads the schema and one statement of every node of the walk with its name and its parents' keys.

### Decision 2: a new read, `graph list-core-nodes`

`src/operations/catalog/graph/list-core-nodes.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Input.** `concept`, `pov`, `limit`, `cursor`, with `list-properties`' refusals.
- **Rows.** One for each node in each role, in the order of `_concepts.js`'s `ROLES`, then by tapestryKey: the header itself (`conceptHeader`); each node the header points to through `IS_THE_CONCEPT_FOR` labelled `Superset` (`superset`); and each node that points to the header through a wiring type, under that type's role (`rolesOf`'s `byType`). A role the graph holds twice answers two rows. Core nodes are structure, so the point of view decides nothing. A node with no key or the key `{}` is no row.
- **A row.** `{ role, ...R.NODE, labels }`. `labels` lists every label the node carries, from A to Z without case, then as written.
- **`missing`.** Every page carries the roles that hold no keyed node, in `ROLES` order.
- **Order and paging.** By role, then tapestryKey, `limit` a page, a cursor over the last row's role and key.
- **The answer.** `{ concept, pov, total, missing, coreNodes, cursor }`. `total` counts every row.

### Decision 3: a new read, `graph list-concept-relationships`

`src/operations/catalog/graph/list-concept-relationships.js`, `kind: 'read'`, `access: 'owner-and-admins'`.

- **Input.** `concept`, `pov`, `limit`, `cursor`, with `list-properties`' refusals.
- **The concept's own graphs.** Each node in the roles `propertyTreeGraph`, `conceptGraph` and `coreNodesGraph`, as Decision 2 finds it, and each further graph: a node that a core nodes graph's `graph.nodes` or `graph.imports` names by address, other than those three roles' nodes, whose stored JSON holds a top-level `graph` object, as `_scope.js`'s `isGraphElement` tests a graph by its JSON. The read follows no import further.
- **Listed rows.** For each own graph, each entry of its `graph.relationships`. An end that holds `uuid` names that address. An end that holds `slug` names the address the same graph's `graph.nodes` gives that slug. The type is `relName(relationshipType.slug)`, or the slug as written when the reader does not know it. One statement takes every entry and keeps those the graph holds: a node with that address, an edge of that type, and a node with the other address, neither a tag node nor a change entry, both keyed. An entry the graph does not hold is no row.
- **Class thread rows.** From the header to each superset it points to through `IS_THE_CONCEPT_FOR`. From each node `setsWalk` reaches to each node it holds directly through `IS_A_SUPERSET_OF`. From each node `setsWalk` reaches to each keyed element it holds through `HAS_ELEMENT` that the point of view keeps, as `list-elements` judges an element (`R.trust`). The rest is structure and counts whoever wrote it.
- **One row for each relationship.** A relationship is its type and the tapestryKeys of its two ends (PRD §6, B24). Two places that name the same one make one row. Two edges of one type between the same two nodes make one row.
- **A row.** `{ type, from: { tapestryKey, name }, to: { tapestryKey, name }, listedBy, classThread }`. `listedBy` names each own graph whose list holds the row, as `{ role, tapestryKey, name }`, `role` null for a further graph: the concept graph, then the core nodes graph, then the property tree graph, then further graphs by name from A to Z. `classThread` says whether the class thread runs along it.
- **Order and paging.** By type, then the from end's tapestryKey, then the to end's, `limit` a page, a cursor over the last row's three. The read builds the whole list on each page, then takes the page after the cursor.
- **The answer.** `{ concept, pov, total, leftOut, relationships, cursor }`. `total` counts every row. `leftOut` counts the HAS_ELEMENT rows the point of view leaves out.
- Queue story 13's relationship page and the Pictures of queue story 24 can read the same operation.

### Decision 4: the addresses, the tabs and the routes

- `explorerAddress.js`'s `TABS` becomes `['overview', 'elements', 'sets', 'properties', 'core', 'relationships']`, B24's table steps. `Tabs.jsx` draws X177's first six, one for each entry, so the tab row reads "Overview", "Elements", "Sets", "Properties", "Core nodes" and "Relationships". "Pictures" waits for queue story 24.
- `explorerRoutes.jsx` adds three children under `concept/:key`: `properties`, `core` and `relationships`. Any other path under a concept still opens its "Overview" with `replace`.
- On "Overview", "{n} properties" becomes a link to `conceptPath(key, 'properties')`, as "{n} sets" and "{n} elements" link to theirs.

### Decision 5: the page's reads and their states

Each read sends `pov=everyone` and `limit=200`, and follows its cursor to the end through `useReadAll`. A 401 or 403 goes to the gate.

| Part | Read | While it reads | When it fails |
|---|---|---|---|
| Properties | `list-properties?concept={key}` | X85 "Reading the properties of the concept **{concept}**…" over still skeleton rows | X43 for "the properties of the concept **{concept}**" with "Try again" |
| Core nodes | `list-core-nodes?concept={key}` | X85 "Reading the core nodes of the concept **{concept}**…" over still skeleton rows | X43 for "the core nodes of the concept **{concept}**" |
| Relationships | `list-concept-relationships?concept={key}` | X85 "Reading the relationships of the concept **{concept}**…" over still skeleton rows, and no type buttons | X43 for "the relationships of the concept **{concept}**" |

- Each table's card holds its caption, then its status region from its first render, which takes X85 a render later, as `SetsTable.jsx` holds its own.
- A table shows once every page is in, then behaves as story 2 built it (X77, X35).

### Decision 6: the Properties table

`ui/src/pages/explorer/PropertiesTable.jsx` runs story 2's rules through `ExplorerTable`, with no filter choice but "all".

- **The card.** The caption CP5. The columns X116: "Field name", "JSON type", "Required", "Parent property", "Takes its values from". The filter box reads X79's fifth form. The nouns are "property" and "properties", and the total line's one-page form is X94's or W6's.
- **Field name** reads the node's name, or X84 with no name, as plain text. A row's description shows under its name by the triangle of B4, so a row with no description has none.
- **JSON type** reads X117's plain word, then the stored word in mono, as "text (string)". A stored word outside X117's seven reads in mono alone. A node with no stored type leaves the cell empty.
- **Required** reads "Yes" or "No" (X118). A `required` of null leaves the cell empty.
- **Parent property** names the parents in the cell words of ADR 0003 Decision 8: the first two, then "and {n} more" (X82) with `MoreList`. Each name stands as plain text until queue story 12.
- **Takes its values from** names each start's concept as a link to its "Overview" through `conceptPath`, separated by commas, or reads "No concept" (X118) with none. A start with no concept reads the start's own name as plain text (Decision 10, case 4).
- **Sorting.** Each column sorts by the words its cell reads.
- **The notes.** Under the table, in this order: X120 when the table holds one row and it is a primary property; X119 when `schemaFields.withNoNode` holds a field, its names joined by a comma and a space in the answer's order. With no row, no table and no total line stand, and the notes still stand when they are true.

### Decision 7: the Core nodes table

`ui/src/pages/explorer/CoreNodesTable.jsx` draws the Table card's table with its own markup and classes, with no sort button, no filter box and no pager, so the rows keep their order.

- **The card.** The caption CP6. The columns X122: "Role", "Name", "Labels".
- **The rows.** For each role in `ROLES` order, a row for each node the read answers in it, by tapestryKey. A role in `missing` reads its role and "Not set" with no labels: the row of the JSON Schema reads "JSON Schema · Not set" across its cells (X123, B33).
- **Role** reads the role's words from B31's list: "concept header", "superset", "JSON Schema", "primary property", "set of properties", "property tree graph", "concept graph", "core nodes graph".
- **Name** reads the node's name, or X84, as plain text until queue stories 4 and 12.
- **Labels** read the node's labels in mono, separated by a comma and a space.
- **The total** reads L20's "{n} nodes" or "1 node", counting the rows that name a node. Eight nodes read "8 nodes".

### Decision 8: the Relationships table and its type filter

`ui/src/pages/explorer/RelationshipsTable.jsx` runs story 2's rules through `ExplorerTable`, with two additions to the shared rules.

- **The card.** The caption CP7. The columns X112: "From", "Relationship type", "To", "Listed by". The filter box reads X79's sixth form. The nouns are L20's "relationship" and "relationships".
- **From and To** read each end's name, or X84, as plain text. **Relationship type** reads the type as the graph holds it, as plain text until queue story 13. **Listed by** reads X113's words for each graph in `listedBy` by its role, and a further graph's own name, separated by a comma and a space; with none, "the class thread".
- **Sorting.** The table opens sorted by "From", A to Z. Each column sorts by the words its cell reads.
- **The filter box matches either end.** `explorerTable.js`'s `arrange` takes an optional `spec.matches(row, text)`. The Relationships table's keeps a row when the name in "From" or in "To" holds the text, case ignored. Every other table keeps the name test. A filter that matches nothing reads X81 with "Clear the filter".
- **The type filter.** A row of Choice buttons stands above the table, one for each type the table holds, by name from A to Z, each with its type and its count of rows in the whole table, as "HAS_ELEMENT 1". X114 stands beside them. Each button carries `aria-pressed`. A press turns its type on or off and returns the table to page 1.
- **The chosen types live in the view.** `explorerTable.js`'s view gains `types`: null for the opening set, else the chosen list. `readView` reads it from repeated `type` parameters, and one empty `type` parameter means none chosen. `viewParams` writes it only when it is not null. `arrange` takes `spec.typeOf(row)` and `spec.opening(rows)`, the opening set: every type the rows hold except HAS_ELEMENT. It keeps the rows of the chosen types before the filter box, so `total` counts them and the total line reads "{n} relationships" over the chosen types. Once the rows show, the page writes back with `replace` a list that equals the opening set as null, and drops a type the table does not hold.
- **No row of the chosen types.** The table's place reads X115, the buttons stay, and no total line stands.
- **The filter box and the pager** stand by the count of the whole table, whatever the types chosen.

### Decision 9: the words

- **WORDS gains** CP5, CP6, CP7, X112, X113, X114, X115, X116, X117, X118, X119, X120, X122 and X123, each by its id and verbatim. `WORDS.L20` takes the words file's eight forms. B31's eight role names stand in `explorerConcept.js` as the Core nodes' role words.
- **FILLS gains** `propertiesOf` ("the properties of the concept **{concept}**"), `coreNodesOf` ("the core nodes of the concept **{concept}**") and `relationshipsOf` ("the relationships of the concept **{concept}**"), for X85's fourth form and X43 through `within`, and the nouns `propertyThing`, `propertyThings`, `relationshipThing` and `relationshipThings`.
- **Pure logic.** `src/lib/explorerConcept.js` gains the cell words of the three tables, so a node suite can drive them and the cell and its sort read the same words: X117's type words; X118's required words; the "Listed by" words; the role words; the notes X119 and X120 as parts; and the arrangement of Core nodes rows with "Not set". `explorerTable.js` gains `matches`, `types`, `typeOf` and `opening` as Decision 8 sets them.

### Decision 10: cases the owner's instance does not show

The story asks the Architect to bring back each case with a choice that shows no false sentence. Each choice below shows what the graph holds, or states nothing.

1. **A core node role held twice.** Each node stands in its own row under the role, and the total counts the nodes, as "9 nodes". The other choice keeps one node and hides the rest, as `rolesOf` does, which shows a broken concept as whole.
2. **A role held by no node, other than the JSON Schema.** The row reads its role and "Not set", as X123 reads for the JSON Schema. The other choice leaves the row out.
3. **A graph its core nodes graph names beyond the three.** Its rows count, and "Listed by" names it by its own name after X113's words. X113 holds no words for it. The other choice reads no further graph until the product team gives words.
4. **A value source that is a set with no concept.** "Takes its values from" names the set as plain text. The other choice reads "No concept", which is false when a set gives the values.
5. **X119 with one field.** The words file gives X119 for {n} fields alone. "names 1 fields that have" is wrong English. The choice: "The JSON Schema of the concept **{concept}** also names 1 field that has no property node: {names}.", a singular form the words file lacks, which the book's close sends back to the product team as a words gap. The other choice keeps X119 verbatim with 1.
6. **No primary property, or two.** No primary property gives no rows: no table, no total line, and "0 properties" on "Overview". Two give two rows, each with its parent. X120 shows only for one row that is a primary property.
7. **A property node with no stored type, and a primary property whose concept's JSON Schema cannot be read.** The cell stays empty. A tangled property, under two parents, names both in "Parent property" and reads "Yes" when either requires it.
8. **A JSON Schema the Explorer cannot read for X119.** No X119 stands. The answer's `schemaFields.read` says so for an agent.

### Decision 11: measured at Implementation

Before Review, the Implementer measures `graph list-concept-relationships` for the concept **word**, every page, cold and warm, as ADR 0003's Measured section measured its reads: the owner's yes before any setup, the graph shaped from the owner's instance's figures (49 sets, 1,408 elements, 1,744 direct memberships). The other two reads list at most tens of rows on the owner's instance and need no measure. If no setup is possible, the measure runs on staging after the merge, read only, on the owner's yes. If the whole read takes more than 2 seconds cold, Implementation stops and brings it back to the owner, with paging in the statement as the option: the class thread's rows ordered and paged by Cypher, merged with the listed rows.

## Consequences

- The properties count on "Overview" and the Properties table's total come from one walk. D7 holds by construction.
- The catalog gains three reads: "At a glance" reads 80 operations, and "Graph reads" 17. `docs/STACK.md` reads 60 built, graph 44, of 80 planned.
- An agent can list a concept's property nodes with their types and sources, find a concept's missing or doubled core nodes, and find what a concept's graphs list that the graph no longer holds, each in one read.
- The Relationships table of the concept **word** takes about nine requests, and each builds the whole list. Decision 11 measures it.
- `explorerTable.js` gains an either-end filter and a set of chosen types. Every other table reads and writes its view as before, since neither appears in its spec.
- Decision 10's choices state only what the graph holds. Case 5 adds a singular form of X119 that the words file lacks, and the book's close carries it back to the product team.
- **Firmware reinstall required?** No. No concept changes, and the reader's table of slugs keeps its seventeen.

## Implementation notes

Server:

- `src/operations/catalog/graph/list-properties.js`, `list-core-nodes.js` and `list-concept-relationships.js`: new, each one declaration, with its refusals through `_conceptParts.js`'s `conceptNode` and its paging through `src/operations/reads.js` (`scopeOf`, `encodeCursor`, `decodeCursor`, `NODE`, `nodeColumns`, `trust`).
- `src/operations/catalog/graph/_conceptParts.js`: `list-properties` takes `propertiesWalk` and `conceptNode` from it, as `list-sets` takes `setsWalk`. The core roles' read, with every node in each role and its labels, joins this module for `list-core-nodes` and `list-concept-relationships`. `_concepts.js`'s `rolesOf` stays as it is for its callers.
- `src/operations/catalog/graph/_properties.js`: `list-properties` reuses its exported `viewType` and `typeOfRec`, unchanged.
- `src/operations/catalog/export/_scope.js`: `list-concept-relationships` reads a graph's JSON through its exported `jsonOf`, unchanged.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: a row for each read under Graph reads, and "At a glance". `docs/STACK.md`: the operations built.

Page:

- `src/lib/explorerAddress.js`: `TABS` (Decision 4). `src/lib/explorerTable.js`: `matches`, `types`, `typeOf` and `opening` (Decision 8). `src/lib/explorerWords.js` and `src/lib/explorerConcept.js`: Decision 9.
- `ui/src/pages/explorer/`: `PropertiesTable.jsx`, `CoreNodesTable.jsx` and `RelationshipsTable.jsx`, new; `explorerRoutes.jsx` adds their routes; `ConceptOverview.jsx` links "{n} properties"; `ExplorerTable.jsx` draws the type buttons with X114, X115 for no row of the chosen types, and X81 for a Relationships filter that matches nothing.

## Out of scope

- Each name as a link, except "Takes its values from": queue stories 4, 12 and 15. Each relationship type as a link: queue story 13.
- The tab "Pictures": queue story 24.
- "Preview", the list panel, the hints and the failure panel P15: `tapestry-explorer-finish` #1 to #4.
- Server paging and sorting for a concept's tables: a later ADR, if Decision 11's measure asks for it.
- Repairing a concept's lists or wiring. The Explorer only reads (D3).

## Measured (2026-12-11, Implementation)

The run took place on 2026-12-11 on the implementer's machine, on the owner's yes, with the setup of ADR 0003's Measured section. The server was Neo4j 2026.01.4 Community with its own data folder, and it listened for bolt on 127.0.0.1 away from the stack's ports. HTTP, auth and the usage report were off. Its heap was 768 MB and its page cache 384 MB. Docker took no part. After the run, the implementer removed the server's data.

ADR 0003's seed script wrote the graph again: 98 concept headers, 49 sets in the walk from **word**, 1,408 elements with 1,744 direct memberships, and 29,320 TapestryNodes in all. A second script gave **word** its six other core nodes, each wired to the header by its type. It gave the core nodes graph, the concept graph and the property tree graph each a JSON list. The core nodes graph lists the 7 wiring relationships, the concept graph lists 1 of those, and the property tree graph lists 1 more. So the read should answer 1,800 rows: 8 listed, 48 from a set to a set, and 1,744 from a set to an element.

A script called the read through `callOperation` in its node process, with no HTTP, as the page sends it: `pov=everyone` and a limit of 200, page after page until no cursor came back. Cold is the first call after a restart of the server. Warm is the three calls after it.

| The whole read, in ms | Requests | Statements | Cold | Warm, three runs |
|---|---|---|---|---|
| `list-concept-relationships`, the concept **word** | 9 | 90 (92 cold) | 1,646 | 417 · 286 · 245 |

- The cold read spent 1,176 ms on its first request and 73 ms or less on each of the other eight. Each request runs about ten statements and builds the whole list again.
- The answer matched the graph the script wrote. It held 1,800 rows, each once: 1,744 HAS_ELEMENT, 48 IS_A_SUPERSET_OF, 1 IS_THE_CONCEPT_FOR and 7 from the other core nodes. 8 rows named a graph in "Listed by", and `leftOut` read 0.

**Against Decision 11's bound.** The cold read took 1.65 s in all, under the 2 s bound. So Implementation goes on, and the read keeps building the whole list on each page. Staging runs Neo4j 5.26.10, so the staging deploy gives this read its first run there.

**On staging (2026-12-11, after the story's merge).** The staging instance ran `b3388c237`, which holds this story's merge `8678bd3b9`, on Neo4j 5.26.10, the stack's version. On the owner's yes, one read-only SSH session called the three reads through the container's loopback, with `pov=everyone`, for seven concepts. It followed each table to its last page. It also called `graph list-concept-relationships` once with the owner's point of view for each concept, and twice more in full for **word**. All 40 calls answered 200. `graph list-concepts` with counts answered 57 concepts in 2,539 ms over HTTP inside the container.

| Concept | Properties, counted and listed | Fields with no node | Core nodes | Relationships: rows, then from the class thread and only listed |
|---|---|---|---|---|
| word | 1 and 1 | 6 | 8, none missing | 665 in four pages: 658 and 7 |
| json schema | 1 and 1 | 7 | 8, none missing | 54: 47 and 7 |
| tapestry | 1 and 1 | 3 | 8, none missing | 12: 5 and 7 |
| nostr relay | 4 and 4 | 0 | 8, none missing | 39: 32 and 7 |
| graph rule | 1 and 1 | 17 | 8, none missing | 20: 13 and 7 |
| cat | 1 and 1 | 3 | 8, none missing | 8: 1 and 7 |
| bengal cat | 1 and 1 | 3 | 8, none missing | 8: 1 and 7 |

- Each Properties total equals the concept's `counts.properties` from `graph list-concepts` (D7). Each concept has one primary property. nostr relay's other three rows have the type `string`, and one of its four is not required. No row lists a start of values.
- Each concept holds each of the eight core roles once, and every core node carries its labels.
- Each relationship row appears once, and each total equals the rows listed. Each concept's own graphs list 8 rows. The class thread runs along one of them, and the other 7 stand only because a graph lists them. `leftOut` read 0, and the owner's point of view gave the same totals as everyone's.
- word's class thread runs along 52 links from set to set among its 53 sets, and 605 direct memberships of its 507 elements.

**Against Decision 11's bound on 5.26.10.** word's whole Relationships read took 1,013 ms over its four pages on the first call: 640 ms, then 124, 126 and 123. The two calls after it took 404 and 378 ms. The first call was no cold start, since the server had run since the deploy. Of the other 27 timed calls, `graph list-properties` for word took 842 ms on its first call, and none other took more than 263 ms.

So the three reads run on 5.26.10 and give answers of the shape the measured runs gave. The check read the answers alone: it did not rebuild staging's graph to compare each row. The records are in the main checkout's `tmp/explorer-4/staging/` (`reads.js`, `reads.json`).

## Amendment 1 (2026-12-11, the merge of staging before the PR): the loops sweep

Staging's story `graph-operations-first-slice` #102 lets `graph link-set` make a loop of sets, and its sweep (`test/operations/graph/loops-sweep.test.js`, AC13) calls every operation that walks a class thread over six loops. SW24 finds such a file by its text: a variable-length class-thread path, or a call of a walk by name. Two things met it at the merge:
- `list-properties.js` held a local `parentsOf(rels)`, a one-hop read of a property node's parents. SW24 takes that name for `_sets.js`'s walk of the class thread, so the scoped gate on the merge failed SW24 alone.
- `list-concept-relationships` walks a concept's class thread through `_conceptParts.js`'s `setsWalk` (Decision 3), which SW24's patterns can't see. The sweep listed `_conceptParts.js` with `list-concepts` and `describe-concept` alone, so no call ran this read over the loops.

The owner ruled at the merge, in two parts:
- The local read in `list-properties.js` is named `parentsRead`. Nothing it does changes.
- The sweep lists `list-concept-relationships` under `_conceptParts.js`, and `list-sets` too, which SW4 already calls. SW31 calls `list-concept-relationships` for cat over the loops and holds its 27 rows, each once, inside its time.

Decision 3 stands as written. Over the loops the read takes each set once (`WITH DISTINCT s` after the walk), so a loop adds no row twice.
