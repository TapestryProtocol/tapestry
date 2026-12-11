# Story 4: One concept: its properties, its core nodes and its relationships

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#4), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1, queue story 3, "One concept: its overview and its tables". The owner split that queue story in two at planning. This story is its second half. `tapestry-explorer-read` #3 is its first half.
**Depends on:** `tapestry-explorer-read` #3, which builds the concept's page, its tab row, its addresses and its first three tabs.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.9 (the Properties, Core nodes and Relationships tabs), §5.19 (loading, failure and nothing to show), and §6 (Core node, Property, Relationship, Relationship type, Count)
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P5 (the tabs), B9 (the Properties table), B31 (the Core nodes table), B33 (the Core nodes row of a concept with no JSON Schema), B8 (the Relationships table and its type filter), B24 (the tab and a table's state in the address), B4 (every table) and B34 (every part's three states), with the pieces Tabs, Table card, Choice button, Skeleton with its caption, Failure panel and Nothing to show. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2 (the PRD's header links it). Screens R3-DogProperties, R3-DogCoreNodes, R3-DogRelationships and R3-GrokBotProperties, with R3-FailurePart and R3-DarkFailurePart for the states. Those screens also draw parts that later stories add: the tab "Pictures", the trail, "Preview" and the hints. Where no screen draws a state of a part this story adds, the words of B34 and the looks on the sheet R3-States bind.

## Background

`tapestry-explorer-read` #3 gives each concept a page with "Overview", "Elements" and "Sets". This story adds the last three tabs that §5.9 lists before "Pictures": "Properties", "Core nodes" and "Relationships".

"Properties" lists the fields an element of the concept can have, as property nodes under the primary property, and names in a note the fields the JSON Schema holds with no property node (open question 22). "Core nodes" lists the eight nodes that define the concept itself, in a fixed order. "Relationships" lists what the concept's own graphs list and what its class thread runs along (D42, D43), says where each row comes from, and lets the reader choose the types to show.

The owner split queue story 3 at planning, and this half carries the riskier reads: the property tree to any depth, and the relationships that the concept's graphs list. The Explorer still only reads (D3).

The paths it serves (PRD §4): The Builder Checking the Graph, steps 2 and 3; The Owner Organizing Their Graph, step 3; The Owner Who Is Not a Developer, step 2.

## User-facing description

As an instance's owner or one of its admins, I want to read a concept's properties, its core nodes and its relationships, each in a table of its own, so that I can check the fields its elements can have, the nodes that define it, and how its graphs join them, without writing a query.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. "The owner's instance" is the PRD's term for the owner's own instance. A check figure comes from that instance, read on 2026-12-10 with read-only calls (Planning evidence of `tapestry-explorer-read` #3, and below). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **Six tabs.** Given a concept's page, then the tabs read "Overview", "Elements", "Sets", "Properties", "Core nodes" and "Relationships" (X177). Each new tab has its own address by the rules of `tapestry-explorer-read` #3, and opening that address again opens the same concept on the same tab (B24). On "Overview", "{n} properties" (X94, W6) becomes a link that opens the Properties tab. Its count equals the total of that table and the number in the concept's row of the Concepts table (D7).
- [ ] **Properties.** Given a concept's "Properties" tab (B9), then the table shows the caption "The fields an element of the concept **{concept}** can have, each as a property node." (CP5) and the headings "Field name", "JSON type", "Required", "Parent property" and "Takes its values from" (X116). It lists every property node that the graph joins under the primary property, to any depth, the primary property included, each once, whoever wrote it (D2). "Field name" reads the property node's name. "JSON type" reads the plain word, then the stored word in mono: "text (string)", "number (number)", "whole number (integer)", "yes or no (boolean)", "list (array)", "group (object)" or "null (null)" (X117). "Required" reads "Yes" or "No" (X118). "Parent property" names the node the property sits under: the JSON Schema node for the primary property. "Takes its values from" names the concept whose elements give the property its values, as a link to that concept's page, or reads "No concept" (X118). Field names and parent names stand as plain text until queue story 12 builds their pages. The table sorts, filters and pages by story 2's rules (B4). With more than 10 rows the box "Filter these properties by field name" (X79) shows. The total reads "{n} properties" or "1 property" (X94, W6) on one page. Check figures: custom nip lists 5 rows: its primary property, then name and slug as "text (string)" and "Yes", description as "text (string)" and "No", and kinds as "list (array)" and "No", each with "No concept". physics glossary entry lists 16 rows and shows the filter box. Its relatedTerms takes its values from physics glossary entry, definedBy from ruling, project from project, and firstWrittenIn from physics manuscript.
- [ ] **The notes under Properties.** Given a concept whose JSON Schema names fields in the concept's own section that have no property node, then the note "The JSON Schema of the concept **{concept}** also names {n} fields that have no property node: {names}." (X119) stands under the table, with the names in the order of the stored JSON Schema, and the count of properties leaves them out (open question 22). Given a concept whose only property node is its primary property, then "The concept **{concept}** has one property node, its primary property. No property sits under it." (X120) stands under the table. Check figures: dog lists one row, its primary property, whose parent reads "JSON schema for the concept of dogs" and which reads "No concept". Under the table stand X120 and "The JSON Schema of the concept **dog** also names 3 fields that have no property node: slug, breed, name.".
- [ ] **Core nodes.** Given a concept's "Core nodes" tab (B31), then the table shows the caption "The eight nodes that define the concept itself." (CP6) and the headings "Role", "Name" and "Labels" (X122), and eight rows in this order: concept header, superset, JSON Schema, primary property, set of properties, property tree graph, concept graph, core nodes graph. "Labels" reads the node's labels in the graph, in mono, from A to Z, separated by commas. Each name stands as plain text until the story that builds its page makes it a link: queue story 4 for the concept header opened as a word, and queue story 12 for the other seven. The rows keep this order: the table has no sort button, no filter box and no pager. The total reads "8 nodes" (L20). A concept with no JSON Schema reads "JSON Schema · Not set" (X123) in that row, with no labels (B33). Check figures: dog lists its eight core nodes in that order, from dog to "core nodes graph for the concept of dogs", and reads "8 nodes". The row of "core nodes graph for the concept of dogs" reads "ListItem, NostrEvent, TapestryNode".
- [ ] **Relationships.** Given a concept's "Relationships" tab (B8), then the table shows the caption "The relationships that the graphs of the concept **{concept}** list, and those along its class thread." (CP7) and the headings "From", "Relationship type", "To" and "Listed by" (X112). It lists one row for each relationship that the concept's own graphs list (its property tree graph, concept graph, core nodes graph, and any further graph that its core nodes graph names), and one for each relationship along its class thread, to any depth: from the concept header to its superset, from a set to each set under it, and from a set to each element in it (D42, D43). A relationship that two places list is one row. "Listed by" names each graph that lists the row, in the order "the concept graph", "the core nodes graph", "the property tree graph", separated by commas, and reads "the class thread" for a row that no graph lists (X113). Names in "From" and "To" stand as plain text until the stories that build their pages make them links, and the relationship type stands as plain text until queue story 13 builds the relationship's page. The table sorts, filters and pages by story 2's rules, and each column sorts by the words its cells read. With more than 10 rows the box "Filter these relationships by the name at either end" (X79) shows, and it keeps a row when the name in "From" or in "To" holds the typed text, with case ignored. The total reads "{n} relationships" or "1 relationship" (L20) on one page, and counts the rows of the chosen types. Check figure: dog's IS_THE_CONCEPT_FOR, from dog to "superset for the concept of dogs", reads "the concept graph, the core nodes graph". Its IS_A_PROPERTY_OF, from "primary property for the concept of dogs" to "JSON schema for the concept of dogs", reads "the property tree graph". Six more read "the core nodes graph".
- [ ] **The type filter.** Given the Relationships table, then a row of buttons stands above it, one for each relationship type the table holds, in name order from A to Z, each with its type and its count, as in "HAS_ELEMENT 1". Each counts that type's rows in the whole table, whatever the filter box holds. Several can be on at once, and each button tells assistive technology whether it is pressed. The table opens with every type on except HAS_ELEMENT, beside the line "The Elements tab lists the HAS_ELEMENT relationships, one for each element in a set." (X114). Pressing a type's button turns it on or off and returns the table to page 1. The address carries the chosen types when they differ from those the table opens with, and opening that address again shows the same types (B24). When the chosen types leave no row, the table reads "No relationship of the chosen types." (X115), and the buttons stay. Check figures: dog opens on 8 rows and "8 relationships". Pressing HAS_ELEMENT adds the row from "superset for the concept of dogs" to Rover, which reads "the class thread", and the total reads "9 relationships".
- [ ] **Designed states.** Given each part this story adds, while the Explorer reads, when the read fails, and with nothing to show, then it shows its designed state (B34), in Light and in Dark. A table's first read shows a caption over still skeleton rows: "Reading the properties of the concept **{concept}**…", "Reading the core nodes of the concept **{concept}**…" or "Reading the relationships of the concept **{concept}**…" (X85). The type buttons wait for that read. A failed first read shows "The Explorer could not read {name}." (X43) in the table's card with "Try again", as in "The Explorer could not read the relationships of the concept **{concept}**.". "Try again" repeats the failed read alone, and the rest of the page stays. A table that already shows rows behaves as story 2 built it (X77, X35). A filter that matches nothing reads "No property here has “{text}” in its name." (X80), or "No relationship here has “{text}” in the name at either end." (X81) on the Relationships table, with "Clear the filter".

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:property` and `39998:<SBA>:primary-property`: property and primary property. The rows of the Properties table and the count of properties.
- `39998:<SBA>:json-schema`: JSON Schema. The parent of the primary property, the source of the note X119, and a row of Core nodes.
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:properties-set`, `39998:<SBA>:property-tree-graph`, `39998:<SBA>:concept-graph` and `39998:<SBA>:core-nodes-graph`: the other core nodes. The three graphs also list the rows of the Relationships table (D42).
- `39998:<SBA>:set` and `39998:<SBA>:class-thread`: the Relationships table follows the class thread to any depth (D43).
- `39998:<SBA>:relationship-type`: the types of the type filter.

The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3).
- The page, its tab row, its addresses and its first three tabs: `tapestry-explorer-read` #3.
- Each node's name as a link: queue story 4 (the concept header and each element opened as a word), queue story 12 (a set, a property, a JSON Schema node and a graph node) and queue story 15 (a node that is not a word). Each relationship type as a link to its page: queue story 13. Each of those stories makes the links in this story's tables.
- The tab "Pictures", with the Property tree: `tapestry-explorer-search-tapestries` #6 (queue story 24).
- The marks in "Elements", and the Elements table and words of a concept with no JSON Schema (X110, TL4): queue stories 5 and 6.
- "Preview" and the list panel, the hints, the failure panel P15, and the rest of the narrow window and the keyboard rules: `tapestry-explorer-finish` #1 to #4 (queue stories 25 to 28).

## Open questions

**Settled at planning.** On 2026-12-10 the owner chose the Product Owner's recommendation on the split of queue story 3, on names whose page a later story builds (plain text until that story ships), and on the check figures. `tapestry-explorer-read` #3 records each.

**The Product Owner's calls where the guides are silent.** The owner accepted each on 2026-12-10:

- "Field name" reads the property node's name, as R3-DogProperties draws the primary property.
- "Parent property" names the JSON Schema node for the primary property.
- The fields of X119 are those in the concept's own section of its JSON Schema, at any depth. dog's JSON Schema also holds the section of the concept **word**, whose fields do not count here.
- The Core nodes table keeps its fixed order, with no sort button, filter box or pager. Labels read from A to Z.
- "Listed by" names every graph that lists a row, in X113's order, and reads "the class thread" only for a row that no graph lists. R3-DogRelationships reads "one or two of X113".
- A relationship that a graph lists and the graph does not hold is no row.
- The type buttons stand in name order. Each reads its type and its count. The counts ignore the filter box, as story 2's filter choices do.
- The address carries the chosen types only when they differ from the opening set.
- The total line counts the rows of the chosen types, so dog reads "8 relationships" as it opens.

**Engineering's, decided at Architecture:**

- **Open question 1, the reads.** The page needs paged reads of the property nodes under the primary property to any depth, with type, required, parent and the concept their values come from; of the eight core nodes by role, with labels; and of the relationships the concept's graphs list and its class thread runs along, with "Listed by" and a count for each type. `graph list-relationships` reads one node at a time. Each new operation moves `docs/GRAPH_OPERATIONS_CATALOG.md`, its count pins and `docs/STACK.md`.
- **Cases the owner's instance does not show.** A core node role that the graph holds twice or not at all (other than the JSON Schema), a property node with no stored type, a concept with no primary property, and a JSON Schema the Explorer cannot read for X119. The Architect brings back each case the reads find, with a choice that shows no false sentence.

**The owner's, standing as drawn until answered.** The story follows each as drawn. A different answer changes the criterion named.

- **Open question 56, the owner's review of the canvas.** At that review the owner can overturn any design call this story rests on: 5 (Relationships opens without HAS_ELEMENT), 15 (property nodes only, with the note), 27, 28, 30, 46 (the column "Listed by"), 82 and 90. Engineering keeps the drawings in the repository at the named version that follows that review (D12).
- **Open question 22, what the Properties table lists and counts (design call 15).** As drawn, property nodes only, with the other fields in the note X119. Criteria: Properties, the notes.
- **Open question 6, point of view.** Every list reads from everyone's point of view (design call 27). Criteria: Properties, Relationships.

## Planning evidence

On 2026-12-10, with the reads that `tapestry-explorer-read` #3 records, the Product Owner read dog's three graphs with `graph describe-node`, and dog's header, primary property and superset with `graph list-relationships`, each with `pov=everyone`. Nothing was written.

- **Graphs.** dog's core nodes graph lists 7 relationships. Its concept graph lists IS_THE_CONCEPT_FOR from dog to its superset, which the core nodes graph also lists. Its property tree graph lists IS_A_PROPERTY_OF from the primary property to the JSON Schema node. That makes 8 rows, and every one of them stands in the graph.
- **Class thread.** dog's superset holds Rover and no set, so HAS_ELEMENT adds one row: 9 in all.
- **Properties.** `graph list-concepts` counts 1 property for dog, 5 for custom nip and 16 for physics glossary entry. dog's JSON Schema holds a section for the concept **word** and one for dog, and dog's section names slug, breed and name with no property node.
- **Core nodes.** dog has one node in each of the eight roles. Its core nodes graph carries the labels ListItem, NostrEvent and TapestryNode.

## Evidence

**On staging (2026-12-11).** The story merged into staging as `8678bd3b9` (TapestryProtocol/tapestry#381) at 17:41:05 UTC, with `--match-head-commit`. CI had passed on the PR's head, `66676c9cd`, both parts. The safe-to-merge check answered unsafe nine times with `NEXT_FIRE_WITHIN_BUFFER`, then safe at 17:41:01. Deploy run 48839000730 succeeded in 1 min 36 s. The smoke test passed signed out:

- staging served a new bundle that holds the three tables' captions and headings;
- the served API document gained exactly `graph list-properties`, `graph list-core-nodes` and `graph list-concept-relationships`, 257 paths before and 260 after, and lost none;
- the three reads answered 401 to a signed-out caller, as `owner-and-admins` asks;
- a concept's Relationships tab showed the sign-in prompt with no console error;
- the neighboring pages answered 200, and the neighboring reads 401 signed out.

A first run of the smoke script stopped at Tier 2 on a quoting error in the script itself, and a fixed run passed. No one has opened the three tabs there as the owner or an admin yet. On the owner's yes, one read-only SSH session then called the three reads on staging's Neo4j 5.26.10, for seven concepts. All 40 calls answered 200, and the answers agreed with each other (ADR 0004, Measured, "On staging"). The records are in the main checkout's `tmp/explorer-4/staging/`.

**On production (2026-12-11).** The promotion, TapestryProtocol/tapestry#383, was cut at `8678bd3b9`, staging's head after this story's merge, whose deploy was smoke-tested. Its bundle held 34 merged PRs: this story's #381 and 33 more. CI passed both parts, and it merged at 18:07:06 UTC as `c8abc3d80`, with `--match-head-commit`, after a safe verdict on the first check (18:07:01). Deploy run 48843797733 succeeded in 1 min 59 s. The smoke test was clean on all five tiers, signed out:

- production served the bundle staging serves, with the three tables' captions and headings;
- the served API document gained the three reads and two paths from other bundled PRs, 255 paths before and 260 after, and lost none;
- the three reads answered 401 to a signed-out caller;
- a concept's Properties tab showed the sign-in prompt with no console error;
- the neighboring pages answered 200, and the neighboring reads 401 signed out.

No one has opened the three tabs on production as the owner or an admin, and none of the three reads ran on production's Neo4j. The records are in the main checkout's `tmp/explorer-4/production/`.

**Signed in (2026-12-11, after the records).** The owner then opened the three tabs signed in and saw each one's data.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md`
- Test plan: `engineering-team/stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md`
- Review: [engineering-team/reviews/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md](../../reviews/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md) (rounds 1 to 3)

## Deviations

These are the build's own small calls, each logged at Implementation. No test changed at Implementation.

- **`required` is yes when any source says yes.** A parent's piece, the parent's JSON `property.required` list, or the node's own flag. This settles the test plan's first "Left to review" item.
- **`description` follows Decision 1's whole chain.** The piece, then the JSON's `property.description`, then the tag, even when a piece stands. `describe-concept` stops at the piece.
- **`schemaFields` links the walk's nodes by `elementId`,** where Decision 1 says "parents' keys". A path can pass through a node with no key or no `Property` label. Only a keyed property node stands for a field. That walk is `propertiesWalk(rels, 'p')`, which asks no label of its end (review round 1, Blocking 2).
- **Two headers point to one start of values.** `valuesFrom` names the first by name, then by tapestryKey.
- **`list-properties` runs one statement more than Decision 1 lists:** `headersByKey`, to read the concept's key (`oKey`).
- **A HAS_ELEMENT the point of view leaves out still stands as a row when a graph lists it,** with `classThread` false. `leftOut` counts only those that make no row.
- **`list-concept-relationships` finds further graphs by uuid with its own statement.** `_scope.js`'s `nodesNamed` drops event nodes that have no `created_at`.
- **The listed-entries check names its entry fields `fromAddress` and `toAddress`,** so no field is named `from`.
- **`useReadAll` also returns `data`, the last page's answer.** Properties reads `schemaFields` from it, and Core nodes reads `missing`.
- **`useTableView` takes an optional `settle(view)`.** Relationships passes `settleTypes` once its rows show.
- **The type buttons and X114 stand in their own row above the filter box's row,** with the existing button styles. X114 and X115 show for a table whose spec has `typeOf`. X81 shows for a spec with `matches`.
- **`withView` drops `type` parameters only for a table with types,** so no other table's address changes.
- **A Relationships table with no row at all reads X115.** The ADR leaves this case open. A concept with a superset always has a row.
- **Relationship types, labels and stored type words stand in `code` with the existing `mono` class.**
- **`openingTypes` sorts from A to Z without case.** Chosen types keep code-point order, as the plan sets, and two lists of types compare as sets.
- **An empty cell has no sort value, so it sorts last** (a row with no type, no `required` or no parents), by story 2's rule.
- **A node with no name (X84) sorts two ways.** "Field name", "From" and "To" put it last, by story 2's rule for a name. "Parent property" sorts it by the words "no name of its own", as Decision 6 reads the cell.
- **At the merge of staging, the local read of a property node's parents is `parentsRead`,** and the loops sweep calls `list-concept-relationships` (ADR 0004 Amendment 1, ruled by the owner). Staging's sweep took the name `parentsOf` for a class-thread walk, and it could not see this story's walk through `setsWalk`.
