# Design Guide: Tapestry Explorer · the words

**Slug:** tapestry-explorer
**Date:** 2026-12-09

> Every word the Explorer says. This is the words file of the Tapestry Explorer design guide, and it binds during engineering review with that guide. It honors the product team's language guardrails.
> Screens: [round 3 on the design canvas](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#page-round3), and for the picture "Concept headers only" the clickable page [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html)

Contents: 1 What this file is · 2 The language rules · 3 The terms · 4 Fixed sentences, by family · 5 The strings table · 6 Words outside the string families · 7 Samples and inferred values · 8 Wording calls.

## 1. What this file is

The Tapestry Explorer is a page that only reads. An instance's owner and its admins browse the knowledge graph in the instance's Neo4j database with it. No screen creates, edits or deletes anything.

This file holds every word the Explorer says: each label, sentence, caption, button and accessible name. A builder takes each word from this file and invents none. Some strings serve a state that no screen draws, such as L16 and L17 for an empty Concepts table and an empty Nodes table. A builder who needs a word that this file lacks gets it from the product team.

The design guide says how each screen looks and behaves. This file says what each screen says. The two files share their ids. The design guide defines the page types P1 to P15, the behaviors B1 to B35 and the visual decisions V1 to V25. This file defines every string id. Eleven string ids hold words that have no row in a table of strings: W1, W2, W3, W5, W6 and W7, and B1, B13, B24, B27 and B34. A B id has the number of the behavior of the design guide that holds its words. Section 1.1 lists all eleven, each with the section where its words stand.

The product team writes a style guide for the Explorer in its next phase, beside the requirements document. That style guide takes the Explorer's voice from section 2 of this file. Where the two differ, the style guide says so.

### 1.1 How the ids work

Every string has an id. A builder cites a string by its id. A story and a review can name the same id.

| Family | What it holds | Ids | Section |
|---|---|---|---|
| T | a term, with its sentence and its example | T1 to T53, T2a to T2d, T-none | 3 |
| K | a kind line, with the title and the sentence that follow it | K1 to K29 | 4.1 |
| RS | a reason sentence for a mark | RS1 to RS11 | 4.2 |
| RL | a line under a reason | RL1 to RL6 | 4.2 |
| RA | the wording in Advanced | RA1 to RA15 | 4.3 |
| TL | a tier line | TL1 to TL9 | 4.4 |
| RT | a sentence the Explorer builds by rule for a relationship type | RT1 to RT17 | 4.5 |
| NW | a sentence for a node that is not a word | NW1 to NW10 | 4.6 |
| CP | the caption of a table | CP1 to CP9 | 4.7 |
| AN | an accessible name | AN1 to AN11 | 4.8 |
| X | every other string | X1 to X268, X270 to X278, X280 to X303, X304, X305 | 5 |
| AT | the words of a word's tab "Graphical View", which draws its Atoms | AT1 to AT15 | 5.24 |
| HA | the words of the two Health Audit tabs: the whole graph's, with a placeholder for a tapestry's (HA1 to HA10), a concept's (HA11 to HA25), the whole graph's "JSON Schemas and Property Trees" (HA26 to HA36), its "Overview" (HA37 to HA39, HA56), its "Node Status" (HA40 to HA55), and its "Node Reduction" (HA57 to HA74) | HA1 to HA74 | 5.16, 5.23, 5.25, 5.26, 5.27, 5.28 |
| CH | a string of Phase 2, when the Explorer changes the graph | CH1 to CH158; CH159 and CH160 (a set's toasts, story 9); CH161 to CH195 (a concept's properties, story 18, whose "Change {property}" moved from CH160 to CH195 when story 9 took CH160) and CH200 to CH219 with CH310 (a property's values from a concept, story 16; CH219 and CH310 by the owner's decision 3 on ADR 0016), from the ranges CH160 to CH199 and CH200 to CH219 kept for those stories; CH220 to CH244, with CH245 to CH249 kept free, for placing a word in a concept and taking it out (Loom A12.7, story 19 of the change epic); CH250 to CH258 (story 20 of the change epic, editing a word, which holds CH250 to CH264) and CH265 to CH277 (story 17, a new field from a word, which holds CH265 to CH279); CH280 to CH303 for renaming and deleting a concept (Loom A12.13), with CH304 to CH309 set aside for that task; CH320 to CH358 for firmware safety and firmware's own items (Loom A12.15.c and A12.15.d; CH354 to CH358 from story 4's addition of 2026-12-21), with CH359 set aside for them; CH360 to CH369 for making a word's Atoms (story 2 of the epic `node-reduction-verdict`); CH400 to CH453 for a concept's sets workspace (Loom A12.16.c, for the stories A12.16.d to A12.16.g), from the range CH400 to CH499 that the epic A12.16 keeps; CH455, beside CH49, for a name that other words' fields still use (graph-operations-first-slice story 136). CH311 to CH319 and CH370 to CH399 stay free | 4.9 |
| L | thirty more strings, numbered on their own: sixteen accessible names; eight titles, labels and captions; three for a table with no row, two of them each a title and a body; the row of a word's concept with no sets; the counts of one page with their nouns; and the label button with no count. Each stands in the table of its kind | L1 to L30 | 4.8 and 5 |
| W | words that stand in the text of a section, with no row in a table of strings | W1, W2, W3, W5, W6, W7 | 2.8, 3.3, 3.4, 4.1, 4.2, 4.6 |
| B | words that a behavior of the design guide holds, with no row in a table of strings. A B id has the number of that behavior | B1, B13, B24, B27, B34 | 6.1, 6.2, 6.3, 6.5, 6.6 |

- A row can hold a small group of labels that sit together. A builder then cites the id and the label, as in X16 "Hide list".
- An id that stands alone in a cell means the string of that id. For example, the row K5 holds T2 alone in its last cell, so the sentence under the title of K5 is the string T2.
- A table's last column says what fills each slot of a string, and it can add a real example.

The W and B ids, one by one:

| Id | Words | Where they stand | Section |
|---|---|---|---|
| W1 | "How the Explorer tells a word" | the title of the block under T2 in the terms panel, in a later phase (PRD D58) | 3.3 |
| W2 | "Seen from" | the term button of the switch on a word's page; plain text until the hints' later phase (PRD D58) | 3.4 |
| W3 | "Passes" · "Fails" · "Could not be checked" | the word inside each of the three marks | 4.2 |
| W5 | "the whole graph" · "the tapestry {tapestry}" | the two values of {graph} in K25, X53, X57 and X58. The first also fills {name} in X189 | 4.1 |
| W6 | "1 set" · "1 property" · "1 element" | a count of one with its noun, the singular forms of X94 | 2.8 |
| W7 | the five worked-out names: "json tag node of {name}" · "{type} tag node of {name}" · "{operation} · {date}" · "person {8 characters}…" · "placeholder for {name}" | the name of a node with no name of its own, with the caption X84 | 4.6 |
| B1 | the entries of the account menu, top to bottom | the menu under the account button | 6.3 |
| B13 | "Search “{words}”" | the last step of the trail of the results page | 6.2 |
| B24 | the eight forms of address, each with its one mono line and what it opens | the sheet R3-Addresses | 6.6 |
| B27 | the twelve plain meanings of the stored labels | the label buttons of the Nodes table, as the value of {meaning} in X170 | 6.1 |
| B34 | "Clear the filter" · "the counts" | the button under a filter that matches nothing; the value of {name} in X43 on the strip over the Concepts table | 6.5 and X43 |

The canvas's own table of strings names X213 to X240 a second time, as Y1 to Y28, in the same order: Y1 is X213 and Y28 is X240. Each Y id holds the same words as its X id. No screen cites a Y id, and a builder cites the X id.

Three ids retired on 2026-12-10, when the owner decided that a node no concept reaches is not a word (PRD D53): K7, TL5 and X132. Their rows stay, marked retired, and a builder cites none of them. This file keeps two more retired ids, AN12 and AN13, out of its tables. L24 and L25 hold their two accessible names, because new strings take L ids. No string holds AN12 or AN13, and a builder cites neither.

### 1.2 How to read a string

- In a table, a string stands in straight double quotes. The screen shows what stands between the quotes.
- A fill slot stands in braces, as in {concept}. The Explorer fills the slot when it shows the string.
- A concept's name in bold stands in semibold on the screen. In the source of this file two stars mark the name on each side. The screen shows no star.
- Inside a string, “ and ” are quotation marks that the screen shows, and … is one character.
- A middle dot between two quoted strings separates them: "Show list" · "Hide list" is two strings. A middle dot inside the quotes belongs to the string.
- The Explorer sets five kinds of text in mono, a typewriter face in which every character has the same width: a key, a stored label, a relationship type as stored, a field path and stored JSON. The strings do not mark this. The design guide says which face and size.

### 1.3 Real values, samples and the public canvas

The examples come from the owner's instance. A saved read is one answer that the product team fetched from the owner's instance and kept. "Real" marks a value that a saved read of that instance gives. "(sample)" marks a value that no saved read gives. "(inferred)" marks a value that the product team worked out from saved reads. Section 7 lists every sample and every inferred value in this file.

The design canvas is public, so its screens keep four privacy rules.

- The instance's web address on every screen is the sample home.tapestry.example.
- A screen cuts a key to 8 characters and "…". One declared sample tapestryKey shows whole, on four screens: [R3-AdvancedNeo4j](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-AdvancedNeo4j), [R3-NotFound](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NotFound), [R3-SearchKey](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchKey) and the first line of [R3-Addresses](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Addresses). That one key stands for different nodes on different screens.
- No screen shows a person's name. Where stored text held the owner's first name, the canvas shows "[the owner]".
- No screen shows the key of the instance's assistant. Where a document needs that key inside an address, it writes `<SBA>`.

This file holds no real key, cut or whole. Where an example needs a key, it shows the first 8 characters of the declared sample key and "…".

## 2. The language rules

These rules bind the Explorer's own voice: every string in this file and every string a later change adds.

### 2.1 The brief's terms, exact

Labels use the terms of the owner's brief exactly: Node, Relationship, Word, Concept, element, set, superset, property, core nodes, concept header, JSON Schema, Validation node, Graph, tapestry, brain, and Tier 1, Tier 2 and Tier 3 with "generic", "schema-driven" and "custom".

A person who has never met these terms must get through each step. Section 3 says how the Explorer explains each term. The first version explains a term only by the kind line and the sentence under the title, because the terms panel and the hints wait for a later phase (PRD D58).

The style guide of the Second Brain product bars some of these terms. That ban stays with that product. The Explorer uses the terms.

### 2.2 The owner's storage terms, exact

Labels and sentences use the owner's storage terms exactly: tapestryValue, Tapestry LMDB, tapestryKey, json tag node, Tapestry JSON.

Advanced shows three places that can hold a word's JSON: the json tag node, tapestryValue, and the Tapestry JSON, which sits in the Tapestry LMDB under the node's tapestryKey.

- "json tag node" always carries the word "node". No string writes "json tag" alone.
- No string calls any of the three places a "copy", a "built copy", a "cache" or a "blob".
- "Copy" is a button only: "Copy key" and "Copy link". No string uses "copy" as a noun, except as the next point says.
- A sentence outside Advanced that has to say a node's Tapestry JSON is missing, or is behind the graph, calls it the Explorer's "prepared copy", or "its copy". It names no Tapestry LMDB, Tapestry JSON or build (ADR `tapestry-explorer-finish/0006`). These are RS4, RS5, RL1, CH258 and the two sentences of the preview panel.

### 2.3 Plain language everywhere else

- Active voice with a named actor. The Explorer is the actor of its own work: "The Explorer could not read the graph."
- The three marks and "Not set" are fixed terms, so the rule on voice leaves them alone. A state label with no verb may stand: "Built", "Never built", "Copied".
- Short sentences. One fact to a sentence where the fact is new to the reader.
- No sentence has the shape "X, not Y" or "not X but Y".
- No exclamation mark. No em dash and no en dash. A range takes "to".
- No stacked hedges, no superlatives and no gendered pronoun.
- A string that holds "is", "are" or "was" followed by "by" needs a second reading. That shape is a sign of the passive voice.
- The kind lines K21 to K24, K27, K28 and K29 keep the clause "which is not a word".

### 2.4 Key, field, property, section

- "Key" always says whose key it is. "tapestryKey" is a node's key. "Public key" names an author or a signed-in reader. "Concept key" is the name of a concept's section in a word's JSON.
- "Field" is a name in a word's JSON. "Property" is the property node. "Section" is a named block at the top of a word's JSON.
- No string uses "part" for anything inside a word's JSON. The block title X146 uses "part" for a node's place in a concept, which is another sense.

### 2.5 A concept's name against a term

Set, superset, property, relationship, graph, concept header, json schema and tapestry are terms. Each is also the name of a concept on the owner's instance. These rules keep the two apart.

- A concept's name is semibold and follows "the concept" in a sentence: "the concept **set**". A term is plain: "a set".
- No sentence makes a possessive from a concept's name. It reads "the JSON Schema of the concept **dog**".
- Kind lines, column headings and the head of the list panel keep the short form "of **dog**".
- A name from the graph is the link where the reader can open it.
- A page names a JSON Schema node by its real name where it shows the node. A sentence the Explorer builds names it "the JSON Schema of the concept **{concept}**".

### 2.6 Two names for one node

The Core nodes table labels a concept's validation node "JSON Schema". A word's page lists its checks under "Validation nodes". The first names the node's role in the concept. The second names its job for a word. In the Main picture the node's caption reads "JSON Schema · validation node". The Core nodes table uses the eight role names of T10 as written.

### 2.7 Capitals

- Sentence case everywhere in the Explorer's own words. A term is lower case inside a sentence.
- JSON Schema, Tier 1, Tier 2, Tier 3, Neo4j, Tapestry JSON and Tapestry LMDB keep their capitals. tapestryKey and tapestryValue keep their spelling.
- The account menu's own entries keep the product's spelling (section 6.3).

### 2.8 Counts, totals, dates and numbers

- A count carries its noun: "98 concepts", "1 element", "1 set", "1 property". The counts of one are the string W6. On a concept's overview each count is a link to its table.
- A table of one page shows its count with its noun on the total line. X94 gives "11 elements", and L20 gives the other nouns, as in "3 concepts", "8 nodes", "8 relationships" or "3 fields".
- A page of a total reads X72. A filtered total reads X73, as in "12 of 98 concepts". A filtered total over 25 reads X74.
- Thousands take a comma: "29,320". No string uses a slash form. No dash stands between numbers.
- A concept's names read as one row: the label "Names" and the value "dog (singular) · dogs (plural)". The same row serves the overview, the preview and Tier 1 of a concept header. Tier 1 of any other word shows "Name" and "Description".
- A date reads "8 Dec 2026, 20:14 UTC". Inside a sentence the day alone reads "16 Nov 2026". All times are UTC.
- A raw timestamp in Advanced shows the stored number and the readable date beside it.
- Where a read gives a number as a pair of two numbers, Advanced shows the one number the pair stands for.
- No string gives a character count. No string speaks of versions of the Explorer.

### 2.9 Nothing there

- A field with no value shows "Not set" (X83).
- A list with no rows shows its own nothing-to-show words. Section 5 holds each.
- A node with no name shows a worked-out name with the caption "no name of its own" (X84). Section 4.6 holds the names.
- "You are here" (X20) marks the current row of the list panel only.

### 2.10 Failures

- A failure has a title, one sentence on what happened and one on what to do.
- A failure of one part sits in that part. The rest of the page stays readable.
- A failure panel offers "Try again" (X33).
- A mark that has not arrived never reads "Could not be checked".
- Dark shows the same states with the same words.

### 2.11 Text read from the graph

The rules above bind the Explorer's own words only. The Explorer shows text read from the graph as stored. A stored label, a relationship type and a word type show as stored too.

## 3. The terms

### 3.1 How the Explorer explains a term

**The panel and the hints wait for a later phase (PRD D58).** The first version shows the kind line and the sentence under the title (1 below), and builds no hint and no panel. The terms table in 3.2 is a draft that binds nothing. When the later phase comes, each instance's terms live in its own graph, as elements of a concept, and not in this file.

The brief's terms stand in labels, exactly. The Explorer explains each term in the panel, and on the pages in up to two more ways.

1. **The kind line and the sentence under the title** say on every page what the thing is (section 4.1).
2. **A hint.** A term with a hint is a button that shows the term with a dotted underline. Pressing it or pointing at it opens the hint. Esc closes it. The hint holds the term's sentence from the table below, then "Example: " (X19) and the example where the row has one. Proposed on 2026-12-30: a column heading that sorts is one button, and holds no hint. The screen [R3-Hint](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Hint) shows one hint open.
3. **The panel.** The top bar link X4 opens the panel "Glossary of terms". The panel lists every row of the table below, in the table's order. Its first line is X7. The screen [R3-Terms](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Terms) shows the panel open.

Hints stand on these labels:

- every column heading that is a term;
- "Seen from";
- "Validation nodes";
- the tier name in a tier line;
- the three marks in the filter of the Elements table;
- "Word types, from this word's own JSON";
- "tapestryKey";
- the names of the three places in Advanced;
- "Author on record";
- "In by".

A label outside this list carries no hint. The panel still explains its term. The name of a kind at the head of the graph picker's right pane is a plain heading with no hint (B3).

### 3.2 The terms table

Each sentence agrees with the domain document and the owner's answers. The panel shows the rows in this order: T1 to T32, then T52 and T53, then T33 to T51.

| Id | Term | Sentence | Example from the owner's instance |
|---|---|---|---|
| T1 | Node | "One thing the graph stores, with one or more labels and a set of properties. Every word is a node, and some nodes are not words." | "Rover is a node. So is each of its tag nodes." |
| T2 | Word | "A node whose data is expected to be JSON." | "Rover" |
| T3 | Concept | "A category of words." | "dog" |
| T4 | Element | "A word that is an element of a concept." | "Rover is an element of the concept **dog**." |
| T5 | Set | "A named group of a concept's elements. A set can sit inside another set." | "established physics glossary entries" |
| T6 | Superset | "The set that holds every element of a concept." | "superset for the concept of dogs" |
| T7 | Property | "A node that stands for one field of a concept's elements." | "reportsTo, a property of the concept **grok bot**" |
| T8 | Primary property | "The root of a concept's properties." | "primary property for the concept of dogs" |
| T9 | Concept header | "The node a concept starts from. It carries the concept's names and its description." | "The concept header of the concept **dog**." |
| T10 | Core nodes | "The eight nodes that define a concept itself: its concept header, superset, JSON Schema, primary property, set of properties, property tree graph, concept graph and core nodes graph." | "The eight core nodes of the concept **dog**." |
| T11 | JSON Schema | "The rules a concept sets for its elements: which fields each must have, and in what form." | "JSON schema for the concept of dogs requires a slug and a name." |
| T12 | Validation node | "Something the Explorer checks a word against. Today every validation node is a JSON Schema." | "The Explorer checks Rover against JSON schema for the concept of dogs." |
| T13 | Passes | "The word holds everything the JSON Schema requires, in the form the JSON Schema asks." | "Rover passes JSON schema for the concept of dogs." |
| T14 | Fails | "The word lacks something the JSON Schema requires, or holds it in another form. A reason says which." | "concept graph for the concept of dogs fails the JSON Schema of the concept **graph**." |
| T15 | Could not be checked | "The Explorer could not check the word. Either the word holds no JSON document, or the Explorer cannot read its JSON, or the Explorer cannot use the JSON Schema." | "The 22 elements of the concept **relationship** hold no JSON document." |
| T16 | Sits under | "A concept sits under another when its superset sits inside a set of the other. Every element of the first is then an element of the second. Another way to say it: the first is a subset of the second." | "The concept **tapestry** sits under the concept **graph**, and that one sits under the concept **word**." |
| T17 | Outside the concept word | "A concept that does not sit under the concept **word**, directly or through other concepts." | "dog" |
| T18 | Directly in | "A word is directly in a set when a HAS_ELEMENT relationship runs from the set to the word." | "Rover is directly in superset for the concept of dogs." |
| T19 | Seen from | "A word can be an element of several concepts. Each concept can have its own section in the word's JSON. “Seen from” says which concept's section, JSON Schema and mark the page shows." | "Decentralized Lists, seen from the concept **custom nip**." |
| T20 | Word types | "The concepts a word's own JSON names as its concepts. The graph decides which concepts a word is an element of, and the two can differ." | "Rover's own JSON lists the word types word, dog and goldenRetriever. The graph joins Rover to the concept **dog** only." |
| T21 | Section | "A named block at the top of a word's JSON. One section is about the word itself. Each concept the word is an element of can have one more, named by its concept key." | "Rover's JSON holds the sections word and dog." |
| T22 | Field | "A name inside a section, with its value." | "breed, in the section dog of Rover." |
| T23 | Concept key | "The name of a concept's section in a word's JSON." | "dog" |
| T24 | Takes its values from | "A property takes its values from a concept when an ENUMERATES relationship runs from that concept's superset to the property. Each value should then be a link to one element of that concept." | "reportsTo takes its values from the concept **grok bot**." |
| T25 | Link by key | "A pointer from a word to another node of this graph, written with that node's tapestryKey." | "Each value of relatedTerms in a physics glossary entry." |
| T26 | Tier 1, generic | "A page that shows a word's name and description. It works for every word." | "The concept header of the concept **physics glossary entry**, seen from the concept **word**." |
| T27 | Tier 2, schema-driven | "A page that shows the fields a JSON Schema names. A word gets it when it passes that JSON Schema." | "Rover, seen from the concept **dog**." |
| T28 | Tier 3, custom | "A page made for one concept." | T-none |
| T29 | Graph | "A named part of the whole graph. A graph is a word whose JSON lists nodes and relationships." | "concept graph for the concept of dogs" |
| T30 | Whole graph | "Everything this instance's graph holds." | no example |
| T31 | Tapestry | "A group of concepts woven together." | "physics" |
| T32 | Brain | "Like a tapestry, with stricter rules." | T-none |
| T52 | One concept's own graph | "A graph that belongs to one concept: its concept graph, its core nodes graph or its property tree graph." | "concept graph for the concept of dogs" |
| T53 | Other | "A graph that is not a tapestry, a brain or one concept's own graph." | T-none |
| T33 | Relationship | "A typed link from one node to another." | "superset for the concept of dogs HAS_ELEMENT Rover" |
| T34 | Relationship type | "A kind of relationship, written as the graph stores it." | "HAS_ELEMENT" |
| T35 | Class thread | "The path from a concept header to its superset, down through its sets, to its elements." | "dog, then superset for the concept of dogs, then Rover." |
| T36 | Label | "A type the graph stores on a node. A label says where the node came from or which role it has in a concept." | "ListItem" |
| T37 | Tag node | "One piece of a node's record, kept as a small node of its own: a type and a value. A tag node is not a word." | "json tag node of Rover" |
| T38 | Change entry | "The record of one change that a graph operation made. A change entry is not a word." | "graph update-node · 8 Dec 2026, 20:14 UTC" (sample) |
| T39 | Person node | "A node that stands for one public key. A person node is not a word." | "person {8 characters}…" (sample key) |
| T40 | Placeholder | "A node that stands for a node this graph does not hold. A placeholder is not a word." | "placeholder for rabbit breed" |
| T41 | tapestryKey | "The key every node carries. It never changes, and it names the node on this instance only." | "The tapestryKey of Rover starts 0a1b2c3d…" (sample key) |
| T42 | Public key | "The key that names an author or a signed-in reader. The Explorer shows its first 8 characters." | no example |
| T43 | json tag node | "A tag node of type json, joined to a word. It holds the word's JSON as text." | "json tag node of Rover" |
| T44 | tapestryValue | "A Neo4j property on a node. It can hold the node's own content. Today it holds the node's name where it holds anything." | "The tapestryValue of Decentralized Lists holds its name." |
| T45 | Tapestry JSON | "The JSON that building writes for a word. It sits in the Tapestry LMDB under the word's tapestryKey." | T-none |
| T46 | Tapestry LMDB | "A store beside the graph. Building writes a word's Tapestry JSON there." | "The Tapestry LMDB of this instance holds no Tapestry JSON today." |
| T47 | Building | "Building a word writes its Tapestry JSON. Building adds what the product works out from the graph, such as graphContext." | "JSON schema for the concept of dogs carries the build date 16 Nov 2026." |
| T48 | Advanced | "A node as the graph stores it: its Neo4j properties and, for a word, the three places that can hold its JSON." | no example |
| T49 | Neo4j properties | "The raw values the graph stores on a node." | no example |
| T50 | Instance | "One installation of the product, with its own graph and its own web address." | "home.tapestry.example" (sample) |
| T51 | Owner and admin | "The people who may open the Explorer on an instance. An instance has one owner, and the owner names its admins." | no example |

T-none: "None in this graph yet."

How to read the last column:

- A row with "no example" shows no "Example:" line.
- A row with T-none has no example on the owner's instance today. The panel shows the string T-none in the example's place. The same holds for any term that the graph in view gives no example for.
- The panel's examples are plain text.

Notes on single rows:

- T16 uses "subset of" as the owner's own word. The table cells of the Concepts table use "Under" and "Outside" (X88 to X92).
- T32 leaves out "planned". The graph picker reads X61.
- T47 names no person and no tool as the builder. A node's build date is all the Explorer reads.
- T52 and T53 stand after T32, with the other kinds of graph. They stand in the terms panel. The graph picker's right pane shows the kind's name as a plain heading with no hint.
- T38, T39, T41 and T50 hold samples. The example of T41 shows the first 8 characters of the declared sample key, because this file holds no real key. R3-Terms shows the same 8 characters, as every other screen that shows Rover's key does.

### 3.3 What a word is

**The owner's rule.** The owner's answer, as the domain document records it: "A node is a word if and only if the data represented by that node is expected to be JSON (as opposed to an image file, video file, csv document, markdown file, etc)." The design works from its short form: a node is a word if and only if its data is expected to be JSON. T2 says the same in the panel.

**The Explorer's reading.** The rule speaks of what a node's data is expected to be. The Explorer has to read that from the graph. The product team reads the rule as the four lines below. The owner decided the third line on 2026-12-10 (PRD D53), and confirmed the rest of this reading on 2026-12-11 (PRD D57).

- An element of a concept is a word when the concept's validation node is a JSON Schema. Today that holds for every concept.
- An element of a concept whose elements are files is not a word. The owner's instance holds none.
- A header, a set or an item that no concept reaches is not a word. It is a node outside every concept (K27).
- A tag node, a change entry, a person node and a placeholder are not words.

Under T2 the panel holds a short block with the title "How the Explorer tells a word" (W1). The block states the reading in plain words, as the Explorer's own.

| Id | Words |
|---|---|
| T2a | "An element of a concept is a word when that concept checks its elements with a JSON Schema. Today every concept does." |
| T2b | "A concept header, a set or an item that no concept reaches is not a word. Nothing says what its data should be." |
| T2c | "A tag node, a change entry, a person node and a placeholder are not words." |
| T2d | "A node that stands for a file, such as an image, is not a word. This graph holds none yet." |

Section 8 lists this reading among the wording calls.

### 3.4 "Seen from"

The owner's brief says "embedded in" and "switch the embedding". This design says "Seen from" in the brief's place. The brief's own list of terms does not hold "embedded", and a newcomer does not know the word. The owner kept "Seen from" on 2026-12-11 (PRD D57).

No screen shows two labels. With one concept the page reads X125. With several, the switch is a menu button with the label X124. The term button "Seen from" in the switch is the string W2.

## 4. Fixed sentences, by family

### 4.1 Kind lines (K)

Every page opens with a kind line, the title, and one sentence under the title. The kind line names the term and says what the thing is or where it belongs. The sentence explains the term in plain words, and it comes from the terms table. The kind line does not change with the switch. Search results use the same kind lines.

A concept's name in a kind line is semibold and keeps the short form "of **dog**".

| Id | Page or node | Kind line | Title | Sentence under the title |
|---|---|---|---|---|
| K1 | the whole graph: Concepts, Nodes, Picture, Health Audit | "**Whole graph** · everything this instance holds" | "Whole graph" | none. The table's caption follows (CP1 or CP2) |
| K2 | a tapestry as the graph in view | "**{name}** · a tapestry, a group of concepts woven together" | the tapestry's name | its description (B32) |
| K3 | a concept | "Concept · a category of words" | the concept's name | none |
| K4 | a concept header with no superset in this graph | "Concept · a concept header with no superset in this graph" | the header's name | X100 |
| K5 | a word that is an element of one concept | "Word · an element of **{concept}**" | the word's name | T2 |
| K6 | a word that is an element of several concepts | "Word · an element of {n} concepts" | the word's name | T2 |
| K7 | retired: a node that no concept reaches is not a word (PRD D53). K27 serves it | none | none | none |
| K8 | a concept header, opened as a word | "Word · concept header of **{concept}** · the node the concept starts from" | the header's name | T9 |
| K9 | a superset | "Word · superset of **{concept}** · the set that holds every element of the concept" | the superset's name | T6 |
| K10 | a set | "Word · set of **{concept}** · a named group of its elements" | the set's name | T5 |
| K11 | a JSON Schema node | "Word · JSON Schema of **{concept}** · the rules its elements must meet" | the node's name | T11 |
| K12 | a primary property | "Word · primary property of **{concept}** · the root of its properties" | the node's name | T8 |
| K13 | a property | "Word · property of **{concept}** · a field its elements can have" | the field name | T7 |
| K14 | a set of properties | "Word · set of properties of **{concept}**" | the node's name | "A node named for the properties of a concept." |
| K15 | a property tree graph | "Word · property tree graph of **{concept}**" | the node's name | "The graph of a concept's properties." |
| K16 | a concept graph | "Word · concept graph of **{concept}**" | the node's name | "The graph of a concept's class thread." |
| K17 | a core nodes graph | "Word · core nodes graph of **{concept}**" | the node's name | "The graph of a concept's eight core nodes and what joins them." |
| K18 | a tapestry, opened as a word | "Word · a tapestry" | the tapestry's name | T31 |
| K19 | the record of a relationship | "Word · record of a relationship" | the record's name | "A word that names a relationship type and the two nodes the relationship joins." |
| K20 | a relationship | "Relationship · a typed link from one node to another" | the type as stored | the RT sentence where a rule gives one (section 4.5) |
| K21 | a tag node | "Node · a tag node, which is not a word" | the worked-out name (section 4.6) | NW1, and NW2 for a json tag node |
| K22 | a change entry | "Node · a change entry, which is not a word" | the worked-out name | NW3 |
| K23 | a person node | "Node · a person node, which is not a word" | the worked-out name | NW4 |
| K24 | a placeholder | "Node · a placeholder, which is not a word" | the worked-out name | NW5 |
| K25 | the results page | "Search · {graph}" | X52 | none |
| K26 | Advanced | the node's own kind line | the node's name | X196; X301 on "Node reduction" |
| K27 | a node outside every concept: a header, a set or an item that no concept reaches | "Node · a node outside every concept, which is not a word" | the node's name | NW8 |
| K28 | an Atom | "Node · an Atom, which is not a word" | "No name of its own" (X84) | NW9 |
| K29 | a tapestry value that is no word | "Node · a tapestry value, which is not a word" | its value | NW10 |

- {graph} in K25 reads "the whole graph" or "the tapestry {tapestry}" (W5).
- A refusal, the not-found state and a failure of the whole page have no kind line. Section 5 holds their words.
- K8 to K13 carry a plain clause after the role. K14 to K17 carry the role alone, and the sentence under the title explains it.
- K8 to K17 name the concept the node is a part of. The switch on those pages names the concept the word is seen from (B25). The two differ.
- The sentences in the last column of K3, K14 to K17 and K19 have no id of their own. A builder cites each by its K id.

### 4.2 The three marks (RS, RL)

**Names.** The marks read "Passes", "Fails" and "Could not be checked" (W3). The owner chose three marks: pass, fail and could not be checked. The forms "Passes" and "Fails" are this design's. Each mark is a pill with a shape and its word. Nothing else on a screen is a pill. The sheet [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks) shows all three.

**The rule that turns a finding into a reason sentence.** The check returns findings. A mark judges the word's Tapestry JSON in the Tapestry LMDB alone, whole (PRD D59). Where the Tapestry LMDB holds no Tapestry JSON for the word, the mark is "Fails" with RS4 or RS5 alone, chosen by the node's build date. Otherwise the Explorer shows one sentence for each finding, in the order the check returns them. The findings on the word types that go with a "must contain" finding fold into one sentence, wherever they stand in that order.

| The finding says | The Explorer shows |
|---|---|
| "is required", for a name at the top of the word's JSON, graphContext included | RS3 |
| "is required", for a name inside a section | RS2 |
| "must be equal to constant" or "must be one of", apart from the findings that the next row folds in | RS6 |
| "must contain at least 1 valid item" on the word types, with the findings on single items before or after it | one sentence, RS7 |
| only that the JSON must match a "then" branch | nothing: the Explorer never shows it alone |
| anything else | RS8, with the product's own words in mono under "Show details" |

**Every reason sentence.** RS6 and RS7 have two forms each. The row gives both, and it says when the second form serves.

| Id | Mark | Sentence | Fill slots and source |
|---|---|---|---|
| RS1 | Passes | "It holds everything this JSON Schema requires, in the form the JSON Schema asks." | none |
| RS2 | Fails | "The field {path} is missing." | {path}: the field path in mono. Real: "The field graph.graphType is missing." for concept graph for the concept of dogs against the JSON Schema of the concept **graph**. |
| RS3 | Fails | "The section {name} is missing." | {name}: the section's name in mono |
| RS4 | Fails | "This word is saved in the graph. The Explorer's prepared copy of it is missing, so its details cannot be shown or checked here. That does not mean the word is wrong." | shown when the Tapestry LMDB holds no Tapestry JSON for the word and the node carries no build date (PRD D59) |
| RS5 | Fails | "This word is saved in the graph. The Explorer's copy of it, last prepared on {date}, is missing, so its details cannot be shown or checked here. That does not mean the word is wrong." | {date}: the build date, as "16 Nov 2026". Shown when the Tapestry LMDB holds no Tapestry JSON for the word and the node carries a build date (PRD D59) |
| RS6 | Fails | "{path} must be {value}. It holds {what it holds}." · for a field that holds a list: "{path} must be the one value {value}. It holds a list: {items}." | The second form serves a JSON Schema that asks for one value where the word holds a list. Real, both of the second form: "word.wordTypes must be the one value “conceptHeader”. It holds a list: “word” and “conceptHeader”." for the concept header of **physics glossary entry**, against the JSON Schema of the concept **word**. "word.wordTypes must be the one value “word”. It holds a list: “word”." for tapestry protocol, against the same JSON Schema |
| RS7 | Fails | "Its word types do not say it is a {kind}." · when the word passes the JSON Schema of the concept that the constant names: "The JSON Schema of the concept **{concept}** asks for “{constant}” among this word's word types. They hold {what they hold}." | {kind}: the constant in plain lower-case words. {concept}: the concept of the check. Real, first form: JSON schema for the concept of dogs against the JSON Schema of the concept **validation tool**: "Its word types do not say it is a validation tool." Real, second form: tapestry protocol passes the JSON Schema of the concept **tapestry**. Against the JSON Schema of the concept **graph** it reads "The JSON Schema of the concept **graph** asks for “tapestry” among this word's word types. They hold “word”." Each sentence is an inference (sample). |
| RS8 | Fails | "The JSON Schema reports a finding that the Explorer has no sentence for." | followed by the button "Show details" |
| RS9 | Could not be checked | "This word holds no JSON document." | none. Shown for a relationship record that holds no JSON document: on the word page since tapestry-explorer-connections #7, and as the first row's reason on Advanced's tab "Node reduction" (node-reduction #1). Any other word with no Tapestry JSON fails with RS4 or RS5 (PRD D59) |
| RS10 | Could not be checked | "The Explorer cannot read its JSON." | none |
| RS11 | Could not be checked | "The Explorer cannot use this JSON Schema." | none |

**The lines under a mark.** One line sits under a reason where the reader may ask what to do.

| Id | Under | Line |
|---|---|---|
| RL1 | RS4 and RS5 | "The Explorer may still be preparing the copy, for example just after an install." |
| RL2 | RS6 on the word types, wherever the check is against the concept **word** and the Explorer can tell that the instance's JSON Schema of the concept **word** is older than firmware's: under the title, and in the row of the concept **word** in the card "Validation nodes". Where the Explorer cannot tell, RL6 serves. The owner chose these words on 2026-12-11 (PRD D57). | "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it." |
| RL3 | RS9 | "This is not a fault in the word. The Explorer had nothing it could check." |
| RL4 | RS10 | "The Explorer could not check this word. Advanced shows its JSON as stored." |
| RL5 | RS11 | "The fault is in the JSON Schema. The Explorer can check no word against it." |
| RL6 | RS2, RS3, RS7 and RS8, and RS6 where RL2 does not serve | "The check only reads. It changes no word." |

- No line reads "Nothing is lost." Each reason has a line of its own, RL1 to RL6, so no single line stands under every fail. At its step "Meeting a failing mark", the approved journey "The Owner Who Is Not a Developer" expects a plain statement of whether anything is lost. So section 8 lists this call.
- No screen names a remedy or a cause under RL2.
- RL3 is true for a word with no JSON document only. So RS10 and RS11 have lines of their own, RL4 and RL5.
- RL6 serves every reason of a fail that has no other line. It tells a reader that the Explorer asks nothing of the reader.
- A line that serves several reasons of one row shows once, under the last of them.

**Where reasons and lines stand.**

- In the Elements table a Fails shows its first reason under the mark, then X106 when there are more. A Fails cell carries no line. A Could not be checked shows its reason and its line under the mark. A Passes shows no reason until the reader opens the row. Opening a row shows every reason, and RS1 for a pass.
- On the word's page the card "Validation nodes" shows every reason and its line for each row.
- When a word fails the concept it is seen from, that mark, its first reason and the reason's line also sit under the title (B10).

### 4.3 The wording in Advanced (RA)

Advanced judges each place alone. So a reason there names the place, and it never names the word's building.

| Id | Where | Words |
|---|---|---|
| RA1 | above the cards | "The Explorer checks each place on its own. The word's page shows one mark for the word." |
| RA2 | what a place holds, label then value | "Holds · JSON" · "Holds · text that is not JSON" · "Holds · nothing" |
| RA3 | under tapestryValue when it equals the node's name | "Today it holds this node's name." |
| RA4 | a json tag node that lacks graphContext, mark Fails | "graphContext is missing." |
| RA5 | a place that holds text that is not JSON, once, in place of the marks | "Could not be checked. This place holds text that is not JSON." |
| RA6 | a place that holds nothing, once, in place of the marks | "Could not be checked. This place holds nothing." |
| RA7 | the json tag node, where it is | "In Neo4j: a tag node of type json, joined to this node." |
| RA8 | tapestryValue, where it is | "In Neo4j: this node's tapestryValue property, as stringified JSON." |
| RA9 | the Tapestry JSON, where it is | "In the Tapestry LMDB, under this node's tapestryKey." |
| RA10 | the Tapestry JSON, build line, it holds JSON | "Built {date}." |
| RA11 | the Tapestry JSON, build line, a build date and nothing held | "Built {date}. The Tapestry LMDB holds no Tapestry JSON for this node now." |
| RA12 | the Tapestry JSON, build line, no build date | "Never built." |
| RA13 | the card "Compared", one line for each pair | "Compared · strictly equal" · "Compared · different, 1 difference" · "Compared · different, {n} differences" |
| RA14 | the card "Compared", fewer than two places hold JSON | "Compared · nothing to compare" then "Only one place holds JSON." or "No place holds JSON." |
| RA15 | the card "Compared", when the Tapestry JSON is in a pair that differs | "The Tapestry JSON holds what building adds, such as graphContext. The json tag node does not." under the pair with the json tag node · "The Tapestry JSON holds what building adds, such as graphContext. The {place} does not." under any other pair, with {place} the other place of the pair |

- No line reads "Not valid JSON". Nothing is red but a Fails mark and a failure panel.
- A place that holds JSON gets RS2, RS3, RS6, RS7 and RS8 as on the word's page. For graphContext it gets RA4, with no line about building.
- RA10 and RA11 write {date} in full, as "16 Nov 2026, 07:23 UTC".
- No sentence judges a difference.

### 4.4 Tier lines (TL)

The tier line is a quiet row of its own over the fields card. It names the tier and the reason. The tier name carries a hint (T26 to T28).

| Id | When | Line |
|---|---|---|
| TL1 | the word passes the JSON Schema of the concept it is seen from | "Tier 2, schema-driven · the fields that the JSON Schema of the concept **{concept}** names" |
| TL2 | the word fails it | "Tier 1, generic · name and description, because this word fails the JSON Schema of the concept **{concept}**" |
| TL3 | the mark is Could not be checked | "Tier 1, generic · name and description, because the Explorer could not check this word" |
| TL4 | the concept has no JSON Schema (sample, B33) | "Tier 1, generic · name and description, because the concept **{concept}** has no JSON Schema" |
| TL5 | retired: a node that no concept reaches is not a word (PRD D53) | none |
| TL6 | the mark has not arrived | "Working out which view to show…" |
| TL7 | the check did not run | "Tier 1, generic · the check did not run" |
| TL8 | a Tier 3 view exists and shows | "Tier 3, custom · a page made for the concept **{concept}**" with the button "Show Tier 2" |
| TL9 | a Tier 3 view exists and the reader chose Tier 2 | TL1 with the button "Show Tier 3" |

- In TL2 "this word" may name the role where the word is a part of a concept, as in "because this concept header fails the JSON Schema of the concept **word**".
- Under a Tier 1 fields card the link X128 points to Advanced.
- No Tier 3 view exists. The sheet R3-Marks shows TL1, TL2 and TL8 once, and TL8 there is a specimen. No screen shows a Tier 3 page.
- Tier 3 views belong to a later phase of the roadmap. So no page of the first version shows TL8, TL9 or the buttons "Show Tier 2" and "Show Tier 3". The first version uses TL1 to TL7.
- A relationship's page has no tier line (B18).

### 4.5 Sentences built by rule for a relationship type (RT)

A relationship type shows as the graph stores it, in mono capitals. A plain sentence built by rule stands beside or under it where a rule exists. Each rule is true by construction. Any other type shows no sentence. A tapestry's own list can store a type under another name. Tables and sentences show the graph's type.

| Id | Relationship type, and its direction | Sentence |
|---|---|---|
| RT1 | ENUMERATES, from a superset to a property | "{property} is set to take its values from the concept **{concept}**." |
| RT2 | ENUMERATES, from a superset to a JSON Schema node | "An ENUMERATES relationship runs from the superset of the concept **{B}** to the JSON Schema of the concept **{A}**." |
| RT3 | IS_A_SUPERSET_OF, from set A to set B | "{set B} sits inside {set A}." |
| RT4 | HAS_ELEMENT, from a set to a node | "{node} is directly in {set}." |
| RT5 | IS_THE_CONCEPT_FOR, from a concept header to its superset | "{superset} is the superset of the concept **{concept}**." |
| RT6 | IS_THE_JSON_SCHEMA_FOR, from a node to a concept header | "{node} is the JSON Schema of the concept **{concept}**." |
| RT7 | IS_THE_PRIMARY_PROPERTY_FOR, from a node to a concept header | "{node} is the primary property of the concept **{concept}**." |
| RT8 | IS_THE_PROPERTIES_SET_FOR, from a node to a concept header | "{node} is the set of properties of the concept **{concept}**." |
| RT9 | IS_THE_PROPERTY_TREE_GRAPH_FOR, from a node to a concept header | "{node} is the property tree graph of the concept **{concept}**." |
| RT10 | IS_THE_CONCEPT_GRAPH_FOR, from a node to a concept header | "{node} is the concept graph of the concept **{concept}**." |
| RT11 | IS_THE_CORE_GRAPH_FOR, from a node to a concept header | "{node} is the core nodes graph of the concept **{concept}**." |
| RT12 | IS_A_PROPERTY_OF, from a property to its parent | "{property} sits under {parent} in the property tree." |
| RT13 | a JSON Schema's summary, on the JSON Schema node's page | "In the section {concept key}, it requires {n} fields: {names}. It names {m} more: {names}." |
| RT14 | SUBSUMES, from concept A to concept B: a line of the picture "Concept headers only", which the Explorer works out when read | "Every element of {b} is an element of {a}." |
| RT15 | HAS_INSTANCE, from concept A to concept B, worked out the same way | "{b} is an element of {a}." |
| RT16 | PROVIDES_VALUES_FOR, from concept A to concept B, worked out the same way, where A's superset ENUMERATES at least one property of B | "The elements of {a} are the allowed values of {n} properties of {b}." · "The elements of {a} are the allowed values of 1 property of {b}." |
| RT17 | PROVIDES_VALUES_FOR, where A's superset ENUMERATES the JSON Schema node of B and no property of B | "The superset of {a} enumerates the JSON Schema of {b}." |

- RT1 stays true when a value is no link. Real: "reportsTo is set to take its values from the concept **grok bot**."
- RT2 says only what the graph holds. No sentence says that the JSON Schema takes its values from the concept. In both real cases the JSON Schema holds a fixed list of its own (B17).
- RT13, real: "In the section dog, it requires 2 fields: slug and name. It names 1 more: breed."
- RT14 to RT17 serve only the lines of the picture "Concept headers only" (design guide B22). The picture reads no stored relationship of these three types. It works out each line from the graph, and these sentences with it (PRD D63). {a} and {b} are the names of the two concepts, A and B.
- RT14, real: "Every element of irish setter is an element of dog." RT15, real: "irish setter is an element of dog breed." RT16, real: "The elements of grok bot are the allowed values of 1 property of memory fact."
- {n} in RT16 counts the properties of B that A's superset ENUMERATES. An ENUMERATES to the JSON Schema node of B adds nothing to it. With no property, RT17 stands instead.
- RT17 says only what the graph holds, as RT2 does. No sentence says that the JSON Schema takes its values from the concept (PRD D75). Real: "The superset of dog breed enumerates the JSON Schema of dog." On 2026-12-19 five lines took it: concept header to word, graph type to graph, json data type to property, relationship type to relationship, and dog breed to dog.
- RT14 to RT17 name each concept by its name alone, with no "the concept" before it and no bold. That is against rule 2.5, and the owner approved these words as drafted on 2026-12-19 (PRD D75). Each names two cards of the picture. The strings X254 to X257, X264, and the accessible names L26 and L27 do the same.
- No sentence exists for HAS_TAG, FOLLOWS, AUTHORS, CORRESPONDS_TO, REFERENCES or SOURCED_FROM.

### 4.6 Nodes that are not words (NW), and nodes with no name

A node with no name of its own shows a worked-out name, with the caption X84. The five worked-out names below are the string W7.

| Node | Worked-out name |
|---|---|
| a json tag node | "json tag node of {name}", as in "json tag node of Rover" |
| any other tag node | "{type} tag node of {name}", as in "name tag node of Rover" |
| a change entry | "{operation} · {date}", as in "graph update-node · 8 Dec 2026, 20:14 UTC" (sample) |
| a person node | "person {8 characters}…" (sample key) |
| a placeholder | "placeholder for {name}", as in "placeholder for rabbit breed" |

Each page of a node that is not a word opens with one block sentence under the title.

| Id | Node | Sentence |
|---|---|---|
| NW1 | a tag node | "This node is not a word. It is one tag of {name}: a type and a value. Nothing checks it." |
| NW2 | a json tag node, added after NW1 | "Its value is the JSON of {name}, kept as text." |
| NW3 | a change entry | "This node is not a word. It records one change made through a graph operation. Nothing checks it." |
| NW4 | a person node | "This node is not a word. It stands for one public key. Nothing checks it." |
| NW5 | a placeholder | "This node is not a word. It stands for a node this graph does not hold. Nothing checks it." |
| NW6 | a placeholder, the value of "Why it is here" | "This instance's concept header {name} points at a concept header that this graph does not hold." |
| NW7 | a person node, under "Public key" | "The Explorer does not show people's names yet." |
| NW8 | a node outside every concept | "This node is not a word. No concept reaches it, so nothing says what its data should be, and nothing checks it." |
| NW9 | an Atom | "This node is not a word. It is an Atom, which holds one field of a word." |
| NW10 | a tapestry value that is no word | "This node is not a word. It is a value that Atoms point to." |

- NW9 and NW10, with K28, K29, and X169's "Atom" and "tapestry value", are story node-reduction-verdict #2's (ADR node-reduction-verdict/0002 Decision 9), approved by the owner on 2026-12-22.
- No block sentence says that the node holds no JSON document. The json tag node of Rover holds Rover's JSON as text.
- NW6 names no author. An author shows in Advanced only.

### 4.7 One caption for each table (CP)

Each table carries one caption sentence under its title, in the brief's own words.

| Id | Table | Caption |
|---|---|---|
| CP1 | Concepts | "A concept is a category of words. Its elements are the words that belong to it." |
| CP2 | Nodes | "Every node this graph holds. Most are tag nodes, and each tag node holds one piece of another node's record." |
| CP3 | a concept's Elements | "The words that belong to the concept **{concept}**, each with the result of its check." |
| CP4 | a concept's Sets | "Named groups of the elements of the concept **{concept}**. The superset holds them all." |
| CP5 | a concept's Properties | "The fields an element of the concept **{concept}** can have, each as a property node." |
| CP6 | a concept's Core nodes | "The eight nodes that define the concept itself." |
| CP7 | a concept's Relationships | "The relationships that the graphs of the concept **{concept}** list, and those along its class thread." |
| CP8 | a word's Relationships | "The relationships that start or end at this word." |
| CP9 | a tapestry's Nodes | "What this tapestry holds, and what brings each node in." |

### 4.8 Accessible names (AN, L)

A control whose visible word repeats on a page has an accessible name with its object. A landmark, a panel, a box that scrolls and a line in a picture carry a name too. Two landmarks of one kind never share a name.

| Id | Control or part of the page | Accessible name |
|---|---|---|
| AN1 | "Preview" on a row | "Preview {name}" |
| AN2 | the disclosure triangle of a row | "Show the description of {name}" · "Hide the description of {name}" |
| AN3 | a heading that sorts | "Sort by {column}" · on the sorted column "Sort by {column}, {state}", where {state} is the order in words (X78, X243), as in "Sort by Name, A to Z" |
| AN4 | "Open" in the preview panel | "Open {name}" |
| AN5 | "Close" in the preview panel | "Close the preview" |
| AN6 | the close control of the list panel | "Close the list" |
| AN7 | "Copy key", "Copy link" | the visible words |
| AN8 | "View" and "Hide" on a stored place | "View the {place} of {name}" · "Hide the {place} of {name}" |
| AN9 | a link in text that is a link by key | "{words}: {name}", the link's own words and then the target's name, as in "World: The Loop Count" |
| AN10 | "Show details" in a failure | "Show details of this failure" |
| AN11 | the account button | X5 |
| L4 | the row of tabs, a landmark | "Tabs of {name}", where {name} is the page's title, as in "Tabs of dog" |
| L5 | "Close" in the terms panel, in a later phase (PRD D58) | "Close what the terms mean" |
| L6 | the search panel | "Search results for “{words}”", where {words} is what the reader typed |
| L7 | the box of a stored text in Advanced | "The {place} of {name}", where {place} is json tag node, tapestryValue or Tapestry JSON, and {name} is the node's name |
| L8 | the box of a picture, which scrolls | "Picture of {name}", where {name} is as in X189: "the whole graph", a tapestry or a concept |
| L10 | a dashed line between two concepts in a picture. In "Concept headers only" every line takes L26 instead | "{a} and {b} are joined through a property or a set.", where {a} and {b} are the names of the two concepts |
| L11 | the plot of a picture at "Fit all". The plot of "Concept headers only" takes L29 instead | "All {n} concepts of {name}, drawn small", where {name} is as in X189 |
| L13 | the list panel, a region | "List of the {table} of {concept}", as in "List of the Elements of custom nip" |
| L14 | the graph picker | "Choose a graph" |
| L24 | the text button X184 under a header in a picture | "{words}, {concept}", the button's words and then the header's concept, as in "Takes values from itself · 1 property, grok bot" |
| L25 | a link to a tag node in the row "Tag nodes" of Advanced | "{name} · {value}", the link's words and then the tag's value as the row draws it, cut, as in "d tag node of JSON schema for the concept of written content · written-content-schema" |
| L26 | the line target of a line in the picture "Concept headers only" | "{head}. {sentence}", where {head} is the line's X264 and {sentence} is its RT14 to RT17, as in "dog breed provides values for dog. The superset of dog breed enumerates the JSON Schema of dog." |
| L27 | a count on a card in the picture "Concept headers only" (X252, X253), a toggle button | "{name} {words}", the card's concept and then the count's words, as in "word subsumes 61 concepts" |
| L28 | the text button X258 on a card | "{words}, {concept}", the button's words and then the card's concept, as in "Has itself as an instance, concept header" |
| L29 | the plot of the picture "Concept headers only" at "Fit all" | "All {n} concept headers of {name} and their lines, drawn small", where {name} is as in X189 |
| L30 | the link of one relationship in the preview of a line of "Concept headers only" | "{type} from {from} to {to}", the type as stored and the names of its two ends, as in "ENUMERATES from superset for the concept of dog breeds to JSON schema for the concept of dogs" |

- A row with no description has no triangle.
- AN9 has one exception. Where the link's own words equal the target's name, capitals aside, the accessible name is the link's words alone. A link "the canonical-measure principle" that opens "The canonical-measure principle" reads its words once.
- The accessible name of the switch is the whole of X124, as in "Seen from: custom nip".
- The accessible name of the trail is X12.
- A solid line in a picture has no L id. Its accessible name is the RT sentence of its type (section 4.5), with the names filled in and no bold. No picture of the first version draws a solid line whose type has no RT sentence. In the picture "Concept headers only" every line, solid, dotted or dashed, takes L26.
- The visible word "Close" has one row, X194, for the preview panel. The same word stands on the close control of the list panel (AN6) and of the terms panel (L5).


### 4.9 Changing the graph (CH)

These strings belong to Phase 2, when the Explorer changes the graph (Loom block A12, design round A12.1). The design guide's section "Changing the graph: the pieces every change shares" says where each stands. The screens are on the canvas https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd. Rover, dog, breed and the keys on those screens are samples, cut to 8 characters as section 1.3 asks.

Every rule of section 2 holds. Three more hold here:

- A control that changes the graph names what it changes: "Delete Rover…", never "Delete".
- A filled button says exactly what it does, with the counts.
- A refusal's title says what did not happen, in the reader's words. The operations' own messages are written for agents and the command line, so they never appear: no design numbers ("D9"), no command names ("add-to-concept", "delete-node"). A control names what the reader can do on this page.
- Each relation takes its one strict verb, from the treatise "Tapestry from First Principles": a word **is an element of** a concept or a set, never "belongs to" or "is in". A word is a "word" (T2), and "node" stands only for what is not a word, or for a rule that covers every node (Vinney, 2026-12-14).
- Requirements are stated in the technical terms: "the JSON Schema of the concept **dog** requires", never "dog asks for" (Vinney, 2026-12-14).
- A string names the node, the concept or the field by name. "It" never stands in for a name the page already has: "Concepts Rover is an element of", "Make the description optional for dog". The rule came from Vinney's review on 2026-12-14, and it applies to X134 too.

**The controls**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH1 | head of a concept's Elements table card. Proposed on 2026-12-30: beside the tab's heading | "New element" | none |
| CH2 | head of the Concepts table card | "New concept" | none |
| CH3 | head of a word's Fields card | "Edit {name}'s fields" | {name}: the word's name. Real: Rover |
| CH4 | foot of the edit form | "Add a field to {concept}" | {concept}: the concept the page is seen from |
| CH5 | head of "Concepts {name} is an element of" | "Add {name} to a concept" | {name}: the node's name |
| CH6 | beside each concept in "Concepts {name} is an element of" | "Remove {name} from {concept}" | as above |
| CH7 | head of a concept's Properties card | "Add a property" | none |
| CH8 | head of a Relationships table card | "Add a relationship" | none |
| CH9 | end of each row of a Relationships table | "Remove". Its accessible name: "Remove {from} {type} {to}" | {type} as stored |
| CH10 | head of a concept's Sets card | "New set" | none |
| CH11 | beside the set in "Concepts {name} is an element of" | "Move {name} to another set" | {name}: the word's name |
| CH12 | right end of a concept's title row | "Rename {concept}" | {concept}: the concept's name |
| CH13 | right end of a concept's title row | "Delete {concept}…" | as above |
| CH14 | right end of a word's title row | "Delete {name}…" | {name}: the word's name |

**The form**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH15 | the form's title | "New element of {concept}" · "Editing {name}'s fields" · "New concept" | as above |
| CH16 | after the label of a required field | "· required" (in an edit, the caption "required" under the field name) | none |
| CH17 | in place of a slug input | "Its slug will be {slug}, made from the name." In an edit, after the slug: "· made from the name" | {slug} in mono |
| CH18 | under a description the concept's JSON Schema requires, in the new-element form | "The JSON Schema of the concept **{concept}** requires that each element have a description." Reworded 2026-12-15 from "The concept **{concept}** requires that each element have a description.", to state the requirement in the technical terms, as CH45 does (design guide, "A required description, made optional") | as above |
| CH19 | after CH18 on the same line; after a refusal, after the problem line CH45 under the Description input | "Make the description optional for {concept}" | as above |
| CH20 | retired 2026-12-15 | no string. The offer CH19 asks nothing first, and the sentence this question held moves into the toast CH66, after the change (design guide, "A required description, made optional", decision 10) | none |
| CH21 | under the title of an edit of another author's word | "{name} was made by {public key}. Your changes extend the JSON that {public key} published, in this graph only. Their published JSON does not change." | {public key}: its first 8 characters and "…" |
| CH22 | under the name of another author's word, in an edit | "Only {public key}, who made {name}, can rename {name}." | as CH21 |
| CH23 | label of a new field's name | "New field" | none |
| CH24 | label of a new field's choice, and its options | "Holds" · "text" · "a number" · "a date" · "yes or no". "a link by key" left on 2026-12-15 (story 17 of the change epic, owner's decision 3): nothing in a JSON Schema would tell the Explorer later that a field holds links by key, and it returns with the chooser over the whole graph (Loom A12.10) | none |
| CH25 | under a new field's row | "A new field becomes a property of the concept **{concept}**, so every element of **{concept}** can hold {field}." | {field}: the new field's name |
| CH26 | the form's filled button | "Make {name}" · "Make a new {name}" · "Save {name}" · "Make {concept}" | the name as typed, or the node's name |
| CH27 | after the filled button | "Cancel" | none |
| CH28 | under a date input | "Written like 2021-04-02." | none |
| CH29 | retired 2026-12-14 | no string. Whether a new element is signed or sent belongs to the sharing screens of a later phase (Vinney's review). | none |
| CH30 | the chooser's filter label | "Filter the choices" | none |
| CH31 | the chooser's caption | "The elements of the concept **{concept}**." | {concept}: the concept whose elements the field allows |
| CH500 | a list field's chooser button once one element is chosen (before that it reads as any chooser's) | "Choose another {concept}" | as CH31 |
| CH501 | a chosen element of a list field, but the first: the visible text; then the accessible name | "Move up" · "Move {name} up in {field}" | {name}: the element. {field}: the field's name |
| CH502 | a chosen element of a list field: the visible text; then the accessible name | "Remove" · "Remove {name} from {field}" | as CH501 |
| CH503 | the caption under a list field's name in the edit of a word's fields | "elements of {concept}, in order" | as CH31 |
| CH504 | under the name of a concept that a newer version of its weft retired | "{weft} retired this concept. What is in it stays, and nothing new goes in it." | {weft}: the weft and the version that retired it, such as dogs 2, or the weft alone when an update skipped versions |
| CH505 | beside a retired concept's name in the table of concepts | "retired" | |
| CH506 | title of a failure panel when no clear answer came (CH52), replacing CH43 and every caller title | "Not known if saved" | none |
| CH507 | control on a failure panel when no clear answer came (CH52, CH328), reloading the page without sending a write | "Reload" | none |
| CH508 | title of the firmware safety failure panel when no clear answer came (CH328) | "Not known if firmware safety changed" | none |
| CH509 | sentence on a failure panel when a dry run got no clear answer (no status, 408, 5xx other than `outcome-unknown`, network error, a body that is not a JSON object at any status but 401 and 403, or a 2xx that does not say, in words the page knows, what became of the change), under the caller's title with "Try again" (X33) | "The Explorer got no clear answer when it checked this change. Nothing was changed." | none |

**Saving and saved**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH32 | the filled button while it saves | "Saving {name}…" · "Making {name}…" | as above |
| CH33 | the toast after an edit | "**Saved.** Your change to {name} was saved." | as above |
| CH34 | after CH33 or CH35 | "See the change" | none |
| CH35 | the toast after a new element | "**Saved.** {name} was made." | as above |
| CH36 | after CH35 | "Open {name}" | as above |
| CH37 | the toast when nothing changed | "Nothing changed. {name} already has these field values." | as above |
| CH64 | the last control of the toast | "Close". Its accessible name: "Close the notice that {name} was saved" | as above |

**The name is taken**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH38 | first line of the box under Name | "This graph already has {n} {words} named {name}. Use an existing {name}, or make a new {name}." ({words}: "words" when every match is a word, "nodes" otherwise) · for one: "This graph already has a {word} named {name}. Use that {name}, or make a new {name}." | {n}: the count |
| CH39 | a row's control, for a node already in this concept | "Open this {name}" | as above |
| CH40 | a row's control, for a node in another concept | "Add this {name} to {concept}" | as above |
| CH41 | the last choice in the box, a row like the others | "A new {name}" · "Word · a new element of **{concept}** · made by you" · its control "Make a new {name}", and once chosen, in the body color: "Making a new {name}" | as above |
| CH42 | the box, when one of your own elements of this concept has the name | "You already made {name} in the concept **{concept}**. Making {name} again changes nothing." | as above |
| CH72 | the toast after "Add this {name} to {concept}" (CH40) added the node, followed by "Open {name}" (CH36), "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} is now an element of **{concept}**." | as above. Approved by the owner, 2026-12-15 (story 5 of the change epic) |

**Problems and refusals**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH43 | title of a failure panel with no words of its own | "Not saved" | none |
| CH44 | the panel over fields that need a change | an edit: "{n} fields do not fit the JSON Schema of the concept **{concept}**. Under each of those fields is what the JSON Schema requires. Change the {n} fields and save again, or save {name} now anyway and fix the {n} fields later." · a new element: "{n} fields do not fit the JSON Schema of the concept **{concept}**. Under each of those fields is what the JSON Schema requires. Change the {n} fields and make {name} again." | {n}: the count, 2 or more. For one field, CH44 takes these forms: an edit: "1 field does not fit the JSON Schema of the concept **{concept}**. Under that field is what the JSON Schema requires. Change the field and save again, or save {name} now anyway and fix the field later." · a new element: "1 field does not fit the JSON Schema of the concept **{concept}**. Under that field is what the JSON Schema requires. Change the field and make {name} again." The edit's form was worded for story 20 (owner decision 3 of ADR tapestry-explorer-change/0020, 2026-12-15); the new element's is the form ADR tapestry-explorer-change/0004 Decision 7 approved |
| CH73 | the panel over fields that need a change, when "Add this {name} to {concept}" (CH40) was refused for fields that do not fit | "{n} fields do not fit the JSON Schema of the concept **{concept}**. Under each of those fields is what the JSON Schema requires. Change the {n} fields and add {name} to **{concept}** again." · for one field: "1 field does not fit the JSON Schema of the concept **{concept}**. Under that field is what the JSON Schema requires. Change the field and add {name} to **{concept}** again." | {n}: the count. Approved by the owner, 2026-12-15 (story 5 of the change epic) |
| CH45 | under an input with a problem | "**Needs a change:** {what the JSON Schema requires}", built by rule from the failed keyword (design guide, "How the Explorer words a problem") | the operation's problem, in plain words: "the JSON Schema of the concept dog requires a date here, in the form 2021-04-02." · "golden is not one of the elements of breed. Choose an element of breed." |
| CH46 | in CH44's panel, an edit only | "Save anyway" | none |
| CH47 | `protected-concept` | title CH43 · "The owner protects the concept **{concept}**, so an admin's change to it waits for the owner. Ask the owner to make it, or to make a ruling that opens it." | as above |
| CH48 | `last-concept` (rule `node-has-a-concept`) | title "{name} is still an element of {concept}" · "{concept} is the only concept {name} is an element of, and every {kind} must be an element of at least one concept. Add {name} to another concept first, or delete {name}." Controls: "Add {name} to a concept" (CH5) · "Delete {name}…" (CH14), which opens the confirmation; the second only for the graph's own element {kind}: the term for what {name} is, "word" for a word (T2), "node" otherwise | as above |
| CH49 | `name-in-use` | title "{name} keeps its name" · "Another element of **{concept}** is already named {new name}. Choose another name." | as above |
| CH455 | `value-in-use`, for a new name | title "{name} keeps its name" · "{n} words still use the name it has now: {names}. One graph batch can rename it and change them together." · for one word: "1 word still uses the name it has now: {names}. One graph batch can rename it and change that word together." | {name}: the word's name before the edit; {n}: how many words hold the value; {names}: at most three of their names, then "and {m} more" |
| CH50 | a dry run answers `blocked` | title "{name} is not deleted" · "Each item below blocks deleting {name}, and says how to clear that block." | as above |
| CH51 | `not-own-node` | title CH43 · "{name} was made by {public key}. Only {public key} can change {name}." | as above |
| CH52 | the Explorer got no clear answer (no status, 408, 5xx other than `outcome-unknown`, network error, a body that is not a JSON object at any status but 401 and 403, or a 2xx that does not say, in words the page knows, what became of the change) | title CH506 · "The Explorer got no clear answer, so this change may or may not be saved. Reload and look before you try again." · CH507 | none |
| CH53 | the disclosure in a refusal with no words of its own (CH54) | "Show the technical details" · "Hide the technical details". It opens the refusal's code only, such as `protected-concept` | none |
| CH54 | a refusal with no words of its own | "The graph refused this change. Nothing changed. An admin of this graph can see why in its change log." | none |

A task that meets a refusal code with no row here adds its row, in the form of CH48: a title that says what did not happen, why, and what to do.

**Confirm before a delete**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH55 | the confirm card's title | "Delete {name}?" | as above |
| CH56 | over the list of what goes | "Deleting {name} also deletes:" | as above |
| CH57 | the last row past 10 | "and {n} more" | {n}: the count left |
| CH58 | under the list | "Nothing else is deleted." | none. A fixed sentence: the list above already names everything that goes (Vinney's review, 2026-12-14) |
| CH59 | the filled button | "Delete {name}" | as above |
| CH60 | after CH59 | "Keep {name}" | as above |

**A required description, made optional** (2026-12-15, story 6 of the change epic, Loom A12.5). The design guide's subsection "A required description, made optional" says where each stands. CH18 and CH19 above hold the line and the offer.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH65 | CH19 while its change goes, in the muted text color | "Making the description optional for {concept}…" | {concept}: the concept the form makes an element of. Real: dog |
| CH66 | the toast after the description is made optional, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** The JSON Schema of the concept **{concept}** no longer requires a description. Each element of **{concept}** may leave its description empty." | as above |
| CH67 | the accessible name of "Close" (CH64) in the toasts CH66 and CH68 | "Close the notice about the JSON Schema of {concept}" | as above |
| CH68 | the toast when the description was already optional (`unchanged`), followed by "Close" (CH64) alone | "Nothing changed. The JSON Schema of the concept **{concept}** already lets each element leave its description empty." | as above |
| CH69 | the title of the failure panel at the top of the form when the offer is refused. The sentence under it: CH47 for `protected-concept`, CH52 (titled CH506) when no clear answer came, CH54 for any other | "The JSON Schema of the concept **{concept}** still requires a description" | as above |
| CH70 | in CH19's place, for a concept this instance did not make | "{author} made the concept **{concept}**, so the Explorer cannot change what the JSON Schema of the concept **{concept}** requires." | {author}: who made the concept, in the words of the concept's kind line: its public key cut to 8 characters and "…", or "The instance's owner" (X201) |
| CH71 | retired 2026-12-20 | no string. Where it stood: in CH19's place, for a concept that comes with the firmware. CH332 stands there now, for the same reader, since the owner can turn firmware safety off (story 3 of the epic `firmware-safety-switch`, Loom A12.15.c; ADR firmware-safety-switch/0003 § 7) | as above |

**A concept's properties** (2026-12-15, story 18 of the change epic, Loom A12.9 part 1). Design addition for review: the owner approves these words before Architecture. The design guide's subsection "A concept's properties, and where a property's values come from" says where each stands. The Properties card also takes, as they stand, CH7, CH16, CH26's "Save {name}", CH27, CH32's "Saving {name}…", CH34, CH47, CH50's title, CH51, CH52 to CH60, CH64, CH109, and X127's "Name" and "Description" and X117's seven words and X118's "Yes" and "No" in its forms. {property} is the field name as the table writes it; {concept} is the concept whose page this is. Real: breed, owner, coat, dog.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH161 | after CH195, on each such row whose field is not marked | "Delete {property}…". Its accessible name: "Delete {property}, a property of {concept}…" | as above |
| CH162 | retired 2026-12-20 | no string. Where it stood: under the caption CP5, for a concept that comes with the firmware, where no control shows. CH335 stands there now, for the same reader, since the owner can turn firmware safety off (story 3 of the epic `firmware-safety-switch`, Loom A12.15.c; ADR firmware-safety-switch/0003 § 7) | as above |
| CH163 | under the caption CP5, for a concept this instance did not make, where no control shows | "{author} made the concept **{concept}**, so the Explorer cannot change the properties of **{concept}**." | {author}: as in CH70 |
| CH164 | under the caption CP5, when another author made the property node of a row | "{author} made the property node {property}, so the row of {property} has no controls." · for several: "Other authors made the property nodes {properties}, so the rows of {properties} have no controls." | {author}: as in CH70. {properties}: the field names, joined by "and" |
| CH165 | under the primary property's name, on a writer's table | "primary property" | none |
| CH166 | the title of the form of a new property | "New property of {concept}" | as above |
| CH167 | under the Name input of that form | "The name becomes the key of the field in the JSON of each element of **{concept}**. No change renames a property later." | as above |
| CH168 | the label of the seven radio buttons, in X117's words, in the form and the change card | "What the property holds" | none |
| CH169 | the label of the same seven, shown while "list (array)" is chosen | "What each item of the list holds" | none |
| CH170 | the label of "Yes" and "No" (X118) | "Required by the JSON Schema of **{concept}**" | as above |
| CH171 | the label of the radio buttons for where the property goes, and its options, shown only when the concept has a group (object) property | "Where the property goes" · "At the top level of **{concept}**" · "Under {group}" | {group}: a group (object) property's field name |
| CH172 | the filled button of the form of a new property; then, disabled, before a name is typed | "Add {property} to {concept}" · "Add a property to {concept}" | {property}: the name as typed |
| CH173 | CH172 while the property is added | "Adding {property} to {concept}…" | as above |
| CH174 | the toast after a property was added, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {property} is now a property of **{concept}**." | as above |
| CH175 | the toast when the property was already there (`already-exists`), followed by "Close" (CH64) | "Nothing changed. The concept **{concept}** already has the property {property}, holding what you asked." | as above |
| CH176 | the title of a row's change card | "Changing the property {property}" | as above |
| CH177 | under CH176 | "No change renames a property: the elements of **{concept}** hold their values under {property}." | as above |
| CH178 | under the type, as plain text, of a group (object) property with properties under it | "{n} properties are under {property}, so {property} stays a group (object). Delete the properties under {property} first to change what {property} holds." · for one: "1 property is under {property}, so …" | {n}: the count |
| CH179 | under the type, as plain text, of a marked field | "The graph copies {property} onto the node of each element of **{concept}**, so what {property} holds cannot change and {property} cannot be deleted. The Explorer cannot stop that copy yet." | as above |
| CH180 | the toast after a property was changed, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** The property {property} of **{concept}** was changed." | as above |
| CH181 | the toast when nothing changed (`unchanged`), followed by "Close" (CH64) | "Nothing changed. The property {property} of **{concept}** was already as you set it." | as above |
| CH182 | a row of the confirm card under CH56, one for each property the delete takes with it | "the property {name}, under {parent}" | {name}, {parent}: field names, from the dry run |
| CH183 | in the confirm card, after the list (or after CH55 when nothing is under the property), before CH58 | "{n} elements of **{concept}** hold a value at {property}. Each keeps its value, and the JSON Schema of **{concept}** no longer names {property}." · for one: "1 element of **{concept}** holds a value at {property}. That element keeps its value, and …" · for none: "No element of **{concept}** holds a value at {property}." | {n}: the dry run's count |
| CH184 | CH59 while the property is deleted | "Deleting {property}…" | as above |
| CH185 | the toast after a property was deleted, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** The property {property} was deleted from **{concept}**." | as above |
| CH186 | the toast when the property was already deleted (`already-gone`), followed by "Close" (CH64) | "Nothing changed. The property {property} was already deleted from **{concept}**." | as above |
| CH187 | after the sentence of CH174, CH180 or CH185, when elements stopped fitting | "{n} elements of **{concept}** no longer fit the JSON Schema of **{concept}**." · for one: "1 element of **{concept}** no longer fits the JSON Schema of **{concept}**." · when the operation judged only some (`beyond`): "At least {n} elements of **{concept}** no longer fit the JSON Schema of **{concept}**." | {n}: `elements.stoppedFitting.count` |
| CH188 | in the toast after CH187, before "See the change" | "Show the elements of {concept} that fail" | as above. It opens the Elements tab with the choice "Fails" pressed |
| CH189 | the title of the failure panel at the top of the form of a new property | "The property {property} was not added" | {property}: the name as typed |
| CH190 | the title of the failure panel at the top of a row's change card | "The property {property} is unchanged" | as above |
| CH191 | its sentence, for `has-properties` | "Properties are under {property}, so {property} must stay a group (object). Delete the properties under {property} first, then change what {property} holds." | as above |
| CH192 | the sentence of CH190's panel, or of the confirm card's panel (CH50's title), for `marked-field` | "The graph copies {property} onto the node of each element of **{concept}**, so {property} cannot be deleted or hold something else. The Explorer cannot stop that copy yet." | as above |
| CH193 | under the Name input of the form of a new property, for `bad-name` | "**Needs a change:** a property's name needs a letter or digit, at most 200 characters, and no control character or character that draws nothing." | none |
| CH194 | under the Name input of the form of a new property, for `name-in-use` | "**Needs a change:** the concept **{concept}** already has a property named {property} {place}, holding something else. Choose another name, or change {property} on its row." | {place}: "at the top level" · "under {group}" |
| CH195 | at the end of each row of a writer's Properties table, but the primary property's and a row whose property node another author made | "Change {property}". Its accessible name: "Change {property}, a property of {concept}", which begins with the words it shows | as above |

**Where a property's values come from** (2026-12-15, story 16 of the change epic, Loom A12.9 part 2). Design addition for review, with the block above. The same subsection of the design guide says where each stands. The chooser card also takes CH30, CH34, CH47, CH52 to CH54 and CH64 as they stand. {source} is the concept the values come from. Real: dog breed, coat color.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH200 | under "No concept" (X118) in "Takes its values from", on a row that takes a change control and whose property holds text (string) or a list of text | "Choose a concept". Its accessible name: "Choose a concept for the values of {property}, a property of {concept}" | as above |
| CH201 | under the source's link in "Takes its values from", on such a row | "Stop taking values from {source}". Its accessible name: "Stop taking values from {source} for {property}, a property of {concept}" | as above |
| CH202 | the title of the chooser card under the row | "Where the values of {property} come from" | as above |
| CH203 | the caption under the chooser's rows | "Each value of {property} will name one element of the concept you choose. The concept **word** is not here, nor any concept with no superset or with more than one." | as above |
| CH204 | CH200 while the choice goes, in the muted text color | "Taking values from {source}…" | {source}: the concept chosen |
| CH205 | CH201 while the stop goes, in the muted text color | "Stopping values from {source}…" | as above |
| CH206 | the toast after a concept was chosen (`enumerated`), followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** Each value of {property} now names an element of **{source}**." | as above |
| CH207 | the toast when it was already chosen (`already-enumerated`), followed by "Close" (CH64) | "Nothing changed. {property} already takes its values from **{source}**." | as above |
| CH208 | after CH206's sentence, when elements hold a value the link does not allow | "{n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element changed." · for one: "1 element of **{concept}** holds a value of {property} that names no element of **{source}**. No element changed." · at least, when the concept has more than 10,000 elements (`beyond`, owner decision 4 on ADR 0016): "At least {n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element changed." | {n}: the count `enumerate` reports |
| CH209 | in the toast after CH208, before "See the change" | "Open the elements of {concept}" | as above. It opens the Elements tab |
| CH210 | the toast after a stop (`unenumerated`), followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {property} no longer takes its values from **{source}**. The JSON Schema of **{concept}** alone now checks each value of {property}." | as above |
| CH211 | the toast when there was nothing to stop (`not-enumerated`), followed by "Close" (CH64) | "Nothing changed. {property} already takes its values from no concept." | as above |
| CH212 | the title of the failure panel at the top of the Properties card, when a choice is refused | "{property} does not take its values from **{source}**" | as above |
| CH213 | the same, when a stop is refused | "{property} still takes its values from **{source}**" | as above |
| CH214 | the sentence, for `refuses-references` | "The JSON Schema of **{concept}** limits {property} to values that cannot name an element: {keywords}. Take those limits off {property} first. The Explorer cannot change them yet." | {keywords}: the JSON Schema keywords the refusal names, in mono, joined by "and". Real: `enum` |
| CH215 | the sentence, for `enumerated-elsewhere` | "{property} already takes its values from **{other}**, chosen by another change while this page was open. Stop taking values from **{other}**, then choose again." | {other}: the concept the refusal names |
| CH216 | the sentence, for `not-enumerable` | "{property} holds {type}, and only text (string) or a list of text can name an element. Change what {property} holds first." | {type}: in X117's words |
| CH217 | the sentence, for `reserved-source` | "The elements of **{source}** reach nearly every node of the graph, so {property} cannot take its values from **{source}**. Choose another concept." | as above |
| CH218 | the sentence, for `no-superset` | "**{source}** has no superset, or more than one, so no one set holds the elements a value of {property} may name. Choose another concept." | as above |
| CH219 | under the type, shown as plain text in place of CH168's radio buttons, in the change card of a row whose property takes its values from a concept (owner decision 3 on ADR 0016) | "{property} takes its values from **{source}**, so it stays {type}. Stop taking values from **{source}** first to change what {property} holds." | {type}: in X117's words |
| CH310 | the sentence of CH190's panel, for `enumerated-field` (owner decision 3 on ADR 0016) | "{property} takes its values from **{source}**, chosen by another change while this page was open, so it must hold text or a list of text. Stop taking values from **{source}** first, then change what {property} holds." | {source}: the concept the refusal names |

**Relationships, sets, moving an element and deleting a node** (2026-12-15, the design addition for Loom A12.10, A12.11, A12.12 and A12.14). The design guide's subsection "Relationships, sets and moving an element" says where each stands. CH8, CH9, CH10 and CH11 above are the controls that open them. {type} is written as the graph stores it, in mono.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH74 | under the caption of a word's Relationships card, when a row of a reserved type shows no control | "Firmware and the other operations make some of these relationships, so those rows have no Move or Remove." | none |
| CH75 | the caption of the chooser over the whole graph, while its filter box is empty | "Type a name to look for it among the concepts and words of this graph." | none |
| CH76 | the last line of the chooser over the whole graph, past 10 results | "{n} more match. Type more of the name to find it." | {n}: the count past the first 10 |
| CH77 | the caption of the chooser over the whole graph, when nothing matches | "No concept or word of this graph has a name that matches {words}." | {words}: what the reader typed |
| CH78 | the title of the form of a new relationship | "New relationship of {name}" | {name}: the word whose page this is. Real: Rover |
| CH79 | the label of the two radio buttons for which way it runs | "Which way it runs" | none |
| CH80 | the first radio button | "It starts at {name}" | as above |
| CH81 | the second radio button | "It ends at {name}" | as above |
| CH82 | the button that opens the chooser of types, and its accessible name | "Choose a relationship type" | none. Once chosen, the button reads the type in mono |
| CH83 | the caption of the chooser of types | "The relationship types the graph declares, as elements of the concept **relationship type**. Firmware's own types are made by other changes, so they are not here." | none |
| CH84 | in CH82's place, when the graph declares no type the operations take, followed by "New element" (CH1) | "The graph declares no relationship type you can add. A type is an element of the concept **relationship type**, with its type in the field `alias`." | none |
| CH85 | the button that opens the chooser over the whole graph, in the form of a new relationship | "Choose the other node" | none. Once chosen, the button reads the node's name |
| CH86 | the line that says the relationship the form will add | "It adds {from} {type} {to}." | {from}, {to}: the ends' names, the word's name at its end. Real: Rover `LIVES_ON` the farm |
| CH87 | the filled button of the form of a new relationship | "Add {from} {type} {to}" | as above |
| CH88 | the toast after a relationship was added, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {from} {type} {to} was added." | as above |
| CH89 | the toast when it was already there (`already-there`), followed by "Close" (CH64) | "Nothing changed. {from} {type} {to} is already there." | as above |
| CH90 | the sentence of the failure panel of the form of a new relationship, for `unknown-node` | "{name} is no longer in the graph. Choose another node." | {name}: the node chosen as the other end |
| CH91 | "Remove" (CH9) while its change goes, in the muted text color | "Removing…" | none |
| CH92 | the toast after a relationship was removed, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {from} {type} {to} was removed." | as CH86 |
| CH93 | the toast when it was already gone (`already-gone`), followed by "Close" (CH64) | "Nothing changed. {from} {type} {to} was already gone." | as CH86 |
| CH94 | the title of the failure panel over the Relationships table, when a removal is refused | "{from} {type} {to} is still there" | as CH86 |
| CH95 | before "Remove" at the end of each row that takes a control. Its accessible name: "Move the end {other} of {from} {type} {to}" | "Move" | {other}: the row's other node |
| CH96 | the title of a row's move card | "Move the end {other} of {from} {type} {to}" | as above |
| CH97 | the button in the move card that opens the chooser over the whole graph | "Choose the node it moves to" | none. Once chosen, the button reads the node's name |
| CH98 | the line that says the relationship the move makes | "It becomes {from} {type} {to}." | {from}, {to}: the ends after the move |
| CH99 | the filled button of the move card | "Move it to {new}" | {new}: the chosen node's name |
| CH100 | the toast after a move, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {from} {type} {old} is now {from} {type} {new}." | {old}: the end it left. Written with the word's end first, whichever way it runs |
| CH101 | the title of the move card's failure panel | "{from} {type} {to} stays where it is" | as CH86 |
| CH102 | under the move card's title, when the row's relationship holds properties | "The moved relationship starts with no properties. This one holds {properties}, and they go with it." | {properties}: the property names in mono, joined by "and" |
| CH103 | the title of the form of a new set | "New set of {concept}" | {concept}: the concept whose page this is. Real: dog |
| CH104 | the label of the chooser button in the form of a new set | "Put it directly in" | none. The button reads the chosen set's name, at first the superset's |
| CH105 | the filled button of the form of a new set | "Make the set {name}" | {name}: the name typed |
| CH106 | the toast after a set was made, followed by "Open {name}" (CH36), "See the change" (CH34) and "Close" (CH64) | "**Saved.** The set {name} was made in {parent}." | {parent}: the set or superset it went in |
| CH107 | the toast when that set was already made (`already-exists`), followed by "Open {name}" (CH36) and "Close" (CH64) | "Nothing changed. {parent} already holds a set of yours named {name}." | as above |
| CH108 | under the Name input of the form of a new set, for `bad-name` | "**Needs a change:** a set's name needs a letter or digit, at most 200 characters, and no control character or character that draws nothing." | none |
| CH109 | under the Description input of the form of a new set, for `bad-description` | "**Needs a change:** a description may hold line breaks and tabs, and no other control character." | none |
| CH110 | at the end of each row of the Sets table but the superset's | "Change where {name} sits" | {name}: the row's set |
| CH111 | after CH110, on rows of this instance's own sets | "Delete {name}…" | as above |
| CH112 | the title of a row's card for where its set sits | "Where {name} sits" | as above |
| CH113 | at the right end of each set the row's set sits directly in, in that card | "Take {name} out of {parent}" | {parent}: the set or superset it sits in |
| CH114 | under that list, the button that opens the chooser | "Put {name} in another set" | as CH110 |
| CH115 | the toast after a set was put in another, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} now sits in {parent} too." | {parent}: where it went |
| CH116 | the toast after a set was taken out, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} no longer sits in {parent}." | {parent}: what it left |
| CH117 | in CH116's place, when the set now sits in no set and holds nothing, followed by "Delete {name}…" (CH111), "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} no longer sits in {parent}, and now sits in no set. Delete {name}, or put it in another set." | as above |
| CH118 | the title of the failure panel of that card | "Where {name} sits is unchanged" | as CH110 |
| CH119 | its sentence, for `not-empty` | "{parent} is the only set {name} sits in, and {name} holds {count}. Put {name} in another set first, or empty it." | {count}: what it holds, in the words of W6 and X94: "3 elements", "1 set" |
| CH120 | retired 2026-12-20 | no string. Where it stood: its sentence, for `firmware-link`. CH333 stands there now, for the same reader, since the owner can turn firmware safety off (story 3 of the epic `firmware-safety-switch`, Loom A12.15.c; ADR firmware-safety-switch/0003 § 7) | as CH113 |
| CH121 | its sentence, for `peer-link` | "{author} put {name} in {parent}, so the next read of their sets would put it back." | {author}: in the words of the kind line: a public key cut to 8 characters and "…" |
| CH122 | a row of the blocked delete card of a set, for `not-empty` | "{name} holds {count}. Move them out, or delete them, first." | as CH119 |
| CH123 | the same, for `in-use`. Two forms: for one field, then for more | "1 field takes its values from {name}, or names it. Change that field first." · "{count} fields take their values from {name}, or name it. Change those fields first." | {count}: the count `delete-set` reports |
| CH124 | the same, for `claimed` | "Another author's letter points at {name}, so the next read of their letters would bring it back." | none |
| CH125 | the same, for `still-linked`. Two forms: for one relationship, then for more | "{name} has 1 other relationship. Remove it on its Relationships tab first." · "{name} has {count} other relationships. Remove them on its Relationships tab first." | {count}: as above |
| CH126 | the toast after a set was deleted, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** The set {name} was deleted." | as CH110 |
| CH127 | the accessible name of "Move {name} to another set" (CH11) | "Move {name} out of {set} to another set" | {set}: the set it leaves |
| CH128 | the title of the move card on a word's page | "Move {name} out of {set}" | as above |
| CH129 | the button in that card that opens the chooser | "Choose the set it moves to" | none. Once chosen, the button reads the set's name |
| CH130 | the line that says the move | "{name} leaves {set} and goes directly in {to}. It stays an element of {concept}." | {to}: the set chosen; {concept}: the concept whose line this is |
| CH131 | the filled button of that card | "Move {name} to {to}" | as above |
| CH132 | the toast after a move, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} moved from {set} to {to}." | as above |
| CH133 | the toast when it was already moved (`already-moved`), followed by "Close" (CH64) | "Nothing changed. {name} is already directly in {to}." | as above |
| CH134 | the title of the failure panel of that card | "{name} stays in {set}" | as above |
| CH135 | retired 2026-12-20 | no string. Where it stood: its sentence, for `firmware-membership`. CH334 stands there now, for the same reader, since the owner can turn firmware safety off (story 3 of the epic `firmware-safety-switch`, Loom A12.15.c; ADR firmware-safety-switch/0003 § 7) | as above |
| CH136 | its sentence, for `author-claim` | "{author} put {name} in {set}, so the next read of their sets would put it back." | as CH121 |
| CH137 | the one row of the blocked delete card of a word, for `holds-elements`. Two forms: for one node, then for more | "{first} is an element of a concept through {name}. Move it out of {name} first, or delete it." · "{count} are elements of a concept through {name}, among them {first}. Move them out of {name} first, or delete them." | {count}: "3 nodes"; {first}: the one node's name, or the first two names the dry run gives, joined by "and" |
| CH138 | the toast after a word was deleted, on its concept's page, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} was deleted." | {name}: the word's name |
| CH139 | after CH138's sentence, when the word's letter stays where it was sent | "Its letter stays where it was sent, so importing that letter again would make {name} again." | as above |
| CH140 | the toast when the word was already deleted (`already-gone`), followed by "Close" (CH64) | "Nothing changed. {name} was already deleted." | as above |
| CH141 | CH87 before all three parts are chosen, disabled | "Add the relationship" | none |
| CH142 | the row of a delete confirm card that counts the tags that go | "1 tag" · "{n} tags", followed by the tags' names when the dry run gives them: "1 tag: pet" | {n}: the tag count |
| CH143 | the caption of the chooser of a concept's superset and sets (CH104, CH114, CH129) | "The sets of the concept **{concept}**, and its superset." | {concept}: the concept |
| CH159 | the toast when the set already sat in the set chosen (`already-linked`), followed by "Close" (CH64) | "Nothing changed. {name} already sits in {parent}." | as CH115 |
| CH160 | the toast when the set was already out of that set (`already-unlinked`), followed by "Close" (CH64) | "Nothing changed. {name} no longer sat in {parent}." | as CH116 |

**Editing a word, and a new field from a word** (2026-12-15, the design addition for stories 17 and 20 of the change epic, Loom A12.8). The design guide's subsection "Editing a word, and a new field from a word" says where each stands. {public key} is cut to 8 characters and "…", in mono; {concept key} is the section's name, in mono.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH250 | under the head of the Fields card, in place of "Edit {name}'s fields" (CH3), on another author's word whose section of the concept seen from only the author's letter holds | "{public key} made {name} and published the section {concept key} in {name}'s JSON. Only {public key} can change the fields in the section {concept key}." | {name}: the word's name. Real: 9a410c3d… made Rover and published the section `dog` in Rover's JSON |
| CH251 | retired 2026-12-20 | no string. Where it stood: the same place, on one of firmware's own elements whose section of the concept seen from only firmware's file holds. CH337 stands there now, for the same reader, since the owner can turn firmware safety off (story 3 of the epic `firmware-safety-switch`, Loom A12.15.c; ADR firmware-safety-switch/0003 § 7) | as above |
| CH252 | under the title of an edit of one of firmware's own elements: firmware's form of CH21 | "{name} comes with the firmware. Your changes extend the JSON that the firmware gives {name}, in this graph only. The firmware's own JSON does not change." | as above |
| CH253 | retired 2026-12-20 | no string. Where it stood: under the name of one of firmware's own elements, in an edit: firmware's form of CH22. CH338 stands there now, for the same reader, since the owner can turn firmware safety off (story 3 of the epic `firmware-safety-switch`, Loom A12.15.c; ADR firmware-safety-switch/0003 § 7) | as above |
| CH254 | under the Name input of an edit, for `bad-name` | "**Needs a change:** a word's name needs a letter or digit, at most 200 characters, and no control character or character that draws nothing." | none |
| CH255 | the caption under the field name of a field whose values come from another concept's elements, in an edit | "one of the elements of {concept}" | {concept}: the concept whose elements the field takes. Real: breed |
| CH256 | after the button of an optional field whose values come from another concept's elements, when the field holds a value | "Clear {field}" | {field}: the field's name. Real: Clear breed |
| CH257 | that button, when the field holds no value | "Choose an element of {concept}" | as CH255 |
| CH258 | in the Fields card, between its head and its table, after a save whose answer says the Explorer could not build the word (owner decision 2 of ADR tapestry-explorer-change/0020). It stays until the page reads the word again: the reader leaves the page or reloads it, changes “Seen from”, or saves again, when the line follows that save's answer | after a save that changed the word: "Your change to {name} is saved in the graph. The Explorer could not prepare its copy of {name} after the save. Until it does, this card and the mark show {name} as it was before the change. “Edit {name}'s fields” opens with the saved values." · after a save that changed nothing (CH37): "The Explorer could not prepare its copy of {name}. Until it does, this card and the mark show the copy it had, which can differ from the graph. “Edit {name}'s fields” opens with the values in the graph." | {name}: the word's name. Real: Your change to Rover is saved in the graph |
| CH265 | the label of the new field's value input, until the new field has a name; then the label is the name as typed, in mono | "Value for {name}" | {name}: the word's name |
| CH266 | the toast after a save that added a field, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {field} is now a property of the concept **{concept}**, and your change to {name} was saved." | {field}: the new field's name; {concept}: the concept seen from. Real: adopted, dog, Rover |
| CH267 | the toast when only the field was added, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {field} is now a property of the concept **{concept}**. Every element of **{concept}** can hold {field}." | as above |
| CH268 | the title of the failure panel when the field was added and the word's fields were not saved | "{name}'s fields are not saved" | as above |
| CH269 | the first sentence of that panel, before the refusal's own sentence | "{field} is now a property of the concept **{concept}**, and stays one." | as above |
| CH270 | under the "New field" input, when the form already shows a field of that name | "**Needs a change:** this form already has a field named {field}. Choose another name, or fill in {field} above." | {field}: the name as typed |
| CH271 | under the "New field" input, for `bad-name` | "**Needs a change:** a field's name needs a letter or digit, at most 200 characters, and no control character or character that draws nothing." | none |
| CH272 | under the "New field" input, for `name-in-use` | "**Needs a change:** the concept **{concept}** already has a property named {field} that holds something else. Choose another name." | as CH270 |
| CH273 | under the "New field" input, when the new field has a value and no name | "**Needs a change:** the new field needs a name." | none |
| CH274 | the sentence of the failure panel when the new field is refused, under "Not saved" (CH43) | "The new field needs a change, so nothing was saved. Under “New field” is what to change." | none |
| CH275 | under the edit form's buttons, in place of "Add a field to {concept}" (CH4), for a concept this instance did not make | "{author} made the concept **{concept}**, so the Explorer cannot add a field to the concept **{concept}**." | {author}: as in CH70 |
| CH276 | the same place, for a concept that comes with the firmware | "The concept **{concept}** comes with the firmware, so only a change to the firmware adds a field to the concept **{concept}**." | as above |
| CH277 | the accessible name of "Close" (CH64) in the toast CH267 | "Close the notice about the new field {field}" | as CH266 |

**Making a concept** (2026-12-15, story 15 of the change epic, Loom A12.6). Design addition, approved by the owner 2026-12-15. The design guide's subsection "Making a concept" says where each stands. The form of a new concept also takes, as they stand, CH2, CH15's "New concept", CH16, CH17, CH26's "Make {concept}", CH27, CH32, CH34, CH35, CH47, CH52 to CH54 and CH64, and X127's "Name" and "Description" as the labels of those two inputs. CH149 and CH150 take the place of CH39 and CH41 in the box of this form only, and CH151 the place of CH42 (decision 22 of the design guide).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH144 | the label of the Plural input in the form of a new concept | "Plural" | none. The input is not required, so the label has no CH16 |
| CH145 | under the Plural input, flush with its left edge | "Left empty, the plural will be **{plural}**." | {plural}: the name as typed with an s added, as `create-concept` makes the plural when none is given. Real: cats. Typed dogs, it reads dogss, which is the reason for the line |
| CH146 | under the Description text area of the form of a new concept, flush with its left edge | "Left empty, the description will be “{Name} is a concept.”" | {Name}: the name as `create-concept` writes it in that sentence, each word with a capital. Real: Cat, Dog House |
| CH147 | first line of the box under Name, in the form of a new concept | "This graph already has {n} concepts named {name}, in the singular or the plural. Open an existing concept, or make a new concept {name}." · for one: "This graph already has a concept named {name}, in the singular or the plural. Open that concept, or make a new concept {name}." | {n}: the count. {name}: the name as typed |
| CH148 | the line of a concept's row in that box, in the frame of a row's line, {kind} · made by {who} · {key} | {kind}: "Concept · {plural} (plural)" · {who} for a concept that comes with the firmware: "the firmware" | {plural}: that concept's own plural, which says why a plural typed matches. {who} otherwise as in the box of a new element: you, or the public key cut to 8 characters and an ellipsis. Real: Concept · dogs (plural) · made by 9a410c3d… · 0a1b2c3d… |
| CH149 | a concept row's control in that box, in CH39's place | "Open the concept {name}" | {name}: that concept's own name. Real: Open the concept dog |
| CH150 | the last choice in that box, a row like the others, in CH41's place | "A new concept {name}" · "Concept · under **word** · made by you" · its control "Make a new concept {name}", and once chosen, in the body color: "Making a new concept {name}" | {name}: the name as typed. The line says where the new concept sits, in the words of X89 |
| CH151 | the box, in CH42's place, when one of this instance's own concepts was made with the name; then, for a concept that comes with the firmware | "You already made the concept **{concept}**. Making the concept **{concept}** again changes nothing." · "The concept **{concept}** comes with the firmware. Making the concept **{concept}** again changes nothing." | {concept}: that concept's own name, as CH42 names an element by its own name. Real: dog · set |
| CH152 | the toast when `create-concept` answers `already-exists`, on that concept's page, followed by "Close" (CH64) alone: one of the first two sentences, then, when the plural or the description given differs from what that concept holds, one of the last two | "Nothing changed. You already made the concept **{concept}**." · "Nothing changed. The concept **{concept}** comes with the firmware." · "The {input} you gave was not saved: the concept **{concept}** keeps its own." · "The plural and the description you gave were not saved: the concept **{concept}** keeps its own." | {concept} as CH151. {input}: plural, or description. A name that differs only in case says nothing more: the page shows the concept's own name |
| CH153 | the accessible name of "Close" (CH64) in the toast CH152 | "Close the notice about the concept {concept}" | as above |
| CH154 | under the Name or the Plural input, for `bad-name`, built from the refusal's input and its reason | "**Needs a change:** a concept needs a name." · "**Needs a change:** the {input} of a concept needs a letter a–z or a digit 0–9: a slug keeps only those." · "**Needs a change:** the {input} of a concept has at most 200 characters. This {input} has {n}." · "**Needs a change:** the {input} holds a character that does not show on the page, which the {input} of a concept cannot hold. Type the {input} again rather than pasting." · when the Explorer cannot tell the reason: "**Needs a change:** the graph cannot use this {input} as the {input} of a concept." with CH53 | {input}: name, or plural. {n}: the count of characters. The first stands only under Name, for a name empty once trimmed |
| CH155 | under the Description text area, for `bad-description` | "**Needs a change:** the description holds a character that does not show on the page, other than a line break or a tab. Type the description again rather than pasting." | none |
| CH156 | the failure panel at the top of the form of a new concept, for `key-in-use`: its title, then its sentence, then the sentence when the Explorer cannot name the concept that has the key | "The concept {name} was not made" · "The concept **{holder}** already has the concept key {key}, which the name {name} gives too. A concept key names the section of each element's JSON and never changes, so give the new concept another name." · "Another concept of this graph already has the concept key {key}, which the name {name} gives too. A concept key names the section of each element's JSON and never changes, so give the new concept another name." | {name}: the name as typed. {holder}: the name of the concept that has the key. {key} in mono. Sample: dog house, kennel, dogHouse |
| CH157 | the same panel, for `not-installed`: CH156's title, then | "A new concept needs the concepts that come with the firmware, and this graph lacks them. Install the firmware, outside the Explorer, then make {name} again." | as above |

**Placing a word in a concept, and taking it out** (2026-12-15, the design addition for Loom A12.7, story 19 of the change epic). The design guide's subsection "Placing a word in a concept, and taking it out (A12.7)" says where each stands. CH5 and CH6 above are the controls; CH72 and CH73 (story 5) serve the add too. CH245 to CH249 stay free for this task.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH220 | the title of the add card in "Concepts {name} is an element of" | "Add {name} to another concept" | {name}: the word's name. Real: Rover |
| CH221 | under CH220, for another author's word | "{name} was made by {public key}. Adding {name} to a concept extends the JSON that {public key} published, in this graph only. Their published JSON does not change." | {public key}: its first 8 characters and "…" |
| CH222 | the visible label of the add card's concept button | "The concept" | none |
| CH223 | the add card's concept button before a concept is chosen | "Choose a concept" | none. Once chosen, the button reads the concept's name |
| CH224 | the caption of the add card's concept chooser | "The concepts {name} is not an element of yet. The concept **word**, and the concepts whose elements other changes make, are not here." | as CH220 |
| CH225 | in CH223's place, when no concept is left to choose | "{name} is already an element of every concept the Explorer can add {name} to." | as CH220 |
| CH226 | the caption of that chooser, when the filter matches nothing | "No concept in this list has a name that matches {words}." | {words}: what the reader typed |
| CH227 | the visible label of the add card's set button | "{name} goes directly in" | as CH220. The button reads the chosen set's name, at first the superset's |
| CH228 | the line that says the add, once a concept is chosen | "{name} becomes an element of **{concept}**, directly in {set}, and stays an element of **{current}**." | {concept}: the concept chosen; {set}: the set chosen; {current}: the concepts of the card's lines, **word** aside, each bold, joined by "and". Real: cat, house cats, dog |
| CH229 | the add card's filled button | "Add {name} to {concept}" · before a concept is chosen, disabled: "Add {name} to the chosen concept" | as CH228 |
| CH230 | CH229 while the add goes | "Adding {name} to {concept}…" | as CH228 |
| CH231 | over the chosen concept's fields, after a refusal for fields | "{name}'s fields for **{concept}**" | as CH228 |
| CH232 | the title of the add card's panel for `name-in-use` | "{name} was not added to {concept}" | as CH228 |
| CH233 | its sentence | "One of your own elements of **{concept}** is already named {name} ({key}), and two of your own elements of one concept cannot share a name. Open the other {name}, or choose another concept." | {key}: that element's tapestryKey, cut to 8 characters, in mono |
| CH234 | the panel's control, which opens that element | "Open the other {name}" | as CH220 |
| CH235 | the toast when the word was already an element (`already-element`), followed by "Close" (CH64) with the accessible name CH240 | "Nothing changed. {name} is already an element of **{concept}**." | as CH228 |
| CH236 | "Remove {name} from {concept}" (CH6) while its change goes, in the muted text color | "Removing {name} from {concept}…" | {concept}: the line's concept |
| CH237 | the toast after a take-out, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} is no longer an element of **{concept}**." | as CH236 |
| CH238 | after CH237's sentence, when the word held a value for that concept besides its name and slug | "The values {name} held for **{concept}** in {fields} went too. The change entry keeps them." · for one field: "The value {name} held for **{concept}** in {field} went too. The change entry keeps that value." | {fields}: the field names in mono, joined by "and". Real: breed |
| CH239 | the toast when the word was already taken out (`already-removed`), followed by "Close" (CH64) with the accessible name CH240 | "Nothing changed. {name} was already not an element of **{concept}**." | as CH236 |
| CH240 | the accessible name of "Close" (CH64) in the toasts CH235 and CH239 | "Close the notice that nothing changed for {name}" | as CH220 |
| CH241 | under the line of the only concept the word is an element of (**word** aside), in CH6's place, followed by "Add {name} to a concept" (CH5) and "Delete {name}…" (CH14) | "**{concept}** is the only concept {name} is an element of, and every {kind} must be an element of at least one concept. To take {name} out of **{concept}**, add {name} to another concept first, or delete {name}." | {kind}: as in CH48, "word" for a word. CH14 only where the title row carries it |
| CH242 | retired 2026-12-20 | no string. Where it stood: the sentence of the take-out's panel, titled with CH48's title, for `firmware-membership`. CH336 stands there now, for the same reader, since the owner can turn firmware safety off (story 3 of the epic `firmware-safety-switch`, Loom A12.15.c; ADR firmware-safety-switch/0003 § 7) | as CH236 |
| CH243 | the same, for `author-claim` | "{author}'s letter makes {name} an element of **{concept}**, so the next read of that letter would make {name} an element of **{concept}** again." | {author}: as CH121 |
| CH244 | the same, for `other-concept`, followed by "Remove {name} from {other}" (CH6) | "{name} is an element of **{concept}** through the set {set}, which the concept **{other}** reaches too. So taking {name} out of **{concept}** would take {name} out of **{other}** as well. Remove {name} from **{other}** instead, or change where {set} sits on the Sets tab of **{concept}**." | {other}: the concept the refusal names; {set}: the set it names |

**First-version strings in Phase 2.** For a reader who sees change controls, four strings take these forms.

| Id | Replaces | Exact text | Fill slots |
|---|---|---|---|
| CH61 | X7 | "The Explorer reads first. Where you may change the graph, each change sits in the card it changes." | none |
| CH62 | X97 | "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements." | real: dog |
| CH63 | X108 | "The elements of the concept **{concept}** will show here. Press “New element” to make the first one." | real: image |
| CH158 | L16's body, on the whole graph; L16's title stays | "The concepts of this graph will show here. A new concept needs the concepts that come with the firmware, so install the firmware first, outside the Explorer. Then press “New concept” to make a concept of your own." | none. Inside a tapestry no reader sees "New concept", so L16 stands for every reader there. Approved by the owner (design guide, decision 23) |

**Renaming and deleting a concept** (2026-12-15, story 11 of the change epic, Loom A12.13). Design addition for review: the owner approves these words before Architecture. The design guide's subsection "Renaming and deleting a concept (A12.13)" says where each stands. The rename form and the confirm card also take, as they stand, CH12, CH13, CH16, CH27, CH32, CH34, CH43, CH47, CH50, CH52 to CH60, CH64, CH124, CH142, X33 and X127's "Name"; and from "Making a concept" (story 15), CH144 as the Plural label, CH148 and CH149 in the name box, CH153 as the accessible name of "Close" in every toast below, and CH154 under Name or Plural for `bad-name`.

**Owner decisions of 2026-12-15 on these words** (ADR tapestry-explorer-change/0011, "Decided by the owner"). (1) A concept whose JSON holds no concept key is offered its Plural alone, with the line CH303 saying why: a new name would move its concept key and hide its elements' fields. So CH281 keeps two forms, both for a concept whose JSON holds its concept key, and its three forms for a concept whose JSON holds none are retired: no form of the rename shows them, and a builder cites none of them. (2) The forms CH293, CH295 and CH296 gave only as a rule are now strings of their own rows. The count of concepts in CH293 takes L20's "{n} concepts" and "1 concept", which already stand as strings. A row's forms are counted among its quoted strings only, so a retired form, which stands unquoted, holds no place in the count. CH304 to CH309 stay set aside for this task.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH280 | the title of the rename form, under a concept's title row | "Rename the concept {concept}" | {concept}: the concept's singular name as the page read it. Real: cat |
| CH281 | under the Plural input of the rename form, flush with its left edge, for a concept whose JSON holds its concept key: first when its slug is stored too (a slug tag, or a slug in its JSON); then when its slug is not stored, so it follows the name. A concept whose JSON holds no concept key takes CH303 instead, and no form of CH281 | "The slug {slug} and the concept key {key} stay as they are, so the elements of **{concept}** and the JSON Schema of **{concept}** go on working." · "The concept key {key} stays as it is, so the elements of **{concept}** and the JSON Schema of **{concept}** go on working. The concept **{concept}** stores no slug, so its slug {slug} follows the name: a new name gives a new slug." · retired 2026-12-15, three forms with no string: the forms for a concept whose JSON holds no concept key, before the Name differs, once it does, and with the slug too. That rename is no longer offered (owner decision 1 above); CH303 serves it | {slug}, {key} in mono. Real: cat, cat |
| CH282 | the filled button of the rename form: when the Name differs; when only the Plural differs; while neither differs, disabled. Saving, it reads CH32. In the form that offers the Plural alone (CH303), the first form never shows | "Rename {concept} to {name}" · "Change the plural of {concept} to {plural}" · "Rename {concept}" | {name}, {plural}: as typed. Real: Rename cat to barn cat |
| CH283 | first line of the name box under Name, in the rename form: for one other concept, then for more | "Another concept of this graph is named {name}, in the singular or the plural. You may still rename {concept} to {name}: the two concepts differ by their concept keys." · "{n} other concepts of this graph are named {name}, in the singular or the plural. You may still rename {concept} to {name}: the concepts differ by their concept keys." | {n}: the count. {name}: the Name as typed. Sample: pet |
| CH284 | the toast after a rename, followed by "See the change" (CH34) and "Close" (CH64): when the singular name changed, then when only the plural did | "**Saved.** The concept **{old}** is now the concept **{concept}**, plural {plural}." · "**Saved.** The plural of the concept **{concept}** is now {plural}." | {old}: the singular name before; {concept}, {plural}: the names after. Sample: cat, barn cat, barn cats |
| CH285 | after CH284's sentence, when the answer says the concept's letter now differs from the graph (`letterOutOfDate`) | "The letter already sent for **{concept}** still holds the old names, until **{concept}** is sent again." | {concept}: the new singular name |
| CH286 | the toast when the concept already held the names sent (`unchanged`), followed by "Close" (CH64) alone | "Nothing changed. The concept **{concept}** already has the names {concept} and {plural}." | as CH284 |
| CH287 | under the Plural input of the rename form, for `bad-name` on a plural empty once trimmed. CH154 holds every other `bad-name` line | "**Needs a change:** a concept needs a plural." | none |
| CH288 | under the Name input of the rename form, for `name-keyed` | "**Needs a change:** the server finds a concept named {name} by that name for its own features, so no other concept can take the name {name}." | {name}: the Name as typed |
| CH289 | the failure panel at the top of the rename form, for `key-in-use`: its title, then its sentence, then the sentence when the Explorer cannot name the concept that has the key. Since owner decision 1 it stands only when the concept's JSON lost its concept key after the page read it | "The concept {concept} keeps its name" · "The concept **{holder}** already has the concept key {key}, which the name {name} gives too. The concept **{concept}** takes its concept key from its name, so choose another name." · "Another concept of this graph already has the concept key {key}, which the name {name} gives too. The concept **{concept}** takes its concept key from its name, so choose another name." | {holder}: the concept that has the key. {key} in mono. Sample: kennel, dogHouse, dog house |
| CH290 | the same panel, for `unknown-concept`: its title, then its sentence, followed by CH291 | "The concept {concept} is no longer in the graph" · "The concept **{concept}** was deleted after this page read it, so there is nothing to rename. Nothing changed." | as CH280 |
| CH291 | the control in CH290's panel, which opens the Concepts page of the graph in view | "Open the concepts of this graph" | none |
| CH292 | a node row of a concept's confirm card, one for each node the dry run lists, after CH56 | "{role}: {name}", {role} one of: "Superset" · "JSON Schema" · "Primary property" · "Set of properties" · "Property tree graph" · "Concept graph" · "Core nodes graph" · "Property" | {name}: the node's name, as the Core nodes tab shows it. Real: Superset: superset for the concept of cats |
| CH293 | a row of the blocked panel of a concept, for `not-empty`. Its six forms, in order: its elements; its sets; other concepts under it; then the same three for a count of one | "The concept **{concept}** has {count}, among them {first}. Take them out of **{concept}**, or delete them, first." · "The concept **{concept}** has {count}, among them {first}. Delete those sets first." · "{count} sit under the concept **{concept}**, among them **{first}**. Delete those concepts, or take them out from under **{concept}**, first." · "The concept **{concept}** has {count}: {first}. Take it out of **{concept}**, or delete it, first." · "The concept **{concept}** has {count}: {first}. Delete that set first." · "{count} sits under the concept **{concept}**: **{first}**. Delete that concept, or take it out from under **{concept}**, first." | {count}: elements and sets in the words of X94 and W6, “3 elements”, “2 sets”, “1 element”; concepts in the words of L20, “2 concepts”, “1 concept”. {first}: the first names the dry run gives, joined by “and”, each a link to its page; for a count of one, the one name. Sample: The concept **cat** has 1 element: Tom. Take it out of **cat**, or delete it, first. |
| CH294 | after the first and the second form of CH293 | "Open the Elements tab of {concept}" · "Open the Sets tab of {concept}" | as CH280 |
| CH295 | a row of the blocked panel of a concept, for `in-use`, by its kind: fields whose values are its elements; nodes with a field that names one of its nodes; graph elements, such as a tapestry, that list one; concepts that use it as their shared definition; concepts with too many elements to read. Its first five forms are for a count of more than one, in that order; its last five are the same five kinds for a count of one | "{n} fields take their values from the elements of **{concept}**, among them {first}. Change those fields first." · "{n} nodes have a field that names a node of **{concept}**, among them {first}. Change those fields first." · "{n} graph elements list a node of **{concept}**, among them {first}. Take **{concept}** out of those lists first." · "{n} concepts use **{concept}** as their shared definition, among them **{first}**. Delete those concepts first." · "{n} concepts have too many elements to read at once, so the graph cannot tell whether one of those elements names a node of **{concept}**." · "1 field takes its values from the elements of **{concept}**: {first}. Change that field first." · "1 node has a field that names a node of **{concept}**: {first}. Change that field first." · "1 graph element lists a node of **{concept}**: {first}. Take **{concept}** out of that list first." · "1 concept uses **{concept}** as its shared definition: **{first}**. Delete that concept first." · "1 concept has too many elements to read at once, so the graph cannot tell whether one of its elements names a node of **{concept}**." | {n}: the count the dry run gives. {first}: as CH293. Sample: 1 graph element lists a node of **cat**: the farm. Take **cat** out of that list first. |
| CH296 | a row of the blocked panel of a concept, for `still-linked`: for more than one relationship, then for one | "The nodes of **{concept}** have {n} other relationships to other nodes, among them {first}. Remove those relationships first." · "The nodes of **{concept}** have 1 other relationship to another node: {first}. Remove that relationship first." | {n}: the count. {first}: as CH293, the other nodes |
| CH297 | the toast after a concept was deleted, on the Concepts page, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** The concept **{concept}** was deleted." | as CH280 |
| CH298 | after CH297's sentence, when the answer names letters that stay | "The letters of **{concept}** stay where they were sent, so importing them again would make **{concept}** again." | as above |
| CH299 | the toast when the concept was already deleted (`already-gone`), followed by "Close" (CH64) alone | "Nothing changed. The concept **{concept}** was already deleted." | as above |
| CH300 | the sentence of the failure panel in the confirm card's place, for `shared-part` | "A part of the concept **{concept}** is shared with another concept, or is wired wrongly, so deleting **{concept}** would take or break more than **{concept}**. Nothing changed." | as above |
| CH301 | the same, for `no-superset` | "The concept **{concept}** has no superset, and the elements of a concept are found through its superset, so the graph cannot tell whether **{concept}** has elements. Nothing changed. Only the instance's owner can give **{concept}** a superset, outside the Explorer." | as above |
| CH302 | the same, for `too-many-relationships` | "Deleting the concept **{concept}** would remove more than 10,000 relationships, more than one delete removes. Nothing changed. Take elements, sets or properties out of **{concept}** first, so fewer go." | as above |
| CH303 | the rename form of a concept whose JSON holds no concept key, which offers the Plural alone: one line under the title CH280, over the Plural input, flush with its left edge. Plural names it through `aria-describedby` | "Only the plural of the concept **{concept}** can change here. Its JSON holds no concept key, so the concept key {key} comes from its name. Its elements keep their fields under {key}. A new name would give **{concept}** a new concept key, and those fields would stop showing. Each element's JSON would still hold them." | {concept}: as CH280. {key} in mono: the concept key as the page read it. Real: cat, cat |

**Firmware safety, and firmware's own items** (2026-12-20, story 3 of the epic `firmware-safety-switch`, Loom A12.15.c, with the words of story 4, Loom A12.15.d). Design addition, approved by the owner 2026-12-20. The design guide's subsection "Firmware safety, and firmware's own items (A12.15)" says where each stands. The switch, its confirm and its lines stand in the account menu on the Explorer only. Story 4's words (CH342 to CH353) bind story 4, whose story and ADR come later and may ask for a change through a later addition. CH354 to CH359 stay set aside for that. Story 4's addition of 2026-12-21 (after ADR firmware-safety-switch/0004, approved by the owner the same day) takes CH354 to CH358, and changes none of CH320 to CH353. CH359 stays set aside.

The seven sentences that say only reinstalling firmware, or a change to the firmware, changes one of firmware's items (CH71, CH120, CH135, CH162, CH242, CH251 and CH253) become untrue once the owner can turn safety off. Each takes a new id below, CH332 to CH338, in the same place and for the same reader. The seven old rows retired on 2026-12-20, when story 3 was built. Their rows stay, marked retired, as section 1.1 keeps a retired id's row, and a builder cites none of them.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH320 | the head of the group "Firmware safety" in the account menu, under "Searching as" and X6, on the Explorer only; the switch's accessible name; the switch's two halves, the one in force pressed | "Firmware safety" · "On" · "Off" | none |
| CH321 | under the switch, for the owner and an admin: while safety is on, then while it is off | "While safety is on, nobody can change firmware's own concepts, sets and elements." · "Anyone who can write to this graph can change firmware's own concepts, sets and elements, agents included." | none |
| CH322 | under CH321, for an admin, whose switch stands disabled | "Only the owner of this graph can change firmware safety." | none |
| CH323 | the title of the confirm in the menu, under the switch, when the owner presses it while safety is on | "Turn firmware safety off?" | none |
| CH324 | the confirm's sentence, under CH323 | "Anyone who can write to this graph can then change firmware's own concepts, sets and elements. That means you, every admin, and every agent that writes for one of you. Safety stays off until you turn it on again." | none |
| CH325 | the confirm's filled button; then while the change is sent | "Turn safety off" · "Turning safety off…" | none |
| CH326 | after CH325 | "Keep safety on" | none |
| CH327 | the switch's words while the change to on is sent; turning safety on asks nothing first | "Turning safety on…" | none |
| CH328 | a failure panel in its strip form, when a change of the switch did not answer cleanly or was refused: under the switch for a refusal, and in the switch's place when no clear answer came, since the switch's state is not known until it is read. Its title for a refusal (CH508 when no clear answer came); when no clear answer came, with CH507; when the graph could not read its settings, with "Try again" (X33); any other refusal, with no "Try again" | "Firmware safety did not change" · "The Explorer got no clear answer, so firmware safety may or may not have changed. Reload to see." · "The graph could not read its own settings, so it changed nothing. Firmware safety is still {state}." · "The graph refused the change. Firmware safety is still {state}." | {state}: "on" · "off", as the graph holds it |
| CH329 | in the switch's place, in the strip form of the failure panel, when the Explorer could not read the switch: its title, then its sentence, with "Try again" (X33) | "The Explorer could not read firmware safety" · "Until it can, the Explorer keeps firmware's own items locked." | none |
| CH330 | after a lock sentence (CH332 to CH339), for the owner: a text control that opens the account menu with focus on the switch | "Open firmware safety" | none |
| CH331 | after a lock sentence (CH332 to CH339), for an admin | "Only the owner can turn firmware safety off." | none |
| CH332 | in CH71's place, for a concept that comes with the firmware, while safety is on | "The concept **{concept}** comes with the firmware, so what the JSON Schema of the concept **{concept}** requires changes only while firmware safety is off." | as CH71 |
| CH333 | in CH120's place: the sentence for `firmware-link` | "Firmware puts {name} in {parent}, so {name} moves only while firmware safety is off." | as CH120 |
| CH334 | in CH135's place: the sentence for `firmware-membership`, in a move | "Firmware puts {name} in {set}, so {name} moves only while firmware safety is off." | as CH135 |
| CH335 | in CH162's place, under the caption CP5, for a concept that comes with the firmware, while safety is on | "The concept **{concept}** comes with the firmware, so the properties of **{concept}** change only while firmware safety is off." | as CH162 |
| CH336 | in CH242's place: the sentence of the take-out's panel for `firmware-membership` | "Firmware makes {name} an element of **{concept}**, so {name} leaves **{concept}** only while firmware safety is off." | as CH242 |
| CH337 | in CH251's place, on one of firmware's own elements whose section of the concept seen from only firmware's file holds, while safety is on | "{name} comes with the firmware, and the firmware gives {name} the section {concept key}. The fields in the section {concept key} change only while firmware safety is off." | as CH251 |
| CH338 | in CH253's place, under the name of one of firmware's own elements in an edit, while safety is on | "{name} comes with the firmware, so its name changes only while firmware safety is off." | as CH253 |
| CH339 | the sentence of a failure panel for `firmware-node`, then for `firmware-concept`, under the panel's own title (CH43, or "{name} is not deleted" for a delete) | "{name} comes with the firmware, so {name} changes only while firmware safety is off." · "The concept **{concept}** comes with the firmware, so **{concept}** changes only while firmware safety is off." | {name}: the node's name. {concept}: the concept's name |
| CH340 | after the lock sentence of a failure panel, when the page read safety off and a firmware lock refused the change | "Firmware safety came on after this page opened." | none |
| CH341 | in the confirm card of a delete of one of firmware's own items, while safety is off: after the list (after CH56's list, or after CH55 when nothing is listed), before CH58; for a node or a set, then for a concept | "{name} comes with the firmware, so the next firmware install puts {name} back." · "The concept **{concept}** comes with the firmware, so the next firmware install puts **{concept}** back." | {name}: the node's or the set's name. {concept}: the concept's name |
| CH342 | story 4: the first line of the load-bearing block in a delete's confirm card, under CH55; for a node or a set, then for a concept | "Firmware's own code needs {name}." · "Firmware's own code needs the concept **{concept}**." | as CH341 |
| CH343 | story 4: after CH342, what stops working, by what the delete takes: one of the concepts firmware's code looks up by name; one of its relationship types; the fields set; the general-purpose relays set | "Until the next firmware install puts **{concept}** back, the graph refuses every change that needs the concept **{concept}**, here and from agents." · "Until the next firmware install puts {name} back, the graph does not declare the relationship type {name}, and firmware's code reads {name} from its own list instead." · "Every field mark in the graph goes with {name}, until the next firmware install puts {name} back." · "Feeds and notes stop using this instance's own relays until the next firmware install puts {name} back." | as CH341 |
| CH344 | story 4: the filled button of a load-bearing delete's confirm card, in CH59's place | "Delete {name} anyway" | as CH59 |
| CH345 | story 4: the card at the top of an edit form when the save would change what firmware's code reads of one of its relationship types: its title; then its sentence, for the slug, the alias and the category | "Firmware's own code reads the {field} of {name}" · "Firmware's code finds the relationship type {name} by its slug, {old}. With the slug {new}, the code cannot read {name}, and it reads {name} from its own list instead." · "Statements name the relationship type {name} by its alias, {old}. With the alias {new}, those statements no longer match the graph." · "The category of {name} decides which relationships the graph's rules allow, and what import and export carry. Changing it from {old} to {new} changes both." | {field}: "slug" · "alias" · "category". {old}, {new}: the value the graph holds and the value typed, in mono |
| CH346 | story 4: the filled button of CH345's card | "Change the {field} anyway" | as CH345 |
| CH347 | story 4: after CH346, closing the card and keeping the form open with what was typed | "Keep editing" | none |
| CH348 | story 4: at the right end of the title row of one of firmware's own nodes that this graph changed, for the owner only, before "Delete {name}…" | "Restore firmware's version…" | none |
| CH349 | story 4: the title of the restore's confirm card | "Restore firmware's version of {name}?" | {name}: the node's name as the page read it |
| CH350 | story 4: the restore's sentence, under CH349 | "The firmware's version of {name} replaces every change made to {name} on this graph." | as CH349 |
| CH351 | story 4: the restore's filled button; then while it restores | "Restore {name}" · "Restoring {name}…" | as CH349 |
| CH352 | story 4: after CH351 | "Keep this version" | none |
| CH353 | story 4: the toast after a restore, followed by "Close" (CH64), whose accessible name is the second string | "**Restored.** {name} is the firmware's version again." · "Close the notice that {name} was restored" | as CH349 |
| CH354 | story 4: the card of CH345, when one save would change more than one of the slug, the alias and the category: its title; then its filled button, in CH346's place. CH345's sentence for each of those fields stands under the title, in that order, and "Keep editing" (CH347) follows the button | "Firmware's own code reads the {fields} of {name}" · "Change the {fields} anyway" | {fields}: the fields the save would change, in the order slug, alias, category: "slug and alias" · "slug and category" · "alias and category" · "slug, alias and category". {name}: as CH345 |
| CH355 | story 4: under the line of a concept (X135) in "Concepts {name} is an element of", for the owner, when firmware puts the word directly in a set or the superset of that concept, the word was moved out of it on this graph, and the word still sits in that concept | "Firmware puts {name} directly in {set}. It was moved from there on this graph." | {name}: the word's name. {set}: the name of the set or superset firmware puts it in |
| CH356 | story 4: after CH355, opening the move card of "Moving an element" for the set the word sits in now, with {set} chosen; then its accessible name. It does not show when the word sits directly in more than one set of that concept | "Move it back" · "Move {name} back to {set}" | as CH355 |
| CH357 | story 4: in the restore's confirm card, after CH350, when the restore also brings back a membership firmware makes that was taken out on this graph; for one set, then for more | "{name} also goes back into {set}, where firmware puts it." · "{name} also goes back into {count} sets firmware puts it in: {sets}." | {name}: as CH349. {set}: the set's or superset's name. {count}: how many. {sets}: their names, joined with commas and a last "and" |
| CH358 | story 4: in the restore's confirm card, after CH350 (and CH357 when it shows), when the restore's run would also add firmware nodes that were deleted on this graph; for one, then for more | "Restoring also puts back 1 firmware item that was deleted on this graph, as the next firmware install would." · "Restoring also puts back {count} firmware items that were deleted on this graph, as the next firmware install would." | {count}: how many, 2 or more |

**Making a word's Atoms** (2026-12-22, story 2 of the epic `node-reduction-verdict`; ADR node-reduction-verdict/0002 Decision 9). Approved by the owner with the ADR on 2026-12-22. The button and its card stand in the section "Its Atoms" (X296) of the tab "Node reduction" and, since story 5 (ADR node-reduction-verdict/0004, 2026-12-25), over the picture on the word's tab "Graphical View", where the card adds AT14 and AT15 takes the place of CH368. The card also takes CH27, and its refusals CH47, CH52 with "Try again" (X33), and CH54 with CH53. CH369 stands wherever a delete is stopped, alone or with the other reasons.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH360 | button under X297, and over the picture on "Graphical View", for the owner and an admin | "Create its Atoms…" | none |
| CH361 | the card's title | "Create the Atoms of {name}?" | {name}: the word's name |
| CH362 | the card's three lines, from a dry run | "Atoms to make: {n}" · "Value nodes to make: {n}" · "Values that already have a node: {n}" | {n}: how many |
| CH363 | the card's last line | "{name} stays as it is. Its Atoms can't be taken out again yet, and a node with Atoms can't be deleted." | {name}: as CH361 |
| CH364 | the card's filled button, before "Cancel" (CH27) | "Create its Atoms" | none. Disabled until the counts are in, and while the Atoms are made |
| CH365 | the toast once they are made | "{name} has its Atoms." | {name}: as CH361 |
| CH366 | the title of a panel in the card's place, when the graph refuses or doesn't answer | "The Atoms of {name} are not created" | {name}: as CH361 |
| CH367 | under CH366, on an instance that lacks a concept or a relationship type Atoms need | "This instance isn't ready for Atoms. It is missing: {missing}." | {missing}: each thing it lacks, joined with commas |
| CH368 | under CH366 on "Node reduction", when the word changed since the checks ran | "{name} can't be reduced now. Check again to see why." | {name}: as CH361 |
| CH369 | under "{name} is not deleted" (CH50), or as one of the reasons there | "{name} has Atoms. A node with Atoms can't be deleted yet." | {name}: the node that has them: the word or set itself, one of a concept's own nodes, or a property inside the one to delete |

**A concept's sets workspace** (2026-12-20, story c of the epic A12.16, Loom A12.16.c, for its stories d to g, Loom A12.16.d to A12.16.g). Design addition, for the owner's review. The design guide's subsection "A concept's sets workspace (A12.16)" says where each stands. The epic keeps CH400 to CH499: this story takes CH400 to CH453, and CH454 to CH499 stay kept for the epic's later stories. On the screens, dog, its sets, its elements and the concepts service dog and sheepdog are samples. The concept relationship type is real; its sets "core relationship types", "class relationship types" and "my relationship types" and its elements are samples, as on the drawing FirmwareSafety. The concept word is real; the sets the drawing shows under it, and its count of elements read, are samples.

The workspace's lock sentences for firmware (CH440, CH441 and the first form of CH450) are this epic's own. Each holds whether firmware safety is on or off. After one, the owner gets "Open firmware safety" (CH330) and an admin gets CH331, as after the lock sentences of firmware safety.

{key} is "⌘" on a Mac and "Ctrl" elsewhere. {alt} is "⌥" on a Mac and "Alt" elsewhere. A count of one takes the singular, as W6 does: "1 element", "1 tag".

**The view switch and the tree**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH400 | the head of a concept's Sets tab, at its left: the label, then two links in the look of a choice button, the current one pressed; then the group's accessible name | "Show the sets as" · "Tree" · "Table" · "Views of the sets of {concept}" | {concept}: the concept whose page this is. Real: relationship type |
| CH401 | the tree card: its title; its caption; then, for a reader who sees change controls on this concept, the caption's second sentence | "Sets" · "The sets of the concept **{concept}**, as the graph nests them. Select a set to list its elements. {key}-click another set, or press its ∩, to list the elements every selected set holds." · "Drag an element onto a set to add it there. Hold {alt} as you drop to move it out of the selected set." | as CH400 |
| CH402 | the row under the superset's row: a filter, not a set | "No set but the superset" | none |
| CH403 | under the name of a set with more than one parent, in each place the tree draws it: one other parent; two; more | "also inside {other}" · "also inside {other} and {second}" · "also inside {other} and {n} more" | {other}, {second}: the names of the set's other parents, A to Z. {n}: the count past the first |
| CH404 | under the name of a set that already stands above it on its path, which the tree does not open again; then the row's accessible description | "a loop: already above" · "{set} already stands above this row, so the tree does not open {set} again." | {set}: the row's set |
| CH405 | a row's count: its hint, on pointing at the row or moving focus to its name, and the end of the row's accessible name. For a set with sets below it; a set with none; the superset's row; the no-set row | "{d} directly in {set}, {t} with the sets below" · "{d} directly in {set}" · "{t} elements of **{concept}**" · "{t} elements of no set but the superset" | {d}: the elements directly in the set. {t}: the elements in it and in every set below it, each counted once. {concept}: as CH400 |
| CH406 | under the name of another concept's superset that the concept's class thread reaches: the caption; then a link 44 px high that opens that concept's sets workspace | "the superset of **{other}**" · "Open {other}" | {other}: that concept's name. Sample: service dog |
| CH407 | the selection control at the right end of each set row (not the superset's row or the no-set row): its visible text; then its accessible name, which keeps its words and says pressed or not | "∩" · "Also select {set}" | as CH404 |
| CH408 | the disclosure triangle of a set row with sets below it: its accessible name while closed, then while open | "Show the sets inside {set}" · "Hide the sets inside {set}" | as CH404 |
| CH409 | under the superset's row and the no-set row, when no set stands below the superset. For a reader who sees change controls, "New set" (CH10) follows | "The concept **{concept}** has no sets below its superset yet." | as CH400 |
| CH410 | a strip in the tree card, for a reader who sees change controls, when the Explorer could not read which concept each set is a set of. "Try again" (X33) follows | "The Explorer could not read which concept each set is a set of, so it offers no change on this tab until it can." | none |
| CH411 | under 1024 px, the tree card's text control at the right end of its head: while the tree shows, then while it is folded away | "Hide the sets" · "Show the sets" | none |

**The list**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH412 | the list card's title, by what is selected: the superset; one set; several sets, in the order the reader selected them; the no-set row | "Every element of **{concept}**" · "{set}" · "{set} ∩ {set} ∩ …" · "Elements of no set but the superset" | {set}: each selected set's name. {concept}: as CH400 |
| CH413 | under the title: the count, then one sentence by what is selected (none for the superset) | "{n} elements" · "The elements of {set}, directly or through a set below it." · "The elements that every selected set holds, directly or through a set below it." · "The elements of **{concept}** that no set below its superset holds." | {n}: the rows of the result |
| CH414 | the bar of selected sets, with two sets or more selected: its label; each set's tag, whose × (CH418's visible text) takes the set out of the selection, with this accessible name; then the text control that selects the superset again, with its accessible name | "Selected" · "Take {set} out of the selection" · "Clear" · "Clear the selection" | as CH412 |
| CH415 | a selection that holds no element: the title; then the sentence for one set; for several sets, followed by "Clear" (CH414); for the no-set row. A concept with no elements reads X107 and X108 | "No elements here" · "No word is an element of {set}, directly or through a set below it." · "No word is an element of every selected set." · "Every element of **{concept}** is an element of a set below its superset." | as CH412 |
| CH416 | under the reading caption (X85, "Reading the elements of the concept **{concept}**…"), while the list reads its second page and later | "{m} elements read so far" | {m}: the elements read |
| CH417 | a strip over the list when a later page could not be read, with "Try again" (X33). The rows read so far stay, and the tree's counts read "Not counted" (X40) | "The Explorer could not read every element of **{concept}**. The list shows the first {m}." | as CH416 |

**An element's row, and its changes**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH418 | a set tag's take-out control, for a reader who sees change controls: its visible text; then its accessible name | "×" · "Take {name} out of {set}" | {name}: the element's name. {set}: the tag's set. Sample: Max, working dogs |
| CH419 | a set tag's name, a button that selects that set: its accessible name | "Select {set}" | as CH418 |
| CH420 | an element's row, for a reader who sees change controls, while one of this concept's sets does not hold the element directly: the visible text; then the accessible name | "Add to a set…" · "Add {name} to a set" | as CH418 |
| CH421 | an element's row, for a reader who sees change controls, while one set is selected and holds the element directly; then while the superset's row or the no-set row is selected and the superset holds the element directly. Its accessible name is CH127, with the superset's name as {set} in the second case | "Move out of {set}…" · "Move into a set…" | {set}: the selected set |
| CH422 | a line under the row while its change goes. The row's controls take `aria-disabled` until the answer | "Adding {name} to {set}…" · "Moving {name} to {to}…" · "Taking {name} out of {set}…" | {to}: the set chosen. Else as CH418 |
| CH423 | the caption of the add's chooser | "The sets of the concept **{concept}** that {name} is not directly in." | as CH418 |
| CH424 | the move's chooser: its caption while it reads where the element can move; its caption; its failed read, with "Try again" (X33) | "Checking where {name} can move…" · "The superset and sets of the concept **{concept}** that {name} can move to from {set}. Sets that would refuse the move are not here." · "The Explorer could not check where {name} can move." | as CH421 |
| CH425 | either chooser, when its filter matches nothing | "No set in this list has a name that matches {words}." | {words}: what the reader typed |
| CH426 | the take-out's confirm card, under the row: its title | "Take {name} out of {set}?" | as CH418 |
| CH427 | the sentence over the card's list; a row for each other set the element leaves; a row for each concept it leaves | "Taking {name} out of {set} also takes {name} out of:" · "{set}" · "the concept **{concept}**" | the rows come from the dry run of `remove-from-concept`: its links, then the concepts it leaves |
| CH428 | after the list, when the element leaves a concept and held values for it besides its name and slug: several fields; one field | "{name}'s values for **{concept}** in {fields} go with it. The change entry keeps them." · "{name}'s value for **{concept}** in {field} goes with it. The change entry keeps that value." | {fields}: the field names in mono, joined by "and". Sample: breed |
| CH429 | under the list | "Nothing else changes." | none. The list above names everything that goes |
| CH430 | the card's filled button; the same while the take-out goes; the text control after it | "Take {name} out of {set}" · "Taking {name} out of {set}…" · "Keep {name} in {set}" | as CH418 |

**Saved, and nothing changed**

The workspace's moves take CH132 and CH133. A new set takes CH106 and CH107.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH431 | the toast after an add, followed by "See the change" (CH34) and "Close" (CH64) | "**Saved.** {name} is now an element of {set}." | as CH418 |
| CH432 | the toast after an {alt}-drop that could not move, so added, followed by CH34 and CH64 | "**Saved.** {name} is now an element of {set}. It was added, not moved: a move needs one selected set that {name} is directly in." | as CH418 |
| CH433 | the toast when the set already held the element (`already-element`), followed by "Close" (CH64) with the accessible name CH240 | "Nothing changed. {name} is already an element of {set}." | as CH418 |
| CH434 | the toast after a take-out, followed by CH34 and CH64: the one set; with the other sets it left; then, after either, when the element left a concept. CH238 follows when values went with it | "**Saved.** {name} is no longer an element of {set}." · "**Saved.** {name} is no longer an element of {set} or of {sets}." · "{name} is no longer an element of **{concept}** either." | {sets}: the other sets' names, joined by "and"; past three, the first three and "{n} more sets" |
| CH435 | the toast when the set already did not hold the element (`already-removed`), followed by "Close" (CH64) with the accessible name CH240 | "Nothing changed. {name} was already not an element of {set}." | as CH418 |

**Refused**

A refusal stands in a failure panel under the row, with the role `alert`. A move's panel takes the title CH134. A refusal for `protected-concept` takes CH47's sentence; the Explorer not reaching the graph, CH52 with "Try again" (X33); any other code, CH54 with CH53. Each stands under the panel's own title.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH436 | the panel's title: a take-out; an add | "{name} is still an element of {set}" · "{name} is not added to {set}" | as CH418 |
| CH437 | a take-out, `last-concept`, followed by "Open {name}" (CH36) | "Taking {name} out of {set} would leave {name} in no concept, and every word must be an element of at least one concept. Add {name} to another concept on its page first." | as CH418 |
| CH438 | a take-out, `other-concept`, followed by "Open {other}" (CH406's second form) | "Taking {name} out of {set} would also take {name} out of the concept **{other}**, which reaches {name} through {start}. Take {name} out of **{other}** on its own Sets tab, or change where {start} sits from the Table view." | {other}: the concept the refusal names. {start}: the set it names. Sample: sheepdog, herding dogs |
| CH439 | a take-out or a move, `author-claim` | "{author}'s letter puts {name} in {set}, so the next read of that letter would put {name} back." | {author}: as CH121 |
| CH440 | a take-out, `firmware-membership`. "Open firmware safety" (CH330) follows for the owner, CH331 for an admin, and CH340 when the element's tag showed a take-out control | "Firmware puts {name} in {set}, so {name} leaves {set} only while firmware safety is off." | as CH418 |
| CH441 | a move, `firmware-membership`. As CH440 | "Firmware puts {name} in {set}, so {name} moves out of {set} only while firmware safety is off." | as CH418 |
| CH442 | a move, `not-in-from`. The list reads the graph again | "{name} is no longer directly in {set}: another change came first. The list now shows where {name} is." | as CH421 |
| CH443 | a move, `same-set` | "{name} would leave {set} for {set}, so nothing moves." | as CH421 |
| CH444 | a move, `leaves-concept`, followed by CH446 | "Moving {name} from {set} to {to} would take {name} out of the concept **{other}**. To keep {name} in **{other}**, add {name} to {to} instead." | {to}: the set chosen. {other}: the concept the refusal names |
| CH445 | a move, `joins-concept`, followed by CH446 | "Moving {name} to {to} would make {name} an element of the concept **{other}** too, and a move keeps the concepts {name} is an element of. Add {name} to {to} instead." | as CH444 |
| CH446 | the way on of CH444 and CH445: a text control that sends the add | "Add {name} to {to}" | as CH444 |
| CH447 | a move, `properties-set` | "{set} holds the properties of the concept **{concept}**. What {set} holds changes only when a property of **{concept}** is added or deleted, on its Properties tab." | {concept}: the concept whose properties the set holds |
| CH448 | an add, `invalid-fields` or `value-not-allowed`, followed by "Open {name}" (CH36) | "{name} does not fit the JSON Schema of the concept **{concept}**: {n} of its fields need a change. Change them on {name}'s page, then add {name} to {set} again." · for one: "{name} does not fit the JSON Schema of the concept **{concept}**: 1 of its fields needs a change. Change it on {name}'s page, then add {name} to {set} again." | {n}: the problems the refusal lists |
| CH449 | an add, `no-schema` | "The JSON Schema of the concept **{concept}** is missing or cannot be read, so the graph cannot check {name} against it. Nothing changed." | as CH423 |

**Locked memberships**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH450 | the hint of a set tag with no take-out control, or with no move while its set is the selected set, on pointing at the tag's name or moving focus to it; also its accessible description. One sentence for the take-out, then one for the move when its reason differs. By reason: `firmware-membership`; `author-claim`; `last-concept`; `properties-set`; a set of another concept; any other reason, for a take-out, then for a move | "Firmware puts {name} in {set}, so {name} leaves or moves out of {set} only while firmware safety is off." · "Another author's letter puts {name} in {set}, so the next read of that letter would put {name} back." · "Taking {name} out of {set} would leave {name} in no concept, so {name} stays in {set}." · "{set} holds the properties of a concept, so {name} does not move out of {set}." · "{set} is a set of the concept **{other}**. Change what {set} holds on the Sets tab of **{other}**." · "The graph refuses every take-out of {name} from {set}." · "The graph refuses every move of {name} out of {set}." | as CH418. {other}: as CH406 |
| CH451 | one line over the list, under CH413: while the result holds a tag with no take-out control because firmware put the element in its set, followed by "Open firmware safety" (CH330) for the owner, or CH331 for an admin; then, while the result holds any tag with no take-out control | "{n} tags in this list name a set that firmware put the element in. Those tags have no ×: firmware's own memberships change only while firmware safety is off." · "A tag with no × says why when you point at it or move focus to it." | {n}: the tags of the result whose lock is firmware's, whatever the name filter shows |
| CH452 | one line under the view switch, across both cards, when every add to the concept is refused: `reserved-key`; `made-elsewhere`; `no-superset` | "The graph keeps the elements of **{concept}** itself, so this workspace only reads." · "Other changes of the graph make the elements of **{concept}**, so no element is added here." · "The concept **{concept}** has no superset, so no element can be added to it." | as CH400 |

**Drag and drop**

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| CH453 | the drag line at the top of the tree card while an element is dragged: a drop adds; with {alt} held, a drop moves; {alt} held with no single selected set that holds the element directly; over the superset's row with no {alt}; the read of where it can move failed. Then, after the first or the third form, when a row takes no drop; after the second form. While the read of where it can move goes, the line reads CH424's first form | "Drop on a set to add {name} to it." · "Drop on a set to move {name} out of {set}." · "Drop on a set to add {name} to it. A move needs one selected set that {name} is directly in." · "A drop on the superset changes nothing. Hold {alt} as you drop to move {name} up to it." · "The Explorer could not check where {name} can move, so a move may be refused." · "Sets in muted text take no drop." · "{set} itself and the sets in muted text take no drop." | {set}: the selected set, or the superset. Else as CH418 |

## 5. The strings table (X, L)

One row for each string, or for each small group of labels that sit together. "Where it stands" says where the string shows. A string with no fill slot has "none".

The rows keep the order of the screens, in twenty-two groups. Nine X ids stand out of number order: X212 is in 5.2, X213 in 5.5, X242 in 5.9, X243 in 5.10, X247 in 5.12, X241 in 5.13, and X244 to X246 in 5.16. Fourteen L ids stand beside the rows they belong with: L12 in 5.6, L20 in 5.8, L16 and L17 in 5.10, L1, L19 and L21 in 5.12, L22 in 5.16, L9 in 5.17, L23, L18 and L15 in 5.19, and L2 and L3 in 5.20. The other sixteen L ids are accessible names, in section 4.8.

| Group | Ids |
|---|---|
| 5.1 Frame | X1 to X20 |
| 5.2 Role check and refusal | X21 to X29, X212 |
| 5.3 Failures | X30 to X48 |
| 5.4 Not found | X49 to X51 |
| 5.5 Search | X52 to X59, X213 |
| 5.6 Graph picker | L12, X60 to X66 |
| 5.7 Leaving a tapestry | X67, X68 |
| 5.8 Tables, shared | X69 to X75, L20, X76 to X85 |
| 5.9 Concepts table and a concept's overview | X86 to X101, X242, X304 |
| 5.10 Elements table, and a Concepts or Nodes table with no row | X102 to X105, X243, X106 to X108, L16, L17, X109 to X111 |
| 5.11 A concept's other tables | X112 to X123 |
| 5.12 A word's page | X124 to X126, L1, X127 to X129, X247, X130 to X135, L19, X136 to X141, L21 |
| 5.13 Field values and links by key | X142 to X145, X241 |
| 5.14 Set, property, JSON Schema and graph nodes | X146 to X158 |
| 5.15 A relationship's page, and nodes that are not words | X159 to X167 |
| 5.16 Nodes table and a tapestry's page | X168 to X170, L22, X171, X172, HA1 to HA10, X244 to X246, X173 to X176 |
| 5.17 A concept's tabs and the pictures | X177 to X186, L9, X187 to X190, X305 |
| 5.18 Panels | X191 to X195 |
| 5.19 Advanced | X196 to X203, L23, X204 to X207, L18, X208 to X210, L15, X211 |
| 5.20 The sheets and the trail screen | X214, X215, L2, L3, X216 to X240 |
| 5.21 The picture "Concept headers only" | X248 to X268 |
| 5.22 Node reduction | X270 to X278, X280 to X303 |
| 5.23 A concept's Health Audit | HA11 to HA25 |
| 5.24 A word's Graphical View | AT1 to AT15 |
| 5.25 The whole graph's JSON Schemas and Property Trees | HA26 to HA36 |
| 5.26 The whole graph's Overview | HA37 to HA39, HA56 |
| 5.27 The whole graph's Node Status | HA40 to HA55 |
| 5.28 The whole graph's Node Reduction | HA57 to HA74 |

### 5.1 Frame

See [R3-TopBarMenu](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TopBarMenu) and [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X1 | top bar, the page's name | "Explorer" | none |
| X2 | top bar, role line, for an instance's owner | "Your instance" | none |
| X3 | top bar, role line, for an admin | "You are an admin here" | none |
| X4 | top bar link, and the title of the terms panel, in a later phase (PRD D58) | "Glossary of terms" (changed 2026-12-14 from a sentence fragment, Vinney's review) | none |
| X5 | the account button's accessible name | "Account menu" | none |
| X6 | account menu, under "Searching as" | "The Explorer shows everything this graph holds, whichever you choose." | none |
| X7 | first line of the terms panel, in a later phase (PRD D58) | "The Explorer only reads. It changes nothing in the graph. You change your graph on the product's other pages, or an agent does." | none |
| X8 | picker button; first step of the trail; the link beside the picker inside a tapestry | "Whole graph" | none |
| X9 | picker button inside a tapestry | "Tapestry: {tapestry}" | {tapestry}: its name |
| X10 | label of the search box | "Search the whole graph" | none |
| X11 | label of the search box inside a tapestry | "Search the tapestry {tapestry}" | {tapestry} |
| X12 | accessible name of the trail | "Where you are" | none |
| X13 | beside the trail, and in Advanced | "Copy link" | none |
| X14 | on "Copy key" or "Copy link" for two seconds after the reader presses it | "Copied" | none |
| X15 | beside that button when the browser refuses | "Could not copy. Select the text and copy it yourself." | none |
| X16 | the list toggle in the context row. Proposed on 2026-12-30: after "Copy link" | "Show list" · "Hide list" | none |
| X17 | trail, a button in place of hidden middle steps | "… {n} more" | {n}: hidden steps |
| X18 | trail, in place of steps the address did not keep | "… earlier steps not kept" | none |
| X19 | a hint, before the example, in a later phase (PRD D58) | "Example: " | none |
| X20 | list panel, the row of the page in view | "You are here" | none |

### 5.2 Role check and refusal

See [R3-Refused](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Refused) and [R3-RefusedSignedOut](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RefusedSignedOut).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X21 | whole page, while the Explorer reads the reader's role | "Checking who is signed in…" | none |
| X22 | refusal, signed in, title | "Only the owner or an admin can open the Explorer on {host}." | {host}: the instance's web address. On the canvas: home.tapestry.example |
| X23 | refusal, signed in, second line, on the canvas | "You are signed in with a public key that starts {8 characters}." | {8 characters}: a declared sample key |
| X24 | refusal, signed in, second line, in the product | "You are signed in as {account name}." | {account name}: the name of the reader's account. The canvas never shows one |
| X25 | refusal, signed in, what to do | "Sign in as the owner or an admin, or ask the instance's owner to add you as an admin. This address opens the same page afterwards." | none |
| X26 | refusal, signed out, title | "Sign in as the owner or an admin to open the Explorer on {host}." | {host} |
| X27 | refusal, signed out, second line | "This address opens the same page after you sign in." | none |
| X28 | refusal, signed out, and X29: button | "Sign in" | none |
| X29 | panel in the page, when the reader is signed out during a visit | "You are signed out. Sign in again and you will come back to this page." | none |
| X212 | whole page, the role check failed, with the button "Try again" | "The Explorer could not check who is signed in." | none |

### 5.3 Failures

A failure has a title, one sentence on what happened and one on what to do. A failure of one part sits in that part. See [R3-FailureGraph](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FailureGraph) and [R3-FailurePart](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FailurePart).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X30 | whole page, the Explorer cannot read the graph, title | "The Explorer could not read the graph." | none |
| X31 | the same, what happened | "Neo4j did not answer." | none |
| X32 | the same, what to do | "Try again. If it keeps failing, the instance's owner can check Neo4j from the Dashboard." | none |
| X33 | buttons of a failure panel | "Try again" · "Show details" | none |
| X34 | whole page or part, the read ran out of time | "The graph took too long to answer. Try again." | none |
| X35 | strip over a table that keeps its rows after a failed read | "The Explorer could not read the next rows. The rows below are the last ones it read." | none |
| X36 | Elements table and the card "Validation nodes", the marks failed, title | "The Explorer could not work out the marks." | none |
| X37 | the same, second line | "The rows are complete. Only the marks are missing." | none |
| X38 | the same, when some marks arrived | "The checks did not finish. {m} of {n} elements have no mark." | {m}, {n} |
| X39 | a cell whose mark did not arrive after a failure | "No mark" | none |
| X40 | a count cell, and a "Sits under" cell, that the Explorer could not read; "Not read" also serves the cell of a relationship's record | "Not counted" · "Not read" | none |
| X41 | a link by key whose target's name the Explorer could not read | "name not read" | none |
| X42 | search panel and results page, the search failed | "The Explorer could not run the search. The graph did not answer." | none |
| X43 | list panel or preview panel, its read failed | "The Explorer could not read {name}." | {name}: the row or the table, in running words with "the", as in "the tapestries that list this concept". On the strip over the Concepts table, when the Explorer could not read its counts or its "Sits under" cells, {name} reads "the counts" (B34) |
| X44 | picker, right pane, its read failed | "The Explorer could not read the list of graphs. The graph in view stays as it was." | none |
| X45 | a picture's box, the picture failed | "The Explorer could not draw this picture. {table} holds the same content." with the link "Open {table}" | {table}: the table's name |
| X46 | the card of the Tapestry JSON, its read failed | "The Tapestry LMDB did not answer, so the Explorer cannot say what this place holds." | none |
| X47 | the card of the json tag node or of tapestryValue, its read failed | "Neo4j did not answer, so the Explorer cannot say what this place holds." | none |
| X48 | the card "Compared", the Explorer could not read one place | "The Explorer did not compare the places, because it could not read one of them." | none |

### 5.4 Not found

See [R3-NotFound](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NotFound).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X49 | whole page, title | "No node in this graph has this tapestryKey." | none |
| X50 | the same, second line | "The key {tapestryKey} names nothing here. A tapestryKey names a node on one instance only." | {tapestryKey}: the key the address names. On the canvas: the declared sample key |
| X51 | the same, what to do, with two links | "Check the key, or search by name." · "Search the whole graph" · "Go to Concepts" | none |

- "Search the whole graph" puts the cursor in the search box above the card, whose label X10 holds the same words, with nothing typed (PRD D56). It adds no words of its own.

### 5.5 Search

See [R3-SearchOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchOpen), [R3-SearchResults](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchResults) and [R3-SearchNothing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SearchNothing).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X52 | results page, title | "Results for “{words}”" | {words}: what the reader typed |
| X53 | results page, total | "{n} results in {graph}" | {graph}: "the whole graph" or "the tapestry {tapestry}" (W5) |
| X54 | each result | "Found in: {places}" | {places}: "Name", "Description" or a field name, several with commas |
| X55 | first result for a pasted tapestryKey | "Open the node with this tapestryKey" | none |
| X56 | search panel, fewer than two characters | "Type two or more characters." | none |
| X57 | search panel and results page, while reading | "Searching {graph}…" | {graph} as X53 |
| X58 | search panel and results page, nothing found | "Nothing in {graph} matches “{term}”. Search looks in names, descriptions and field values." | {graph}, {term} |
| X59 | under X58 inside a tapestry, a link | "Search the whole graph" | none |
| X213 | search panel, the last line, a link under the results | "Open the results page" | none |

### 5.6 Graph picker

See [R3-PickerOpen](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerOpen), [R3-PickerBrain](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerBrain) and [R3-PickerOther](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PickerOther). Section 6.4 gives the counts.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| L12 | left pane, its title | "Kinds of graph" | none |
| X60 | left pane, the kinds, each with its count; the head of the right pane, the kind's name alone | "Whole graph" · "Tapestry" · "Brain" · "One concept's own graph" · "Other" | none |
| X61 | right pane for Brain | "No brains yet." | none |
| X62 | right pane for a kind the reader cannot choose | "You cannot choose these yet." | none |
| X63 | under X62, for One concept's own graph, and for Other while its count is above 0 | "A concept's page shows its own graphs under Core nodes and Pictures." | none |
| X64 | right pane for Other when its count is 0 | "No other graphs in this instance." | none |
| X65 | right pane for Tapestry when the graph holds none | "This graph holds no tapestry yet." | none |
| X66 | beside the graph in view | "In view" | none |

### 5.7 Leaving a tapestry

See [R3-PhysicsOutside](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsOutside).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X67 | one line under the trail; "Back to {tapestry}" is a link | "{name} is not in {tapestry}. You are reading the whole graph now. Back to {tapestry}." | {name}: the node opened; {tapestry} |
| X68 | in the switch, beside a concept the tapestry does not hold | "outside {tapestry}" | {tapestry} |

### 5.8 Tables, shared

See [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts) and [R3-FilterNothing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-FilterNothing).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X69 | end of every row | "Preview" | accessible name: AN1 |
| X70 | under a clamped text | "Show all" · "Show less" | none |
| X71 | pager | "Previous" · "Next" | none |
| X72 | total line of a paged table | "{a} to {b} of {n}" | as in "1 to 25 of 29,320" |
| X73 | total line of a filtered table | "{m} of {n} {things}" | as in "12 of 98 concepts" |
| X74 | total line of a filtered table of more than 25 matches; a table with a panel reads HA53 | "{a} to {b} of {m} that match, of {n}" | as in "1 to 25 of 40 that match, of 19,241" |
| X75 | total line of a last page that holds one row | "Row {n} of {n}" | as in "Row 26 of 26" |
| L20 | total line of a table of one page: the count with its noun, more nouns beside W6 and X94 | "{n} concepts" · "1 concept" · "{n} nodes" · "1 node" · "{n} relationships" · "1 relationship" · "{n} fields" · "1 field" | real: "3 concepts" on the Concepts table of the tapestry physics, "8 nodes" on Core nodes of dog |
| X76 | pager of a table of more than 40 pages, a labeled box | "Go to page" | none |
| X77 | total line while the Explorer reads the next rows | "Reading rows {a} to {b}…" | none |
| X78 | the order of a sorted heading. Proposed on 2026-12-30: heard in the accessible name and not shown, and "Sort" is not used | "Sort" · "A to Z" · "Z to A" · "Low to high" · "High to low" | accessible name: AN3. On the marks column of an Elements table the sorted column reads X243 |
| X79 | label of a table's filter box | "Filter these concepts by name" · "Filter these nodes by name" · "Filter these elements by name" · "Filter these sets by name" · "Filter these properties by field name" · "Filter these relationships by the name at either end" | none |
| X80 | a filter that matches nothing, with the button "Clear the filter" | "No {thing} here has “{text}” in its name." | {thing}: concept, node, element, set or property |
| X81 | the same on a Relationships table | "No relationship here has “{text}” in the name at either end." | {text} |
| X82 | after the first names in a cell or a list | "and {n} more" | none |
| X83 | a field with no value | "Not set" | none |
| X84 | caption of a worked-out name | "no name of its own" | none |
| X85 | caption of a table's first read | "Reading the concepts of this graph…" · "Reading the nodes of this graph…" · "Reading the elements of the concept **{concept}**…" · "Reading {name}…" | {name}: as X43 |

### 5.9 Concepts table and a concept's overview

See [R3-Concepts](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Concepts), [R3-Dog](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Dog) and [R3-HeaderNoSuperset](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-HeaderNoSuperset).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X86 | column headings | "Name" · "Sets" · "Properties" · "Elements" · "Sits under" | none |
| X87 | filter choices above the table | "All {n}" · "The concept **word** and what sits under it {n}" · "Outside the concept **word** {n}" · "No superset in this graph {n}" | whole graph: 98, 27 (inferred), 65 (inferred), 6 |
| X88 | "Sits under", the row of the concept **word** | "This is the concept **word**" | none |
| X89 | "Sits under", a chain that reaches the concept **word** | "Under **{concept}**, then **{concept}**" | as in "Under **graph**, then **word**", the row of the concept **tapestry**. A chain of one step reads "Under **word**". Each further step adds ", then **{concept}**" |
| X90 | "Sits under", a chain that stops short of it | "Under **{concept}**. Outside the concept **word**" | as in "Under **written content**. Outside the concept **word**". Each further step adds ", then **{concept}**", as in "Under **custom nip**, then **written content**. Outside the concept **word**", the row of draft nip |
| X91 | "Sits under", no concept above | "Under no other concept. Outside the concept **word**" | none |
| X92 | "Sits under", a concept header with no superset; the preview of a lone header in a picture | "No superset in this graph" | none |
| X93 | overview, first rows | "Names" with "{singular} (singular) · {plural} (plural)" · "Description" | as in "dog (singular) · dogs (plural)" |
| X304 | a concept's preview, the line under "Sets" · "Properties" · "Elements" | "Named groups of those elements" · "The fields those elements have" · "The words that belong to it" | none. Proposed on 2026-12-30 |
| X94 | overview, the three counts, each a link | "{n} sets" · "{n} properties" · "{n} elements" | singular: "1 set", "1 property", "1 element" (W6) |
| X95 | overview, card title | "Under which concepts" | none |
| X96 | that card, one line for each step of a chain | "The concept **{A}** sits under the concept **{B}**: {superset of A} sits inside {set of B}." | names of the two sets, each a link |
| X97 | that card, a concept outside the concept **word** | "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements. The Explorer cannot change this." | real: dog |
| X98 | overview, card title, and its line when empty | "Tapestries that list this concept" · "No tapestry lists this concept." | none |
| X99 | overview, a quiet link | "Open the concept header as a word" | none |
| X100 | the page of a concept header with no superset | "This concept header has no superset in this graph, so it has no sets, properties or elements here." | none |
| X101 | the same page, under X100 | "This graph holds 1 of its 8 core nodes." | none |
| X242 | the same page, overview, a quiet link to the header as a node outside every concept (PRD D53) | "Open the concept header as a node" | none |

### 5.10 Elements table, and a Concepts or Nodes table with no row

See [R3-DogElements](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogElements), [R3-ElementsChecking](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ElementsChecking) and [R3-EmptyConcept](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-EmptyConcept). No screen draws the states of L16 and L17. NewConcept, in the folder of the change screens, draws CH158, the form L16 takes for the owner or an admin.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X102 | column headings | "Name" · "Directly in these sets" · "Checked against the JSON Schema of **{concept}**" | {concept}: the table's concept |
| X103 | filter choices | "All {n}" · "Passes {n}" · "Fails {n}" · "Could not be checked {n}" | none |
| X104 | a cell whose mark has not arrived, and the overall line of the whole graph's Overview until every check has ended (5.26); the filter meanwhile | "Checking…" · "Checked {m} of {n}" | as in "Checked 12 of 55" |
| X105 | hint on a mark choice the reader cannot use yet | "You can use this when the Explorer has checked every element." | none |
| X243 | the marks column's heading when it is sorted, beside its words: after the first press, then after the next (PRD D56) | "Fails first" · "Passes first" | accessible name: AN3, as in "Sort by Checked against the JSON Schema of dog, Fails first" |
| X106 | under the first reason of a Fails | "and 1 more reason" · "and {n} more reasons" | none |
| X107 | a concept with no elements, title | "No elements yet." | none |
| X108 | the same, body | "The elements of the concept **{concept}** will show here. You add elements on the Dashboard, outside the Explorer, or an agent adds them." | real: image |
| L16 | the Concepts table when the graph in view holds no concept: the title, then the body | "No concepts yet." · "The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them." | {graph}: "this graph" or "the tapestry {tapestry}" |
| L17 | the Nodes table when the graph in view holds no node: the title, then the body | "No nodes yet." · "The nodes of {graph} will show here. You add nodes on the Dashboard, outside the Explorer, or an agent adds them." | {graph} as L16 |
| X109 | a set with no elements | "No element is directly in this set yet." | none |
| X110 | a concept with no JSON Schema (sample), in place of the marks column | "The concept **{concept}** has no JSON Schema, so nothing checks its elements from here." | none |
| X111 | caption while the Explorer works out the marks of one page | "Checking {n} words…" | none |

- X243 names the mark on top. "Fails first" orders the rows Fails, then Could not be checked, then Passes. "Passes first" is the reverse. Within each mark the rows keep name order, and a row that reads "No mark" (X39) comes last either way (design guide B7). On a column that is not sorted the heading holds the column's words alone. No screen draws the column sorted.
- L16 serves a graph in view that holds no concept: a tapestry that lists none, or the whole graph of a new instance before Tapestry's own concepts are installed. The picture of such a tapestry reads X190. On the whole graph, the owner and an admin read CH158 in place of L16's body (section 4.9).
- L17 serves a graph in view that holds no node, as with a tapestry that lists none.
- No screen draws either state. Each follows the form of X107 and X108: the title says that nothing is there yet, and the body says what will show and where a person adds it.

### 5.11 A concept's other tables

See [R3-DogRelationships](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogRelationships), [R3-DogProperties](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogProperties), [R3-DogSets](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogSets) and [R3-DogCoreNodes](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogCoreNodes).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X112 | Relationships, column headings | "From" · "Relationship type" · "To" · "Listed by" | none |
| X113 | Relationships, values of "Listed by" | "the concept graph" · "the core nodes graph" · "the property tree graph" · "the class thread" | none |
| X114 | Relationships, line beside the type filter | "The Elements tab lists the HAS_ELEMENT relationships, one for each element in a set." | none |
| X115 | Relationships, the chosen types match no row | "No relationship of the chosen types." | none |
| X116 | Properties, column headings | "Field name" · "JSON type" · "Required" · "Parent property" · "Takes its values from" | none |
| X117 | Properties, values of "JSON type": the plain word, then the stored word in mono | "text (string)" · "number (number)" · "whole number (integer)" · "yes or no (boolean)" · "list (array)" · "group (object)" · "null (null)" | none |
| X118 | Properties, values of "Required"; an empty "Takes its values from" | "Yes" · "No" · "No concept" | none |
| X119 | Properties, note under the table | "The JSON Schema of the concept **{concept}** also names {n} fields that have no property node: {names}." | {names}: in the order of the stored JSON Schema. Real: dog, 3, "slug, breed, name" |
| X120 | Properties and the Property tree, a concept with only its primary property | "The concept **{concept}** has one property node, its primary property. No property sits under it." | real: dog |
| X121 | Sets, column headings | "Name" · "Sits inside" · "Elements directly in it" | none |
| X122 | Core nodes, column headings | "Role" · "Name" · "Labels" | none |
| X123 | Core nodes, the JSON Schema row of a concept that has none (sample) | "JSON Schema · Not set" | none |

### 5.12 A word's page

See [R3-Rover](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover), [R3-DecentralizedLists](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedLists) and [R3-RoverRelationships](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RoverRelationships).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X124 | the switch, a menu button | "Seen from: {concept}" | {concept}: its name, semibold |
| X125 | in place of the switch, a word with one concept | "Seen from the concept **{concept}**. The graph joins this word to no other concept." | real: Rover, dog |
| X126 | tabs, and the quiet link at the end of the row. Proposed on 2026-12-30: "Advanced" is the last of the bars, and a tab's name is also the heading over its rows | "Overview" · "Relationships" · "Advanced" | none |
| L1 | the fields card, title | "Fields" | none |
| X127 | Tier 1 fields | "Name" · "Description" | a concept header shows "Names" as X93 |
| X128 | under a Tier 1 fields card, a link to Advanced | "Everything else this word holds is in Advanced." | none |
| X129 | fields card, the word lacks the section of the concept it is seen from | "This word's JSON holds no section named {concept key}, so no field of the concept **{concept}** shows here." | {concept key} in mono |
| X247 | fields card at Tier 2, the JSON Schema of the concept seen from names no field in its section (PRD D61) | "The Explorer finds no field that the JSON Schema of the concept **{concept}** names." | {concept}: its name, semibold |
| X130 | card title and its caption | "Validation nodes" · "What the Explorer checks this word against." | none |
| X131 | that card, tag on the row of the concept seen from | "seen from here" | none |
| X132 | retired: a node that no concept reaches is not a word (PRD D53). NW8 serves it | none | none |
| X133 | that card, an element of a concept with no JSON Schema and no other concept (sample) | "Nothing checks this word." | none |
| X134 | card title | "Concepts {name} is an element of" (changed 2026-12-14: the title names the node, with the strict verb *is an element of*) | {name}: the node's name. Real: Rover |
| X135 | that card, one row for each concept | "An element of the concept **{concept}**. Directly in: {sets}." | {sets}: every set of that concept, each a link. A concept's row names only its own sets |
| L19 | that card, the row of a concept whose sets no read gives: X135 with no "Directly in" | "An element of the concept **{concept}**." | {concept}: its name, semibold. No screen draws it: every concept row on the screens has a set |
| X136 | that card, label of the word types | "Word types, from this word's own JSON" | values in mono, as stored |
| X137 | that card, note when the word types name more than the graph does | "Its word types also name {names}. The graph joins this word to none of them." · "Its word types also name {name}. The graph does not join this word to it." | inferred: Rover: word and goldenRetriever |
| X138 | Relationships tab, the two tables and their column headings | "From this word" · "To this word" · "Relationship type" · "The other node" · "Its kind" | none |
| X139 | Relationships tab, line under the tables | "This word has {n} tag nodes. Advanced lists them." · "This word has 1 tag node. Advanced lists it." | real: Rover, 4 |
| X140 | the same line, when the graph holds an AUTHORS relationship to the word | "Advanced also shows its author on record." | none |
| X141 | Relationships tab, no row in either table | "Apart from its tag nodes, no relationship starts or ends at this word." | none |
| L21 | Relationships tab, one of the two tables holds no row: in the card of that table | "No relationship starts at this word." · "No relationship ends at this word." | none. The first serves "From this word", the second "To this word" |

### 5.13 Field values and links by key

See [R3-WordLinkValues](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordLinkValues) and [R3-WordLinksText](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-WordLinksText).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X142 | caption of a value that is no link, in a field that takes its values from a concept | "Plain text. It links to no element of the concept **{concept}**." | none |
| X143 | caption of a link that names a node outside the source concept. No screen draws it | "This node is not an element of the concept **{concept}**." | none |
| X144 | caption of a link whose target the graph does not hold | "Names a node this graph does not hold." | none |
| X145 | a link whose target's name has not arrived | "{8 characters}… reading the name…" | the target's key, cut |
| X241 | caption of a link by key whose target sits outside the tapestry in view | "outside {tapestry}" | {tapestry}: its name |

- No screen draws X143. A read of the instance shows that the one link that was to carry it, glossaryTerms on R3-WordLinkValues, names Observer, an element of the concept physics glossary entry. A read beats a declared state, so that screen shows the target's name. The Explorer still needs X143 for a link whose target sits outside the source concept. Section 8 lists it.
- A link in text carries AN9 as its accessible name.

### 5.14 Set, property, JSON Schema and graph nodes

See [R3-Superset](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Superset), [R3-PropertyReportsTo](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PropertyReportsTo) and [R3-SchemaEnumerated](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-SchemaEnumerated).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X146 | title of the block above the fields | "Part of the concept **{concept}**" | none |
| X147 | set block, labels | "Sits inside" · "Sets inside it" · "Elements directly in it" | none |
| X148 | set block and a concept's Sets table: the cell "Sits inside" of a set that sits inside no set, and the cell "Sets inside it" of a set that holds no set | "No set" | none |
| X149 | set block, under the table of elements | "{n} more elements sit in the sets inside it." | none |
| X150 | property block, labels | "Field name" · "JSON type" · "Required" · "Title" · "Description" · "Parent property" · "Takes its values from" | none |
| X151 | property block, a link under the values | "Open its elements" | none |
| X152 | property block, no ENUMERATES relationship | "No ENUMERATES relationship ends at this property, so it takes any value of its type." | none |
| X153 | JSON Schema block, labels | "JSON Schema of" · "Words it checks · {n}" · "Fields it names" | none |
| X154 | JSON Schema block, the table of fields, headings | "Field name" · "JSON type" · "Required" · "Has a property node" | none |
| X155 | JSON Schema block, the two lists of the second ENUMERATES shape | "Fixed list in this JSON Schema · {n} values" · "Elements of the concept **{B}** · {m}" | real: 2 beside 1; 14 beside 19 |
| X156 | graph node block | "It lists {n} nodes and {m} relationships." | real: core nodes graph of dog: 8 and 7 |
| X157 | a tapestry opened as a word, a link | "Read this tapestry as the graph in view" | none |
| X158 | a concept header opened as a word, a link | "Open the concept **{concept}**" | none |

### 5.15 A relationship's page, and nodes that are not words

See [R3-RelationshipRecorded](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-RelationshipRecorded), [R3-TagNode](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TagNode), [R3-ChangeEntry](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ChangeEntry), [R3-PersonNode](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PersonNode) and [R3-Placeholder](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Placeholder).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X159 | relationship, card title and rows | "Relationship" · "Relationship type" · "From" · "To" | none |
| X160 | relationship, second card title | "Values of its own" | none |
| X161 | relationship, label of the link to its record | "The word that records it" | none |
| X162 | tag node, labels | "Type" · "Value" · "Belongs to" | none |
| X163 | change entry, labels | "When" · "Who" · "Operation" · "Nodes it touched" · "What changed" | none |
| X164 | change entry, values of "Who" | "the instance's owner" · "an admin" · "a caller on this machine" | none |
| X165 | change entry, a node it names that the graph no longer holds, after the key cut | "no longer in this graph" | none |
| X166 | person node, label | "Public key" | none |
| X167 | placeholder, labels | "Stands for" · "Why it is here" | none |

### 5.16 Nodes table and a tapestry's page

See [R3-Nodes](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Nodes), [R3-NodesLabels](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-NodesLabels), [R3-PhysicsNodes](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-PhysicsNodes) and [R3-TapestryMissing](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TapestryMissing).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X168 | Nodes, column headings | "Name" · "Kind" · "Labels" · "Concepts" | none |
| X169 | Nodes, values of "Kind" | "word" · "tag node" · "change entry" · "person node" · "placeholder" · "outside every concept" · "Atom" · "tapestry value" | "outside every concept": a header, a set or an item that no concept reaches (PRD D53) |
| X170 | Nodes, a label button: the stored label in mono, its plain meaning, its count | "{label} · {meaning} · {count}" | {meaning}: one of the twelve plain meanings (B27). Section 6.1 lists the twelve |
| L22 | a tapestry's Nodes table, a label button with no count | "{label} · {meaning}" | {label} in mono; {meaning} as X170. The first version shows no count. The screens could not draw one, because no saved read gives the count for each label inside a tapestry |
| X171 | Nodes, total line with labels pressed | "{a} to {b} of {n} · nodes with {label} or {label}" | as in "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange" |
| X172 | tabs of the whole graph and of a tapestry | "Concepts" · "Nodes" · "Picture" · "Health Audit" | none |
| HA1 | the Health Audit tab, a placeholder: the line under each sub-tab's card title (HA2) | "The health audit of this graph is not built yet. This tab holds its place." | none |
| HA2 | the Health Audit tab's sub-tabs, at the top of its card, built for the whole graph (5.26, 5.27, 5.25, 5.28) and placeholders for a tapestry; their row is named "Tabs of Health Audit" (L4) | "Overview" · "Node Status" · "JSON Schemas and Property Trees" · "Node Reduction" | none |
| HA3 | Health Audit, Overview: the line that opens the list of checks, under HA1 | "This panel will show an overview of the following checks for the tapestry being displayed:" | none |
| HA4 | Health Audit, Overview: the checks, one bullet each, in order | "no orphaned nodes: whether there are any orphaned nodes in this tapestry." · "validation: whether there are any nodes that do not validate. This will be broken down into validation category, with JSON Schema being the only category so far. (The JSON Schema being validated will be the JSON Schema in the Tapestry LMDB, so this will also check whether the Tapestry LMDB even exists.)" · "uniqueness: whether every node has a tapestryKey, and whether each tapestryKey is unique. Also, a breakdown of the number of tapestryKeys in each category. (These categories have not yet been described formally, but there will be at least two: “arbitrary-valued”, which will be integers or strings and have no meaning outside the context of the local brain, and “social-valued” which could best be described as similar to the tokens of an LLM.)" · "JSON Schemas & Property Trees:" · "reduction: whether there are any nodes that are not in their reduced state." | none |
| HA5 | Health Audit, Overview: the one bullet nested under the fourth check of HA4 | "Whether every JSON Schema node has an associated property tree, and whether the JSON Schema and its property tree match" | none |
| HA6 | Health Audit, Overview: the line that opens the list of stats, after the checks | "This tab, or perhaps a companion tab, will show a summary of stats of the tapestry databases:" | none |
| HA7 | Health Audit, Overview: the stats, one bullet each, in order | "number of neo4j nodes" · "number of neo4j edges" · "size of the neo4j database (in MB or GB)" · "number of nodes with and without a Tapestry LMDB file" · "size of the Tapestry LMDB database (in MB or GB)" · "number of events in the local strfry" · "size of the local strfry" | none |
| HA8 | Health Audit, Node Status, with a tapestry in view: what it will show, under HA1 | "This panel will show the status of each node in the tapestry being displayed: whether it is orphaned, whether it validates, whether it has a tapestryKey and whether that key is unique, and whether it is in its reduced state." | none |
| HA9 | Health Audit, Node Reduction: what it will show, under HA1 | "This panel will show whether there are any nodes in the tapestry being displayed that are not in their reduced state, and which nodes those are." | none |
| HA10 | Health Audit, JSON Schemas and Property Trees, with a tapestry in view: what it will show, under HA1 | "This panel will show, for each JSON Schema node in the tapestry being displayed, whether it has an associated property tree, and whether the JSON Schema and its property tree match." | none |
| X244 | Nodes, in the place of the table when the graph holds more than 50,000 nodes and no label is pressed: the title, then the body (PRD D60) | "Too many nodes to list at once." · "This graph holds {n} nodes. The table lists up to {bound} at a time, so press a label that holds no more than that." | {n}: the count of TapestryNode, every node; {bound}: 50,000 |
| X245 | Nodes, in the place of the table when the labels pressed hold more than 50,000 nodes together: the title, then the body (PRD D60) | "Too many nodes to list at once." · "The labels pressed hold up to {n} nodes. The table lists up to {bound} at a time, so press fewer labels, or labels that hold fewer nodes." | {n}: the sum of their counts, so a node with two of them counts twice; {bound} as X244 |
| X246 | Nodes, a caption under the label buttons when the graph holds more than 50,000 nodes (PRD D60) | "On a graph this large, each count is every node that carries the label, so a count can include nodes the table does not list." | none |
| X173 | a tapestry's Nodes table, one more heading and its values | "In by" · "the tapestry's list" · "a concept's graph" · "a class thread" | none |
| X174 | hint on "In by" | "A tapestry holds the nodes its own list names, the nodes each concept's graphs list, and each concept's class thread to any depth." | none |
| X175 | a row the tapestry lists and the graph does not hold | "Not in this graph · {slug}" | {slug}: as the list stores it |
| X176 | total line of a list with such rows | "{n} listed, {m} in this graph" | as in "8 listed, 7 in this graph" (sample) |

- HA3 to HA10 are a placeholder's words, but for HA7, which the whole graph's Overview shows too (5.26), and "Health Audit" in X172 is its name. The owner chose the names and wrote HA3 to HA7. Their capitals ("Health Audit", "Node Status", "neo4j") break rule 2.7 and stay as the owner gave them, until the tab is designed.

### 5.17 A concept's tabs and the pictures

See [R3-DogPictureMain](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DogPictureMain), [R3-GraphPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-GraphPicture) and [R3-BotTeamPicture](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-BotTeamPicture).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X177 | tabs of a concept | "Overview" · "Elements" · "Sets" · "Properties" · "Core nodes" · "Relationships" · "Pictures" | none |
| X178 | tabs of a concept header with no superset | "Overview" · "Relationships" | none |
| X179 | the three pictures of a concept | "Main" · "Property tree" · "Set tree" | none |
| X180 | text buttons in a picture's foot. Proposed 2027-01-01 (ADR `tapestry-explorer-finish/0017`): secondary buttons under the legend on a graph's three pictures | "Zoom in" · "Zoom out" · "Fit all" · "Reading size" | none |
| X181 | sentence in a picture's foot | "Drag to move. Scroll or use the buttons to zoom. Select a node or a line to read about it. Tab moves between nodes." | none |
| X182 | legend in a picture's foot | "Solid line: a relationship the graph holds. Dashed line: two concepts joined through a property or a set." | none |
| X183 | caption under a node's name | "concept header" · "superset" · "JSON Schema" · "property" · "set" · "JSON Schema · validation node" | the last one in the Main picture |
| X184 | text button under a header whose concept takes values from itself. Its accessible name is L24 | "Takes values from itself · {n} properties" · "Takes values from itself · 1 property" | real: grok bot, 1, the property reportsTo. In the picture of the tapestry bot team three concepts carry the button: grok bot, memory fact and ruling (inferred for the concept ruling) |
| X185 | line over the picture of the whole graph. Proposed 2027-01-01 (ADR `tapestry-explorer-finish/0017`): line under the title, beside the buttons | "Select a concept to see its lines to other concepts." | none |
| X186 | relationship types as choice buttons in the foot of a graph's picture | "IS_THE_CONCEPT_FOR" · "IS_A_SUPERSET_OF" · "HAS_ELEMENT" | none |
| L9 | heading over the relationship types X186 in the foot of a graph's picture, and over X251 in the foot of "Concept headers only" | "Relationship types" | none |
| X187 | preview of a join inside a tapestry, one line for each property | "The tapestry's own list names this relationship." · "The tapestry's own list does not name this relationship." | none |
| X188 | under a picture, with the link "Open {table}" | "{table} holds the same content as a table." | {table}: Concepts, Sets, Properties or Core nodes |
| X189 | a picture's box while the Explorer reads the picture | "Drawing the picture of {name}…" | {name}: "the whole graph", a tapestry or a concept |
| X190 | the picture of a tapestry that lists no concept | "Nothing to draw. This tapestry lists no concept." | none |
| X305 | the last line of the legend under a graph's three pictures. Proposed 2027-01-01 (ADR `tapestry-explorer-finish/0018`) | "Thread: the way to the node you selected." | none |

### 5.18 Panels

See [R3-DecentralizedLists](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-DecentralizedLists) and [R3-ConceptsPreview](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-ConceptsPreview).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X191 | head of the list panel | "{concept} · {table} · {choice}" | as in "dog · Elements · Fails"; {choice} only when a filter choice is on |
| X192 | pager of the list panel | "Previous 25" · "Next 25" | none |
| X193 | list panel, its filter matches nothing, with "Clear the filter" | "No row matches “{text}”." | none |
| X194 | the preview panel: the link "Open" and the button "Close" | "Open" · "Close" | accessible names: AN4 and AN5 |
| X195 | a panel while the Explorer reads its content | "Reading {name}…" · "Reading the rows of {table}…" | {name}: as X43. In the graph picker the caption reads "Reading the list of graphs…" |

### 5.19 Advanced

See [R3-AdvancedNeo4j](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-AdvancedNeo4j), [R3-StoredToday](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredToday) and [R3-StoredTwoTags](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-StoredTwoTags).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X196 | under the title, on "Neo4j properties" and "Stored JSON"; X301 on "Node reduction" | "Advanced. This is the node as the graph stores it. This tab only reads." | none |
| X197 | link beside the title | "Back to {name}" | {name}: the node |
| X198 | tabs | "Neo4j properties" · "Stored JSON" · "Node reduction" | none |
| X199 | Neo4j properties, labels of the first rows | "tapestryKey" · "Copy key" · "Address of this node" · "Labels" · "Author on record" · "Tag nodes · {n}" | none |
| X200 | under "Copy link" | "Only the owner and the admins of this instance can open this link." | none |
| X201 | values of "Author on record", each followed by the public key cut | "this instance's assistant" · "the instance's owner" · "another author" · "No author recorded" | the canvas shows a declared sample key |
| X202 | caption of "Author on record", under every value of the row, "No author recorded" included | "A node that a graph operation makes carries this instance's assistant as its author, whoever made it. A change entry says who made a change." | none |
| X203 | headings of the table of raw properties | "Property" · "Value" | none |
| L23 | the label of the last row of raw properties | "Neo4j id" | none |
| X204 | the caption of that last row, under Neo4j's own id | "Neo4j's own id. It can change. Use the tapestryKey." | none |
| X205 | Stored JSON, names of the cards | "json tag node" · "tapestryValue" · "Tapestry JSON" · "Compared" | none |
| X206 | Stored JSON, a word with two json tag nodes | "json tag node 1 of 2" · "json tag node 2 of 2" | none |
| X207 | a card's viewer button. A place that holds nothing has no button | "View" · "Hide" | accessible names: AN8 |
| L18 | on the canvas only, the caption under a stored text that a screen cuts at 40 lines | "The canvas shows the first {n} of {m} lines." | {n}: 40. The product shows every line and has no such caption |
| X208 | Compared, the name of a pair | "json tag node and tapestryValue" · "json tag node and Tapestry JSON" · "tapestryValue and Tapestry JSON" · "json tag node 1 and json tag node 2" | none |
| X209 | Compared, headings of the table of differences, and the button past 20 rows | "Where" · "{place} holds" · "{place} holds" · "Show all {n}" | {place}: the card's name |
| X210 | Compared, while the Explorer reads the places | "Comparing…" · "Waiting for {place}" | none |
| L15 | a card of a stored place while the Explorer reads it, the caption over its skeleton | "Reading the {place}…" | {place}: the card's name, as X205: json tag node, tapestryValue or Tapestry JSON |
| X211 | a card whose place the Explorer could not read, in place of RA2 | "Holds · not read" | followed by X46 or X47 and "Try again" |

### 5.20 The sheets and the trail screen

These strings stand on the canvas only: on the three sheets and on the trail screen. The product shows none of them. See [R3-TrailRules](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-TrailRules), [R3-Marks](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Marks), [R3-States](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-States) and [R3-Addresses](https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Addresses).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X214 | `R3-TrailRules`, title | "The trail" | none |
| X215 | `R3-TrailRules`, sentence | "Nine actions. Each strip shows the trail before the action and the trail after it." | none |
| L2 | `R3-TrailRules`, each strip, the label beside the first trail | "Before" | none |
| L3 | `R3-TrailRules`, each strip, the label beside the second trail | "After" | none |
| X216 | `R3-TrailRules`, name of strip (a) | "Choose “dog” in the trail" | none |
| X217 | `R3-TrailRules`, name of strip (b) | "Open “Rover” from the Elements table" | none |
| X218 | `R3-TrailRules`, name of strip (c) | "Choose another row in the list panel" | none |
| X219 | `R3-TrailRules`, name of strip (d) | "Change “Seen from”" | none |
| X220 | `R3-TrailRules`, name of strip (e) | "Open one more node from a trail of six steps" | none |
| X221 | `R3-TrailRules`, name of strip (f) | "Open a node by its tapestryKey" | none |
| X222 | `R3-TrailRules`, name of strip (g) | "Choose the tab “Elements”" | none |
| X223 | `R3-TrailRules`, name of strip (h) | "Open “Advanced”" | none |
| X224 | `R3-TrailRules`, name of strip (i) | "Open Rover's validation node" | none |
| X225 | `R3-Marks`, title | "Marks" | none |
| X226 | `R3-Marks`, sentence | "The three marks, each with a reason. Then the label tag and three tier lines." | none |
| X227 | `R3-Marks`, section heads | "The three marks" · "The label tag" · "Tier lines" · "In Dark" | none |
| X228 | `R3-Marks`, what the row Passes compares | "Rover against the JSON Schema of the concept **dog**." | none |
| X229 | `R3-Marks`, what the row Fails compares | "The concept header physics glossary entry against the JSON Schema of the concept **word**." | none |
| X230 | `R3-Marks`, what the row Could not be checked compares | "The record of a relationship. It holds no JSON document." | none |
| X231 | `R3-Marks`, name of the label tag row | "A stored label" | none |
| X232 | `R3-Marks`, name of the third tier row | "A Tier 3 line, as a specimen" | none |
| X233 | `R3-States`, title | "States" | none |
| X234 | `R3-States`, sentence | "A control at rest, pointed at and focused. Then a table, a card and a panel while the Explorer reads them, after a failed read, and with nothing to show." | none |
| X235 | `R3-States`, section heads | "A control" · "A table" · "A card" · "A panel" | none |
| X236 | `R3-States`, names of the looks | "At rest" · "Pointed at" · "Focused" · "Reading" · "Failed" · "Nothing to show" | none |
| X237 | `R3-States`, caption under "A control" | "The second and third looks are stills. A reader sees them by pointing at a control or by moving focus to it." | none |
| X238 | `R3-Addresses`, title | "Addresses" | none |
| X239 | `R3-Addresses`, sentence | "Each form of address as one line, with the state it opens. The host and the key are samples." | none |
| X240 | `R3-Addresses`, headings | "Form" · "Address" · "It opens" | none |

The sheets write no rule. A row names its specimen. A row of R3-Marks also names what its mark compares.

### 5.21 The picture "Concept headers only"

The second picture of a graph's tab "Picture" (design guide B22). See the clickable page [ConceptHeadersOnly.html](./tapestry-explorer-wireframes-concept-headers-only/ConceptHeadersOnly.html), states 1 to 15. The owner approved these words as drafted on 2026-12-19 (PRD D75). This picture also uses X79, X180, X181, X183, X184 with L24, X189, X190, X194, L8 and L9 as the other pictures do. Its line preview uses RT1 to RT4, and its lines' sentences RT14 to RT17.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X248 | choice links under the title of the picture card of a graph: the whole graph or a tapestry. Proposed 2027-01-01 (ADR `tapestry-explorer-finish/0017`): buttons at the right of the title, with "Graphical View" third | "Concepts with their supersets" · "Concept headers only" | none. The first is the picture round 3 drew, and the card opens on it |
| X249 | line under the choice links, in "Concept headers only". Proposed 2027-01-01 (ADR `tapestry-explorer-finish/0017`): line under the title, beside the buttons | "Every line shows. Select a concept to pick out its lines." | none. "Concepts with their supersets" keeps X185 |
| X250 | legend in the foot of "Concept headers only": one item beside each sample line, then a last item | "Solid line: subsumes." · "Dotted line: has as an instance." · "Dashed line: provides values for." · "Each line runs from the concept that does it to the other, and its head points at the other." | none. It stands in the place of X182 |
| X251 | relationship types as choice buttons in the foot of "Concept headers only", under L9 | "SUBSUMES" · "HAS_INSTANCE" · "PROVIDES_VALUES_FOR" | none. All three open pressed |
| X252 | the count on a card whose lines of one kind leave it and fold. Its accessible name is L27 | "subsumes {n} concepts" · "has {n} concepts as instances" · "provides values for {n} concepts" | {n}: the lines that fold. Real: word, "subsumes 61 concepts"; concept header, "has 91 concepts as instances" |
| X253 | the count on a card whose lines of one kind arrive at it and fold. Its accessible name is L27 | "is subsumed by {n} concepts" · "is an instance of {n} concepts" · "takes values from {n} concepts" | {n}: as X252. No concept on the owner's instance had one on 2026-12-19 |
| X254 | under a count of X252, when 5 or fewer concepts in view are left out | "Not under {name}: {names}" · "Not an instance of {name}: {names}" · "Takes no values from {name}: {names}" | {name}: the card's concept. {names}: the concepts left out, in name order, with commas. Real: "Not under word: graperank, ruling, web of trust" |
| X255 | under a count of X252, when no concept in view is left out | "Every other concept here is under {name}." · "Every other concept here is an instance of {name}." · "Every other concept here takes values from {name}." | {name}: the card's concept. Real: "Every other concept here is an instance of concept header." |
| X256 | under a count of X253, when 5 or fewer concepts in view are left out | "Doesn't subsume {name}: {names}" · "Doesn't have {name} as an instance: {names}" · "Provides no values for {name}: {names}" | as X254 |
| X257 | under a count of X253, when no concept in view is left out | "Every other concept here subsumes {name}." · "Every other concept here has {name} as an instance." · "Every other concept here provides values for {name}." | as X255 |
| X258 | text button on a card whose concept has itself as an instance. Its accessible name is L28 | "Has itself as an instance" | none. Real: concept header |
| X259 | heading of the band at the foot of the picture, over the cards with no line of their own | "{n} concepts with no line of their own" · "1 concept with no line of its own" | {n}: the cards in the band. Real: 28 on the whole graph |
| X260 | caption under X259, when a count on any card folds lines | "A count on a card above may stand for their lines." | none |
| X261 | heading over the cards when no line joins any two concepts in view | "No line joins any two of these concepts." | none. It stands in the place of X259, and every card stands under it |
| X262 | the picture's box, the picture failed, with the link "Open Concepts" | "The Explorer could not draw this picture. Concepts lists the same concepts as a table." | none. It stands in the place of X45 |
| X263 | last line of the foot of "Concept headers only", with the link "Open Concepts" | "Concepts lists these concepts as a table." | none. It stands in the place of X188 |
| X264 | title of the preview of a line | "{a} subsumes {b}" · "{a} has {b} as an instance" · "{a} provides values for {b}" | {a}: the concept the line runs from. {b}: the concept it runs to. Real: "dog breed provides values for dog" |
| X265 | a concept's preview in this picture: a block title, then a label over each kind of line the concept has | "Its lines in this picture" · "Subsumes" · "Subsumed by" · "Has as instances" · "An instance of" · "Provides values for" · "Takes values from" | none. Under each label stand the names of the concepts at the line's other end, each a link. Real: dog breed, "Has as instances" irish setter and "Provides values for" dog |
| X266 | that block, for a concept with no line of its own | "No line of its own in this picture." | none |
| X267 | that block, under a label, in the place of the names, for the lines a count folds | "{n} concepts, in the count on its card" | {n}: as X252. Real: word, under "Subsumes", "61 concepts, in the count on its card" |
| X268 | a line's preview, title over the relationships behind the line | "Behind this line" | none. One row for each relationship: its type as stored, a link whose accessible name is L30, and its sentence RT1 to RT4 |

- X253's first form holds "is" followed by "by", the sign of the passive voice (rule 2.3). It had its second reading. The card's concept is the one the lines arrive at, so the form keeps it as the subject.
- X251 shows the three types in mono capitals, the form a stored relationship type takes. The graph stores no relationship of these types (PRD D63), so rule 2.11 does not cover them, and they break rule 2.7. They keep that form because the three declared types are named so, and a reader who meets SUBSUMES in a query or a description reads the same word. The owner approved these words as drafted on 2026-12-19 (PRD D75).
- In X250, X252 to X258, X264 and X265, and in L26 to L28 through them, "instance" is the word of HAS_INSTANCE: a concept whose header is an element of another concept's superset. Term T50 uses "instance" for an installation of the product. The two senses never meet in one string, as with "part" in rule 2.4.
- The names under a count follow the rule of PRD D65 for leaving lines and of D71 for arriving ones: for SUBSUMES, the concepts not reached at any depth, and for the other two kinds, the concepts with no such line. Past 5 the card names none, and the count's preview lists the concepts it stands for.

### 5.22 Node reduction

The third tab of a word's Advanced (X198), which says whether the word can be reduced, and shows the checklist behind the answer. Story node-reduction #1; ADR node-reduction/0001 Decision 7. The owner approved the story's words with the story on 2026-12-20, and the ADR's own words with the ADR. X283 to X294 are story node-reduction-verdict #1's (ADR node-reduction-verdict/0001 Decision 7), approved the same way on 2026-12-21; X286's fourth string and X294 as it stands are that ADR's Amendment 2, approved during its review that day. X295 to X300, and X285's "Every value can be a value node", are story node-reduction-verdict #2's (ADR node-reduction-verdict/0002 Decision 9), approved with that ADR on 2026-12-22; its button, card, toast and refusals are CH360 to CH368 (section 4.9). X301 and X302 are that ADR's Amendment 1, approved the same day, and X303 its Amendment 2, approved on 2026-12-23. X279 was the property tree rows' sentence until they were checked. It is retired, and its id isn't used again. While the checks run the tab reads X104's "Checking…". It also uses W3's marks, "Show details" (X33), X84 for a JSON Schema node or a concept with no name, B31's words for a concept's parts, X43 with "Try again", and RS1 to RS11 for a check's reasons, as the word page uses them.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| X270 | the checklist's first row | "This node's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas" | none |
| X271 | the first row's reason, when the Tapestry LMDB holds no Tapestry JSON for the word, or holds one that can't be read | "The Tapestry LMDB holds no Tapestry JSON for this node." · "The Tapestry LMDB holds something for this node that can't be read as JSON." | none. A relationship record that holds no JSON document reads RS9 instead of the first |
| X272 | a roll-up's reason, on the first row, on "It fits its own JSON Schemas" and on X298's second result: some fail · some could not be checked, none failing | "It fails {n} of its {m} JSON Schemas." · "{n} of its {m} JSON Schemas could not be checked." | {n}: the ones that fail, or could not be checked. {m}: all of them |
| X273 | heading of the list of JSON Schema nodes, under the first row | "JSON Schemas with a validation thread to this node · {n}" | {n}: the JSON Schema nodes listed |
| X274 | the list, and the first row's reason, when no JSON Schema node has a validation thread to the word | "No JSON Schema has a validation thread to this node." | none |
| X275 | the six rows under each JSON Schema node, in order | "Its Tapestry JSON is in the Tapestry LMDB" · "It is a usable JSON Schema" · "It fits its own JSON Schemas" · "This node fits it" · "It has a property tree" · "Its property tree and it match" | none |
| X276 | the first row's reason under a JSON Schema node: the Tapestry LMDB holds none · holds one that can't be read | "The Tapestry LMDB holds no Tapestry JSON for this JSON Schema." · "The Tapestry LMDB holds something for this JSON Schema that can't be read as JSON." | none |
| X277 | the reason of "It is a usable JSON Schema": no jsonSchema section · it doesn't compile | "Its Tapestry JSON has no jsonSchema section." · "Its jsonSchema section can't be used as a JSON Schema: {problem}" | {problem}: the compile's own words, in mono |
| X278 | the reason of a row an earlier row stops | "Could not be checked until “{row}” passes." | {row}: X275's first, second or fifth label, or X270 |
| X280 | button under the checklist, which runs every check again | "Check again" | none. Disabled while the checks run |
| X281 | the reason of "It fits its own JSON Schemas" when no JSON Schema node has a validation thread to the JSON Schema node | "No JSON Schema has a validation thread to it." | none |
| X282 | the reason of "This node fits it" when it fails | "This node's Tapestry JSON doesn't fit it." | none. Its findings fold under "Show details", in RS2 to RS8 |
| X283 | the answer, first on the card and its largest text: every check passes · some don't · one doesn't | "This node can be reduced." · "This node can't be reduced yet. {n} of {m} checks don't pass." · "This node can't be reduced yet. 1 of {m} checks doesn't pass." | {n}: the rows that fail or could not be checked. {m}: every row but "Its nostr facts have a place". Its mark is "Fails" when any row fails, else "Could not be checked" when any could not be |
| X284 | heading of the rows about the word's own data, under the first row | "This node's data" | none |
| X285 | the six rows under X284, in order | "It isn't part of a concept's own structure" · "Every field has a property node" · "No field is a list" · "No value is too long to be a key" · "Every value can be a value node" · "Its nostr facts have a place" | none. When the first row stops the middle four, they read X278 |
| X286 | the reason of "It isn't part of a concept's own structure": a core node · a set · a property node · a part that no concept holds | "It is the {role} of {concept}." · "It is a set of {concept}." · "It is a property of {concept}." · "It is a {role} that isn't joined to any concept." | {role}: B31's word for the part, such as "superset"; in the last, "superset", "set", "property" or "JSON Schema". {concept}: the concept's name |
| X287 | the reason of "Every field has a property node" | "{n} fields have no property node." · "1 field has no property node." | {n}: the fields. Each is listed under "Show details", in mono |
| X288 | the reason of "No field is a list" | "{n} fields are lists." · "1 field is a list." | as in X287 |
| X289 | the reason of "No value is too long to be a key" | "{n} values are over 1,978 bytes." · "1 value is over 1,978 bytes." | as in X287 |
| X290 | the reason of "Its nostr facts have a place", which always reads "Could not be checked" | "Not checked yet, and not counted above." | none |
| X291 | the reason of "It has a property tree": none · more than one | "No primary property is joined to it." · "More than one primary property is joined to it." | none |
| X292 | the reason of "Its property tree and it match", and, its first two, of X298's first result: fields differ · one differs · the JSON Schema has no section for its concept | "{n} fields differ." · "1 field differs." · "It has no section for its own concept." | {n}: the fields. Each is listed under "Show details", in X293's words |
| X293 | a field under "Show details" of X292: only in the JSON Schema · only in the property tree · of two types; then the words for no type, and for several | "{field}: only in the JSON Schema" · "{field}: only in the property tree" · "{field}: {type} in the JSON Schema, {type} in the property tree" · "no type" · "{type} or {type}" | {field}: its path from the concept's key, in mono, such as dog.breed. {type}: its type on that side |
| X294 | the reason of "Every field has a property node" and of "Its property tree and it match" when property nodes don't say which field they stand for · one doesn't · the property tree has over 1,000 fields | "{n} of its property nodes don't say which field they stand for." · "1 of its property nodes doesn't say which field it stands for." · "Its property tree is too large to check." | {n}: those property nodes, whose Tapestry JSON is missing, can't be read or names no field |
| X295 | the reason of "Every value can be a value node": values that are empty or no texts · one · values that are a key already in use by the word or by history · one. With both, both sentences stand, in this order | "{n} values are empty, or aren't texts." · "1 value is empty, or isn't a text." · "{n} values are the key of this node, of one of its tags, or of a change entry." · "1 value is the key of this node, of one of its tags, or of a change entry." | as in X287 |
| X296 | heading of the word's Atoms, under the answer (X283): with none · with some | "Its Atoms" · "Its Atoms · {n}" | {n}: how many. The section shows when the word has Atoms or can be reduced |
| X297 | under X296 with none, over the button CH360 | "It has no Atoms yet." | none |
| X298 | the two results under X296 with some, each with its mark | "The JSON rebuilt from its Atoms matches this node's data" · "The rebuilt JSON fits each of its JSON Schemas" | none. Their reasons are X292's first two strings and X272's, or X274 when the word has no JSON Schema; with no Tapestry JSON to compare, X278 with X270 |
| X299 | a field under "Show details" of X298's first result: only in the word · only in its Atoms · another value, or none | "{field}: only in this node" · "{field}: only in its Atoms" · "{field}: its Atom holds another value, or none" | {field}: as in X293 |
| X300 | after the reason of X298's first result, when Atoms don't say their field · one | "{n} of its Atoms don't say which field they hold." · "1 of its Atoms doesn't say which field it holds." | {n}: those Atoms |
| X301 | under the title on "Node reduction", in place of X196, since this tab makes a word's Atoms | "Advanced. This is the node as the graph stores it." | none |
| X302 | the reason of "Every field has a property node" when each has one and some share one, so an Atom couldn't say which field it holds | "{n} fields share a property node." | {n}: those fields. Each is listed under "Show details", as X287's are |
| X303 | the reason of "Every value can be a value node" when the word's Tapestry JSON holds only what the graph rebuilds, so there is nothing to make Atoms of | "It has no data of its own." | none |

### 5.23 A concept's Health Audit

The ninth tab of a concept, after "Graphical View". It says whether the concept is put together properly, what is wrong and where to go. Story concept-health-audit #1; ADR concept-health-audit/0001 Decision 6. The owner approved HA11, HA13 to HA15, HA21 and HA12's first two strings with the story, the rest with the ADR as written, and HA24 with the test plan, all on 2026-12-23.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| HA11 | the tab | "Health Audit" | none |
| HA12 | the answer, first on the card and its largest text: every check passes · some don't · one doesn't | "All {m} checks pass." · "{n} of {m} checks don't pass." · "1 of {m} checks doesn't pass." | {n}: the checks that fail or could not be checked. {m}: the checks that are built, 3 today. Its mark is "Fails" when one fails, else "Could not be checked" when one could not be |
| HA13 | under HA12 | "{k} more checks aren't built yet." | {k}: the rows that read HA15 |
| HA14 | the six rows, in order | "Core nodes" · "Orphans" · "JSON Schema and property tree" · "Validation" · "Uniqueness" · "Reduction" | none |
| HA15 | the last three rows, which carry no mark | "Not built yet" | none |
| HA16 | "Core nodes": it passes · it fails · one line for each role with no node · it passes for a concept from a file | "All 8 core nodes are here." · "{n} of its 8 core nodes are here." · "{role}: no node with a tapestryKey holds this role" · "All {m} core nodes that a concept from a file has are here." | {n}: the roles that have a node. {role}: B31's word for it, such as "concept graph". {m}: 3 |
| HA17 | "Orphans": it passes · it fails · it fails for one node | "Each of its {m} core nodes, sets and properties is an element of some concept." · "{n} of its {m} core nodes, sets and properties are elements of no concept." · "1 of its {m} core nodes, sets and properties is an element of no concept." | {m}: the nodes judged, each once. {n}: those in no concept, listed under "Show details", each a link to its page |
| HA18 | "Orphans", last, when some nodes are elements of the concept word and no other: several · one | "{n} are elements of the concept **word** alone. The graph rules report them." · "1 is an element of the concept **word** alone. The graph rules report it." | {n}: those nodes. They pass here |
| HA19 | "JSON Schema and property tree": it passes · the concept has no JSON Schema node | "They have the same fields, with the same types." · "This concept has no JSON Schema node." | none. Its other reasons are X276, X277 and X291 to X294 |
| HA20 | under a JSON Schema's result, when the graph's JSON Schema is another one | "The json tag node holds a different JSON Schema. This check goes by the Tapestry LMDB." | none. It changes no result |
| HA21 | under a fault that no page of the Explorer can mend | "The Explorer can't fix this yet." | none |
| HA22 | in place of HA21, under fields that differ, in a concept that this instance's assistant made and whose properties can be changed | "The next change to a property there brings the two in line." | none. "There" is the Properties tab, which HA23's second link opens |
| HA23 | the links under a fault, to where it is mended or, where it can't be, to where it shows | "Open Core nodes" · "Open Properties" · "Open Stored JSON" | none |
| HA24 | "Orphans", after HA17, when more nodes are in no concept than the list holds | "The list shows the first {m}." | {m}: how many the list holds, 200 |
| HA25 | "JSON Schema and property tree", first, when the concept has more than one JSON Schema node; HA21 and "Open Core nodes" follow | "This concept has {n} JSON Schema nodes. A concept should have one." | {n}: those nodes. The check fails, whatever each says |

- "Health Audit" keeps the owner's capitals, as in X172.
- "Checking…" (X104) stands while the checks run, and "Check again" (X280) runs them again.
- With more than one JSON Schema node, each result stands under that node's name, a link to its page.

### 5.24 A word's Graphical View

The third tab of a word, after "Relationships". It draws the word's Atoms beside the property tree of the concept it is seen from. Story node-reduction-verdict #3; ADR node-reduction-verdict/0003 Decision 6. The owner approved AT4, AT6 to AT9 and the first string of AT1, AT2 and AT5 with the story, and the rest with the ADR, all on 2026-12-23. He approved AT14 and AT15 with story node-reduction-verdict #5 on 2026-12-25 (ADR node-reduction-verdict/0004 Decision 3).

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| AT1 | over the picture, for a word with Atoms and several concepts: several belong to the one seen · one does · none does | "{n} of its {m} Atoms belong to **{concept}**." · "1 of its {m} Atoms belongs to **{concept}**." · "None of its {m} Atoms belong to **{concept}**." | {n}: the Atoms whose property node is in that concept's property tree. {m}: all of the word's. {concept}: the concept in "Seen from" |
| AT2 | after AT1, whose the rest are: several · one · all of them | "The others belong to **{concepts}**." · "The other belongs to **{concepts}**." · "They belong to **{concepts}**." | {concepts}: the other concepts that have some, with commas. Left out when AT13 shows |
| AT3 | in place of AT1 and AT2, when one concept has them all and is the one seen; and for a word's one Atom, whichever concept has it | "All {m} of its Atoms belong to **{concept}**." · "Its one Atom belongs to **{concept}**." | {m}: as in AT1. {concept}: the concept that has them |
| AT4 | over the picture, with no Atoms, when the word can be reduced and some are drawn | "It has no Atoms yet. The dashed ones are proposed." | none |
| AT5 | in place of AT4, when it can't be reduced: some are drawn · none is | "It can't be reduced yet. The dashed Atoms are the ones it could have." · "It can't be reduced yet, and none of its fields here could have an Atom." | none. The link "Node reduction" (X198) follows |
| AT6 | over the picture, when its Atoms differ from its data | "Its Atoms no longer match its data." | none. AT13 follows when it holds, and then the link "Node reduction" |
| AT7 | under the name of an empty place, why it has no Atom: the word has no such field · the graph rebuilds it · it is a list, or in one · its value can't be one · anything else · the field has no property node | "not filled" · "from the graph" · "a list" · "can't be a value node" · "no Atom" · "no property node" | none. "no Atom" also names an empty place in the key |
| AT8 | under the name of an Atom that doesn't hold what the word does | "differs" | none |
| AT9 | over the picture, last, when the concept has no primary property | "The concept **{concept}** has no property tree, so it holds none of this word's Atoms." | {concept}: as in AT1 |
| AT10 | in the key, and the preview panel's kind line | "proposed Atom" · "proposed value" | none. Once they are made: "Atom" and "tapestry value" (X169) |
| AT11 | the preview panel of an Atom or a value | "Field" · "Value" | none. An object's Atom has no value, and a value no field |
| AT12 | in place of AT4 or AT5, with no Atoms and none drawn, when a field may still get one: another concept with the same key has it, the word fills none of this concept's fields, or its Tapestry JSON can't be read | "It has no Atoms yet, and none are proposed here." | none. The link "Node reduction" follows when the word can't be reduced |
| AT13 | after AT6, when some of its Atoms are in no property tree of its concepts: several · one | "{n} of its Atoms belong to none of its concepts." · "1 of its Atoms belongs to none of its concepts." | {n}: how many |
| AT14 | in the card of CH361 on this tab, between CH362 and CH363, for a word of several concepts | "This makes the Atoms for all of its concepts, not only **{concept}**." | {concept}: the concept in "Seen from" |
| AT15 | under CH366 on this tab, in place of CH368 | "{name} can't be reduced now." | {name}: as CH361. The link "Node reduction" (X198) follows |

- The tab, its help, its key's title and "Put back" are those of a concept's "Graphical View".
- With a property tree of over 1,000 places, X294's last string stands over the picture, alone.

### 5.25 The whole graph's JSON Schemas and Property Trees

A sub-tab of the whole graph's "Health Audit", the first of the four to be built. One row for each JSON Schema of each concept, and whether it matches its property tree. Story graph-health-audit #1; ADR graph-health-audit/0001 Decision 6 and Amendment 1. The owner approved most of these with the story and the mockup and the rest with the ADR, on 2026-12-23, and HA36 and HA33's strings for one with the test plan, on 2026-12-24.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| HA26 | the summary, the sub-tab's largest text | "{n} of {m} JSON Schemas match their property trees." | {n}: the rows whose Match is "Match". {m}: every row, whatever is filtered |
| HA27 | the choice buttons under it: every row · then one for each result · a concept with more than one | "All {n}" · "Match {n}" · "Differ {n}" · "No section {n}" · "Can't be compared {n}" · "More than one on a concept {n}" | {n}: how many rows of the whole graph. From the third on, a button shows only when it has a row |
| HA28 | under the choices, the concepts with no row: several · one | "{n} concepts have no JSON Schema, so they have no row: {names}." · "1 concept has no JSON Schema, so it has no row: {names}." | {names}: every one, by name, as "a, b and c". They count as no fault |
| HA29 | the headings, and the choices of "Sort by" after its first | "Concept" · "JSON Schema" · "Primary property" · "Property tree" · "Match" | none |
| HA30 | the cells' marks. "JSON Schema": the first three. "Primary property": the first, fourth and fifth, and the last for a concept from a file, which has none. "Match": the sixth to the ninth. Beside a concept's name: the fifth, when it has more than one JSON Schema | "Present" · "None" · "Can't be used" · "Missing" · "More than one" · "Match" · "Differs" · "No section" · "Can't be compared" · "None needed" | none. "Present", "Match" and "None needed" take the look of "Passes", "Can't be compared" that of "Could not be checked", and the rest that of "Fails" |
| HA31 | after a concept's name, when it has more than one JSON Schema | "{i} of {n}" | {i}: which one, by name |
| HA32 | "Property tree": several fields · one · none in the JSON Schema · no JSON Schema that can be used, or no section | "{h} of {f} fields" · "{h} of 1 field" · "No fields, so none needed" · "No fields to look for" | {h}: the fields with a property node. {f}: the fields the JSON Schema names. The cell is empty when there are fields but the property tree is too large to count in |
| HA33 | under "Differs", each that holds, in order, for several and for one: fields only in the JSON Schema · only in the property tree · in both, of another type | "{n} fields have no property node." · "1 field has no property node." · "{n} property nodes have no field in the JSON Schema." · "1 property node has no field in the JSON Schema." · "{n} fields have another type in the property tree." · "1 field has another type in the property tree." | {n}: how many. The concept's own tab names them. The reasons under "No section" and "Can't be compared" are X276, X277, X291, X292's third string and X294 |
| HA34 | the panel: its button, closed · open · how many filters are on: several · one · a control's label, then its choices · two labels, "Any problem" the first choice of "Sort by" · a label · the orders of a column of marks · the button that clears | "Sort and filter" · "Hide sort and filter" · "{n} filters on" · "1 filter on" · "Which concepts" · "All concepts" · "Firmware concepts" · "Not firmware" · "Sort by" · "Any problem" · "Order" · "Rows" · "Problems first" · "Problems last" · "Clear the filters" | {n}: the name typed, the choice pressed and "Which concepts" count one each. "Order" reads X78's words for "Concept" and "Property tree". The name's box is X79's first string |
| HA35 | in the table's place, when filters leave no row, over "Clear the filters" | "No JSON Schema fits these filters." | none |
| HA36 | the total line: several · one · X73's {things} · and the {name} of X85's fourth string and of X43 | "{n} JSON Schemas" · "1 JSON Schema" · "JSON Schemas" · "the JSON Schemas of this graph" | {n}: every row |

- With a tapestry in view the sub-tab keeps its placeholder, HA1 and HA10.

### 5.26 The whole graph's Overview

The first sub-tab of the whole graph's "Health Audit": one line for all the checks, a row for each of the five, then the planned database stats. Stories graph-health-overview #1 and #3; ADRs graph-health-overview/0001 and 0003, Decision 5 of each. The owner approved these with the stories, on 2026-12-24 and 2026-12-25.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| HA37 | the row "JSON Schemas and Property Trees", in the place of HA26, when the graph has none | "This graph has no JSON Schemas." | none |
| HA38 | the row's last link, after a link for each kind of problem | "Open the full table" | none |
| HA39 | the heading over the stats, HA7 | "Database stats" | none |
| HA56 | the overall line, under the title: every check passes · several don't · one doesn't · after either, or alone: those that couldn't be checked | "All {m} checks pass." · "{n} of {m} checks don't pass." · "1 of {m} checks doesn't pass." · "{n} couldn't be checked." | {m}: the checks counted, "Reduction" never. {n}: how many |

- The rows' names are HA14's "Orphans", "Validation", "Uniqueness" and "Reduction", and HA2's "JSON Schemas and Property Trees". The stats say HA15.
- The overall line is X104's "Checking…" until every check has ended.
- The rows but the fourth show Node Status's sentences, HA40 to HA46, and HA47's strings from the second on as links, each only when it has a row. They say X85 and X43 with HA52's "the nodes of this graph" while it reads and when it can't, and HA54 when validation stops.
- The row "JSON Schemas and Property Trees" shows HA26, and HA27's strings from the third on as links, each only when it has a row.
- With a tapestry in view the sub-tab keeps its placeholder, HA1 and HA3 to HA7.

### 5.27 The whole graph's Node Status

The second sub-tab of the whole graph's "Health Audit": four checks, then a table with a row for each word and each orphan of no counted kind. Story graph-health-overview #2; ADR graph-health-overview/0002 Decision 5. The owner approved the mockup with the story, on 2026-12-24, and the wider count of orphans with the design.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| HA40 | beside "Orphans": none · several, with their kinds · one, with its kind · several, all of the kind others · one of that kind | "Every node here is in some concept." · "{n} nodes are in no concept: {kinds}." · "1 node is in no concept: {kinds}." · "{n} nodes are in no concept." · "1 node is in no concept." | {n}: every node no concept reaches. {kinds}: HA41, each kind there is, in order, with commas and "and" |
| HA41 | the kinds in HA40, each for several and for one: tags · change entries · people · score cards · any other node | "{n} tags" · "1 tag" · "{n} change entries" · "1 change entry" · "{n} people" · "1 person" · "{n} score cards" · "1 score card" · "{n} others" · "1 other" | {n}: how many. Only the last kind has rows |
| HA42 | beside "Validation" once every word is checked: several fail · one fails · none fails · after either, when some can't be checked · a graph with no words | "{n} of {m} words don't validate." · "1 of {m} words doesn't validate." · "No word fails its JSON Schemas." · "{n} can't be checked." · "This graph has no words." | {n}: how many. {m}: every word |
| HA43 | beside "Validation" while it runs, and after it stopped, for several or none that fail and for one; no mark stands | "Checked {c} of {m} words. {n} don't validate so far." · "Checked {c} of {m} words. 1 doesn't validate so far." | {c}: the words checked. {m}: every word. {n}: the words that fail so far |
| HA44 | beside "Uniqueness": it passes · else the first sentence, then each that holds: keys missing, several · one · keys shared, several · one · shared ones not looked for | "All {n} nodes have a tapestryKey, and each is unique." · "This graph has {n} nodes." · "{n} nodes have no tapestryKey." · "1 node has no tapestryKey." · "{n} tapestryKeys are on more than one node." · "1 tapestryKey is on more than one node." · "Whether each tapestryKey is unique wasn't checked, because this graph is too large." | {n}: in the first two every node, else how many |
| HA45 | beside "Reduction", which has no mark: several or none · one | "{n} of {m} words are in their reduced state." · "1 of {m} words is in its reduced state." | {n}: the words with an Atom. {m}: every word |
| HA46 | over the table, each that holds: nodes with no row, several · one · a list cut short, for keys missing · for keys shared · too many to list, in the table's place · beside "Validation" then | "The table leaves out {n} nodes, such as tags, change entries, people and score cards. The orphans among them are counted above." · "The table leaves out 1 node that is not a word." · "Only {m} of the {n} nodes with no tapestryKey have a row." · "Only {m} of the {n} nodes that share a tapestryKey have a row." · "This graph has more than 50,000 words and orphans, too many to list here." · "Not checked, because this graph has too many words to list." | {n}: how many. {m}: how many have a row |
| HA47 | the buttons over the table, in order; one with no row is left out, but for the first | "All {n}" · "Orphans {n}" · "Don't validate {n}" · "Can't be checked {n}" · "tapestryKey problems {n}" · "Reduced {n}" | {n}: its rows, whatever the panel holds |
| HA48 | the table's columns, and the choices of "Sort by" after "Any problem" | "Node" · "Orphan" · "Validation" · "tapestryKey" · "Reduced" | none |
| HA49 | the cells: "Orphan", yes · no · "Validation", with no mark: not reached yet · nothing to check against · with a mark: could not be checked, which "tapestryKey" reads too · "tapestryKey", three · "Reduced", yes and no | "Orphan" · "No" · "Not checked yet" · "No JSON Schema to check against" · "Can't be checked" · "Missing" · "Not unique" · "Unique" · "Reduced" · "Not reduced" | none. "Passes" and "Fails" are W3's. "No" and "Unique" take the look of "Passes", "Orphan", "Missing" and "Not unique" that of "Fails" |
| HA50 | under a name, for a node in no concept; one that is in a concept and is no word has no line · then why under "Validation": no Tapestry JSON · it doesn't fit · a JSON Schema can't be used, on one concept · on several · its Tapestry JSON can't be read · a relationship record with no document · no tapestryKey · under "Not unique" · then two more under "Validation": a tapestryKey too long to send · no word found by its tapestryKey | "Outside every concept" · "It has no Tapestry JSON." · "Doesn't fit {names}." · "The JSON Schema of {names} can't be used." · "The JSON Schemas of {names} can't be used." · "Its Tapestry JSON can't be read." · "It holds no JSON document." · "It has no tapestryKey." · "{n} nodes have it." · "Its tapestryKey is too long to check." · "The Explorer could not find it to check." | {names}: the concepts, most specific first, with commas and "and". {n}: how many nodes |
| HA51 | the panel: the label of the concepts, with HA34's "All concepts" first · the two orders of "Reduced" · in the table's place when filters leave no row · a concept with no name, in the panel, under a node's name and in HA50 | "Concept" · "Reduced first" · "Reduced last" · "No node fits these filters." · "a concept with no name" | none |
| HA52 | the total line: several · one · X73's {things} · and the {name} of X85's fourth string and of X43 | "{n} nodes" · "1 node" · "nodes" · "the nodes of this graph" | {n}: every row |
| HA53 | the total line of a table with a panel, filtered, of more rows than a page: this table and that of 5.25. X74 stays the line of every other table | "{a} to {b} of {m} that fit the filters, of {n}" | as in "1 to 25 of 562 that fit the filters, of 3,268" |
| HA54 | beside "Validation", over "Try again", when a request failed; HA43 stands above it | "The Explorer could not check every word." | none |
| HA55 | screen readers only: what describes HA47's third and fourth buttons while "Validation" runs, when they show no count | "You can use this when the Explorer has checked every word." | none |

- The checks' names are HA14's. The panel's other words are HA34's, and the name's box is X79's second string.
- Under a name stand the node's concepts, most specific first, joined by " · ". A node with no name shows X84.
- With a tapestry in view the sub-tab keeps its placeholder, HA1 and HA8.

### 5.28 The whole graph's Node Reduction

The fourth sub-tab of the whole graph's "Health Audit": how many words are reduced and can be, what is in the way of the rest, then a table with a row for each word. Story graph-node-reduction #1; ADR graph-node-reduction/0001 Decisions 3 to 6. The owner approved the mockup on 2026-12-26.

| Id | Where it stands | Exact text | Fill slots |
|---|---|---|---|
| HA57 | the largest line, under the title, once every word is checked: several or none reduced · one · while the words are checked, or after it stopped: the same two · in its place: no words · too many to list | "{n} of {m} words are reduced. {r} more can be." · "1 of {m} words is reduced. {r} more can be." · "{n} of {m} words are reduced. {r} more can be, so far." · "1 of {m} words is reduced. {r} more can be, so far." · "This graph has no words." · "This graph has too many words to check here." | {n}: the words with an Atom. {m}: every word. {r}: the ready ones |
| HA58 | under it, for words whose Atoms no longer match: several · one · the control after each, which shows them in the table | "{n} reduced words are out of date. Their Atoms no longer match their data or their JSON Schemas." · "1 reduced word is out of date. Its Atoms no longer match its data or its JSON Schemas." · "Show them" · "Show it" | {n}: how many |
| HA59 | under it, until every word is checked · the progress bar's name | "Checked {c} of {m} words." · "Words checked" | {c}: the words checked. {m}: every word |
| HA60 | the four states, each under its count | "Reduced" · "Ready" · "Not ready yet" · "Part of a concept's structure" | none |
| HA61 | under each state, in HA60's order | "They have their Atoms." · "They can be reduced now." · "Something is in the way." · "Such as its sets and properties. These aren't reduced." | none |
| HA62 | the second part: its heading · under it, only when some word has two reasons · after it, always · its three columns · in the last, for no word | "What is in the way" · "A word can have more than one reason, so these add up to more than {n}." · "Fixing one makes ready the words with no other reason." · "Reason" · "Words it stops" · "Words with no other reason" · "None" | {n}: the words not ready |
| HA63 | the name, for screen readers, of a count in HA62's table: "Words it stops", several · one · "Words with no other reason", several · one | "Show the {n} words" · "Show the 1 word" · "Show the {n} words with no other reason" · "Show the 1 word with no other reason" | {n}: the count |
| HA64 | the reasons, in HA62's table and in the panel | "A field is a list" · "A JSON Schema it is checked against doesn't validate" · "It has no Tapestry JSON" · "A value is too long" · "A value is empty or isn't text" · "The word doesn't validate" · "A field has no property node" · "A JSON Schema and its property tree don't match" · "A JSON Schema can't be used" · "A JSON Schema it is checked against can't be checked itself" · "It has no JSON Schema to fit" · "Two fields share a property node" · "A property tree can't be read" · "It has no data of its own" · "A value is another node's key" · "The Explorer can't check it" | none |
| HA65 | under each reason in HA62's table, in HA64's order | "Lists can't be reduced yet." · "Fixing one JSON Schema clears this for every word of its concept." · "Its data can't be read, so it may have other reasons too." · "Over 1,978 bytes." · "Such as a number, or true or false." · "Its data fails one of its JSON Schemas." · "An Atom needs one, to say which field it holds." · "Such as a field that is in one and not in the other." · "Its Tapestry JSON is missing, or holds no JSON Schema that works." · "No JSON Schema is there to check it against, or that one can't be used." · "None of its concepts has one." · "An Atom couldn't say which field it holds." · "One of its property nodes can't be read, or it is too large." · "There is nothing to make an Atom of." · "So no Atom can hold it." · "It has no tapestryKey that the check can use." | none |
| HA66 | the reasons in a word's row, in HA64's order | "A list" · "JSON Schema doesn't validate" · "No Tapestry JSON" · "Too long" · "Empty or not text" · "Doesn't validate" · "No property node" · "Property tree differs" · "JSON Schema can't be used" · "JSON Schema can't be checked" · "No JSON Schema" · "Shared property node" · "Property tree can't be read" · "No data of its own" · "Another node's key" · "Can't be checked" | none. A colon and the names of its fields or concepts follow, where it has any (HA70) |
| HA67 | the buttons over the table, in order; one with no row is left out, but for the first | "All {n}" · "Ready {n}" · "Not ready yet {n}" · "Reduced {n}" · "Out of date {n}" · "Part of a concept's structure {n}" | {n}: its rows, whatever the panel holds |
| HA68 | the table's columns | "Word" · "State" · "What's in the way" | none |
| HA69 | "State": reduced · reduced and out of date · ready · not ready · a part of a concept · not reached yet | "Reduced" · "Reduced, out of date" · "Ready" · "Not ready yet" · "Part of a concept" · "Not checked yet" | none |
| HA70 | "What's in the way", for a reduced word whose Atoms match, several · one · no longer match, several · one · can't be compared, several · one · a ready word · a part of a concept · after the third name of a reason | "Its {a} Atoms match its data." · "Its 1 Atom matches its data." · "Its {a} Atoms no longer match its data or its JSON Schemas." · "Its 1 Atom no longer matches its data or its JSON Schemas." · "It has {a} Atoms. Whether they match its data can't be checked." · "It has 1 Atom. Whether it matches its data can't be checked." · "Nothing is in the way." · "It is a {part}." · "{names} and {n} more" | {a}: its Atoms. {part}: HA71. {names}: three fields or concepts, with commas. {n}: how many more |
| HA71 | the {part} of HA70 | "concept graph" · "concept header" · "primary property" · "core nodes graph" · "property tree graph" · "properties set" · "JSON Schema" · "superset" · "set" · "property" | none |
| HA72 | the link after HA70 in a ready or a reduced word's row · its name for screen readers | "Graphical View" · "Graphical View of {name}" | {name}: the word |
| HA73 | the heading of the table · the panel: the label of the reasons · their first choice · a reason alone · the third choice of "Sort by" · the orders of "State" · the orders of "Number of reasons" · in the table's place when filters leave no row | "Words" · "Reason" · "Any or none" · "Only: {reason}" · "Number of reasons" · "Ready first" · "Ready last" · "Fewest first" · "Most first" · "No word fits these filters." | {reason}: HA64 |
| HA74 | the total line: several · one · X73's {things} · the {name} of X43 · while the words are read | "{n} words" · "1 word" · "words" · "the words of this graph" · "Reading the words of this graph…" | {n}: every row |

- HA54 and HA55 serve it as they do Node Status, HA34 names the panel's other words, HA51 the concepts and a concept with no name, and X79's second string the name's box.
- With a tapestry in view the sub-tab keeps its placeholder, HA1 and HA9.

## 6. Words outside the string families

These words fill a slot of a string, come from the product, or stand with another row. Some of them have a W or B id of their own, and a builder cites them by that id: W1 in 6.5, and B1, B13, B24, B27 and B34 (section 1.1). The rest have no id of their own.

### 6.1 The twelve stored labels

Each label of the Nodes table is a button: the stored label in mono, its plain meaning and its count (X170). The plain meanings are the Explorer's own words. Together they are the string B27, in the order of the table.

| Stored label | Plain meaning | Count on the owner's instance |
|---|---|---|
| TapestryNode | every node | 29,320 |
| NostrEventTag | tag nodes | 19,241 |
| GraphChange | change entries | 6,190 |
| ListItem | items and elements | 2,933 |
| NostrUser | person nodes | 855 |
| NostrEvent | nodes made from a signed record | 618 |
| Property | property nodes | 470 |
| Set | sets | 181 |
| ListHeader | headers | 98 |
| Superset | supersets | 96 |
| ConceptHeader | this instance's concept headers | 92 |
| JSONSchema | JSON Schema nodes | 92 |

### 6.2 The steps of the trail

A step of the trail reads one of four things: the graph in view, a table's name, a node's name, or the words of a search. The sign › stands between two steps. With no route the Explorer builds the trail from where the thing sits, as the table says (B13).

| The thing, opened with no route | Its trail |
|---|---|
| a concept | graph › Concepts › {concept} |
| an element | graph › Concepts › {the concept B11 picks} › Elements › {word} |
| a superset or a set | graph › Concepts › {the concept it is a set of} › Sets › {set} |
| a property | graph › Concepts › {the concept it is a property of} › Properties › {property} |
| a JSON Schema node, a primary property, a concept header as a word, or another core node | graph › Concepts › {its concept} › Core nodes › {node} |
| a relationship | the trail of the node it runs from, then › Relationships › {type} |
| a node outside every concept, a tag node, a change entry, a person node, a placeholder | graph › Nodes › {the thing} |
| the results page | graph › Search “{words}” |

- "graph" is X8 or the tapestry's name.
- The last step of the trail of the results page, "Search “{words}”", is the string B13.
- The trail cuts a step's name longer than 32 characters in the middle and keeps whole words: at most 14 characters from the start of the name, then " … ", then at most 16 characters from its end. "superset for the concept of physics manuscripts" reads "superset for … manuscripts".
- A cut step that is a link carries the whole name as its accessible name. The last step is the page in view and no link. The page's main heading holds its whole name.
- A concept header opened as a word reads its name twice in its trail, as in "tag › Core nodes › tag" on R3-StoredTwoTags: the first step is the concept, and the last is its header node.
- Until a step's name arrives, the step shows its key cut to 8.
- X17 and X18 stand where the trail hides steps or the address did not keep them.

### 6.3 The account menu

The account menu is the product's own menu. The Explorer adds one entry, one caption and one group, "Firmware safety" (CH320 to CH329, section 4.9). Every other entry keeps the product's spelling. The entries are the string B1. The caption X6 has its own row. The entries, as read from the product, top to bottom:

1. The identity header. On the canvas it shows the role, as text, "Owner" or "Admin", and nothing else: no name, no picture, no key.
2. "Searching as", with two choices: "House" and "My WoT". Under it, on the Explorer only, the caption X6. "House" on the canvas stands for the name of the house point of view.
   On the Explorer only, the group "Firmware safety" follows: its head and switch (CH320), the line under the switch (CH321), and for an admin CH322 (design addition, 2026-12-20, Loom A12.15.c).
3. Seven personal links: "My Profile", "My Assistant's Profile", "My Treasure Map", "My Assistants", "My Trusted Agents", "Dictionaries", "Dictionary".
4. The destination links: "Brainstorm Landing Page", "Tapestry Dashboard", "Explorer", "Legacy Dashboard", "Reading Views (experimental)". "Explorer" is the one new entry. It sits after "Tapestry Dashboard", and only an instance's owner or an admin sees it.
5. Two account links: "Account Setup", "Assistant Management".
6. "Appearance", with three choices: "System", "Light", "Dark".
7. "Your pins", "Settings", "Sign out".

On the canvas, words stand where the menu's own pictograms are.

### 6.4 The kinds of the graph picker

The left pane lists the five kinds of X60 under its title L12, each with its count. The product team inferred the counts 92 and 184 (section 7).

| Kind | Count on the owner's instance | Right pane |
|---|---|---|
| Whole graph | none | choosing it opens the whole graph |
| Tapestry | 7 | seven names in name order, each a link: bot team, firmware, infinite harness, physics, tapestry protocol, test ontology, validation |
| Brain | 0 | X61 |
| One concept's own graph | 92 | X62 and X63. No names |
| Other | 184 | X62 and X63. No names. X64 stands here when the count is 0 |

The right pane opens with the kind's name as a plain heading with no hint. The terms panel explains each kind (T31, T32, T52, T53). Under its head the pane lists names only. While the pane reads, its caption is "Reading the list of graphs…", the first form of X195.

### 6.5 Buttons and links that stand with another row

The words of two rows have an id of their own: "Clear the filter" is B34, and the title "How the Explorer tells a word" is W1. A builder cites the words of each other row by the id of the row they stand with.

| Words | Where it stands | Cite as |
|---|---|---|
| "Try again" | the button of a failure panel, and of the failed role check X212 | X33 |
| "Show details" | a failure panel; under RS8 | X33; accessible name AN10 |
| "Clear the filter" | the button under a filter that matches nothing | B34, beside X80, X81 or X193 |
| "Open {table}" | the link with X45 and with X188; as "Open Properties" with X120 on the Property tree | X45, X188 or X120 |
| "Show Tier 2" · "Show Tier 3" | the button in a tier line where a Tier 3 view exists | TL8, TL9 |
| "Back to {tapestry}" | the link inside X67 | X67 |
| "Advanced" | the quiet link at the end of a word's tab row | X126 |
| "Sign in" | the button of a refusal for a signed-out reader, and of the panel X29 | X28 |
| "How the Explorer tells a word" | the title of the block under T2 in the terms panel | W1, the title of the block T2a to T2d |
| "superset" | the caption under the superset's name in a concept's Sets table | the same word as in X183 |

### 6.6 The address lines on the sheet

The sheet R3-Addresses shows each form of an address as one mono line, with the state it opens. A screen shows an address with no scheme. The spelling is a design proposal, and engineering sets the final spelling. What each form carries binds, and the design guide lists it (B24). The sheet cuts every key to 8, except on one line that shows the declared sample key whole. The three cells of each row below are the string B24, row by row.

| Form | One mono line | It opens |
|---|---|---|
| short | "home.tapestry.example/explorer/node/{tapestryKey}" | the node's page, with no route |
| a table | "home.tapestry.example/explorer/concepts?graph=whole&choice=outside&filter=phys&page=2" | the Concepts table of the whole graph, filtered, on page 2 |
| a concept's tab | "home.tapestry.example/explorer/concept/{tapestryKey}?graph=whole&tab=elements&choice=fails&route=concepts,{tapestryKey}" | a concept's Elements, with the choice “Fails” |
| a word with its route | "home.tapestry.example/explorer/node/{tapestryKey}?graph=whole&from={tapestryKey}&route=concepts,{tapestryKey},elements,{tapestryKey}" | a word, seen from a named concept, with the trail the reader took |
| a picture | "home.tapestry.example/explorer/concept/{tapestryKey}?tab=pictures&picture=set-tree" | a concept's Set tree |
| Advanced | "home.tapestry.example/explorer/node/{tapestryKey}?advanced=stored" | a word's Stored JSON |
| a relationship | "home.tapestry.example/explorer/relationship/{TYPE}/{tapestryKey}/{tapestryKey}" | a relationship's page |
| the results page in a tapestry | "home.tapestry.example/explorer/search?graph={tapestryKey}&q=random+walk" | results for “random walk” inside a tapestry |

## 7. Samples and inferred values in this file

No saved read gives these values as they stand. "Inferred" marks a value that the product team worked out from saved reads.

| Value | Where | Why it is a sample |
|---|---|---|
| home.tapestry.example | X22, X26, T50, section 6.6 | No screen shows the real web address of the owner's instance. |
| the cut key in X23 | the refusal | A declared sample key. No screen shows the reader's real key. |
| the public key of a person node | T39, section 4.6 | A declared sample key. No screen shows the key of the instance's assistant. |
| the one tapestryKey that shows whole | X50, section 6.6 | A declared sample key. No screen shows a real key whole. |
| the key in the example of T41 | section 3.2 | The first 8 characters of the declared sample key. This file holds no real key, cut or whole. |
| "graph update-node · 8 Dec 2026, 20:14 UTC" | T38, section 4.6 | The values of the change entry are samples. |
| RS7 in both forms, with "validation tool" and with "tapestry" | section 4.2 | Inferred from the findings on two words, against the JSON Schemas of the concepts **validation tool** and **graph**. |
| the values in RS6 | section 4.2 | Inferred from the saved reads of two words and of the JSON Schema of the concept **word**. |
| 27 and 65 | X87 | Inferred. One read for each concept settles them. |
| 92 and 184 | section 6.4 | Inferred: one concept graph for each of 92 concepts, and the two other graphs of each concept, as the domain document files them under decision 8 of the discovery brief. |
| "8 listed, 7 in this graph" | X176 | No real tapestry lists a node the graph lacks. |
| "25,431" | X171 | The sum of two label counts, taken as holding no node twice. |
| "40 that match, of 19,241" | X74 | The 40 is a sample. |
| "Checked 12 of 55" | X104 | 55 is real. The state and the 12 are samples, as the screen R3-ElementsChecking draws them. |
| "word and goldenRetriever" | X137 | Inferred: Rover's word types, less the concepts whose class thread reaches Rover. |
| the concept ruling, as one of the three concepts that carry the button X184 | X184 | Inferred: the product team reads the concept that owns the property supersedes off the end of the property's address. |
| every string of a concept with no JSON Schema | TL4, X110, X123, X133 | No real concept lacked a JSON Schema when these were written. *atom* and *tapestry value* do, on david.tapestry.ninja since 2026-12-22. |
| the address spelling and its example values | section 6.6 | A design proposal. Engineering sets the final spelling. |
| "phys" and "random walk" as typed words | section 6.6 | Sample input. |
| every failure, every reading state and every refusal | sections 5.2 to 5.4, and each reading and failure string | States, shown with sample content where a read is missing. |
| "House" | section 6.3 | It stands for the name of the house point of view. |
| the state "outside physics" of a link by key | X241 | No saved read holds the target of the link. |

## 8. Wording calls

The product team chose the words below. Many rows rest on one of the design guide's calls, which the owner reviewed with round 3 of the canvas on 2026-12-11 and kept, save call 20, whose line RL2 changed (PRD D57). A row the owner answered by name says so. The owner was not asked about the other rows one by one, and can still overturn any of them. Open question 60 of the PRD asks about one. A call that changes takes its strings with it.

This section lists the calls that are about words. A call on looks or behavior can change a string too, and the design guide lists those calls.

| The call | Where the screens say it | What the owner could choose in its place |
|---|---|---|
| "Seen from" stands where the brief says "Embedded in". Kept by the owner on 2026-12-11 (PRD D57). | X124, X125, T19 and every string that says "seen from" | "Embedded in". "Seen as" is a third candidate. |
| The Concepts table says "Under" and "Outside the concept **word**". Kept by the owner on 2026-12-11 (PRD D57). | X88 to X92. "subset of" stands in the hint T16, as the owner's own word. | "Subset of" in the table. |
| How the Explorer tells a word. Kept by the owner on 2026-12-11 (PRD D57). | T2a, T2c and T2d, stated as the Explorer's own reading (section 3.3). T2b is the owner's decision (PRD D53). | Another rule for what a word is. |
| The marks read "Passes", "Fails" and "Could not be checked". | Every mark. The brief says "marked pass or fail". The owner chose three marks. The forms "Passes" and "Fails" are this design's. | None named. |
| Every reason is a sentence the Explorer builds by rule. | RS1 to RS11. A finding with no rule shows RS8 and the product's own words under "Show details". | None named. |
| Two reason sentences have a second form. | RS6 and RS7 | None named. |
| The line under the graphContext reason. Kept by the owner on 2026-12-11 (PRD D57). | RL1 | None named. |
| The line under the word types reason, seen from the concept **word**. Changed by the owner on 2026-12-11 (PRD D57): it names the cause and the remedy, in the owner's words, where the Explorer can tell that the cause holds. | RL2, and RL6 where the Explorer cannot tell | No cause and no remedy, as the screens drew it. |
| Two lines under "Could not be checked" are this design's own. | RL4 and RL5. RL3 is true for a word with no JSON document only. | None named. |
| Every reason of a fail carries a line. | RL6 under a missing field, a missing section, the word types reason and a finding with no sentence | None named. |
| No line under a mark says whether anything is lost. | RL1 to RL6. The approved journey "The Owner Who Is Not a Developer" expects a plain statement of whether anything is lost. | Add "Nothing is lost." under each reason where it holds. |
| What a stored place holds reads as plain text. | RA2: "Holds · JSON", "Holds · text that is not JSON", "Holds · nothing" | None named. |
| Advanced judges each place alone, and a place that holds nothing reads "Could not be checked" there. | RA1, RA5, RA6. The owner gave the rules for two places, and this design applies them to three. | Judge the places together, or set one place aside. |
| The author shows as "Author on record". | X199, X201, X202 | None named. |
| A person node shows no name. Kept by the owner on 2026-12-11 (PRD D57). | NW7, and the worked-out name "person {8 characters}…" | Show a name the graph holds for that public key. |
| A node that is not a word has a kind line of the form "Node · a tag node, which is not a word". | K21 to K24, K27 | None named. |
| A node that no concept reaches is called a node outside every concept: "outside every concept" in the Nodes table, its own kind line and sentence, and "Open the concept header as a node" on the page of a concept header with no superset. The owner decided what it is (PRD D53), and these are the product team's words for it. No screen draws them. | X169, K27, NW8, X242 | Other words for any of them. |
| A page opens with a kind line, a title and one sentence. | K1 to K27. The product's sibling pages open with a kicker, a bold title and a lede. | None named. |
| The sentence on a concept outside the concept **word** states a consequence and that the Explorer cannot change it. | X97. It leaves the judgment to the reader. The owner's test is that a reader spots this as a problem. | None named. |
| A word that fails, or that the Explorer could not check, points to Advanced for the rest. | X128. It also sends a reader who does not read JSON to stored JSON. | None named. |
| A word's Relationships tab leaves out its HAS_TAG rows and its AUTHORS rows. Kept by the owner on 2026-12-11 (PRD D57). | X139, X140 | List the HAS_TAG rows as a last group that opens closed. |
| A concept's Properties table lists property nodes, and a note names the other fields. Kept by the owner on 2026-12-11 (PRD D57). | X119 | List and count every field the JSON Schema names. |
| The Elements table has a column of marks with its own heading. | X102, third heading; X103 | None named. |
| A concept's Relationships table gains the column "Listed by". | X112, X113 | None named. |
| A tapestry's Nodes table gains the column "In by". | X173, X174 | None named. |
| A node that a tapestry lists and the graph does not hold stays a row. | X175, X176 | None named. |
| A link that leaves the tapestry widens the graph in view to the whole graph, and one line says so. Kept by the owner on 2026-12-11 (PRD D57). | X67, X68, X241 | Stay inside the tapestry and show the node with a notice and a link to the whole graph. Or show the link as plain text. |
| Inside a tapestry the preview of a join says whether the tapestry's own list names each relationship. Kept by the owner on 2026-12-11 (PRD D57). | X187 | Follow the tapestry's own list only. |
| The picker lists no names for the kinds a reader cannot choose. | X62, X63 | List the names as plain text. |
| The top bar gains the page's name, the instance's web address, a role line and the link to the terms panel. Kept by the owner on 2026-12-11 (PRD D57). | X1 to X4 | The brief asks for the wordmark at the left and the account menu at the right. |
| The account menu gains the entry "Explorer", and "Searching as" changes nothing in the Explorer. Kept by the owner on 2026-12-11 (PRD D57). | Section 6.3, X6 | None named. |
| The refusal on the canvas names the reader by a cut sample key. The product shows the account's name. | X23 on the canvas, X24 in the product | None named. |
| Words stand where pictograms would stand. Kept by the owner on 2026-12-11 (PRD D57). | X69, X78, X180, X194, X207 and the account menu on the canvas | Three rules clash: the brief says to use the design system, the design system's pictograms come from an icon kit, and the product team's guardrail bars icon kits. The owner kept the guardrail. |
| Dates are in UTC. | Section 2.8 | None named. |
| The terms that the Second Brain style guide bars stay in use here. | Section 2.1 | None named. |
| The sheets and the trail screen carry words of their own. | X214 to X240, L2 and L3, and the link X213 | None named. |
| Eleven accessible names are this design's own. Five name the row of tabs, the search panel, the list panel, the graph picker and the close control of the terms panel. Six name the box of a stored text, a picture's box, plot and dashed line, the button X184 in a picture, and a link to a tag node in Advanced. | L4 to L8, L10, L11, L13, L14, L24 and L25 | None named. |
| An empty Concepts table and an empty Nodes table say what will show and where a person adds it, in the form of X107 and X108. No screen draws either state. | L16, L17 | Other words for either. |
| Six more strings are this design's own. Three name the canvas's caption under a cut stored text, the row of a concept whose sets no read gives and the counts of a table of one page. Three name an empty table on a word's Relationships tab, a label button with no count and the label of Neo4j's own id. | L18 to L23 | Other words for any of them. A tapestry's label button could show X170 with its count. |
| The trail cuts a long step's name in the middle and keeps whole words from its start and its end. A cut link carries the whole name as its accessible name. Kept by the owner on 2026-12-11 (PRD D57). | Section 6.2, every trail with a step over 32 characters | Cut at the end of the name. Or cut in the middle only where two steps of one trail would read alike. |
| A concept header opened as a word reads its concept's name twice in the trail, as in "tag › Core nodes › tag". | Section 6.2, the trail of R3-StoredTwoTags | Another last step for the header node, such as its role. |
| A link in text names its own words and then its target's name, and keeps its words alone where the two are equal, capitals aside. | AN9 | The target's name alone. |
| The Explorer keeps a caption for a link whose target sits outside the source concept, and no screen draws it. | X143 | A screen that draws it, or no such caption. |
| The caption on the author stands under every value of "Author on record", "No author recorded" included. | X202 | The caption only where an author is on record. |
| The words of the picture "Concept headers only". Approved by the owner as drafted on 2026-12-19 (PRD D75), the sentence of a line through a JSON Schema included. | X248 to X268, RT14 to RT17, L26 to L30 | "The elements of {a} are the allowed values of {b}." for a line through a JSON Schema, which the owner turned down. |
