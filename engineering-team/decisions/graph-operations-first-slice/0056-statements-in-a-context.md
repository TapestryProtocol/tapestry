# ADR 0056: A statement made in a context is a node of its own, so that no read of a fact can meet it by accident

**Status:** Proposed
**Date:** 2026-12-02
**Story:** none yet. This ADR answers Loom epic A10.56, drafted from proposal P-176. Its spec and breakdown are [docs/loom/A10.56.md](../../../docs/loom/A10.56.md). David accepts it by merging it. Until then every choice below is a recommendation. Two questions have answers: one about the treatise, Avi's, in Decision 3, and question 12, the kind-of type, answered on 2026-12-11.

Every new name here is a working name, for reading. [Questions for David](#questions-for-david) lists the ones to settle.

Three documents are cited by short name:
- the **design doc** is [docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md](../../../docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md), whose decisions are D1 to D15;
- the **rulebook** is [docs/GRAPH_RULES.md](../../../docs/GRAPH_RULES.md);
- the **treatise** is [Tapestry from First Principles](https://github.com/TapestryProtocol/first-principles/blob/main/treatise.md), section 19. Where this ADR says **proposed**, the line is on that repo's branch [`category-links-in-contexts`](https://github.com/TapestryProtocol/first-principles/tree/category-links-in-contexts), which isn't merged, so its number may change.

## Context

**What is asked.** `graph add-relationship`, `graph add-to-concept` and `graph create-element` take an optional `context`. With it, what they make holds in that context and is no fact. A context is something that has things so, whether or not they are so: a story, a plan, a belief, a supposition (19.0). The graph of a context has the same nodes as the tapestry, and only the edges stated in that context (19.2). Statements of different contexts never contradict each other (19.12). Two statements of one context can (19.23).

**Facts from the code** (staging `3cfcc763a`, read 2026-12-02; no instance was read):

1. **Edges carry nothing.** `add-relationship` runs `MERGE (a)-[r:TYPE]->(b)`, with no properties, and is safe to repeat by from, to and type (`src/operations/catalog/graph/add-relationship.js`). So one edge of a type can run between two nodes, and no more.
2. **A placing is `HAS_ELEMENT`.** It is the last link of a class thread, from a superset or a set to the element. 35 files under `src/` name it, by its type or by its firmware name, `CLASS_THREAD_TERMINATION`. So do 31 files under `ui/src/`. Raw Cypher and the team's other tools read it too.
3. **A placing is also in the node's JSON and tags.** `create-element` and `add-to-concept` write the concept's key into `word.wordTypes`, its section into the JSON, and a `z` tag naming the concept.
4. **Reads that name no type see every edge of a node.** `list-relationships` and `walk` do, and so do today's neighbours and subgraph routes, `delete-node` and export's report of what it can't carry. The first two pass tag nodes by and count them (ADR 0013, ADR 0014).
5. **`rules check` runs two rules:** `property-has-one-parent` and `word-types-hold-concept-keys`. They read property wiring and class threads. A declared relationship type can break neither.
6. **Tapestry can't deny an edge.** Nothing says that a relation does not hold.
7. **`node-has-a-concept`** (rule 8) wants each node to be an element of some concept.
8. **No kind-of type.** A kind-of edge says that one concept is a kind of another by what the two mean, as Irish setter is a kind of dog (16.0). Firmware declares no such type. avi declares one of its own, `IS_A_KIND_OF`, between concept headers. `IS_A_SUPERSET_OF` doesn't say it: a superset link can be true only because of which things happen to be elements (6.23). The firmware now being built declares one, `SUBSUMES` (question 12).
9. **Letters.** A membership goes out as a `z` or an `n` on the element's own letter. A relationship goes out as a letter with `nodeFrom`, `nodeTo` and `relationshipType`. `import nostr` reads those tags and skips any it doesn't know (`claimsOf`, `src/operations/catalog/import/_letters.js`).

**Two rules the design has to keep:**

- **A relationship keeps only its type.** The owner's reducibility rule, 2026-11-18: in a fully reduced graph each node keeps its tapestryKey and tapestryValue, and each relationship only its type (story [19-enumerate](../../stories/graph-operations-first-slice/19-enumerate.md), Background). `ENUMERATES` was built to it (ADR 0019). So was the field mark, which is an edge because only an edge survives full reduction (story [5-field-mapping](../../stories/graph-operations-foundation/5-field-mapping.md)).
- **Neo4j is the self** (BIBLE §30). A mark that a rebuild or a reduction loses would turn a story into facts.

**Concepts touched.** `39998:<TA>:relationship-type` gains four elements, and one concept is new. Both are firmware. No existing concept changes.

## Options considered

The main choice is how Neo4j holds the mark. The example is Bo's belief that the shop opens on Sundays.

### Option A: a property on the ordinary edge

`(shop)-[:OPENS_ON {context: <key>}]->(Sunday)`

- **For:** the smallest write, and what P-176 pictured.
- **Against:**
  - **It fails as fact.** Every reader has to check for the property. One that doesn't reads Bo's belief as true. Fact 2 counts the readers of `HAS_ELEMENT` alone, and raw Cypher has no list.
  - **It breaks reducibility.** A reduced graph drops the property and keeps the edge, so the belief becomes a fact.

### Option B: one reserved type, with two properties

`(shop)-[:IN_CONTEXT {context: <key>, type: 'OPENS_ON'}]->(Sunday)`

- **For:** it fails safe. A reader that asks for `OPENS_ON` or `HAS_ELEMENT` never meets it. It costs one edge a statement.
- **Against:**
  - **It breaks reducibility.** A reduced graph keeps an edge that no longer says what it claimed or where. The statement is lost, though nothing false is left.
  - Nothing can point at the statement: a source, a revision or an author.
  - The context is a key in a property, so deleting the context leaves edges that name nothing.

### Option C: a node for each statement (recommended)

```
(statement) -[IS_STATED_IN]-> (Bo's belief)
(statement) -[HAS_FROM]->     (shop)
(statement) -[HAS_TYPE]->     (the relationship type OPENS_ON)
(statement) -[HAS_TO]->       (Sunday)
```

The statement is an element of a firmware concept. Each edge carries only its type.

- **For:**
  - **It fails safe.** No edge runs from the shop to Sunday, so no reader takes it for a fact.
  - **It keeps reducibility.** All of it is nodes and edges.
  - **It has an author.** A read can judge the statement by who made it. An outright edge records no maker (ADR 0013).
  - **Things can point at it,** such as the source it came from, or the statement that replaced it.
  - **It travels safely.** Its letter is a list item of its own, which a reader that doesn't know the concept ignores (Decision 8).
  - It is the owner's own shape for an Atom: a node that "stands for one statement", whose three relationships carry no property ([TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md), R3). That part is research, and held.
- **Against:**
  - **It is heavier.** One statement is about 6 nodes and 10 relationships, since a node made with no event gets a tag node for each of its tags (`_eventless.js`). An edge is one relationship. The live check measures it at 10,000 statements.
  - A step inside a context is two hops in Cypher, where an ordinary step is one.
  - Reads that name no type have to pass these nodes by (Decision 4).

### Option D: leave it to each person's graph

Each person makes a "statement within a context" concept, as avi's second brain setup did, with the parts as fields.

- **For:** it works today, and nothing is built.
- **Against:** no operation can follow the statements, no check reads them, and each instance's concept is its own, so another instance's agent won't know what the elements mean. P-176 asks for more than this.

## Decision

**We recommend Option C.** The reducibility rule leaves A and B out, and of the two, A also turns stories into facts wherever a reader forgets to look. What a caller sees is what P-176 asks for: the operations take a context, and the statement comes back as an edge with a context. Only the storage differs.

### 1. The statement node

- **Its concept** is firmware's, working name `context statement`. It has two sets: statements that hold, and statements that don't (Decision 6). Being in a set is an edge, so which one a statement is survives reduction, as the field mark's two sets do (ADR graph-operations-foundation/0005).
- **Its four relationships** are the ones in Option C. The four types are firmware's, so rule 2 reserves them and `add-relationship` refuses them. `HAS_TYPE` ends at the element that declares the type.
- **A placing** is a statement whose type is `CLASS_THREAD_TERMINATION`, from the concept's superset to the node. So one shape covers both.
- **One of each.** A context holds at most one statement with the same from, type, to and holds. The write locks the context's node, looks, then makes it.
- **Which types can be stated:** any type `add-relationship` would take, and a placing by way of `add-to-concept` and `create-element`. The other class-thread links and a concept's wiring can't be.
- **It is made by these writes alone.** `create-element` refuses the concept (`made-elsewhere`), and `update-node` refuses its elements.

### 2. The writes

| Operation | With `context` |
|---|---|
| `add-relationship` | makes the statement, in place of the edge; answers the relationship with its context and the statement's tapestryKey |
| `remove-relationship` | deletes the statement |
| `add-to-concept` | states the placing; takes no `fields` and no `set`, and leaves the node's JSON, `wordTypes` and tags as they are |
| `remove-from-concept` | deletes that statement; rule 8 isn't asked, since no outright placing goes |
| `create-element` | makes the node as an element of a concept named in a new input, working name `outright`, and states that it is an element of `concept` in the context |

`remove-relationship` and `remove-from-concept` weren't in P-176. Without them nothing can be taken back.

Each change entry names the context, so `graph history` finds it by the context too.

**Choices:**

| Choice | Options | Recommended |
|---|---|---|
| `create-element` in a context: where is the node outright? | (i) the caller names a concept; (ii) firmware has a concept for such things; (iii) refuse, so the caller makes the element first and then places it | (i). Rule 8 and 8.21 want one, and 19.6's own example gives Rex one. It adds no firmware. |
| What may be a context? | (i) any element of a concept that isn't part of the graph's own structure (a header, set, property, relationship type, rule, tag, person node, change entry or statement); (ii) only elements of a firmware concept, "context"; (iii) any node | (i). It catches a wrong key and adds no concept. A person's kinds of context are theirs. (ii) is stricter, as rule 2 is for types, and can come later. |
| Fields in a context | (i) refuse; (ii) keep a section for each context beside the JSON | (i). A field that holds in a story can be an edge there. (ii) would give one node several JSONs to fit its schema. |

### 3. What a read answers

- **With no `context`:** what is outright, as today.
- **With `context`:** what is stated in it, and the links that hold in every context (below). `list-relationships` answers each in the conventions' shape (C5), with `type`, `from` and `to` as stated, and adds `context`, `holds` and `statement`. `statement` is null for a link that holds in every context. `walk` steps along both. `list-elements` takes a concept, and answers the nodes stated in the context to be elements of its superset, or of the superset of one of its kinds.
- **From a point of view,** a statement counts when its own author counts (C2) and the node at its other end counts (C6). The context, which the caller named, is never left out.
- **A statement that doesn't hold** is listed by `list-relationships`, with `holds: false`. `walk` and `list-elements` skip it.

**Choices:**

| Choice | Options | Recommended |
|---|---|---|
| Does a read in a context show any other fact? | (i) no; (ii) on request; (iii) always | (i). Whether any other fact holds in a context that says nothing of it is the treatise's open item 30. (iii) would answer it in code. |
| Reading several contexts at once | (i) one at a time; (ii) all, each marked | (i). To find every context a node is in, list its `HAS_FROM` and `HAS_TO`. |

**The links that hold in every context.** The first draft of this ADR asked Avi whether a read in a context may use a concept's superset and sets as they are outright, and recommended yes to all of them. A narrower answer was then put to Avi: yes to the links that follow from what the concepts mean, and no to any other superset link. **Avi's answer, 2026-12-02: "on P-176, go with your recommendation".** It settles what the treatise says, and the treatise is being changed to match (proposed 19.2, 19.24 and 19.25, with item 30 narrowed). It is not David's approval of this design, which is still to come.

| Link, as it is outright | In a context |
|---|---|
| **initiation**, from a concept to its superset (`IS_THE_CONCEPT_FOR`) | used |
| **kind-of** (`SUBSUMES`), from one concept to another | used |
| **a superset link with a kind-of edge beside it**, or a chain of them, between the same two concepts | used: what the concepts mean makes it true in every context |
| **a superset link with none beside it**, between two concepts | not used: it is true because of which things are elements, and may be false in a story |
| **a superset link to a set inside one concept** | not used: no kind-of edge can run to a set, so this follows from the answer |
| **an element link** (`HAS_ELEMENT`) | not used: only one stated in the context |

*Example. Irish setter is a kind of dog, so an Irish setter in a story is a dog there. Every dog at the shelter is vaccinated, and the graph has that superset link. In a story, an unvaccinated dog may arrive at the shelter, so a read in the story doesn't follow it.*

A kind-of edge stated in a context counts in that context too (19.21).

What follows from this:

1. **A placing in a context runs from the concept's superset.** A placing from one of its sets would not make the node an element of the concept there, since the link from the superset to the set isn't used. So the writes refuse `set` together with `context` (`set-in-context`, 400), and `list-elements` takes `concept` alone with a context.
2. **The instance has to know which type is kind-of,** and firmware has none (Fact 8). The options:

   | Option | Result |
   |---|---|
   | (i) firmware declares a kind-of type | every instance's reads agree; a name and a firmware change, both David's |
   | (ii) each instance names one of its own types | works on avi now; two instances may differ |
   | (iii) none is known | a read in a context uses the concept's own superset and no other |

   **Answered 2026-12-11: (i), with (iii) until it lands.** Firmware declares `SUBSUMES`. It runs from the general concept to the specific one, as dog `SUBSUMES` Irish setter, the same way `IS_A_SUPERSET_OF` and `HAS_ELEMENT` point, so a kind-of edge beside a superset link points the same way as the link. It ships in the firmware now being built. On an instance whose firmware lacks it, (iii) holds: nothing false is answered, and a read leaves out the elements of a concept's kinds.
3. **A context can disagree with one of these links,** by denying it. `context-agrees-with-itself` counts them as stated in every context (Decision 7).

### 4. Reads that name no type pass statements by

`list-relationships` and `walk` leave out statement nodes when no type is named, and count them (`statementsLeftOut`), as they do tag nodes. Without this, an untyped walk would go from Spot to a statement, then to the story, then to everything else in it. `search` and `resolve` leave them out too, unless the search names their concept. A label on the node makes this one test. The label is optional data: the class thread says the same.

Today's neighbours and subgraph routes stay as they are (D15). They will show a statement node as a neighbour, by the name of its edge. They never show the stated relation as an edge.

### 5. Deleting

`delete-node` refuses a node that a statement is about or is made in (`in-statements`, 409), with the count and the first five. The other choice is to delete the statements with it. Refusing loses nothing, and the caller can remove them first. A statement itself is deleted by the two removing writes.

### 6. Saying that something does not hold

The treatise's statements deny as well as claim (4.03). Story (b) needs this, or no story can disagree with itself (Facts 5 and 6). Avi's kept statements have it too, as `holds`.

**Recommended:** `add-relationship` and `add-to-concept` take `holds`, true by default, **only with a context**. Since a statement in a context is never an edge, a denied one can't be read as its opposite. Denying something outright is a larger change, and isn't proposed. **This goes past P-176, so it is asked for by name below.** Without it, a kept statement with `holds: false` stays as it is, and story (b) has nothing to find.

### 7. `rules check` in a context

- **By default** it judges what is outright, as today, then each context by itself, within the scope given. With `context`, only that one. Each finding carries `context`, null for outright, which is part of its id.
- **A rule says whether it judges contexts.** Of the twelve in the rulebook, none needs to: no statement can break them, since declared types, placings and nothing else can be stated.
- **Two new rules,** both of which only report:

| Rule (working name) | Finds |
|---|---|
| `statement-is-whole` | a statement without exactly one context, type, from and to; one whose type nothing declares; one whose context Decision 2 refuses. A raw write, a restore or an import could leave one. |
| `context-agrees-with-itself` | a relation that one context both states and denies, from one node to another (19.01, 19.23); a context that denies one of the links that hold in every context (Decision 3) |

- **Why report, not refuse.** Two sources can disagree about one story. Both stay on record (9.02), and a person decides.
- **What it can't find.** It compares statements as made. If a story makes Spot an Irish setter and denies that he is a dog, `list-elements` shows him as a dog by the kind-of edge, and the check doesn't name it. No rule works out what edges imply today, outright or not.

### 8. On the wire (story f, after A10.55)

Nothing here is decided. It says what the storage makes possible.

| Way | What an older reader does |
|---|---|
| **W1.** Add a tag to today's relationship letter, or beside today's `z` | skips the tag and reads a fact. Today's `import nostr` does this with a `z`, and with a relationship letter of a type it knows. So does anything else that reads `z`. |
| **W2.** The statement's own letter: an item of the statement concept, whose tags name the context, the type and the two ends | reads an item of a list it doesn't know. No edge, no membership. |

**Recommended: W2.** P-176 pictured W1. The tags of W2, the concept's address and how a context is named when it is another author's are David's to decide, and A10.57 writes them down. Before story f, `export nostr` reports statements in a context and sends nothing for them.

## How the kept statements convert

On avi, the concept "statement within a context" holds each statement's `context`, `relation`, `subject` and `object` as `tapestry:` links, and `holds` as a boolean. On 2026-12-02 it had no real element yet. A script that calls the external CLI does the work, so no operation is added. It belongs with the second brain setup, outside this repo.

| An element with | Becomes |
|---|---|
| a declared relation, kind-of among them, and nodes for subject and object | `add-relationship --context`, with its `holds`. A kind-of becomes `SUBSUMES` with its ends swapped, since `IS_A_KIND_OF` runs from the specific concept to the general one |
| the relation "satisfies", and a concept as object | `add-to-concept --context`, from the concept's superset, with its `holds` |
| a value for object, with no node | stays, and is listed |
| a relation that is reserved, such as a superset link | stays, and is listed |
| a context Decision 2 refuses | stays, and is listed |
| something else that links to it, such as a revision or a derived value | stays, and is listed, until a person has moved the link to the new statement |

The steps, in order:
1. `lifecycle backup`.
2. A dry run that prints both lists. Nothing is written.
3. The writes.
4. A read of each context, compared with the old elements.
5. `delete-node` for each element that converted and matched.

Running it twice is safe, since the writes change nothing the second time.

## Consequences

- **Enables.** Stories, plans, beliefs and suppositions on a person's own nodes, with nothing read as fact. Statements that can be sourced and replaced.
- **Constrains.** A read with no type has to know the statement label. A new read added later that names no type has to pass it by, and the read conventions say so.
- **Costs.** More nodes for each statement, and slower steps inside a context. Both are measured before story c is built.
- **Follow-ups.**
  - `graph copy-node` and `graph merge-nodes` aren't built. A merge has to move a node's statements.
  - `graph class-thread-path` and `graph orient` aren't built. Each reads what is outright.
  - A rule that judges what a type joins (its domain and range) can judge contexts from the day it is built.
- **Firmware reinstall required?** Yes: one concept, its two sets and four relationship types, and `SUBSUMES` where the installed firmware lacks it (Decision 3). If A10.43's releases land first, they ship in a release.

## Implementation notes

For when this is accepted. No code is written now.

- `src/operations/statements.js` (new): finds, makes and deletes a statement; the read fragments for list-relationships, walk and list-elements; the links that hold in every context, defined once; the test for what may be a context. It opens nothing at load.
- `src/operations/reads.js`: C5 gains `context`, `holds` and `statement`, null, true and null outright; C6 gains the statement's author.
- `src/operations/walk.js`: a step statement for a context; statement nodes passed by, as tag nodes are.
- `src/operations/catalog/graph/`: the five writes of Decision 2, `list-relationships`, `list-elements`, `walk`, `search`, `resolve`, `delete-node`, `update-node`. `_elements.js`: `MADE_ELSEWHERE` and `CHANGED_ELSEWHERE`.
- `src/operations/changes.js`: a change's `context`, which `keysOf` indexes.
- `src/operations/rules/`: the two rules. `src/operations/catalog/rules/`: `context` in the scope, in each finding and in its id.
- `firmware/`: the concept, its sets and the four types.
- `docs/GRAPH_RULES.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`, and BIBLE §6 and §10.
- **Tests that matter most:** the same graph with and without statements gives the same answer from every read, count, check and firmware install; two writes of one statement at once make one; deleting a context that has statements is refused; a superset link with no kind-of edge beside it is never used in a context.

## Questions for David

1. **Storage.** A node for each statement (C), one reserved relationship type with properties (B), or a property on the edge (A)? We recommend C, because your rule is that a relationship keeps only its type.
2. **Names in the graph.** What are the concept, its two sets, its label and the four relationship types called? The working names are `context statement`, and `IS_STATED_IN`, `HAS_FROM`, `HAS_TYPE`, `HAS_TO`.
3. **Firmware.** Do they ship in today's firmware files, or wait for A10.43's releases?
4. **Denial.** May a statement in a context say that something does not hold (Decision 6)? It goes past P-176, and story (b) depends on it.
5. **What may be a context?** Any element that isn't part of the graph's own structure, or only elements of a firmware concept?
6. **A new node in a context.** Should `create-element` ask the caller for the node's outright concept?
7. **Reads.** Facts only by default, and in a context only what is stated there and the links that hold in every context (Decision 3)? Do reads with no type pass statements by and count them?
8. **Removing.** May `remove-relationship` and `remove-from-concept` take a context, and does `delete-node` refuse a node that statements use?
9. **`rules check`.** Judge every context by default, and only report?
10. **The wire, for story f.** Its own letter (W2) or a tag on today's letters (W1)? What are the tags called? How is a context named when it is another author's node? What must a reader that doesn't know the format do? Is the draft written in this repo's `protocols/drafts/` first, or straight into NosFabrica/protocols, as A10.57 says?
11. **Where this lives.** Is it epic `graph-operations-first-slice`, as numbered here, or an epic of its own?
12. **Kind-of.** *Answered 2026-12-11.* Firmware declares a kind-of type, `SUBSUMES`, from the general concept to the specific one (Decision 3).

**Answered, by Avi, 2026-12-02:** may a read in a context take a concept's supersets and sets as they are outright? Only the links that follow from what the concepts mean. Decision 3 has the answer, its words and what follows.

## Out of scope

- The wire format itself: A10.57.
- Any other fact that holds in a context, conflicts that have to be worked out, fields in a context, denying something outright, and how sure a source is.
- A context inside another, such as a belief a story gives its cat (19.31), needs nothing more: the belief is a context of its own, and that the cat holds it is a statement in the story.
- A change to today's older routes (D15).
