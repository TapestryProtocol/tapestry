# ADR 0002: A node is a Word if and only if its validation node is a JSON Schema, and a validation node judges the element's whole node

**Status:** Accepted
**Date:** 2026-12-04 (accepted by the owner at the architecture gate that day; he accepted Amendment 1, at the end of this file, the same day, after its review)
**Story:** `engineering-team/stories/tapestry-lmdb-protocol/2-what-a-word-is-and-what-a-validation-node-judges.md`
**Mode:** Docs mode (Protocol-Spec Workflow, phase 3: Test Design skipped)
**Loom:** decision task A10.54, subtask A10.54.b. This is the second of the three ADRs that answer A10.54.

## Context

The story asks for the second of three ratifications of the core of the Tapestry LMDB protocol. The owner settled that core on 2026-11-30 as ten decisions, C1 to C10, in [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md) §3, called the handoff doc below. [ADR tapestry-lmdb-protocol/0001](0001-where-a-nodes-content-lives-and-which-copy-counts.md) ratified five of them. This ADR takes two: C1, what a Word is, and C2, what a validation node judges. It rests on ADR 0001, answers the two points that ADR left to this story, and changes no code.

The story's acceptance criteria ask for:

- an ADR that decides C1 and C2, says whose words each statement is, and says how far it answers what ADR 0001 left (AC-1);
- the BIBLE saying what a Word is (AC-2) and what a validation node judges (AC-3);
- what is decided kept apart from what is built (AC-4);
- each amended record saying so (AC-5);
- the glossary's part named, with nothing on the owner's instance changed (AC-6);
- no code, firmware, config or wire format change, and the rulebook left as it is (AC-7).

**Three words need care:**

- **Word,** with a capital, is the kind of node C1 defines. `word`, set as code, is the firmware concept. The owner's glossary has an entry *word*. ADR 0001 used Word for "a node whose content is JSON", until this ADR.
- **Validation node** has been the owner's word since 2026-11-20. Firmware and tapestry-cli say validation tool for the same node, and firmware has a concept of that name.
- **Expanded** has two senses. In ADR 0001 it is a state of a node, the one after Packed. In the owner's glossary (*expanded*) and in his rule *validation*, it is a concept graph that is not fully reduced. This ADR uses ADR 0001's sense, and says so where the other one comes up.

What bears on the decision:

1. **What a validation node is, in the owner's words** (his glossary, 2026-11-20, and his concept graph rule *validation*).
   - It is "The node a validation thread starts from". It "points to a concept header by a class thread validation edge, and the edge's type gives the validation method" (*validation node*).
   - A validation thread is that edge followed by a class thread, to one element (*validation thread*). "An element can end several": one for each set and concept it belongs to, each with its own validation nodes.
   - "Only an element can end a validation thread, so a node that is no element has no validation nodes, and the rule asks nothing of it" (his rule *validation*).
   - The methods are JSON Schema (`IS_THE_JSON_SCHEMA_FOR`, `application/json`), JPG (`IS_THE_JPG_VALIDATION_NODE_FOR`, `image/jpeg`) and PNG (`IS_THE_PNG_VALIDATION_NODE_FOR`, `image/png`). The generic `IS_THE_VALIDATION_NODE_FOR` "names no method" (*validation method*).
2. **What firmware ships** (`firmware/versions/v1.0.0/`).
   - Each of its 46 concept folders holds a `json-schema.json`. A concept's JSON Schema is joined to its header by `IS_THE_JSON_SCHEMA_FOR` (BIBLE.md:249).
   - Of its fourteen relationship types, that is the only one between a validation node and a header (`concepts/relationship-type/elements/`). The owner's three others were "made on 2026-11-20 and not in firmware", and "No edge of the three is in the graph yet" (glossary, *class thread validation*). No code or firmware in this repo names one. The handoff doc names the glossary's JPG and PNG types, and a test uses `IS_THE_VALIDATION_NODE_FOR` as the alias of a made-up relationship type (`test/word-elements-fit-the-installed-word-schema.test.js:239`).
   - Its concept `word` is described as "A node whose content is structured JSON data." (`concepts/word/concept-header.json`).
   - **Its concept `image` is a concept of Words.** It is described as "A node whose content is a binary image file." Its JSON Schema is "for the word JSON of image nodes" and "validates the metadata that describes an image, not the image file itself". It requires a `path`, the "Path or URL to the image file" (`concepts/image/json-schema.json`). Its superset goes under `word`'s, with sixteen others (`manifest.json`, `sets.words`).
   - On staging, `image`, `image-type` and `image-validation-script` have no element, `node-type` has two, and `validation-tool` has 46, the JSON Schemas (`/api/concept-graph/summaries`, 2026-12-03). `node-type`'s two are the headers of `word` and `image` (`manifest.json`, `elements.node-types`).
3. **Where word's class thread reaches.** Firmware puts seventeen concepts' supersets under `word`'s, so "every set, graph, property, relationship type and concept header is an element of `word`" (ADR graph-operations-first-slice/0020a, fact 7). The rulebook's rule 8 says "word's class thread reaches nearly every element, through the other concepts' supersets under its own" ([docs/GRAPH_RULES.md](../../../docs/GRAPH_RULES.md)). On staging `word` has 507 elements (2026-12-03).
4. **What is judged today.**
   - BIBLE §10's rule 4: "Elements MUST validate against their concept's JSON Schema: a node's fully realized tapestryJson does" (BIBLE.md:485). ADR 0020a's Decision 1 decided it: "Every reader judges this one document".
   - The rulebook's rule 7, `element-fits-schema`, enforces it. A write judges the JSON it builds, and sets aside the problems only about `graphContext`. A check judges the tapestryJson the store holds.
   - Nothing else about a node is judged against its concept. A marked field's property is corrected from the JSON by `graph map-fields` (ADR graph-operations-foundation/0005).
   - No node records a state (ADR 0001, Decision 13).
   - JSON Schema is the only method that code checks.
5. **Which nodes get a Word's JSON today.** The derive step picks a deriver by a node's labels (`src/lib/tapestry-derive.js:39–78`, `labelPriority` and `pickDeriver`). Two are registered: `set.js` for `Set` and `Superset`, and `word.js` for `ListItem`, `ListHeader`, `ConceptHeader`, `JSONSchema` and `Property` (`src/lib/derivers/index.js:14–23`). Each builds a `word` block and a `graphContext`. None is registered for `NostrUser` or `NostrEventTag`. What concepts reach a node plays no part in the choice.
6. **What the canon says.**
   - **A Word is defined by its content:** firmware's `word` (fact 2); the glossary's *word*, "if it's JSON and it's in the graph, it's a word"; and BIBLE §29, "For a Word, a node whose content is JSON, the tapestryValue is JSON." (BIBLE.md:2009).
   - **Every node has a Word's JSON:** ADR 0020a's Decision 4, "Every node has tapestryJson; that is the default the exceptions may relax."; BIBLE §21's *Word-wrapper*, "every node's data includes a `word` section" (BIBLE.md:1771), and its *graphContext*, "as part of every node's tapestryJson" (BIBLE.md:1740); and `protocols/drafts/tapestry-concepts.md`, the word-wrapper "for all Tapestry nodes" (:19).
   - **Every concept has a JSON Schema:** BIBLE §10's rule 11, "Every concept MUST have exactly one active JSON Schema node" (BIBLE.md:492); BIBLE §21's *Core Nodes*, "The 8 nodes every concept should have" (BIBLE.md:1733); and the eight core nodes of "Every fully-formed concept" (`protocols/drafts/tapestry-concepts.md:164`), which BIBLE §9 points to.
   - **A validation node judges the tapestry value:** the glossary's *validation node*, *validation method*, *validity*, *validation thread*, *class thread validation*, *tapestry value* and *expanded*, and the owner's rule *validation*. His rule's first example says an element "validates if and only if its JSON validates against the JSON schema".
   - **BIBLE §29 ends:** "What a Word is, what a validation node judges, and how a node points at a value in the LMDB are ratified separately: stories 2 and 3 of the epic `tapestry-lmdb-protocol`." (BIBLE.md:2104).

   A search of BIBLE.md, README.md, AGENTS.md, `docs/`, `protocols/` and the open ADRs for "every node" beside tapestryJson, JSON or the word-wrapper found the lines above and two more: BIBLE §16's "✅ Word-wrapper JSON format for all node types" (BIBLE.md:1577) and §19's "Every node's JSON is namespaced by its type roles" (BIBLE.md:1703). Implementation note 2 says what becomes of each.
7. **What ADR 0001 left to this story.**
   - **Which nodes have a tapestryCacheJson.** Of ADR 0020a's Decision 4: "Which nodes have one is story 2's, with C1." (ADR 0001, Decision 11).
   - **What a node owes the cache table,** which "stays ADR 0020a's Decision 4 until story 2" (ADR 0001, Consequences). OPEN.md row 137 asks the same in three parts: (a) when a node's entry must be fully derived, (b) when its `word` section may be left out, and (c) when the entry may be left out altogether.
   - **Its glossary list:** "Stories 2 and 3 add their own entries to this list." (ADR 0001, Decision 12).
   - It ratified Packed and Expanded, and "A state belongs to a node" (ADR 0001, Decision 5). How a node records one is open (ADR 0001, Decision 13, question 1).
8. **The rulebook is firmware.** `node src/firmware/graph-rules.js` makes firmware's `graph-rule` elements from docs/GRAPH_RULES.md and each rule's code. "A stack-free test fails while the committed files differ from what it makes, so they are never kept by hand." (`src/firmware/graph-rules.js`, header). An edit to rule 7, 8 or 12 is a firmware change.
9. **What the owner settled at the planning gate** (2026-12-04). The handoff doc's questions 4 and 1 are recorded here as open, and neither is decided. The two drafting positions that question 4 asks about are recorded as drafting's, and neither is ratified. C2's line for the Reduced state stays with the research half.

Concepts named, by handle. `<SBA>` is the instance's own assistant (`GET /api/assistant/pubkey`). The local stack did not answer, so the handles and counts are from staging's summaries (2026-12-03), and none changes here.

- `39998:<SBA>:word` — word, 507 elements.
- `39998:<SBA>:json-schema` — json schema, 46 elements, each a validation node.
- `39998:<SBA>:validation-tool`, `:validation-tool-type` and `:node-type` — firmware's words for validation nodes, their kinds, and the kinds of node.
- `39998:<SBA>:image`, `:image-type` and `:image-validation-script` — no element each.
- `39998:<SBA>:graph-rule` — 12 elements, rules 7, 8 and 12 among them.

## Options considered

### Option A — Ratify C1 and C2 as settled

A node is a Word if and only if its validation node is a JSON Schema. A validation node judges the element's whole Neo4j node, and says what each state requires.

- **Pros:**
  - **It is the owner's model, in his words:** "The validation node tells us the format of the tapestryValue, whether it is a Word or not."
  - **A file can be an element whose tapestryValue is the file,** as on the deck's slide 1. That gives C9's second way in, which story 3 ratifies, somewhere to land.
  - **The derive step gets a rule for which nodes it builds JSON for,** the point ADR 0001 left to this story.
  - **It agrees with ADR 0001.** On an Expanded node the property is the copy that counts, so a validation node that judged only the JSON would judge a copy.
  - **The words exist.** Validation node, validation thread and validation method have been in the owner's glossary since 2026-11-20.
- **Cons:**
  - **Several records say otherwise** (fact 6), and rules 7, 8 and 12 describe the built form until the builds land.
  - **Rule 11 and the eight core nodes hold only for a concept whose elements are Words.** What another concept has in their place is open.
  - **Firmware's `image`,** named for files, is a concept of Words (fact 2).
  - **None of it is true of a running instance** until three builds land.

### Option B — The canon's answers stand

A Word is a node whose content is JSON, every node has a Word's JSON, and a validation node judges a node's JSON. A file enters the graph as firmware's `image` has it: a Word whose JSON holds the file's path or URL.

- **Pros:**
  - **Nothing ratified changes.** Rule 11 and the eight core nodes hold for every concept, and the derive step stays as it is.
  - **Firmware's `image` already works this way,** and a file kept outside both stores, behind a URL, stays possible (C8, which story 3 ratifies).
- **Cons:**
  - **It is against the owner's words:** the deck's JPEG node is not a Word, and its tapestryValue is "the JPEG itself".
  - **A large file can't be a node's own content,** which is the owner's goal behind ADR 0001.
  - **On an Expanded node nothing would judge the copy that counts,** the property (ADR 0001, Decision 5).
  - **The methods JPG and PNG,** which the owner defined on 2026-11-20, would never apply.

### Option C — A Word is an element of the concept `word`

Word by membership: a node is a Word when `word`'s class thread reaches it. This is close to how the code reads a node today, whose JSON lists `word` among its word types.

- **Pros:**
  - **Membership is in the graph already,** and rule 8 reads it.
  - **Firmware already puts most supersets under `word`'s** (fact 3).
- **Cons:**
  - **Where a superset sits is wiring,** which an install or a set write changes. A node's format would follow the wiring, and not what judges the node.
  - **A node under `word`'s superset could still be judged by a JPG validation node.**
  - **The owner chose the validation node.**
  - **It would decide question 4's second part,** where a superset of a concept whose elements aren't Words sits, which the owner holds open.

### Option D — C1 as settled, and C2 narrowed to the two documents

A validation node judges a Word's tapestryValueJson and tapestryCacheJson. A property stays a copy, corrected from the JSON as ADR 0005 has it.

- **Pros:**
  - **The JSON Schema already describes both documents** (ADR 0001, Decision 4), so nothing new is needed to judge them, and rule 7 changes little.
- **Cons:**
  - **It contradicts ADR 0001.** On an Expanded node the property is the copy that counts, so this would judge copies and not the data.
  - **It is against the owner's words:** "not be limited to the tapestryValue of the element, but to the entire neo4j node".
  - **A state would require nothing of properties,** so nothing could tell whether unpacking had been done right.

## Decision

We chose **Option A.** The BIBLE states it the way ADR 0001 chose: the model, apart from what an instance does today.

- **Why A over B.** B keeps a file out of the graph as a node's own content, against the owner's words and his goal. And once ADR 0001 makes a property the copy that counts, a validation that reads only the JSON stops judging the data.
- **Why A over C.** The owner tied the Word to what judges a node, and C ties it to where a superset is wired, which can change without anything judging the node differently. C would also settle part of question 4.
- **Why A over D.** D is A without the properties, and ADR 0001's Expanded state is what makes the properties matter.
- **The cost.** Rule 11, the eight core nodes and firmware's `image` speak of concepts of Words only, and the rulebook differs from the model until the builds land.

**How to read the decisions.** Each statement is marked, as in ADR 0001:

- **Owner:** his words, from the conversation of 2026-11-30 as the handoff doc's §3 records it, unless another source is named.
- **Drafting:** a position proposed in drafting. He accepted the drafting positions round by round on 2026-11-30 ("I agree with almost everything you are saying", then "All of this makes sense"). The handoff doc has not had his review, so his acceptance of this ADR is what confirms them.
- **Drafting, new at Architecture:** a reading this ADR adds where C1 or C2 needs one to be applied. His acceptance of this ADR is what confirms each.

**1. A node is a Word if and only if its validation node is a JSON Schema (C1).**

- **Owner:** "A node is a Word, if and only if its validation node is a JSON Schema. The validation node tells us the format of the tapestryValue, whether it is a Word or not."
- So a tapestryValue need not be JSON. It "can be a JPEG or an mpg or a binary or .sql or .csv or anything" (**Owner**). A node whose tapestryValue is a file, such as a JPEG, is not a Word. The deck's slide 1 is the example: a node of a concept for JPEGs, whose tapestryValue is "the JPEG itself".
- A validation node is the node a validation thread starts from, as the owner's glossary has it (fact 1). The type of the edge that joins it to the concept's header names its method, and the method gives the format. A JSON Schema, joined by `IS_THE_JSON_SCHEMA_FOR`, gives JSON.
- **Every node is still an element of a concept.** (**Owner:** "Every node is an element of a concept: this does not change.") Design D9 stands, and its wording already allowed for this: a node validates against its concept's format, "typically as defined by that concept's JSON Schema".

**2. A node has one format, however many validation nodes it has (C1).**

- **Drafting:** "a node has one format. Several JSON Schemas can judge one node, each its own section of the JSON, but a node can't be both a file and a Word."
- An element has a validation node from each concept whose class thread reaches it (fact 1), and `word`'s class thread reaches nearly every element (fact 3), so most elements have several. For such a node, C1's "its validation node" reads: **a node is a Word when its validation nodes are JSON Schemas.** (**Drafting,** new at Architecture.)
- **A node whose validation nodes give two formats can't be valid.** Its one tapestryValue would have to fit each of them, and no value is both JSON and a JPEG. (**Drafting,** new at Architecture, from the owner's rule *validation*.) Where it could happen, a concept whose elements aren't Words with its superset under `word`'s, is question 4.

**3. A node that no concept reaches is not a Word (C1).**

- **Drafting,** new at Architecture, from C1's "if and only if" and the owner's rule *validation*: "Only an element can end a validation thread, so a node that is no element has no validation nodes, and the rule asks nothing of it." A node with no validation node has no format given, so it is not a Word, whatever it holds.
- That covers, today:
  - **tags and change entries,** which "are parts of letters and of the history, not elements" (rule 8);
  - **person nodes and placeholders,** which "are elements of no concept today" (rule 8);
  - **an item that no concept reaches yet,** such as one imported before its concept's `IS_THE_CONCEPT_FOR`, which wires it when it arrives (BIBLE §6). Until then it breaks rule 8.
- Each becomes a Word when a concept whose validation node is a JSON Schema reaches it.

**4. Only a Word has a tapestryJson (C1; answers what ADR 0001 left).**

- **Drafting,** in the handoff doc's §5: "Only a Word has one (C1). The derive step writes the cache table only, and skips a node that isn't a Word."
- So the tapestryValueJson and the tapestryCacheJson of ADR 0001's Decision 4 are a Word's. A node that isn't a Word has a tapestryValue in its own format, and no tapestryJson.
- **ADR 0020a's Decision 4 becomes:** every Word has a tapestryCacheJson, and that is the default the exceptions may relax. A write that makes or changes a Word has the derive step build it, and a derive pass builds every Word's. The derive step builds no JSON for a node that isn't a Word.
- **What a node owes the cache table,** the point ADR 0001 left: a Word owes its tapestryCacheJson, by default, and a node that isn't a Word owes no JSON. ADR 0020a's Decision 2 still expects exceptions, for performance, and none is written.
- **OPEN.md row 137,** part by part:
  - (a), when an entry must be fully derived: a Word's, by default. The exceptions stay open.
  - (b), when the `word` section may be left out: not answered here. Which parts of a Word's document are computed from the graph, and so left out of its tapestryValueJson, is the build's to list (ADR 0001, Decision 4).
  - (c), when the entry may be left out altogether: always, for a node that isn't a Word, as far as JSON goes (Decision 11, c). For a Word, only under an exception.

**5. A concept whose elements aren't Words has no JSON Schema as a validation node (C1).**

- **Drafting,** new at Architecture. A JSON Schema joined to a concept's header by `IS_THE_JSON_SCHEMA_FOR` is a validation node of every element of that concept (fact 1), so those elements would be Words. A concept whose elements aren't Words can't have one.
- So BIBLE §10's rule 11, §21's *Core Nodes* and the eight core nodes of BIBLE §9 and the wire draft speak of a concept whose elements are Words, as every concept today is (fact 2).
- What a concept whose elements aren't Words has in their place is open (question 4; Decision 11, a). The glossary's *node type*, from tapestry-cli, gives such a concept "a leaner skeleton".

**6. A validation node judges the element's whole Neo4j node (C2).**

- **Owner:** "the jurisdiction of the validation node should not be limited to the tapestryValue of the element, but to the entire neo4j node which is the element."
- That covers the tapestryValue, the tapestryCache and the node's other Neo4j properties. (**Drafting,** in the handoff doc's C2.) Of the cache, in the **Owner's** words: "the validation node should have full authority over the format not only of tapestryValue but also of tapestryCache".
- **The rule the owner's glossary states for the tapestry value holds for the whole node:** each node validates against each of its validation nodes. (**Drafting,** new at Architecture.)
- **A validation node says nothing yet of a property that isn't a marked field,** such as `name`. A concept speaks only of its marked fields today (ADR 0005). How it would say more is open (Decision 11, d).

**7. A validation node says what each state requires (C2).**

- **Drafting:** "the validation node belongs to the concept, and a state belongs to an element. One dog can be Packed while another is Expanded. So the validation node says what each state requires, and each element records which state it is in (how: Q1)."
- For a Word, the JSON Schema says it with what it already has: its schema, its property tree, and the concept's marks (ADR 0005). (**Drafting,** new at Architecture.)

  | A Word's state | What its validation node requires |
  |---|---|
  | **Packed** | The tapestryValue fits the schema, judged with the sections computed from the graph set aside (ADR 0001, Decision 4). Properties are optional, and any that exist are copies. (**Drafting.**) |
  | **Expanded** | Each marked field is on the node, with the type its property node gives, and is the copy that counts. (**Drafting.**) Every other field is in the tapestryValue, which counts for it (ADR 0001, Decision 5). Read together, the copies that count make a document that fits the schema, judged with the computed sections set aside. (**Drafting,** new at Architecture.) |
  | either | The fully realized tapestryCacheJson fits the schema (ADR 0020a, Decision 1, which ADR 0001's Decision 4 names). |

- **The type a property node gives** is its `property.type`, "The JSON type (string, number, integer, boolean, object, array)" (`firmware/versions/v1.0.0/concepts/property/json-schema.json`). A marked field with no value has no property, since Neo4j stores no null, and whether the field may be left out is the schema's to say. (**Drafting,** new at Architecture.)
- **The Reduced state stays with the research half,** as the owner chose at the planning gate. Drafting's line for it was "no property is required" (deck, slide 2).
- **What a validation node that isn't a JSON Schema requires,** in any state, is question 4.

**8. What this amends.** Each record keeps its own words and gains a line pointing here, or a scope note (Implementation notes).

| Record | What it says | What changes |
|---|---|---|
| BIBLE §29, the model | "For a Word, a node whose content is JSON, the tapestryValue is JSON." | A Word is defined by its validation node, and only a Word has a tapestryJson (Decisions 1 to 4). A validation node judges the whole node, as its state requires (Decisions 6 and 7). |
| BIBLE §10, rule 4 | Elements validate against their concept's JSON Schema: a node's fully realized tapestryJson does. | Its words stay, since rule 7 enforces them as they read. The model judges more (Decisions 6 and 7). |
| BIBLE §10, rule 11; §21's *Core Nodes*; §9 | Every concept has exactly one active JSON Schema; the 8 nodes "every concept should have". | They speak of a concept whose elements are Words (Decision 5). |
| BIBLE §21's *Word-wrapper* and *graphContext*; §19, item 3 | Every node's data has a `word` section; `graphContext` is part of every node's tapestryJson; every node's JSON is namespaced. | Every Word's (Decision 4). |
| ADR graph-operations-first-slice/0020a, Decision 1 | A node's fully realized tapestryJson validates against the JSON Schema of each concept it is an element of. | It is a Word's document, and one part of what a validation node judges (Decisions 4, 6 and 7). |
| ADR graph-operations-first-slice/0020a, Decision 4 | "Every node has tapestryJson; that is the default the exceptions may relax." | Every Word has one, and a node that isn't a Word has none (Decision 4). |

What stays as written:

- **ADR 0001.** It left these points to this story by name, and nothing it decided changes.
- **Design D9** (Decision 1).
- **BIBLE §16's "✅ Word-wrapper JSON format for all node types"** records what was built, and every node built with JSON is a Word.
- **BIBLE §8's "all core nodes and firmware concepts carry word-wrapper JSON"** (BIBLE.md:454) stays true: a concept's core nodes are Words.
- **`protocols/drafts/tapestry-concepts.md`,** a wire-format draft. Its "for all Tapestry nodes" (:19) and its eight core nodes (:164) wait until the letter of a node that isn't a Word is designed. That is not this story's.
- **The rulebook** (Decision 9).

**9. What the rulebook must say once the builds land.** It is not edited here (fact 8).

- **Rule 7, `element-fits-schema`:** it judges a Word as a whole node, in its state: the tapestryValue on a Packed node, and on an Expanded one the marked properties with the tapestryValue. It judges the tapestryCacheJson as now.
- **Rule 8, `node-has-a-concept`:** "word's class thread reaches nearly every element" becomes nearly every Word, once question 4 says where a superset of a concept whose elements aren't Words sits.
- **Rule 12, `word-types-hold-concept-keys`:** a node that isn't a Word has no JSON, so no word types to hold. It is outside the rule, and not counted `no-json`.
- **A rule for each other method** comes with the first concept that uses it.

**10. The glossary's part.** Nothing on the owner's instance changes in this story. These are the entries this decision changes, and what each must say once the glossary story runs, after the third ADR. They join ADR 0001's list (its Decision 12), which already holds *tapestry value* and *expanded*.

| Entry | What it must then say |
|---|---|
| *word* | A node is a Word if and only if its validation node is a JSON Schema (Decision 1). Its description, "A node whose content is structured JSON data.", and its "if it's JSON and it's in the graph, it's a word" define a Word by its content. Its "Words are the atoms of the concept graph" clashes with Atom, which is the research half's. |
| *validation node* | It judges the element's whole node: its tapestry value, its tapestry cache and its other properties, as the element's state requires (Decisions 6 and 7). Its method gives the format of the element's tapestry value, and so whether the element is a Word (Decision 1). |
| *validation method* | A way of checking a node against a validation node, not only its tapestry value. The method names the format of the tapestry value, so a Word's validation nodes use JSON Schema (Decision 1). |
| *validity* | Its description and its criterion "Elements validate" ask each node, as a whole, to validate against each of its validation nodes (Decision 6). |
| *validation thread* | Its statement of the rule speaks of the element, as a whole. |
| *class thread validation* | What the concept's elements must satisfy, as whole nodes, where it says their tapestry values. |
| *tapestry value* | It is one part of what the validation nodes judge, with the cache and the properties (Decision 6). Its "for a word, its tapestry JSON; for an image, the image" stands. ADR 0001's changes to it stand. |
| *expanded* | Its "In an expanded graph, a validation node checks the element's tapestry value" becomes the whole node, as its state requires (Decision 7). ADR 0001's change to it stands. |
| *node type* | A node's type follows from its validation nodes' method: a Word when that is JSON Schema (Decision 1). Its account of an image, an `image` tag holding a path or URL, a validation script, and content that is "always external", is tapestry-cli's. What replaces it is question 4. |
| *image* | Its tapestry value is the image (Decision 1), wherever ADR 0001 and story 3 keep it. Its account of the `image` tag and the Image Validation Script waits for question 4, as for *node type*. |
| *validation tool* | It names a validation node, as firmware and tapestry-cli do. Its JSON Schemas "validate word-based nodes by checking that their JSON data conforms to a schema" becomes: judge Words as whole nodes (Decision 6). Its Image Validation Scripts wait for question 4. |
| *core nodes* | "The 8 nodes that constitute a fully-formed concept" are a concept's whose elements are Words (Decision 5). What another concept has is question 4. |

On the same instance, and not glossary entries:

- **His concept graph rule *validation*.** Its summary, "The tapestry value of each node must validate against each of its validation nodes", becomes each node, as a whole (Decision 6). Its first example speaks of a concept graph that isn't fully reduced, not of ADR 0001's Expanded state. Its second example and its validator function are the research half's.
- **The concept *validation method* and its three elements,** JSON Schema, JPG and PNG. Each description says what the method "Expects the tapestry value to be", which stands. Where one says when an element validates, it becomes the node, as a whole.

**11. What this leaves open.** It decides none of these.

From the handoff doc's §6, each recorded as open by the owner's word at the planning gate:

- **Question 4, concepts whose elements aren't Words.**
  - What a validation node that isn't a JSON Schema holds, and whether one serves every image concept or each has its own. The glossary's *validation node* leaves it "to be settled with the first image concept".
  - Where such a concept's superset sits, if not under Word's. **Drafting,** in the handoff doc's §5, not ratified: "The superset of a concept whose elements aren't Words sits outside Word's."
  - Whether a file's node carries any property of its own beyond the tapestryKey every node has (rulebook, rule 1), or everything said about it is in a Word that points at it. **Drafting,** in C1, not ratified: "So what is said about a file, such as its title and description, belongs to a Word that points at the file's node."
  - What the validation node for Atoms checks, which is the research half's.
- **Question 1, how an element records its state.** ADR 0001 records it as open (Decision 13).

Found at Architecture, for the owner:

- **(a) What a concept whose elements aren't Words has in place of the eight core nodes,** and so what rule 11 says of it (Decision 5). It belongs with question 4.
- **(b) Firmware's `image`, `image-type` and `image-validation-script`.** By C1, `image` is a concept of Words that describe an image by its path (fact 2). Whether it stays so, under another name or description, or gives way to a concept of image files, belongs with question 4.
- **(c) A tapestryCache for a node that isn't a Word.** C2 gives the validation node authority over the cache's format, which a format other than JSON could use, such as a smaller copy of an image. Decision 4 builds no JSON for such a node.
- **(d) What a validation node says of a property that isn't a marked field,** such as `name`, and whether it says anything of a node's labels (Decision 6).
- **(e) The states of a node that isn't a Word.** Packed and Expanded are about a JSON imported and then unpacked into properties (ADR 0001, Decision 5). Whether a file's node has a state belongs with question 4.
- **(f) Labels.** The handoff doc's deck node is "labelled `JPEG` and not `Word`". No settled decision makes Word, or a concept, a Neo4j label, and none is one today (BIBLE §6).
- **(g) A node whose validation nodes give two formats** can't be valid (Decision 2). Whether it counts as a Word until it is reconciled, and what reports it, is open.

Already open in ADR 0001, and still so: the other nine points of its Decision 13.

**Decided, and built today.** No decision above is built. This is what an instance does today, and the step of the handoff doc's §7 that builds each:

| Decision | What an instance does today | Built by |
|---|---|---|
| 1 to 3: what a Word is | Every validation node is a JSON Schema. Firmware has no other method's relationship type, and the owner's instance, which defines three, has no edge of them (fact 2). | step 7 |
| 4: only a Word has a tapestryJson | The derive step picks by label, and gives a Word's JSON to any node with one of seven labels, whatever reaches it (fact 5). | step 6 |
| 5: a concept whose elements aren't Words | None exists. Firmware's 46 concepts each have a JSON Schema, and `create-concept` makes all eight core nodes (BIBLE.md:511). | step 7 |
| 6: the whole node | Rule 7 judges a node's JSON. No property is judged against its concept: `graph map-fields` corrects each marked property from the JSON. | steps 5 and 7 |
| 7: what each state requires | No node records a state (ADR 0001). | step 5 |

## Consequences

**What this enables**

- **A file can be an element whose content is the file:** the second way in of C9, which story 3 ratifies, and step 7's concepts.
- **The derive step has a rule for what it builds:** a Word's JSON, for Words (step 6).
- **Unpacking can be checked.** The validation node says what an Expanded node must carry (step 5).
- **The rest of what ADR 0001 left:** which nodes have a tapestryCacheJson, and part of OPEN.md row 137.

**What this constrains**

- **Rule 11 and the eight core nodes describe concepts of Words only.** `create-concept` makes all eight, so it can't make a concept whose elements aren't Words as it stands.
- **Where a concept whose elements aren't Words puts its superset meets Decision 2.** Under `word`'s, as firmware's `sets.words` puts seventeen, its elements would have `word`'s JSON Schema as a validation node too, and couldn't be valid. Where it goes is question 4, and drafting's answer, outside Word's, is not ratified.
- **Firmware's `image` reads wrong under C1:** its name and description are a file's, and its elements are Words.
- **The derive step needs a node's concepts before it picks a deriver.** Today it reads labels only.
- **Judging an Expanded Word reads the node's properties,** which rule 7's one check (`src/operations/catalog/graph/_schemas.js`) doesn't.

**New debt and follow-ups**

- **The builds** of steps 5 to 7 of the handoff doc's §7, which the epic lists.
- **Firmware,** with the build that needs each change: `word`'s description, `image`'s, and the rulebook's rules 7, 8 and 12 (Decision 9).
- **The glossary story,** after the third ADR (Decision 10).
- **The seven points found at Architecture** (Decision 11).

**Firmware reinstall required?** No. This ADR changes no firmware. The builds that change `word`'s and `image`'s descriptions and the rules' entries need one then.

## Implementation notes

Docs mode. The Implementer writes the BIBLE's prose, the pointer lines, the handoff doc's header and §0, a note on OPEN.md row 137 and the epic's line. There is no source, test, firmware, config or rulebook change, and no write to the owner's instance. CLAUDE.md doesn't change.

**The rule for every sentence,** as in ADR 0001: what is decided goes in the model, in the present tense of a rule. What an instance does goes in the account of today. No sentence does both.

### 1. BIBLE §29

- **The status note** says the model was ratified in two steps: on 2026-12-01 (ADR 0001), and on the date the owner accepts this ADR for what a Word is and what a validation node judges.
- **The opening paragraph** says the section also says what a Word is and what a validation node judges.
- **The model:**
  - In the table "Two names", the tapestryValue row's "For a Word, a node whose content is JSON, the tapestryValue is JSON." becomes: a node is a Word if and only if its validation node is a JSON Schema, and a Word's tapestryValue is JSON; a node whose validation node checks a file, such as a JPEG, is not a Word, and its tapestryValue is the file.
  - A new paragraph, **What a Word is,** after that table: Decisions 1 to 5, in that order.
  - "One schema, two documents" says the two documents are a Word's.
  - A new paragraph, **What a validation node judges,** after "Which copy counts": Decision 6, and Decision 7's table.
  - The line that names ADR 0001 for the decision names this ADR beside it.
- **"What an instance does today"** opens by saying what isn't built. It gains: every validation node is a JSON Schema; the derive step picks by label; and nothing judges a property against its concept.
- **Obligations** gain two, each with a *Status* line from the table "Decided, and built today":
  - **The derive step builds a tapestryJson for each Word, and for nothing else.** *Status:* it picks a deriver by label, and gives a Word's JSON to any node with one of seven labels.
  - **A validation node judges the whole node, as its state requires.** *Status:* rule 7 judges a node's JSON, `graph map-fields` corrects each marked property from the JSON, and no node records a state.
- **"Deliberately open"** gains Decision 11's points, one line each, and cites this ADR beside ADR 0001.
- **The closing line** becomes: how a node points at a value in the LMDB is ratified separately, in story 3 of the epic `tapestry-lmdb-protocol`.

### 2. The rest of the BIBLE

- **§9:** one sentence after its first paragraph. The eight core nodes are a concept's whose elements are Words, as every concept today is, and what another concept has is open (§29).
- **§10:** rules 4 and 11 keep their words. One line under the table says they speak of a concept whose elements are Words, and that in the model a validation node judges the whole node, as its state requires: §29, ratified and not built.
- **§19, item 3:** "Every node's JSON" becomes "Every Word's JSON". It is true today and in the model.
- **§21:**
  - two new rows, **validation node** and **Word**, in order, each pointing to §29. Each says what is ratified and what is built, as ADR 0001's rows do;
  - *Word-wrapper:* "every node's data" becomes "every Word's data";
  - *graphContext:* "as part of every node's tapestryJson" becomes "as part of every Word's tapestryJson";
  - *Core Nodes:* the 8 nodes a concept whose elements are Words should have, pointing to §29.
- **§16 and §8 stay as they are** (Decision 8). **§6** stays: its label table has no `Word`, which Decision 11 (f) leaves open.
- **No section changes its title,** so the table of contents stays. The **Last updated** line gets a new first entry.

### 3. The pointer lines

One italic line at the decision it amends, in the form ADR 0001 used:

- `engineering-team/decisions/graph-operations-first-slice/0020a-the-document-a-schema-describes.md`, at Decision 1: amended by this ADR's Decisions 4, 6 and 7.
- The same file, at Decision 4, after ADR 0001's line: amended by this ADR's Decision 4.

### 4. The handoff doc

It stays 🔴 OPEN, since C7 to C9 aren't ratified.

- **Its Status line** says seven of the core's ten decisions are ratified, where it says half.
- **Its "Partly ratified" line** adds this story and this ADR: C1 and C2 are ratified in BIBLE §29, and C7 to C9 wait for story 3.
- **Its §0** agrees with both: its "Not started" bullet names the seven, and its "Next" bullet names story 3 only.

### 5. OPEN.md row 137

It stays open, and gains a dated note: only a Word has a tapestryJson, so a node that isn't a Word owes the cache table no JSON, which answers part (c) for such a node. A Word owes its tapestryCacheJson by default, as ADR 0020a's Decision 4 has it. The exceptions of its Decision 2 aren't written, so (a), (b) and the rest of (c) stay open.

### 6. The epic

Story 2's line names this ADR and its state.

### What the Reviewer checks

- Every claim about today's code, firmware and docs, here and in the BIBLE, against the branch's base. The file and line references above are from `2dac868c1`.
- Every quotation word for word, and every `file:line` citation, checked by a second reader as well.
- That no sentence in §29's model says an instance does something it doesn't (AC-4).
- The BIBLE's §-links and anchors, and its **Last updated** line.
- CLAUDE.md is unchanged, and `bash scripts/harness-lint.sh` is clean.
- `npm test`, read with `npm run gate:status`, shows no suite failing that passes on the base.

## Out of scope

- **Story 3:** the pointer (C7 to C9), and with it whether a file kept outside both stores, behind a URL, as firmware's `image` keeps one, is a node's tapestryValue (C8).
- **The research half** (R1 to R6): the Reduced state's requirements, Atoms and their validation node, and the validator function in the owner's rule *validation*.
- **Every build:** steps 5 to 7, firmware and the rulebook.
- **Any write to the owner's instance.**
- **An answer to any open question** (Decision 11).
- **`protocols/`:** the letter of a node that isn't a Word.
- **NosFabrica/protocols' CONCEPTS.md,** which defines neither Word nor validation node.

## Amendment 1 (2026-12-04, after review rounds 1 to 3) — the glossary's worklist extended, an eighth open point, and smaller corrections

Review round 1 ([the review](../../reviews/tapestry-lmdb-protocol/2-what-a-word-is-and-what-a-validation-node-judges.md)) found the list of glossary entries in Decision 10 incomplete, and seven smaller points. The owner chose to take all eight ("Fix all eight"). Round 2 found the list still short, the handoff doc's count of open points behind, and six smaller points, and he chose to take all eight again ("Fix all eight"). Round 3 passed, with seven optional points, and he chose to take all seven ("Fix all seven"). He hadn't accepted this amendment, so it was revised in place after rounds 2 and 3. The text above stays as he accepted it, but for one line of its header: the Date line, which now records this amendment and his acceptance of it. This amendment says how to read the rest, and it is the owner's to accept, as the ADR was.

**Accepted.** The owner accepted this amendment on 2026-12-04, after the review's fourth round ("Accepted as it stands. Proceed."). From here this text changes only by another amendment. He accepted it having been told that this confirms part 1's reading of his tapestry protocol rule *validation*: its second sentence becomes the element's whole node, as its state requires. Round 4 passed the amendment with four optional points, which he left as they stand: they are in the review's round 4, for the glossary pass and the builds that reach them.

No decision changes direction, and no rule changes. Part 1 adds to Decision 10's worklist what the three rounds found missing, part 2 adds a point to Decision 11, part 10 adds a firmware description to the Consequences, and the rest corrects facts and wording. The owner's instance was read again for it on 2026-12-04, with GET requests only. Nothing on it changes. File and line references are from `2dac868c1`, as above.

**1. Decision 10 and fact 6: what the glossary story changes.** "These are the entries this decision changes" missed twelve glossary entries, and the list of what isn't a glossary entry missed four items. Each states something Decisions 4 to 7 change. Round 1 found three of the entries and two of the items. Round 2, which read each of the 64 entries and the owner's other items again, found seven more entries and the other two items, and conjectures in two more entries and one of his rules, which this part leaves to the research half. Round 3 found two more entries, *key* and *name*, the same conjecture in *expanded*, and sentences not yet reached in *validation thread*, *violation* and two of his rules.

Decision 10's table gains twelve rows:

| Entry | What it must then say |
|---|---|
| *concept graph* | Its fifth criterion of validity, "the tapestry value of every node validating against each of its validation nodes", becomes every node, as a whole (Decision 6). Its alternate definition calls a concept's own concept graph "One of the eight core nodes every concept has". That becomes every concept whose elements are Words (Decision 5), and what another concept has is question 4. |
| *knowledge graph* | It says a knowledge graph doesn't have "to have its nodes' tapestry values validate against their validation nodes". That becomes its nodes, as whole nodes (Decision 6). |
| *fully reduced state* | Its "In the owner's model of 2026-11-20, an element's tapestry value is what its validation nodes judge, for a word its tapestry JSON." is dated, and may stand as the record of that model. A line after it says that since this ADR a validation node judges the element's whole node, as its state requires (Decisions 6 and 7). |
| *violation* | Its "An element whose tapestry value lacks a field its concept's JSON schema requires is one violation of the rule validation." becomes the node, as its state requires (Decision 7). It holds as it is for a Packed Word, and for a field that isn't marked. For a marked field on an Expanded Word, the copy that counts is the node's property, and whether the tapestry value must also hold the field is open (ADR 0001, Decision 13, d). |
| *element* | Its "The element's word type is the concept's own type" holds for an element that is a Word. An element that isn't a Word has no tapestryJson (Decision 4), so no word types (Decision 9), and it is still an element of its concept (Decision 1). |
| *concept* | Its main definition, the union of the class threads that start at one concept header, stands. Its "The concept's concept graph, one of its core nodes, records this structure." and its alternate definition 1, which takes in "the JSON schema, which says what an element's data looks like; the property tree; the rest of the concept's core nodes", are a concept's whose elements are Words (Decision 5). What another concept has in their place is question 4. |
| *superset* | Its "It is one of the 8 core nodes for a concept" is a concept's whose elements are Words (Decision 5). Every concept has a superset (BIBLE §10, rule 1), and where the superset of a concept whose elements aren't Words sits is question 4. |
| *core nodes graph* | Its "A core node containing all 8 core nodes and their interconnections for a concept." is a concept's whose elements are Words (Decision 5), as for *core nodes*. What another concept has is question 4. |
| *primary property* | Its "All element data lives under the primary property's key in the JSON" speaks of a Word's JSON, which an element that isn't a Word doesn't have (Decision 4). The primary property is one of the core nodes, a concept's whose elements are Words, as for *core nodes*. |
| *property tree graph* | Its "A core node containing the JSON Schema, the Primary Property, and all downstream Property nodes for a concept." is a concept's whose elements are Words (Decision 5), as for *core nodes*. |
| *key* | Its "The primary property's `key` becomes the top-level property name in an element's JSON." speaks of a Word's JSON, which an element that isn't a Word doesn't have (Decision 4), as for *primary property*. |
| *name* | Its "Lives in the `word` section." speaks of a Word's JSON. A node that isn't a Word has no `word` section (Decision 4), and its name is a property (ADR 0001, Decision 3). For a Word, which of its `name` property and the `name` in its `word` section counts on an Expanded node is open (ADR 0001, Decision 13, c). |

The list of what is on the same instance and isn't a glossary entry gains four:

- **The relationship type *class thread validation*,** whose alias is `IS_THE_VALIDATION_NODE_FOR`. Its description, "the tapestry value of each element at the end of the concept's class threads must validate against the node", becomes each element, as a whole node (Decision 6). Its "It names no validation method, for a node whose method is left unspecified." stands, and is part 2's open point. Its siblings for JPG and PNG say what format the tapestry value must have, which Decision 1 keeps. Their "validated against the node" becomes each element, as a whole node, as for the generic type (Decision 6), and what such a node requires beyond the format is question 4.
- **The set *relationship types for class thread validation*,** which holds firmware's `IS_THE_JSON_SCHEMA_FOR`, the relationship type above, and its siblings for JPG and PNG. Its "each saying that the tapestry values of the concept's elements must validate against that node" becomes the elements, as whole nodes (Decision 6). Its "All but the generic one also name the method." stands, and agrees with part 2.
- **The header of the concept *validation method*.** Its description, "A way of checking a node's tapestry value against a validation node, …", becomes a way of checking a node, as a whole, as the table's row for the entry *validation method* has it. Its examples, and "each named by the relationship type that joins a validation node to a concept header", stand.
- **His tapestry protocol rule *validation*,** made on 2026-12-04, hours before he accepted this ADR. Its first sentence, "For any given validation thread, the class thread element node must follow the formatting rules spelled out in the validation node.", speaks of the element node, and stands. Its second, "In the Brainstorm implementation of the tapestry protocol, this means that the tapestryValue (which could be JSON, PNG, mp4, etc) should validate against its validation node or nodes (e.g. each of its JSON schema nodes).", becomes the element's whole node, as its state requires (Decisions 6 and 7), as for his concept graph rule *validation*. He wrote it after C2, so this reading is his to confirm or change when he accepts this amendment.

Two lines of Decision 10 and one row above reach one sentence of what they name, and miss others that this ADR changes. Each reaches those too:

- ***validation thread*.** Its row speaks of its statement of the rule. Its paragraph "An element can end several" says it again, "and its tapestry value must validate against each.", which becomes the element, as a whole (Decision 6).
- **His concept graph rule *validation*.** Its line in Decision 10 gives its summary. Its discussion says it again, "and its tapestry value must validate against each", which becomes the element, as a whole (Decision 6). Its first example, "The element validates if and only if its JSON validates against the JSON schema.", which fact 6 quotes, becomes the element's node, as its state requires (Decision 7): the tapestryValue on a Packed node, and on an Expanded one the marked properties with the tapestryValue (Decision 9, rule 7). That is how the row above reads *violation*.
- ***violation*.** Its row above reaches its first paragraph. Its second, "The rules are judged as one concept graph holds them, down to each concept's JSON schema.", is about whose schema counts. It speaks of the concepts that have a JSON Schema, those whose elements are Words (Decision 5). For another concept it becomes the concept's validation nodes, and what they require beyond the format is question 4.

Two more glossary entries and one of his rules state conjectures about every node's JSON: *duality*, "the complete set of (tapestryKey, fully-derived JSON) pairs"; *graph context*, "the `graphContext` of every node"; and his concept graph rule *reducibility*, "derive every node's tapestry JSON". So do two paragraphs of entries already on the list: *fully reduced state*'s on the Tapestry Graph Conjecture, and *expanded*'s "Expanding again", "enough to rebuild every node's tapestry JSON". By Decision 4 only a Word has a tapestryJson. The conjectures are research questions: the Tapestry Graph Conjecture is the question behind R1 (handoff doc §4), and *fully reduced state* calls the Duality Conjecture its "close kin". So restating them is the research half's, as Decision 10 leaves it the second example of his concept graph rule *validation*.

One sentence of *reducibility* is no conjecture, and Decision 7 changes it: "A field copied onto an element's node, for example, is made again from the element's JSON". It holds for a Packed node, whose properties are copies. On an Expanded node a marked field's property is the copy that counts (Decision 7; ADR 0001, Decision 5), and isn't made again from the JSON. ADR 0001's Consequences say as much of firmware's *neo4j property*, which "describes the old direction". How reducing treats such a property is the research half's, with the rest of the rule.

Fact 6's bullets gain them, each where it belongs:

- **"Every node has a Word's JSON":** the glossary's *element*, *key*, *name*, *duality* and *graph context*, the paragraphs of *fully reduced state* on the Tapestry Graph Conjecture and of *expanded* on expanding again, and his concept graph rule *reducibility*. Firmware's *word wrapper* header says it too (part 10).
- **"Every concept has a JSON Schema":** the glossary's *concept*, *superset*, *core nodes graph*, *primary property* and *property tree graph*, the alternate definition of *concept graph*, and the second paragraph of *violation*.
- **"A validation node judges the tapestry value":** the glossary's *concept graph*, *knowledge graph* and *violation*, and *fully reduced state* as the owner's model of 2026-11-20. On the same instance, his tapestry protocol rule *validation*, the relationship type *class thread validation* with its siblings for JPG and PNG, the set *relationship types for class thread validation*, and the header of the concept *validation method* say it too.

**2. Decision 1: an edge type that names no method.** Decision 1 says that the type of the edge joining a validation node to the concept's header "names its method, and the method gives the format", and BIBLE §29 says the same. The owner's generic `IS_THE_VALIDATION_NODE_FOR` "names no method" (fact 1). Read: it names its method, when it names one. For a validation node joined by the generic type, the edge names no method, so Decision 1 doesn't say what format the node gives, nor whether the elements it judges are Words. The owner's instance has no such edge, and firmware no such type (fact 2). Decision 11 gains a point, found at review, for the owner:

- **(h) A validation node whose edge names no method,** such as one joined by the generic type: what format it gives, and so whether the elements it judges are Words.

So the Consequences' "seven points found at Architecture" are eight, the eighth found at review.

**3. Decision 11 (f): labels.** "No settled decision makes Word, or a concept, a Neo4j label, and none is one today (BIBLE §6)." The second half is false for a concept. Read: Word is no Neo4j label today. Firmware's `word` names the label `Word` and doesn't ask for it: its `x-tapestry.neo4j.nodeLabelRequired` is false. Seventeen firmware concepts do ask for theirs, which each names in `oLabels.singular`, such as `JSONSchema`, `Property`, `Set` and `Superset`. An import sets it on each element it wires to such a concept (`src/api/io.js:411–412`, `:545–550`), and BIBLE §6 lists those four as derived labels (BIBLE.md:230–233). Whether the model makes Word, or a concept, a Neo4j label stays open, as (f) asks. BIBLE §29's line for it asks only that, and stands.

**4. Fact 2: the test's relationship type.** Fact 2 says "No code or firmware in this repo names one", and calls the test's type "a made-up relationship type". The test names one, and the type is the owner's. Read: no file under `src/`, `ui/src/` or `firmware/` names one of the three. A test reproduces the owner's generic type, as its comment says (`test/word-elements-fit-the-installed-word-schema.test.js:235`), with his alias, `IS_THE_VALIDATION_NODE_FOR`, and his title, `nodeFromType`, `nodeToType` and `category` (`:239`).

**5. Decision 8: §16's line.** Its clause "every node built with JSON is a Word" contradicts Decision 3, by which an item imported before its concept is not a Word, and fact 5, by which the derive step gives a Word's JSON by label, whatever reaches the node. Read: BIBLE §16's line records what was built, and stays.

**6. Decision 4 and Implementation note 5: part (a) of OPEN.md row 137.** Decision 4 answers (a) for a Word: "a Word's, by default. The exceptions stay open." Note 5 says "(a), (b) and the rest of (c) stay open". Read: (a)'s exceptions, (b) and the rest of (c) stay open. Row 137's note says so.

**7. Marks.** "How to read the decisions" says each statement is marked, and some carry none. In Decision 4 they are its readings of ADR 0020a's Decision 4, of what a node owes the cache table and of OPEN.md row 137's parts. Others are in other decisions, such as what Decisions 8 to 10 say each record, rule and entry must say. None is in the owner's own words: where his words are given, they are quoted, and marked **Owner** or with their source, such as his glossary. So read every unmarked statement of Decisions 1 to 10 as **Drafting,** except a fact given with its source. Where the handoff doc doesn't hold it, it is new at Architecture.

**8. Fact 6: the search.** It "found the lines above and two more", which reads as if it found nothing else. Read: it found the lines above, the two more it names, whose fate Implementation note 2 gives, and others that need no change. Review round 1 lists the lines a wider search finds, under "The search for statements that say the opposite": none needs a change beyond what this ADR names.

**9. The Implementation notes gain these edits.** All are docs. Parts 1 and 10 need none outside this file: the glossary story works from Decision 10, and each build from the Consequences.

- **BIBLE §29:** the bullet on a validation node says the edge's type names its method "when it names one", and "Deliberately open" gains a line for part 2's point (h).
- **OPEN.md row 137:** its note of 2026-12-04 says (a) is answered for a Word, by default, and its exceptions stay open (part 6).
- **The handoff doc:** its Status block counts eight points that ADR 0002 found (its Decision 11), seven at Architecture and one at review (part 2). The "Not started" bullet of its §0 adds that ADR 0001's Decision 12 and ADR 0002's Decision 10 hold the glossary's worklists.
- **The epic:** story 2's line says where the story stands.
- **The story:** its line for this ADR says where Amendment 1 stands.

**10. The Consequences: firmware's *word wrapper* header.** Its description ends "Element data outside firmware uses the concept's camelCase key (e.g., 'dog') as its namespace." (`firmware/versions/v1.0.0/concepts/word-wrapper/concept-header.json:9`), and the owner's instance holds the same text. It speaks of a Word's JSON, which an element that isn't a Word doesn't have (Decision 4), as the glossary's *primary property* and *key* do. It is firmware's, so a build changes it, as it does `word`'s and `image`'s descriptions. Two lines of the Consequences read, as they now stand:

- **Firmware,** with the build that needs each change: `word`'s description, `image`'s, `word-wrapper`'s, and the rulebook's rules 7, 8 and 12 (Decision 9).
- **Firmware reinstall required?** No. This ADR changes no firmware. The builds that change the descriptions of `word`, `image` and `word-wrapper`, and the rules' entries, need one then.
