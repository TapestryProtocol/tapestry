# Tapestry Explorer: Product Requirements Document

**Slug:** tapestry-explorer
**Date:** 2026-12-09
**Status:** Approved by the owner on 2026-12-09
**Companion guides:** `guides/tapestry-explorer-style-guide.md`, `guides/tapestry-explorer-design-guide.md`, and the design guide's words file `guides/tapestry-explorer-design-words.md`
**Design canvas:** https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm, page "Round 3 · first version, all screens" (111 screens, saved 2026-12-09 as version 1796823049-08f2). The owner has not yet reviewed rounds 2 and 3 on the canvas.

> Self-contained. A reader understands the product without opening any earlier product document. The companion guides hold the detail of how each screen looks and reads, and this document cites them where a builder needs that detail.

## How to read this document

This document describes the first version of the Tapestry Explorer and what comes after it. It gathers everything the product team settled with the owner on 2026-12-08 and in the design step that ended on 2026-12-09.

- **"The owner"** is the person who asked for the Explorer. **"An instance's owner"** is whoever runs a given Tapestry instance. **"The owner's instance"** is the owner's own. **"A reader"** is the person who has the Explorer open.
- **D1 to D54** are the owner's decisions. Appendix A lists each one with the owner's own words.
- **"Open question 12"** means question 12 of section 11. Each open question names one decision and its options.
- **P1 to P15, B1 to B35 and the string ids** (such as X124) are handles of the design guide and its words file. A canvas screen is cited by its name, such as R3-Concepts.
- **Standing.** Each statement says where it stands: the owner decided it (a D number), the product team called it and the owner has not confirmed it (said in words, with an open question where one exists), a fact about the product or the owner's instance on a given date, or a declared sample on the canvas.
- **Which document binds.** This document binds on what the first version holds and what it leaves out. The design guide binds on how a screen looks and behaves. The words file binds on every word a screen shows.

## Contents

1. Product Vision
2. Positioning & Competitive Context
3. User Profiles
4. User Paths
5. Feature Specification
6. Data Model
7. Reading the Graph: Rules the Explorer Follows
8. Scope Boundaries
9. Phase Roadmap
10. Success Metrics
11. Open Questions
Appendix A. The owner's decisions

## 1. Product Vision

### The problem

A person who runs a Tapestry instance keeps a personal knowledge graph in it, in a Neo4j database. Today that person has two kinds of screen for looking at the graph, and neither does the whole job. The database's own browser shows every node and relationship. It is built around queries, and it knows nothing of concepts, words, sets or validation. The product's own pages do know those things, and each shows one part of the graph. Section 2 names the part each page starts from.

The owner's brief names the Tapestries pages first. They read a tapestry from its signed nostr record, so a tapestry with no signed record cannot be opened there. The brief gives three problems with these pages, in the owner's words:

1. "Bad UX, such as JSON being the only way to view data"
2. "Missing capabilities, such as the ability to edit"
3. "The feature was created when neo4j and nostr were on an equal footing, prior to establishing the neo4j-first framework. We will be exploring the data in neo4j, not in nostr."

The third problem has a history. On 2026-07-24 the owner settled that a person's graph is the definitive version of what they hold, and that a signed record is a letter about it. The Tapestries pages shipped that same day, built on the earlier premise that the signed record is the source. On 2026-12-03, 36 of the 84 concepts on the owner's instance had no signed record of their header, and the tapestry picker could offer none of them. Engineering's fix that week made the picker offer those concepts and made a tapestry's page draw each member concept from the graph. The tapestry itself still came from its signed record. When asking for that fix, the owner raised a wider question: whether to rebuild the Tapestries pages around the graph. Engineering passed the question to the product team unanswered. The owner's design brief proposes a new page in their place: the Explorer.

### The opportunity

Nothing a person can open today shows the whole graph and knows what a concept is. The owner made the same point about changes on 2026-11-07: plain calls for nodes and edges "have no knowledge of concepts, class threads, JSON Schema validation".

Two facts of 2026-12-08 make this the time. The product held 34 graph operations: seven read the graph and 27 change it. None signs anything, and no screen calls one. Whatever a person makes through them has no signed record. And the owner's rebuild question still stood open.

### What the Explorer is

The Explorer is a new page of the product. On it an instance's owner and its admins browse the whole graph in the instance's Neo4j database, and nobody else may open it (D1). It reads the graph as Neo4j holds it and shows it in the terms of the concept graph. So a node shows the same whether or not anyone published it. The owner's brief says the Explorer replaces older pages, the Tapestries pages first. When they retire is not decided (D27, open question 49).

The rest of this document uses these terms:

- A **concept** is a category of words, such as dog. Its elements are the words that belong to it. Its sets are named groups of those elements, and its properties are the fields those elements have. Its eight core nodes define the concept itself: its concept header, its superset and its JSON Schema among them.
- A **word** is a node whose data is expected to be JSON (D39). Each validation node of a word gets one of three marks: "Passes", "Fails" or "Could not be checked". Each mark carries its reason (D31).
- A **tapestry** is a group of concepts woven together. A person makes one to find their way around one part of their graph, to show that part to others, or to teach from it (D14).
- A **tapestryKey** is the identifier every node carries. A link by key is the text "tapestry:" followed by a tapestryKey, inside a word's JSON (D35).
- **The graph in view** is the whole graph or one tapestry, as the reader chose (D8).

### The first version: "Read the graph"

The first version only reads (D3). A person opens their own graph, finds any concept or word, reads it in plain words and follows how it connects. The first version changes nothing in the graph. Every change belongs to Phase 2, which starts with placing an idea in a concept and moving an idea between concepts (D3). The first version still carries everything the owner's brief lists for reading. The pictures, the Nodes table and the page for one relationship are all in (D4). It is for a person's own instance (D13). No date and no budget are fixed (D48).

So the first version does not yet solve the owner's own case: a Physics tapestry whose structure is "constantly in flux" (D22). It serves the reading half of that case, as the fourth sign of success says: the owner opens the Physics tapestry, finds any idea in it by a word they remember and sees where it sits without reading JSON (D28).

### The principle

The owner's brief sets one rule for every screen: "Plain language first; technical detail one step away." The rule holds for both main user profiles (D19). Labels use the brief's terms exactly, and a terms panel and hints explain each term (B1). Which terms a label may use for a reader who has never met them is open question 9. The technical detail sits in "Advanced": a node's "Neo4j properties" and its "Stored JSON" (B21). Of "Advanced" the brief says: "It must be findable, never prominent."

## 2. Positioning & Competitive Context

The owner looks in four places today: "Concepts pages", "Tapestries or Nodes pages", "Neo4j Browser" and "I ask an agent" (D51). The last means that an agent or a command-line tool reads the graph and tells the owner. The owner's brief names no outside tool, and the owner chose to compare the Explorer with the product's older pages only (D49). So the product team examined no outside tool. Teammates' own command-line tools stay outside the comparison for the same reason. Neo4j Browser is listed all the same, because the product serves it and links it. For that entry the product team read only the product's link and its operating notes, and the rest is general knowledge of the tool. The product team read how today's pages are built on 2026-12-08 and ran none of them.

Each place below says what it does and where it fails by its structure, as of 2026-12-08.

- **Neo4j Browser.** The graph database's own browser. The product serves it and links it from the Dashboard for an instance's owner and admins. Connecting needs the database's own password, and on some deployments a tunnel as well. Structural failure: it reads the graph as nodes and relationships alone, and a reader asks it with a query. It knows nothing of concepts, words, sets, properties or validation nodes.
- **Tapestries pages.** A list of tapestries, a page to create one, and a page for one tapestry. That page shows a picture of the tapestry's integrations and three tables. It has a tab for each member concept, where a word shows as its JSON. An instance's owner can create a tapestry there and add or remove a member concept. A visitor who has not signed in can read these pages. Structural failure: a tapestry's page reads the tapestry from its signed record. So it cannot open a tapestry that has none, and the list leaves out an instance's own tapestry that has none.
- **Moving the Tapestries pages to the graph one read at a time.** This was the alternative to a rebuild, and engineering had open work on it. Structural limit: it changes where the pages read from. A word still shows as JSON, and nothing more can be edited. The owner chose "Fixes only" for these pages: engineering fixes what breaks on them and adds nothing new, and the open improvement work stops (D27). Whether engineering's work to bring signed records into the graph goes on is open question 3.
- **Concepts pages.** A table of concepts with counts, which includes concepts that have no signed record. One concept has eight tabs, two pictures and an element page with named fields. Structural failure: past the table, every page is scoped to one concept. No page shows how concepts connect, and a word shows only inside the concept it was opened from. Nearly every change made there signs and publishes a record before it writes the graph. Some changes refuse a concept that has no signed record.
- **Nodes pages.** A list of nodes with filters. One node's page shows two of the places that hold a word's JSON: the JSON as the graph holds it, and the Tapestry JSON in the Tapestry LMDB. It says whether the two match and whether each passes or fails each JSON Schema. It lists the node's relationships in and out. Structural failure: the list holds only nodes that carry one of two labels. A node with neither, such as the header of a concept made in the graph alone, never appears.
- **Reading Views (experimental).** Five ways to read the graph, and a picker that narrows what is read. The page's address keeps the reader's place. Structural failure: the picker accepts only a project or a top-level concept, and the views leave out the concepts Tapestry itself defines.
- **Firmware Explorer.** A settings page where an instance's owner and admins browse the concepts that every instance's firmware installs. It keeps its name beside the new Explorer (D15). Structural failure: it refuses any concept the firmware does not name.
- **Dictionary.** Shared lists, read from relays. Structural failure: nothing without a signed, shared record can appear, so it does not show a person's own graph.

The owner's fourth place is an agent or a command-line tool. The product team compared none of those tools (D49). In the first version an agent hands the owner a link to each thing it touched (D24).

**The one reason that runs through them.** Each of the product's pages starts from one part of the graph: a tapestry's signed record, one concept, two labels, a project, the firmware's concepts or the shared lists. Neo4j Browser starts from the whole graph and knows none of the product's terms. The Explorer starts from the whole graph and reads it in the product's terms. It reads the graph alone, so nothing on it waits for a signed record.

Several of today's pages already do part of what the owner asks, and the Explorer keeps that part:

- Today's Concepts pages mark each element of a concept as fitting its JSON Schema or not. The Explorer's Elements table does the same with three marks (D26, D31, B7).
- Today's Nodes pages show, for one node, two places that hold its JSON and whether they match. The Explorer's "Stored JSON" shows three places (D37, B21).
- Reading Views keeps the reader's place in the page's address. Every Explorer screen has its own address, and the address carries the route (D9, B24).

Nothing retires for now, and work on the Concepts, Nodes and Reading Views pages goes on as now (D27). Until the Tapestries pages retire, they stay the only place to make or change a tapestry on screen and the only place a visitor sees one. When they retire is open question 49. Whether the other three groups of pages follow is open question 50.

## 3. User Profiles

The owner's brief puts the team of developers first: "First my team, who are developers." Each teammate explores their own instance as its owner, and some are also admins on the owner's instance (D16). The owner is the second-brain reader (D17). Both main profiles stay, and where the owner's rule is silent that reader's need wins in the first version (D19). The profile of an owner who is not a developer stays a guess (D20). The owner expects a person who looks after someone else's instance to be an admin there "Not yet, but soon" (D21). No profile covers that person yet.

### The Builder Checking the Graph (primary)

**Who they are.** A developer who builds on Tapestry and runs an instance of their own. They make concepts and words through the product's screens, through agents and through command-line tools. Then they need to see what the graph now holds. They know the model's terms (concept, set, property, element, validation node) or are learning them from the concepts Tapestry installs. They use the Explorer as an instrument: they arrive with one check in mind and leave when it is answered. Some are also admins on the owner's instance (D16). There the graph is someone else's, and they have no memory of what it holds. The owner is this person too while building.

**Evidence.** The owner's view of the team on 2026-12-08: teammates would use the Explorer for "Checking their own work", "Finding what's broken" and "Learning the model" (D52). Nobody has asked a teammate (open question 52).

**Their goal.** To confirm in one short visit that the graph holds exactly what they just built, and to find the reason when it does not.

**Their core loop.** Build or import something → open the Explorer and find it → read whether it is whole and valid → follow a failing part to its cause → fix it with their own tools → come back and see the check pass. Each pass teaches them more of the model, so the next thing they build fails fewer checks. A fix inside the Explorer waits for Phase 2 (D3).

**Friction points as the first version leaves them.** The product team inferred these from the owner's view of the team and from the owner's decisions. No teammate has confirmed them.

- **A count that does not add up.** One wrong count sends them back to their own tools. On 2026-12-08 the instance's own summary of its concepts read 1 property for every concept and left some elements out (D7). The first version counts the rows of each concept's own tables (D7, B4, B5). How engineering gives those counts is open question 1.
- **Anything left out without a word.** A list that stops short makes every other list suspect. The Nodes table lists every node, tag nodes and change entries included (D32, B27). The Concepts table lists the concepts Tapestry installs and the concept headers of other authors (D2, D41, B5).
- **Tracking down a fail one word at a time.** A reader sees which words of a concept fail without opening each (D26). The design step drew this as a column of marks and the filter choice "Fails" in the Elements table (B7), a call the owner has not confirmed (D26; design call 3, open question 56).
- **A verdict with no reason.** Each mark carries its reason in plain words, and every reason has a line under it (D31, B10).
- **Technical detail more than one step away.** "Advanced" opens on "Neo4j properties", with the tapestryKey first, one step from a word's page. "Stored JSON" is two steps away (B21). The product team made this call, and the owner reviews it with the canvas (open question 56). The card "Compared" shows every difference between the three places that hold a word's JSON and judges none of them (D38, B21).
- **A tapestryKey that does not match their tool's report.** The key a tool printed must be the key they see. Search takes a pasted tapestryKey (B15), and a short address opens a node by its tapestryKey alone (B16). "Advanced" shows the tapestryKey with "Copy key" (B21).
- **Nothing says what changed.** An agent hands over a link to each thing it touched, and a list of recent changes comes in a later phase (D24). The product team places that list in Phase 3, and the owner has not confirmed it (open question 44). Where an agent or a tool reads the form of that link is open question 7.
- **Whose graph this is.** At step 5 no decision tells an admin whose instance they are reading. The top bar shows the instance's web address and the role line "You are an admin here" (B1). The product team made this a must-ship line, and the owner has not confirmed it (open question 8).
- **No value before sign-in.** A visitor, a customer or any signed-in person without the role sees only a refusal (D1, B2). The product team flagged this to the owner, since its own rules count a product that shows nothing before an account as a design problem. D1 stands.
- **Repairs that leave the Explorer.** The first version changes nothing (D3), so a builder who finds a fault fixes it with their own tools. The terms panel says so in its first line (X7). The edit of a word's stored JSON waits for Phase 2, with the questions of which place it changes and what it does to another author's word (open questions 40 and 41).

### The Owner Organizing Their Graph (primary; this profile's need wins where the owner's rule is silent, D19)

**Who they are.** An instance's owner who uses Tapestry as a second brain. They gather what they know about a subject into concepts of words. Then they group those concepts into a tapestry. The shape of that work keeps changing: an idea starts in one concept and later belongs in another. They, their agents and their tools all add to the graph, so they remember it only in part. They are technical and still want plain words in front of them. The owner is this reader (D17).

**Evidence.** The owner's one real case, typed on 2026-12-08 (D22), begins: "I was trying to build the tapestry for Physics and I wanted a method to organize everything around it." It goes on: "The main problem is that the structure of this (an other) tapestries is constantly in flux, and I need a way to manage the changes." The owner confirmed four reasons to look in the graph: "Something half remembered", "What an agent made", "How things connect" and "Why something looks wrong" (D50). The owner looks in four places today (D51). Their method is to find a thing by a keyword and see what it connects to. The team's Second Brain product records the same method for the same person.

**Their goal.** To keep a changing body of ideas in order: find any of it, see how it hangs together, and move it as their understanding changes.

**Their core loop.** An idea arrives. They place it in the concept where it fits today. Later they find it again and see how the pieces connect. They notice that something sits in the wrong place, and they move it. The structure then fits how they see the subject today, until it shifts again. The first version serves finding and seeing. Placing and moving wait for Phase 2 (D3).

**Friction points as the first version leaves them.**

- **A structure that cannot keep up.** The owner's words: "I need a way to manage the changes." Placing and moving an idea come first in Phase 2 (D3). Until then a move happens on today's pages or through the graph operations. Today's pages publish, and the graph operations have no screen. The owner named links by key as one tool for this: "that is just one idea" (D22). The first version follows the links by key a word already holds (D35, D40, B12). Making a link waits for Phase 2.
- **JSON as the only view.** Outside "Advanced" a word shows as named fields, or as its name and description (B10).
- **Technical detail in the way.** Of "Advanced" the owner's brief says: "It must be findable, never prominent." "Advanced" opens on "Neo4j properties", one step from a word's page. "Stored JSON" is two steps away, a call the owner reviews with the canvas (B21, open question 56).
- **Having to write a query, or asking several places one question.** Search finds a thing in the graph in view by a term in its name, its description or the values of its fields (D25, B15). Part of a word matches too. Each result says where the term was found. Letters in the middle of a word are open question 30. A word whose JSON sits in the Tapestry LMDB is found by its name and description only, a limit the owner has not confirmed (open question 4).
- **A failing mark on what they find.** A word opens seen from the concepts the graph joins it to, so Rover opens seen from dog (D29, B11). Words the graph joins to the concept word that hold JSON still fail its JSON Schema. Their JSON lacks graphContext, a part that only building adds (D30). On 2026-12-08 no word had a Tapestry JSON, so none had that part (D33). That day the owner's instance also held an older JSON Schema of the concept word. Every such word fails it for a reason about word types. By the product team's reading of data saved on 2026-12-08, that touches the Physics tapestry's concept headers, sets and properties and none of its ideas. The line under the reason about word types reads "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." (RL2, open question 23).
- **A failing word loses its named parts.** A word that fails shows at "Tier 1, generic": its name and description, then the link "Everything else this word holds is in Advanced." (X128, B10). Its reasons stay in plain words (D31).
- **Recognition at the first opening.** The first list also holds the concepts Tapestry installs and other authors' things, unmarked (D2, D41). A word's page says nothing of who wrote it, and "Advanced" shows "Author on record" (D36, B21). Whose point of view the lists take is open question 6.
- **Getting lost among routes.** The owner asked the team to "try not to get tripped up by all these options" (D9). The trail keeps the route the reader took, and every screen has its own address that carries the route (B13, B24). "Copy link" shares it. The switch "Seen from" shows a word from each concept the graph joins it to (B11). B13 settles the three trail cases that round 2 of the canvas left undrawn, a call the owner has not confirmed (D9; design call 7, open question 56). The owner has not thought through jumping from one route to another (D9).
- **A link that forgets where they were.** A link they kept opens the same place, with the route they took (B24).
- **A link that opens only for an instance's owner or an admin.** A link sent to anyone else opens a refusal (B2), and the line under "Copy link" says so (X200). Showing and teaching happen on a separate public page, designed later (D23). The product team places that page in Phase 4 (open question 44). Who may read a graph is open question 45.
- **Looking at one subject needs a tapestry in the graph.** The first version cannot make one (D3). A tapestry that exists only as a signed record does not appear (open question 3). On 2026-12-08 the graph on the owner's instance held a tapestry named physics.

### The Owner Who Is Not a Developer (secondary; a guess, D20)

**Who they are.** The owner's brief describes "people who are not developers, who use Tapestry as a second brain and want to find their way around what is in it". Nobody has observed such a person, and the owner answered "I am that reader" (D17). The owner kept this profile as a guess (D20). The rest is a working guess. They own an instance that someone else, or an agent, set up for them. They and their agents put things into it. They have never met the model's terms. They do not read JSON and cannot judge whether a word's JSON is right. They are an instance's owner all the same.

**Evidence.** One statement is the owner's own, typed on 2026-12-08 (D22): "I need the owner who is not a developer to have the ability to navigate the data, get an intuitive feel for its conceptualization, and have the ability to change its structure quickly and efficiently without the need to think about anything other than the data itself, without the inner workings of the protocol or its implementation getting in the way."

**Their goal.** To navigate their data, get a feel for how it is organized, and change its shape, thinking about nothing but the data.

**Their core loop.** The same shape as the Owner Organizing Their Graph: an idea, a place for it, a look at the whole, a move. They start without the model's vocabulary, so each visit also teaches them some of its terms.

**Their part in the first version.** The profile asks for nothing of its own. It sets a test: "would someone who has never met the terms get through each step?" (D20). The product team made that test a must-ship line, and the owner has not confirmed it (open question 9). The product team takes the owner's statement as the bar for Phase 2, and the owner has not confirmed that either (open question 53).

**Friction points as the first version leaves them.**

- **Nearly all of this is a guess.** One session with a real reader would replace the guesses (open question 53).
- **A term nothing explains.** The owner's brief asks for its exact terms in labels, and the team's Second Brain product bans several of them from what its reader sees. The link "What the terms mean" opens a terms panel, and hints stand on column headings and other labels that name a term (B1). Which rule holds is open question 9.
- **JSON or a query anywhere on their path.** Outside "Advanced" a word shows as named fields, or as its name and description (B10). Search takes plain terms (B15).
- **Their own things among Tapestry's.** The first list holds every concept, unmarked (D2). On a new instance the concepts Tapestry installs are the whole list, and their names are the model's terms. The first version leaves this as it is.
- **A warning they cannot act on.** Every reason carries a line under it. Under the reason that a word has not been built, the line reads "The Explorer only reads. An instance's owner builds words from the Dashboard." (RL1). Under the word types reason seen from the concept word, it reads "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." (RL2). Whether those lines name a cause and a remedy is open question 23.
- **The protocol getting in the way of a change.** Changing the shape waits for Phase 2 (D3).
- **An edit within reach.** The first version has no edit, so an owner who cannot judge JSON cannot change it by accident (D3).

### Who else

- **Agents that hold admin accounts.** They read and change the graph through the graph operations, and the Explorer's pages are designed for people (D18). The product team reads this as: an agent is no reader of the Explorer's pages. It hands a person a link to each thing it touched (D24). Where an agent reads the form of that link is open question 7.
- **An admin who looks after someone else's instance.** The owner expects such a person "Not yet, but soon" (D21). No profile covers them, and the Owner Who Is Not a Developer is the one who would turn to them (open question 54).
- **Everyone else.** A visitor who has not signed in, an active customer and any other signed-in person get a refusal (D1, B2). On 2026-12-08 the first two could read much of an instance, the Tapestries pages included. Keeping the Explorer to an instance's owner and admins does not make the graph private (open question 45).

## 4. User Paths

Each path lists its steps as the product team wrote them on 2026-12-08, read with the owner's later decisions: three marks where a step said pass or fail (D31), and the three places that hold a word's JSON where a step named two (D37). Each step gives its trigger, what the reader does, what the reader expects and whether the first version serves it. Three steps change the graph and wait for Phase 2 (D3).

### The Builder Checking the Graph

From a first look at a fresh instance to the check that ends every build. The builder already runs the instance and is signed in as its owner, so the first visit needs no new account.

1. **First opening, on a fresh instance.** Trigger: a new instance is running, and once Tapestry's own concepts are installed its graph holds only those. The builder wants to see how they are put together before building on them. Action: they open the Explorer from the account menu and open one of the installed concepts. Expects: the Explorer is useful before they have made anything. An installed concept reads like any other: its sets, its properties, its elements and its core nodes, in the model's own terms. They can also take in the concept's parts together, as one whole. First version: yes.
   - Served by: the entry "Explorer" in the account menu (B1), a concept's overview and its tables (B6, B7, B9, B31), and its three pictures (B22).
2. **Checking what they just built.** Trigger: they made or imported a concept or a word with the product's screens, an agent or a command-line tool. The tool reported success. Action: they find the new thing by its name or its tapestryKey and open it. Expects: they see what the graph holds now, whether or not anything was published. Every count equals the rows it stands for. The tapestryKey they see is the one the tool reported. First version: yes.
   - Served by: search by name and by a pasted tapestryKey (B15), the short address of a node (B16), counts that equal their tables (B4, B5), and the tapestryKey in "Advanced" (B21).
3. **Tracking down what is broken.** Trigger: something is wrong and they do not yet know where. A tool reported a failure, a concept looks incomplete, or a count is off. Action: they look for the words that fail their checks and open one. Expects: they get from "something fails" to the failing word without opening every word in turn. Each validation node carries one of three marks, and each mark gives its reason. One step further they reach the raw properties, the tapestryKey and the three places that hold the word's JSON. First version: yes.
   - Served by: the column of marks and the filter choice "Fails" in the Elements table (B7), the card "Validation nodes" on a word's page (B10), and "Advanced" (B21). As drawn, the three places sit two steps from a word's page (B21, open question 56).
4. **Fixing a word's stored JSON.** Trigger: the cause sits in one word's JSON. Action: they edit the JSON in "Advanced". Expects: they learn plainly whether the edit was saved and whether the word now passes. When the word is another author's, they learn what the edit will change before they make it. First version: no, Phase 2 (D3).
   - Served by: no screen in the first version. The terms panel says that the Explorer only reads (X7).
5. **Working in the owner's graph.** Trigger: the owner sends a link to a place in the owner's own graph and asks for a second pair of eyes. The builder is an admin there. Action: they open the link. Expects: the same place opens, with the route the owner took. They read a graph they did not make by its structure, since they remember none of its names. First version: yes.
   - Served by: an address that carries the route (B24), the trail it rebuilds (B13), and the role line "You are an admin here" (B1).
6. **The check that ends every build.** Trigger: any build, import or agent run. Action: they open the Explorer first, and keep their own tools for the unusual query. Expects: the check is short, and they believe what it says. First version: yes.
   - Served by: the Concepts table the Explorer opens on (P1), and the behaviors of steps 2 and 3.

### The Owner Organizing Their Graph

From a first look at their own graph to keeping a changing subject in order. They already run the instance and are signed in. What has to work on the first visit is recognition.

1. **First opening.** Trigger: the Explorer appears as a new entry in the account menu of their own instance (D11). Action: they open it with no particular question. Expects: they recognize what they see: their own concepts, by name and in plain words. Nothing asks for a query, and nothing shows JSON. First version: yes.
   - Served by: the entry "Explorer" in the account menu (B1), and the Concepts table of the whole graph with each concept's description on request (B4, B5).
2. **Finding something half remembered.** Trigger: in the middle of other work a question comes up: "Where did I put that?" Action: they type the term they remember, or scan a list for it. Expects: the thing, a concept or a word, turns up from a term in its name or its description. They learn what it is and where it sits. First version: yes.
   - Served by: search, which matches a whole word or the start of a word (open question 30) and says where it found the term (B15), the results page (P12), and the filter box on each table (B4).
3. **Seeing how it hangs together.** Trigger: they have found the thing and want its surroundings, or they want to look over a whole subject. Action: they follow it to its concept, its sets, its neighboring elements and the concepts it draws its values from. Expects: each move reads in plain words. They know the route they took and can go back along it. After a search, the route starts from where the thing sits. When a word belongs to several concepts, they can see it from each. They can also take in a concept and its surroundings at one glance. First version: yes.
   - Served by: the trail (B13), the switch "Seen from" (B11), the list panel and the preview panel (B14), the card "Under which concepts" (B6), a property's "Takes its values from" (B17), and the pictures (B22).
4. **Judging what an agent made.** Trigger: an agent or a tool has worked in the graph while they did something else, or a word looks wrong. Action: they open the things the agent made or changed, and the reason for any failing mark. Expects: they judge the work without reading JSON. Each word reads as a thing with named parts. A failing word says in plain words what fails and against which check. Technical detail is one step away. They can send a teammate a link that opens the same place. First version: yes. Fixing the word themselves waits for Phase 2 (D3).
   - Served by: a link that opens a node by its tapestryKey (B16), a word's page with its marks, reasons and tier line (B10), and "Copy link" beside the trail (B1, B24).
5. **Looking at one subject.** Trigger: they are working on one subject and want only its part of the graph. Action: they narrow the Explorer to one tapestry. Expects: everything in front of them narrows with it: that tapestry's concepts, their sets and properties, and every element of those concepts (D6). The counts follow. First version: yes.
   - Served by: the graph picker (B3), a tapestry's page (B32), and search that keeps to the graph in view (B15).
6. **Placing or moving an idea.** Trigger: a new idea needs a place. Or an idea that landed in one concept (a stub, for example) now belongs in another. Action: they place it or move it. Expects: the idea is in its new place, and what pointed at it still finds it. That last part is the product team's reading of the owner's link idea, and the owner has not confirmed it (open question 64). First version: no, Phase 2 (D3).
   - Served by: no screen in the first version (D3).
7. **The first place they look.** Trigger: any question about the graph, and any change to its shape. Action: they open the Explorer first, where today they try four places (D51). Expects: one place answers it. A link they kept opens the same place, with the route they took. First version: yes, for questions. A change to the graph's shape waits for Phase 2 (D3).
   - Served by: addresses that carry the route (B24), and the behaviors of steps 1 to 5.

### The Owner Who Is Not a Developer

A short path. Nobody has observed this person, so every step is a guess except where it carries the owner's statement of what they need (D22). In the first version this profile tests the reading path: would someone who has never met the terms get through each step (D20)?

1. **First opening.** Trigger: their instance exists. Someone else or an agent set it up. It already holds things they and their agents put in. Action: they open the Explorer to see what is there. Expects: names and descriptions in plain words. They start reading without knowing one term of the model. First version: yes.
   - Served by: the Concepts table with names and descriptions (B4, B5), and the kind line and plain sentence that open a concept's page and a word's page (P5, P7).
2. **Getting a feel for how it is organized.** Trigger: a name they recognize. Action: they open it and follow what it is connected to. Expects: in the owner's words, they "get an intuitive feel for its conceptualization". A label that uses one of the model's terms makes sense to someone who has never met the term. They never see JSON and never write a query. First version: yes.
   - Served by: the terms panel and the hints (B1), and names that open their own pages (B25).
3. **Meeting a failing mark.** Trigger: they open a word, and it carries a mark that says it fails a check. Action: they read what the mark says. Expects: a plain statement of what is wrong and whether anything is lost. Nobody asks them to fix it, and the technical detail stays out of their way. First version: yes.
   - Served by: the mark with its reason and the line under it, and the tier line that says why the page shows "Tier 1, generic" (B10).
4. **Changing the shape.** Trigger: something sits in the wrong place. Action: they move it. Expects: in the owner's words, they change the structure "quickly and efficiently without the need to think about anything other than the data itself". First version: no, Phase 2 (D3).
   - Served by: no screen in the first version (D3).
5. **Coming back.** Trigger: a question of their own about something in their second brain. Action: they return and look for it by a term they remember. Expects: the thing turns up from a term in its name or its description. They learn what it is and where it sits. First version: yes.
   - Served by: search (B15) and the results page (P12).

### Where the canvas walks the paths

The design guide draws six journeys on the canvas, https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm. On the canvas a control that leads to the next screen of a journey is a link, so a reviewer walks each one by pressing what a reader would press. Five start on R3-Concepts, the page the Explorer opens on. The owner has not yet reviewed rounds 2 and 3 of the canvas (open question 56).

| Canvas journey | Starts on | Ends on | Path steps it serves |
|---|---|---|---|
| Journey 1 · The brief's journey, on custom nip and Decentralized Lists | R3-Concepts | R3-StoredToday | The Owner Organizing Their Graph, step 3 (Seeing how it hangs together) and step 4 (Judging what an agent made). The Builder Checking the Graph, step 3 (Tracking down what is broken), as far as the stored JSON |
| Journey 2 · Dog, a word with one concept | R3-Concepts | R3-StoredBuiltGone | The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized). The Builder Checking the Graph, step 3 (Tracking down what is broken) |
| Journey 3 · One tapestry, and a search inside it | R3-Concepts | R3-PhysicsIdea | The Owner Organizing Their Graph, step 2 (Finding something half remembered) and step 5 (Looking at one subject). The Owner Who Is Not a Developer, step 5 (Coming back) |
| Journey 4 · Concepts outside the concept word | R3-Concepts | R3-Dog | The Owner Organizing Their Graph, step 3 (Seeing how it hangs together). The Builder Checking the Graph, step 1 (First opening, on a fresh instance) |
| Journey 5 · What is broken | R3-Concepts | R3-WordMixed | The Builder Checking the Graph, step 3 (Tracking down what is broken). The Owner Who Is Not a Developer, step 3 (Meeting a failing mark) |
| Journey 6 · By key | R3-SearchKey | R3-WordNoRoute | The Builder Checking the Graph, step 2 (Checking what they just built) |

Journey 1 runs from the Concepts table through the concept custom nip to the word Decentralized Lists. It changes "Seen from" to the concept written content and ends on the "Stored JSON" tab of a JSON Schema node's "Advanced". The owner's brief asked for one clickable walk on the word Spot under dog. On the owner's instance the concept dog holds one element, Rover, and the graph joins Rover to one concept, so Rover's page has no switch. The canvas therefore draws the brief's one walk as journeys 1 and 2, a call the owner can overturn. In journey 3 one press stands for typing "random walk" in the search box. In journey 5 one press stands for three: the name "graph", the tab "Elements" and the filter choice "Fails". In journey 6 the key in the search box is the declared sample tapestryKey, and on both screens it stands for Rover.

No canvas journey walks these steps:

- The Builder Checking the Graph, step 5 (Working in the owner's graph). A link the owner sent opens the same place with the owner's route (B24). The role line "You are an admin here" and the web address in the top bar say whose instance the builder is reading (B1).
- The Builder Checking the Graph, step 6 (The check that ends every build), and The Owner Organizing Their Graph, step 7 (The first place they look). Each opens the Explorer on R3-Concepts and goes on as journeys 1 to 5 do. A link the reader kept opens the same place with its route (B24).
- The Owner Organizing Their Graph, step 1, and The Owner Who Is Not a Developer, step 1, each a first opening. The entry "Explorer" in the account menu opens R3-Concepts (B1).
- Three steps change the graph and wait for Phase 2 (D3): The Builder Checking the Graph, step 4 (Fixing a word's stored JSON); The Owner Organizing Their Graph, step 6 (Placing or moving an idea); and The Owner Who Is Not a Developer, step 4 (Changing the shape). Round 3 of the canvas draws no screen for a change.

## 5. Feature Specification

The first version only reads: it shows the graph and changes nothing in it (D3). Every reader is an instance's owner or one of its admins, because nobody else can open the Explorer (D1). Each subsection gives Purpose, Content (the data a screen shows), Behavior, Actions (what an instance's owner or admin can do there; none of it changes the graph), Traces to, Design (the page type, the behaviors and the canvas screens by name in the design guide) and Open questions (numbers in section 11). Counts are those of the owner's instance on 2026-12-08 unless a line gives another date, and every design call waits for the owner's review of the canvas (open question 56). The design guide binds on how a screen looks and reads, and the words file binds on every word. This document binds on what the first version holds.

### 5.1 The page frame: entry, top bar, role check, refusal and the terms panel

- **Purpose:** Every screen shares one frame. It lets an instance's owner or admin in and keeps everyone else out. It says whose instance the reader is reading, and it explains the brief's terms to a reader who has never met them.
- **Content:**
  - The entry "Explorer" in the account menu, the one new entry there (D11). It sits after "Tapestry Dashboard", and only an instance's owner or an admin sees it, a design call the owner has not confirmed (design call 26). The rest of the menu is the product's own, with the product's spelling, and the Explorer carries that same menu (D11). The page keeps the name "Explorer", and the settings page stays "Firmware Explorer" (D15).
  - The top bar, left to right: the Brainstorm wordmark; the page's name "Explorer" (X1); the instance's web address as plain text; the role line, "Your instance" (X2) for an instance's owner or "You are an admin here" (X3) for an admin; the link "What the terms mean" (X4); and the account button, named "Account menu" (X5). The page's name, the address, the role line and the link are the product team's additions to the brief's top bar (design call 25; open question 8). Every canvas screen shows the declared sample address home.tapestry.example.
  - The account menu's "Searching as", with the caption X6 on the Explorer only: "The Explorer shows everything this graph holds, whichever you choose." Its "Appearance" offers "System", "Light" and "Dark", and "System" follows the device.
  - The context row under the top bar: the list toggle "Show list" or "Hide list" (X16), the graph picker button (5.2), the trail with "Copy link" (5.4) and the search box (5.3). The list panel opens at the left and the preview panel at the right (B14), the layout "B with A's panels" (D47).
  - The terms panel. Its first line is X7: "The Explorer only reads. It changes nothing in the graph. You change your graph on the product's other pages, or an agent does." Every term follows in a fixed order, with its sentence and an example from this graph, or "None in this graph yet." (T-none) where the graph holds none. The five terms that carry no example (T30, T42, T48, T49 and T51) show no example line.
- **Behavior:**
  - The role check comes first. While it runs, the page shows the top bar and "Checking who is signed in…" (X21), and nothing of the graph loads. If it fails, the page shows X212 with "Try again". The role line is absent until the role is known.
  - A signed-in reader who is neither the instance's owner nor an admin gets the refusal (P13, D1): the title X22, the line X24 that names the account, and X25, which says what to do. A signed-out reader gets X26, X27 ("This address opens the same page after you sign in.") and the one filled button "Sign in" (X28). A refusal shows the top bar alone, with no role line, picker, trail or search, and no name of the thing the address asked for. On the canvas X23 names the reader by a declared sample key in place of X24.
  - A reader signed out during a visit sees X29 and "Sign in" alone in the main area, and after sign-in the same address opens (design call 86). No screen draws this state. Sign-in itself is the product's existing one.
  - Labels use the brief's terms exactly. A term with a hint is a button with a dotted underline: pressing or pointing opens its sentence, then "Example: " (X19), and Esc closes it. B1 lists the labels that carry a hint. The product team made labels that a newcomer can follow a must-ship line, and the owner has not confirmed it (open question 9).
  - The terms panel floats over the right of the page, and "Close" or Esc closes it. No alert sits in the top bar: a failure shows in the page.
  - "Searching as" changes nothing in the Explorer. Every list reads from everyone's point of view, which is the product team's reading of D2 (open question 6).
  - Light and Dark draw the same things with the same words. Round 3 drew twelve Dark screens and the loading and failure states (D10).
- **Actions:** open the Explorer from the account menu; read the terms panel and the hints; choose an appearance; sign in from a refusal; sign out. None changes the graph.
- **Traces to:** The Owner Organizing Their Graph, step 1 (First opening); The Owner Who Is Not a Developer, step 1 (First opening); The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized), for the terms panel and the hints; The Builder Checking the Graph, step 1 (First opening, on a fresh instance); The Builder Checking the Graph, step 5 (Working in the owner's graph), for the role line and the web address. The refusal traces to D1. "Appearance" traces to the owner's brief (no path step names it; D10 had Dark drawn).
- **Design:** P13; B1, B2, B34, B35; R3-TopBar, R3-TopBarMenu, R3-TopBarAdmin, R3-DarkTopBarMenu, R3-Refused, R3-RefusedSignedOut, R3-DarkRefused, R3-Terms, R3-Hint.
- **Open questions:** 6; 8; 9; 45 (keeping the Explorer to an instance's owner and admins does not make the graph private); 49 (the control panel's Tapestries entry points to the Explorer once the older pages retire, D11 and D27); 56 (design calls 25, 26, 86 and 89); 57 (words in place of pictograms in the top bar and the account menu).

### 5.2 The graph picker and the graph in view

- **Purpose:** A reader chooses what to look at: the whole graph or one tapestry. Every list, count and search then follows that choice.
- **Content:**
  - The picker button in the context row. It reads "Whole graph" (X8), or "Tapestry: {tapestry}" (X9) with the link "Whole graph" beside it.
  - A floating panel with two panes. The left pane, "Kinds of graph" (L12), lists five kinds with a count each (X60): "Whole graph", "Tapestry", "Brain", "One concept's own graph", "Other". "Whole graph" comes first, and the graph in view carries "In view" (X66). The right pane shows the kind the reader points at: its name as a plain heading with no hint, then names only, with no description.
  - On the owner's instance on 2026-12-08: "Tapestry" 7, seven names in name order, each a link: bot team, firmware, infinite harness, physics, tapestry protocol, test ontology, validation. "Brain" 0, with "No brains yet." (X61), as D5 keeps it. "One concept's own graph" 92 and "Other" 184, each with "You cannot choose these yet." (X62) and X63, and no names.
  - The counts 92 and 184 are inferred, because no saved read gives either. They follow the filing that D8 carries: a concept's concept graph is "One concept's own graph", and its property tree graph and core nodes graph are "Other". The option the owner chose reads "Keep the brief's four kinds with the canvas's mapping." That option keeps this filing, so the filing is the owner's decision (D8). Filing all three graphs under the first kind would give 276 and 0. The design guide's call 17 records the filing as the owner's choice.
  - With none of a kind, the right pane reads "This graph holds no tapestry yet." (X65) or "No other graphs in this instance." (X64).
- **Behavior:**
  - In the first version a reader chooses only "Whole graph" or a tapestry. The other kinds are listed and cannot be chosen yet (D8). Choosing them belongs to Phase 5, in the order the product team proposes (open question 44).
  - For a kind a reader cannot choose, the picker lists the count and one line and no names. The option of D8 says the kinds "are listed", and listing the names as plain text is the alternative (design call 6).
  - Choosing a graph opens that graph's Concepts table and starts a new trail (B13 rule f, B28). Esc closes the panel.
  - The graph in view decides what the lists, counts and search draw on. The whole graph holds every node (D32). A tapestry holds what D6, D42 and D43 name (5.8). The graph in view is part of the address (D9, 5.4).
  - The picker loads on its own. While it reads, a skeleton bar stands in place of each count, and "Reading the list of graphs…" stands over three bars in the right pane. If the read fails, X44 says the graph in view stays as it was, with "Try again".
- **Actions:** open the picker; point at a kind to see its names; choose the whole graph or a tapestry; go back to "Whole graph" from inside a tapestry. None changes the graph.
- **Traces to:** The Owner Organizing Their Graph, step 5 (Looking at one subject). The kinds a reader cannot choose yet trace to D5 and D8.
- **Design:** B3, B28, B34; the part R3-GraphPicker; R3-PickerOpen, R3-PickerBrain, R3-PickerOther, R3-DarkPickerOpen. Journey 3 of the design guide opens the picker and chooses physics.
- **Open questions:** 1 (on 2026-12-08 no operation listed every graph with its kind, and the picker needs every tapestry by name and a count for each kind); 3 (a tapestry that exists only as a signed record is absent); 44 (the order of Phases 3 to 6); 46 (what a brain's stricter rules are); 56 (design call 6).

### 5.3 Search and the results page

- **Purpose:** A reader finds a concept or a word by a term they remember, in its name, its description or the values of its fields. Each result says where the term was found.
- **Content:**
  - The search box in the context row, with a visible label: "Search the whole graph" (X10), or "Search the tapestry {tapestry}" (X11) inside a tapestry. It holds no placeholder text.
  - The search panel: up to eight results, and last the link "Open the results page" (X213).
  - Each result: the name as a link, its kind line, "Found in: {places}" (X54) and the passage, with the found term in semibold and underlined. A term found in several places lists each, as in "Found in: Description, definition, aliases".
  - The results page (P12): the kind line "Search · {graph}" (K25), the title "Results for “{words}”" (X52), the total "{n} results in {graph}" (X53), the rows, 25 to a page, and the pager. It has no tabs, no list toggle and no "Preview" on its rows.
  - On the canvas every result is assembled from real names, because search refused a reader with no sign-in when the product team read the owner's instance. The typed words "phys", "random walk", "geon" and "zebra" are sample input, and the total 54 on R3-SearchResults is a sample.
- **Behavior:**
  - What it matches (D25): a whole word or the start of a word, in names, descriptions and field values. "phys" finds "physics", and "geon" finds "Geon / 4-geon" and "geons". As drawn, letters in the middle of a word do not match (open question 30).
  - What it returns: words and concepts. A concept and its concept header are one result, the concept, and each node shows once. Search does not look in tag nodes, change entries, person nodes, placeholders or nodes outside every concept (D53). The Nodes table and a tapestryKey find those. A concept header with no superset in this graph is a row of the Concepts table, so search still finds it as a concept (5.10).
  - Order: matches in a name come first, then matches in a description, then matches in a field.
  - Search keeps to the graph in view, so inside a tapestry it returns nothing outside the tapestry (5.8).
  - One limit of today's search stays. A word whose JSON sits in the Tapestry LMDB, and no longer in the graph, is found by its name and description only. This is the product team's call, and the owner has not confirmed it (D25, open question 4). On 2026-12-08 no node on the owner's instance had a Tapestry JSON, so the limit touched no word there.
  - Two or more typed characters open the panel. With fewer it reads "Type two or more characters." (X56). The arrow keys move the marked result. Enter opens the marked result, or the results page when none is marked, and Esc closes the panel. No one-key shortcut moves focus to the box.
  - A pasted tapestryKey, or "tapestry:" followed by a key, gives one first result: "Open the node with this tapestryKey" (X55). A key that names nothing opens the not-found page (5.4).
  - A result opens with no route (B25), and its trail is built from where it sits (B13 rule f). The results page's address carries the typed words, and its trail reads graph › Search “{words}”.
  - While it reads, the panel and the results page show "Searching {graph}…" (X57), and earlier results stay until new ones arrive. On failure they show X42 with "Try again", and the typed words stay. With no match they show X58, and inside a tapestry the link "Search the whole graph" (X59) follows.
- **Actions:** type a term; move through the results and open one; open the results page and page through it; paste a tapestryKey; search the whole graph from inside a tapestry. None changes the graph.
- **Traces to:** The Owner Organizing Their Graph, step 2 (Finding something half remembered); The Owner Who Is Not a Developer, step 5 (Coming back); The Builder Checking the Graph, step 2 (Checking what they just built), where the builder finds a new thing by name or key. Success measure 4 of D28 rests on it.
- **Design:** P12; B15, B25, B34; R3-SearchOpen, R3-SearchResults, R3-SearchKey, R3-SearchNothing, R3-PhysicsSearch.
- **Open questions:** 1 (on 2026-12-08 the product's search matched whole words only and could not keep to one tapestry); 4; 19 (the concept a word opened from a result is seen from); 30; 51 (Second Brain's search).

### 5.4 Addresses, the trail, opening a node by its key, and Not found

- **Purpose:** A reader always knows the route they took and can go back along it. Any screen can be kept or sent as a link that opens the same place with the same route. A node's tapestryKey alone opens that node, so an agent or a tool can hand a person a link to each thing it touched.
- **Content:**
  - The trail in the context row, a navigation landmark named "Where you are" (X12). A step is the graph in view, a table or a node, with › between steps. Beside the trail stands "Copy link" (X13).
  - The address of every screen (D9). Its full form carries the graph in view; the page (a concept or a node by its tapestryKey, a relationship by its type and the tapestryKeys of its two ends); the tab, the picture or the tab of Advanced; the concept a word is seen from; a table's filter text, filter choice, sort and page; the words of a search; and the route. A node step of the route is its tapestryKey, and a table step is one short word.
  - The short form of an address: the instance's web address, then the Explorer's path for a node, then the node's tapestryKey (B16). Advanced shows it as "Address of this node", with "Copy link" and the line X200: "Only the owner and the admins of this instance can open this link."
  - The not-found page (P14): the frame, then one card of three lines. They are X49, "No node in this graph has this tapestryKey.", X50 with the key, and X51, "Check the key, or search by name.", with the links "Search the whole graph" and "Go to Concepts". Its trail reads "Whole graph".
  - The spelling of each form on R3-Addresses is a design proposal, shown with the declared sample host and key. Engineering sets the final spelling, and what each form carries binds.
- **Behavior:**
  - The trail follows the nine rules of B13. A link to a step already in the trail goes back to it and drops the later steps (a). Opening anything else from the page adds a step (b), and opening a name from a table adds two steps, the table and the node. A row of the list panel replaces the last step (c). The switch "Seen from" and a tab change no step (d, g; design call 38). Advanced is no step, and "Back to {name}" returns (h). The same node reached a second way is a new step, unless rule (a) applies (i).
  - With no route, the Explorer builds the trail from where the thing sits (rule f, D9). A concept reads graph › Concepts › {concept}. An element reads graph › Concepts › {the concept B11 picks} › Elements › {word}. A set or a superset reads graph › Concepts › {the concept it is a set of} › Sets › {set}. A property reads graph › Concepts › {the concept it is a property of} › Properties › {property}. A JSON Schema node, a primary property, a concept header opened as a word or another core node reads graph › Concepts › {its concept} › Core nodes › {node}. A relationship reads the trail of the node it runs from, then › Relationships › {type}. A node outside every concept, a tag node, a change entry, a person node or a placeholder reads graph › Nodes › {the thing}. The results page reads graph › Search “{words}”. Here "graph" stands for "Whole graph" or the tapestry's name. A search result, a Nodes table row, a pasted tapestryKey, a short address and a change of the graph in view each start a trail this way.
  - The owner asked the product team to keep track of the route, to let a reader share a link that keeps it intact, and to "try not to get tripped up by all these options" (D9). Round 3 settled the three trail cases that D9 sent to a design round, a call the owner has not confirmed (design call 7).
  - A trail of more than six steps shows the first two and the last three, with "… {n} more" (X17) between them. Pressing it shows the hidden steps in its place (design call 88).
  - A step's name longer than 32 characters is cut in the middle, in whole words: at most 14 characters, then " … ", then at most 16. "superset for the concept of physics manuscripts" reads "superset for … manuscripts", so two names that share their first words stay apart. A cut link keeps the whole name as its accessible name, and the page's main heading holds the whole name. The middle cut is design call 91, which the owner has not confirmed (open question 59).
  - A step whose name has not arrived shows its key cut to 8 characters. A concept header opened as a word reads its concept's name twice, as in "tag › Core nodes › tag" (design call 95).
  - The address keeps a route longer than twelve steps as its first two and last ten, and the trail shows "… earlier steps not kept" (X18) in place of the steps it did not keep (B13). The address leaves out the two panels, an open hint, the terms panel, an opened row, the viewer of Advanced and a picture's zoom, position and selection (design call 52).
  - On opening an address, a step whose node is gone drops, and the trail shows "… earlier steps not kept" (X18). If the graph no longer joins a word to the concept it was seen from, the page falls back to B11 and the Explorer rewrites the address. A page whose own node is gone shows the not-found page. An address the Explorer cannot read opens the node it names with no route, or the not-found page. Inside a tapestry, a node the tapestry does not hold follows B28 (5.8).
  - The browser's Back returns to the address before, trail included. The switch and a change of tab each add a history entry.
  - "Copy link" reads "Copied" (X14) for two seconds, or shows X15 when the browser refuses.
  - A name opens what B25 gives. A concept's name opens its overview, a name in any other table opens that node's page, and a Nodes table row or a search result opens with no route.
  - An agent or a tool hands a person the short address and opens no page itself (D18, D24). The first version also says what that link looks like and where an agent or a tool reads the form. That is the product team's addition, and no place for it is named yet (open question 7). A list of what changed comes in a later phase (D24), which the product team places in Phase 3 (open question 44).
- **Actions:** go back along the trail; show its hidden steps; copy the link of any screen; open a node from its short address or a pasted tapestryKey; use the browser's Back and Forward. None changes the graph.
- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together); The Owner Organizing Their Graph, step 4 (Judging what an agent made); The Owner Organizing Their Graph, step 7 (The first place they look); The Builder Checking the Graph, step 2 (Checking what they just built); The Builder Checking the Graph, step 5 (Working in the owner's graph).
- **Design:** P14; B13, B16, B24, B25, B35; R3-TrailRules, R3-Addresses, R3-WordNoRoute, R3-SearchKey, R3-NotFound, R3-PhysicsOutside (the middle cut on two set names). Journey 6 of the design guide opens a node by its key.
- **Open questions:** 7; 19 (the concept a word opened with no route is seen from, which sets the trail of rule f for an element); 56 (design calls 7, 38, 52, 53, 88 and 95); 59 (the cut of a long name).

### 5.5 The Concepts table

- **Purpose:** The Explorer opens here. A reader sees every concept the graph in view holds, with counts they can check, and where each concept sits in relation to the concept word.
- **Content:**
  - The page head: the kind line "Graph · everything this instance holds" (K1) and the title "Whole graph", with no sentence under it. Then the tabs "Concepts", "Nodes" and "Picture" (X172), and one card: the caption CP1, the filter choices, the filter box, the total line, the table and the pager.
  - The headings (X86): "Name", "Sets", "Properties", "Elements", "Sits under". A disclosure triangle shows a concept's description under its name, three lines, then "Show all" (X70). Each row ends with "Preview" (X69).
  - The counts follow D7. Each equals the rows of that concept's own table: every set including the superset, every property including the primary property, and every element reached through the concept's sets, counted once, down the class thread to any depth (D43). On 2026-12-08 the product's own list of concepts counted otherwise: one property for every concept, nothing past five levels down, and only some kinds of node as elements (open question 1).
  - "Sits under" reads one of five (X88 to X92): "This is the concept **word**"; "Under **{concept}**, then **{concept}**"; "Under **{concept}**. Outside the concept **word**"; "Under no other concept. Outside the concept **word**"; "No superset in this graph". Each concept's name in the cell is a link.
  - The whole graph held 98 rows on the owner's instance on 2026-12-08: 92 concepts with a superset, and 6 concept headers by other authors with no superset in this graph (D41). Each of the six reads 0, 0, 0 and "No superset in this graph", and nothing marks its author (D2, D36). Six names stand on two rows each, because two concept headers share each name.
  - The filter choices (X87): "All {n}", "The concept **word** and what sits under it {n}", "Outside the concept **word** {n}", "No superset in this graph {n}". On the whole graph they read 98, 27, 65 and 6. The counts 27 and 65 are inferred until a read of each concept settles them.
- **Behavior:**
  - The table lists everything the graph in view holds, whoever wrote it, with no mark on any row (D2). Inside a tapestry it lists the concepts that the tapestry's own list names, with the four filter choices at that tapestry's counts (5.8).
  - It opens sorted by name, A to Z. Each heading holds two buttons: the term with its hint, then the sort button. The sort button reads "Sort", "A to Z" or "Z to A", or "Low to high" or "High to low" on a number (X78) (design call 33).
  - A table of more than 25 rows shows 25 rows to a page, each 48 px high, with "Previous" and "Next" (X71) and the total "{a} to {b} of {n}" (X72), as in "1 to 25 of 98" (design call 30). A last page of one row reads "Row {n} of {n}" (X75). A table of more than 40 pages adds the box "Go to page" (X76). A page number past the end opens the last page (design call 88).
  - The filter box "Filter these concepts by name" (X79) shows when the table holds more than 10 rows (B4). It filters the whole table by name, on every page, and stands apart from search (design call 29). Typing, a filter choice or a sort returns to page 1, and the total then reads "{m} of {n} {things}" (X73). Above 25 matches it reads "{a} to {b} of {m} that match, of {n}" (X74). A filter that matches nothing reads X80, with "Clear the filter".
  - The name is the link, and the rest of a row is no control (design call 28). A concept's name opens its overview (B25).
  - The counts and "Sits under" can arrive after the names, with a skeleton bar in each cell until then. If they fail, a cell reads "Not counted" or "Not read" (X40), and the strip X43 stands over the card with "Try again".
  - A graph in view with no concept reads L16, "No concepts yet.", and says where a person adds concepts. No screen draws it (design call 85).
  - The choice "Outside the concept **word** {n}" lets a reader find a concept the concept word does not reach, the first part of the owner's test in D29. Bringing such a concept under the concept word is a change, for Phase 2 (open question 15).
- **Actions:** sort; filter by name or by choice; page; show a description; open a preview; open a concept, or a concept named in "Sits under". None changes the graph.
- **Traces to:** The Builder Checking the Graph, step 1 (First opening, on a fresh instance); The Builder Checking the Graph, step 2 (Checking what they just built); The Builder Checking the Graph, step 3 (Tracking down what is broken), where a count is off; The Owner Organizing Their Graph, step 1 (First opening); The Owner Organizing Their Graph, step 3 (Seeing how it hangs together), for "Sits under"; The Owner Who Is Not a Developer, step 1 (First opening). Success measure 3 of D28 checks every count.
- **Design:** P1; B4, B5, B25, B34; R3-Concepts, R3-ConceptsPage2, R3-ConceptsPreview, R3-ConceptsOutside, R3-FilterNothing, R3-LoadingConcepts, R3-NarrowConcepts, R3-DarkConcepts, R3-DarkLoading. Journeys 1 to 5 of the design guide start on R3-Concepts.
- **Open questions:** 1; 6 (from the instance owner's point of view the 16 nodes by other authors would drop out); 15; 17; 22 (whether the count of properties includes fields with no property node); 37; 56 (design calls 14, 28, 29, 30, 33, 85 and 88).

### 5.6 The Nodes table

- **Purpose:** A reader lists every node the graph in view holds, words and nodes that are not words alike, and narrows the list by label. It reaches a node that no concept reaches.
- **Content:**
  - The same head and tabs as the Concepts table. One card holds the caption CP2, "Every node this graph holds. Most are tag nodes, and each tag node holds one piece of another node's record.", then the label buttons, the filter box, the total line, the table and the pager.
  - The headings (X168): "Name", "Kind", "Labels", "Concepts". "Kind" is one of six (X169): "word", "tag node", "change entry", "person node", "placeholder", "outside every concept". "Labels" shows the stored labels as square tags. "Concepts" shows, for a word, the first two concepts the graph joins it to, then "and {n} more" (X82).
  - A node with no name of its own shows a worked-out name with the caption "no name of its own" (X84): "json tag node of {name}", "{type} tag node of {name}", "{operation} · {date}" for a change entry, "person {8 characters}…" and "placeholder for {name}".
  - The label buttons, each "{label} · {meaning} · {count}" (X170). On the owner's instance on 2026-12-08 the whole graph held 29,320 nodes: TapestryNode 29,320 (every node), NostrEventTag 19,241 (tag nodes), GraphChange 6,190 (change entries), ListItem 2,933 (items and elements), NostrUser 855 (person nodes), NostrEvent 618 (nodes made from a signed record), Property 470 (property nodes), Set 181 (sets), ListHeader 98 (headers), Superset 96 (supersets), ConceptHeader 92 (this instance's concept headers) and JSONSchema 92 (JSON Schema nodes).
  - On the canvas: no saved read lists every node, so the product team assembled the first page of R3-Nodes from real names that hold no person's name. On R3-NodesLabels the change entry rows are samples, and the total 25,431 is the sum of two label counts.
- **Behavior:**
  - Every node is a row, tag nodes, change entries and person nodes included (D32). With no label pressed the table lists every node. Pressing several labels lists the nodes that carry any of them, and the total reads as in "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange" (X171). The table keeps this one filter by label (design call 4).
  - It sorts by name, and nodes with no name of their own come last. It offers a sort on "Name" and on "Labels", and none by date (design call 62). A list of what changed lately belongs to a later phase (D24), which the product team places in Phase 3 (open question 44).
  - The shared rules of B4 hold: the description on request, "Preview" at the end of each row, 25 rows to a page and the filter box "Filter these nodes by name" (X79).
  - A row opens with no route (B25). A word opens as a word, seen from the concept B11 picks (open question 19). A tag node, a change entry, a person node, a placeholder or a node outside every concept opens as a node that is not a word (P10).
  - A header, a set or an item that no concept reaches is not a word, and its row reads "outside every concept" (D53). On the owner's instance on 2026-12-08 there were twelve: six concept headers by other authors, four supersets and two other items. Which of the other rows read "word" follows the product team's reading of D39, which the owner has not confirmed (open question 21).
  - A person node shows no name, only its public key cut to 8 characters (open question 33).
  - A graph in view with no node reads L17, "No nodes yet." No screen draws it (design call 85).
- **Actions:** press and release label buttons; filter by name; sort by name or by labels; page; show a description; open a preview; open a node. None changes the graph.
- **Traces to:** the owner's brief (no path step names it; D4 keeps it). D32 decides that it lists every node.
- **Design:** P2; B4, B25, B27, B34; R3-Nodes, R3-NodesLabels.
- **Open questions:** 1 (on 2026-12-08 no operation listed every node with its labels); 10; 19; 21; 33; 56 (design calls 4, 62 and 85).

### 5.7 The picture of a graph

- **Purpose:** A reader takes in at one glance how the concepts of the graph in view hang together: each concept header with its superset, and a line where two concepts join.
- **Content:**
  - The tab "Picture" of the whole graph (P3): the line "Select a concept to see its lines to other concepts." (X185), the filter box, the picture and its foot.
  - Each concept header paired with its superset, the superset a fixed distance below, as the owner's brief asks. Every node is a card with its name and a caption for its role (X183), so no shape carries meaning alone. On the owner's instance on 2026-12-08 the whole graph held 92 pairs and 6 lone concept headers. On the canvas the names of the 92 supersets are inferred from each concept's plural name.
  - Solid lines for relationships the graph holds: IS_THE_CONCEPT_FOR inside each pair, and IS_A_SUPERSET_OF between two supersets the picture draws.
  - A dashed line where two concepts join (D45): a property of one takes its values from the other, or a set of one sits inside a set of the other. One dashed line stands for every property and set that joins the same two concepts, and it shows only where no solid line already joins the two pairs (design call 49).
  - A concept that takes values from itself draws no line. Its pair carries the text button "Takes values from itself · {n} properties" (X184) under the header (design call 49). A concept header with no superset stands alone, and its preview reads "No superset in this graph".
  - The foot: the legend X182, the sentence X181, the text buttons "Zoom in", "Zoom out", "Fit all" and "Reading size" (X180), the relationship types under "Relationship types" (L9), and last "{table} holds the same content as a table." (X188) with "Open {table}".
- **Behavior:**
  - The picture of the whole graph opens at reading size: pairs in rows of five, in name order, with readable names, in a box that scrolls. "Fit all" shows every concept as a small mark with no name, and the pairs that match the filter and the selected pair take the accent. On the whole graph a line between two pairs shows for the selected pair only, and the line inside each pair always shows (open question 29).
  - Selecting a node or a line opens the preview panel (B14). The preview of a dashed line lists each relationship behind it, one row each, with its plain sentence where a simple rule gives one (D46) and a link to its page.
  - IS_THE_CONCEPT_FOR and IS_A_SUPERSET_OF open pressed, and HAS_ELEMENT opens unpressed. Pressing HAS_ELEMENT draws it from a superset to a concept header directly in it. No screen draws that state (open question 20).
  - The filter box filters by name, and a pair that does not match keeps its place and turns muted. On R3-GraphPictureAll the filter "phys" marks 10 concepts.
  - The picture draws no superset whose concept header is outside the graph in view (design call 50). Inside a tapestry it draws every line (5.8).
  - Tab moves through the nodes in name order, then through the lines. Scroll zooms only after the picture has focus. No motion: a change of state is instant (B35).
  - While it reads, a skeleton stands under "Drawing the picture of {name}…" (X189). If it fails, X45 names the table that holds the same content, with "Open {table}".
  - B22 also gives the three pictures of one concept, "Main", "Property tree" and "Set tree" (X179), which a concept's page carries.
- **Actions:** select a node or a line and read its preview; zoom, drag, fit all or return to reading size; filter by name; press HAS_ELEMENT; open the table that holds the same content. None changes the graph.
- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together). D4 keeps the pictures in the first version, and D45 sets the line between concepts.
- **Design:** P3; B14, B22, B34, B35; R3-GraphPicture, R3-GraphPictureAll, R3-LoadingPicture.
- **Open questions:** 20; 26 (inside a tapestry); 29; 56 (design calls 49 and 50).

### 5.8 A tapestry as the graph in view, and a tapestry's page

- **Purpose:** A reader narrows the Explorer to one subject. The lists, the counts, search and the picture then draw on what that tapestry holds.
- **Content:**
  - The page head (P4): the kind line "Graph · a tapestry, a group of concepts woven together" (K2), the tapestry's name as title, and its description, six lines, then "Show all" (X70). Then the tabs "Concepts", "Nodes" and "Picture" (X172).
  - The context row reads "Tapestry: {tapestry}" (X9) with the link "Whole graph" beside it, and the search label reads "Search the tapestry {tapestry}" (X11).
  - What a tapestry holds (D6, D42, D43). First, the nodes and relationships its own JSON lists. Then, for each member concept, what that concept's own graphs list: the graphs its core nodes graph names. Last, each member concept's class thread to any depth, every set under the superset and every element in them. No tag node is in a tapestry. On 2026-12-08 no graph on the owner's instance listed a set other than a superset, or any element. By the lists alone the physics tapestry held about 30 nodes and none of its 71 ideas.
  - Concepts: the concepts that the tapestry's own list names, with the four filter choices at the tapestry's counts. A concept header that is in the tapestry only as an element of another concept shows under that concept's Elements (design call 16). On 2026-12-08 physics held three rows of sets, properties and elements: physics glossary entry 32, 16, 55; physics manuscript 5, 23, 14; physics stub 1, 6, 2. Its total line reads "3 concepts".
  - Nodes: the headings of the Nodes table and one more, "In by" (X173), which reads "the tapestry's list", "a concept's graph" or "a class thread", with the hint X174 and the caption CP9. The label buttons list only the labels this tapestry holds, as "{label} · {meaning}" with no count (L22, design call 92). On R3-PhysicsNodes the eight labels, the values of "In by" and the total 172 are inferred.
  - Picture: B22, with every line drawn. From the reads of 2026-12-08, the picture of physics draws three pairs, one dashed line from physics manuscript to physics glossary entry, and X184 on physics glossary entry and on physics manuscript. Physics stub joins nothing. The picture of bot team draws six pairs and nine dashed lines, with X184 on grok bot, memory fact and ruling, the last inferred.
- **Behavior:**
  - A tapestry's page has no Relationships tab. The previews in its picture name its relationships (open question 27).
  - The picture draws a join when the graph holds the relationship and both concepts are in the tapestry. The preview of a join says for each property whether the tapestry's own list names it (X187). Where the tapestry's own list and the graph differ, the picture follows the graph (open question 26). On 2026-12-08 the tapestry bot team listed six concept headers and five supersets.
  - Search keeps to the tapestry. With nothing found, the link "Search the whole graph" (X59) offers the whole graph, and the graph in view changes only when the reader chooses it.
  - The edge of the tapestry (B28). A link to a node the tapestry does not hold stays a link, and a link by key of this kind carries "outside {tapestry}" (X241). Opening it changes the graph in view to the whole graph: the picker button changes, the trail gains the step, and the line X67 says so with the link "Back to {tapestry}". The same line shows when an address or a pasted tapestryKey names such a node (open question 25). The state "outside physics" on the canvas is a declared sample.
  - A node the tapestry lists and the graph does not hold stays a row with no link, "Not in this graph · {slug}" (X175), and the total reads "{n} listed, {m} in this graph" (X176) (B29, design call 44). No real tapestry lists such a node, so R3-TapestryMissing is a sample.
  - A tapestry that lists no concept reads L16 on its Concepts tab and "Nothing to draw. This tapestry lists no concept." (X190) on its picture.
  - The Explorer shows only what the graph holds, so a tapestry that exists only as a signed record does not appear (open question 3). Success measure 4 of D28 needs the physics tapestry in the graph. On 2026-12-08 its node carried no mark of a signed record.
  - A tapestry has three uses (D14). Showing one to other people and teaching from one happen on a separate public page, designed later (D23), which the product team places in Phase 4 (open question 44). In the first version the Explorer serves the first use: finding a way around one part of a person's own graph.
- **Actions:** choose a tapestry in the picker; read its concepts, nodes and picture; search inside it; follow a link out of it and come back with "Back to {tapestry}"; return to the whole graph. None changes the graph. Making a tapestry and changing its members belong to Phase 2 (D3).
- **Traces to:** The Owner Organizing Their Graph, step 5 (Looking at one subject); The Owner Organizing Their Graph, step 2 (Finding something half remembered), inside a tapestry; The Owner Who Is Not a Developer, step 5 (Coming back). The owner's real case, the Physics tapestry, traces to D22.
- **Design:** P4; B15, B22, B28, B29, B32; R3-Physics, R3-PhysicsNodes, R3-PhysicsPicture, R3-PhysicsSearch, R3-PhysicsOutside, R3-BotTeamPicture, R3-TapestryMissing, R3-DarkPhysicsPicture. Journey 3 of the design guide walks one tapestry and a search inside it.
- **Open questions:** 1 (counts and search kept to one tapestry need reads the product lacked on 2026-12-08); 3; 25; 26; 27; 44; 56 (design calls 16, 43, 44 and 92).

### 5.9 One concept: overview, tables and pictures

- **Purpose:** Show one concept as a whole. The page says what the concept is and how much it holds. It says where the concept sits among the others, and it puts each of its parts one step away. A reader sees which of its words fail its JSON Schema without opening each one (D26).
- **Content:**
  - The head: the kind line "Concept · a category of words" (K3), the concept's name as title, and the sentence that K3 gives. Seven tabs follow (X177): "Overview", "Elements", "Sets", "Properties", "Core nodes", "Relationships" and "Pictures".
  - What the page draws on (D42, D43): the nodes and relationships that the concept's own graphs list, and its class thread to any depth. Its own graphs are the property tree graph, the concept graph, the core nodes graph and any further graph that the core nodes graph names. The class thread brings in every set under the superset and every element in them.
  - "Overview" (B6): the rows "Names" and "Description"; the three counts as links to their tables (X94); the card "Under which concepts" (X95), with one line for each step of the chain (X96); the card "Tapestries that list this concept" (X98); and the quiet link "Open the concept header as a word" (X99).
  - "Elements" (B7): every element reached through the concept's sets, each once. Its headings (X102) read "Name", "Directly in these sets" and "Checked against the JSON Schema of **{concept}**". The last holds the mark that this concept's JSON Schema gives the word.
  - "Sets" (B31): every set under the superset, the superset included, with "Sits inside" and "Elements directly in it" (X121).
  - "Properties" (B9): every property node that the graph joins under the primary property, to any depth, the primary property included. Its headings (X116) read "Field name", "JSON type", "Required", "Parent property" and "Takes its values from".
  - "Core nodes" (B31): eight rows in a fixed order, from the concept header to the core nodes graph, with "Role", "Name" and "Labels" (X122).
  - "Relationships" (B8): the relationships that the concept's own graphs list and those along its class thread. Its headings (X112) read "From", "Relationship type", "To" and "Listed by". "Listed by" names the graph that lists the row, or the class thread (X113).
  - "Pictures" (B22) holds three pictures (X179). "Main" draws the concept header in the middle, the JSON Schema node to its left with the caption "JSON Schema · validation node", and the superset below. "Property tree" draws the JSON Schema node, the primary property and every property under it, joined by IS_A_PROPERTY_OF. "Set tree" draws the superset and every set under it, joined by IS_A_SUPERSET_OF.
- **Behavior:**
  - Counts follow D7. Each count on "Overview" equals the rows of its own table. Sets include the superset, and properties include the primary property. Every element reached through the concept's sets counts once. On 2026-12-08 the product's own list of concepts counted otherwise, and engineering decides how the first version gets counts that follow D7 (open question 1).
  - A mark in "Elements" equals the mark that the word's own page gives for this concept, by the rules of 5.11. A "Fails" shows its first reason, then "and {n} more reasons" (X106). A "Could not be checked" shows its reason and its line. Opening a row shows every reason.
  - The filter choices read "All {n}", "Passes {n}", "Fails {n}" and "Could not be checked {n}" (X103). So the table names the words that could not be checked too. A column of marks with a filter by mark is the product team's way to meet D26, and the owner has not confirmed it (design call 3).
  - While the marks arrive, a cell reads "Checking…" and the filter reads "Checked {m} of {n}" (X104). The three mark choices and the sort on the marks column wait until the Explorer has checked every element (X105). If the marks fail, the rows stay and each cell whose mark did not arrive reads "No mark" (X39). A strip then reads X36, with X37 or X38, and offers "Try again". The three mark choices then show no count, and a reader cannot use them (X105). The sort on the marks column stays usable. A cell never reads "Could not be checked" for a mark that has not arrived.
  - For a concept outside the concept word, the card "Under which concepts" ends with X97. It says that the JSON Schema of the concept word does not check this concept's elements, and that the Explorer cannot change this. Here a reader identifies and diagnoses such a concept. The product team reads those two parts of the owner's test in D29 as reading, and the fix as a Phase 2 change (open question 15).
  - Fields that the JSON Schema names with no property node go in a note under the Properties table (X119), and the count leaves them out (open question 22). A concept with only its primary property shows X120. "JSON type" shows the plain word and the stored word, as in "text (string)" (X117). "Takes its values from" names the concept as a link, or reads "No concept".
  - A type filter stands above the Relationships table. It opens with every type on except HAS_ELEMENT, and X114 says that the Elements tab lists those. A reader can add HAS_ELEMENT. The product team made this call and the column "Listed by", and the owner has confirmed neither (design calls 5 and 46).
  - In every picture each node is a card with its name and a caption for its role (X183). Selecting a node or a line opens the preview panel (B14). The foot holds the legend (X182), the zoom buttons (X180) and the link to the table with the same content (X188). Tab moves through the nodes in name order, then through the lines. A change of state is instant, with no motion (B35). "Pictures" opens on "Main".
  - The Property tree leaves out the set of properties, because no IS_A_PROPERTY_OF joins it, and the Core nodes table lists it (design call 93). In the Set tree a set inside several sets has a line to each.
  - The preview of a line and its accessible name carry a plain sentence for its relationship type where a simple rule gives a true one, and none elsewhere (D46).
  - A concept with no elements shows "No elements yet." and X108, which says where elements come from. On 2026-12-08 the concept image was such a concept. A concept with no JSON Schema has no marks column and shows X110, and its Core nodes table reads "JSON Schema · Not set" (B33). No concept lacked a JSON Schema on 2026-12-08, so every screen of that state is a declared sample.
  - Real case, from reads of the owner's instance on 2026-12-08: the concept dog held one element, Rover. Its only property node was its primary property, and its JSON Schema named three fields with no property node: slug, breed and name. On the canvas its Relationships table opens on 8 rows, and holds 9 with HAS_ELEMENT.
- **Actions:** Choose a tab, or open a count's table. Sort, filter and page any table (B4), and choose a mark filter on "Elements". Show a row's description, preview a row or open a name. Select a node or a line in a picture, zoom, and move between "Main", "Property tree" and "Set tree". None of these changes the graph (D3).
- **Traces to:** The Builder Checking the Graph, step 1 (First opening, on a fresh instance), step 2 (Checking what they just built) and step 3 (Tracking down what is broken). The Owner Organizing Their Graph, step 3 (Seeing how it hangs together). The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized). The three pictures come from the owner's brief, and D4 keeps them.
- **Design:** P5, with B6, B7, B31, B9, B8, B22 and B33. Every table follows B4, and each part loads on its own (B34). Screens: R3-Dog, R3-DogElements, R3-DogSets, R3-DogProperties, R3-DogCoreNodes, R3-DogRelationships, R3-DogPictureMain, R3-CustomNip, R3-CustomNipElements, R3-CustomNipSetTree, R3-GrokBotProperties, R3-GrokBotPropertyTree, R3-JsonSchemaConcept, R3-GraphElementsFailing, R3-ElementsChecking, R3-RelationshipElements, R3-EmptyConcept, R3-LongDescription and R3-FailurePart, with the Dark twins R3-DarkDog, R3-DarkFailurePart and R3-DarkEmptyConcept. Journey 1, journey 2, journey 4 and journey 5 of the design guide pass through this page. The owner has not reviewed round 3 (open question 56).
- **Open questions:** 1, 15, 22, 23, 24, 37, 56.

### 5.10 A concept header with no superset

- **Purpose:** Show a concept header that this graph holds with no superset. The reader learns that the header exists and why it holds nothing here.
- **Content:**
  - The kind line "Concept · a concept header with no superset in this graph" (K4) and the header's name as title.
  - Two lines under the title. X100: "This concept header has no superset in this graph, so it has no sets, properties or elements here." X101: "This graph holds 1 of its 8 core nodes."
  - Two tabs (X178): "Overview" and "Relationships".
  - "Overview" holds the rows "Names" and "Description", the three counts as 0, 0 and 0, and the quiet link "Open the concept header as a node" (X242).
- **Behavior:**
  - The Concepts table lists each such header as a row with counts of 0 (D41). Its "Sits under" cell reads "No superset in this graph" (X92), and a filter choice of that name gathers these rows (B5).
  - Nothing on the page or in its row says who wrote the header (D2). Its author shows in "Advanced" only, which the reader reaches from its node page (D36).
  - No concept reaches such a header, so it is not a word (D53). Opened as a node, it is a node outside every concept (5.16).
  - In the picture of a graph the header stands alone. Its preview reads "No superset in this graph" with the line X100.
  - B30 names the tab "Relationships" and says nothing of what it lists, and no screen draws it open (open question 61).
  - Real case: on 2026-12-08 the owner's instance held six concept headers by other authors, and none had a superset in this graph. The older Concepts page left them out. Six names stood on two rows each in the Concepts table, so a reader meets two rows with one name. The screen draws the concept header tag by another author.
  - A page of its own with two tabs is the product team's call, and the owner has not confirmed it (design call 39).
- **Actions:** Read the page, open the header as a node, or open "Relationships". None of these changes the graph (D3).
- **Traces to:** No path step names it. D41 put it in, following D2.
- **Design:** P6, with B30, and B5 for its row in the Concepts table. Screen: R3-HeaderNoSuperset. The owner has not reviewed round 3 (open question 56).
- **Open questions:** 56 and 61.

### 5.11 One word

- **Purpose:** Show one word in plain words: its fields, what it is checked against, each mark with its reason, and the concepts it belongs to. Technical detail stays one step away, in "Advanced".
- **Content:**
  - What a word is (D39): a node whose data is expected to be JSON. A node that no concept reaches is not a word (D53). For a node that a concept reaches, the Explorer reads D39 from the graph by the product team's reading, which the owner has not confirmed (open question 21). An element of a concept is a word when that concept's validation node is a JSON Schema, and on 2026-12-08 every concept's was. A tag node, a change entry, a person node, a placeholder and a node outside every concept are not words (5.16).
  - The head (B10): the kind line, the title and one sentence. The kind line reads "Word · an element of **{concept}**" (K5) for one concept and "Word · an element of {n} concepts" (K6) for several. A word is an element of at least one concept (D53), so K7, "Word · an element of no concept", is retired.
  - When the word fails the concept it is seen from, the "Fails" mark, its first reason and the reason's line stand under the title. Then come the switch "Seen from: {concept}" (X124), or the line X125 for a word of one concept (5.12), and the tabs "Overview" and "Relationships" with the quiet link "Advanced" last (X126).
  - The tier line, a quiet row over the fields card, names the tier and the reason for it (TL1 to TL7). The tier name carries a hint, one of the hints that serve a reader new to the terms (open question 9).
  - The fields card at "Tier 2, schema-driven": the fields that the JSON Schema names in the section of the concept the word is seen from, each a field name with its value (B12).
  - The fields card at "Tier 1, generic": "Name" and "Description", with "Not set" for a missing one (X83). A concept header shows "Names". The link "Everything else this word holds is in Advanced." (X128) follows. The description shown is the one in the section of the concept the word is seen from, or else the word's own.
  - The card "Validation nodes" (X130): one row for each JSON Schema of the concepts the graph joins the word to. A row holds the JSON Schema node's name as a link, the concept, the mark, every reason and its line. The row of the concept the word is seen from carries "seen from here" (X131).
  - The card "Which concepts it belongs to" (X134): one row for each concept the graph joins the word to, with the sets of that concept that hold the word directly (X135). The word types from the word's own JSON follow (X136). A note says when they name more than the graph does (X137). The graph decides what a word belongs to (D29).
- **Behavior:**
  - Each validation node of the word gets one of three marks: "Passes", "Fails" or "Could not be checked" (D31). Each mark carries its reason in plain words (RS1 to RS11), with a line under the reason (RL1 to RL6). The Explorer builds every reason by rule from what the check returns. A finding with no rule shows RS8 and "Show details" (design call 19). The rules (D30, D33):
    1. The Explorer reads the JSON Schema strictly. A part the JSON Schema requires and the word lacks is a fail.
    2. Where the JSON Schema asks for a part that only building adds, the Explorer looks for it in the Tapestry JSON. On 2026-12-08 that part was graphContext. With no Tapestry JSON the word fails. With no build date on the node, the reason says the word has not been built (RS4). Where a build ran and the Tapestry LMDB holds no Tapestry JSON for the word now, the reason names the date of the build (RS5). The product has no check that says a Tapestry JSON is behind, so a pass can rest on a Tapestry JSON built before the word's last change.
    3. The Explorer judges everything else on the word's JSON in the graph, which the json tag node held on 2026-12-08. Which place this rule reads once tapestryValue holds JSON is open, and so are two more cases (open question 32).
    4. "Could not be checked" covers three cases: the word holds no JSON document, the Explorer cannot read its JSON, or the Explorer cannot use the JSON Schema. Rule 4 comes before rule 2. So a word with no JSON document shows "Could not be checked".
    5. Every fail carries a reason: the part, and what is wrong with it.
  - The marks are stricter than the product's own tools, by the owner's decision (D54). A word with no Tapestry JSON gets "Fails" where the product's write check answers "waiting" and its list of the words that do not fit a concept leaves the word out. "Advanced" marks each place with nothing set aside. The tools judge a word's own JSON with the parts worked out from the graph set aside, as two engineering decision records say. So the Explorer and the tools give a word that has not been built different marks, and neither changes to agree.
  - Fact, 2026-12-08: no word on the owner's instance had a Tapestry JSON. So every word that the graph joined to the concept word and that held JSON failed it, with the reason RS4 or RS5 and the line RL1. The instance held an older JSON Schema of the concept word, which failed each such word a second time on its word types, with the line RL2 (open question 23). A reinstall of firmware by an instance's owner clears that second reason. A word joined to the concept word that holds no JSON document, such as each of the 22 records of a relationship, got "Could not be checked".
  - No line under a mark says whether anything is lost. The Owner Who Is Not a Developer expects one at step 3, and the words file lists this among its calls on wording that the owner has not confirmed (open question 60).
  - The mark for the concept the word is seen from decides the tier. "Passes" gives "Tier 2, schema-driven". "Fails" or "Could not be checked" gives "Tier 1, generic" and points to "Advanced" for the rest. So the switch can change the tier. This follows the owner's brief, and the design guide lists the fall to Tier 1 among the calls the owner has not confirmed (design call 8).
  - "Tier 3, custom" is out of the first version, as the owner's brief says, and no Tier 3 view exists. The page leaves room for one: the tier lines TL8 and TL9, with the buttons "Show Tier 2" and "Show Tier 3", wait until a Tier 3 view exists (open question 47).
  - The Explorer works a mark out when the reader opens the page and keeps none (open question 24). Until the mark arrives the tier line reads TL6, and the fields card shows name and description over skeleton rows. If the check does not run, the tier line reads TL7, and "Validation nodes" holds X36 with "Try again".
  - A link by key is "tapestry:" and a tapestryKey inside the word's JSON (B12). The first version follows such links, and making them waits for Phase 2 (D35). A link that is the value of a field shows its target's name as a link. A link in text shows its own words as the link, and pointing at it shows the target's name (D40). A link whose target the graph does not hold shows as plain text with the caption X144.
  - In a field whose property takes its values from a concept, plain text carries X142, and a link to a node outside that concept carries X143. No screen draws X143 (design call 94). Inside a tapestry, a link to a node outside it carries "outside {tapestry}" (X241) and follows B28 (open question 25). A caption changes no mark (design call 23).
  - A header, a set or an item that no concept reaches is not a word, and opens as a node outside every concept (D53, 5.16). The word page that B19 drew for it, with K7, TL5 and X132, is retired. On 2026-12-08 the owner's instance held twelve such nodes: six headers by other authors, four supersets and two other items.
  - A word that lacks the section of the concept it is seen from shows X129 in the fields card, and its mark follows the rules as usual (B33). An element of a concept with no JSON Schema opens at Tier 1 with the tier line TL4. Its card "Validation nodes" lists the JSON Schemas of the other concepts the graph joins it to, or reads "Nothing checks this word." (X133). No concept lacked a JSON Schema on 2026-12-08, so this state is a declared sample (B33).
  - The page says nothing of who wrote the word (D36). "Advanced" judges each place that holds the word's JSON on its own, so its marks can differ from the word's mark (B21, RA1, open question 31).
- **Actions:** Open the switch and choose a concept (5.12), the tab "Relationships" (5.13) or the quiet link "Advanced". Open a JSON Schema node from "Validation nodes", a set from "Which concepts it belongs to", or a link by key. Open the hint on a term. None of these changes the graph (D3).
- **Traces to:** The Owner Organizing Their Graph, step 2 (Finding something half remembered) and step 4 (Judging what an agent made). The Builder Checking the Graph, step 2 (Checking what they just built) and step 3 (Tracking down what is broken). The Owner Who Is Not a Developer, step 3 (Meeting a failing mark).
- **Design:** P7 and its three tiers, with B10, B12 and B33. Screens: R3-Rover, R3-NarrowRover, R3-DarkRover, R3-WordFails, R3-DarkWordFails, R3-WordMixed, R3-RelationshipRecord, R3-WordLinksText, R3-WordLinkValues, R3-PhysicsIdea, R3-WordNoRoute, R3-WordNoSchema and R3-LoadingWord. R3-WordNoConcept draws the reading that D53 replaced. The sheet R3-Marks draws the three marks and three tier lines, and TL8 there is a specimen. Journey 2 of the design guide opens Rover. The owner has not reviewed round 3 (open question 56).
- **Open questions:** 9, 21, 23, 24, 25, 31, 32, 47, 56, 60.

### 5.12 "Seen from": a word seen from each concept it belongs to

- **Purpose:** Let a reader see one word from each concept it belongs to. Each concept brings its own section of the word's JSON, its own JSON Schema and its own mark.
- **Content:**
  - A word of several concepts carries the switch, a menu button labeled "Seen from: {concept}" (X124).
  - A word of one concept carries a line in its place (X125): "Seen from the concept **{concept}**. The graph joins this word to no other concept."
  - "Seen from" carries a hint (T19). It says that a word can be an element of several concepts, and that the switch picks which concept's section, JSON Schema and mark the page shows.
- **Behavior:**
  - The switch offers only the concepts the graph joins the word to (D29). It offers the concept word only where the graph joins the two. This replaces the rule of the owner's brief that every word is an element of the concept word.
  - A word opened from a concept's table, list panel or picture opens seen from that concept, whatever more specific concept also reaches it.
  - A word opened from a set's page opens seen from the concept that set belongs to.
  - A word opened any other way has no route: from a link in another word, a row of the Nodes table, a search result or a tapestryKey. It opens seen from the first concept in the switch's order. So, as D29's option says, Rover opened from search opens seen from dog. Where several concepts reach such a word, it opens on the most specific one. That is the product team's call. The owner could choose the concept word instead, where the graph joins the word to it, as a sentence of the owner's brief has it (open question 19).
  - The switch lists the most specific concept first. A concept that sits under another comes before it. A word with several chains lists the chains by the name of their most specific concept.
  - Choosing a concept changes the section, the JSON Schema and the mark that the page shows, and so it can change the tier (5.11). The kind line does not change.
  - The switch changes the address and adds a history entry (B24). It changes no step of the trail (B13, rule d), a call the owner has not confirmed (design call 38). A step of the trail keeps the concept its word was seen from, and going back to it shows the word seen from that concept.
  - On a part of a concept (5.14) the kind line names the concept the node is a part of, and the switch names the concept it is seen from. The two differ (B25).
  - Inside a tapestry the switch lists every concept the graph joins the word to. A concept the tapestry does not hold comes last, with "outside {tapestry}" (X68). Choosing it widens the graph in view to the whole graph (B28, open question 25).
  - An address can name a concept that the graph no longer joins to the word. The page then falls back to the rules above, and the Explorer rewrites the address (B24).
  - Real cases, from reads on 2026-12-08: Decentralized Lists, opened from the Elements of the concept custom nip, opens seen from custom nip. Its switch offers nostrhub nip, custom nip and written content, an order the product team inferred from the set tree. Rover belongs to dog alone, so its page shows X125.
- **Actions:** Open the switch and choose a concept, or open the hint on "Seen from". None of these changes the graph (D3).
- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together): "When a word belongs to several concepts, they can see it from each." The owner's brief asks for it as "Staying in context".
- **Design:** B11, on the pages P7 and P8. Screens: R3-DecentralizedLists (the switch open), R3-DecentralizedListsWritten (after the switch), R3-Rover (the line X125), R3-Hint (the hint) and R3-WordNoRoute (no route). Journey 1 of the design guide walks the switch. The owner has not reviewed round 3 (open question 56).
- **Open questions:** 16, 19, 25, 56.

### 5.13 A word's Relationships tab

- **Purpose:** Show the nodes a word connects to, in and out, by relationship type.
- **Content:**
  - The caption CP8: "The relationships that start or end at this word."
  - Two tables, "From this word" and "To this word". Each has the headings "Relationship type", "The other node" and "Its kind" (X138), and shows 25 rows to a page.
  - One line under the tables (X139): "This word has {n} tag nodes. Advanced lists them."
- **Behavior:**
  - The tab leaves out the HAS_TAG rows, which join the word to its tag nodes. X139 counts them and points to "Advanced".
  - The tab leaves out the AUTHORS rows too, because a word's author shows in "Advanced" only (D36). Where the graph holds one, X140 follows: "Advanced also shows its author on record." Leaving both kinds of row out is the product team's call, and the owner has not confirmed it (open question 28).
  - The tab lists every other relationship type. A type filter works as on a concept's Relationships table (B8).
  - The type opens the relationship's page (5.15), and the other node opens its own page (B25).
  - With no row in either table the tab shows X141: "Apart from its tag nodes, no relationship starts or ends at this word." With rows in one table only, the other table's card holds one sentence (L21).
  - A table of one page shows its total with its noun, as in "1 relationship" (L20).
  - The parts of a concept (5.14) carry this tab too. A node that is not a word has a Relationships tab of its own kind (5.16).
  - Real case, from reads on 2026-12-08: Rover has one HAS_ELEMENT row under "To this word", with the total "1 relationship", and four tag nodes. Its "From this word" reads "No relationship starts at this word."
- **Actions:** Filter by type, page either table, and open a type or a node. None of these changes the graph (D3).
- **Traces to:** The owner's brief lists the tab in square brackets, and D4 keeps it, by the product team's reading. No path step names the tab, and it serves The Owner Organizing Their Graph, step 3 (Seeing how it hangs together), where a reader follows a thing to its neighbors.
- **Design:** B26, on the page P7. Screen: R3-RoverRelationships. No screen draws X141. The owner has not reviewed round 3 (open question 56).
- **Open questions:** 28, 56.

### 5.14 A set, a property, a JSON Schema node and a graph node

- **Purpose:** Show each part of a concept as the word it is, with one block that says what this part adds.
- **Content:**
  - Each opens the word page of 5.11, seen from the concept of its kind. One block stands above the tier line, titled "Part of the concept **{concept}**" (X146). The kind line names the concept the node is a part of (K8 to K17). So each page has the switch, "Validation nodes", "Relationships" and "Advanced".
  - A set or a superset: "Sits inside", every parent set as a link, or "No set" (X148). "Sets inside it": the first twelve in name order, then "and {n} more". A table of the elements directly in it, as on "Elements" with no mark filter, checked against the JSON Schema of the set's concept.
  - A property: the labels "Field name", "JSON type", "Required", "Title", "Description", "Parent property" and "Takes its values from" (X150). "Parent property" is a link.
  - A JSON Schema node: a card with "JSON Schema of" and the concept as a link, a summary built by rule (RT13), and "Words it checks · {n}" as a link to the concept's Elements (X153). Under it stands the table "Fields it names", with the headings "Field name", "JSON type", "Required" and "Has a property node" (X154).
  - A concept graph, a core nodes graph or a property tree graph: its role sentence, then "It lists {n} nodes and {m} relationships." (X156). On 2026-12-08 the core nodes graph of dog listed 8 nodes and 7 relationships.
  - A tapestry opened as a word has the kind line "Word · a tapestry" (K18) and carries the link "Read this tapestry as the graph in view" (X157). A concept header opened as a word carries "Open the concept **{concept}**" (X158). Neither has a block title.
- **Behavior:**
  - Under a set's table, X149 says how many more elements sit in the sets inside it. A set with no element directly in it shows X109.
  - The page shows ENUMERATES as the graph holds it. On 2026-12-08 a graph operation wrote it from the superset of the concept the values come from to the property, and refused an ordinary set as the source.
  - Where such a relationship ends at the property, "Takes its values from" holds the concept as a link and the sentence RT1, as in "reportsTo is set to take its values from the concept **grok bot**." The link "Open its elements" (X151), the first twelve elements of that concept and the ENUMERATES relationship as a link follow. With none, it reads X152: "No ENUMERATES relationship ends at this property, so it takes any value of its type."
  - Firmware writes a second shape for five of its own cases: from a superset to a concept's JSON Schema node, with no property between. The graph operations do not read it. On the JSON Schema node's page the card then adds the sentence RT2 and two lists side by side with both counts (X155). One is the fixed list in this JSON Schema, and the other is the elements of the other concept. No sentence says that one takes its values from the other.
  - An older part of the product writes the source's elements into the JSON Schema as that fixed list, and the list falls behind. On 2026-12-08 the JSON Schema of relationship listed 14 values beside 19 elements of the concept relationship type. The JSON Schema of dog listed 2 beside 1 element of the concept dog breed. Showing each shape as the graph holds it is the product team's call, and the owner has not confirmed it (open question 5).
  - The product's reads also recognize an ENUMERATES that starts at an ordinary set, which an older part of the product could make. The product team saw none on the owner's instance on 2026-12-08, and no screen draws what a property's page shows for one (open question 62). Whether a property may draw its values from an ordinary set is a question for Phase 2 (open question 42).
  - The Explorer builds the sentences RT1, RT2 and RT13 by rule, and shows none where no simple rule gives a true one (D46).
  - "Has a property node" reads "Yes" with a link, or "No". On R3-SchemaEnumerated and R3-SchemaWrittenContent every "No" in that column is a declared sample.
  - Opening these parts as words is the product team's call, and the owner has not confirmed it (design call 36). Opened with no route, a part's trail runs through the concept it is a part of (B13).
  - As the canvas draws them from saved reads, the JSON Schema node of dog opens at Tier 1 with "Fails" under its title, and "Fields it names" reads "3 fields" (R3-Schema). The JSON Schema node of written content passes one JSON Schema and fails two (R3-SchemaWrittenContent). The product team inferred some marks on the canvas where it did not check the word.
- **Actions:** Open a parent set, a set inside, an element, the source concept, "Open its elements", the ENUMERATES relationship or "Words it checks". Sort, filter and page the tables. None of these changes the graph (D3).
- **Traces to:** The Builder Checking the Graph, step 1 (First opening, on a fresh instance), where a builder sees how a concept is built, and step 3 (Tracking down what is broken). The Owner Organizing Their Graph, step 3 (Seeing how it hangs together), where a reader follows a thing to the concepts it draws its values from. The owner's brief asks a property's page to say whether an ENUMERATES relationship is connected and to what.
- **Design:** P8, with B17 and B25, on the word page of B10. Screens: R3-Superset, R3-Set, R3-PropertyReportsTo, R3-PropertyDog, R3-SchemaEnumerated, R3-SchemaWrittenContent and R3-Schema. Journey 1 of the design guide opens the JSON Schema node of written content. The owner has not reviewed round 3 (open question 56).
- **Open questions:** 5, 42, 56, and 62.

### 5.15 A relationship's page

- **Purpose:** Show one relationship: its type, its two ends, any values of its own, and the word that records it where one exists.
- **Content:**
  - The kind line "Relationship · a typed link from one node to another" (K20). The title is the relationship type as stored, in mono capitals.
  - Under the title, a plain sentence where a rule gives one (RT1 to RT12), as in "{node} is directly in {set}." for HAS_ELEMENT (RT4). A type with no rule shows no sentence (D46).
  - The card "Relationship" with the rows "Relationship type", "From" and "To" (X159). Each end is a link to that node's page.
  - The card "Values of its own" (X160), when the relationship has any.
  - The row "The word that records it" (X161), with a link to the record (D44).
- **Behavior:**
  - A word records a relationship when it names the same relationship type and the same two nodes (D44). The Explorer finds the record by those three values. With no record the row is absent, and the page says nothing about a record.
  - A relationship has no tapestryKey. Its address holds its type and the tapestryKeys of its two ends (B24). Opened with no route, its trail is the trail of the node it runs from, then "Relationships" and the type (B13).
  - The page has no tier line, no switch and no "Advanced" link. The owner's brief gives a relationship tiers. The product team left them out, and the owner has not confirmed that call (design call 24).
  - If the Explorer cannot read the record, the row reads "Not read" (X40), and a strip with "Try again" stands over the card (B34).
  - The record's own word page has the kind line "Word · record of a relationship" (K19). With no JSON document it reads Tier 1, with "Could not be checked" and the reason RS9.
  - Fact, 2026-12-08: 22 relationships on the owner's instance had a record, all of one relationship type. None of the 22 records held a JSON document.
- **Actions:** Open either end, or open the record. None of these changes the graph (D3).
- **Traces to:** No path step names it. The owner's brief asks for the page, and D4 keeps it in the first version. D44 adds the link to its record.
- **Design:** P9, with B18. Screens: R3-Relationship (HAS_ELEMENT from the superset of dog to Rover), R3-RelationshipRecorded (with "The word that records it") and R3-RelationshipRecord (the record's word page). The owner has not reviewed round 3 (open question 56).
- **Open questions:** 56.

### 5.16 A node that is not a word

- **Purpose:** Open any node that is not a word, say in plain words what it is, and show what it holds.
- **Content:**
  - Each page holds the kind line, a title, one block sentence, the tabs "Overview" and "Relationships", and the link "Advanced" (B20). The title is the worked-out name with the caption "no name of its own" (X84), or the node's own name where it has one.
  - A tag node: "Node · a tag node, which is not a word" (K21) and NW1. A json tag node adds NW2: "Its value is the JSON of {name}, kept as text." "Overview" holds "Type", "Value" with the first 300 characters and "Show all", and "Belongs to" as a link (X162).
  - A change entry: "Node · a change entry, which is not a word" (K22) and NW3. "Overview" holds "When", "Who", "Operation", "Nodes it touched" as links by key, and "What changed" as a table (X163). "Who" reads "the instance's owner", "an admin" or "a caller on this machine" (X164).
  - A person node: "Node · a person node, which is not a word" (K23) and NW4. "Overview" holds "Public key" (X166), cut to 8 characters, and the line "The Explorer does not show people's names yet." (NW7).
  - A placeholder: "Node · a placeholder, which is not a word" (K24) and NW5. "Overview" holds "Stands for", the address with its key cut to 8 characters, and "Why it is here" (X167) with the sentence NW6.
  - A node outside every concept, which is a header, a set or an item that no concept reaches (D53): "Node · a node outside every concept, which is not a word" (K27) and NW8: "This node is not a word. No concept reaches it, so nothing says what its data should be, and nothing checks it." Its title is its own name. "Overview" holds "Names" (X93) and "Description" (X127), with "Not set" (X83) for a missing value. Its JSON sits in its json tag node, which "Neo4j properties" in "Advanced" lists (B21).
- **Behavior:**
  - Nothing checks these nodes, so a page has no mark, no tier line and no switch. A node that no concept reaches is not a word (D53). Which other nodes are not words follows the product team's reading of D39, and the owner has not confirmed it (open question 21).
  - Each is a row of the Nodes table (D32), and a row opens with no route. Its trail reads "graph › Nodes" and then the node (B13).
  - A tag node's Relationships tab shows the HAS_TAG relationship to the node it belongs to. A person node's lists its FOLLOWS relationships. A placeholder's lists the REFERENCES relationships that point at it. The tab of a node outside every concept lists the relationships that start or end at it, and leaves its tag nodes to "Advanced", as a word's tab does (B26).
  - No relationship joins a change entry to anything, so its page has no Relationships tab and no tab row. The quiet link "Advanced" stands alone between the block sentence and the Overview, as R3-ChangeEntry draws it. A node it names that the graph no longer holds shows its key cut, as plain text, with "no longer in this graph" (X165).
  - A reader reaches a placeholder from the REFERENCES row on the instance's own concept header that points at it, from its row in the Nodes table, or by its tapestryKey. No label finds placeholders alone.
  - "Advanced" for these nodes holds "Neo4j properties" only, with no tab row (B21).
  - No block sentence says that the node holds no JSON document. The json tag node of a word holds that word's JSON as text.
  - A person node shows no name. The product team reads the owner's brief, which puts nostr events and relays out of scope, as leaving the first version no name to show. The owner has not confirmed that reading (open question 33).
  - A list of what was added or changed lately comes in a later phase (D24). In the first version a change entry opens on its own page.
  - Facts, 2026-12-08: the owner's instance held 19,241 tag nodes, 6,190 change entries, 855 person nodes and three placeholders. Each person node held its public key and its tapestryKey and nothing else. The three placeholders stood for other authors' concept headers. Twelve nodes were outside every concept: six concept headers by other authors, four supersets and two other items.
  - The product can make two more kinds of node that are not words: an imported reaction, and the score cards the trust pipeline keeps. The owner's instance held neither on 2026-12-08, and no page type covers them (open question 63).
  - The kind line keeps the clause "which is not a word", a call the owner has not confirmed (design call 64).
- **Actions:** Open "Belongs to", a node a change entry touched, "Show all" or "Advanced". None of these changes the graph (D3).
- **Traces to:** No path step names it. The owner's brief lists a node that is not a word among the states to draw, and D4 keeps everything the brief lists. D32 makes every such node a row of the Nodes table. D53 adds the nodes outside every concept.
- **Design:** P10, with B20, and B27 for the worked-out names. Screens: R3-TagNode, R3-ChangeEntry, R3-PersonNode, R3-Placeholder and R3-AdvancedTagNode. No screen draws a node outside every concept. R3-WordNoConcept draws one under the reading that D53 replaced. Every value on R3-ChangeEntry is a declared sample in the real shape, and the public key on R3-PersonNode is a declared sample. The owner has not reviewed round 3 (open question 56).
- **Open questions:** 21, 33, 56, and 63.

### 5.17 Advanced

- **Purpose:** "Advanced" shows one node as the graph stores it. It holds the technical detail that the owner's rule keeps one step away: "Plain language first; technical detail one step away." (D19). The owner's brief asks that it be "findable but quiet". It only reads (D3).
- **Content:**
  - **The way in.** The quiet link "Advanced" is the last link of the tab row on a word's page and on the page of a node that is not a word (X126). A relationship's page has no such link (B18).
  - **The head.** The node's own kind line (K26), its name, the line X196 ("Advanced. This is the node as the graph stores it. The Explorer only reads.") and the link "Back to {name}" (X197). Two tabs follow: "Neo4j properties" and "Stored JSON" (X198).
  - **"Neo4j properties", top to bottom.** "tapestryKey" with the key and "Copy key". "Address of this node" with the node's short address and "Copy link", and under it X200: "Only the owner and the admins of this instance can open this link." "Labels" as stored. "Author on record". "Tag nodes · {n}", one row for each tag node with its type, the first 80 characters of its value and a link to its page. The json tag node's row draws no value. Where a row draws the value, the link's accessible name adds that value as drawn (L25). The table of every raw property as stored, under "Property" and "Value" (X203). tapestryValue is one of its rows, and a timestamp shows the stored number beside a readable date. Last, "Neo4j id" (L23) with the caption X204: "Neo4j's own id. It can change. Use the tapestryKey."
  - **"Author on record"** (D36). One of four values (X201): "this instance's assistant", "the instance's owner", "another author" or "No author recorded". The public key follows, cut to 8 characters. The caption X202 stands under every value: a node that a graph operation makes carries this instance's assistant as its author, whoever made it. A word's own page says nothing of its author (D36). Its Relationships tab points here with X139 and X140.
  - **"Stored JSON"**, for a word only. "tapestryKey" with the key, then the line RA1: "The Explorer checks each place on its own. The word's page shows one mark for the word." Then one card for each of the three places that hold a word's JSON, in this order: the json tag node, tapestryValue and the Tapestry JSON (D37). Each card gives:
    - where the place is: RA7 "In Neo4j: a tag node of type json, joined to this node."; RA8 "In Neo4j: this node's tapestryValue property, as stringified JSON."; RA9 "In the Tapestry LMDB, under this node's tapestryKey.";
    - whether it holds anything and whether that is JSON, as plain text (RA2): "Holds · JSON", "Holds · text that is not JSON" or "Holds · nothing". Where tapestryValue equals the node's name, RA3 adds "Today it holds this node's name.";
    - for a place that holds JSON, a mark against each of the word's validation nodes, "Passes", "Fails" or "Could not be checked", each with its reasons (D31, D34). A place that holds text that is not JSON reads RA5 once in place of the marks. A place that holds nothing reads RA6 once;
    - on the Tapestry JSON, the build line: "Built {date}." (RA10), "Built {date}. The Tapestry LMDB holds no Tapestry JSON for this node now." (RA11) or "Never built." (RA12);
    - "View" (X207) where the place holds text. It opens a viewer in the card with the text as the place stores it, every line of it. "Hide" closes it.
  - **The card "Compared"** (D34, D38). For each pair of places that hold JSON, one line (RA13): "Compared · strictly equal", "Compared · different, 1 difference" or "Compared · different, {n} differences". A pair that differs lists each difference as a row: "Where", then what each place holds (X209). It shows 20 rows, then "Show all {n}". With fewer than two places that hold JSON it reads "Compared · nothing to compare" and RA14. Under a pair that holds the Tapestry JSON and differs, RA15 says that the Tapestry JSON holds what building adds, such as graphContext. No sentence judges a difference.
  - **The owner's instance on 2026-12-08.** A json tag node held the JSON on 2,985 nodes. tapestryValue held each node's name on 2,419 nodes and held no JSON. The Tapestry LMDB held nothing for any node (D37), and 610 nodes carried the date of a build. Eight nodes had two json tag nodes, identical in each case. Of the 3,034 nodes that were not tag nodes, change entries or person nodes, 3,018 carried the instance's assistant as author and 16 carried one of four other authors' public keys (D36).
- **Behavior:**
  - "Advanced" opens on "Neo4j properties". So the tapestryKey is one step from a word's page and the stored JSON two (design call 58). "Advanced" has no switch and adds no step to the trail. The address carries "Advanced" and its tab (D9) and leaves out the viewer (B24).
  - "Advanced" judges each place alone. It reads the JSON Schema strictly on what that place holds and looks in no other place (D34, D54). Where a JSON Schema requires graphContext, a json tag node that lacks it gets "Fails" with "graphContext is missing." (RA4) and no line about building. So a mark here can differ from the word's mark on its own page, and RA1 says why. The product's tools set graphContext aside on a word's own JSON, so they never give this fail (D54).
  - The owner gave the rules of D34 and D38 for two places. The product team applies them to all three places and to every pair, and the owner has not confirmed that reading (open question 31). For now "Advanced" marks every place against the word's own validation nodes, as the owner expects (D34). Whether each place later gets its own JSON Schema is "not decided yet" in the owner's words (D34, open question 14).
  - "Strictly equal" means identical (D38). Building a word adds graphContext and other worked-out parts. So as things stand every built word shows a difference against its json tag node, and "Compared" lists all of it (open question 13).
  - A word with two json tag nodes shows a card for each, "json tag node 1 of 2" and "json tag node 2 of 2" (X206), and "Compared" lists the pair. This is the product team's call, which the owner has not confirmed. Which json tag node the word's mark uses when the two differ is open (open question 32).
  - A node that is not a word (a tag node, a change entry, a person node or a placeholder) gets "Neo4j properties" only, with no tab row (B20, B21).
  - Each stored place and the card "Compared" load on their own (B34, section 5.19). The Explorer works each mark out when the reader opens the page and keeps none, the product team's call (open question 24). "Copy key" and "Copy link" read "Copied" (X14) for two seconds, and X15 stands beside the button when the browser refuses.
- **Actions:** Switch between the two tabs. Copy the tapestryKey or the node's address. Open a tag node's page. View and hide what a place holds. Show every difference. Go back to the node's page. None changes the graph. The edit of a word's stored JSON waits for Phase 2 (D3). Which place that edit changes, and how a reader learns that it leaves another author's word as it is, stay open (open questions 40 and 41).
- **Traces to:** The Builder Checking the Graph, step 3 (Tracking down what is broken): one step further they reach the raw properties, the key and the word's stored JSON. The Builder Checking the Graph, step 2 (Checking what they just built): the key they see is the key the tool reported. The Owner Organizing Their Graph, step 4 (Judging what an agent made): technical detail one step away. Step 4 of the Builder's path (Fixing a word's stored JSON) falls outside the first version (D3).
- **Design:** P11; B21, with B16 for "Address of this node" and B20 for a node that is not a word. Screens: R3-AdvancedNeo4j, R3-AdvancedTagNode, R3-StoredToday, R3-StoredBuiltGone, R3-StoredBuilt, R3-StoredThree, R3-StoredInvalid, R3-StoredTwoTags, R3-StoredView, R3-DarkStoredToday. Three screens draw real states: R3-StoredToday (the JSON Schema node of the concept written content, never built), R3-StoredBuiltGone (the JSON Schema node of the concept dog, built 2026-11-16 at 07:23 UTC, with no Tapestry JSON now) and R3-StoredTwoTags (this instance's own concept header tag, two json tag nodes that are strictly equal). R3-StoredBuilt, R3-StoredThree and R3-StoredInvalid draw declared samples. R3-AdvancedNeo4j shows the declared sample tapestryKey, and the value "No author recorded" on R3-AdvancedTagNode is inferred. Calls the owner has not confirmed: design calls 57 (tapestryKey and tapestryValue among the Neo4j properties, where the brief leaves them out), 58 (the Builder's path counts the two steps to the stored JSON as a friction), 59 (one card for each place), 60 and 96 (the label "Author on record", and its caption under every value). The owner accepts or overturns these at the review of open question 56.
- **Open questions:** 2 (the instance's own changes to another author's word, as a fourth holder of content; no screen draws one), 7 (the link made from a tapestryKey), 12, 13, 14, 24, 31, 32, 40, 41, 45 (who may read a graph, beside the line X200), 56.

### 5.18 The list panel and the preview panel

- **Purpose:** Two panels let a reader move along a table's rows and look at one row without leaving the page. After round 1 of the canvas the owner chose "B with A's panels": layout B's full-width pages led by a trail, with layout A's list panel and preview panel (D47). Round 3 draws how the panels behave, and the owner has not reviewed it (open question 56).
- **Content:**
  - **The list panel**, at the left of the page body. Its head names the table as "{concept} · {table} · {choice}" (X191), as in "dog · Elements · Fails". The choice shows only when a filter choice is on. "Close" stands beside the head, with the accessible name "Close the list". The panel has its own filter box. Its rows come 25 at a time with "Previous 25" and "Next 25" (X192). A row is a link that shows its name on up to two lines. A relationship row shows the node it runs from, the type and the node it runs to, on three lines. The row of the page in view is plain text with "You are here" (X20). The panel holds no table, no description, no mark and no count.
  - **The preview panel**, at the right. It holds the kind word, the name, "Close", a short summary by kind, and "Open" (X194), the one filled control of the page. A summary holds:
    - for a concept, or a pair selected in a picture: "Names", the description cut to six lines, the three counts and the reading of "Sits under";
    - for a concept header with no superset: "No superset in this graph" (X92) and X100;
    - for a word: its kind line, its description, the mark for the concept of the table it came from with the first reason, and "Directly in these sets";
    - for a set: "Sits inside", the count of elements directly in it and the count of sets inside it;
    - for a property: "JSON type", "Required" and "Takes its values from";
    - for a relationship: "From", the type, "To", and the plain sentence for the type where one exists (D46);
    - for a tag node: "Type", the first 300 characters of the value and "Belongs to". For a change entry: "When", "Operation" and how many nodes it touched. For a person node: the public key cut to 8 characters. For a placeholder: "Stands for";
    - for a dashed line selected in a picture: each relationship behind the line, one row each, with its plain sentence and a link to its page. Inside a tapestry each row adds one line of X187. This preview has "Close" and no "Open".
    - for the button "Takes values from itself · {n} properties" (X184) selected in a picture: each property, one row each, with its plain sentence.
  - The preview panel holds no table, no picture, no JSON viewer and no tabs.
- **Behavior:**
  - Both panels start closed on an address opened fresh, and neither is part of the address (B14, B24). A shared link opens with the list panel closed and the toggle showing.
  - The list panel opens when a reader opens a name from a table. It lists the rows of the last table step in the route and keeps that table's filter, sort and page. Choosing another row replaces the last step of the trail, and it keeps the reader's tab where the new page has that tab.
  - The toggle "Show list" or "Hide list" (X16) stands first in the context row whenever the route holds a table step. It is absent in "Advanced", on the results page and on the tables themselves. A reader with no route has no list panel.
  - The preview panel opens from "Preview" (X69) at the end of a row, or when a reader selects a node or a line in a picture. "Open" leads to the thing's page. The panel closes on any move to another page.
  - With both panels open, a table scrolls sideways inside its card. In a window from 760 to 1280 px wide, a panel opens over the page whenever the page would keep less than 640 px beside it. At 760 px that is always so, and both panels cover the page under them (B23).
  - Each panel loads on its own (B34). While it reads, a caption stands over skeleton bars (X195). After a failure it shows X43 with "Try again", and "Close" stays. When the list's filter matches nothing it reads X193 with "Clear the filter". The preview panel has no empty state.
- **Actions:** Show and hide the list. Filter the list and page through it. Open a row from it. Open and close a preview. Open the previewed thing, or a relationship's page from a row of a line's preview. None changes the graph (D3).
- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together): moving along a concept's elements and back. The Builder Checking the Graph, step 3 (Tracking down what is broken): stepping through the failing words of a concept under the head "dog · Elements · Fails". The Owner Organizing Their Graph, step 2 (Finding something half remembered): scanning a list for the thing. The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized).
- **Design:** B14, with B23 for a narrow window and B34 for the states. The two parts built once: R3-ContextList and R3-Preview. The list panel open on a page: R3-DecentralizedLists and R3-DecentralizedListsWritten. The preview panel open on a page: R3-ConceptsPreview, R3-GraphPicture, R3-BotTeamPicture, R3-DogPictureMain and R3-GrokBotPropertyTree. R3-States draws the list panel's three states. No screen draws the description of the tapestry test ontology in a preview, because the stored text is a test string (design call 74).
- **Open questions:** 17 ("Sits under" in a concept's preview), 26 (X187 in a line's preview inside a tapestry), 33 (a person node's preview), 56 (the owner's review of rounds 2 and 3).

### 5.19 Loading, failure and nothing to show

- **Purpose:** Every part of a page that reads the graph on its own has three designed states: while the Explorer reads, when the read failed, and when there is nothing to show. Round 2 of the canvas drew none of them. The owner chose a third design round to draw them, with the owner's review on the canvas (D10). Round 3, saved on 2026-12-09, drew them, and the owner has not reviewed it (open question 56).
- **Content:** The rule, from B34 and the design guide's section "Loading, failure and nothing to show":
  - **While a part reads**, a caption says what the Explorer is reading, and still skeleton bars stand under it, as in "Reading the concepts of this graph…" (X85).
  - **Words in place of a bar.** Where the reading state is one value or one line, words stand in its place and no bar shows: "Checking who is signed in…" (X21), "Checking…" for a mark (X104), the tier line TL6, the name of a link's target (X145), a trail step's cut key and X210 in the card "Compared". The design guardrail asks for a skeleton at least, and the owner has not confirmed this set-aside (design call 84).
  - **A mark that has not arrived** reads "Checking…". It never reads "Could not be checked", which the Explorer keeps for a check that ran and reached no answer (D31, B34).
  - **A failure** sits inside the part that failed, and the rest of the page stays readable. It says what happened and what to do, and it offers "Try again" (X33). Examples: "The Explorer could not read {name}." (X43); "The Explorer could not work out the marks." with "The rows are complete. Only the marks are missing." (X36, X37); "Neo4j did not answer, so the Explorer cannot say what this place holds." (X47). The product team's design guardrail bars "Something went wrong", and no failure uses it.
  - **A cell the Explorer could not read** keeps its words, such as "Not counted" or "Not read" (X40) or "name not read" (X41). A strip with X43 and "Try again" stands over the card (design call 90).
  - **Nothing to show.** A part says what the Explorer lists there. Where a control leads somewhere useful, the part offers it: "Clear the filter" under a filter that matches nothing (X80, X193), "Search the whole graph" (X59) inside a tapestry, and "Open Properties" under X120. Some places hold one sentence and no control, such as "No brains yet." (X61). The design guardrail asks every empty state to say how to start, and the owner has not confirmed this set-aside (design call 83). An empty Concepts table reads L16 and an empty Nodes table L17, and no screen draws either (design call 85).
  - Dark draws the same states with the same words.
- **Behavior:**
  - **When the graph cannot be read** (P15). The frame stays, and a failure panel takes the place of the title and the content. The title reads X30: "The Explorer could not read the graph." What happened reads X31: "Neo4j did not answer." What to do reads X32: "Try again. If it keeps failing, the instance's owner can check Neo4j from the Dashboard." Two buttons follow, "Try again" and "Show details" (X33), and "Show details" opens the technical message. When the read ran out of time, the panel reads X34: "The graph took too long to answer. Try again."
  - **Who the reader is** (B2). While the Explorer checks, the page shows the top bar and X21, and nothing of the graph loads first. If that read fails, the page shows X212 with "Try again". A reader signed out during a visit sees X29 with "Sign in" alone in the main area (design call 86). No screen draws that state.
  - **A whole page** reads under "Reading {name}…" (X85), which is the page's main heading inside a section with the role status. The top bar and the context row stay. A page whose node the graph does not hold opens the not-found page (P14): X49, X50 and X51 with "Search the whole graph" and "Go to Concepts".
  - **A table that already shows rows** keeps them while the next page, a sort or a filter reads, and its total line reads "Reading rows {a} to {b}…" (X77). If that read fails, the rows stay under the strip X35.
  - **The marks of the Elements table.** When the marks fail, the rows stay. Each mark cell whose mark did not arrive reads "No mark" (X39), and X36 with X37 (or X38 when some marks arrived) offers "Try again".
  - **A picture** that fails reads X45 and links to the table that holds the same content.
  - **A stored place in "Advanced"** reads under "Reading the {place}…" (L15). If its read fails, the card reads "Holds · not read" (X211), then X46 or X47, then "Try again". The other places still show, and "Compared" reads X48.
  - The table under B34 in the design guide gives every part its three states and the screens that draw each. Where it reads "no screen", the words of B34 and the sheet R3-States bind the builder.
- **Actions:** "Try again" repeats the failed read of that part alone. "Show details" opens the technical message of a whole-page failure. "Clear the filter", "Search the whole graph", "Go to Concepts" and "Open {table}" lead on. "Sign in" brings a signed-out reader back to the same address. None changes the graph (D3).
- **Traces to:** The Builder Checking the Graph, step 6 (The check that ends every build): the check is short, and they believe what it says, so a part that failed never passes for an answer. The Builder Checking the Graph, step 2 (Checking what they just built): reassured, or warned early. The Owner Who Is Not a Developer, step 1 (First opening): wary, then reassured, which needs plain words when a read fails. D10 put the drawing of these states before the engineering stories.
- **Design:** B34, B2, P14 and P15; the design guide's section "Loading, failure and nothing to show" and its principle 9. Screens: R3-LoadingConcepts, R3-LoadingWord, R3-LoadingPicture, R3-ElementsChecking, R3-FailureGraph, R3-FailurePart, R3-NotFound, R3-FilterNothing, R3-EmptyConcept, R3-SearchNothing, R3-PickerBrain and R3-States. In Dark: R3-DarkLoading, R3-DarkFailurePart and R3-DarkEmptyConcept.
- **Open questions:** 24 (when a mark is worked out, and "Checking…" until it arrives), 56 (the owner's review of round 3, at which the owner accepts or overturns design calls 83 to 86 and 90).

### 5.20 Appearance, a narrow window, keyboard and accessibility

- **Purpose:** The Explorer reads the same in Light and in Dark, holds in a narrow window, and works by keyboard and with assistive technology. The owner's brief asks for "system/light/dark" appearance and "Desktop first, 1440 wide". It asks that the page not break in a narrow window, and it asks for no effort on phone layouts. D10 put Dark into the third design round. The design guide sets the rest, and the owner has not reviewed it (open question 56).
- **Content:**
  - **Appearance.** A reader chooses "System", "Light" or "Dark" under "Appearance" in the account menu (B1). "System" follows the device and has no look of its own. Dark holds the same pieces in the same places, with the same words and the same states. Four things change: the page takes the design system's Dark values, the lines of a picture take their Dark color, a floating thing takes a 1 px muted edge in place of its hairline because its shadow does not show, and the top bar shows the white wordmark. Each of the four parts takes the appearance from its page.
  - **Desktop first at 1440.** A page is at most 1280 px wide, with 24 px of padding at each side, and a wider window does not widen it. Tables and pictures use the full content width. Reading text and field lists use 768 px.
  - **The narrow layout** (B23). A window under 1024 px takes it, and the screens draw it at 760. The top bar keeps the wordmark, "Explorer", the role line and the account button, and the web address and "What the terms mean" move into the account menu. The context row wraps to two lines. The trail shows its first step and its last two, with "… {n} more" (X17) between them. Tabs wrap. The switch takes its own line. The graph picker and the search panel take the full width. At 760 px both panels open over the page. Tables scroll sideways inside their cards. Field lists stack the label over the value, and "Advanced" stacks its cards. The narrow window hides nothing, and every control stays 44 px high.
  - **The floor of 760.** A window under 760 px keeps the narrow layout at 760 px wide and scrolls sideways. The owner's brief asks for no effort on phone layouts, and the product team gives phones no phase. The change at 1024 px and the floor at 760 are the product team's call, which the owner has not confirmed (design call 87; open question 58). No screen draws the window at 1024 px.
  - **Contrast.** Text under 24 px meets 4.5:1 in Light and in Dark. The edge of an input, the shape in a mark, a focus or selection outline and a line in a picture meet 3:1. On 2026-12-08 the product team's script measured every such pair against the design system's tokens, and every pair passed.
  - **Targets and focus.** Every control is 44 px high, and controls in a row stand 8 px apart. A link inside a sentence is exempt, and a table row is 48 px high so that its controls keep their height. Focus shows as a 2 px outline in the accent, 2 px off the control. The design system's own focus ring is cyan and measured 1.45:1 on a Light card, under the 3:1 an outline needs (open question 35).
  - **Labels and names.** Every input has a visible label and no placeholder text. A control whose visible word repeats on a page has an accessible name that holds its object (AN1 to AN11). Each page has one main heading and one main region. The trail is a navigation landmark named "Where you are" (X12).
  - **Real controls.** A control is a real button, link or input. A control that opens another page is a link, and a control that changes the page in place is a button. Each line a reader can select in a picture carries a clear control with the line's name. One line under each picture names the table with the same content (X188).
  - **Nothing depends on color alone.** The three marks differ in fill, shape and word (section 5.21).
- **Behavior:**
  - **No motion** (B35). A change of state is instant, and skeleton bars stand still. Only the mounted Button and Card of the design system keep their own 180 ms change on hover.
  - **Keyboard** (B35). Every action has a visible control, and no one-key shortcut exists. Tab reaches every control in reading order, the nodes and lines of a picture included. Esc closes a floating thing: a hint, the graph picker, the search panel, the account menu, the terms panel or the open menu of the switch. One floating thing is open at a time. A hint opens on a press and on pointing. Scroll zooms a picture only after the picture has focus. The browser's Back and Forward follow the addresses (B24).
  - Nobody has tested the Explorer with a screen reader or by keyboard, because no build exists. The design defines a script check on the canvas for six rules: a name or a hidden mark on every graphic, a visible label on every input, real controls, no made-up control, 44 px targets, and one main heading and one main region on each page.
- **Actions:** Choose "System", "Light" or "Dark" in the account menu. Every other action is the page's own, by pointer or by keyboard. None changes the graph (D3).
- **Traces to:** the owner's brief (no path step names it): "Appearance: system/light/dark", "Desktop first, 1440 wide", and a page that holds in a narrow window. D10 put Dark into round 3.
- **Design:** B1 (Appearance in the account menu), B23 and B35; the design guide's sections "Appearance: Light, Dark and System", "Responsive behavior" and "Accessibility baseline"; principles 18 to 21. Screens: R3-NarrowConcepts and R3-NarrowRover at 760. Twelve Dark screens, among them R3-DarkConcepts, R3-DarkRover, R3-DarkPhysicsPicture, R3-DarkPickerOpen, R3-DarkFailurePart and R3-DarkTopBarMenu. R3-States draws the focus outline once, and R3-Marks draws the marks in both appearances. No screen draws five rules of B23 at 760: a concept's seven tabs on two lines, the picker and the search panel at full width, a panel open over the page, "Advanced" with its cards stacked, and a picture.
- **Open questions:** 35 (the focus outline and the Explorer's own tokens), 56 (the owner's review, which also covers design call 35, no motion and no shortcut); 58 (where the narrow layout starts).

### 5.21 What every screen shares

- **Purpose:** A few rules bind every screen and every piece. The design guide states them as principles, and a reviewer can check each. The owner has not yet reviewed them with the design guide (open question 56).
- **Content:**
  - **One accent color** (principle 6). Every control takes the accent, and nothing a reader cannot press takes it. The only other colors are success for "Passes" and error for "Fails" and the failure panel. Only a mark is a pill, and only a fail is red (principle 5).
  - **No icon kit** (principle 7). Words name actions: "Preview", "Close", "Copy", "View", "Open". A builder draws five shapes by hand: the disclosure triangle, the graph mark and the three mark shapes. Three rules clash here. The owner's brief says to use the Brainstorm design system, the design system's notes say its pictograms come from an icon kit, and the product team's design guardrail bans icon kits. The owner decides which rule gives way (design call 10; open question 57).
  - **Tokens only** (principle 13). No piece holds a color, space, radius, size or type size of its own. Each value comes from a token of the design system or from one of the few tokens that the Explorer adds (open question 35).
  - **The three marks differ without color** (principle 4). "Passes" is a tint pill with a filled circle, "Fails" a solid pill with a filled diamond, and "Could not be checked" a hollow pill with a ring. Each carries its word. The fills differ in lightness before they differ in hue.
  - **Four parts built once** (principles 14 and 15). A builder makes the top bar, the list panel, the preview panel and the graph picker once. Every page that needs one mounts it once. A part reads only a few named settings from its page, such as the reader's role or the appearance, and loads on its own.
  - **The design system first** (principle 12). The Explorer mounts the Brainstorm design system's Button, Card and Wordmark as they are. Where a piece of the design system fails a rule of the design guide, or the design system has none, a builder makes the piece by hand from tokens. The design guide lists each such piece as a gap, with its reason. The owner has not accepted the hand-built pieces (open question 35).
- **Behavior:** These rules hold on every page, in Light and in Dark, at every width.
- **Actions:** None of its own.
- **Traces to:** the owner's brief (no path step names it): "Use its real components where it has them", and "Build the top bar and any side panels once and reuse them on every screen."
- **Design:** the design guide's principles 4 to 7 and 12 to 15, and its sections "Gaps in the design system" and "The four reused parts". Screens: R3-TopBar, R3-ContextList, R3-Preview, R3-GraphPicker, R3-Marks and R3-States.
- **Open questions:** 35, 56; 57.

## 6. Data Model

This section names the things the Explorer knows about, their details and how they join. It leaves out how the product stores them, apart from what the owner asked the Explorer to show: a node's labels and "Neo4j properties", tag nodes and change entries (D32), and the three places that hold a word's JSON (D37). Numbers for the owner's instance come from the product team's reads of 2026-12-08. Figures from the product's list of concepts come from a saved read taken before that day, when the instance held 85 concepts. On 2026-12-08 it held 92. **Firmware** is the set of concepts Tapestry installs on every instance. In a concept mapping, `<SBA>` stands for the public key of the instance's assistant, which differs on every instance. **A graph operation** is one of the product's built operations on the graph. **A signed record** is a nostr event that its author signed. **A concept key** names a concept's section in a word's JSON.

### Instance

One installation of the product, with its own graph and its own web address. **Concept mapping:** none in firmware, and an instance is no node in its own graph. The owner's own concepts deployment and Tapestry role come near.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| owner | a person | yes | One. |
| admins | people | no | Only the instance's owner changes the list. The owner's instance had seven. |
| assistant | public key | yes | A node that a graph operation makes carries it as author. It differs on every instance, so no screen holds it as a fixed value. |
| web address | text | yes | It stands in for a name, which the product has no setting for. The canvas shows the sample home.tapestry.example. |
| reader's role | owner, admin or other | worked out | D1 admits the first two. As drawn, the top bar names it (B1, open question 8). |

### Person

Someone the graph knows by a public key. A person node is a node that is not a word. **Concept mapping:** no concept reaches a person node. Firmware's `39998:<SBA>:nostr-user` has no elements.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| public key | text | yes | The Explorer shows its first 8 characters (P10). The owner's instance held 855 person nodes, each holding only its public key and its tapestryKey. |
| name | text | no | It comes from the person's profile outside the graph. The owner's brief puts nostr events and relays out of scope, and the product team reads that as leaving the first version no name to show. The owner has not confirmed it (open question 33). |

### Node

In the words of the owner's brief, "any node in the graph". **Concept mapping:** none. The concept `39998:<SBA>:node-type` comes near: its two elements are the concept headers of word and image.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| tapestryKey | text | yes | Every node gets one when the product makes it, tag nodes and change entries included. It is random, unique in this graph and never changed. It names nothing on another instance. |
| labels | text list | yes | One or more. A label says how the node was made or which part of a concept it is. On the owner's instance no label named a node's concept. One older import, still in the product, can add a label that a concept's header asks for. |
| "Neo4j properties" | named values | yes | The raw properties, as "Advanced" shows them (B21). |
| name | text | no | Tag nodes, change entries, person nodes and placeholders have none. They show a worked-out name with "no name of its own" (X84). |
| description | text | no | From the node's JSON or a tag. A word can hold one for each concept it belongs to. |
| author | public key | no | A node that a graph operation makes carries the instance's assistant, whoever made it. "Advanced" alone shows it (D36). Its row there, "Author on record", is a call the owner has not confirmed (design call 60, open question 56). A node is the instance's own when it has no author, or when its author is the assistant or the instance's owner. |
| signed-record address | text | no | The address a signed record of the node has, or would have. It is the same on every instance. |

- **Kinds** (D39, D53). A node is a word or a node that is not a word. The owner's instance held five kinds of the second: tag nodes, change entries, person nodes, placeholders, and nodes outside every concept, which are headers, sets and items that no concept reaches. A placeholder stands for a signed record that another record names and the graph does not hold. The product can also make an imported reaction and the trust pipeline's score cards, and the owner's instance held neither.
- **The owner's instance:** 29,320 nodes. 19,241 were tag nodes, 6,190 change entries and 855 person nodes. The other 3,034 were three placeholders and 3,031 others: the parts of concepts, their elements, and twelve headers, sets and items that no concept reaches. 3,018 of those 3,034 carried the instance's assistant as author, and 16 carried one of four other authors' public keys.
- **Opening a node by its tapestryKey.** An address made from the tapestryKey alone opens the node's page with no route (B16, B24). An agent or a tool hands that address to a person and opens no page itself (D18, D24).
- **Traces to:** The Builder Checking the Graph, step 2 (Checking what they just built). The Owner Organizing Their Graph, step 4 (Judging what an agent made).

### Word

D39: "A node is a word if and only if the data represented by that node is expected to be JSON (as opposed to an image file, video file, csv document, markdown file, etc)." It replaces the owner's brief's "a node that carries a JSON document describing it". Where it differed from an engineering decision record, D53 follows the record: a node that no concept reaches is not a word (7.7). **Concept mapping:** `39998:<SBA>:word`. Being a word and being an element of the concept word are two facts (D29).

| Detail | Kind | Required | Notes |
|---|---|---|---|
| name, description | text | no | |
| word types | text list | yes, for a word that holds a JSON document | In the word's own JSON: the concept keys of the concepts the word says it belongs to. The graph decides membership (D29), and the two can disagree. |
| JSON document | JSON | no | In up to three places (see Stored JSON). 46 nodes among the parts of concepts and their elements held none. |

- **How the Explorer tells a word.** This is the product team's reading of D39, and the owner has not confirmed it (open question 21). A node that a concept reaches is a word when that concept's validation node is a JSON Schema, and on 2026-12-08 every concept's was. A node that no concept reaches is not a word (D53), and a header, a set or an item among them is a node outside every concept (5.16). A tag node, a change entry, a person node and a placeholder are not words. An element that holds no JSON document is still a word, marked "Could not be checked". A node that stands for a file, such as an image, is not a word.
- **Sections.** A word's JSON has a section about the word itself, and one for each concept it belongs to, named by that concept's concept key. A concept's JSON Schema speaks of its own section, so seeing a word from a concept means reading that section. A word can lack it, and its page then shows X129.

### Concept

In the words of the owner's brief, "a category of words". In the graph, a concept is everything its class thread reaches: its concept header, its superset, its sets and its elements. **Concept mapping:** a concept header is an element of `39998:<SBA>:concept-header` where the graph says so. The product's list of concepts counts those elements short, because it sees only headers made from a signed record. Its saved read showed 47 for 85 concepts.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| name, singular and plural | text | yes | |
| description | text | no | |
| concept key | text | yes | It names the concept's section in a word's JSON. |
| core nodes | eight core nodes | yes | For a concept whose elements are words. |
| concepts it sits under | concepts | no | A concept sits under another when its superset sits inside a set of the other. Every element of the first is then an element of the second. |

- **Which concept headers the Concepts table lists** (D41). The instance's own, and the six by other authors, each with counts of 0 and no superset. The product's list of concepts leaves those six out. As drawn, the whole graph's Concepts table holds 98 rows: 92 concepts with a superset and 6 headers with none (B5, P6).
- **What one concept holds** (D42, D43). The nodes and relationships that its own graphs list: the property tree graph, the concept graph, the core nodes graph and any further graph its core nodes graph names. Then its class thread in the graph, to any depth. On 2026-12-08 no graph listed a set other than a superset, or any element. The concept graph's own read of the class thread stops five levels down. Following the class thread brings in every set and every element.
- **Traces to:** The Builder Checking the Graph, step 1 (First opening, on a fresh instance). The Owner Organizing Their Graph, step 3 (Seeing how it hangs together).

### Core node

In the words of the owner's brief, one of "the eight nodes that define the concept itself". Each is a word, and the Core nodes table lists them in this order (B31). **Concept mapping:** each role is an existing firmware concept.

| Role | What it is | Existing concept |
|---|---|---|
| concept header | The node the concept starts from, with its names and description. | `39998:<SBA>:concept-header` |
| superset | The set that holds every element of the concept. | `39998:<SBA>:superset` |
| JSON Schema | The concept's validation node. | `39998:<SBA>:json-schema` |
| primary property | The root of the concept's properties. | `39998:<SBA>:primary-property` |
| set of properties | A node named for the properties. On 2026-12-08 no relationship joined it to any property. | `39998:<SBA>:properties-set` |
| property tree graph | The graph of the concept's properties. | `39998:<SBA>:property-tree-graph` |
| concept graph | The graph of the class thread. D8 files it under "One concept's own graph". | `39998:<SBA>:concept-graph` |
| core nodes graph | The graph of these eight nodes and what joins them. | `39998:<SBA>:core-nodes-graph` |

### Set

A named group of a concept's elements. The superset holds them all. **Concept mapping:** `39998:<SBA>:set`, and `39998:<SBA>:superset` for a superset.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| name | text | yes | |
| elements directly in it | words | no | An element can sit directly in several sets of one concept. D7 counts it once. |
| sets inside it | sets | no | |
| sets it sits in | sets | yes, unless it is a superset | One or more. A set of one concept can sit inside a set of another, and its elements are then elements of both. When that set is a superset, its whole concept sits under the other. |

### Property

In the words of the owner's brief, one of "the fields its elements have". A concept's JSON Schema can name fields that have no property node. The concept dog had only its primary property, and its JSON Schema named slug, breed and name. As drawn, the Properties table names such fields in a note (X119), and the count leaves them out (open question 22). **Concept mapping:** `39998:<SBA>:property`, and `39998:<SBA>:primary-property` for the root.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| field name | text | yes | The field's name in an element's JSON. |
| type | a JSON type | yes | One of seven: text, number, whole number, yes or no, list, group and null. |
| title, description, required | text, and yes or no | no | |
| parent | a property | yes, unless it is the primary property | One. The primary property is a property of the concept's JSON Schema. |
| source of its values | a concept | no | Only a field of text, or a list of text values, can have one. |

### Validation node

In the words of the owner's brief, "something a word is checked against". The brief adds "Most are JSON Schemas", and on 2026-12-08 all were. **Concept mapping:** `39998:<SBA>:json-schema`. Firmware's general concept is validation tool (`39998:<SBA>:validation-tool`). The owner's own concept validation method names JSON Schema, JPG and PNG. A graph rule is another check on a word, and it is no validation node. Firmware's concept graph rule (`39998:<SBA>:graph-rule`) has one element for each rule.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| concept | a concept | yes | One. A word's validation nodes are the JSON Schemas of the concepts it is an element of. |
| what it requires | a JSON Schema | yes | |

### Relationship

In the words of the owner's brief, "a typed link from one node to another". **Concept mapping:** a relationship in the graph is no node and has no tapestryKey. Its type and the tapestryKeys of its two ends name it (B24). Its record is a different thing: an element of `39998:<SBA>:relationship`. That concept counted 22 elements, all for one type, and none held a JSON document.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| type | a relationship type | yes | |
| from, to | nodes | yes | One each. |
| values of its own | named values | no | Few relationships carry any. |
| record | a word | no | A word that names the same type and the same two ends. The page links to it as "The word that records it" (X161) when one exists (D44, B18). |

- **Traces to:** the owner's brief (no path step names the page for one relationship; D4 keeps it).

### Relationship type

A kind of relationship, such as HAS_ELEMENT. **Concept mapping:** `39998:<SBA>:relationship-type`. Firmware defines 14, and the owner's instance held 19. The graph also holds types that no element declares.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| name, description | text | name: yes | |
| stored form | text | yes | The word in capitals, as in the owner's brief: ENUMERATES. |

### Graph

In the words of the owner's brief, "a named part of the whole graph". In the graph, it is a word whose JSON lists nodes, relationship types, relationships and the graphs it imports. The whole graph is everything the instance holds, and it is no node. **Concept mapping:** `39998:<SBA>:graph`. Its kinds are the four elements of `39998:<SBA>:graph-type`: concept graph, core nodes graph, property tree graph and tapestry.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| name | text | yes | |
| kind | one of the brief's four | yes | Tapestry, brain, one concept's own graph and other. D8 files a concept graph under "One concept's own graph" and the other two under "Other". No brain exists (D5). As drawn, the graph picker counts 7, 0, 92 and 184, in that order (B3). The last two counts are inferred. The option the owner chose for D8 carries this filing, and the design guide's call 17 records it as the owner's choice (5.2). |
| nodes, relationship types, relationships | lists | yes | The last two can be empty. |
| graphs it imports | graphs | no | |

### Tapestry

In the words of the owner's brief, "a group of concepts woven together": a graph of the kind tapestry. **Concept mapping:** `39998:<SBA>:tapestry`. The owner's instance held seven: bot team, firmware, infinite harness, physics, tapestry protocol, test ontology and validation.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| name, title, description | text | name: yes | |
| member concepts | concepts | yes | The tapestry's own JSON lists each and imports its concept graph. No relationship in the graph joins them, so a list can name a concept this graph does not hold. That is the product team's inference (X175, B29). |
| integrations | relationships | no | Relationships a tapestry lists between nodes of its concepts. The product's documents name three sorts: a property takes its values from a concept, a set sits inside another concept's set, or one concept's header is an element of another. On the owner's instance, more than one tapestry listed each of two such relationships, so an integration belongs to the graph. No concept is named integration. |

- **What a chosen tapestry holds** (D6, D42, D43). What its own JSON lists, and what each member concept holds. D6 stays true: member concepts, their sets and properties, and every element of those concepts. A tapestry holds no tag node. By the lists alone the physics tapestry held about 30 nodes and none of its 71 ideas, and the class thread brings the ideas in.
- **A list and the graph can differ.** A graph node's lists were written at one time, and the graph can change after. As drawn, the Explorer follows the graph (open question 26).
- **Traces to:** The Owner Organizing Their Graph, step 5 (Looking at one subject).

### Link by key

A pointer from a word to another node of this graph: "tapestry:" followed by that node's tapestryKey. The owner accepted its decision record on 2026-11-18 and named it in the owner's one real case (D22). **Concept mapping:** none. It is a value inside a word's JSON.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| target | a node, by tapestryKey | yes | The tapestryKey never changes, so the link still finds a node that moves to another concept. A target that is gone shows as plain text, with X144 (D35). |
| words | text | in text only | In text the link's own words are the link, and pointing at it shows the target's name (D40). |

- **As a value** (D35). Where a property takes its values from a concept, each value should be a link to one element of that concept. The page shows the target's name, and a click opens it. A value can still be no link: it came before the join, an older part of the product or an import wrote it, or the instance's owner or an admin let it through. Firmware's five cases hold plain values. Making a link stays in Phase 2.
- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together). D35 put following links in the first version.

### Stored JSON

The three places that can hold a word's JSON (D37). **Concept mapping:** none.

| Place | Where it is | What it is for | On the owner's instance |
|---|---|---|---|
| json tag node | In Neo4j: a tag node of type json, joined to the word. | It holds the word's JSON today. | 2,985 nodes had one. |
| tapestryValue | In Neo4j: a property on the node. | The decision record of 2026-12-01 names a node's own content tapestryValue. A small value stays here, a large one goes to the Tapestry LMDB, and a node the graph describes in full has none. Engineering has not built that. | It held the node's name on 2,419 nodes, and no JSON. |
| Tapestry JSON | In the Tapestry LMDB, a store beside the graph, under the tapestryKey. | The JSON the product builds from the word's JSON, with graphContext and other worked-out parts added. The product knows when it was built and what built it (RA10 to RA12). | No node had one. |

- **What "Stored JSON" says** (the owner's brief, D34, D37, D38). For each place, what it holds (RA2) and a mark against each validation node. A place that holds nothing, or text that is not JSON, reads "Could not be checked", by the product team's reading (open question 31). For each pair that holds JSON, "Compared · strictly equal" or each difference (RA13).
- **Two facts the owner has not been asked about.** Eight nodes had two json tag nodes, identical each time. As drawn, "Advanced" shows a card for each (X206), a call the owner has not confirmed (open question 32). For another author's word, or a firmware word, the instance keeps its own changes in a separate part on the node. That part is a fourth holder of content, and three nodes had one (open question 2).
- **Traces to:** The Builder Checking the Graph, step 3 (Tracking down what is broken).

### Tag node

One piece of a node's record, kept as a small node joined to the node it belongs to. A tag node is a node that is not a word, with its own tapestryKey, and a row of the Nodes table (D32). A new import of a word's signed record makes its tag nodes anew with new tapestryKeys, and the word keeps its own. **Concept mapping:** none. Firmware's concept tag is a different thing.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| type | text | yes | The tag node of type json holds the node's JSON. |
| values | text list | yes | |
| the node it belongs to | a node | yes | One. |

### Change entry

The record of one change that a graph operation made. A change entry is a node that is not a word. It is a row of the Nodes table (D32) and opens as P10. A list of what changed lately waits for a later phase (D24), which the product team places in Phase 3 (open question 44). **Concept mapping:** none. No relationship joins it to anything.

| Detail | Kind | Required | Notes |
|---|---|---|---|
| when | date and time | yes | |
| who | the instance's owner, an admin or a caller on the machine | yes | With a public key for an owner or an admin. Only a change entry records which person made a change. |
| operation | text | yes | |
| nodes it touched, what changed | tapestryKeys, and a list | yes | |

### Worked out when read

The Explorer stores none of these. It works each out from the things above when a reader opens a page. A Tapestry JSON holds its own dated answer for two of them, a word's concepts and a result for each JSON Schema. The Explorer works its own out.

#### Element

In the words of the owner's brief, one of "the words that belong to" a concept: a word that the concept's class thread reaches. **Concept mapping:** none is named element. Firmware's `39998:<SBA>:class-thread` has no elements.

- **The graph decides** (D29). The Explorer reads membership from the graph alone. A word is an element of several concepts when one concept sits under another, or when sets of two concepts each hold it directly.
- **The concept word** reaches a word only where the graph joins them. The product's list of concepts counted 1,128 elements for it, out of about 3,000 words, and that count runs short. Rover, an element of firmware's concept dog, is outside it, and no concept the owner made sits under it. The owner plans to bring every concept of words under it (D29, open question 15).
- **The owner's test** (D29): "The ability to identify, diagnose, and fix this problem". The product team reads identifying and diagnosing as reading, and the fix as a Phase 2 change. As drawn, the filter choice "Outside the concept **word**" and the sentence X97 serve the first two (open question 17).
- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together).

#### Validation result

For one word and one validation node: "Passes", "Fails" or "Could not be checked", each with its reason (D31). **Concept mapping:** none. The rules:

1. The Explorer reads the JSON Schema strictly. A part the JSON Schema requires and the word lacks is a fail (D30).
2. Where the JSON Schema asks for a part that only building adds, today graphContext, the Explorer looks for it in the Tapestry JSON. With no Tapestry JSON the word fails (D33). With no build date on the node, the reason says it has not been built (RS4), as D33 gives it. Where a build ran and the Tapestry LMDB holds no Tapestry JSON for the word now, the reason names the date of the build (RS5). The design guide adds RS5 for that case. The product has no check that says a Tapestry JSON is behind, so a pass can rest on one built before the word's last change. The product's tools set this part aside, and the two differ by the owner's decision (D54).
3. The Explorer judges everything else on the word's JSON in the graph, which the json tag node holds today (D33). Which place it reads once tapestryValue holds JSON is open (open question 32).
4. "Could not be checked" covers three cases: the word holds no JSON document, its JSON cannot be read, or the JSON Schema cannot be used. Rule 4 comes before rule 2.
5. Every fail carries a reason: the part, and what is wrong with it. The words file gives each reason (RS1 to RS11) and the line under it (RL1 to RL6).

- **In "Advanced"** the Explorer judges each stored place by rules 1, 4 and 5. Rules 2 and 3 do not apply there. This is the product team's reading of D34 (open question 31). **In the Elements table** each word gets the mark its own page gives for that concept (D26, B7). **When:** on opening, kept nowhere, by the product team's call (open question 24). Until it arrives a mark reads "Checking…" (X104).
- **On the owner's instance** no word had a Tapestry JSON. So every word that the graph joins to the concept word and that holds JSON fails that JSON Schema as not built. A word joined to it that holds no JSON document could not be checked, the 22 records of a relationship among them. The instance's JSON Schema for the concept word is older than firmware's, and it fails each word that holds JSON for a second reason, on the word types. A reinstall of firmware by the instance's owner clears that reason, and building does not (RL2, open question 23).
- **A second kind of finding.** A value of a field that takes its values from a concept can be no link, a link that names nothing, or a link to a node outside that concept. A graph rule covers all three, and the owner's instance lacked it. That rule judges from the instance owner's point of view, so its findings and the Explorer's can differ (open question 6). As drawn, each shows as a caption on the field (X142, X143, X144) and changes no mark, a call the owner has not confirmed (design call 23, open question 56).
- **Traces to:** The Builder Checking the Graph, step 3 (Tracking down what is broken). The Owner Who Is Not a Developer, step 3 (Meeting a failing mark).

#### Rendering tier

How a page lays a word out. In the owner's brief, "Tier 1, generic" shows name and description and "Works for every word". "Tier 2, schema-driven" shows the fields a JSON Schema names, "Used when the word has a schema and passes it". Of "Tier 3, custom": "None exist yet." **Concept mapping:** firmware has none. The owner's own concept rendering tier has three elements.

- A word seen from a concept shows "Tier 2, schema-driven" when it passes that concept's JSON Schema, and "Tier 1, generic" otherwise. The tier lines TL1 to TL7 say which, and why. The product team places "Tier 3, custom" views in Phase 5, and the owner has not confirmed it (open question 47).
- **Traces to:** The Owner Organizing Their Graph, step 4 (Judging what an agent made). The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized).

#### Count

The numbers of sets, properties and elements of a concept. Each equals the rows it stands for (D7): every set including the superset, every property including the primary property, and every element reached through the concept's sets, each counted once. The graph picker also counts the graphs of each kind (B3), under the kinds that D8 keeps.

- The product's list of concepts counts one property for every concept, stops five levels down and counts only some kinds of node as elements. Engineering decides how to give counts that follow D7 (open question 1). As drawn, the count of properties counts property nodes only (open question 22).
- Real case (B32): the physics tapestry's three concepts count, as sets, properties and elements, 32, 16 and 55 (physics glossary entry), 5, 23 and 14 (physics manuscript), and 1, 6 and 2 (physics stub).
- **Traces to:** The Builder Checking the Graph, step 2 (Checking what they just built). D28: "The numbers are right".

#### What the graph in view holds

The nodes and relationships that a reader's lists, counts and search draw on. For the whole graph, every node (D32). For one tapestry, what the tapestry holds (D6, D42, D43), with no tag node among them. As drawn, a tapestry's Nodes table says what brings each node in, under "In by" (X173), a call the owner has not confirmed (design call 43, open question 56).

- **Traces to:** The Owner Organizing Their Graph, step 5 (Looking at one subject).

#### Search result

A node that search found, where in it the term was found (its name, its description or a field), and the passage (D25). As drawn, results are words and concepts, and search does not look in tag nodes, change entries, person nodes or placeholders (B15). A term matches a whole word or the start of a word (open question 30). A word whose JSON sits in the Tapestry LMDB is found by its name and description only, by the product team's call (open question 4).

- **Traces to:** The Owner Organizing Their Graph, step 2 (Finding something half remembered). The Owner Who Is Not a Developer, step 5 (Coming back).

#### Join between two concepts

What the picture of a graph draws between two concepts (D45). One line joins two concepts when a property of one takes its values from the other (ENUMERATES), or when a set of one sits inside a set of the other (IS_A_SUPERSET_OF). Selecting the line names the property or the set. The picture keeps to the concept headers and supersets that the owner's brief names. The owner's option does not name the third sort of integration, where one concept's header is an element of another. As drawn, pressing HAS_ELEMENT in the picture's foot draws those lines (open question 20).

- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together). The Builder Checking the Graph, step 1 (First opening, on a fresh instance).

#### Plain sentence

A sentence that says in plain words what a relationship or a JSON Schema means (D46). The Explorer builds one where a simple rule gives a true sentence, and shows none elsewhere. The words file holds the rules as the strings RT1 to RT13.

- **Traces to:** The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized).

### A reader's visit

These belong to one reader's visit. Nothing stores them, and none has a concept. Each screen's address carries all but the last (D9, B24).

- **Graph in view.** The whole graph or one tapestry (D8), chosen in the graph picker. As drawn, opening a link to a node outside a tapestry widens it to the whole graph (B28, open question 25).
- **The concept a word is seen from.** The owner's brief calls it the embedding, and the switch reads "Seen from" (open question 16). It is one of the concepts the graph joins the word to (D29). A word opened from a concept's table opens seen from that concept. As drawn, a word opened with no route opens seen from its most specific concept (open question 19). A node that no concept reaches is seen from none.
- **Concept, view, node and "Advanced".** The concept and the table or page open, the node on it, and whether "Advanced" is open. **Route:** the way the reader came, shown as a trail. With no route the trail is built from where the thing sits (D9, B13).
- **Point of view.** The Explorer reads from everyone's on every visit, and the address does not carry it (7.2).
- **Traces to:** The Owner Organizing Their Graph, step 3 (Seeing how it hangs together) and step 7 (The first place they look). The Builder Checking the Graph, step 5 (Working in the owner's graph).

### Relationships

Named and directional. The word in capitals is the relationship type the graph stores, where there is one.

- Instance **has as owner** Person, and **has as admin** Person. Node **has** Tag node (HAS_TAG). The json tag node **holds the JSON of** its word.
- Node **is recorded as written by** an author, a person or the instance's assistant. Where the graph joins a word to its author (AUTHORS), the word's Relationships tab leaves that row out, a call the owner has not confirmed (open question 28), and "Advanced" shows "Author on record" (D36, B26).
- Concept header **is the concept for** Superset (IS_THE_CONCEPT_FOR). JSON Schema **is the JSON Schema for** the concept header (IS_THE_JSON_SCHEMA_FOR). The other five core nodes point to the concept header the same way: IS_THE_PRIMARY_PROPERTY_FOR, IS_THE_PROPERTIES_SET_FOR, IS_THE_PROPERTY_TREE_GRAPH_FOR, IS_THE_CONCEPT_GRAPH_FOR and IS_THE_CORE_GRAPH_FOR.
- Set **holds** Set (IS_A_SUPERSET_OF). Set **has as element** Word (HAS_ELEMENT).
- Property **is a property of** Property (IS_A_PROPERTY_OF), and the primary property **is a property of** the JSON Schema. Superset **gives its elements as values to** Property (ENUMERATES), so a property takes its values from a concept.
- Relationship **is of** Relationship type, and **runs from** Node **to** Node. Word **records** Relationship (D44).
- Graph **lists** Node, Relationship type and Relationship, and **imports** Graph. Tapestry **is a** Graph, **lists** Concept, and **lists** Relationship as an integration.
- Word **holds** Link by key, which **names** Node. Concept header **references** Placeholder (REFERENCES) when it points at a header this graph does not hold (B20). Change entry **names** the tapestryKeys it touched, and no relationship joins them.
- Worked out, with no stored type: Concept **sits under** Concept. Word **is an element of** Concept. Word **is checked against** Validation node. Concept **joins** Concept, where the picture draws a line (D45).

**ENUMERATES, as the graph holds it.** A graph operation writes it from the superset of the concept the values come from, to the property. It refuses an ordinary set as the source. The product's reads also recognize one that starts at an ordinary set, which an older part of the product could make. The product team saw none on the owner's instance (open question 42, for Phase 2). Firmware writes a second shape for five of its own cases, from a superset to a concept's JSON Schema node, which the graph operations do not read. An older part of the product writes the source's elements into that JSON Schema as a fixed list, and the list falls behind: the JSON Schema for relationship listed 14 relationship types where 19 existed. The engineering record lists the two shapes as open. The first version shows each shape as the graph holds it, by the product team's call (open question 5).

### States and lifecycle

The first version changes nothing in the graph (D3), so no state of the graph changes through the Explorer. A reader sees each state, and the last line is the reader's own choice.

- **Validation result:** "Passes", "Fails" or "Could not be checked". **A word seen from a concept:** "Tier 2, schema-driven" or "Tier 1, generic". Both are worked out. One word can pass seen from one concept and fail seen from another, so the switch can change its tier.
- **Each stored place:** holds JSON, holds text that is not JSON, or holds nothing. **The places together:** nothing to compare, when fewer than two hold JSON; strictly equal; or different (D38). On the owner's instance only the json tag node held JSON.
- **The Tapestry JSON of a word:** not built, then built, then gone. A later change to the word leaves it behind until the product builds the word again, and a new build can keep old content. The Tapestry LMDB sits inside the instance's container and in no backup. Each time the container is made again, every Tapestry JSON is lost, and the graph keeps the date of each build. On the owner's instance 610 nodes carried a build date with nothing in the Tapestry LMDB. Building adds parts, so a difference from the word's JSON does not say that a Tapestry JSON is behind.
- **A link by key:** names a node, or names nothing and shows as plain text. **A value of a field that takes its values from a concept,** read from everyone's point of view: a link to an element of that concept, a link to a node outside it, a link that names nothing, or no link.
- **A concept and the concept word:** under it or outside it (D29). **A concept header:** with a superset in this graph, or with none (D41).
- **A reader's visit:** the whole graph or one tapestry, as the reader chooses.

## 7. Reading the Graph: Rules the Explorer Follows

Seven rules govern every read. Each names its source and its standing.

### 7.1 The graph comes first

- The owner settled on 2026-07-24 that a person's graph is the definitive record, and that a signed record is a letter about it. The Explorer reads that graph in Neo4j, and the Tapestry LMDB beside it.
- The Explorer changes nothing (D3). No control adds, edits, deletes, connects, saves or publishes anything, and every change to the graph belongs to Phase 2. The terms panel opens with the line X7, and "Advanced" says so under its title (X196).
- A node with no signed record behind it shows and opens like any other (D2, D32). The graph operations sign nothing, so what a person makes through them has no signed record: a fact of the product on 2026-12-08.
- Signed records and relays are out of scope. The owner's brief lists "Nostr events and relays" under "Out of scope", and it says the Explorer explores the data in Neo4j. The Explorer reads no relay and publishes nothing. A tapestry that exists only as a signed record shows once it is in the graph (open question 3).

Source: the owner's settlement of 2026-07-24, D3 and the owner's brief.

### 7.2 Everyone's point of view

- Lists and counts show everything the graph holds, whoever wrote it, and no row says that another person wrote it (D2). The Concepts table lists the concept headers by other authors (D41). A node's author shows in "Advanced" alone (D36).
- The product's newer reads answer from a point of view. From the instance owner's, a node counts when it is the instance's own, or when that owner's web of trust scores its author above a cutoff. From everyone's, every node counts.
- The product team reads D2 as everyone's point of view on every visit, and the owner has not confirmed that reading (open question 6). On 2026-12-08 the instance owner's point of view would have left out 16 nodes by four other authors. As drawn, "Searching as" in the account menu changes nothing in the Explorer, and the caption X6 says so. The address carries no point of view.
- The graph rule on values that come from a concept judges from the instance owner's point of view. So its findings and the Explorer's can differ for a value that names another author's element.

Source: D2, D36 and D41; the product team's reading of D2.

### 7.3 Worked out when read

- Marks, counts, membership, what the graph in view holds, the reading under "Sits under", joins and plain sentences: the Explorer works each out from the graph when a reader opens a page. It stores none of them and writes nothing back.
- Membership comes from the graph alone (D29). Counts equal the rows they stand for (D7). What a tapestry holds follows D42 and D43.
- Keeping no mark is the product team's call, from the product's rule that a view is worked out when read. The owner has not confirmed it (open question 24).
- A Tapestry JSON holds its own dated answer for a word's concepts and for each JSON Schema. The Explorer works its own out.

Source: the product's rule that a view is worked out when read; D7, D29, D42 and D43.

### 7.4 Who may open the Explorer

- Only an instance's owner and its admins open the Explorer (D1). A signed-in reader who is neither gets a refusal, and a reader who is signed out is asked to sign in (B2, P13). The instance's owner alone changes the list of admins.
- Agents read and change the graph through the graph operations, and the Explorer's pages are for people (D18). The product team reads this as: an agent that holds an admin account is no reader of the Explorer's pages.
- Limiting the Explorer does not make the graph private. On 2026-12-08 today's pages and the product's reads that need no sign-in served the same graph content. Engineering added a public read of every concept header on 2026-12-04. Whether anything never published is meant to be private is open question 45, and its answer reaches the whole product. As drawn, the line X200 under "Copy link" speaks of the Explorer's own link only.
- The first version is for a person's own instance (D13). Whether it runs on the shared deployments is open question 48. Who may make each change in Phase 2 is open question 38.
- **Traces to:** D1 put the refusal in, and no path step names it. The Builder Checking the Graph, step 5 (Working in the owner's graph), for an admin who opens the owner's link.

Source: D1, D13 and D18; facts of the product on 2026-12-04 and 2026-12-08.

### 7.5 The concepts the Explorer reads

Every thing in section 6 maps to an existing concept, has no concept, or is worked out. Nothing is genuinely new: the first version adds no concept and writes nothing.

- **Existing concepts:** word, concept header, the eight core nodes, set, superset, property, primary property, JSON Schema, validation tool, relationship (for its record), relationship type, node type, graph, graph type, tapestry, graph rule and class thread. Each is a firmware concept, named in the form `39998:<SBA>:` and a short name. The owner's instance adds the owner's own concepts rendering tier and validation method.
- **In the graph, with no concept:** node, person node, tag node, change entry, placeholder, a relationship as the graph holds it, link by key, the json tag node and tapestryValue. **Beside the graph, with no concept:** the Tapestry JSON, in the Tapestry LMDB. **Outside the graph:** the instance. **Named by the product, with no concept:** element and integration.
- **Worked out, or part of a reader's visit:** validation result, rendering tier as shown, count, what the graph in view holds, search result, join between two concepts, plain sentence, point of view, graph in view, the concept a word is seen from, and route.
- **Named, and left out of the first version:** every change to the graph (Phase 2); the list of what changed lately (Phase 3); showing a tapestry to other people, and whether a word was ever published (Phase 4); a brain and its stricter rules (Phase 5, open question 46); choosing one concept's own graph or a graph of kind other (Phase 5); a "Tier 3, custom" view (Phase 5, open question 47); the trust pipeline's score cards (Phase 6 if the owner decides so, open question 48); a signed record of any kind (no phase). The product team proposes the order of Phases 3 to 6, and the owner has not confirmed it (open question 44).
- A node whose content is a file, such as an image, has no screen in the first version (open question 18). The decision record of 2026-12-01 gives a node states that say which place's value of a field counts, and engineering has not built them.

Source: the product team's reads of firmware and of the owner's instance on 2026-12-08.

### 7.6 Where the owner's instance stands today

These are the gaps on the owner's instance, read on 2026-12-08. The first version repairs none of them in the graph. Its own counts follow D7, so a reader never sees the product's older counts in the Explorer.

- tapestryValue holds a name on 2,419 nodes, where the decision record of 2026-12-01 puts a node's content. The Tapestry LMDB holds nothing for any node, and 610 nodes carry the date of a build.
- No concept the owner made sits under the concept word, and firmware's own dog sits outside it too.
- The instance's JSON Schema for the concept word is older than firmware's. Every word that the graph joins to the concept word and that holds JSON fails it, built or unbuilt.
- Six of firmware's twelve graph rules are elements here. The rule on values that come from a concept is absent.
- The concept dog has no property node under its primary property, and its JSON Schema names three fields. The saved data shows this for dog alone.
- 46 nodes among the parts of concepts and their elements hold no JSON document, records of relationships among them. The graph holds twelve headers, sets and items that no concept reaches, four supersets among them. Eight nodes have two json tag nodes.
- A word's word types and the graph disagree on some words. The engineering record says a check of 2026-12-06 found 88 of 2,731.
- The product's list of concepts counts differently from D7, and lists six concepts twice.
- ENUMERATES has two shapes, and the fixed list in the JSON Schema for relationship has fallen behind.

An instance's owner can close some gaps today, outside the Explorer. A reinstall of firmware replaces the older JSON Schema for the concept word, brings the missing graph rules and gives firmware's own nodes their word types. Its last pass builds a Tapestry JSON for the nodes with one of seven labels, and a button on the Dashboard does the same. The product's repair gives the instance's own nodes the word types they lack. Bringing the owner's concepts under the concept word is a change, and belongs to Phase 2. The rest waits on engineering, or on a change that the first version does not make.

Source: the product team's reads of the owner's instance on 2026-12-08.

### 7.7 Where the owner's answers differ from accepted engineering decisions

The owner accepted two engineering decision records, of 2026-12-01 and 2026-12-04. Told of them on 2026-12-08, the owner wrote: "I don't know what the team decided on 1 and 4 December." The record of 2026-12-01 names two things in the owner's words: "tapestryValue for what's in neo4j, tapestryCache for what's in LMDB". This document calls the second the Tapestry JSON. The owner's answers differ from the records, or go past them, on six points. The product team brings each to engineering, and the owner decides. The owner settled the first on 2026-12-10, in the record's favor (D53), and the second on 2026-12-11, keeping the owner's own answers, with the product's tools left as the records have them (D54). As drawn, the screens follow the owner's answers on the first five, and the canvas has not been redrawn for the first. The sixth asks nothing of the first version.

- **What a word is. Settled (D53).** The record of 2026-12-04 makes a word of a node whose validation node is a JSON Schema. D39 makes a word of a node whose data is expected to be JSON. They agree for every node a concept reaches. By the product team's reading of D39, they differed on a header, a set or an item that no concept reaches: twelve nodes on 2026-12-08. On 2026-12-10 the owner followed the record: such a node is not a word (open question 10).
- **Strict reading. Settled (D54).** The record of 2026-12-01 judges a word's own JSON with the parts worked out from the graph set aside, and the record of 2026-12-04 asks the Tapestry JSON to fit the JSON Schema in full. On 2026-12-08 the product's write check set the missing part aside and answered "waiting". D30 and D33 mark a word with no Tapestry JSON "Fails", and "Advanced" sets nothing aside (D34). On 2026-12-11 the owner kept D30, D33 and D34, and chose that the product's tools keep the records' reading, so the two differ by design. The record of 2026-12-01 gains a note that its set-aside is how the tools judge a word's own JSON (open question 11).
- **Three places.** The records name two: tapestryValue and the Tapestry JSON. D37 shows three (open question 12).
- **Strictly equal.** The record of 2026-12-01 expects a word's own JSON and its Tapestry JSON to differ by the parts building adds. D38 lists every difference (open question 13).
- **One JSON Schema or two.** The record of 2026-12-01 decides "One schema, two documents". D34 says "This part is not decided yet." (open question 14).
- **Every concept of words under the concept word.** D29 states a plan, and with it the owner's view on where the superset of a concept whose elements are not words sits. The records leave that point open (open question 15).

Source: the two engineering decision records and the owner's answers of 2026-12-08.

## 8. Scope Boundaries

The first version reads the graph and changes nothing in it (D3). The owner drew that line on 2026-12-08 and kept every reading part the brief lists (D4). The lines below bring that scope up to date with the owner's later answers (D29 to D46) and with the design step that ended on 2026-12-09.

### 8.1 In Scope (must ship)

Each line names the subsection of section 5 that specifies it, and the decision or source behind it. Three marks recur. "Beyond the brief" marks a line that goes past the owner's brief and decisions D1, D2, D5 to D17, D48 and D49, and the line says who put it in. "Not confirmed" marks a line, or a part of one, that the product team called and the owner has not confirmed. "Open" names an open question that a line waits on. Several lines need reads that the product does not give today, and engineering decides how to give them (open question 1).

- [ ] **Opening the Explorer, and the refusal.** One new entry, "Explorer", in the account menu of an instance opens the Explorer. The Explorer carries the same menu (D11). Only an instance's owner and its admins get in (D1). Anyone else who is signed in gets a refusal. A reader who is signed out gets "Sign in", and the same address opens after sign-in (B2). Section 5: the frame (B1) and the refusal (P13, B2).
  Traces to: The Owner Organizing Their Graph, step 1 (First opening); The Owner Who Is Not a Developer, step 1 (First opening); The Builder Checking the Graph, step 1 (First opening, on a fresh instance).
- [ ] **Knowing whose instance one is reading.** The top bar shows the instance's web address and a role line: "Your instance" for an instance's owner, and "You are an admin here" for an admin (B1). Section 5: the frame (B1). Beyond the brief: it comes from the Builder's path. Not confirmed: the product team made it a must-ship line (open question 8).
  Traces to: The Builder Checking the Graph, step 5 (Working in the owner's graph).
- [ ] **Labels a newcomer can follow.** Labels use the brief's terms exactly. The link "What the terms mean" opens a terms panel, and the terms in labels carry hints (B1). This line meets the test the owner kept the third user profile for: "would someone who has never met the terms get through each step?" (D20). Section 5: the frame and the terms panel (B1). Beyond the brief. Not confirmed: making that test a must-ship line is the product team's call (open question 9).
  Traces to: The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized).
- [ ] **The graph picker, and a tapestry as the graph in view.** A reader chooses "Whole graph" or one tapestry. Every list, count and search follows the choice. The picker lists the other kinds with their counts, "Brain" at 0, and a reader cannot choose them yet (D5, D8, B3). A chosen tapestry holds the nodes and relationships its own list names and what each member concept's own graphs list. It also holds each member concept's class thread, to any depth (D6, D42, D43). Its page has the tabs "Concepts", "Nodes" and "Picture" (B32). A link to a node outside the tapestry widens the graph in view to the whole graph (B28, open question 25). Section 5: the graph picker (B3) and a tapestry as the graph in view (P4, B32). D8 files a concept's concept graph under "One concept's own graph" and its two other graphs under "Other", the canvas's mapping that the owner kept. The design guide's call 17 records that filing as the owner's choice.
  Traces to: The Owner Organizing Their Graph, step 5 (Looking at one subject).
- [ ] **The Concepts table.** Each concept's name, its counts of sets, properties and elements, and "Sits under", with the description on request (B5). Each count equals the rows of that concept's own table (D7). On the whole graph the table lists every concept the graph holds, whoever wrote it, with no mark of the author (D2). Concept headers by other authors with no superset in this graph are rows with counts of 0, and each opens a page of its own (D41, P6, B30). The owner's instance held six on 2026-12-08. Section 5: the Concepts table (P1, B5) and a concept header with no superset (P6). Beyond the brief: the design step added the column "Sits under" and its filter for the owner's test in D29, which starts with finding a concept outside the concept word. Open: the column's label (open question 17) and what the count of properties covers (open question 22). Not confirmed: the product team reads D2 as everyone's point of view on every visit (open question 6).
  Traces to: The Owner Organizing Their Graph, step 1 (First opening); The Builder Checking the Graph, step 2 (Checking what they just built).
- [ ] **The Nodes table.** Every node the graph in view holds, with its name, kind, labels and concepts, and the description on request. Tag nodes, change entries and person nodes are rows too. A filter by label narrows the list (D32, B27). Inside a tapestry the column "In by" says what brings each node in (B32). Section 5: the Nodes table (P2, B27). The owner kept the table (D4) and chose that it lists every node (D32). Open: the kind of each row follows the product team's reading of what a word is (open question 21), save a node that no concept reaches, which reads "outside every concept" (D53).
  Traces to: the owner's brief (no path step names it; D4 keeps it).
- [ ] **Sorting, filtering and paging.** The Concepts table and the Nodes table sort, filter and page, as the brief asks. Every other table of the Explorer follows the same rules (B4). Section 5: the Concepts table and the Nodes table (B4).
  Traces to: the owner's brief (no path step names it; D4 keeps it).
- [ ] **Search.** Search finds a thing in the graph in view by a term in its name, its description or the values of its fields. A whole word matches. The start of a word matches too, as the reader types: "phys" finds "physics". Each result says where the term was found. Results are words and concepts. Inside a tapestry search returns nothing outside it (D25, B15). Section 5: search and the results page (B15, P12). Beyond the brief: the owner's answer of 2026-12-08 sets what search matches (D25). Open: whether letters in the middle of a word match (open question 30). Not confirmed: one limit of today's search stays, and a word whose JSON sits in the Tapestry LMDB is found by its name and description only (open question 4).
  Traces to: The Owner Organizing Their Graph, step 2 (Finding something half remembered); The Owner Who Is Not a Developer, step 5 (Coming back); The Builder Checking the Graph, step 2 (Checking what they just built).
- [ ] **Opening a node from its tapestryKey.** A short address made from a node's tapestryKey alone opens that node's page with no route (B16, B24). A tapestryKey pasted into search gives "Open the node with this tapestryKey" as its first result (B15). "Advanced" shows "Address of this node" with "Copy link". A key that names nothing opens the not-found page (P14). An agent or a tool hands such a link to a person and opens no page itself (D18, D24). Section 5: addresses and opening a node by its tapestryKey (B16, B24, P14). Beyond the brief: it follows from D24. Not confirmed: the product team added that the first version says what the link looks like and where an agent or a tool reads that form. The design guide writes the form, and engineering sets its spelling. No place for agents and tools is named yet (open question 7).
  Traces to: The Owner Organizing Their Graph, step 4 (Judging what an agent made); The Builder Checking the Graph, step 2 (Checking what they just built).
- [ ] **One concept.** An overview with the names, the description, the three counts, "Under which concepts" and "Tapestries that list this concept" (B6). A table each for its elements, sets, properties, core nodes and relationships (B7, B8, B9, B31). The three pictures the brief names: "Main", "Property tree" and "Set tree" (B22). What one concept holds follows the same rule as a tapestry (D42, D43). Section 5: a concept (P5). The owner kept the pictures (D4). Open: the Properties table lists property nodes only (open question 22).
  Traces to: The Builder Checking the Graph, step 1 (First opening, on a fresh instance); The Owner Organizing Their Graph, step 3 (Seeing how it hangs together); The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized).
- [ ] **The failing words of a concept.** The Elements table carries each word's mark against the concept's JSON Schema, with a filter by mark: "Passes", "Fails" and "Could not be checked". The mark in the list is the mark the word's own page gives for that concept (D26, B7). Section 5: a concept, its Elements table (P5, B7). Beyond the brief: the product team proposed it, and the owner accepted it (D26). Not confirmed: the column of marks and the filter are a call of the design guide (open question 56).
  Traces to: The Builder Checking the Graph, step 3 (Tracking down what is broken).
- [ ] **One word.** Its fields at Tier 2 when it passes the JSON Schema of the concept it is seen from. Otherwise its name and description at Tier 1. A quiet tier line says which tier and why. Room stays for a Tier 3 view, and none is built (B10). The card "Validation nodes" gives each validation node one of three marks, "Passes", "Fails" or "Could not be checked", each with its reason in plain words (D31). The Explorer reads each JSON Schema strictly. A missing graphContext is a fail until the word is built (D30, D33, D54). The tab "Relationships" lists the relationships in and out, which the product team reads D4 as keeping (B26). A header, a set or an item that no concept reaches is not a word (D53), and opens as a node that is not a word (B20). Section 5: a word (P7, B10) and a word's Relationships tab (B26). Beyond the brief: the brief asks for the mark alone. The reason under a mark comes from the paths, and the owner chose it (D31). The strict reading differs from the product's tools by the owner's decision (D54). Open: how the Explorer tells a word (open question 21), and the tag nodes and author left off the tab "Relationships" (open question 28). Not confirmed: the Explorer works a mark out when the reader opens the page and keeps none (open question 24).
  Traces to: The Owner Organizing Their Graph, step 4 (Judging what an agent made); The Owner Who Is Not a Developer, step 3 (Meeting a failing mark); The Builder Checking the Graph, step 3 (Tracking down what is broken).
- [ ] **Links by key in a word.** The Explorer follows the links by key a word already holds. A link that is the value of a field shows its target's name. A link in text shows its own words, and pointing at it shows the target's name. A link whose target the graph does not hold shows as plain text (D35, D40, B12). Section 5: a word, its field values and links by key (B12). Beyond the brief: the owner moved it in from Phase 2 (D35). Making a link stays in Phase 2.
  Traces to: The Owner Organizing Their Graph, step 3 (Seeing how it hangs together).
- [ ] **Staying in context with "Seen from".** A word opened from a concept stays inside that concept. The switch "Seen from" shows it from any other concept the graph joins it to. It offers the concept word only where the graph joins the two (D29, B11). Section 5: "Seen from" (B11). Open: the switch's label (open question 16), and which concept a word opened with no route is seen from (open question 19).
  Traces to: The Owner Organizing Their Graph, step 3 (Seeing how it hangs together).
- [ ] **One set, one property, one JSON Schema node and one graph node.** Each opens as a word with a block that names the concept it is a part of (B17). A property's page says whether an ENUMERATES relationship ends at it and where its values come from. The page offers no control to delete or connect one. A plain sentence shows where a simple rule gives a true one (D46). Section 5: a set, a property, a JSON Schema node or a graph node (P8, B17). Open: how a page shows each shape of ENUMERATES (open question 5). Not confirmed: opening these nodes as words is a call of the design guide (open question 56).
  Traces to: The Owner Organizing Their Graph, step 3 (Seeing how it hangs together).
- [ ] **One relationship.** A page of its own: the relationship type, the node at each end, its own values, and a plain sentence where a rule gives one (D46). When a word records the same relationship, "The word that records it" links to that word (D44, B18). Section 5: a relationship (P9, B18). The owner kept this page (D4). Beyond the brief: the link to the record (D44). Not confirmed: the page has no tier line, where the brief gives a relationship tiers (open question 56).
  Traces to: the owner's brief (no path step names it; D4 keeps it).
- [ ] **A node that is not a word.** A tag node, a change entry, a person node, a placeholder and a node outside every concept each open a page that says what the node is and what it holds (B20, D53). Section 5: a node that is not a word (P10, B20). Source: the owner's brief, and D32, which makes these nodes rows of the Nodes table. Not confirmed: a person node shows its public key cut to 8 characters and no name (open question 33).
  Traces to: the owner's brief (no path step names it; D4 keeps it).
- [ ] **"Advanced", for reading only.** The quiet link "Advanced" opens two tabs. "Neo4j properties" shows the node's raw properties, its tapestryKey, "Address of this node", its labels, its tag nodes and "Author on record". A word's author shows here and nowhere else (D36). For a word, "Stored JSON" shows one card for each of the three places that hold a word's JSON: the json tag node, tapestryValue and the Tapestry JSON (D37). Each card says whether the place holds anything and whether that is valid JSON. When the place holds JSON, the card gives its mark against each validation node. The card "Compared" calls two places equivalent only when they are strictly equal, and lists every difference (D34, D38, B21). Nothing in "Advanced" edits (D3). Section 5: Advanced (P11, B21). Not confirmed: D34 and D38 apply to the three places, and "Advanced" judges each place alone (open question 31). Open: the owner's answers differ from engineering's records on three places, on strictly equal, and on one JSON Schema or two (open questions 12, 13 and 14). A word with two json tag nodes, or with the instance's own changes, waits too (open questions 2 and 32).
  Traces to: The Builder Checking the Graph, step 3 (Tracking down what is broken); The Owner Organizing Their Graph, step 4 (Judging what an agent made).
- [ ] **The picture of each graph.** It draws each concept header paired with its superset, and the relationships the graph holds between them. A dashed line joins two concepts where a property of one takes its values from the other, or where a set of one sits inside a set of the other (D45, B22). Section 5: the pictures (P3, P4, B22). The owner kept the pictures (D4). Beyond the brief: the line between concepts (D45). Open: how the picture of the whole graph opens (open question 29), lines from a superset to a concept header (open question 20), and a tapestry's own list against the graph (open question 26).
  Traces to: The Owner Organizing Their Graph, step 3 (Seeing how it hangs together).
- [ ] **Addresses, the route and the trail.** Every screen has its own address, and the address carries the route. "Copy link" beside the trail shares it. A reader who arrives with no route sees a trail built from where the thing sits (D9, B13, B24). Section 5: addresses and the trail (B13, B24). Not confirmed: B13 settles the three trail cases that round 2 left undrawn (D9), and the owner reviews them with the design guide (open question 56).
  Traces to: The Builder Checking the Graph, step 5 (Working in the owner's graph); The Owner Organizing Their Graph, step 7 (The first place they look).
- [ ] **The list panel and the preview panel.** The list panel keeps the rows of the table a reader opened a name from. The preview panel shows a short summary of a row, or of a part of a picture, without leaving the page (B14). Section 5: the two panels (B14). Source: the layout the owner chose, "B with A's panels" (D47).
  Traces to: The Owner Organizing Their Graph, step 3 (Seeing how it hangs together) and step 2 (Finding something half remembered); The Builder Checking the Graph, step 3 (Tracking down what is broken); The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized).
- [ ] **Designed states.** Every part that loads on its own has three states: while the Explorer reads, when the read failed, and with nothing to show (B34). When the Explorer cannot read the graph, the page shows P15. A key that names nothing shows P14. A long description and a narrow window of 760 px (B23) are drawn too. Every state holds in Light and in Dark, and "System" follows the device's setting. Section 5: loading, failure and nothing to show (B34, P14, P15) and the narrow window (B23). Source: D10 and the owner's brief. Round 3 of the canvas drew these states, and the owner has not reviewed them (open question 56).
  Traces to: D10 (no path step names it).

### 8.2 Stretch

None. The owner kept every reading part of the brief in the first version (D4), and the product team proposes no stretch.

### 8.3 Out of Scope (Phase 2 and later)

Each line gives its phase. Section 9 gives the order of the phases and who set it.

- **Placing a new idea in a concept, and moving an idea from one concept to another.** Phase 2, first (D3). Traces to: The Owner Organizing Their Graph, step 6 (Placing or moving an idea); The Owner Who Is Not a Developer, step 4 (Changing the shape).
- **Making a concept, making a tapestry, adding a concept to a tapestry and removing one, and adding and removing an integration.** Phase 2, after placing and moving, in the order the product team proposes (open question 43). Traces to: the owner's brief and the owner's real case (D22).
- **Deleting an ENUMERATES relationship, and connecting one by choosing a set.** Phase 2. Whether a property may take its values from an ordinary set is open (open question 42). Traces to: the owner's brief.
- **Editing a word's stored JSON in "Advanced".** Phase 2, once engineering builds its model for where a word's JSON lives (D3). An instance's owner and its admins may make this edit (D1). Three questions go with it: which place it changes and in what form (open question 40), which words no edit touches (open question 39), and how a reader learns that an edit leaves another author's word as it is (open question 41). Traces to: The Builder Checking the Graph, step 4 (Fixing a word's stored JSON).
- **Making a link by key.** Phase 2 (D35). The owner's hyperlink idea, "create hyperlinks (tapestry:<tapestryKey>)", is input to Phase 2's design round. The owner called it "just one idea" (D22). Following the links a word already holds is in the first version. Traces to: D22.
- **Bringing every concept of words under the concept word.** Phase 2. The owner's test in D29 ends with the fix, and the product team reads that fix as a change for Phase 2. Where the superset of a concept whose elements are not words sits is open (open question 15). Traces to: D29.
- **The other additions, deletions and edits that the brief leaves to the designer.** Phase 2, last (open question 43). Traces to: the owner's brief.
- **Who may make each change, and what a person sees when the graph cannot be written.** Phase 2. The owner answers who may make each change before Phase 2's design round (open question 38). No user profile covers an admin who looks after someone else's instance yet (D21, open question 54). Traces to: D1 and D21.
- **A list of what was added or changed lately.** Phase 3. The owner chose links first and a list later (D24), and the product team placed the list in Phase 3 (open question 44). Traces to: The Owner Organizing Their Graph, step 4 (Judging what an agent made).
- **Showing a tapestry to other people and teaching from one, on a separate public page, and saying whether a word was ever published.** Phase 4. The owner chose "Somewhere else, later" (D23), and the product team placed the page in Phase 4 (open question 44). It waits on who may read a graph (open question 45). Traces to: D14 and D23.
- **Choosing one concept's own graph or a graph of kind other in the picker, a graph of kind brain, and Tier 3 views.** Phase 5. A brain waits on the owner's statement of its stricter rules (D5, open question 46). The brief puts Tier 3 views out of scope and also says "Leave room for them", so their phase is the product team's proposal (open question 47). Traces to: D5, D8 and the owner's brief.
- **The Explorer on the shared deployments that have customers.** Phase 6, only if the owner decides it runs there (D13, open question 48). Traces to: D13.
- **Retiring today's Tapestries pages, and deciding whether the Concepts, Nodes and Reading Views pages follow.** The phase "Retire the older pages", with no place in the order yet (D27, open questions 49 and 50). Traces to: D11 and D27.
- **A node that stands for a file, such as an image.** No phase holds it yet. The first version models no such node. What replaces firmware's image concept is open with the owner in the engineering record (open question 18). Traces to: the owner's brief.

The owner's brief puts two more things out of scope and asks for no effort on a third. The product team gives the three no phase. Each comes back only through a new discovery.

- **Nostr events and relays.** The Explorer shows only what the graph holds.
- **Sign-in.** The Explorer uses the product's existing sign-in and draws none (B2).
- **Phone layouts.** The brief says "don't spend effort on phone layouts". A window under 760 px keeps the narrow layout and scrolls sideways (B23).

**Today's pages in the meantime (D27).** Nothing retires for now, and the question comes back after the first version is in use ("Decide later"). Engineering fixes what breaks on today's Tapestries pages and adds nothing new to them. Open improvement work on them stops ("Fixes only"). Work on the Concepts, Nodes and Reading Views pages goes on as now ("Tapestries pages only"). Two pieces of engineering work bear on "Fixes only".

- One open engineering book concerns the Tapestries pages: listing the tapestries an instance holds under another author's tapestry concept. Engineering filed it as a bug and merged its change, so the answer stops nothing there. On 2026-12-08 its review and close remained.
- One item on the engineering ledger has two parts. "Fixes only" stops the first: moving the rest of the Tapestries pages' reads to the graph. It does not speak to the second: bringing signed records into the graph, the older tapestries that exist only as signed records among them. The product team proposes that the second part goes on, and the owner has not confirmed it (open question 3).

Until Phase 2 a person makes a tapestry or changes its members on today's Tapestries pages, or through an agent. Until Phase 4 a visitor sees a tapestry there. A tapestry with no signed record does not open on those pages, so until Phase 4 no page opens it as a tapestry for a visitor. An instance's owner and its admins open it in the Explorer. Today's other pages and the product's reads that need no sign-in still serve its node, so it is not private (open question 45).

## 9. Phase Roadmap

The owner set the first version and the start of Phase 2 (D3, D4). The order of Phases 3 to 6 is the product team's proposal, and the owner has not confirmed it (open question 44). No date and no budget are fixed (D48).

- **The canvas review.** Round 3 of the canvas drew the loading, failure and Dark states before the engineering stories, as D10 asks, and the owner reviews them on the canvas. Engineering keeps the drawings in the repository at the version that follows that review (D12). Which rounds the owner reviews is open (open question 56).
- **First version: "Read the graph."** Everything in section 8.1. A reader opens their own graph, finds any concept or word, reads it in plain words and follows how it connects. The first version changes nothing in the graph. It serves the two main user profiles: the Builder Checking the Graph and the Owner Organizing Their Graph. The Owner Who Is Not a Developer tests its reading path (D20). The owner set it (D3, D4).
- **Phase 2: "Change the graph."** It starts with placing a new idea in a concept and moving an idea between concepts. That is the part of the owner's real case the owner put first (D3, D22). The other changes in section 8.3 follow, in an order the product team proposes (open question 43). The edit of a word's stored JSON comes once engineering builds its model for where a word's JSON lives (D3). Phase 2 needs a design round of its own first: round 3 of the canvas draws no screen for a change. Before that round the owner answers who may make each change (open question 38) and which words no edit touches (open question 39). The product team takes the owner's statement of what a reader who is not a developer needs as the bar for this phase, and the owner has not confirmed it (open question 53). The owner set its start.
- **Phase 3: "See what changed."** A list of what was added or changed lately. The owner chose links first and a list later (D24). The product team placed the list here.
- **Phase 4: "Show and teach."** A separate public page where a person shows a tapestry or teaches from one (D14, D23). The phase also carries a line on whether a word was ever published. It waits on who may read a graph (open question 45). The product team placed the page here, and the owner has not confirmed it (D23, open question 44).
- **Phase 5: "More kinds of graph, and hand-built views."** Brain graphs (D5, open question 46), the other kinds in the picker (D8) and Tier 3 views (open question 47).
- **Phase 6: "Beyond one person's instance."** The shared deployments that have customers, if the owner decides so after the first version (D13, open question 48).
- **Retire the older pages.** It has no place in the order yet: the owner chose "Decide later" (D27). The product team brings the question back after the first version is in use (open questions 49 and 50). Once the Tapestries pages retire, the control panel's Tapestries entry points to the Explorer (D11).

**Until Phase 2.** The first version does not solve the owner's real case (D22). The owner still manages a structure that is "constantly in flux" outside the Explorer. On today's pages nearly every change publishes. Agents and the graph operations change the graph with no screen. Every repair leaves the Explorer: a builder who finds a fault fixes it with their own tools. That is the cost of a first version that only reads and so cannot damage the graph. The owner chose that line (D3).

## 10. Success Metrics

The owner chose all four measures on 2026-12-08 (D28). A person checks each one by looking at the product or by asking, and none needs instrumentation. The product team added details that the owner has not confirmed: the month in measures 2, 3 and 4, the day each month starts, who checks each measure, and five ideas in measure 4 (open question 55). A month starts on the day the first version is on the owner's instance. For measure 2 it starts on the day the first version is on that teammate's own instance. Nobody has measured how the owner or a teammate looks through a graph today, so no measure has a baseline.

1. **"I stop using the other places."**
   - Success: for one month the owner answers their questions about the graph in the Explorer. The owner opens neither the older pages nor the database's own browser. The month is in the option the owner chose.
   - Who checks, how and when: the owner reports at the end of the month.
   - Not confirmed: the product team reads this as a test of looking. Making or changing something still happens elsewhere until Phase 2, and it does not count against the measure (open question 55). Today the owner looks in four places: "Concepts pages", "Tapestries or Nodes pages", "Neo4j Browser" and "I ask an agent" (D51). The measure names the first three. Whether asking an agent counts against it is open (open question 65).
   - Baseline: none measured. D51 records where the owner looks, with no counts.
   - It tests: The Owner Organizing Their Graph, step 7 (The first place they look).
2. **"The team checks builds there."**
   - Success: within the month, each teammate uses the Explorer on their own instance after building or importing something, and says it answered the check.
   - Who checks, how and when: the owner asks each teammate.
   - Baseline: none. Nobody has asked a teammate what they need (D52). Unless someone asks one sooner, this measure is the first time anyone does (open question 52).
   - It tests: The Builder Checking the Graph, step 2 (Checking what they just built) and step 6 (The check that ends every build).
3. **"The numbers are right."**
   - Success: on the owner's instance, every count the Explorer shows equals the rows behind it, for every concept (D7).
   - Who checks, how and when: the owner, or a teammate who is an admin on the owner's instance. They compare each count in the Concepts table with the rows of that concept's own Sets, Properties and Elements tables. They do it on the first day and again at the end of the month.
   - Baseline: none measured for the Explorer. On 2026-12-08 the product's own list of concepts counted otherwise in three ways. It counted one property for every concept. It stopped five levels down. It counted only some kinds of node as elements (D7, open question 1). On that day the graph held 92 concepts with a superset and six concept headers by other authors with none. So the whole graph's Concepts table holds 98 rows, and six of them count 0 (D41).
   - Open: what the count of properties covers (open question 22).
   - It tests: The Builder Checking the Graph, step 2 (Checking what they just built).
4. **"I can follow Physics."**
   - Success: the owner opens the Physics tapestry, finds any idea in it by a term they remember, and sees where it sits without reading JSON. Within the month the owner tries this on five ideas of their own choosing.
   - Who checks, how and when: the owner. Journey 3 of the design guide walks this path on the canvas: the graph picker, a search inside the tapestry physics, and an idea the search finds.
   - It needs the tapestry in the graph. The first version cannot make one, and a tapestry that exists only as a signed record does not appear (open question 3). On 2026-12-08 the graph on the owner's instance held a tapestry named physics, and its node carried no mark of a signed record.
   - What the tapestry held on 2026-12-08: three concepts. The concept physics glossary entry had 55 elements, physics manuscript had 14 and physics stub had 2. By the lists alone the tapestry held about 30 nodes and none of those 71 ideas, so the Explorer follows each concept's class thread to reach them (D43).
   - Marks on 2026-12-08, by the product team's reading of the saved data: the graph joins no element of the three concepts to the concept word. So an idea carries no mark against the concept word's JSON Schema. Whether an idea shows its named fields at Tier 2 depends on its mark against its own concept's JSON Schema. A word that fails, or that the Explorer could not check, shows Tier 1 and leaves the rest to "Advanced".
   - The tapestry's concept headers, sets and properties are joined to the concept word, and each that holds JSON shows "Fails" against it. One reason is that no word had a Tapestry JSON (D33). The other comes from the instance's older JSON Schema of the concept word, and it clears when the instance's owner reinstalls firmware (D54; open question 23).
   - Open: whether a term the owner remembers matches in the middle of a longer word (open question 30).
   - Baseline: none measured.
   - It tests: The Owner Organizing Their Graph, step 2 (Finding something half remembered) and step 5 (Looking at one subject).

## 11. Open Questions

Each question names one decision and its options. The numbers run once across the whole section. "As drawn or as written now" says which option the canvas, the design guide or an earlier decision carries today. A question ends with who decides and with what waits on the answer.

### Questions that bear on the first version's data and rules

Ten more questions on the first version's data sit with the design questions further down, because the design guide holds them for the owner:

- which concept a word opened with no route is seen from (question 19);
- how the Explorer tells a word (question 21);
- what a concept's Properties table lists and counts (question 22);
- when a mark is worked out (question 24);
- which the Explorer follows when a tapestry's own list and the graph differ (question 26);
- letters in the middle of a word, in search (question 30);
- how "Advanced" judges the three places that hold a word's JSON (question 31);
- what a word's mark reads when more than one holder could give its JSON (question 32);
- a person's name (question 33);
- the source of a count the canvas draws (question 37).

Questions 10 to 15 set six of the owner's answers beside two engineering decision records. The owner has answered questions 10 and 11 (D53, D54).

**1. Reads the first version needs and the product lacks.** The first version shows lists and counts that the product cannot give yet, and engineering decides how to give them. On 2026-12-08 no operation listed every node with its labels or every graph with its kind, and four of the eleven planned reads were not built. The product's list of concepts counts differently from D7 in three ways: it counts one property for every concept, it stops five levels down, and it counts only some kinds of node as elements. Its search operation matches whole words only and cannot keep to one tapestry, and the first version needs both (D25). The Explorer follows a concept's class thread to any depth (D43). The read that each concept graph keeps for its class thread stops five levels down. A chosen tapestry holds what D42 names. Options: (a) widen the product's existing reads to give what the first version needs; (b) add reads for the Explorer and leave the existing reads as they are; (c) choose read by read as each engineering story is written. As drawn or as written now: the first version must show every node with its labels (D32), the graph picker's count for each kind with every tapestry by name (D8, B3), and counts that follow D7. Nothing says yet how engineering gives them. Who decides: engineering. Waits on it: the Concepts table (P1), the Nodes table (P2), the graph picker (B3), search (B15) and a tapestry as the graph in view (P4).

**2. The instance's own changes in "Advanced".** For another author's word, or a firmware word, the instance keeps its own changes in a separate part on the node. The product's newer reads lay that part over the word's JSON, and its older reads leave it out. On 2026-12-08 three nodes on the owner's instance had such a part. Nobody has asked the owner whether "Advanced" shows it beside the three places of D37. Options: (a) "Stored JSON" shows the part as a fourth holder of content, with what it holds; (b) "Stored JSON" keeps to the three places D37 names. As drawn or as written now: none. No screen draws a word with such a part. Who decides: the owner. Waits on it: the "Stored JSON" tab of "Advanced" (P11) for those words. Question 32 asks whether a word's mark applies those changes.

**3. Older tapestries that exist only as signed records.** An engineering ledger item has two parts. The owner's "Fixes only" (D27) stops the first: moving the rest of the Tapestries pages' reads to the graph. It does not speak to the second: bringing signed records into the graph, the older tapestries that exist only as signed records among them. The Explorer shows only what the graph holds. A tapestry made before saving one began to write the graph (2026-08-05 on staging, later on production) exists only as a signed record unless someone has saved it since. Options: (a) the second part goes on while engineering builds the Explorer; (b) it stops with the improvement work on the Tapestries pages. As drawn or as written now: (a) is the product team's proposal, and the owner has not confirmed it. Who decides: the owner. Waits on it: which tapestries the first version can show, and success measure 4, which needs the Physics tapestry in the graph. On 2026-12-08 the graph on the owner's instance held a tapestry named physics, and its node carried no mark of a signed record.

**4. Search and a word whose JSON sits in the Tapestry LMDB.** Today's search finds a word whose JSON sits in the Tapestry LMDB, and no longer in the graph, by its name and description only. The product team keeps that limit in the first version. The option the owner chose for search (D25) did not mention it. On 2026-12-08 no node on the owner's instance had a Tapestry JSON, so the limit touched no word there. Options: (a) keep the limit; (b) search reads the Tapestry LMDB too, in the first version. As drawn or as written now: (a), in B15 (design call 79). No screen draws the limit. Who decides: the owner. Waits on it: search (B15) and the results page (P12).

**5. How a page shows each shape of ENUMERATES.** ENUMERATES says where a property's values come from, and the graph holds it in two shapes. On 2026-12-08 a graph operation wrote it from the superset of the source concept to the property, and refused an ordinary set as the source. Firmware writes a second shape for five of its own cases: from a superset to a concept's JSON Schema node, with no property between. The graph operations do not read that shape. An older part of the product writes the source's elements into the JSON Schema as a fixed list, and the list falls behind: on the owner's instance the JSON Schema for relationship listed 14 relationship types where 19 existed. The engineering record lists the two shapes as open. Options: (a) each shape as the graph holds it; (b) a page says in a sentence that the JSON Schema takes its values from the other concept. As drawn or as written now: (a), the product team's call, which the owner has not confirmed (design call 47). A property's page shows "Takes its values from" with the sentence RT1. A JSON Schema node's page shows the fixed list beside the elements of the other concept, with both counts, and no sentence joins them (B17). Who decides: the owner. Waits on it: the page of a property and of a JSON Schema node (P8), and the caption X142 (B12).

**6. Point of view.** The product's newer reads answer from a point of view. From the instance owner's, a node counts when it is the instance's own or when that owner's web of trust scores its author above a cutoff. From everyone's, every node counts. The product team reads D2 as everyone's point of view on every visit, and the owner has not confirmed that reading. On 2026-12-08 the instance owner's point of view would have left out the 16 nodes by four other authors on the owner's instance. The graph rule on values that come from a concept judges from the instance owner's point of view, so its findings and the Explorer's can differ for a value that names another author's element. Options: (a) everyone's point of view on every visit; (b) the choice under "Searching as" in the account menu changes what the Explorer lists. As drawn or as written now: (a). "Searching as" changes nothing in the Explorer, and the caption X6 says so (design call 27). The address carries no point of view. Who decides: the owner. Waits on it: every list, count and search result of the first version, if the owner chooses (b).

**7. The link made from a tapestryKey.** The owner chose to reach what an agent or a tool changed through links (D24): an agent or a tool hands a person a link to each thing it touched, and agents keep to the graph operations (D18). The product team added a need, which the owner has not confirmed: the first version says what that link looks like and where an agent or a tool reads the form. Whether an agent or a tool then hands over its links depends on whoever runs it. Options: (a) keep the addition and name a place where agents and tools read the form; (b) design a place in the Explorer that states the form; (c) drop the addition and leave the form in the design guide only. As drawn or as written now: the design guide writes the form for the people who run agents and tools. It is the instance's web address, then the Explorer's path for a node, then the node's tapestryKey (B16). The spelling in B24 is a proposal, and engineering sets it. "Advanced" shows "Address of this node" with "Copy link" and the line X200. No screen shows the form to an agent or a tool, and no place is named yet (design call 54). Who decides: the owner. Waits on it: the must-ship line on opening a node from its tapestryKey.

**8. Knowing whose instance one is reading.** At step 5 of the path of the Builder Checking the Graph, a teammate who is an admin on the owner's instance opens a link the owner sent. No decision tells that admin whose instance they are reading. The product team made this a must-ship line, and the owner has not confirmed it. On 2026-12-08 the product had no setting for an instance's name. Options: (a) keep the line in the first version; (b) drop it from the first version. As drawn or as written now: (a). The top bar shows the instance's web address and a role line: "Your instance" (X2) for an instance's owner and "You are an admin here" (X3) for an admin (B1). Where those two stand is design call 25, which the owner reviews with the design guide. Who decides: the owner. Waits on it: the top bar (B1).

**9. Labels a newcomer can follow.** The owner kept the third user profile as a guess and as a test (D20): "would someone who has never met the terms get through each step?" The product team made that test a must-ship line, and the owner has not confirmed it. The owner's brief says "Use the terms above exactly in labels". Second Brain bans element, kind, schema, superset and concept header from any text its reader sees. The same person may read both products' screens. Options: (a) a must-ship line, met by the terms panel and the hints; (b) a must-ship line, with the terms Second Brain bans kept out of labels here too and plain words in their place; (c) a test for the owner's review of the design only, with no must-ship line. As drawn or as written now: (a). Labels use the brief's terms exactly. The link "What the terms mean" (X4) opens a terms panel, and terms carry hints (B1). The ban stays with Second Brain (design call 32). Who decides: the owner. Waits on it: every label of the first version, the terms panel and the hints.

### Questions where the owner's answers differ from accepted engineering decisions

The owner accepted two engineering decision records: one of 2026-12-01 on where a node's content lives, and one of 2026-12-04 on what a word is. Told of them on 2026-12-08, the owner wrote: "I don't know what the team decided on 1 and 4 December." The record of 2026-12-01 names two things in the owner's words: "tapestryValue for what's in neo4j, tapestryCache for what's in LMDB". This document calls the second the Tapestry JSON. The owner's answers differ from the records, or go past them, on six points. The product team brings each to engineering, and the owner decides. The owner answered question 10 on 2026-12-10 (D53) and question 11 on 2026-12-11 (D54).

**10. What a word is.** The record of 2026-12-04 says: "A node is a Word, if and only if its validation node is a JSON Schema." D39 defines a word by what its data is expected to be. The two agree for every node a concept reaches. They differ for a header, a set or an item that no concept reaches. On 2026-12-08 the owner's instance held twelve: six headers by other authors, four supersets and two other items. By the product team's reading of D39 each is a word with no validation node, and by the record none is a word. Options: (a) follow the owner's answer (D39); (b) follow the engineering record, and open such a node as a node that is not a word; (c) decide it with engineering at story time. As drawn or as written now: (a), by the reading that question 21 puts to the owner (B19). Who decides: the owner with engineering. Waits on it: the page those twelve nodes open, their kind in the Nodes table, and search.

**Answered 2026-12-10: (b).** The owner chose "(b) Not a word (Recommended)" (D53). A header, a set or an item that no concept reaches is not a word. Its row in the Nodes table reads "outside every concept" (X169), and it opens as a node that is not a word (K27, NW8; 5.16, B20). Search does not return it, save that a concept header with no superset still comes up as a concept (5.3, B15). No engineering record or graph operation changes: ADR tapestry-lmdb-protocol/0002 already says so (its Decision 3), and so do BIBLE §21 and §29. Once the derive step builds a Tapestry JSON for words alone, as that record plans, these nodes get none, and the JSON they hold stays where it is. The canvas still draws (a), on R3-WordNoConcept. Loom: A11.30.

**11. A strict reading of the JSON Schema.** The record of 2026-12-01 holds a line that its drafters proposed and the owner accepted: a word's own JSON is judged with the parts worked out from the graph set aside. The record of 2026-12-04 says the Tapestry JSON fits the JSON Schema in full. On 2026-12-08 the product's check on a write set the missing part aside and answered "waiting", and its list of the words that do not fit a concept set it aside too. D30 and D33 follow the records in part: the Explorer looks for graphContext in the Tapestry JSON and judges the rest on the word's JSON in the graph. Two things differ. A word with no Tapestry JSON gets "Fails", with the reason that it has not been built, where the write check answers "waiting". And in "Advanced" each place is marked against the same JSON Schemas with nothing set aside (D34). The record quotes the owner: "In principle, the validation node should have full authority over the format not only of tapestryValue but also of tapestryCache." Options: (a) follow the owner's answers (D30, D33, D34); (b) follow the engineering records and the write check, and set the parts worked out from the graph aside when judging a word's own JSON; (c) decide it with engineering at story time. As drawn or as written now: (a). On 2026-12-08 no word on the owner's instance had a Tapestry JSON. So every word that the graph joins to the concept word and that holds JSON gets "Fails" against it. Until the owner decides, the Explorer and the product's tools can give one word different marks. Who decides: the owner with engineering. Waits on it: the marks on a word's page, in the Elements table and in "Advanced".

**Answered 2026-12-11: (a).** The owner chose "(a) Keep it a fail" (D54). D30, D33 and D34 stand. A word with no Tapestry JSON gets "Fails" against a JSON Schema that requires graphContext, with the reason that it has not been built (RS4, RS5), and "Advanced" judges each place against the whole JSON Schema (RA4). Asked whether the product's tools should change to agree, the owner chose "Differ by design (Recommended)". So the tools keep the records' reading. The write check answers "waiting", and the list of the words that do not fit a concept and the description of one node count a word that lacks only graphContext as fitting. The product's check of a node as it stands, which judges the Tapestry JSON, already counts a node with none as a finding. ADR tapestry-lmdb-protocol/0001 gains Amendment 3, which says that its set-aside is how the tools judge a word's own JSON. No code, graph operation, firmware or BIBLE text changes. Asked too about word's old allowed list of word types, which the tools have set aside since 2026-12-11, the owner left it to question 23. Loom: A11.29.

**12. Three places.** The records name two places: tapestryValue and the Tapestry JSON. The record of 2026-12-01 says that almost none of its model is built, and that today a word's content is in its json tag node. D37 shows all three places in "Advanced". The same record puts a large tapestryValue in the Tapestry LMDB, in a part of the store for values kept nowhere else. Engineering has not built that part. Once it exists, the Tapestry LMDB holds more than the JSON the product builds. Options: (a) follow the owner's answer (D37): the json tag node, tapestryValue and the Tapestry JSON; (b) follow the engineering record: tapestryValue and the Tapestry JSON, once its model is built; (c) decide it with engineering at story time. As drawn or as written now: (a), three cards on the "Stored JSON" tab (B21). Who decides: the owner with engineering. Waits on it: the "Stored JSON" tab (P11).

**13. Strictly equal.** The record of 2026-12-01 says a word's own JSON is its Tapestry JSON without the parts worked out from the graph. It quotes the owner's deck: the two "are not necessarily identical". D38 calls two places equivalent only when what they hold is identical. So once a word is built, "Advanced" shows a difference that the record expects. Options: (a) follow the owner's answer (D38); (b) follow the engineering record, and compare with the parts worked out from the graph set aside; (c) decide it with engineering at story time. As drawn or as written now: (a). The card "Compared" lists every difference. The line RA15 says that the Tapestry JSON holds what building adds, such as graphContext. No sentence judges a difference (B21). Who decides: the owner with engineering. Waits on it: the card "Compared" in "Advanced".

**14. One JSON Schema or two.** The record of 2026-12-01 decides "One schema, two documents". One JSON Schema describes the Tapestry JSON, and a word's own JSON is judged against it with the parts worked out from the graph set aside. D34 says of the same point: "This part is not decided yet." For now the owner expects what tapestryValue and the Tapestry LMDB hold to validate against the same validation nodes. Options: (a) follow the owner's answer for now (D34): every place is marked against the word's validation nodes; (b) follow the engineering record: one JSON Schema, with the parts worked out from the graph set aside for the word's own JSON; (c) a JSON Schema for each place; (d) decide it with engineering at story time. As drawn or as written now: (a) (B21, and question 31). Who decides: the owner with engineering. Waits on it: the marks in "Advanced".

**15. Every concept of words under the concept word.** D29 states a plan in the owner's words: "Eventually, we will make every concept a subset of the concept for word, either directly or indirectly", "with the exception of the concept for images and any other concept whose elements are not words." The records leave open where the superset of a concept whose elements are not words sits. Firmware puts the image concept's superset under the concept word's today. On 2026-12-08 no concept the owner made sat under the concept word, and firmware's own dog sat outside it too. Options: (a) follow the owner's plan (D29); (b) follow the engineering records and leave the point open, with the image concept's superset where firmware puts it; (c) decide it with engineering at story time. As drawn or as written now: the first version changes nothing. The filter choice "Outside the concept **word**" on the Concepts table and the sentence X97 let a reader find and diagnose such a concept, the first two parts of the owner's test in D29. Who decides: the owner with engineering. Waits on it: nothing in the first version. Bringing a concept under the concept word is a change, for Phase 2.

### Questions on the design that the product team holds for the owner

The design guide's section "Calls the owner has not confirmed" marks 24 rows "Waiting question." They hold 22 questions: one question fills rows 69, 70 and 78. Each question below gives the guide's call number and the options of the guide's right column. The screens draw the assumption that "As drawn" names, and the owner can overturn it.

**16. "Seen from" or "Embedded in" (design call 1).** The switch on a word's page needs one label. The owner's brief says "Embedded in" and "switch the embedding". The owner later spoke of "seeing spot from the irish setter perspective", and a newcomer does not know "embedded". Options: (a) "Seen from"; (b) "Embedded in", the brief's words; (c) "Seen as". As drawn or as written now: (a), in X124, X125 and every string that says "seen from". No screen draws two labels. Who decides: the owner. Waits on it: the switch on a word's page (P7, P8), its hint, and the strings that name it.

**17. "Sits under" or "Subset of" (design call 2).** The Concepts table says where each concept sits in relation to the concept word. This serves the owner's test in D29: a reader identifies and diagnoses a concept outside the concept word. Options: (a) "Sits under"; (b) "Subset of", the owner's own words, in the table. As drawn or as written now: (a). The fifth column reads "Sits under", with a filter of four choices. A cell reads "Under …" or "Outside the concept **word**", and "subset of" stands in the column's hint (B5). Who decides: the owner. Waits on it: the Concepts table's fifth column and its filter choices (P1, B5).

**18. A screen for an image (design call 9).** The owner's brief asks for images by name, with a few sample elements added to the concept for images. On 2026-12-08 the concept image had no elements on the owner's instance. The first version models no node that stands for a file, and no phase holds one yet. What replaces firmware's image concept is open with the owner in the engineering record. Options: (a) no image screen; (b) one image screen, as a declared sample. As drawn or as written now: (a). One screen draws the real, empty concept image (R3-EmptyConcept). Who decides: the owner. Waits on it: nothing in the first version.

**19. Which concept a word opened with no route is seen from (design call 11).** A word opens with no route from a row of the Nodes table, a search result, a link in another word or a tapestryKey. Several concepts can reach it, and the switch offers only the concepts the graph joins it to (D29). Options: (a) the most specific concept; (b) the concept word, where the graph joins the word to it, as a sentence of the owner's brief has it for a word opened from the Nodes table. As drawn or as written now: (a). A word with several chains lists them by the name of their most specific concept (B11). Who decides: the owner. Waits on it: B11, and the trail built for a word with no route (B13, rule f).

**20. Lines from a superset to a concept header in a graph's picture (design call 12).** The owner chose a line between two concepts (D45) where a property of one takes its values from the other, or where a set of one sits inside a set of the other. The product's own documents name a third sort of integration: one concept's header is an element of another, joined by HAS_ELEMENT from a superset to that header. The option the owner chose does not name it. Options: (a) the picture opens with no such line, and pressing HAS_ELEMENT in the picture's foot draws them; (b) draw them from the start; (c) never draw them. As drawn or as written now: (a) (B22). No screen draws the pressed state. Who decides: the owner. Waits on it: the picture of a graph (P3, P4).

**21. How the Explorer tells a word (design call 13).** D39 says a node is a word if and only if the data it represents is expected to be JSON. The Explorer has to read that from the graph. Options: (a) the product team's reading, below; (b) another rule from the owner. As drawn or as written now: (a), which the terms panel states as the Explorer's own. Every element of a concept is a word today, because every concept's validation node is a JSON Schema. An element of a concept whose elements are files is no word, and on 2026-12-08 the owner's instance held none. A tag node, a change entry, a person node and a placeholder are not words. Who decides: the owner. Waits on it: the kind of each row in the Nodes table (B27), whether a node opens as a word (P7) or as a node that is not a word (P10), and what search returns. Question 10 set D39 beside the engineering record, and its answer settled one case on 2026-12-10: a node that no concept reaches is not a word (D53).

**22. What a concept's Properties table lists and counts (design call 15).** A concept's JSON Schema can name fields that have no property node. On 2026-12-08 the concept dog on the owner's instance had only its primary property, and its JSON Schema named three fields with no property node: slug, breed and name. Options: (a) the table lists the property nodes, the other fields go in a note (X119), and the count leaves them out; (b) list and count every field the JSON Schema names. As drawn or as written now: (a) (B9). Who decides: the owner. Waits on it: the Properties table (B9), and the count of properties in the Concepts table (D7) that success measure 3 checks.

**23. The line under two reasons (design call 20).** Every reason under a mark has a line under it. Under the reason that graphContext is missing, RL1 reads "The Explorer only reads. An instance's owner builds words from the Dashboard." Under the word types reason, seen from the concept word, RL2 reads "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." On 2026-12-08 the owner's instance held an older JSON Schema of the concept word, which gives that second reason to every word joined to the concept word that holds JSON. A reinstall of firmware by the instance's owner replaces it. Options: (a) no line names a cause or a remedy, and none says that the instance holds an older JSON Schema of the concept word; (b) name the cause and the remedy, in words the owner gives. As drawn or as written now: (a). Who decides: the owner. Waits on it: RL1 and RL2 on a word's page and in the Elements table.

**24. When a mark is worked out (design call 21).** The product team made this call from the product's rule that a view is worked out when read. Options: (a) the Explorer works a mark out when the reader opens the page, and keeps none; (b) keep marks, and show when the Explorer worked each out. As drawn or as written now: (a). Until a mark arrives it reads "Checking…" (X104). Who decides: the owner. Waits on it: the marks on a word's page, in the Elements table and in "Advanced".

**25. A link that leaves a tapestry (design call 40).** Inside a tapestry a page can link to a node that the tapestry does not hold. Options: (a) the link stays a link, and opening it widens the graph in view to the whole graph, with the line X67 and the link "Back to {tapestry}"; (b) stay inside the tapestry, and show the node with a notice and a link to the whole graph; (c) draw the link as plain text. As drawn or as written now: (a). A link by key whose target sits outside the tapestry carries the caption "outside {tapestry}" (X241, B28). Who decides: the owner. Waits on it: B28, on every page inside a tapestry (P4).

**26. A tapestry's own list against the graph (design call 41).** A graph node's JSON holds lists that the product wrote at one time, and the graph can change after. So a tapestry's list can name a property that the graph does not join, and the graph can join one that the list does not name (D42). On 2026-12-08 the tapestry bot team on the owner's instance listed six concept headers and five supersets. Options: (a) follow the graph; (b) follow the tapestry's own list only. As drawn or as written now: (a). Inside a tapestry the picture draws a join when the graph holds the relationship and both concepts are in the tapestry. The preview of a join says for each property whether the tapestry's own list names it (X187). Who decides: the owner. Waits on it: the picture of a tapestry and its previews (P4, B22).

**27. A Relationships tab for a tapestry (design call 42).** Options: (a) a tapestry's page has the tabs "Concepts", "Nodes" and "Picture", and the previews in its picture name its relationships; (b) a tab that lists the tapestry's relationships as a table. As drawn or as written now: (a) (B32). Who decides: the owner. Waits on it: a tapestry as the graph in view (P4).

**28. Tag nodes and the author on a word's Relationships tab (design call 45).** HAS_TAG joins a word to its tag nodes, and AUTHORS joins it to its author. The owner keeps a word's author to "Advanced" (D36). Options: (a) the tab leaves both kinds of row out; the line X139 counts the tag nodes and points to "Advanced", and X140 says that "Advanced" shows the author on record; (b) list them as a last group that opens closed. As drawn or as written now: (a) (B26). Who decides: the owner. Waits on it: a word's Relationships tab (B26).

**29. How the picture of the whole graph opens (design call 48).** Options: (a) it opens at reading size: each concept header with its superset, in rows of five in name order, with names; "Fit all" and "Reading size" switch between the two states, and a line between two pairs shows for the selected pair only; (b) open on "Fit all", a map of every concept with no names; (c) draw every line at once. As drawn or as written now: (a). Inside a tapestry every line shows (B22). Who decides: the owner. Waits on it: the picture of the whole graph (P3).

**30. Letters in the middle of a word (design call 51).** The owner chose search that also finds part of a word as the reader types it, so that "phys" finds "physics" (D25). On 2026-12-08 the product's search operation matched whole words only, in names, descriptions and the values of fields. Options: (a) search matches a whole word or the start of a word; (b) match letters in the middle of a word too. As drawn or as written now: (a). Search returns words and concepts. It does not look in tag nodes, change entries, person nodes or placeholders (B15). Who decides: the owner with engineering. Waits on it: search and the results page (B15, P12).

**31. How "Advanced" judges three places (design call 55).** The owner gave two answers for two places. "Advanced" says whether each place holds JSON, whether each passes the JSON Schema, and whether the two differ (D34). Two places are equivalent only when they are strictly equal (D38). D37 names three places. Options: (a) both answers apply to the three places and to every pair of them, and "Advanced" judges each place alone; (b) judge the places together; (c) set one place aside. As drawn or as written now: (a). A place that holds nothing reads "Could not be checked. This place holds nothing." (RA6). This reading is the product team's, and the owner has not confirmed it. Who decides: the owner. Waits on it: the "Stored JSON" tab of "Advanced" (P11, B21).

**32. What a word's mark reads when more than one holder could give its JSON (design call 56).** A mark judges a word on its JSON in the graph, which the json tag node holds today. Three cases are open, and no screen writes them as open. On 2026-12-08 eight nodes on the owner's instance had two json tag nodes, identical in each case. Three nodes held the instance's own changes to another author's word or a firmware word, kept apart from that word's JSON. tapestryValue held no JSON. Options, case by case: when two json tag nodes differ, (a) the mark uses one json tag node the owner names, or (b) two that differ make the word fail; for the instance's own changes, (c) the Explorer applies them before it checks, or (d) it checks the word's JSON without them; and once tapestryValue holds JSON, (e) the mark reads tapestryValue, or (f) it keeps reading the json tag node. As drawn or as written now: none of the three is answered. "Advanced" shows a card for each json tag node, named as in "json tag node 1 of 2" (X206). The screen draws the real case, where the two are strictly equal. Who decides: the owner. Waits on it: the mark of any word in one of the three cases. Question 2 asks whether "Advanced" also shows the instance's own changes.

**33. A person's name (design call 61).** On 2026-12-08 the owner's instance held 855 person nodes, each holding its public key and its tapestryKey and nothing else. A person's name comes from their profile outside the graph, and the owner's brief puts nostr events and relays out of scope. The product team reads that as leaving the first version no name to show, and the owner has not confirmed it. Options: (a) a person node shows its public key cut to 8 characters, with the line "The Explorer does not show people's names yet."; (b) show a name that the graph holds for that public key. As drawn or as written now: (a) (P10). The Nodes table names such a node "person {8 characters}…" (B27). Who decides: the owner. Waits on it: the page, the Nodes table row and the preview of a person node.

**34. What the public canvas shows of real text (design call 67).** The owner shares the canvas with the team (D12), and on 2026-12-08 the owner chose the existing public canvas for round 3. The owner's brief says the data must be real. Options: (a) a privacy pass changes real text where it must; (b) allow a surname inside a term in print, so that more physics rows can be real; (c) a sample in place of the two physics names that stay real. As drawn or as written now: (a). No screen shows a person's name, and lists show real rows chosen from those that hold none. A declared sample replaces a value that needs a surname, and the title of a manuscript or a letter. The web address is the sample home.tapestry.example, and every key is cut. "[the owner]" replaces a first name inside stored text. Two names from the owner's physics stay real, because neither holds a person's name. One declared sample tapestryKey stands for different nodes on different screens. Who decides: the owner. Waits on it: nothing in the first version, which shows the instance's own graph to its owner and admins. The answer changes the canvas.

**35. Pieces built by hand, and the Explorer's own tokens (design calls 69, 70 and 78).** The owner's brief says to use the Brainstorm design system's "real components where it has them". Where a piece of the design system fails one of the design guide's rules, the guide has a builder make that piece by hand. Options: (a) accept the hand-built pieces, the focus outline and the Explorer's own tokens as gaps to fix in the design system later; (b) mount the design system's pieces as they are and accept their faults, its focus ring included; (c) fix the design system first, its tokens included. As drawn or as written now: (a). A builder makes by hand the tabs, input, select, alert, badge and chip, empty state, tooltip, label, skeleton, avatar, dialog, the card round a table, a button that is a link, a quiet text button and a pressed choice. The screens mount the button, the card and the wordmark as they are. Focus is a 2 px outline in the accent, because the design system's cyan ring fails contrast on a light ground. The Explorer adds tokens for 44 px, line widths, the sizes of panels and inputs, and the stacking order. The canvas keeps a few fixed values, such as positions inside a picture, that the product team's guardrail bars in a component. Who decides: the owner. Waits on it: every hand-built piece and every token the Explorer adds. The design guide puts this point to the owner beside the clash over icon kits (design call 10, question 57).

**36. How a design round shows its work (design call 73).** Round 3 ran in two steps. The product team built a first set of eight screens and the four shared parts, and reviewed that set itself. Then it built the rest, and everything went onto the canvas together. Options: (a) later rounds run the same way; (b) in a later round, the owner sees the first set on the canvas before the product team builds the rest. As drawn or as written now: (a), as round 3 ran. Who decides: the owner. Waits on it: nothing in the first version. The design round of Phase 2 follows the answer.

**37. The source of a count the canvas draws (design call 82).** Two saved reads of the owner's instance can disagree on a count. On 2026-12-08 the product's list of concepts counted differently from D7 in three ways (question 1). Options: (a) the screens take the number of rows of that concept's own table, and a declared sample where no saved read gives the rows; (b) take the product's list of concepts as the source. As drawn or as written now: (a). Who decides: the owner. Waits on it: nothing in the first version, whose counts follow D7. The answer changes numbers on the canvas.

### Questions for later phases

**38. Who may make each change in Phase 2.** Only an instance's owner and its admins may open the Explorer (D1). The owner decided that both may edit a word's stored JSON, and that edit moved to Phase 2 (D1, D3). Who may make Phase 2's other changes is open. On 2026-12-08 a node that a graph operation made carried the instance's assistant as its author, whoever made it, and only a change entry recorded which person made a change. Options: (a) an instance's owner and its admins may make every change, as with the JSON edit; (b) some changes are for an instance's owner alone, and the owner names them. As drawn or as written now: none. Round 3 of the canvas draws no screen for a change. Who decides: the owner. Waits on it: Phase 2, before its design round.

**39. Which words no edit touches.** Second Brain's recorded facts "are never edited or deleted", and they are words in the same graph. On 2026-12-08 the graph operation that edits an element refused a concept header, a core node, a JSON Schema, a property, a set and a graph rule. It changed another author's word, or a firmware word, only in a separate part that belongs to the instance's owner. Options: (a) Second Brain's recorded facts; (b) those facts, and the kinds of node that the edit operation refuses today; (c) every word the instance's owner did not write, and every word that something rebuilds, as one option put to the owner on 2026-12-08 had it. As drawn or as written now: none. Who decides: the owner. Waits on it: Phase 2, before its design round.

**40. Which place the JSON edit changes, and in what form.** The edit of a word's stored JSON waits for Phase 2 and for engineering's model of where a word's JSON lives (D3). The owner's brief asks for "editing JSON in Advanced" and does not say whether that is free text. On 2026-12-08 two edits published nothing. A graph operation changed named fields of the word's JSON in the graph and checked the result against the concept's JSON Schema. An older part of the product let an instance's owner alone write the Tapestry JSON as given, with no check. Any rebuild may overwrite a Tapestry JSON, and the instance loses every Tapestry JSON each time its container is made again. Options: (a) free JSON text, as round 2 of the canvas drew it; (b) the checked edit of named fields in the word's JSON in the graph; (c) a write of the Tapestry JSON as given. As drawn or as written now: round 2 of the canvas drew free text, and the owner has not reviewed round 2. Who decides: the owner with engineering. Waits on it: Phase 2, once engineering builds its model for tapestryValue and the Tapestry LMDB.

**41. Learning that an edit leaves another author's word as it is.** For another author's word, or a firmware word, the edit changes only the instance's own part and leaves the word's JSON as its author wrote it. How a reader learns that before trying is open. Lists carry no mark of who wrote a word (D2), and a word's page says nothing of its author (D36). "Advanced" shows "Author on record". Options: (a) the edit in "Advanced" says so before the reader edits such a word; (b) "Author on record" beside the edit is all the reader gets. As drawn or as written now: none. Who decides: the product team in a later design round. Waits on it: the JSON edit, in Phase 2.

**42. Values from an ordinary set.** The owner's brief speaks of connecting an ENUMERATES relationship by "selecting from an existing Set". On 2026-12-08 a graph operation wrote ENUMERATES from a concept's superset only, so a property took its values from a whole concept, and it refused an ordinary set as the source. The product's reads recognize one that starts at an ordinary set, which an older part of the product could make. Options: (a) a property draws its values from a concept's superset only; (b) a property may draw them from an ordinary set too. As drawn or as written now: none. The first version shows each shape as the graph holds it (question 5). Who decides: the owner. Waits on it: connecting an ENUMERATES relationship, in Phase 2.

**43. The order of Phase 2's changes.** The owner put placing a new idea in a concept and moving an idea between concepts first in Phase 2 (D3). The product team proposes the order of the rest, and the owner has not confirmed it. First come making a concept, making a tapestry, adding a concept to a tapestry and removing one, and adding and removing an integration. Then come deleting an ENUMERATES relationship and connecting one by choosing a set. Then comes the edit of a word's stored JSON in "Advanced", once engineering builds its model for where a word's JSON lives. The other changes the owner's brief leaves to the designer come last. Options: (a) that order; (b) another order the owner sets. As drawn or as written now: (a), as the product team's proposal. Who decides: the owner. Waits on it: Phase 2's design round.

**44. The order of Phases 3 to 6.** The owner set the first version and the start of Phase 2. The product team proposes the rest, and the owner has not confirmed it: Phase 3 "See what changed", Phase 4 "Show and teach", Phase 5 "More kinds of graph, and hand-built views", Phase 6 "Beyond one person's instance". Options: (a) that order; (b) another order the owner sets. As drawn or as written now: (a), as the product team's proposal. The phase "Retire the older pages" has no place in the order yet (D27). Who decides: the owner. Waits on it: nothing in the first version.

**45. Who may read a graph.** D1 keeps the Explorer to an instance's owner and its admins, and that does not make the graph private. On 2026-12-08 today's pages and the product's reads that need no sign-in served the same graph content. Engineering added a public read of every concept header on 2026-12-04. The decision: is anything never published meant to be private? If so, the change reaches the whole product, beyond the Explorer. Options: (a) the graph stays as readable as it is today; (b) what was never published is private to an instance's owner and its admins, across the product. As drawn or as written now: none. The line X200 under "Copy link" says that only the owner and the admins of the instance can open the Explorer's link. Who decides: the owner. Waits on it: Phase 4, with its separate public page for showing a tapestry and teaching from one (D23) and its line on whether a word was ever published.

**46. What a brain's stricter rules are.** The owner's brief plans a kind of graph "like a tapestry, with stricter rules". None exists yet. It keeps the name "brain", and the graph picker shows it with a count of 0 (D5). No document states its stricter rules. The product already uses "brain" for a person's whole graph, for a hosted instance and for the Second Brain product. Options: (a) the owner states the rules before Phase 5's design round; (b) the owner states them now, and the terms panel's sentence for "Brain" says them. As drawn or as written now: the terms panel reads "Like a tapestry, with stricter rules." (T32), and the picker's pane for "Brain" reads "No brains yet." (X61). Who decides: the owner. Waits on it: Phase 5.

**47. Tier 3 views.** The owner's brief puts Tier 3 custom views out of scope and also says "Leave room for them". The product team placed them in Phase 5, and the owner has not confirmed it. Options: (a) Phase 5; (b) another phase the owner names. As drawn or as written now: (a). The first version builds the tier lines TL1 to TL7. TL8 and TL9, with the buttons "Show Tier 2" and "Show Tier 3", wait until a Tier 3 view exists. Who decides: the owner. Waits on it: nothing in the first version.

**48. Shared deployments.** The first version is for a person's own instance, and whether it also runs on the shared deployments that have customers stays open (D13). The owner's brief says "Each person runs their own instance". On a shared deployment the graph holds far more than one person's content, and the product's standard counts only the instance owner's part as that person's graph. The trust pipeline keeps score cards there, and the owner's instance held none on 2026-12-08. The question behind D2 did not mention shared deployments. Options: (a) Phase 6 brings the Explorer to the shared deployments; (b) the Explorer stays on a person's own instance. As drawn or as written now: none. Who decides: the owner. Waits on it: Phase 6. The owner answers after the first version (D13).

**49. When the Tapestries pages retire.** The owner's brief says the Explorer replaces them, and the control panel's Tapestries entry points to the Explorer once they retire (D11). The owner chose "Decide later" (D27). Until then they are the only place to make or change a tapestry on screen and the only place a visitor sees one, and they get fixes only. The product team brings the question back after the first version is in use. Options: (a) once the Explorer can make and change a tapestry (Phase 2) and showing one has its own page (Phase 4); (b) once the first version is in use, with tapestries made and changed through agents and tools until Phase 2, and none for a visitor until Phase 4; (c) they stay beside the Explorer. As drawn or as written now: none. Who decides: the owner. Waits on it: nothing in the first version. The phase "Retire the older pages" waits on it.

**50. Whether the Concepts, Nodes and Reading Views pages retire too.** The owner kept "Fixes only" to the Tapestries pages (D27), so work on these three groups of pages goes on as now. Whether they retire is decided later, with the Tapestries pages. Second Brain's design names the Concepts pages as its place to browse the graph's structure. Options: (a) they retire with the Tapestries pages; (b) they stay; (c) the owner decides each group on its own. As drawn or as written now: none. Who decides: the owner. Waits on it: nothing in the first version. The phase "Retire the older pages" and Second Brain's plan to browse on the Concepts pages wait on it.

**51. Second Brain's search.** Second Brain plans a keyword search of its own in a later phase, and the Explorer's first version carries search. The product team's call, which the owner has not confirmed: Second Brain's search starts from the Explorer's when that product reaches it. Options: (a) Second Brain's search starts from the Explorer's; (b) Second Brain builds a search of its own. As drawn or as written now: (a), as the product team's call. Who decides: the owner. Waits on it: nothing in the Explorer's first version. The later phase of Second Brain that carries search waits on it.

### Questions about the evidence

**52. Asking a teammate.** The owner's brief names the team as the first audience. Each teammate uses the Explorer on their own instance, and some also as admins on the owner's (D16). The owner chose the teammates' three uses from a list the product team wrote: "Checking their own work", "Finding what's broken" and "Learning the model" (D52). Nobody has asked a teammate what they need. The product team proposed one short conversation with one teammate before the design step, so that the user profile of the Builder Checking the Graph rests on a teammate's own words. Nobody held one before the design step ended on 2026-12-09. Options: (a) ask one teammate before the engineering stories; (b) let success measure 2 be the first time anyone asks. As drawn or as written now: (b) holds unless someone asks sooner. Who decides: the owner. Waits on it: nothing in the first version as drawn. An answer can change that user profile.

**53. The third user profile and a real reader.** The owner kept the Owner Who Is Not a Developer as a guess (D20), and the owner is the second-brain reader today (D17). Nobody has observed a reader who is not a developer. In the same dialog the owner typed what that person needs: "the ability to navigate the data, get an intuitive feel for its conceptualization, and have the ability to change its structure quickly and efficiently". The product team takes that statement as the bar for Phase 2, and the owner has not confirmed it. Options: (a) the profile stays a guess, and the owner's statement sets the bar for Phase 2; (b) one session with a real reader who is not a developer, before Phase 2's design round, replaces the guesses. As drawn or as written now: (a). In the first version the profile tests the reading path (question 9). Who decides: the owner. Waits on it: Phase 2's design round. Nothing in the first version waits on it.

**54. An admin who looks after someone else's instance.** Asked whether any person besides the team is an admin on someone's instance, the owner answered "Not yet, but soon" (D21). A person who sets up or looks after someone else's instance will be an admin there. No user profile covers that person, and the third profile is the one who would turn to them. Options: (a) add a profile once such a person exists; (b) add one now from the owner's description, before Phase 2 decides who may make each change (question 38). As drawn or as written now: none. Who decides: the owner. Waits on it: Phase 2. Nothing in the first version waits on it.

**55. The details of the success measures.** The owner chose all four success measures (D28). The product team added details that the owner has not confirmed: the month in measures 2, 3 and 4; the day each month starts; who checks each measure; and five ideas in measure 4. A month starts on the day the first version is on the owner's instance. For measure 2 it starts on the day the first version is on that teammate's own instance. The product team also reads measure 1 as a test of looking, so making or changing something elsewhere does not count against it. None of the four has a baseline. Options: (a) keep the product team's details; (b) the owner sets other details; (c) keep the four measures as the owner chose them, with no added details. As drawn or as written now: (a), as the product team's proposal. Who decides: the owner. Waits on it: how the first version is judged. Nothing in the build waits on it.

**56. The owner's review of the canvas.** After round 1 the owner chose the layout "B with A's panels" (D47). The owner has reviewed neither round 2 nor round 3. Round 3 holds 111 screens and was saved on 2026-12-09. It draws the loading, failure and Dark states (D10). Engineering keeps the drawings in the repository at a named version, the one that follows the owner's review (D12). At that review the owner can overturn any of the design guide's 96 calls. Options: (a) the owner reviews rounds 2 and 3; (b) the owner reviews round 3 alone, the round the design guide describes. As drawn or as written now: none. Round 3 waits for the review. Who decides: the owner. Waits on it: the named version that engineering keeps (D12).

### Questions the assembly of this document raised

**57. The clash over icon kits (design call 10).** Three rules meet here. The owner's brief asks the Explorer to use the Brainstorm design system. The design system's notes say its pictograms come from an icon kit. The product team's design guardrail bars icon kits. The design guide leaves the choice to the owner. Options: (a) words stand where pictograms would stand, and a builder draws five shapes by hand; (b) the Explorer uses the design system's icon kit; (c) the guardrail changes for every product of the team. As drawn or as written now: (a). Who decides: the owner. Waits on it: the top bar, the account menu and the label of every control (5.1, 5.21).

**58. Where the narrow layout starts (design call 87).** The owner's brief asks for desktop first at 1440 px and no effort on phone layouts. The design guide starts the narrow layout under 1024 px, and a window under 760 px keeps that layout at 760 px wide and scrolls sideways. Options: (a) the change at 1024 px and the floor at 760 px; (b) another width for the change, between 761 and 1439 px; (c) either of those, and a layout for phones in a later phase. As drawn or as written now: (a). Who decides: the owner. Waits on it: the narrow window (5.20).

**59. How the trail cuts a long name (design call 91).** A step whose name runs past 32 characters is cut in the middle in whole words: at most 14 characters, then " … ", then at most 16, as in "superset for … manuscripts". So two steps whose names share their first words stay apart. Options: (a) the cut in the middle; (b) a cut at the end of the name; (c) a cut in the middle only where two steps of one trail would read alike. As drawn or as written now: (a). Who decides: the owner. Waits on it: the trail (5.4).

**60. A line that says nothing is lost.** The path of the Owner Who Is Not a Developer, at step 3 (Meeting a failing mark), expects a plain statement of what is wrong and whether anything is lost. Each reason under a mark has a line of its own, and no line says whether anything is lost. The words file lists this among the wording the owner has not confirmed. Options: (a) no such line; (b) the line "Nothing is lost." under each reason where it holds. As drawn or as written now: (a). Who decides: the owner. Waits on it: the reasons under a mark on a word's page (5.11).

**61. What the Relationships tab of a concept header with no superset lists.** Such a header opens a concept page with the tabs "Overview" and "Relationships". The design guide gives no rule for the second, and no screen draws it open. Options: (a) the relationships that start or end on the header; (b) the rule of a concept's Relationships table, which for such a header holds only the header's own relationships; (c) no Relationships tab on this page. As drawn or as written now: none. Who decides: the product team in a later design round, for the owner to confirm. Waits on it: a concept header with no superset (5.10).

**62. A property whose ENUMERATES starts at an ordinary set.** The graph operations write ENUMERATES from the superset of the concept the values come from. The product's reads also recognize one that starts at an ordinary set, which an older part of the product could make. The product team saw none on the owner's instance on 2026-12-08, and the design guide draws only the two shapes it found. Options: (a) the property's page shows it as the graph holds it and names the set; (b) the page shows it and says that the graph operations do not make this shape. As drawn or as written now: none. Who decides: the product team in a later design round, for the owner to confirm. Waits on it: a property's page (5.14). Question 42 asks whether Phase 2 may make this shape.

**63. A page for an imported reaction or a score card.** The product can make two more kinds of node that are not words: an imported reaction, and the score cards that the trust pipeline keeps for customers. The owner's instance held neither on 2026-12-08, and the design guide draws pages for the other four kinds only. Options: (a) each opens the page of a node that is not a word, with its Neo4j properties and no more; (b) each gets a page of its own in a later design round, when an instance holds one; (c) the score cards wait for Phase 6, and a reaction gets option (a). As drawn or as written now: none. Who decides: the product team in a later design round, for the owner to confirm. Waits on it: a node that is not a word (5.16). Nothing on the owner's instance waits on it.

**64. What still finds a moved idea.** The path of the Owner Organizing Their Graph expects at step 6 (Placing or moving an idea) that "what pointed at it still finds it" after a move. That is the product team's reading of the owner's idea of links by key, and the owner has not confirmed it. A tapestryKey never changes, so a link by key still finds a node after it moves. Options: (a) links by key are what must still find it; (b) links by key, and also the lists and relationships that name it, carry over with the move; (c) the owner states the rule in Phase 2's design round. As drawn or as written now: none. Who decides: the owner. Waits on it: Phase 2. Nothing in the first version waits on it.

**65. Asking an agent, and success measure 1.** The owner chose success measure 1: for one month the owner answers their questions about the graph in the Explorer, "without opening the older pages or the database's own browser" (D28). Asking an agent is one of the four places the owner looks today (D51), and the measure does not name it. Options: (a) asking an agent counts against measure 1; (b) it does not count, because the measure names only the other three places. As drawn or as written now: none. Who decides: the owner. Waits on it: how the first version is judged. Nothing in the build waits on it.

The design guide's section "Calls the owner has not confirmed" lists 96 calls in all. The product team made each one while it designed the Explorer. Each is drawn as an assumption that the owner can overturn, with what the owner could choose instead. One of them, call 17, turned out to be the owner's own choice (D8). Questions 16 to 37 carry the 22 questions that the product team holds for the owner, and they fill 24 of those rows. Questions 57 to 59, which the assembly of this document raised, carry three more of the calls. The owner accepts or overturns the other 68 calls when reviewing the design guide, and some of them also stand above under "As drawn or as written now". The words file lists its calls on wording beside them.

## Appendix A. The owner's decisions

This appendix lists the owner's decisions D1 to D54, and the rest of this document cites a decision by its D number. Each decision is the owner's own choice among options the product team offered or words the owner typed, all given on 2026-12-08 unless an entry says otherwise. A quotation gives the chosen option or the typed words verbatim, and "(Recommended)" in it marks the option the product team recommended.

**D1. Who may open the Explorer.** Only an instance's owner and its admins may open the Explorer. Anyone else gets a refusal (B2). The owner chose "Owner and admins" for who may read. The owner also chose "Owner and admins" for who may edit a word's stored JSON. Changed by D3: that edit moved to Phase 2, and this choice moved with it. Who may make the other Phase 2 changes is not decided.

**D2. Lists show everything, unmarked.** Lists and counts show everything the graph holds, whoever wrote it. No row carries a mark that says another person wrote it. The owner chose "Everything, unmarked" over "Everything, marked (Recommended)". D36 keeps a node's author in "Advanced", and D41 applies this decision to concept headers by other authors.

**D3. The first version only reads.** The first version reads the graph and changes nothing in it. Every change to the graph belongs to Phase 2, which has its own design round. Phase 2 starts with placing an idea in a concept and moving an idea between concepts. The owner first chose "Reading first (Recommended)", which kept one edit in the first version: a word's stored JSON in "Advanced". Later on 2026-12-08 the owner chose "Reading first, moves next (Recommended)". For the edit the owner chose "Move it to the second phase (Recommended)": it comes once engineering builds the model for where a word's JSON lives.

**D4. Nothing waits.** The first version carries everything the owner's brief lists for reading. The product team named three parts that could wait: the pictures, the Nodes table and the page for one relationship. The owner chose "Nothing: all of it is in". The product team reads this as also keeping a word's Relationships tab, which the brief lists in square brackets.

**D5. Brain keeps its name.** The owner's brief plans a kind of graph "like a tapestry, with stricter rules", and none exists yet. That kind keeps the name "brain", and the graph picker shows it with a count of 0. The owner chose "Keep "brain"". No document states its stricter rules yet.

**D6. What a chosen tapestry holds.** When a reader narrows the Explorer to one tapestry, the tapestry holds its concepts, their sets and properties, and every element of those concepts. Its Nodes table, search and counts draw on what it holds. The owner chose "Everything under them". Changed by D42 and D43: they give the rule that decides what a tapestry holds, and they add each member concept's other core nodes and the relationships the lists name. D6 stays true under them.

**D7. Counts match their tables.** The Concepts table shows counts of sets, properties and elements for each concept. Each count equals the rows in that concept's own table: every set including the superset, every property including the primary property, and every element reached through the concept's sets, each counted once. The owner chose "Match the tables (Recommended)". On 2026-12-08 the instance's own summary counted otherwise: its properties count read 1 for every concept, and its elements count left some elements out.

**D8. The picker's four kinds.** The graph picker keeps the four kinds the owner's brief names: tapestry, brain, one concept's own graph, and other. It files today's graphs under them as the canvas does. A concept's concept graph is "One concept's own graph", and its property tree graph and core nodes graph are "Other". In the first version a reader chooses only "Whole graph" or a tapestry, and the picker lists the other kinds as kinds a reader cannot choose yet (B3). The owner chose "Brief's four kinds (Recommended)".

**D9. Addresses and the trail.** Every screen has its own address. The address carries the graph in view, the concept, the view, the node, the concept a word is seen from, and "Advanced". The owner chose "Everything (Recommended)". A reader who arrives with no route sees a trail built from where the thing sits in the graph. The owner typed "Where it sits (your recommended answer)." and added that a word or a concept can have several routes to it. In some cases "it might make sense to jump from one route to another", and the owner has not thought those options through in full. The owner asked the product team to keep track of the route, to let a reader share a link that keeps the route intact, and to "try not to get tripped up by all these options". Three trail cases that round 2 of the canvas left undrawn went to a design round: the owner chose "Settle in a design round". Round 3 settles them in B13, a call the owner has not confirmed (design call 7, open question 56).

**D10. A third design round for the missing states.** Round 2 of the canvas drew no loading state, no failure state and no Dark appearance. The product team draws them in a third design round before the engineering stories are written, and the owner reviews them on the canvas. The owner chose "A third design round (Recommended)". Round 3, saved on 2026-12-09, drew them on the canvas page "Round 3 · first version, all screens". The owner has not yet reviewed rounds 2 and 3 on the canvas.

**D11. One new entry in the account menu.** The Explorer is one new entry in the account menu its sibling pages carry today, and the Explorer carries that same menu (B1). The control panel's Tapestries entry points to the Explorer once the older pages retire. The owner chose "Account menu, existing (Recommended)". D27 leaves the retirement of the older pages undecided.

**D12. The canvas and the repository.** The owner shares the canvas with the team. Engineering keeps the drawings in the repository at a named version: the one that follows the owner's review. The owner chose "Both (Recommended)". The design guide keeps the canvas address on its links, as the owner chose with "Keep the links". Later on 2026-12-08 the product team corrected its earlier statement that the canvas was private: anyone with its address can read it. Told so, the owner chose "Existing public canvas" for round 3, and that answer stands here with D12. The owner has not yet reviewed rounds 2 and 3, so the named version waits for that review.

**D13. A person's own instance first.** The first version is for a person's own instance. Whether it also runs on the shared deployments that have customers is a later question, kept open. The owner chose "Personal first".

**D14. A tapestry's three uses.** A person groups concepts into a tapestry for three uses. One is to find their way around one part of their own graph. Another is to present or share one part of it with other people. The third is to show someone learning a subject how its concepts connect. The owner chose "Finding my way", "Showing others" and "Teaching". Changed by D23: showing and teaching happen on a separate public page, designed later.

**D15. The name "Explorer".** The new page keeps the name "Explorer", and the settings page stays "Firmware Explorer". The owner chose "Keep both names (Recommended)".

**D16. Where a teammate uses the Explorer.** Each teammate explores their own instance as its owner. Some teammates are also admins on the owner's instance. The owner chose "Both".

**D17. The second-brain reader.** The owner uses their own instance as a second brain and wants plain language, though technical. The owner chose "I am that reader". The product team reads this as: the owner's own user profile covers the second-brain audience as of 2026-12-08.

**D18. Agents keep to the operations.** Agents read and change the graph through the graph operations, and the Explorer's pages are designed for people. The owner chose "Operations only (Recommended)". The product team reads this as: an agent that holds an admin account is no reader of the Explorer's pages.

**D19. The reader comes first.** Both main user profiles stay, and the owner's rule holds for both: "Plain language first; technical detail one step away." Where the rule is silent, the second-brain reader's need wins in the first version. The owner chose "Reader first" over "Team first (Recommended)".

**D20. The third profile stays a guess.** The user profile of an instance's owner who is not a developer stays, marked as unobserved. It serves as a test: "would someone who has never met the terms get through each step?" It asks for nothing of its own in the first version. The owner chose "Keep it as a guess (Recommended)". The product team made that test a line the first version must meet, and the owner has not confirmed it (open question 9).

**D21. Other admins come later.** A person who sets up or looks after someone else's instance will be an admin there. No user profile covers that person yet. The owner chose "Not yet, but soon".

**D22. The owner's one real case.** The owner typed a case from their own work. It begins: "I was trying to build the tapestry for Physics and I wanted a method to organize everything around it." The owner made concepts for a glossary, for creative answers to specific problems, and for stages in crafting the theory. Another concept holds "stubs": ideas justified by reverse engineering and not yet by forward derivation. The structure of this tapestry and others keeps changing, and an idea can land in one concept and later move to another. The owner names hyperlinks by key as one tool among others. The owner needs an instance's owner who is not a developer to navigate the data and get an intuitive feel for how it is conceived. That person must also change its structure quickly, thinking only about the data, with the protocol and its implementation kept out of the way. D3 keeps the first version reading, so it does not yet solve this case, and Phase 2 starts with it.

**D23. Showing others happens elsewhere, later.** Showing a tapestry and teaching from one happen on a separate public page, designed later. The Explorer's first version is for an instance's owner and admins only. The owner chose "Somewhere else, later". The product team places that page in Phase 4, and the owner has not confirmed that order (open question 44).

**D24. Links first, a list of changes later.** In the first version an agent hands the owner a link to each thing it touched, and every Explorer screen has its own address. A list of recent changes comes in a later phase. The owner chose "Links first, a list later (Recommended)". The product team added that the first version says what such a link looks like, and the owner has not confirmed it (open question 7).

**D25. Search finds parts of words.** Search finds a thing in the graph in view by a term in its name, its description or the values of its fields. Part of a word matches too: "phys" finds "physics". Each result says where the term was found (B15). The owner first chose "Names and descriptions (Recommended)". The product team then corrected itself: on 2026-12-08 the product's search already looked inside a word's fields, and it matched whole words only. Told so, the owner chose "Parts of words too". The product team keeps one limit of today's search that the option did not name: a word whose JSON was moved out of the graph into the Tapestry LMDB is found by its name and description only. The owner has not confirmed that limit (open question 4).

**D26. Failing words without opening each.** A reader sees which words of a concept fail that concept's JSON Schema without opening each word. The owner chose "Yes, first version (Recommended)". The product team proposed this item, and the owner's brief did not ask for it. The design step drew it as a column of marks and a filter by mark in the Elements table (B7), a call the owner has not confirmed (design call 3, open question 56).

**D27. Today's pages in the meantime.** Nothing retires for now. The question of retiring today's pages comes back after the first version is in use: the owner chose "Decide later". Engineering fixes what breaks on today's Tapestries pages and adds nothing new to them, and open improvement work on them stops: the owner chose "Fixes only". Work on the Concepts, Nodes and Reading Views pages goes on as now: the owner chose "Tapestries pages only". The product team proposes that engineering's work to bring signed records into the graph goes on, and the owner has not confirmed it (open question 3).

**D28. Four signs of success.** The owner chose all four signs the product team offered: "I stop using the other places", "The team checks builds there", "The numbers are right" and "I can follow Physics". For a month after the first version ships, the owner answers their questions about the graph in the Explorer without the older pages or the database's own browser. Each teammate checks a build in the Explorer on their own instance and says it answered the check. On the owner's instance every count equals the rows behind it, for every concept. The owner opens the Physics tapestry, finds any idea in it by a word they remember and sees where it sits without reading JSON. The product team added a month to the other three signs, the day each month starts, who checks each sign and five ideas for the fourth. The owner has not confirmed those additions (open question 55).

**D29. The graph decides what a word belongs to.** A word is seen from the concepts the graph joins it to (B11). Opened from search or the Nodes table, Rover opens seen from dog. The switch "Seen from" offers the concept word only where the graph joins the two. This replaces the brief's rule that every word is an element of the concept word. The owner typed: "Follow the graph. Eventually, we will make every concept a subset of the concept for word, either directly or indirectly (perhaps grouped into word subsets), with the exception of the concept for images and any other concept whose elements are not words. The ability to identify, diagnose, and fix this problem will be one of many tests of the UX." The product team reads identifying and diagnosing as reading, and the fix as a Phase 2 change.

**D30. A missing built part counts as a fail.** The JSON Schema of the concept word requires a part named graphContext. The product adds it only when it builds a word's Tapestry JSON. The Explorer reads that JSON Schema strictly and counts the missing part as a fail. The owner chose "Count it as a fail" over "Set it aside (Recommended)", which would have matched the product's own tools. Changed by D33: the fail clears when the word is built. Kept by D54 on 2026-12-11, with the product's tools left to differ.

**D31. Three marks.** Each validation node of a word gets one of three marks, drawn as "Passes", "Fails" and "Could not be checked". Each mark carries its reason in plain words (B10). A reader can tell a word that breaks a rule from one nobody could check. The owner chose "Three marks (Recommended)". This replaces the brief's "marked pass or fail".

**D32. The Nodes table lists every node.** The whole graph's Nodes table lists every node: tag nodes, change entries and person nodes are rows too. A filter narrows the list by label (B27). On 2026-12-08 the owner's instance held 29,320 nodes: 19,241 tag nodes, 6,190 change entries, 855 person nodes and about 3,000 parts of concepts and their elements. The owner chose "Every node" over "No tags or changes (Recommended)".

**D33. The fail clears when the word is built.** Where a JSON Schema asks for a part that only building adds, the Explorer looks for it in the Tapestry JSON. With no Tapestry JSON the word fails, and the reason says the word has not been built. The Explorer judges everything else on the word's JSON in the graph, which sat in a json tag node on 2026-12-08. The owner chose "When the word is built (Recommended)". On 2026-12-08 no word on the owner's instance had a Tapestry JSON. Kept by D54.

**D34. What "Advanced" says of the stored JSON.** The owner asked "Advanced" to tell three things of the stored JSON: "does either or both exist; do either or both validate against the relevant JSON Schemas; and do these two contain differences or are they equivalent". For now the owner expects the JSON in tapestryValue and in the Tapestry LMDB to validate against the same validation nodes. Whether each later gets its own JSON Schema: "This part is not decided yet." Changed by D37 and D38: three places in place of two, and equivalent means strictly equal. The product team applies D34 and D38 to all three places, and the owner has not confirmed that reading (B21, open question 31). D54 keeps its marks with nothing set aside.

**D35. Links by key are followed.** A word can hold a link to another node in this graph, written as "tapestry:" and the node's tapestryKey. The first version follows such links: a link shows the name of the node it points at, and a click opens that node. A link whose target is gone shows as plain text. Making links stays in Phase 2 (B12). The owner chose "Yes, follow them (Recommended)". Changed by D40: a link in the text of a word shows its own words.

**D36. A word's author shows in "Advanced" only.** A word's page says nothing about who wrote it. The author's public key stays in "Advanced", among the node's "Neo4j properties", in the row "Author on record" (B21). That label is a call the owner has not confirmed (design call 60, open question 56). The owner chose "Advanced only" over "Only when another's (Recommended)". On 2026-12-08, the owner's instance held 3,034 nodes that were not tag nodes, change entries or person nodes. 3,018 of them carried the instance's assistant as author, whoever made them. The other 16 carried one of four other authors' public keys.

**D37. Three places hold a word's JSON.** Told on 2026-12-08 that a word's JSON sits in a json tag node, the owner named three places for "Advanced" to show. The owner typed: "the Advanced will show data for all 3 locations: the json tag node, the tapestryValue, and the Tapestry JSON". The owner added: "I realize that two of these three locations currently have no JSON." On 2026-12-08 a json tag node held the JSON on 2,985 nodes. tapestryValue held each node's name on 2,419 nodes, and the Tapestry LMDB held nothing for any node.

**D38. Equivalent means strictly equal.** Two places are equivalent only when what they hold is identical. Building a word's Tapestry JSON adds graphContext and other worked-out parts. So as things stand every built word shows a difference, and "Advanced" lists all of it. The owner chose "Strictly equal" over "Apart from built parts (Recommended)".

**D39. What a word is.** A word is a node whose data is expected to be JSON. The owner typed: "A node is a word if and only if the data represented by that node is expected to be JSON (as opposed to an image file, video file, csv document, markdown file, etc)." So an element that holds no JSON document is still a word, and its mark is "Could not be checked". How the Explorer tells this from the graph is the product team's reading, which the owner has not confirmed (B20, open question 21). D53 settles one case: a node that no concept reaches is not a word.

**D40. A link in text shows its own words.** In the text of a word, a link reads as its writer wrote it, and those words are the link. Pointing at it shows the target's name. The owner chose "The link's own words (Recommended)". For a link in text this replaces the target's name that D35's option showed. A link that is the value of a field still shows its target's name.

**D41. Concept headers by other authors are listed.** The Concepts table lists the concept headers that other authors wrote, each with counts of 0. Opening one shows the concept header and says this graph holds no superset for it (B30). On 2026-12-08 the owner's instance held six, and the older Concepts page left them out. The owner chose "List them (Recommended)", which follows D2.

**D42. What one tapestry and one concept hold.** A tapestry holds the nodes and relationships its own JSON lists. For each member concept it also holds what the concept's own graphs list. Those are the graphs the concept's core nodes graph names: its property tree graph, its concept graph, its core nodes graph and any further graph named there. The owner typed the rule in full and ended: "This logic applies to individual concept view as well as tapestry view." Changed by D43: on 2026-12-08 no graph on the owner's instance listed a set other than a superset, or any element, so the Explorer also follows each concept's class thread.

**D43. Follow the class thread.** Besides the lists of D42, the Explorer follows each concept's class thread in the graph, to any depth: every set under the superset and every element in them. The owner chose "Follow the class thread (Recommended)". By the lists alone, the physics tapestry held about 30 nodes and none of its 71 ideas on 2026-12-08. This keeps D6 and the counts of D7.

**D44. A relationship's page links to its record.** A relationship opens its own page. When a word names the same relationship type and the same two nodes, that page links to the word (B18). A relationship with no such word shows nothing about a record. The owner chose "Link when one exists (Recommended)". On 2026-12-08, 22 relationships on the owner's instance had such a word, all of one relationship type.

**D45. A line between concepts.** The picture of a graph draws its concept headers and their supersets. One line joins two concepts when a property of one takes its values from the other, or a set of one sits inside a set of the other. Selecting the line names the property or the set (B22). The owner chose "A line between concepts (Recommended)".

**D46. Plain sentences by rule.** The Explorer builds a plain sentence from the relationship type or the JSON Schema where a simple rule gives a true one, and shows none elsewhere. The question named three places for such sentences: the preview panel, the summary on a JSON Schema's page and a relationship's page. The owner chose "By rule where simple (Recommended)".

**D47. The layout: B with A's panels.** After round 1 of the canvas the owner chose "B with A's panels". Layout B is full-width pages led by a trail, and layout A gives the list panel and the preview panel. B14 draws the two panels. No approved document gives the date of this choice.

**D48. No date and no budget.** No date and no budget are fixed for the Explorer. The owner chose "Neither".

**D49. No outside tools compared.** The comparison with what exists today stays with the product's own older pages, and the product team examined no outside tool. The owner chose "No, older pages only". The product team still lists Neo4j Browser among today's ways to look, because the product serves it and links it.

**D50. Why the owner looks in the graph.** The owner confirmed four reasons for looking in their own graph, from a list the product team wrote: "Something half remembered", "What an agent made", "How things connect" and "Why something looks wrong". The first is a thing the owner knows is there without knowing its place or name. The second is checking what an agent or a tool added or changed. The third is how a concept ties to others. The fourth is a word that fails its schema, a concept that looks incomplete, or two places that hold a word's JSON and differ.

**D51. Where the owner looks today.** The owner looks in four places today: "Concepts pages", "Tapestries or Nodes pages", "Neo4j Browser" and "I ask an agent". The last means an agent or a command-line tool reads the graph and tells the owner.

**D52. What teammates would use it for.** The owner expects teammates to use the Explorer for "Checking their own work", "Finding what's broken" and "Learning the model". The first is confirming that the graph holds what they built or imported. The second is tracking down a concept or a word that is malformed or fails validation. The third is seeing how the built-in concepts are put together. Nobody has asked the teammates themselves.

**D53. A node that no concept reaches is not a word.** A header, a set or an item that no concept reaches has no validation node, so it is not a word. It is a node outside every concept: its row in the Nodes table reads "outside every concept", and it opens as a node that is not a word (B20). Search does not return it, save that a concept header with no superset still comes up as a concept. This reads D39 through the engineering record of 2026-12-04, by which a node is a word if and only if its validation node is a JSON Schema, so no engineering record changes. On 2026-12-08 the owner's instance held twelve such nodes: six concept headers by other authors, four supersets and two other items. Given on 2026-12-10, in answer to open question 10. The owner chose "(b) Not a word (Recommended)".

**D54. The Explorer's marks are stricter than the product's tools, by design.** D30, D33 and D34 stand. A word with no Tapestry JSON fails a JSON Schema that requires graphContext, with the reason that it has not been built, and "Advanced" judges each place against the whole JSON Schema. The product's tools judge a word's own JSON with the parts worked out from the graph set aside, as the engineering records of 2026-12-01 and 2026-12-04 say. The write check answers "waiting", and the list of the words that do not fit a concept, with the description of one node, counts a word that lacks only graphContext as fitting. So the two give a word that has not been built different marks, and neither changes to agree. The record of 2026-12-01 gains a note that its set-aside is how the tools judge a word's own JSON. Given on 2026-12-11, in answer to open question 11. The owner chose "(a) Keep it a fail" over "(b) Set it aside (Recommended)", then "Differ by design (Recommended)" over "Make the tools agree". Asked whether the Explorer also sets aside word's old allowed list of word types, the owner left it to open question 23.
