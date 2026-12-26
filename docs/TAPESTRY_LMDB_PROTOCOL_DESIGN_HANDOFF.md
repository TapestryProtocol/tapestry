# Tapestry LMDB Protocol — tapestryKey, tapestryValue and the Tapestry LMDB — Design Handoff

**Status:** 🔴 OPEN: design settled with the owner on 2026-11-30, in two halves: a core to build (§3) and a research half (§4). The core isn't built yet. Of the research half, the first writing step is: a word gets its Atoms and value nodes, and nothing is stripped (R1, 2026-12-22). Seven of the core's ten decisions are ratified (next line), and the open questions are in §6.
**Partly ratified (2026-12-01, `tapestry-lmdb-protocol` #1 / ADR 0001; 2026-12-04, #2 / ADR 0002):** C3, C10, C4, C5 and C6 are ratified by ADR 0001, and C1 and C2 by ADR 0002. `BIBLE.md` §29 states them as a model, apart from what an instance does today, and §30 says the LMDB's table of values that exist nowhere else is part of the self. C7 to C9 wait for story 3 of the epic [`tapestry-lmdb-protocol`](../engineering-team/epics/tapestry-lmdb-protocol.md), which Loom tracks as decision task A10.54 (proposal P-168 replaced P-161). The research half (§4) is not ratified. The owner settled more of it on 2026-12-21, for the Explorer's "Node reduction" tab ([`node-reduction-verdict`](../engineering-team/epics/node-reduction-verdict.md)), and R1 and R3 hold his answers. This line used to say the half "is held"; that was drafting's word, not the owner's. §6's questions 1, 2, 4, 5 and 6 stay open by the owner's word, with six more that ADR 0001 found (its Decision 13) and eight that ADR 0002 found (its Decision 11: seven at Architecture and one at review).
**Created:** 2026-11-30
**Provenance:** Scoped in direct conversation with the owner on 2026-11-29 and 2026-11-30 (his Claude Code session `222a4670`, in advisory mode, `/discuss` with the Product Expert lens), from his Keynote deck "Tapestry LMDB Protocol", a first draft of a Tapestry Improvement Proposal. This is the **Capture** step of the Protocol-Spec Workflow ([engineering-team/workflows/protocol-spec-workflow.md](../engineering-team/workflows/protocol-spec-workflow.md)): settled decisions and open questions, recorded so that nothing lives only in a transcript.
**Reviewed by the owner:** not yet.

---

## 0. Where we paused — read this first

- **Settled:** ten decisions for the core (§3, C1–C10) and six for the research half (§4, R1–R6).
- **Not started (as of 2026-12-04):** nothing here is built, but for the research half's first writing step, built since (R1). Seven of the core's ten decisions are ratified: C3, C10, C4, C5 and C6, then C1 and C2 (the "Partly ratified" line above). §5 lists the decisions, BIBLE sections and glossary entries the design changes, and ADR 0001's Decision 12 and ADR 0002's Decision 10 hold the glossary's worklists.
- **Next:** story 3 of the epic `tapestry-lmdb-protocol` ratifies C7 to C9, with an ADR and then the BIBLE. The glossary follows in one pass after the third ADR. Loom proposal P-168 replaced P-161, the earlier proposal for the core half, and became decision task A10.54. The owner has not reviewed this document yet. §7 sketches what building the core takes.
- **The deck is still moving.** It is the owner's working draft, and some of its slides were written before these decisions (§8). Where the deck and this document differ, this document has the later answer.

## 1. Why this exists

The owner's goal (2026-11-29): "I would like to start making use of the Tapestry LMDB, so that large files can be put there instead of inside neo4j itself, with the tapestryKey as the pointer to it."

Before building it he wanted the protocol written down: a draft proposal "centered on the functions and purposes of the tapestryKey and tapestryValue properties, and of the Tapestry LMDB". The draft has to say:

- what a node's value is, and what kind of thing it may be;
- where each copy of a piece of data lives, and which copy counts when two disagree;
- what the Tapestry LMDB is for, and what it must then guarantee;
- how far a graph can be reduced, toward keys and relationships alone.

The first three are the core, to build now. The last is research. The owner agreed to keep them apart (2026-11-30: "Splitting it in two as you say makes sense"), as two proposals: the core one doesn't wait on the research one, and nothing in the core depends on it.

## 2. The words this document uses

| Word | Meaning here |
|---|---|
| **tapestryKey** | A node's identifier: a random key given once, unique in the graph, and the key of the node's entries in the LMDB (BIBLE §29). Unchanged by this design. A value node's key (R4) is the one kind made another way. |
| **tapestryValue** | A node's own content, in the format its validation node gives: a Word's JSON, a JPEG's bytes (C3). |
| **tapestryCache** | A copy of a node's content that the graph can rebuild, kept in the LMDB (C3). |
| **tapestryJson** | Either of the two, when the format is JSON. `tapestryValueJson` and `tapestryCacheJson` say which (C3). |
| **validation node** | The node that says what a valid element of a concept is. A concept's JSON Schema is one. Firmware calls it a validation tool. |
| **validation method** | How a validation node checks: JSON Schema, JPG, PNG. It names the format. From the owner's glossary. |
| **Word** | A node whose validation node is a JSON Schema (C1). |
| **state** | Where a node's data currently sits: Packed, Expanded, Atomized, Pre-reduced or Reduced (C4, R1). |
| **home** | The one copy of a datum that counts in a given state. Every other copy is rebuilt from it (C4). |
| **pointer** | A value of the form `lmdb:<tapestryKey>`, standing for content kept in the LMDB (C7). |
| **Atom** | A node that holds one field of one element (R3). |
| **value node** | A node, labelled `TapestryValue`, whose key is a value (R4). |
| **the owner's glossary** | The concept *tapestry glossary entry* on david.tapestry.ninja. Its entries of 2026-11-18 to 2026-11-20 define several of these words already. |

**The six locations of a datum.** The deck (slide 3) numbers the places where one piece of data, such as the name "Spot", can be found. The owner's statements below cite them by number.

| # | Where | In this document |
|---|---|---|
| 1 | A Neo4j property on the node, such as the dog's name | a property |
| 2 | The node's `tapestryValue` property: the node's JSON | the tapestryValue |
| 3 | The LMDB, under the node's tapestryKey: the node's fuller JSON | the tapestryCache |
| 4 | An Atom's `tapestryValue` | research half |
| 5 | The LMDB, under the Atom's tapestryKey | research half |
| 6 | A value node | research half |

**How to read §3 and §4.** "Owner" with a date marks his own words, from the conversation of 2026-11-29 and 2026-11-30 unless a source is named. "Drafting" marks a position proposed in drafting. The owner accepted the drafting positions round by round, without restating each one ("I agree with almost everything you are saying", then "All of this makes sense", both 2026-11-30). A drafting position he hasn't confirmed says so.

## 3. Settled decisions: the core, to build

**C1. A node is a Word if and only if its validation node is a JSON Schema.** (Owner, 2026-11-30: "A node is a Word, if and only if its validation node is a JSON Schema. The validation node tells us the format of the tapestryValue, whether it is a Word or not.")

- So a tapestryValue need not be JSON. It "can be a JPEG or an mpg or a binary or .sql or .csv or anything" (owner, 2026-11-30).
- The JPEG on the deck's slide 1 is the example: an element of a concept for JPEGs, labelled `JPEG` and not `Word`, whose tapestryValue is "the JPEG itself".
- Design D9 stands. (Owner, 2026-11-30: "Every node is an element of a concept: this does not change.") Its wording already allowed for this: a node validates against its concept's format, "typically as defined by that concept's JSON Schema".
- The words exist already. The owner's glossary has *validation method*, which names each format and the relationship type that joins a validation node to its concept header: JSON Schema (`IS_THE_JSON_SCHEMA_FOR`, `application/json`), JPG (`IS_THE_JPG_VALIDATION_NODE_FOR`, `image/jpeg`) and PNG (`IS_THE_PNG_VALIDATION_NODE_FOR`, `image/png`). It has *node type*, with word and image. Firmware ships the concepts validation tool, validation tool type, node type and image (`firmware/versions/v1.0.0/concepts/`). Only JSON Schema is checked by code today.
- Drafting: a node has one format. Several JSON Schemas can judge one node, each its own section of the JSON, but a node can't be both a file and a Word. So what is said about a file, such as its title and description, belongs to a Word that points at the file's node. Slide 1 already draws the JPEG node with a key and a value only.

**C2. The validation node judges the element's whole node, not only its tapestryValue.** (Owner, 2026-11-30: "the jurisdiction of the validation node should not be limited to the tapestryValue of the element, but to the entire neo4j node which is the element.")

- That covers the tapestryValue, the tapestryCache ("the validation node should have full authority over the format not only of tapestryValue but also of tapestryCache", owner, 2026-11-30) and the node's other Neo4j properties.
- Drafting: the validation node belongs to the concept, and a state belongs to an element. One dog can be Packed while another is Expanded. So the validation node says what each state requires, and each element records which state it is in (how: Q1). For a Word:
  - **Packed:** the tapestryValue fits the schema. Properties are optional, and any that exist are copies.
  - **Expanded:** each marked field (C5) is on the node, with the type its property node gives, and is the copy that counts.
  - **Reduced:** no property is required. (Deck, slide 2: "In the reduced mode, none of the neo4j properties are required.")
- The glossary's entries *validation node*, *validation method* and *validity* speak of the tapestry value only. They change with this (§5).

**C3. tapestryValue and tapestryCache.** (Owner, 2026-11-30: "we need two different names for the data in the two different places: tapestryValue for what's in neo4j, tapestryCache for what's in LMDB.")

- Drafting defines the two by what they are for, so that a file kept in the LMDB isn't called a cache:
  - **tapestryValue:** the node's own content, in the format its validation node gives. It is kept on the node, in the `tapestryValue` property, when it is small, and in the LMDB behind a pointer when it is large (C6, C7).
  - **tapestryCache:** a copy the graph can rebuild, such as a Word's fuller JSON with the lists and context computed from the graph. It is always in the LMDB, and it is never the only copy of anything.
- For a Word of ordinary size that comes to the owner's sentence: the value in Neo4j, the cache in the LMDB.
- A node needs no tapestryValue when the graph already holds everything it would say (owner, 2026-11-20, in the glossary's *tapestry value*).
- **The names** (owner, 2026-11-30): `tapestryJson` means either, by context, and `tapestryValueJson` and `tapestryCacheJson` say which. Another format follows the pattern: "tapestryCsv, tapestryValueCsv, and tapestryCacheCsv". Drafting: these are words for writing. The Neo4j property is `tapestryValue` for every format, since the validation method already says the format.
- This reverses design D11, under which a node's tapestryValue is its name (§5).

**C4. Which copy of a datum is the truth: Packed and Expanded.** (Owner, 2026-11-30: "In the Expanded state, that same piece of data may be in location (1), (2), and (3), in which case (1) should typically be considered the source of truth." He named one exception, JSON imported and not yet unpacked, which became a state: "When I import a node and I have not yet unpacked the data from the JSON, it is still in the Packed state.")

- **Packed** (deck, slide 4): "JSON has been imported from an external source, such as a nostr event, but has not yet been analyzed; its data has not yet been extracted ('unpacked')." The JSON is the truth. The node's other properties, "if they exist at all yet, are not the source of truth" (owner, 2026-11-30).
- **Expanded:** the working state. A node made here starts in it, since new information goes straight to a property: "fast and easy, with no complex graph navigation necessary" (deck, slide 3). The property is the truth. The glossary's *tapestry value* records the same from the owner on 2026-11-20: "The property wins."
- Drafting: each state gives a datum one home, and every other copy is rebuilt from it.
  - Packed: the tapestryValue.
  - Expanded: the property, for a field that is one (C5). For any other field, the tapestryValue. A Neo4j property can't hold an object or a list of objects, so some fields always live in the JSON.
  - The tapestryCache is never a home.
- **Unpacking** takes a node from Packed to Expanded: it writes each marked field from the JSON to its property, and from then on the property counts. Today's `graph map-fields` already does the copying.

**C5. Which fields are properties, and what they are called.** (Owner, 2026-11-30: "we should develop a convention where the neo4j node property name comes from; it comes from the property node, but is it the name, the slug, something else?" Drafting answered that the convention exists and should stand, and he accepted.)

- The convention is [ADR graph-operations-foundation/0005](../engineering-team/decisions/graph-operations-foundation/0005-field-mapping.md), Decision 4. The property is named `<concept key>_<field name>`, as in `dog_breed`. The concept key is the name of the concept's section in the JSON. The field name is the property node's name, which is the field's key in the JSON, limited to letters, digits and underscores. So it has no spaces.
- A field becomes a property when it is marked (`graph mark-field`), because each property costs space on every node. A concept that wants every field on its nodes marks every field.
- This answers the deck's slide 2, which asks what to do when Dog and Word both have a Name: they are `dog_name` and `word_name`. The ADR considered bare names such as `breed` and turned them down for that collision.
- What changes is the direction (§5). Under the ADR a property is a copy of the JSON's value. In the Expanded state it is the home.

**C6. The LMDB holds two kinds of thing, kept apart.** (Owner, 2026-11-30: "large JSON files can be rebuilt from neo4j, so LMDB for large JSON files arguably needs no backup. But LMDB for other large file types, like JPEG or videos, cannot be rebuilt from neo4j." To drafting's recommendation of two tables, a place on the data volume, a backup and a size ceiling: "Your recommendations make sense.")

- Two tables in the one store:
  - **values that exist nowhere else:** backed up, and never overwritten or dropped by a rebuild;
  - **copies the graph can rebuild** (the tapestryCache): droppable at any time, and not backed up.
- Drafting: which table an entry goes in follows whether it is the only copy, not its file type. A large JSON that is still Packed can't be rebuilt from Neo4j, so it sits with the JPEGs.
- Before the first only-copy value is written, the LMDB moves onto the data volume and into `lifecycle backup` and `restore`. Today it is on no volume and is lost when the container is recreated (BIBLE §29), and the backup holds the graph, the assistant's key and the admin list.
- One value has a size ceiling, to be set by measuring (Q2). Today the map is 256 MB, and a read loads a whole value into memory.

**C7. The pointer is `lmdb:<tapestryKey>`.** (Owner, 2026-11-30: "I'm ambivalent whether to use lmdb:<key> or lmdb_<key>, and open to suggestion." Drafting recommended the colon, and he accepted.)

- The colon form is built and documented (BIBLE §29; `src/lib/tapestry-resolve.js`). It pairs with `tapestry:<tapestryKey>`, which names a node ([ADR graph-rules/0002](../engineering-team/decisions/graph-rules/0002-markdown-links-to-nodes.md)). An underscore is what property names use, so `lmdb_<key>` reads as a name.
- The pair reads: `tapestry:<key>` is the node, and `lmdb:<key>` is that node's value in the LMDB.
- **The key may be presumptive** (deck, slide 4): "the tapestryKey for a node that does not exist yet". A large field of a Word is stored under a key reserved for the node that would hold it. So the LMDB always maps a key to that node's value, whether or not the node has been made.
- Drafting: a value is a pointer only when the whole value is `lmdb:` and a key. Today any text that starts with `lmdb:` is read as one.

**C8. A large value has three possible places.**

- On the node, when it is small enough.
- In the LMDB, behind a pointer (C6, C7).
- Outside both stores. (Owner, 2026-11-30: "Some large files will continue to live externally, not in LMDB; but what that means is that inside neo4j we have a pointer, such as a URL to the file, which is stored using an appropriately named property, like 'URL'.") This is design D5 as it stands, and needs nothing new.

**C9. Two ways a large file enters the graph, and which is built first.** (Drafting, accepted.)

- **As one field of a Word,** such as a dog's photo. The Word's property holds `lmdb:<key>`, and the file is in the LMDB under that key.
- **As a node of its own,** as on slide 1: an element of a concept whose validation method isn't JSON Schema.
- The first needs the LMDB work of C6 and C7, and no change to what a concept is. The second also needs concepts with another validation method, which the glossary and firmware name and the code doesn't check yet. So both are described here, and the first is built first.
- The presumptive key joins them. When the photo later becomes a node of its own, the node takes that key and the file doesn't move.

**C10. One schema, two documents.** (Owner, 2026-11-30: "In principle, the validation node should have full authority over the format not only of tapestryValue but also of tapestryCache." Deck, slide 3: the JSON in locations 2 and 3 "are not necessarily identical; (2) may be a scaled-down version of (3)".)

- [ADR graph-operations-first-slice/0020a](../engineering-team/decisions/graph-operations-first-slice/0020a-the-document-a-schema-describes.md) stands: a concept's JSON Schema describes the node's full JSON, the one the LMDB holds, including the `graphContext` section that only the derive step builds.
- Drafting: a Word's tapestryValue is that document without the sections computed from the graph, and it is judged with those set aside. A write already judges its JSON that way (the same ADR, Decision 5).
- Today's code and BIBLE call the full document `tapestryJson`. Under C3 that stays correct, and `tapestryCacheJson` is its precise name.

## 4. Settled decisions: the research half

**R1. Three further states, for research.**

- From the deck (slide 4):
  - **Atomized:** "All of the node's interesting data is placed into Atoms."
  - **Pre-reduced:** "Each Atom is paired with a separate TapestryValue node."
  - **Reduced:** the node's labels and properties are "stripped away", and "all of it has been exported into TapestryValue nodes".
- A graph, or any part of one, is in a state when every node of it that can be is.
- In the reduced state (deck, slide 8), "every neo4j node has the 'tapestryKey' property", "No other neo4j properties exist", and "No data exists in Tapestry LMDB". A datum's only home is its value node. (Owner, 2026-11-30: "In the Reduced state, data is in location (6) and nowhere else, so that is the truth.")
- **The Tapestry LMDB is no part of the definition** (owner, 2026-12-21). This replaces the deck's "No data exists in Tapestry LMDB": "reduced does not require that the Tapestry LMDB is empty. Whether the Tapestry LMDB entry exists (and validates) or not is not relevant to the definition of reduced." He expects times "when we want to keep Tapestry LMDB fully populated + keep neo4j in its reduced format", when it "may serve as a backup".
- **When one word is reduced** (drafting, agreed by the owner 2026-12-21). All three hold:
  - the word and its Atoms are bare in Neo4j: a tapestryKey, the label `TapestryNode`, and no `json` tag;
  - every Atom reaches its property node, and a value node directly or through its own Atoms;
  - the JSON rebuilt from the Atoms fits each of the word's JSON Schemas.
- **What may be dropped, and what can't be reduced yet** (the same agreement):
  - Only what the graph can rebuild is dropped, such as labels and `wordTypes`. Everything else needs an Atom, the description included.
  - A field with no property node can't be reduced yet, and neither can a list, or a value too long to be a key (Q7, Q10).
  - Reducing a word touches only that word and its Atoms. Headers, sets, properties and JSON Schemas can't be reduced for now.
- **Nothing is stripped yet** (owner, 2026-12-21): "let's focus on creating the requisite nodes and edges; let's not strip away the unnecessary neo4j properties. We might want to do that later, but let's not do that yet." The first writing step therefore stops at Pre-reduced: it creates the Atoms, the value nodes and the edges, and the word keeps its properties. The word's data then has two homes, and the Atom's counts (Q9).
- **That step is built** (2026-12-22, story [`node-reduction-verdict` #2](../engineering-team/stories/done/node-reduction-verdict/2-create-a-words-atoms.md), ADR [`node-reduction-verdict/0002`](../engineering-team/decisions/done/node-reduction-verdict/0002-create-a-words-atoms.md)). The operation is `graph create-atoms`, and a word's "Node reduction" tab calls it, one word at a time.
  - It needs the concepts *atom* and *tapestry value* and the three relationship types (R3). david.tapestry.ninja has them, and staging since 2026-12-25. An instance without them refuses, naming what it lacks.
  - The word is left as it is. If it is edited later, its Atoms don't follow: the tab says where they differ (owner, 2026-12-22).
  - A word's tab "Graphical View" draws them beside the property tree of one concept at a time, and draws the ones a word would get dashed (2026-12-23, story `node-reduction-verdict` #3, ADR `node-reduction-verdict/0003`). The read behind it is `graph describe-atoms`.
  - Nothing takes the Atoms out again, so a word that has them can't be deleted (owner, 2026-12-22: "We will refuse for now. In the future we will devise a method to reverse the process of reduction, but we don't do that yet.").
- Why (deck, slide 3): "The purpose of placing a node or an entire concept graph into the reduced and normalized state is, for now, for research purposes." The question behind it is the Tapestry Graph Conjecture ([GRAPH_OPERATIONS_DESIGN_HANDOFF.md](GRAPH_OPERATIONS_DESIGN_HANDOFF.md), §9).

**R2. A tapestryKey is unique on every node, in every state.** (Owner, 2026-11-30: "we can keep the requirement that tapestryKey must be unique", and of the value nodes for three things called Spot: "we simply never make the second or the third one, so no need to merge it.")

- The deck's first draft let value nodes share a key until they were merged. The owner redrew slides 9 and 10: three value nodes keyed "Spot" are "REDUCED but INVALID because tapestryKey is not unique", and one shared node is "unique tapestryKey; valid".
- So there is one Reduced state. The glossary's *normalization*, "no two of its nodes contain the same piece of information", then holds by construction: with the value as the key, the database's own uniqueness rule refuses a second node.
- That rule is tied to the label `TapestryNode`, since Neo4j Community enforces uniqueness only on nodes that share a label. It is the one label that survives reduction, as the glossary's *fully reduced state* already notes.

**R3. Atoms.**

- An Atom holds one field of one element. Deck, slide 5: "note that an Atom is not a Word!!" It is still an element of a concept. (Owner, 2026-11-30: "they are elements of the concept for Atoms, and the validation node for the concept for Atoms is not a JSON Schema, it is something else.")
- An Atom has three relationships, and none carries a property:

  ```
  (element) -[IS_ATOMIZED_INTO]-> (Atom) -[IS_AN_ATOM_OF]-> (property node)
                                  (Atom) -[HAS_TAPESTRY_VALUE]-> (value node)
  ```

  (Owner, 2026-11-30: "I like your solution using the IS_ATOMIZED_INTO and IS_AN_ATOM_OF relationship types.") The third was `tapestry_value` in the deck; the owner renamed it on 2026-12-21.
- **The three types are declared on david.tapestry.ninja** (2026-12-21) **and on staging** (2026-12-25), in the set "relationship types for reduction". The concepts *atom* and *tapestry value* were added to david.tapestry.ninja on 2026-12-22, each with a placeholder validation node, and to staging on 2026-12-25, without one. On both, neither is under *word*. `graph create-atoms` is the only operation that makes any of these (R1).
- **How it got there.** The first deck made the property's key part of the relationship type, `atom_<key>`. That is one type per property, and Neo4j Community's store format allows 65,536 relationship types. The rule `relationship-type-allowed` also wants each type declared. The owner then drew the key as a property on the relationship. But the glossary's *fully reduced state* says a relationship there carries its type "and nothing else", and a key held in a property is a link nothing can follow. A second relationship keeps both.
- An Atom then stands for one statement, such as "Spot's dog name is Spot". Its three relationships name the element, the property and the value.

**R4. Value nodes.**

- A value node, labelled `TapestryValue`, has the value as its tapestryKey. Deck, slide 8: these "are the only ones whose tapestryKeys are externally generated".
- One value has one node, and every Atom with that value points at it.
- **What makes a node one** (owner, 2026-12-22): "A neo4j node is a tapestry value node, and should carry the TapestryValue label, if and only if it is the target of a "has tapestry value" relationship." So a node that has the value as its key already becomes one, whatever else it is, and stays what it was (Q7).
- Drafting: a value node is never edited. (Owner, 2026-11-30: "if something like the name of my dog Spot ever gets edited, we make sure not to accidentally rename the Album and the Lexicon Entry at the same time.") Renaming the dog points its Atom at another value node, made if it doesn't exist. A value node goes when nothing points at it.

**R5. A property that is an object.** (Deck, slides 12 and 13, added 2026-11-30.)

- Its Atom is atomized again, into an Atom for each of its fields, joined by `IS_ATOMIZED_INTO`. Only the Atoms at the ends have value nodes.
- The deck's example is a dog's `pedigree`, an object holding a breed and a father. The dog has Atoms for its name, its owner and its pedigree. The pedigree Atom has Atoms for the breed and the father. There are four value nodes: the name, the owner, the breed and the father.

**R6. The backup file.** (Deck, slide 11. Owner, 2026-11-30, to drafting's recommendation: "OK, your recs make sense.")

- A reduced graph is written as three CSV files, put together in one file with the suffix `.tsy`: the keys made the usual way; the keys that are values; and the triples (key, key, key), read as node, relationship type, node.
- Drafting, accepted: the file holds data only, with a version number. The deck's first draft also put a rebuild script in it. A backup someone sends shouldn't run code, so the steps that rebuild a graph are written in the proposal.

## 5. What this changes

| What it says today | Where | What changes |
|---|---|---|
| "A concept's or an element's `tapestryValue` is its name." | Design D11 (owner, 2026-11-07). `src/operations/catalog/graph/_eventless.js` writes it. `src/operations/reads.js` and eight other files read a name as `coalesce(tapestryValue, name)`, and five more read it from `tapestryValue` in other forms: fourteen files in all, which ADR tapestry-lmdb-protocol/0001's Amendment 2 lists (corrected 2026-12-01: this row said "four other files"). BIBLE §6 gives an imported node the same. | The tapestryValue is the node's content (C3), and the name is a property. Names move out before any JSON moves in (Q6). |
| A Word's JSON is in its `json` tag node, inline or offloaded. | BIBLE §8, §29 | It is the node's tapestryValue (C3). |
| The LMDB is "a rebuildable cache", "never a source of truth", and "a subordinate cache", "never a co-equal seat of self". | BIBLE §29 and §30; the fourth invariant in CLAUDE.md | **The largest change here.** The table of only-copy values is part of the self, with Neo4j. What §30 asks for Neo4j's state holds for it: no rebuild may destroy it, and a backup carries it. The cache table stays what §29 and §30 describe. |
| "LMDB dual role": a cache, and a lossless serialization made for backup, which must be told apart. | BIBLE §30, obligations | A third role, the home of large values. The two tables are how the roles are told apart. |
| Large original content lives "outside both" stores; the LMDB needs no backup yet; only the derive step writes to it. | Design D10 | A large value may live in the LMDB (C6, C8). The LMDB is backed up. A write that makes an only-copy value writes it there. |
| "Every node has tapestryJson"; "The derive step stays the only writer of the tapestry-store". | ADR graph-operations-first-slice/0020a, Decisions 4 and 3. `src/lib/derivers/index.js` picks a deriver by label, so every list item gets a Word's JSON. | Only a Word has one (C1). The derive step writes the cache table only, and skips a node that isn't a Word. |
| A marked field's property is a copy; the JSON is the source, and `graph map-fields` corrects each copy to match it. | ADR graph-operations-foundation/0005 | In the Expanded state the property is the home (C4). The naming and the marking stay (C5). |
| Any text that starts with `lmdb:` is a pointer. | `src/lib/tapestry-resolve.js` (`isLmdbRef`), `ui/src/utils/lmdb.js` | Only a whole value of `lmdb:` and a key (C7). |
| "word's class thread reaches nearly every element, through the other concepts' supersets under its own". | [GRAPH_RULES.md](GRAPH_RULES.md), rule 8 | The superset of a concept whose elements aren't Words sits outside Word's. Drafting; see Q4. |
| Each node has a `tapestryValue`, a string that may be null. A reduced graph keeps a key and a value on each node. | The owner's draft core rules (design §7, 2026-11-07, "contemplating, not yet decided"); the glossary's *fully reduced state* | A reduced node keeps its key only, and a value is a node's key (R1, R4). |
| Reduced, Spot has three nodes holding `Spot`, `Irish Setter` and `Alice` as their tapestry values, joined to him by `IS_THE_NAME_FOR`, `IS_THE_BREED_OF` and `IS_THE_OWNER_OF`. | The glossary's *reduced* (owner, 2026-11-18 and 2026-11-19) | Atoms and value nodes, with three fixed relationship types (R3, R4). A type per property meets the same limit as `atom_<key>`. |

**Glossary entries to revise,** each edit the owner's to approve:

- *validation node*, *validation method* and *validity*: they judge the tapestry value only (C2).
- *tapestry value*: the two names, and where each lives (C3).
- *reduced* and *fully reduced state*: R1 to R4.
- *expanded*: now one of several states, with Packed before it (C4).
- *word*: "Words are the atoms of the concept graph" now clashes with Atom (R3).

**What stays:** design D5 and D9; ADR 0005's naming and marking; the `lmdb:` and `tapestry:` forms; ADR 0020a's rule that a schema describes the full document; a unique tapestryKey on every node ([GRAPH_RULES.md](GRAPH_RULES.md), rule 1).

## 6. Open questions

1. **How an element records its state.** Packed and Expanded can't be told apart by looking, since a node can hold both a JSON and properties. A property on the node would do for those two. A reduced node has no properties, and its state shows in its shape.
2. **What "large" is.** The glossary's *tapestry value* says "bigger than a short string" (owner, 2026-11-20), and Loom P-161 suggests about 200 characters. The ceiling for one value in the LMDB is open too: drafting suggested a few megabytes until it is measured.
3. **How a node says its tapestryValue is in the LMDB.** Drafting: the `tapestryValue` property holds `lmdb:` and the node's own key, so a read of the node shows that there is a value, and where.
4. **Concepts whose elements aren't Words.**
   - What a non-JSON validation node holds, and whether one serves every image concept or each has its own. The glossary's *validation node* leaves this "to be settled with the first image concept".
   - Where such a concept's superset sits, if not under Word's.
   - Whether a file's node carries any property of its own, or everything said about it is in a Word that points at it (drafting, C1).
   - What the validation node for Atoms checks.
5. **Other people's nodes.** Drafting, not confirmed: a node made from someone else's letter stays Packed for good. The instance never edits a peer's node (design D4), so its JSON is the truth and its properties are copies.
6. **The migration.** Today every node a graph operation makes holds its name in `tapestryValue`, and every read takes a name from there first. Names have to move to the `name` property, and the reads with them, before any JSON is written to `tapestryValue`. Then each Word's JSON moves from its `json` tag to `tapestryValue`. The order is open, and so is whether a letter's `json` tag stays as the record of what was received.
7. **The key of a value node.** Answered by the owner for texts, 2026-12-22. Long values stay open.
   - Drafting wanted a mark that a key made the usual way can't have, so that a field whose value happens to be some node's key wouldn't collide with that node. The owner wants no mark: the key is the value itself, and "if you are about to create a node with tapestryKey="foo", and a node like that already exists, then you simply point to that node rather than making a new one."
   - Drafting wanted the value's type in the key, so that the number 5 and the text "5" wouldn't share a node. The owner: "for now, we should simply stipulate that tapestryKey is always a string." Until that changes, a word with a value that isn't a text, or is empty, can't be reduced.
   - A long value can't be its own key: an LMDB key stops at 1,978 bytes by default. So a long value's key is a hash, and its content needs a home. Until that is settled, a word with a long value can't be reduced (owner, 2026-12-21; R1).
8. **When a value node is made.** The deck (slides 7 and 8) gives a pre-reduced value node a temporary key, holds the value as its tapestryValue, and moves the value into the key at reduction: "check first to make sure not to violate the uniqueness requirement". Drafting suggested making the node with its value as the key at once, or reusing the one that exists, so that no key ever changes. Answered with question 7, 2026-12-22: the node is made with its value as the key at once, or the one that exists is used.
9. **Which copy counts while a node is atomized or pre-reduced.** The deck says properties are optional in both (slide 2), which suggests the Atom. Answered in short by the owner, 2026-12-21: "the short answer is that the Atom wins. But the longer answer is that conflicts will arise (not just in this context, but others as well), and which version of any given piece of data 'wins' is often going to be: 'it depends'. Which is a topic for another time." So the Atom counts, and the general question stays open.
10. **Lists.** What an Atom for a list looks like, and how the list's order survives when relationships carry no properties. The same goes for relationships that carry properties today. Until that is settled, a word with a list can't be reduced (owner, 2026-12-21; R1).
11. **The backup file's details.** Whether it covers the concept graph only or the follow graph too; where a large value goes; quoting for values that contain commas and line breaks.
12. **Two names a capital apart:** the property `tapestryValue` and the label `TapestryValue`. The relationship type was a third, `tapestry_value`, until the owner named it `HAS_TAPESTRY_VALUE` (2026-12-21; R3).
13. **Two meanings of "normalized".** The owner's glossary: no two nodes contain the same piece of information. BIBLE §10 and §21: the graph follows its structural rules. The research half uses the first.
14. **Where the proposals live.** The home of Tapestry Improvement Proposals isn't decided (Loom A7.1 and A7.2). Until it is, this document and the ADRs made from it are the record.
15. **A word's nostr facts when it is reduced:** its address, author, date, kind and event id, which are properties of its node, and its letter's tags. No concept has property nodes for them, and a word with no signed letter has them nowhere else. Ignored for now (owner, 2026-12-21: "For now, let's ignore data that lives as properties in a word, other than the tapestryKey property."), and to be settled before anything strips a word.

## 7. What building the core takes (drafting; an outline, not a plan)

1. **The store first.** The LMDB on the data volume, in `lifecycle backup` and `restore`, with a larger map and a ceiling per value. Nothing that exists only in the LMDB is written before this.
2. **Two tables** in `src/lib/tapestry-store.js`, with the media type kept beside each value.
3. **The pointer rule** (C7), and a large field written and read through the graph operations.
4. **`tapestryValue` as the node's content:** the migration of Q6.
5. **The state on the node, and unpacking.** In the Expanded state the property becomes the home.
6. **The derive step** writes the cache table only, never touches an only-copy value, and skips a node that isn't a Word. The cache operations planned as Loom A10.36 work on the cache table.
7. **Concepts whose elements aren't Words,** starting with images (C9, Q4).

Related on Loom, as of 2026-11-29:

- **P-161,** open since 2026-11-20: "Decide where a node's tapestryValue lives: on the node when short, in the LMDB when large, and nowhere when the graph holds it." Its stories cover steps 1 to 6 in an earlier form.
- **A10.36,** the cache operations, and **A10.33,** the import of files and web pages. Both are proposed and unowned.

In this repo, OPEN.md rows 137 (what a node owes the tapestry-store is undefined) and 139 (the word deriver rebuilds from its own cached output). The rule in C4, that the cache is never a home, bears on both.

## 8. The deck, and where it still differs

The owner's Keynote deck, "Tapestry LMDB Protocol", is his working draft and is not in this repo. As read at the end of 2026-11-30 it has 13 slides:

| Slides | What they show |
|---|---|
| 1 | A JPEG in the concept graph: the class thread and the validation thread. The JPEG node is not a Word. |
| 2 | A Word in the expanded state: Spot the dog, the property tree, and which properties a Word has. |
| 3 | The six locations of a datum, and which is the truth. |
| 4 | The states of a node and of a graph. |
| 5 | Atomized. |
| 6, 7 | Pre-reduced. |
| 8 | Reduced. |
| 9, 10 | Reduced with duplicate keys, which is invalid, and with one shared value node. |
| 11 | The `.tsy` backup. |
| 12, 13 | Reducing a property that is an object. |

Slides still written before these decisions:

- **Slide 3:** the last three lines put a fully reduced datum in the LMDB (location 5), against the paragraph above them and slide 8. That paragraph also lets the truth sit in the cache (location 3), against C4.
- **Slide 4:** the pointer is written `lmdb_`, a Word's JSON "always lives in Tapestry LMDB", and the two lists of states have no Packed and still speak of a reduced graph that isn't normalized.
- **Slide 6:** a value node's key "is NOT required to be unique".
- **Slides 7 to 9, 12 and 13:** no `IS_AN_ATOM_OF`. It stays in every state from atomized on, since it says which property an Atom fills.
- **Slides 9 and 10:** the captions call the nodes keyed "Spot" Atoms. They are value nodes.
- **Slide 11:** the backup file still holds a script.

## 9. Sources

- The owner's deck, and his statements of 2026-11-29 and 2026-11-30.
- The owner's glossary, read 2026-11-30: *validation node*, *validation method*, *validation thread*, *validity*, *tapestry value*, *reduced*, *fully reduced state*, *expanded*, *normalization*, *word*, *node type*, *image*.
- [BIBLE.md](../BIBLE.md) §6, §8, §10, §21, §29 and §30.
- [GRAPH_OPERATIONS_DESIGN_HANDOFF.md](GRAPH_OPERATIONS_DESIGN_HANDOFF.md): D4, D5, D9, D10, D11, §7 and §9.
- [GRAPH_RULES.md](GRAPH_RULES.md): rules 1, 2, 7 and 8.
- ADRs: [graph-operations-foundation/0003](../engineering-team/decisions/graph-operations-foundation/0003-a-tapestry-key-on-every-node.md) and [0005](../engineering-team/decisions/graph-operations-foundation/0005-field-mapping.md); [graph-operations-first-slice/0020a](../engineering-team/decisions/graph-operations-first-slice/0020a-the-document-a-schema-describes.md); [graph-rules/0001](../engineering-team/decisions/graph-rules/0001-graph-rules-tips-and-glossary-entries.md) and [0002](../engineering-team/decisions/graph-rules/0002-markdown-links-to-nodes.md).
- Neo4j's limit on relationship types: the Operations Manual, "Store formats" (<https://neo4j.com/docs/operations-manual/current/database-internals/store-formats/>). The stack runs Neo4j 5.26 Community.
- The LMDB's limit on key size: the README of the `lmdb` package.
