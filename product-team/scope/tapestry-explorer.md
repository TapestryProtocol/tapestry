# Scope: Tapestry Explorer

**Slug:** tapestry-explorer
**Date:** 2026-12-08
**Manager phase:** Scope & Prioritization (Phase 3)
**Grounded in:** the discovery brief, the three user profiles and their three paths, the owner's design brief, and the owner's eleven answers of 2026-12-08 on the first version. The product team keeps the owner's brief and answers outside the repository.

In this document "the owner" is the person who asked for the Explorer. "An instance's owner" is whoever runs a given Tapestry instance. A "word" is a node that carries a JSON document. A "tapestry" is a group of concepts woven together. A node's "key" is the identifier every node carries. "Decision 4" means decision 4 of the discovery brief, and "open question 10" means its open question 10. "First version" stands for what the template calls the MVP. In the roadmap, Phase 2 to Phase 6 are stages of the product. The header's "Phase 3" is this step of the product team's own work. "As drawn" refers to round 2 of the design canvas, which the owner has not yet reviewed. "The draft product document" is the earlier draft of the product document, whose open questions are numbered.

## Features extracted

Every feature the three paths imply, flat. The last five come from the owner's brief or from decision 10, and no path names them.

- Opening the Explorer from the account menu of the person's own instance
- A refusal for anyone who is neither the instance's owner nor one of its admins
- Knowing whose instance one is reading
- Choosing the whole graph or one tapestry, with every list and count following the choice
- A list of every concept, with counts that equal the rows they stand for
- Finding a concept or a word by a term in its name
- Finding a concept or a word by a term in its description
- Opening a node from its key
- Reading one concept: its sets, properties, elements and core nodes
- Taking in a concept's parts together, as a picture
- Taking in a graph's concepts together, as a picture
- Following a thing to its sets, its neighbouring elements and the concepts a property draws its values from
- Reading one word as a thing with named parts, in plain words
- Each validation node of a word marked pass or fail, with the reason for a fail in plain words
- Seeing which words of a concept fail, without opening each
- Seeing a word from each concept it belongs to
- Technical detail one step away: the raw properties, the key and the stored copies of the JSON
- A route shown on screen, and a link that opens the same place with the same route
- Reaching what an agent or a tool made or changed
- A list of what was added or changed lately
- Editing a word's stored JSON, and learning what the edit changes when the word is another author's
- Placing a new idea in a concept
- Moving an idea from one concept to another
- Making a concept, making a tapestry and changing a tapestry's members
- The owner's hyperlink idea ("create hyperlinks (tapestry:<tapestryKey>)")
- Showing a tapestry to other people, and teaching from one
- Labels that a person new to the model's terms can follow
- A list of every node with its labels
- A page for one relationship
- A page for a node that is not a word
- Sorting, filtering and paging on the tables
- Designed states for loading, failure and nothing to show

## MVP boundary

**Theme: "Read the graph."** The first version only reads. A person opens their own graph, finds any concept or word, reads it in plain words and follows how it connects. The first version changes nothing in the graph. It serves the two main profiles: the Builder Checking the Graph and the Owner Organizing Their Graph.

The owner drew this line on 2026-12-08, in three answers.

- **The first version stays reading.** The owner's one real case is about a structure that keeps changing. The product team asked whether the earlier decision still stands, and the owner chose "Reading first, moves next".
- **The edit of a word's stored JSON leaves the first version.** The owner chose "Move it to the second phase". This changes decision 4, which kept that one edit.
- **Everything the owner's brief lists for reading stays.** The product team named three parts that could wait: the pictures, the Nodes table and the page for one relationship. The owner chose "Nothing: all of it is in".

### In scope (must ship)

- [ ] One new entry in the account menu opens the Explorer for an instance's owner and its admins. Anyone else gets a refusal (decisions 2 and 11).
- [ ] The graph picker. A reader chooses the whole graph or one tapestry. The picker also lists the other kinds, with brain at a count of 0, and a reader cannot choose them yet (decisions 5, 6 and 8).
- [ ] The Concepts table: each concept's name and its counts of sets, properties and elements, with the description on request. Each count equals the rows of its own table (decision 7). The table lists every concept the graph in view holds, whoever wrote it (decision 3).
- [ ] The Nodes table: the list of every node with its labels, with the description on request. Whether it leaves out tags, change records and other nodes that no concept reaches is not settled here (the draft product document's question 12).
- [ ] Sorting, filtering and paging on both tables, as the owner's brief asks.
- [ ] Search that finds a thing in the graph in view by a term in its name, in its description or in the values of its fields. A whole word matches, and so does part of a word as the reader types it ("phys" finds "physics", in the example of the option the owner chose). Each result says where the term was found (the owner's answer of 2026-12-08: "Parts of words too"). One limit of today's search stays unless the owner says otherwise. When a word's JSON was moved out of the graph into the store beside it, search finds that word by its name and description only. Keeping that limit is the product team's call, and the option put to the owner did not mention it.
- [ ] A person who has a node's key can open that node's page, and a link made from the key alone opens it. An agent or a tool hands that link to a person and does not open the page itself. The first version also says what that link looks like, where an agent or a tool can read it (the product team's addition, which the owner has not confirmed).
- [ ] One concept: an overview, a table each for its elements, sets, properties, core nodes and relationships, and the three pictures the owner's brief names.
- [ ] A reader sees which words of a concept fail that concept's JSON Schema, without opening each (the owner's answer of 2026-12-08: "Yes, first version"). The verdict a reader gets this way for a word matches the verdict on the word's own page for that concept.
- [ ] One set, one property and one relationship. A property's page says whether an ENUMERATES relationship is connected, and what it connects to.
- [ ] One word: its plain form in Tier 2 or Tier 1, with a quiet statement of which. The page marks each of its validation nodes pass or fail, and gives the reason for a fail. It also shows the word's relationships in and out, and leaves room for a Tier 3 view.
- [ ] Staying in context. A word opened from a concept stays inside that concept, and a switch shows it from any other concept it belongs to.
- [ ] A page for a node that is not a word.
- [ ] Advanced, for reading only: the node's Neo4j properties, its key and its stored JSON. For the stored JSON it says whether each copy exists, whether each is valid JSON and whether the two match.
- [ ] The picture of each graph that the owner's brief names: concept headers, their supersets and the relationships that join them directly.
- [ ] Every screen has its own address, and the address carries the route. A reader who arrives with no route sees a trail built from where the thing sits (decision 9).
- [ ] Labels that a person new to the model's terms can follow. This is the test the owner kept the third profile for: "would someone who has never met the terms get through each step?" Making it a must-ship line is the product team's call. Which terms the labels use is open question 5, for Experience Design.
- [ ] A reader can tell whose instance they are reading (step 5 of the Builder's path). This is the product team's addition, which the owner has not confirmed. How is for Experience Design.
- [ ] Designed states for loading, failure, nothing to show, a long description and a narrow window, in Light, Dark and System appearance (decision 10 and the owner's brief).

These lines, and the deferred lines below, use the words of the owner's brief unless a line names another source. Where one of the draft product document's open questions bears on a line, that question stays open, and the last section names who answers it. The layout the owner chose after round 1 stays with the canvas and Experience Design.

Six in-scope lines go beyond the owner's brief and the decisions of the discovery brief.

- **What search matches.** The owner's brief asks for search on both tables and gives no rule for what it matches. The owner's answer of 2026-12-08 sets that, and the line names it.
- **Opening a node from its key.** It follows from the owner's answer on reaching what an agent changed: "Links first, a list later". An agent can hand over a link only when the key it holds is enough to make one. The product team adds one need to that line: the first version says what the link looks like. Whether an agent or a tool then hands over its links depends on whoever runs it (see the second tradeoff).
- **Seeing which words of a concept fail.** The product team proposed it, and the owner accepted it on 2026-12-08. The owner expects teammates to use the Explorer for "Finding what's broken". As drawn, no list says which words fail, so a teammate does that one word at a time.
- **The reason for a fail.** It comes from the paths. The owner's brief asks only for the mark.
- **Labels a newcomer can follow.** The line names its source.
- **Knowing whose instance one is reading.** It comes from the Builder's path, and the owner has not confirmed it.

### Out of scope (deferred)

- Placing a new idea in a concept, and moving an idea from one concept to another → Phase 2, first
- Making a concept, making a tapestry, adding a concept to a tapestry and removing one, adding and removing an integration → Phase 2
- Deleting an ENUMERATES relationship, and connecting one by choosing a set → Phase 2
- Editing a word's stored JSON in Advanced → Phase 2, once the model for the two stored copies is built
- The other additions, deletions and edits that the owner's brief leaves to the designer → Phase 2
- The owner's hyperlink idea → Phase 2, as input to its design round. The owner called it "just one idea". It is apart from the address of a node's page, which is in the first version.
- Who may make each change → Phase 2. The owner decided one: an instance's owner and its admins may edit a word's stored JSON (decision 2). The owner has not decided the rest.
- Which words no edit touches (open question 11) → Phase 2, before its design round
- How a reader learns that an edit leaves another author's word as it is (open question 9, second part) → Phase 2
- What a person sees when the graph cannot be written → Phase 2
- A list of what was added or changed lately → Phase 3
- Showing a tapestry to other people and teaching from one, on a separate public page → Phase 4
- Saying whether a word was ever published → Phase 4
- Choosing one concept's own graph, or a graph of kind other, in the picker → Phase 5
- A graph of kind brain → Phase 5, after the owner says what its "stricter rules" are (open question 6)
- Tier 3 views → Phase 5. The owner's brief puts them out of scope and also says "Leave room for them", so the phase is the product team's proposal.
- Running on the shared deployments that have customers → Phase 6, only if the owner decides it runs there. Decision 13 keeps that open, and open question 1 puts it to the owner after the first version.
- Retiring today's Tapestries pages, and deciding whether the Concepts, Nodes and Reading Views pages follow → the phase named "Retire the older pages". The owner chose "Decide later" on 2026-12-08, so that phase has no place in the order yet.

The owner's brief also puts nostr events and relays, and sign-in, out of scope. It asks for no effort on phone layouts ("don't spend effort on phone layouts"). The product team gives these three no phase. Each comes back only through a new discovery.

## Phase roadmap

- **First version: "Read the graph."** Everything on the in-scope list.
- **Phase 2: "Change the graph."** It starts with placing and moving an idea, the part of the owner's real case that the owner put first. The other changes follow. The product team proposes the order of the deferred list for them, and the owner has not confirmed it. The phase needs a design round of its own first: the design canvas draws no screen for a change, apart from the JSON edit in Advanced.
- **Phase 3: "See what changed."** A list of what was added or changed lately.
- **Phase 4: "Show and teach."** A separate public page where a person shows a tapestry or teaches from one. The owner's answer of 2026-12-08 on where that happens: "Somewhere else, later". This phase also carries saying whether a word was ever published. It waits on open question 8, who may read a graph, which stays with the owner.
- **Phase 5: "More kinds of graph, and hand-built views."** Brain graphs, the other kinds in the picker, and Tier 3 views.
- **Phase 6: "Beyond one person's instance."** Shared deployments, if the owner decides so.
- **Retire the older pages.** No place in the order yet. The owner's answer of 2026-12-08: "Decide later". The product team brings the question back to the owner after the first version is in use.

The owner set the first version and the start of Phase 2. The order of Phases 3 to 6 is the product team's proposal, and the owner has not confirmed it.

**Today's pages in the meantime.** Nothing retires. The product team asked whether the open work that improves today's Tapestries pages goes on while engineering builds the Explorer. The owner chose "Fixes only": engineering fixes what breaks on those pages and adds nothing new. Open improvement work on them stops now. Asked next about the Concepts, Nodes and Reading Views pages, the owner chose "Tapestries pages only". Work on those three goes on as now.

At least two pieces of engineering work bear on "Fixes only".

- One open engineering book concerns the Tapestries pages: listing the tapestries an instance holds under another author's tapestry concept. Engineering filed its story as a bug and has merged its change, so the answer stops nothing there. Its review and close remain.
- One item on the engineering ledger has two parts. The owner's answer covers the first: moving the rest of the Tapestries pages' reads to the graph. It does not speak to the second: bringing signed records into the graph, the older tapestries that exist only as signed records among them. The Explorer shows only what the graph holds. The product team proposes that the second part goes on, and the owner has not confirmed it.

While today's Tapestries pages stay, a person makes a tapestry or changes its members there, or through an agent, until Phase 2. A visitor sees a tapestry there until Phase 4. A tapestry with no signed record does not open on those pages. Until Phase 4 no page opens such a tapestry as a tapestry for a visitor. An instance's owner and its admins open it in the Explorer. Today's other pages, and the product's routes that need no sign-in, still serve its node. So it is not private (open question 8).

## Success metrics

The owner chose all four on 2026-12-08. A person checks each one by looking at the product or by asking, and none needs instrumentation. The month in metric 1 is in the sign the owner chose. The product team added the month in metrics 2, 3 and 4, the day each month starts, who checks each metric and the number in metric 4. The owner has not confirmed them. The month runs from the day the first version is on the owner's instance. For metric 2 it runs from the day the first version is on that teammate's own instance. Nobody has measured how the owner or a teammate looks through a graph today, so none of the four has a baseline.

1. **The owner stops using the other places.** For one month the owner answers their questions about the graph in the Explorer, without opening the older pages or the database's own browser. The product team reads this as a test of looking. Making or changing something still happens elsewhere, and does not count against it. The owner reports at the end of the month.
2. **The team checks builds there.** Within the month each teammate uses the Explorer on their own instance after building or importing something, and says it answered the check. The owner asks each teammate.
3. **The numbers are right.** On the owner's instance, every count the Explorer shows equals the rows behind it, for every concept. The owner, or a teammate who is an admin on the owner's instance, compares each count in the Concepts table with the rows of that concept's own Sets, Properties and Elements tables. They do it on the first day and again at the end of the month.
4. **The owner can follow Physics.** The owner opens the Physics tapestry, finds any idea in it by a term they remember, and sees where it sits, without reading JSON. Within the month the owner tries this on five ideas of their own choosing. The metric needs the Physics tapestry to be in the graph: the first version cannot make one, and a tapestry that exists only as a signed record does not appear. On 2026-12-08 the graph on the owner's instance held a tapestry named physics. Read that day, its node carried no mark of a signed record. If none exists, today's Tapestries pages cannot open that tapestry.

## Tradeoffs

- **We gain a first version that cannot change the graph by cutting every change.** The graph is a person's definitive copy, and a version that only reads cannot damage it. It needs no design round for changes. Three questions go to Phase 2 with the changes. Which words does no edit touch (open question 11)? Which stored copy does an edit change (open question 12)? How does a reader learn that an edit leaves another author's word as it is (open question 9)? The cost has two parts. The first version does not solve the owner's real case. The owner still manages a structure that is "constantly in flux" on today's pages, where nearly every change publishes, or through agents and the graph operations, which have no screen. And every repair leaves the Explorer: a builder who finds a fault fixes it with their own tools.
- **We avoid a partial list by cutting the list of changes.** The graph records only the changes made through the graph operations. The cost: the owner depends on each agent or tool to hand over its links. When an agent or a tool hands over no link, the owner finds its change by name.
- **We keep everything a person can do today by retiring nothing.** The cost: two sets of pages stand side by side, and the Tapestries pages get fixes only.
- **We keep the Explorer to an instance's owner and admins by sending showing and teaching elsewhere.** The cost: two of a tapestry's three uses (decision 14) get no new home before Phase 4.
- **We cut nothing from reading.** The owner kept every part the brief lists, and widened search. The first version is the whole reading version, so its proof comes later than a smaller version's would.

## What this changes in the earlier documents

- **Decision 4 changes.** The first version is reading only. The edit of a word's stored JSON moves to Phase 2.
- **Decision 2 keeps its first and third sentences.** Its second, on who may make the JSON edit, moves to Phase 2 with that edit.
- **The profiles and the paths.** Every line in them that places the edit of a word's stored JSON in the first version follows decision 4, and now reads Phase 2. Step 4 of the Builder's path falls outside the first version, as step 6 of the Owner Organizing's path already does. In the first version a reader who finds a fault repairs it outside the Explorer.
- **The third profile.** The owner kept the Owner Who Is Not a Developer as a guess. The option the owner chose says that profile "asks for nothing of its own in the first version". In the same dialog the owner typed that this person needs to "change its structure quickly and efficiently". "Reading first, moves next" settles the two. In the first version that profile tests the reading path. The product team takes its statement as the bar for Phase 2.
- **Open question 2 (showing a tapestry to other people):** the owner's answer "Somewhere else, later" settles part of it. The new home is Phase 4, and today's Tapestries pages stay until the owner decides otherwise.
- **Open question 10 (today's pages):** the roadmap section gives the owner's three answers: "Decide later", "Fixes only" and "Tapestries pages only".
- **Open question 13 (lists the product cannot give yet):** the first version needs all three: every node with its labels, every graph with its kind, and counts that match decision 7. For the picker it needs at least every tapestry by name and the number of graphs of each other kind. Whether it also needs the other kinds' graphs by name depends on a choice that goes to Experience Design (next section).
- **Open question 14 (search):** the Explorer's first version carries search. The owner first chose "Names and descriptions". The product team's question had called looking inside a word's fields "the largest piece of work", and that was wrong: the search operation the product has today already looks there. Told so, the owner chose "Parts of words too". Today's operation matches whole words in names, descriptions and the values of fields. It does not match part of a word, and it cannot keep to one tapestry. The first version needs both from engineering. Whether letters from the middle of a word also match is for the owner, with engineering. The in-scope line names the one limit that stays. The product team's call, which the owner has not confirmed: Second Brain's planned keyword search starts from the Explorer's when that product reaches it.
- **Open question 15 (the seeds' other questions):** what makes a concept a member of a tapestry goes to Domain Modeling. Whether a reader sees that a word was never published is Phase 4. What a person sees when the graph cannot be read is in the first version. What a person sees when it cannot be written is Phase 2.
- **Open question 16 (the draft product document's other questions):** Scope settles two of the eleven, one of them in part. A word's Relationships view is in the first version (its question 27). The owner's brief lists that view in square brackets, and the product team reads "Nothing: all of it is in" as covering it. The owner's answer settles what search matches, and search keeps to the graph in view (part of its question 19). With decision 6 the product team told the owner that the answer "decides the Nodes table, search and every count once a graph is chosen". The other nine stay open, and the next section names who answers each.

## Carried to Domain Modeling and Experience Design

The split below is the product team's proposal.

- **Domain Modeling:**
  - what a word is (open question 7);
  - what makes a concept a member of a tapestry;
  - whether a word's page says who wrote it (open question 9, first part);
  - what the two stored copies are, and what a difference between them means to a reader (open question 12, the reading part);
  - the owner's hyperlink idea, as input.
- **Experience Design:**
  - which terms the labels use (open question 5);
  - the three undrawn route cases (decision 9);
  - where the trail starts, and from which concept a reader sees a word, when a thing that sits in more than one place opens with no route;
  - the loading, failure and Dark states (decision 10), and the refusal (decision 2), which is also undrawn;
  - how a reader sees which words of a concept fail;
  - whether a kind the reader cannot choose shows its graphs by name or only their number;
  - what a failing word tells a reader who cannot repair it in the first version;
  - how an admin learns whose instance they are reading;
  - what Advanced shows for a node that is not a word (the design half of the draft product document's question 13);
  - the layout and order of search results, whether a table's filter box is that search and whether it covers the whole table or the page on show, and the length of a page (the rest of the draft product document's question 19).
- **The draft product document's nine open questions.** Each line names who answers the question and what waits on it.
  - **Question 24**, whether a word fails when the only problem is a part every stored word lacks. As drawn, a word that a reader reaches by search or from the Nodes table opens as an element of the concept named word. Every word drawn fails that concept's JSON Schema. So the word shows a failing mark and no named parts, and the owner reads a name and a description while the rest sits in JSON. This bears on success metric 4. Two of the question's four options change a rule of the owner's brief. Domain Modeling takes it to the owner first.
  - **Question 10**, where pass or fail comes from, and whether a word that cannot be checked gets a third answer: the owner, in Domain Modeling. The word's page and the view of which words fail wait on it.
  - **Question 9**, what an ENUMERATES relationship joins: the owner, in Domain Modeling. The property's page waits on it.
  - **Question 11**, which concepts the switch offers: Domain Modeling. Staying in context waits on it.
  - **Question 12**, which nodes the Nodes table lists: the owner, in Domain Modeling. What a row opens for a concept header, a set or a property goes to Experience Design.
  - **Question 15**, whether a relationship's page shows the word that records it: Domain Modeling. The relationship's page waits on it.
  - **Question 8**, whether the picture of a graph also shows that two concepts join through a property: the owner, in Experience Design. As the brief words it, the picture of a tapestry can show its concepts with no line between them.
  - **Question 26**, where the plain-language sentences come from: the owner, in Experience Design. One of its options leaves them out of the first version.
  - **Question 14**, what the tiers are called: Experience Design. Nothing in the first version waits on it.
- **Evidence gap.** Nobody has asked a teammate what they need. Unless someone asks one before Experience Design, as the Builder's profile proposes, success metric 2 is the first time anyone will.
