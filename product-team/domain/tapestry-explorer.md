# Domain Model: Tapestry Explorer

**Slug:** tapestry-explorer
**Date:** 2026-12-08
**Modeler phase:** Domain Modeling (Phase 4)
**Grounded in:** the discovery brief, the three user profiles and their paths, the scope document, the owner's design brief, the owner's ten answers of 2026-12-08 for this document, and the owner's eight answers of the same day at the start of Experience Design. The product team keeps the owner's brief and answers outside the repository.

> Conceptual model only. It says what the product knows about and leaves out how the product stores it. It keeps what the owner asked the Explorer to show of that. Those are a node's labels and Neo4j properties, tag nodes and change entries (answer 4), and the three places that hold a word's JSON (answer 9).

## Words used here

- **The owner** is the person who asked for the Explorer. **An instance's owner** is whoever runs a given Tapestry instance. **The owner's instance** is the owner's own.
- **Numbers for the owner's instance** come from the product's own reads. The product team read the counts of nodes on 2026-12-08. The figures from its concept list come from a copy saved before that read, when the instance held 85 concepts. At the read of 2026-12-08 it held 92. A figure from another day carries its date.
- **Decision 6** means decision 6 of the discovery brief, and **open question 7** means its open question 7. **Answer 4** means the fourth answer in the next section. **The draft product document** is the earlier draft of the product document, whose sections and open questions are numbered.
- **First version** is the first version the scope document draws. Phase 2 to Phase 6 are stages of that document's roadmap. The header's "Phase 4" is this step of the product team's own work.
- **Key.** A node's key is its tapestryKey. A concept key is the short name that names a concept's section in a word's JSON. A public key names an author.
- **Firmware** is the set of concepts Tapestry installs on every instance. In a concept mapping, `<SBA>` stands for the public key of the instance's assistant, which differs on every instance.
- **A graph operation** is one of the product's built operations on the graph. A person, an agent or a tool calls it.
- **A signed record** is a nostr event that its author signed. **The trust pipeline** is the part of the product that scores people for customers. The owner's instance has no customers and holds no scores.
- The template's entities are the things the product keeps track of, and its attributes are the details about each. The Nodes table and the Concepts table are names of screens in the owner's brief.

Before modeling, the product team read the concepts the graph already defines: on a local instance, and in a copy of the owner's instance's concept list. Five readers then gathered the facts below from the product's ratified documents, its code, saved copies of the owner's instance and read-only reads of that instance on 2026-12-08. A second reader checked four of the five reports. Four more readers checked this document against those facts, and a second reader tried to refute each of their findings.

## The owner's answers for this document

The owner gave these on 2026-12-08. For each, the product team stated the facts and offered options. The owner typed answers 1, 6 and 9 in full.

1. **A word and the concept word.** The owner's brief says every word is an element of the concept word. The graph joins only some words to it. The owner's answer: "Follow the graph. Eventually, we will make every concept a subset of the concept for word, either directly or indirectly (perhaps grouped into word subsets), with the exception of the concept for images and any other concept whose elements are not words. The ability to identify, diagnose, and fix this problem will be one of many tests of the UX."
2. **A missing built part.** The JSON Schema of the concept word requires a part named graphContext, which the product adds only when it builds the word's Tapestry JSON. The owner chose "Count it as a fail".
3. **Marks.** The owner chose "Three marks": pass, fail and could not be checked, each with its reason.
4. **The Nodes table.** The owner chose "Every node": tag nodes, change entries and person nodes are rows too, and a filter narrows the list by label.
5. **When that fail clears.** The owner chose "When the word is built". Where a JSON Schema asks for a part that only building adds, the Explorer looks for it in the Tapestry JSON. With no Tapestry JSON the word fails, and the reason says the word has not been built.
6. **What Advanced says of the stored JSON.** The owner asked for three things: "does either or both exist; do either or both validate against the relevant JSON Schemas; and do these two contain differences or are they equivalent". The owner added: "for now, the tapestryValue and Tapestry LMDB copies are in theory expected to validate against the same validation nodes". Whether one JSON Schema serves both copies or each gets its own: "This part is not decided yet."
7. **Links by key.** The owner chose "Yes, follow them". The first version follows the links a word already holds. A link whose target is gone shows as plain text. Making links stays in Phase 2.
8. **Who wrote a word.** The owner chose "Advanced only". A word's page says nothing about its author.
9. **Three places.** Told that the JSON sits today in a tag node, the owner answered: "the Advanced will show data for all 3 locations: the json tag node, the tapestryValue, and the Tapestry JSON".
10. **Equivalent.** The owner chose "Strictly equal". Two places are equivalent only when what they hold is identical.

The owner gave answers 6 and 10 for two copies. The product team applies both to the three places of answer 9.

The owner gave eight more answers on 2026-12-08, after approving this document and before the product team drew the screens. The owner typed answers 11 and 14 in full. The document below carries all eighteen.

11. **What a word is.** The owner's answer: "A node is a word if and only if the data represented by that node is expected to be JSON (as opposed to an image file, video file, csv document, markdown file, etc)."
12. **A link in text.** The owner chose "The link's own words". The text reads as its writer wrote it, and those words are the link.
13. **Concept headers by other authors.** The owner chose "List them". The Concepts table lists the six that the owner's instance holds, each with counts of 0.
14. **What one tapestry holds, and one concept.** The owner's answer: "It holds all of the nodes (and relationships) that exist in the `graph.nodes` (and `graph.relationships`) in the tapestry file. In addition, for each concept, look at all of the imported nodes in `coreNodesGraph.constituents`; you should expect to find three graph nodes: propertyTreeGraph, conceptGraph, and coreNodesGraph. Any nodes (and relationships) found in `graph.nodes` (or `graph.relationships`) in any of those three graph nodes should be in the tapestry's nodes table. If `coreNodesGraph.constituents` imports any graph nodes other than those three, then the nodes and relationships from those graph nodes should also be imported in exactly the same fashion. This logic applies to individual concept view as well as tapestry view."
15. **Sets and elements.** On the owner's instance no graph node lists a set other than a superset, and none lists an element. Told so, the owner chose "Follow the class thread". Besides the lists, the Explorer follows each concept's class thread in the graph, to any depth.
16. **The record of a relationship.** The owner chose "Link when one exists".
17. **The picture of a graph.** The owner chose "A line between concepts".
18. **Plain sentences.** The owner chose "By rule where simple".

## Entities

### Instance
- **Description:** One person's running copy of Tapestry, with one graph.
- **Concept mapping:** firmware has none, and an instance is no node in its own graph. The owner's instance holds two concepts of the owner's own that come near. Deployment is for a running instance of a codebase at one host. Tapestry role is for a role a caller can have on an instance. Their elements are words about deployments and roles. Nobody has read whether one of them describes the owner's own instance.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | owner | ref:Person | yes | One. |
  | admins | refs:Person | no | A list that only the instance's owner changes. The owner's instance had seven. |
  | assistant | public key | yes | The instance's own public key. A node the graph operations make carries it as author. It differs on every instance, so no screen and no document holds it as a fixed value. Advanced shows it wherever it is a node's author (answer 8). |
  | web address | text | yes | The nearest thing to a name. The product has no setting for an instance's name. |
  | reader's role | owner, admin or other | worked out | The product knows it for each signed-in reader. Decision 2 admits the first two. |

### Person
- **Description:** Someone the graph knows by a public key.
- **Concept mapping:** no concept reaches a person node today. Firmware defines `39998:<SBA>:nostr-user`, and it has no elements. The owner's instance also holds a concept of the owner's own named person. Its elements are words about people, which is a different thing.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | public key | text | yes | |
  | name | text | no | It comes from the person's profile outside the graph. The owner's brief puts nostr events and relays out of scope. The product team reads that as leaving the first version no name to show, and the owner confirmed it on 2026-12-11 (PRD D57). |
- A person node is a node that is not a word. The owner's instance held 855, each holding its public key and its tapestryKey and nothing else.

### Node
- **Description:** In the words of the owner's brief, "any node in the graph".
- **Concept mapping:** no concept is named node. The nearest is `39998:<SBA>:node-type`, whose two elements are the headers of the concepts word and image.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | key | text | yes | The tapestryKey. The product gives every node one when it makes the node: tag nodes, change entries and person nodes too. It is random, unique in this graph and never changed. On another instance it names nothing. |
  | labels | text list | yes | One or more. A label says how the node was made or which part of a concept it is. On the owner's instance no label names a node's concept. One older import, still in the product, can add a label that a concept's header asks for. |
  | Neo4j properties | named values | yes | The node's raw properties. |
  | name | text | no | A tag node, a change entry, a person node and a placeholder have none. |
  | description | text | no | It comes from the node's JSON or from a tag, so only a node with one of those has it. A word can hold one for each concept it belongs to. |
  | author | public key | no | Who the graph records as the node's writer. A node the graph operations make carries the instance's assistant, whoever made it: its owner, an admin or an agent. A tapestry made on today's Tapestries pages carries its signer, which can be the owner's own public key. |
  | own | yes or no | worked out | Yes when the node has no author, or when its author is the instance's assistant or its owner. |
  | address | text | no | The address a signed record of the node has, or would have. It is the same on every instance, where the key is local to one. |
- **Opening a node by its key.** A person who has a node's key can open that node's page, and an address made from the key alone opens it. An agent or a tool hands that address to a person and opens no page itself (the scope document). That address is apart from a link by key, which sits inside a word's JSON (see Link by key).
- **Kinds.** A node is a word or a node that is not a word (answer 11). Four kinds of the second were on the owner's instance: a tag node, a change entry, a person node and a placeholder. The product can make two more kinds, and the owner's instance held neither: an imported reaction, and the score cards the trust pipeline keeps. The owner's instance also held 12 headers, sets and items that no concept reaches: six headers by other authors, four supersets and two other items. By the product team's reading of answer 11, each is a word with no validation node (see Word). On 2026-12-10 the owner decided otherwise: each is a node that is not a word, a node outside every concept (PRD D53).
- **Placeholder.** A placeholder stands for a signed record that another record names and the graph does not hold. The three on the owner's instance stand for another author's concept headers.
- **The owner's instance:** 29,320 nodes. 19,241 were tag nodes, 6,190 were change entries and 855 were person nodes. The other 3,034 were three placeholders and 3,031 others: the parts of concepts, their elements and those 12.
- **Answer 8:** the author is a detail in Advanced. On the owner's instance 3,018 of those 3,034 carried the instance's assistant, and 16 carried one of four other authors' public keys.

### Word
- **Description:** The owner's answer 11: "A node is a word if and only if the data represented by that node is expected to be JSON (as opposed to an image file, video file, csv document, markdown file, etc)." The owner worded it twice before. The decision record of 2026-12-04: "A node is a Word, if and only if its validation node is a JSON Schema." The owner's brief: "a node that carries a JSON document describing it". Answer 11 is the latest, and the Explorer follows it. It closes open question 7.
- **How the Explorer tells.** Answer 11 speaks of what a node's data is expected to be, and the Explorer has to read that from the graph. The product team reads it as follows, and the owner confirmed the reading on 2026-12-11 (PRD D57).
  - A node that a concept reaches is a word when that concept's validation node is a JSON Schema. Today every concept's is, so every element is a word.
  - A header, a set or an item that no concept reaches is a word too. Each is a kind of node the product makes to hold JSON. It has no validation node, so it gets no mark. Changed on 2026-12-10: the owner decided that such a node is not a word, as the record of 2026-12-04 says (PRD D53).
  - A tag node, a change entry, a person node and a placeholder are nodes that are not words.
- **What the answer settles.** An element that holds no JSON document is still a word, and its mark is could not be checked. A node that stands for a file, such as an image, is a node that is not a word.
- **Concept mapping:** `39998:<SBA>:word`. Being a word and being an element of the concept word are two facts (answer 1). See Element.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | name | text | no | |
  | description | text | no | |
  | word types | text list | yes, for a word that holds a JSON document | Kept in the word's own JSON: the concept keys of the concepts the word says it belongs to. The graph decides what a word belongs to, and the two can disagree. |
  | JSON document | JSON | no | Held in up to three places. See Stored JSON. On the owner's instance 46 nodes among the parts of concepts and their elements held none. |
- **Sections.** A word's JSON has one section about the word itself. It can hold one more for each concept the word belongs to, named by that concept's concept key. Some words lack the section of a concept that reaches them. On the owner's instance the header of the concept image is an element of node type and holds no section of that name. A concept's JSON Schema speaks of its own section. Seeing a word from a concept means reading that section.

### Concept
- **Description:** In the words of the owner's brief, "a category of words". In the graph, a concept is everything its class thread reaches: from its header to its superset, down through its sets, to its elements.
- **Concept mapping:** a concept's header is an element of `39998:<SBA>:concept-header` where the graph says so. Today's concept list undercounts those elements, because its count sees a header only when the header was made from a signed record. The saved concept list of the owner's instance showed 47 elements for 85 concepts. The other 38 headers were made with no signed record. The graph still joins such a header to the concept, and the count passes over it.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | name, singular and plural | text | yes | |
  | description | text | no | |
  | concept key | text | yes | It names the concept's section in a word's JSON. |
  | core nodes | refs:Core node | yes | Eight, for a concept whose elements are words. |
  | concepts it sits under | refs:Concept | no | A concept sits under another when its superset sits inside a set of the other. Every element of the first is then an element of the second. |
- Its sets, properties and elements are in the entries below. Their counts follow decision 7. See Count.
- **Which headers the list of concepts holds.** Today's list of concepts reads a label that only the instance's own concept headers carry. The owner's instance also held six headers by other authors. They lack that label, and none has a superset. Each is a row of the Nodes table. The Concepts table lists them too, each with counts of 0 (answer 13). What the page of one says goes to Experience Design.
- **What one concept holds** (answers 14 and 15). The nodes and relationships that its graphs list, and its class thread to any depth. Its graphs are the ones its core nodes graph names: the property tree graph, the concept graph and the core nodes graph, and any further graph named there. The product team read the graphs of three concepts on the owner's instance on 2026-12-08. In each, the core nodes graph lists the eight core nodes and seven relationships. The property tree graph lists the JSON Schema, the primary property, the set of properties and each property node, with the relationships between them. The concept graph lists the header and the superset. It also keeps a stored query for the class thread, which stops five levels down. Answer 15 follows the class thread in the graph instead, to any depth. That brings in every set under the superset and every element in them.
- **A concept's relationships.** The draft product document draws a concept's Relationships table as the relationships that start or end on one of its eight core nodes (section 5.8). Answers 14 and 15 replace that reading. The table draws on the relationships the concept's graphs list and on those along its class thread. Which of them the table shows first goes to Experience Design.

### Core node
- **Description:** In the words of the owner's brief, one of "the eight nodes that define the concept itself". Each is a word where a concept reaches it.
- **Concept mapping:** each role is an existing firmware concept.
  | Role | What it is | Existing concept |
  |---|---|---|
  | concept header | The node the concept starts from. It carries the names and the description. | `39998:<SBA>:concept-header` |
  | superset | The set that holds every element of the concept. | `39998:<SBA>:superset` |
  | JSON Schema | The concept's validation node. | `39998:<SBA>:json-schema` |
  | primary property | The root of the concept's properties. | `39998:<SBA>:primary-property` |
  | set of properties | A node named for the concept's properties. Today no relationship joins it to any property. | `39998:<SBA>:properties-set` |
  | property tree graph | The graph of the concept's properties. | `39998:<SBA>:property-tree-graph` |
  | concept graph | The graph of the concept's class thread. Decision 8 files it under the brief's kind "one concept's own graph". | `39998:<SBA>:concept-graph` |
  | core nodes graph | The graph of these eight nodes and what joins them. | `39998:<SBA>:core-nodes-graph` |

### Set
- **Description:** A named group of a concept's elements. The superset is the set that holds them all.
- **Concept mapping:** `39998:<SBA>:set`, and `39998:<SBA>:superset` for a superset.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | name | text | yes | |
  | elements directly in it | refs:Word | no | |
  | sets inside it | refs:Set | no | |
  | sets it sits in | refs:Set | yes, for a set that is no superset | One or more. A set can sit inside more than one set. |
- An element can sit directly in more than one set of one concept. Decision 7 counts it once.
- A set of one concept can sit inside a set of another concept. Its elements are then elements of both concepts. When that set is the first concept's superset, the whole concept sits under the other.

### Property
- **Description:** In the words of the owner's brief, one of "the fields its elements have".
- **Concept mapping:** `39998:<SBA>:property`, and `39998:<SBA>:primary-property` for the root.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | field name | text | yes | The field's name in an element's JSON. |
  | type | a JSON type | yes | The property operations take seven: text, number, whole number, yes or no, list, group and null. |
  | title, description | text | no | |
  | required | yes or no | no | |
  | parent | ref:Property | yes, for a property that is no primary property | One: the primary property or another property. The primary property is a property of the concept's JSON Schema. |
  | source of its values | ref:Concept | no | Set when the property takes its values from a concept. Only a field of text, or a list of text values, can have one. |
- **A gap the model has to name.** A property is a node. A concept's JSON Schema can name fields that have no property node. On the owner's instance the concept dog has its primary property and no other property node, and its JSON Schema names more fields.

### Validation node
- **Description:** In the words of the owner's brief, "something a word is checked against".
- **Concept mapping:** `39998:<SBA>:json-schema` for the only kind in use. Firmware names the general thing validation tool (`39998:<SBA>:validation-tool`). The owner's instance also holds the owner's own concept validation method, which names three ways of checking: JSON Schema, JPG and PNG.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | concept | ref:Concept | yes | One. |
  | what it requires | a JSON Schema | yes | |
- A word's validation nodes are the JSON Schemas of the concepts the word is an element of.
- The owner's brief says "Most are JSON Schemas". Today all are, and no other kind of validation node is in use.
- The product's other checks on a word are graph rules, and a graph rule is no validation node. Firmware defines the concept graph rule (`39998:<SBA>:graph-rule`), with one element for each rule.

### Relationship
- **Description:** In the words of the owner's brief, "a typed link from one node to another".
- **Concept mapping:** a relationship in the graph is no node and carries no key. Its type and the keys of its two ends name it. A record of a relationship is a different thing: an element of `39998:<SBA>:relationship` that names a type and two ends. Few relationships have a record. The concept relationship counted 22 elements on the owner's instance, all for one relationship type, and none of the 22 held a JSON document.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | type | ref:Relationship type | yes | |
  | from | ref:Node | yes | |
  | to | ref:Node | yes | |
  | values of its own | named values | no | Few relationships carry any. |
  | record | ref:Word | no | See below. |
- **A relationship and its record** (answer 16). A word is the record of a relationship when it names the same type and the same two ends. A relationship's page links to its record when one exists. This answers the draft product document's question 15.

### Relationship type
- **Description:** A kind of relationship, such as HAS_ELEMENT or ENUMERATES.
- **Concept mapping:** `39998:<SBA>:relationship-type`. Firmware defines 14, and the owner's instance held 19. The graph also holds relationships whose type no element of this concept declares.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | name | text | yes | |
  | the form the graph stores | text | yes | The word in capitals, as in the owner's brief: ENUMERATES. |
  | description | text | no | |

### Graph
- **Description:** In the words of the owner's brief, "a named part of the whole graph". In the graph, it is a word whose JSON lists nodes, relationship types, relationships and the graphs it imports.
- **Concept mapping:** `39998:<SBA>:graph`. The kinds are the four elements of `39998:<SBA>:graph-type`: concept graph, core nodes graph, property tree graph and tapestry.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | name | text | yes | |
  | kind | one of the brief's four | yes | Tapestry, brain, one concept's own graph, and other. Decision 8 files the instance's kinds under them: a concept graph is one concept's own graph, and the other two are other. No brain exists. |
  | nodes it lists | refs:Node | yes | |
  | relationship types it lists | refs:Relationship type | yes | The list can be empty. |
  | relationships it lists | refs:Relationship | yes | The list can be empty. |
  | graphs it imports | refs:Graph | no | |
- **The whole graph** is everything the instance's graph holds. It is no node.
- Every concept has three graphs of its own.

### Tapestry
- **Description:** In the words of the owner's brief, "a group of concepts woven together". A tapestry is a graph of the kind tapestry.
- **Concept mapping:** `39998:<SBA>:tapestry`. The owner's instance held seven.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | name, title, description | text | name: yes | |
  | member concepts | refs:Concept | yes | |
  | integrations | refs:Relationship | no | |
- **What makes a concept a member.** The tapestry's own JSON lists it, and imports that concept's concept graph. The graph holds no relationship between a tapestry and its member concepts. So a tapestry's list can name a concept that this graph does not hold. That last sentence is the product team's inference. This answers the first part of open question 15.
- **What a chosen tapestry holds** (decision 6, and answers 14 and 15): the nodes and relationships its own JSON lists, and what each member concept holds (see Concept). Decision 6 stays true: member concepts, their sets and properties, and every element of those concepts. The answers add each member concept's other core nodes and the relationships the lists name. No list names a tag node, so a tapestry holds none.
- **A list and the graph can differ.** A graph node's JSON holds lists that the product wrote at one time, and the graph can change after. On the owner's instance the tapestry bot team lists six concept headers and five supersets. What a reader sees when a list names a node the graph does not hold goes to Experience Design. Which one the Explorer follows when a list and the graph differ on a property waits for the owner.
- **Integration.** A relationship that a tapestry lists between nodes of its concepts. No concept is named integration. The product's documents name three sorts. A property takes its values from a concept. A set of one concept sits inside a set of another. One concept's header is an element of another. One relationship can be listed by more than one tapestry: two were on the owner's instance. So an integration belongs to the graph, and each tapestry only lists it.

### Link by key
- **Description:** A pointer from a word to a node in the same graph, written as `tapestry:` followed by the node's key. The owner accepted the decision record for it on 2026-11-18. The owner raised the same idea in the owner's one real case, the building of the Physics tapestry.
- **Concept mapping:** none. A link is a value inside a word's JSON.
- **Two forms.**
  - **In text.** A link in the text of a word. It has words of its own.
  - **As a value.** Where a property takes its values from a concept, the product's rule asks each value of that field to be a link to one element of the concept. A field can still hold a value that is no link, for one of three causes. The value was there before the property was joined to the concept. An older part of the product, or an import, wrote it. Or the instance's owner or an admin let the write through. Firmware's five cases hold plain values and no links.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | target | ref:Node, by key | yes | |
  | words | text | in text only | |
- A key never changes. A link still finds a node after the node moves to another concept.
- **Answer 7:** the first version follows these links. A link as a value shows the name of the node it points at, and a click opens that node. A link whose target is gone shows as plain text. Making a link is a change, and stays in Phase 2.
- **A link in text** (answer 12). The text reads as its writer wrote it, and the link's own words are the link. Pointing at the link shows the target's name. This follows the decision record of 2026-11-18. The option the owner chose for answer 7 showed the target's name, and answer 12 replaces it for a link in text.

### Stored JSON
- **Description:** The three places that can hold a word's JSON (answer 9).
  | Place | Where it is | What it is for | The owner's instance |
  |---|---|---|---|
  | the json tag node | In the graph: a tag node joined to the word. | It holds the word's JSON today. | 2,985 nodes had one. |
  | tapestryValue | A Neo4j property on the node itself. | The decision record of 2026-12-01 names a node's own content tapestryValue and keeps it in this property when it is small. A large one goes to the Tapestry LMDB, and a node the graph describes in full has none. Engineering has not built that. | It held a name on 2,419 nodes, the same as the node's name on each. It held no JSON. |
  | the Tapestry JSON | In the Tapestry LMDB, a store beside the graph, under the node's key. | A copy the product builds from the word's JSON. Building adds graphContext and other worked-out parts. | No node had one. |
- **Concept mapping:** none.
- **What the Explorer says of each place** (the owner's brief, and answers 6 and 9): whether it holds anything, whether that is valid JSON, and a mark against each of the word's validation nodes.
- **What it says of the places together** (answers 6 and 10): for the places that hold JSON, whether they are strictly equal, and what differs when they are not.
- For the Tapestry JSON the product also knows when it was built and what built it.
- **Two facts the owner has not been asked about.**
  - A word can have more than one json tag node. Eight nodes on the owner's instance had two, identical in each case.
  - For another author's word, or one of firmware's, the instance keeps its own changes in a separate part on the node. The product's newer reads lay that part over the JSON, and its older reads leave it out. Three nodes on the owner's instance had such a part. It is a fourth holder of content.

### Tag node
- **Description:** One piece of a node's record, kept as a small node of its own and joined to the node it belongs to.
- **Concept mapping:** none. No concept reaches a tag node. Firmware's concept tag is a different thing.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | type | text | yes | The tag node of type json holds the node's JSON. |
  | values | text list | yes | |
  | the node it belongs to | ref:Node | yes | One. |
- A tag node is a node that is not a word. It has a key of its own. When the product imports a word's signed record again, it makes the word's tag nodes anew with new keys, and the word keeps its key.
- **Answer 4:** tag nodes are rows of the Nodes table.

### Change entry
- **Description:** The record of one change that a graph operation made.
- **Concept mapping:** none. A change entry belongs to no concept and no relationship joins it to anything.
- **Attributes:**
  | Attribute | Type | Required | Notes |
  |---|---|---|---|
  | when | date and time | yes | |
  | who | owner, admin or a caller on the machine itself, with a public key for an owner or an admin | yes | The graph records which person made a change here and nowhere else. A change by a caller on the machine itself records no person. The owner's instance held none. |
  | operation | text | yes | |
  | keys it touched | refs:Node, by key | yes | |
  | what changed | list | yes | |
- A change entry is a node that is not a word.
- **Answer 4:** in the first version a change entry is a row of the Nodes table and opens as a node that is not a word. The list of what was added or changed lately stays in Phase 3.

## Worked out when read

The Explorer stores none of these. It works each out from the entities above when a reader opens a page. A Tapestry JSON keeps its own dated copy of two of them: the concepts the word is an element of, and a result for each JSON Schema. The Explorer works its own out.

### Element
- **Description:** In the words of the owner's brief, an element is one of "the words that belong to" a concept. A word is an element of each concept whose class thread reaches it.
- **Concept mapping:** no concept is named element. Firmware defines `39998:<SBA>:class-thread`, and it has no elements.
- **The graph decides** (answer 1). The Explorer reads membership from the graph alone. A word's word types can disagree with it (see Word).
- **Several concepts.** A word becomes an element of several concepts in two ways. One concept sits under another. Or sets of two concepts each hold the word directly.
- **The concept word.** It reaches a word only where the graph joins them. On the owner's instance the concept list counted 1,128 elements for it, out of about 3,000 words. Sets, properties, graphs, relationship types and concept headers are among the 1,128. That count stops five levels down and leaves out nodes without one of two labels, so it counts short. Rover, an element of firmware's concept dog, is outside the concept word. So is an element of a concept the owner made. The owner plans to bring every concept of words under the concept word (answer 1).
- **The owner's test.** The owner names it: "The ability to identify, diagnose, and fix this problem". Identifying and diagnosing are reading. The fix is a change, and belongs to Phase 2.

### Validation result
- **Description:** For one word and one of its validation nodes: pass, fail or could not be checked, with the reason (answer 3).
- **Concept mapping:** none.
- **Rules** (answers 2, 3 and 5):
  1. The Explorer reads the JSON Schema strictly. A part the JSON Schema requires and the word lacks is a fail.
  2. Where the JSON Schema asks for a part that only building adds, the Explorer looks for it in the Tapestry JSON. Today that part is graphContext. With no Tapestry JSON the word fails, and the reason says the word has not been built. A word whose Tapestry JSON is gone has none, so it fails with the same reason, though its node carries the date of a build (see States and lifecycle). The product has no check that says a copy is behind. So a pass can rest on a Tapestry JSON built before the word's last change.
  3. The Explorer judges everything else on the word's JSON in the graph. Today the json tag node holds it.
  4. Could not be checked covers three cases: the word holds no JSON document, its JSON cannot be read, or the JSON Schema cannot be used. Rule 4 comes before rule 2. A word with no JSON document shows could not be checked.
  5. Every fail carries a reason: the part, and what is wrong with it.
- **Two points are open, and the owner has not been asked.** Which place rule 3 reads once tapestryValue holds JSON. Whether the Explorer lays the instance's own part over the JSON before it judges (see Stored JSON).
- **In Advanced** each stored place gets its own marks (answer 6). The Explorer judges what that place holds by rule 1 and looks in no other place, so rules 2 and 3 do not apply there. Rule 4 still applies: a place that holds nothing, or something that is no JSON, gets could not be checked. That last sentence is the product team's reading of answer 6, and the owner has not confirmed it.
- **A concept's list of failing words** gives each word the mark its own page gives for that concept, by rules 1 to 5. Whether the list also names the words that could not be checked goes to Experience Design.
- **When.** The Explorer works a result out when the reader opens a word's page or a concept's list of failing words, and keeps none. This is the product team's call, from the product's rule that a view is worked out when read. The owner confirmed it on 2026-12-11 (PRD D57). Answer 3 closes the marks half of the draft product document's question 10.
- **On the owner's instance today.** No word has a Tapestry JSON. So every word that the graph joins to the concept word and that holds JSON fails that concept's JSON Schema, and one reason says it has not been built. A word joined to it that holds no JSON document could not be checked. The 22 records of a relationship are such words. The JSON Schema this instance holds for the concept word is older than firmware's. It also fails each word that holds JSON for a second reason, on the word's word types, and building does not clear that one. A reinstall of firmware by the instance's owner does.
- **A second kind of finding.** A value of a field that takes its values from a concept can be no link. A link used as a value can name nothing, or name a node outside the concept the values come from. One graph rule covers all three, and the product already reports them. The owner's instance holds six of firmware's twelve graph rules as elements, and this rule is absent from the six. It judges whether a value names an element from the instance owner's point of view. The Explorer reads from everyone's (see Point of view). So the two can differ for a value that names another author's element. Whether the Explorer shows these findings with the marks goes to Experience Design.

### Rendering tier
- **Description:** How a page lays a word out. The owner's brief: Tier 1, generic, "Works for every word". Tier 2, schema-driven, "Used when the word has a schema and passes it". Tier 3, custom: "None exist yet."
- **Concept mapping:** firmware has none. The owner's instance holds the owner's own concept rendering tier, with three elements.
- A word seen from a concept is in Tier 2 when it passes that concept's JSON Schema, and in Tier 1 otherwise.

### Count
- **Description:** The numbers of sets, properties and elements of a concept. Each equals the rows it stands for: every set including the superset, every property including the primary property, and every element reached through the concept's sets, each counted once (decision 7).
- **Concept mapping:** none.
- Today's concept list counts differently in three ways. It counts one property for every concept. It stops five levels down. It counts only some kinds of node as elements. The first version needs counts that follow decision 7.
- The graph picker, where a reader chooses the graph in view, also counts the graphs of each kind.

### What the graph in view holds
- **Description:** The nodes a reader's lists, counts and search draw on, for the graph in view.
- **Concept mapping:** none.
- **The whole graph:** every node (answer 4).
- **One tapestry:** what the tapestry holds (see Tapestry; decision 6, and answers 14 and 15). A reader's lists, counts and search draw on those nodes and relationships. No tag node is among them.

### Search result
- **Description:** A node that search found, the part of it where the term was found (its name, its description or a field), and the passage. The scope document sets what search matches.
- **Concept mapping:** none.

### Join between two concepts
- **Description:** What the picture of a graph draws between two concepts (answer 17). One line joins two concepts when a property of one takes its values from the other, or when a set of one sits inside a set of the other. A click on the line names the property or the set.
- **Concept mapping:** none. Each join rests on a relationship the graph holds: ENUMERATES for the first sort, IS_A_SUPERSET_OF for the second.
- The picture keeps to the nodes the owner's brief names: concept headers and their supersets. This answers the draft product document's question 8.
- The product's documents name a third sort of integration, where one concept's header is an element of another concept. The option the owner chose does not name it. Whether it draws a line goes to Experience Design.

### Plain sentence
- **Description:** A sentence that says in plain words what a relationship or a JSON Schema means (answer 18). The Explorer builds one from the relationship type or the JSON Schema where a simple rule gives a true sentence. Elsewhere it shows none.
- **Concept mapping:** none.
- Which rules the first version carries goes to Experience Design. This answers the draft product document's question 26.

## A reader's visit

These belong to one reader's visit. Nothing stores them, and none has a concept. Each screen's address carries all but the last (decision 9).

- **Graph in view.** The whole graph or one tapestry.
- **The concept a word is seen from.** The owner's brief calls this the embedding. It is one of the concepts the word is an element of (answer 1). A word opened with no route is seen from a concept the graph joins it to. A node that no concept reaches is seen from no concept. A header, a set or an item among them opens as a word with no validation node. The others open as nodes that are not words (see Word).
- **Concept, view, node and Advanced.** The concept and the table or page the reader has open, the node on it, and whether Advanced is open.
- **Route.** The way the reader came, shown as a trail (decision 9).
- **Point of view.** The product's newer reads answer from a point of view. From the instance owner's, a node counts when it is the instance's own or when that owner's web of trust scores its author above a cutoff. From everyone's, every node counts. Decision 3 shows everything the graph holds, so the Explorer reads from everyone's. That is the product team's reading of decision 3. On the owner's instance the other point of view would leave out the 16 nodes by other authors. The address does not carry the point of view. The Explorer reads from everyone's on every visit.

## Relationships

Named and directional. The word in capitals is the relationship type the graph stores, where there is one.

- Instance **has as owner** Person. Instance **has as admin** Person.
- Node **has** Tag node (HAS_TAG). The json tag node **holds the JSON of** its Word.
- Node **is recorded as written by** an author, named by public key: a Person or the Instance's assistant.
- Concept header **is the concept for** Superset (IS_THE_CONCEPT_FOR). Each of the other six core nodes **points to** the Concept header, by a relationship type named for its role.
- Set **holds** Set (IS_A_SUPERSET_OF). Set **has as element** Word (HAS_ELEMENT).
- Concept **sits under** Concept, when its superset sits inside a set of the other.
- Word **is an element of** Concept. Worked out from the three lines above.
- Property **is a property of** Property (IS_A_PROPERTY_OF). The primary property **is a property of** the JSON Schema.
- JSON Schema **is the validation node for** Concept. Word **is checked against** Validation node. Worked out.
- Superset **gives its elements as values to** Property (ENUMERATES). The superset is the one of the concept the values come from, so a Property takes its values from a Concept. See below.
- Relationship **is of** Relationship type. Relationship **runs from** Node **to** Node.
- Graph **lists** Node. Graph **lists** Relationship type. Graph **lists** Relationship. Graph **imports** Graph.
- Tapestry **is a** Graph. Tapestry **lists** Concept. Tapestry **lists** Relationship, as an integration.
- Concept **joins** Concept, where the picture of a graph draws a line (answer 17). Worked out.
- Word **records** Relationship, for a record of a relationship.
- Word **holds** Link by key. Link by key **names** Node.
- Change entry **names** the keys it touched. No relationship in the graph joins them.

**ENUMERATES, as the graph holds it.** The draft product document's question 9 asked where it starts. These facts answer it for reading.

- A graph operation writes it from the superset of the concept the values come from, to the property. So a property takes its values from a whole concept. The operation refuses an ordinary set as the source. The product's reads also recognise one that starts at an ordinary set, which an older part of the product could make. The product team saw none on the owner's instance. The owner's brief speaks of "selecting from an existing Set". Whether a property may draw from an ordinary set is a question for Phase 2, where connecting one belongs.
- Firmware writes a second shape for five of its own cases. It runs from a superset to a concept's JSON Schema, with no property between. The graph operations do not read it. An older part of the product copies the source's elements into the JSON Schema as a fixed list, and the list falls behind. On the owner's instance the JSON Schema for relationship lists 14 relationship types where 19 exist. The engineering record lists the two shapes as open.
- The first version shows each as the graph holds it. This is the product team's call, and the owner confirmed it on 2026-12-11 (PRD D57).

## States and lifecycle

The first version changes nothing in the graph, so no state of the graph below changes through the Explorer. A reader sees each state. The last line is the reader's own choice, and the reader changes it.

- **Validation result:** pass | fail | could not be checked. Worked out.
- **A word seen from a concept:** Tier 2 | Tier 1. Worked out.
- **Each stored place:** holds JSON | holds something that is no JSON | holds nothing.
- **The Tapestry JSON of a word:** not built → built → gone. A later change to the word leaves the copy behind, and nothing rebuilds it until the product builds the word again. A new build starts from the earlier copy and can keep old content. The store sits inside the instance's container, on no volume and in no backup. Each time the container is made again, the instance loses every copy, and the graph keeps the date of each build. On the owner's instance 610 nodes carry the date of a build and the store holds no copy. The product has no check that says a copy is behind. A reader sees a difference either way: every copy the product builds differs from the word's JSON by the parts building adds. The two documents alone do not say that a copy is behind.
- **Stored places together:** nothing to compare, when fewer than two places hold JSON | strictly equal | different (answer 10). On the owner's instance only the json tag node held JSON. The owner's brief names the first state "one copy missing".
- **Link in text:** names a node | names nothing, and shows as plain text.
- **A value of a field that takes its values from a concept,** read from everyone's point of view: is a link to an element of the source concept | is a link to a node outside it | is a link that names nothing | is no link.
- **A concept and the concept word:** under it | outside it. The owner plans to bring every concept of words under it (answer 1).
- **A reader's visit:** whole graph ⇄ one tapestry.

## New vs. existing (Tapestry products)

- **Maps to existing concepts:** Word, Concept (through its header), the eight core nodes, Set, Property, Validation node (JSON Schema), Relationship (its record), Relationship type, Graph and its four kinds, Tapestry, graph rule and class thread. The owner's instance adds the owner's own concepts rendering tier and validation method.
- **In the graph, with no concept:** Node, Person node, Tag node, Change entry, placeholder, a relationship as the graph holds it, Link by key, the json tag node and tapestryValue.
- **Beside the graph, with no concept:** the Tapestry JSON.
- **Outside the graph:** Instance.
- **Named by the product, with no concept:** element, integration.
- **Genuinely new:** nothing. The first version of the Explorer adds no concept and writes nothing. Its new things are worked out or belong to a reader's visit: validation result as shown, rendering tier as shown, count, what the graph in view holds, search result, join between two concepts, plain sentence, point of view, graph in view, the concept a word is seen from, route.
- **Named, deferred, not modeled:**
  - every change to the graph, and who may make each (Phase 2);
  - the list of what was added or changed lately (Phase 3);
  - whether a word was ever published (Phase 4);
  - showing a tapestry to other people (Phase 4);
  - a signed record of any kind. The owner's brief puts nostr events and relays out of scope, and the scope document gives them no phase;
  - a brain, and what its "stricter rules" are (Phase 5; open question 6);
  - choosing one concept's own graph, or a graph of kind other, as the graph in view (Phase 5);
  - a Tier 3 view (Phase 5);
  - the score cards that the trust pipeline keeps on the shared deployments (Phase 6, if the owner decides so; the owner's instance holds none);
  - a node whose content is a file, such as an image. The owner's brief gives an image as a node that is not a word, and answer 1 names the concept for images as one whose elements are not words. Firmware puts the image concept's superset under the concept word's today. Firmware's image concept describes an image by its path, and it has no elements. What replaces it is open with the owner in the engineering record. This is the draft product document's question 13;
  - the states the decision record of 2026-12-01 gives a node, which say which copy of a field counts. Engineering has not built them.

## What this changes in the earlier documents

- **The owner's brief.** Three of its sentences give way to answer 1: that every word is an element of the concept word, that the switch offers word for Spot, and that a word opened from the Nodes table starts embedded in word. Others give way elsewhere. Its "marked pass or fail" becomes three marks (answer 3). Its "held in two places" becomes three places, and "whether the two match" becomes strictly equal or different (answers 9 and 10). The brief says all the nodes on the owner's instance are words, "to the best of my understanding". 26,286 of its 29,320 nodes are tag nodes, change entries and person nodes, and none of them is a word. One more sentence gives way to answer 11: that a word is a node that carries a JSON document. By answer 11 a word is a node whose data is expected to be JSON, and such a node can hold none.
- **The scope document, in scope.**
  - The Nodes table lists every node (answer 4). The draft product document's question 12 is closed on that point. What a row opens stays with Experience Design.
  - A word's page marks each validation node pass, fail or could not be checked (answer 3).
  - A concept's list of failing words follows the same rules as a word's page.
  - Advanced shows three places where the scope document says two copies. Each place gets marks, and "whether the two match" becomes strictly equal or different (answers 6, 9 and 10).
  - The switch offers the concepts the graph joins a word to (answer 1). That closes the draft product document's question 11 on its main point.
- **The scope document, deferred.** Following the links a word already holds moves into the first version (answer 7). Making a link stays in Phase 2.
- **The draft product document's question 24.** As drawn, a word reached by search opened as an element of the concept word and failed. Under answer 1 a word such as Rover opens seen from dog. The fail remains for the words that the graph joins to the concept word and that hold JSON. A word joined to it that holds no JSON document shows could not be checked (rule 4). Building a word clears the missing built part (answers 2 and 5). On the owner's instance each word that holds JSON also fails for a second reason: the instance's older JSON Schema for the concept word holds conditions that no word meets. That reason clears when the instance's owner reinstalls firmware. On the owner's instance no element of the Physics tapestry's three concepts is joined to the concept word, by the product team's reading of the saved data. The tapestry's concept headers, sets and properties are joined to it, and each that holds JSON shows a fail against the concept word. This bears on success metric 4 of the scope document.
- **The profiles and the paths.** Where they say pass or fail, read three marks. Where they say stored copies, read three places. The Builder's path says a difference between the copies "is no sign of a fault". Under answer 10 the Explorer shows every difference and leaves the judgment to the reader.
- **Open question 7** (what a word is): answer 11 closes it. How the Explorer tells what a node's data is expected to be is the product team's reading under Word, and waits for the owner.
- **Decision 3** (lists show everything the graph holds): the Concepts table lists the six concept headers by other authors (answer 13).
- **Decision 6** (what a chosen tapestry holds): answers 14 and 15 give the rule, and the same rule gives what one concept holds. Decision 6 stays true under it.
- **The draft product document's questions 8, 15 and 26:** answers 17, 16 and 18 close them.
- **Open question 9** (who wrote a word): its first part is closed by answer 8. Its second part stays in Phase 2.
- **Open question 12** (the stored copies): answers 6, 9 and 10 answer its reading part for the three places the owner named. The two facts under Stored JSON that the owner has not been asked about stay open. Its editing part stays in Phase 2.
- **Open question 15:** what makes a concept a member of a tapestry is answered above, under Tapestry.
- **The draft product document's section 6.** This document replaces it when the product document is assembled again. Three statements of the draft product document are wrong. Section 5.17 captions the word's JSON in the graph "Neo4j property". Section 6 says an integration belongs to one tapestry. Section 7.6 says the tiers have no matching concept, and the owner's instance holds the owner's own concept rendering tier.

## Where the owner's instance stands today

The owner asked, of the three places: "Which means we have a lot to fix, doesn't it?" It does. These are the gaps on the owner's instance today. The first version repairs none of them in the graph. Its own counts follow decision 7, so a reader never sees today's counts there. Whether Advanced shows a second json tag node waits for the owner.

The instance's owner closes some of them today, outside the Explorer. A reinstall of firmware replaces the older JSON Schema for the concept word, brings the missing graph rules and gives firmware's own nodes their word types. Its last pass builds a Tapestry JSON for the nodes with one of seven labels, and a button on the Dashboard does the same. The product's repair gives the instance's own nodes the word types they lack. Bringing the owner's concepts under the concept word is a change, and belongs to Phase 2 (see Element). The rest wait on engineering, or on a change to the graph that the first version does not make.

- tapestryValue holds a name where the plan puts a node's content.
- The Tapestry LMDB holds no copy for any node. 610 nodes carry the date of a build.
- The concept list counts 1,128 elements for the concept word, out of about 3,000 words. That count stops five levels down and leaves out nodes without one of two labels, so it counts short. No concept the owner made sits under the concept word. Firmware's own dog sits outside it too.
- The JSON Schema the instance holds for the concept word is older than firmware's. A reinstall of firmware by the instance's owner replaces it. Until then every word that the graph joins to the concept word and that holds JSON fails it, built or unbuilt. The instance also holds elements for six of firmware's twelve graph rules. The rule on values that come from a concept (see Validation result) has no element there.
- The concept dog has no property node under its primary property, and its JSON Schema names fields. The saved data shows this for dog alone.
- 46 nodes among the parts of concepts and their elements hold no JSON document, records of relationships among them.
- Twelve headers, sets and items are reached by no concept, four supersets among them.
- Eight nodes have two json tag nodes.
- A word's word types and the graph disagree on some words. The engineering record says a check of 2026-12-06 found 88 of 2,731.
- Today's concept list counts differently from decision 7, and lists six concepts twice.
- ENUMERATES has two shapes, and the fixed list in the JSON Schema for relationship has fallen behind.

## Where an answer differs from an accepted engineering decision

The owner accepted two decision records on 2026-12-01 and 2026-12-04, on where a node's content lives and on what a word is. Told of them on 2026-12-08, the owner wrote: "I don't know what the team decided on 1 and 4 December." The product team then named the two records for the owner. In those records a word's own JSON is its tapestryValue, and the built copy is its tapestryCache. This document calls the second the Tapestry JSON. The owner's answers differ from the records, or go past them, on six points. The product team brings each to engineering, and the owner decides.

- **What a word is.** The record of 2026-12-04 says: "A node is a Word, if and only if its validation node is a JSON Schema." By it a node that no concept reaches is no word. Answer 11 defines a word by what its data is expected to be. The two agree for every node a concept reaches. By the product team's reading of answer 11, a header, a set or an item that no concept reaches is a word. There the two differ. On 2026-12-10 the owner followed the record: such a node is not a word (PRD D53).
- **Strict reading.** The record of 2026-12-01 holds a line that the drafters proposed and the owner accepted. It says a word's own JSON is judged with the parts worked out from the graph set aside. The record of 2026-12-04 says the built copy fits the JSON Schema in full. The product's check on a write sets the missing part aside and answers waiting. Its list of the words that do not fit a concept sets it aside too. Answer 5 follows the records: the Explorer looks for the built part in the Tapestry JSON and judges the rest on the word's JSON in the graph. Two things differ. Answers 2 and 5 mark a word with no Tapestry JSON fail, where the write check answers waiting. In Advanced, under answer 6, each stored place is marked against the same JSON Schemas with nothing set aside. The record of 2026-12-01 quotes the owner: "In principle, the validation node should have full authority over the format not only of tapestryValue but also of tapestryCache." On 2026-12-11 the owner kept answers 2, 5 and 6, and chose that the product's tools keep the records' reading. So the Explorer and the tools give different marks for a word that has not been built, by design (PRD D54).
- **Three places.** The records' model names two things, tapestryValue and tapestryCache, and the record of 2026-12-01 quotes the owner: "tapestryValue for what's in neo4j, tapestryCache for what's in LMDB". The same record says almost none of its model is built, and that today "A Word's content is in its `json` tag". Answer 9 shows all three places. The record also puts a large tapestryValue in the Tapestry LMDB, in a part of the store for values kept nowhere else. Engineering has not built that part. Once it exists, the Tapestry LMDB holds more than built copies. On 2026-12-11 the owner kept answer 9's three places (PRD D55).
- **Strictly equal.** The record of 2026-12-01 says a word's own JSON is its built copy without the parts worked out from the graph. It quotes the owner's deck: the two "are not necessarily identical". Answer 10 calls two places equivalent only when they are identical. So once a word is built, Advanced shows a difference that the record expects. On 2026-12-11 the owner left the point to story 18's architecture, with engineering, and answer 10 stands until then (PRD D55).
- **One JSON Schema or two.** The record of 2026-12-01 decides "One schema, two documents". One JSON Schema describes the built copy. The word's own JSON is judged against it with the parts worked out from the graph set aside. Answer 6 says of the same point: "This part is not decided yet." For now the owner expects both copies to validate against the same validation nodes. On 2026-12-11 the owner kept the same validation nodes for every place, judged whole, and no place gets a JSON Schema of its own (PRD D55).
- **Every concept of words under the concept word.** Answer 1 states a plan. The records leave open where the superset of a concept whose elements are not words sits. Answer 1 gives the owner's view on that too.

## Waiting for the owner

The product team made these calls, or found these points, and the owner had not confirmed them when this document was written. The text above marks each where it stands. On 2026-12-11 the owner confirmed four of them at the review of the canvas: how the Explorer tells a word, that a result is kept nowhere, that a person shows no name, and that each shape of ENUMERATES shows as the graph holds it (PRD D57).

- How the Explorer tells what a node's data is expected to be: the product team's reading of answer 11, under Word.
- A validation result is worked out when read, and the Explorer keeps none (the draft product document's question 10, its first half).
- Answers 6 and 10, given for two copies, apply to the three places: the owner confirmed this on 2026-12-11 (PRD D55). A place that holds nothing, or something that is no JSON, gets could not be checked: still the product team's call.
- Which place rule 3 reads once tapestryValue holds JSON, and whether the Explorer lays the instance's own part over the JSON before it judges.
- The two facts under Stored JSON. For a word with two json tag nodes: whether Advanced shows both, and what the Explorer reads when the two differ. For the instance's own part: whether Advanced shows it as a fourth holder of content.
- The first version shows no name for a person.
- Each shape of ENUMERATES shows as the graph holds it (the draft product document's question 9).
- Which one the Explorer follows when a list in a graph node and the graph differ on a property: the list names a property the graph does not join, or the graph joins one the list does not name (answer 14).
- The six points where an answer differs from an accepted decision record, in the section above. Answer 6 leaves one of them open in the owner's own words. The product team brings each to engineering, and the owner decides.

## Carried to Experience Design

- How Advanced lays out three places, each with what it holds, whether that is valid JSON and its marks, which places it compares, and what it shows when nothing can be compared.
- How a reader finds and diagnoses the concepts that sit outside the concept word, the first two parts of the test in answer 1.
- What a mark of fail with the reason not built tells a reader who cannot build the word, and what the reason says when the node carries the date of a build.
- Whether the second kind of finding shows with the marks on a word's page (see Validation result).
- Whether a concept's list of failing words also names the words that could not be checked.
- Which concept a word opens seen from when several reach it and the reader has no route.
- How the Nodes table carries 29,320 rows, two in three of them tag nodes. What the filter by label starts on, and what a row shows for a node with no name.
- What the page for a node that is not a word shows for a tag node, a change entry, a person node and a placeholder. What Advanced shows for each.
- What the page of a word with no validation node shows: a header, a set or an item that no concept reaches (answer 11). Settled 2026-12-10: such a node is not a word, and opens as a node outside every concept (PRD D53). What the page of a concept header says when this graph holds no superset for it (answer 13).
- How a link by key shows. For a link as a value: the name of its target, and a value that names a node outside its source or is no link. For a link in text: the link's own words, and the target's name when the reader points at the link (answer 12). For both: the plain text of a link whose target is gone.
- How a concept's properties show when its JSON Schema names fields that have no property node.
- How each shape of ENUMERATES shows.
- What a tapestry shows for a listed concept, or another listed node, that the graph does not hold.
- How a relationship's page shows the link to its record (answer 16).
- Which of a concept's relationships its Relationships table shows first (answers 14 and 15).
- How the picture of a graph draws a join between two concepts, and whether the third sort of integration draws a line (answer 17).
- Which plain sentences the first version builds by rule (answer 18).
- How Advanced shows a word with two json tag nodes, or with a part of the instance's own, once the owner has answered.
- The labels for all of the above (open question 5).
- The draft product document's questions 8, 14 and 26, and the second half of its question 12, as the scope document assigns them.
